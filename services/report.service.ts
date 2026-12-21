// @ts-nocheck
import prisma from "@/lib/prisma";
import { Prisma, AccountType } from "@prisma/client";

export class ReportService {
    /**
     * Ledger Report for a specific account
     */
    static async getLedger(companyId: string, accountId: string, startDate: Date, endDate: Date) {
        // 1. Get Opening Balance (sum of all before startDate)
        const opening = await prisma.journalLine.aggregate({
            where: {
                OR: [
                    { accountId, Account: { companyId } },
                    { accountId, Account: { companyId: null } }
                ],
                JournalEntry: {
                    companyId,
                    date: { lt: startDate },
                    status: true
                }
            },
            _sum: { debit: true, credit: true }
        });

        const account = await prisma.account.findUnique({ where: { id: accountId } });
        const initialOpening = account?.openingBalance?.toNumber() || 0;
        const initialType = account?.openingBalanceType || 'DR';

        const openingBalance = (initialType === 'DR' ? initialOpening : -initialOpening) +
            (opening._sum.debit?.toNumber() || 0) - (opening._sum.credit?.toNumber() || 0);

        // 2. Get Transactions
        const transactions = await prisma.journalLine.findMany({
            where: {
                OR: [
                    { accountId, Account: { companyId } },
                    { accountId, Account: { companyId: null } }
                ],
                JournalEntry: {
                    companyId,
                    date: { gte: startDate, lte: endDate },
                    status: true
                }
            },
            include: { JournalEntry: true },
            orderBy: { JournalEntry: { date: 'asc' } }
        });

        return {
            openingBalance,
            transactions: transactions.map(t => {
                const entry = (t as any).JournalEntry || (t as any).entry;
                return {
                    id: t.id,
                    voucherNo: entry?.number,
                    date: entry?.date,
                    type: entry?.type,
                    narration: t.narration || entry?.narration,
                    debit: t.debit,
                    credit: t.credit,
                    ref: entry?.reference
                };
            })
        };
    }

    /**
     * Trial Balance - Professional view (includes all accounts, must equal)
     */
    static async getTrialBalance(companyId: string, endDate: Date) {
        // 1. Get transaction balances for ALL accounts
        const balances = await prisma.journalLine.groupBy({
            by: ['accountId'],
            where: {
                OR: [
                    { Account: { companyId } },
                    { Account: { companyId: null } }
                ],
                JournalEntry: { date: { lte: endDate }, status: true }
            },
            _sum: { debit: true, credit: true }
        });

        // 2. Fetch all accounts related to the company or global scope
        const accounts = await prisma.account.findMany({
            where: {
                OR: [{ companyId }, { companyId: null }]
            }
        });

        const report = accounts.map(acc => {
            const b = balances.find(item => item.accountId === acc.id);
            const debits = b?._sum.debit?.toNumber() || 0;
            const credits = b?._sum.credit?.toNumber() || 0;
            const opening = acc.openingBalance?.toNumber() || 0;

            const net = (acc.openingBalanceType === 'DR' ? opening : -opening) + debits - credits;

            return {
                accountCode: acc.code,
                accountName: acc.name,
                type: acc.type,
                debit: net > 0 ? net : 0,
                credit: net < 0 ? Math.abs(net) : 0
            };
        }).filter(r => Math.abs(r.debit) > 0.001 || Math.abs(r.credit) > 0.001);

        return report;
    }

    /**
     * Day Book
     */
    static async getDayBook(companyId: string, date: Date) {
        const entries = await prisma.journalEntry.findMany({
            where: {
                lines: { some: { Account: { companyId } } },
                date: {
                    gte: new Date(date.setHours(0, 0, 0, 0)),
                    lte: new Date(date.setHours(23, 59, 59, 999))
                },
                status: true
            },
            include: {
                lines: { include: { Account: true } }
            },
            orderBy: { createdAt: 'asc' }
        });

        return entries.map(e => ({
            ...e,
            lines: e.lines.map(l => ({
                ...l,
                account: (l as any).Account || (l as any).account
            }))
        }));
    }

    /**
     * Profit & Loss Statement
     */
    /**
     * Profit & Loss Statement - Professional Hierarchical View
     */
    static async getProfitLoss(companyId: string, startDate: Date, endDate: Date) {
        // 1. Fetch all Income/Expense accounts (Posting & Non-Posting)
        const allAccounts = await prisma.account.findMany({
            where: {
                OR: [{ companyId }, { companyId: null }],
                type: { in: [AccountType.INCOME, AccountType.EXPENSE] }
            },
            orderBy: { level: 'desc' } // Work from leaves upwards
        });

        // 2. Get transaction balances for all posting accounts within the date range
        const postingBalances = await prisma.journalLine.groupBy({
            by: ['accountId'],
            where: {
                OR: [
                    { Account: { companyId } },
                    { Account: { companyId: null } }
                ],
                JournalEntry: {
                    date: { gte: startDate, lte: endDate },
                    status: true
                }
            },
            _sum: { debit: true, credit: true }
        });

        // 3. Map to compute net balances for each account (including roll-ups)
        const accountBalances = new Map<string, number>();

        // Phase A: Identify individual posting balances
        for (const acc of allAccounts) {
            const b = postingBalances.find(item => item.accountId === acc.id);
            const debits = b?._sum.debit?.toNumber() || 0;
            const credits = b?._sum.credit?.toNumber() || 0;

            // For P&L:
            // INCOME: Credit is positive, Debit is negative (Credit - Debit)
            // EXPENSE: Debit is positive, Credit is negative (Debit - Credit)
            let net = 0;
            if (acc.type === AccountType.INCOME) {
                net = credits - debits;
            } else {
                net = debits - credits;
            }

            accountBalances.set(acc.id, net);
        }

        // Phase B: Robust Recursive Rollup
        const childrenMap = new Map<string, string[]>();
        for (const acc of allAccounts) {
            if (acc.parentId) {
                if (!childrenMap.has(acc.parentId)) childrenMap.set(acc.parentId, []);
                childrenMap.get(acc.parentId)!.push(acc.id);
            }
        }

        const finalBalances = new Map<string, number>();
        const computeRollup = (accountId: string): number => {
            if (finalBalances.has(accountId)) return finalBalances.get(accountId)!;
            let total = accountBalances.get(accountId) || 0;
            const children = childrenMap.get(accountId) || [];
            for (const childId of children) {
                total += computeRollup(childId);
            }
            finalBalances.set(accountId, total);
            return total;
        };

        for (const acc of allAccounts) {
            computeRollup(acc.id);
        }

        for (const [k, v] of finalBalances.entries()) {
            accountBalances.set(k, v);
        }

        // 4. Construct the Report Structure
        const buildSection = (type: AccountType) => {
            // Get Groups (Level 1 Parents) e.g., Operating Income, COGS
            // Note: Adjust level filter if your root accounts are at Level 0
            const groups = allAccounts
                .filter(a => a.type === type && a.level === 0)
                .sort((a, b) => a.code.localeCompare(b.code));

            const resultGroups: any[] = [];
            const ungroupedItems: any[] = [];

            // Helper to build recursive tree
            const buildTree = (parentId: string): any[] => {
                return allAccounts
                    .filter(a => a.parentId === parentId)
                    .sort((a, b) => a.code.localeCompare(b.code))
                    .map(a => {
                        const bal = accountBalances.get(a.id) || 0;
                        const children = buildTree(a.id);
                        if (Math.abs(bal) < 0.001) return null; // Hide zero balance items

                        return {
                            name: a.name,
                            code: a.code,
                            amount: bal,
                            level: a.level,
                            isPosting: a.isPosting,
                            children: children.length > 0 ? children : undefined
                        };
                    })
                    .filter(item => item !== null);
            };

            for (const group of groups) {
                const groupBalance = accountBalances.get(group.id) || 0;
                if (Math.abs(groupBalance) < 0.001) continue;

                const children = buildTree(group.id);

                resultGroups.push({
                    name: group.name,
                    code: group.code,
                    amount: groupBalance,
                    level: group.level,
                    isPosting: group.isPosting,
                    children
                });
            }

            return resultGroups;
        };

        const incomeSection = buildSection(AccountType.INCOME);
        const expenseSection = buildSection(AccountType.EXPENSE);

        // Calculate Grand Totals
        // Use Level 0 accounts for strict summation to avoid double counting
        const totalIncome = allAccounts
            .filter(a => a.type === AccountType.INCOME && a.level === 0)
            .reduce((sum, a) => sum + (accountBalances.get(a.id) || 0), 0);

        const totalExpense = allAccounts
            .filter(a => a.type === AccountType.EXPENSE && a.level === 0)
            .reduce((sum, a) => sum + (accountBalances.get(a.id) || 0), 0);

        return {
            income: incomeSection,
            expense: expenseSection,
            totalIncome,
            totalExpense,
            netProfit: totalIncome - totalExpense
        };
    }

    /**
     * Cash Flow Statement
     */
    static async getCashFlow(companyId: string, startDate: Date, endDate: Date) {
        const cashAccounts = await prisma.account.findMany({
            where: {
                companyId,
                OR: [
                    { name: { contains: 'Cash' } },
                    { name: { contains: 'Bank' } }
                ],
                isPosting: true
            }
        });

        const cashAccountIds = cashAccounts.map(a => a.id);

        const lines = await prisma.journalLine.findMany({
            where: {
                accountId: { in: cashAccountIds },
                Account: { companyId },
                JournalEntry: { date: { gte: startDate, lte: endDate }, status: true }
            },
            include: { JournalEntry: { include: { lines: { include: { Account: true } } } } }
        });

        const inflows: any[] = [];
        const outflows: any[] = [];
        let netCashFlow = 0;

        for (const line of lines) {
            const entry = (line as any).JournalEntry || (line as any).entry;
            const amount = (line.debit?.toNumber() || 0) - (line.credit?.toNumber() || 0);
            const otherLines = entry?.lines?.filter((l: any) => l.id !== line.id) || [];
            const category = otherLines[0]?.Account?.type || otherLines[0]?.account?.type || 'UNCATEGORIZED';

            if (amount > 0) {
                inflows.push({ date: entry?.date, amount, category, ref: entry?.number });
                netCashFlow += amount;
            } else if (amount < 0) {
                outflows.push({ date: entry?.date, amount: Math.abs(amount), category, ref: entry?.number });
                netCashFlow += amount;
            }
        }

        return { inflows, outflows, netCashFlow };
    }

    /**
     * Balance Sheet - Professional Hierarchical View
     */
    static async getBalanceSheet(companyId: string, endDate: Date) {
        // 1. Fetch all accounts related to the company/global BS (Asset, Liability, Equity)
        const allAccounts = await prisma.account.findMany({
            where: {
                OR: [{ companyId }, { companyId: null }],
                type: { in: [AccountType.ASSET, AccountType.LIABILITY, AccountType.EQUITY] }
            },
            orderBy: { level: 'desc' } // Work from leaves upwards
        });

        // 2. Get transaction balances for all posting accounts
        const postingBalances = await prisma.journalLine.groupBy({
            by: ['accountId'],
            where: {
                OR: [
                    { Account: { companyId } },
                    { Account: { companyId: null } }
                ],
                JournalEntry: { date: { lte: endDate }, status: true }
            },
            _sum: { debit: true, credit: true }
        });

        // 3. Map to compute net balances for each account (including roll-ups)
        const accountBalances = new Map<string, number>();

        // Phase A: Identify individual posting balances
        for (const acc of allAccounts) {
            const b = postingBalances.find(item => item.accountId === acc.id);
            const debits = b?._sum.debit?.toNumber() || 0;
            const credits = b?._sum.credit?.toNumber() || 0;
            const opening = acc.openingBalance?.toNumber() || 0;
            // Net Debit = Opening(DR) + Debits - Credits
            const netDebit = (acc.openingBalanceType === 'DR' ? opening : -opening) + debits - credits;
            accountBalances.set(acc.id, netDebit);
        }

        // Phase B: Robust Recursive Rollup
        const childrenMap = new Map<string, string[]>();
        for (const acc of allAccounts) {
            if (acc.parentId) {
                if (!childrenMap.has(acc.parentId)) childrenMap.set(acc.parentId, []);
                childrenMap.get(acc.parentId)!.push(acc.id);
            }
        }

        const finalBalances = new Map<string, number>();
        const computeRollup = (accountId: string): number => {
            if (finalBalances.has(accountId)) return finalBalances.get(accountId)!;
            let total = accountBalances.get(accountId) || 0;
            const children = childrenMap.get(accountId) || [];
            for (const childId of children) {
                total += computeRollup(childId);
            }
            finalBalances.set(accountId, total);
            return total;
        };

        for (const acc of allAccounts) {
            computeRollup(acc.id);
        }

        for (const [k, v] of finalBalances.entries()) {
            accountBalances.set(k, v);
        }

        // 4. Calculate Net Profit (Income - Expense) to date
        const plBalances = await prisma.journalLine.groupBy({
            by: ['accountId'],
            where: {
                OR: [
                    { Account: { companyId, type: { in: [AccountType.INCOME, AccountType.EXPENSE] } } },
                    { Account: { companyId: null, type: { in: [AccountType.INCOME, AccountType.EXPENSE] } } }
                ],
                JournalEntry: { date: { lte: endDate }, status: true }
            },
            _sum: { debit: true, credit: true }
        });
        const incomeExpenseAccounts = await prisma.account.findMany({
            where: {
                OR: [{ companyId }, { companyId: null }],
                type: { in: [AccountType.INCOME, AccountType.EXPENSE] }
            }
        });
        let currentPeriodProfit = 0;
        for (const b of plBalances) {
            const acc = incomeExpenseAccounts.find(a => a.id === b.accountId);
            if (!acc) continue;
            const net = (b._sum.debit?.toNumber() || 0) - (b._sum.credit?.toNumber() || 0);
            if (acc.type === AccountType.INCOME) currentPeriodProfit += (-net);
            else currentPeriodProfit -= net;
        }

        // --------------------------------------------------------------------------
        // CONDENSED REPORT CONSTRUCTION (Apple Inc. Style)
        // --------------------------------------------------------------------------
        const buildSection = (type: AccountType) => {
            // Get Groups (Level 1 Parents) e.g., Current Assets
            const groups = allAccounts
                .filter(a => a.type === type && a.level === 1)
                .sort((a, b) => a.code.localeCompare(b.code));

            const resultGroups: any[] = [];

            for (const group of groups) {
                const groupBalance = accountBalances.get(group.id) || 0;

                // Find L2 Children (Items) e.g. Cash, AR
                const items = allAccounts
                    .filter(a => a.parentId === group.id && a.type === type && a.level === 2)
                    .sort((a, b) => a.code.localeCompare(b.code))
                    .map(a => {
                        const bal = accountBalances.get(a.id) || 0;
                        return {
                            name: a.name,
                            code: a.code,
                            amount: (type === AccountType.ASSET) ? bal : -bal,
                            level: a.level
                        };
                    })
                    .filter(i => Math.abs(i.amount) > 0.001);

                // If group has children items, add as a group
                if (items.length > 0) {
                    resultGroups.push({
                        name: group.name,
                        items,
                        total: (type === AccountType.ASSET) ? groupBalance : -groupBalance
                    });
                }
            }

            return resultGroups;
        };

        const assetSection = buildSection(AccountType.ASSET);
        const liabilitySection = buildSection(AccountType.LIABILITY);

        // Equity is usually flat Level 1
        const equityItems = allAccounts
            .filter(a => a.type === AccountType.EQUITY && a.level === 1)
            .map(a => {
                const bal = accountBalances.get(a.id) || 0;
                return {
                    name: a.name,
                    code: a.code,
                    amount: -bal,
                    level: a.level
                };
            })
            .filter(i => Math.abs(i.amount) > 0.001);

        if (Math.abs(currentPeriodProfit) > 0.001) {
            equityItems.push({
                name: "Current Year Profit / (Loss)",
                code: "PL-CUR",
                amount: currentPeriodProfit,
                level: 1
            });
        }

        // Calculate Totals strictly from Level 1
        const totalAssets = allAccounts
            .filter(a => a.type === AccountType.ASSET && a.level === 1)
            .reduce((sum, a) => sum + (accountBalances.get(a.id) || 0), 0);

        const totalLiabilities = allAccounts
            .filter(a => a.type === AccountType.LIABILITY && a.level === 1)
            .reduce((sum, a) => sum + -(accountBalances.get(a.id) || 0), 0);

        const totalEquity = allAccounts
            .filter(a => a.type === AccountType.EQUITY && a.level === 1)
            .reduce((sum, a) => sum + -(accountBalances.get(a.id) || 0), 0) + currentPeriodProfit;

        return {
            assetSection,
            liabilitySection,
            equityItems,
            totalAssets,
            totalLiabilities,
            totalEquity
        };
    }

    /**
     * Aging Report
     */
    static async getAgingReport(companyId: string, accountType: AccountType | 'AR' | 'AP', endDate: Date) {
        const whereClause: any = { companyId, isPosting: true };
        if (accountType === ('AR' as any)) {
            whereClause.Customer = { some: {} };
        } else if (accountType === ('AP' as any)) {
            whereClause.Supplier = { some: {} };
        } else {
            whereClause.type = accountType;
        }
        const accounts = await prisma.account.findMany({
            where: whereClause
        });

        const report: any[] = [];

        for (const acc of accounts) {
            const lines = await prisma.journalLine.findMany({
                where: {
                    accountId: acc.id,
                    Account: { companyId },
                    JournalEntry: { date: { lte: endDate }, status: true }
                },
                include: { JournalEntry: true },
                orderBy: { JournalEntry: { date: 'asc' } }
            });

            const netBalance = lines.reduce((s, l) => s + (l.debit?.toNumber() || 0) - (l.credit?.toNumber() || 0), 0);
            if (Math.abs(netBalance) < 0.01) continue;

            let b0_30 = 0, b31_60 = 0, b61_90 = 0, b90_plus = 0;
            const now = endDate.getTime();
            for (const l of lines) {
                const entry = (l as any).JournalEntry || (l as any).entry;
                const diffDays = Math.floor((now - entry.date.getTime()) / (1000 * 60 * 60 * 24));
                const amount = (l.debit?.toNumber() || 0) - (l.credit?.toNumber() || 0);
                if (diffDays <= 30) b0_30 += amount;
                else if (diffDays <= 60) b31_60 += amount;
                else if (diffDays <= 90) b61_90 += amount;
                else b90_plus += amount;
            }

            report.push({
                accountName: acc.name,
                accountCode: acc.code,
                total: netBalance,
                buckets: { "0-30": b0_30, "31-60": b31_60, "61-90": b61_90, "90+": b90_plus }
            });
        }

        return report;
    }

    /**
     * Stock Summary
     */
    static async getStockSummary(companyId: string, warehouseId?: string, productId?: string, variantId?: string) {
        const where: any = { companyId };
        if (warehouseId) where.warehouseId = warehouseId;
        if (productId) where.productId = productId;
        if (variantId) where.variantId = variantId;

        const entries = await prisma.stockLedger.findMany({
            where,
            select: {
                productId: true,
                warehouseId: true,
                stage: true,
                qtyIn: true,
                qtyOut: true,
                costRate: true,
                isEFS: true,
                batchNo: true,
                refType: true
            }
        });

        const products = await prisma.product.findMany({
            where: { companyId },
            include: { Category: true, Unit: true }
        });
        const warehouses = await prisma.warehouse.findMany({ where: { companyId } });

        const groupMap = new Map<string, {
            productId: string;
            warehouseId: string | null;
            stage: string;
            origin: 'LOCAL' | 'IMPORT';
            isEFS: boolean;
            isService: boolean;
            stock: number;
            totalAmount: number;
        }>();

        for (const e of entries) {
            const prod = products.find(p => p.id === e.productId);
            const isService = Boolean(prod?.isService);
            let isEFS = Boolean(e.isEFS);
            const batch = e.batchNo || '';
            let origin: 'LOCAL' | 'IMPORT' = 'LOCAL';

            if (e.refType === 'IMPORT_INVOICE' || isEFS || batch.includes('[EFS]') || batch.includes('[IMPORT]')) {
                origin = 'IMPORT';
                if (batch.includes('[EFS]')) isEFS = true;
            }

            const stage = isService ? 'SERVICE' : (e.stage || 'RAW');
            const key = `${e.productId}_${e.warehouseId || 'null'}_${stage}_${origin}_${isEFS}`;
            const qty = (Number(e.qtyIn) || 0) - (Number(e.qtyOut) || 0);
            const rate = Number(e.costRate) || 0;
            const amount = qty * rate;

            const existing = groupMap.get(key) || {
                productId: e.productId,
                warehouseId: e.warehouseId,
                stage,
                origin,
                isEFS,
                isService,
                stock: 0,
                totalAmount: 0
            };
            existing.stock += qty;
            existing.totalAmount += amount;
            groupMap.set(key, existing);
        }

        return Array.from(groupMap.values()).map(s => {
            const prod = products.find(p => p.id === s.productId);
            const wh = warehouses.find(w => w.id === s.warehouseId);
            const avgRate = s.stock > 0 ? (s.totalAmount / s.stock) : 0;
            return {
                productName: prod?.name,
                productCode: prod?.code,
                hsCode: prod?.hsCode || '-',
                category: prod?.Category?.name || '-',
                unit: prod?.Unit?.name || 'KG',
                warehouse: wh?.name || '-',
                stage: s.isService ? 'SERVICE' : (s.stage || 'RAW'),
                origin: s.origin,
                isEFS: s.isEFS,
                isService: s.isService,
                stock: Number(s.stock.toFixed(2)),
                avgRate: Number(avgRate.toFixed(2)),
                totalAmount: Number(s.totalAmount.toFixed(2))
            };
        });
    }

    /**
     * Item-wise Stock Report (Aggregated across warehouses)
     */
    static async getStockItemWise(companyId: string, warehouseId?: string, variantId?: string) {
        const where: any = { companyId };
        if (warehouseId) where.warehouseId = warehouseId;
        if (variantId) where.variantId = variantId;

        const entries = await prisma.stockLedger.findMany({
            where,
            select: {
                productId: true,
                variantId: true,
                stage: true,
                qtyIn: true,
                qtyOut: true,
                costRate: true,
                isEFS: true,
                batchNo: true,
                refType: true
            }
        });

        const products = await prisma.product.findMany({
            where: { companyId },
            include: { Unit: true, Category: true, ProductVariant: true }
        });

        const groupMap = new Map<string, {
            productId: string;
            variantId: string | null;
            stage: string;
            origin: 'LOCAL' | 'IMPORT';
            isEFS: boolean;
            isService: boolean;
            stock: number;
            totalAmount: number;
        }>();

        for (const e of entries) {
            const prod = products.find(p => p.id === e.productId);
            const isService = Boolean(prod?.isService);
            let isEFS = Boolean(e.isEFS);
            const batch = e.batchNo || '';
            let origin: 'LOCAL' | 'IMPORT' = 'LOCAL';

            if (e.refType === 'IMPORT_INVOICE' || isEFS || batch.includes('[EFS]') || batch.includes('[IMPORT]')) {
                origin = 'IMPORT';
                if (batch.includes('[EFS]')) isEFS = true;
            }

            const stage = isService ? 'SERVICE' : (e.stage || 'RAW');
            const key = `${e.productId}_${e.variantId || 'null'}_${stage}_${origin}_${isEFS}`;
            const qty = (Number(e.qtyIn) || 0) - (Number(e.qtyOut) || 0);
            const rate = Number(e.costRate) || 0;
            const amount = qty * rate;

            const existing = groupMap.get(key) || {
                productId: e.productId,
                variantId: e.variantId,
                stage,
                origin,
                isEFS,
                isService,
                stock: 0,
                totalAmount: 0
            };
            existing.stock += qty;
            existing.totalAmount += amount;
            groupMap.set(key, existing);
        }

        return Array.from(groupMap.values()).map(s => {
            const prod = products.find(p => p.id === s.productId);
            const variant = prod?.ProductVariant?.find((v: any) => v.id === s.variantId);
            const avgRate = s.stock > 0 ? (s.totalAmount / s.stock) : 0;
            return {
                id: s.productId,
                variantId: s.variantId,
                productName: prod?.name,
                variantName: variant?.name || '-',
                productCode: variant?.sku || prod?.code,
                hsCode: prod?.hsCode || '-',
                category: prod?.Category?.name || '-',
                unit: prod?.Unit?.name || '-',
                stage: s.isService ? 'SERVICE' : (s.stage || 'RAW'),
                origin: s.origin,
                isEFS: s.isEFS,
                isService: s.isService,
                stock: Number(s.stock.toFixed(2)),
                avgRate: Number(avgRate.toFixed(2)),
                totalAmount: Number(s.totalAmount.toFixed(2))
            };
        });
    }

    /**
     * Stock Ledger
     */
    static async getStockLedger(companyId: string, productId: string, warehouseId?: string | undefined, startDate?: Date, endDate?: Date, variantId?: string) {
        const where: any = { companyId, productId };
        if (warehouseId) where.warehouseId = warehouseId;
        if (variantId) where.variantId = variantId;
        if (startDate || endDate) {
            where.createdAt = {};
            if (startDate) where.date = { gte: startDate }; // Changed from createdAt to date
            if (endDate) where.date = { lte: endDate };
        }

        const entries = await prisma.stockLedger.findMany({
            where,
            orderBy: { date: 'asc' }, // Changed from createdAt to date
            include: { Product: true, Warehouse: true }
        });

        // Collect Ref IDs for batch fetching
        const grnIds = entries.filter(e => e.refType === 'GRN').map(e => e.refId);
        const piIds = entries.filter(e => ['PURCHASE', 'INVOICE', 'IMPORT_INVOICE'].includes(e.refType)).map(e => e.refId);
        const siIds = entries.filter(e => ['SALE', 'SALES_INVOICE'].includes(e.refType)).map(e => e.refId);
        const returnIds = entries.filter(e => e.refType === 'RETURN').map(e => e.refId);
        const salesReturnIds = entries.filter(e => e.refType === 'SALES_RETURN').map(e => e.refId);
        const prodIds = Array.from(new Set(entries.filter(e => e.refType === 'PRODUCTION').map(e => e.refId)));

        // Fetch Metadata
        const [grns, purchaseInvoices, salesInvoices, purchaseReturns, salesReturns, prodRecords, prodOutputBatches] = await Promise.all([
            grnIds.length > 0 ? prisma.gRN.findMany({ where: { id: { in: grnIds } }, select: { id: true, grnNo: true } }) : [],
            piIds.length > 0 ? prisma.purchaseInvoice.findMany({ where: { id: { in: piIds } }, select: { id: true, invoiceNo: true } }) : [],
            siIds.length > 0 ? prisma.salesInvoice.findMany({ where: { id: { in: siIds } }, select: { id: true, invoiceNo: true } }) : [],
            returnIds.length > 0 ? prisma.purchaseReturn.findMany({ where: { id: { in: returnIds } }, select: { id: true, returnNo: true } }) : [],
            salesReturnIds.length > 0 ? prisma.salesReturn.findMany({ where: { id: { in: salesReturnIds } }, select: { id: true, returnNo: true } }) : [],
            prodIds.length > 0 ? prisma.productionRecord.findMany({
                where: { id: { in: prodIds } },
                select: { id: true, Product: { select: { name: true, hsCode: true } } }
            }) : [],
            prodIds.length > 0 ? prisma.stockLedger.findMany({
                where: { companyId, refType: 'PRODUCTION', refId: { in: prodIds }, qtyIn: { gt: 0 } },
                select: { refId: true, batchNo: true }
            }) : [],
        ]);

        const prodRecordMap = new Map(prodRecords.map(p => [p.id, p]));
        const prodBatchMap = new Map<string, string>();
        for (const pb of prodOutputBatches) {
            if (pb.refId && pb.batchNo && !prodBatchMap.has(pb.refId)) {
                prodBatchMap.set(pb.refId, pb.batchNo.split(' [')[0]);
            }
        }

        let balance = 0;
        return entries.map(e => {
            const inward = Math.round((e.qtyIn?.toNumber() || 0) * 10000) / 10000;
            const outward = Math.round((e.qtyOut?.toNumber() || 0) * 10000) / 10000;
            balance = Math.round((balance + (inward - outward)) * 10000) / 10000;

            let refNo = e.refId;
            if (e.refType === 'GRN') refNo = grns.find(g => g.id === e.refId)?.grnNo || e.refId;

            if (['PURCHASE', 'INVOICE', 'IMPORT_INVOICE'].includes(e.refType)) {
                refNo = purchaseInvoices.find(p => p.id === e.refId)?.invoiceNo || e.refId;
            }

            if (e.refType === 'RETURN') {
                refNo = purchaseReturns.find(r => r.id === e.refId)?.returnNo || e.refId;
            }

            if (['SALE', 'SALES_INVOICE'].includes(e.refType)) {
                refNo = salesInvoices.find(s => s.id === e.refId)?.invoiceNo || e.refId;
            }

            if (e.refType === 'SALES_RETURN') {
                refNo = salesReturns.find(s => s.id === e.refId)?.returnNo || e.refId;
            }

            if (e.refType === 'PRODUCTION') {
                const prodRec = prodRecordMap.get(e.refId);
                const batchTag = prodBatchMap.get(e.refId);
                const settleMatch = e.batchNo?.match(/^STOCK-SETTLE-\[([^\]]+)\]/);
                const targetLabel = prodRec?.Product?.name
                    ? `${prodRec.Product.name}${prodRec.Product.hsCode ? ` (${prodRec.Product.hsCode})` : ''}`
                    : '';
                if (settleMatch) {
                    refNo = targetLabel ? `${settleMatch[1]} • ${targetLabel}` : settleMatch[1];
                } else if (batchTag || targetLabel) {
                    refNo = [batchTag, targetLabel].filter(Boolean).join(' • ');
                } else {
                    refNo = `BATCH-${e.refId.slice(-6).toUpperCase()}`;
                }
            }

            return {
                ...e,
                qtyIn: inward,
                qtyOut: outward,
                product: e.Product,
                warehouse: e.Warehouse,
                refNo,
                balance
            };
        });
    }

    /**
     * Dashboard Statistics
     */
    static async getDashboardStats(companyId: string) {
        // Find active FY
        const activeFY = await prisma.financialYear.findFirst({
            where: { companyId, isOpen: true },
            orderBy: { startDate: 'desc' }
        });

        let startDate, endDate;
        if (activeFY) {
            startDate = new Date(activeFY.startDate);
            endDate = new Date(activeFY.endDate);
            if (endDate <= startDate) {
                endDate.setFullYear(endDate.getFullYear() + 1);
            }
        } else {
            const now = new Date();
            startDate = new Date(now.getFullYear(), 0, 1);
            endDate = new Date(now.getFullYear(), 11, 31);
        }

        const sales = await prisma.journalLine.aggregate({
            where: {
                Account: { type: AccountType.INCOME, companyId },
                JournalEntry: { date: { gte: startDate, lte: endDate }, status: true }
            },
            _sum: { credit: true, debit: true }
        });
        const totalSales = (sales._sum.credit?.toNumber() || 0) - (sales._sum.debit?.toNumber() || 0);

        const receivables = await prisma.journalLine.aggregate({
            where: {
                Account: {
                    companyId,
                    type: AccountType.ASSET,
                    OR: [
                        { name: { contains: 'Receivable', mode: 'insensitive' } },
                        { Customer: { some: {} } }
                    ],
                    NOT: { name: { contains: 'Tax', mode: 'insensitive' } }
                },
                JournalEntry: { date: { lte: endDate }, status: true }
            },
            _sum: { debit: true, credit: true }
        });

        const payables = await prisma.journalLine.aggregate({
            where: {
                Account: {
                    companyId,
                    type: AccountType.LIABILITY,
                    OR: [
                        { name: { contains: 'Payable', mode: 'insensitive' } },
                        { Supplier: { some: {} } }
                    ],
                    NOT: { name: { contains: 'Tax', mode: 'insensitive' } }
                },
                JournalEntry: { date: { lte: endDate }, status: true }
            },
            _sum: { debit: true, credit: true }
        });

        const purchaseInvoices = await prisma.purchaseInvoice.findMany({
            where: {
                companyId,
                status: { not: 'DRAFT' },
                date: { gte: startDate, lte: endDate }
            },
            select: { date: true, totalAmount: true }
        });
        let totalPurchasesAmt = purchaseInvoices.reduce((s, inv) => s + Number(inv.totalAmount || 0), 0);
        if (totalPurchasesAmt === 0) {
            const purchasesAgg = await prisma.journalLine.aggregate({
                where: {
                    Account: { type: AccountType.EXPENSE, name: { contains: 'Purchase', mode: 'insensitive' }, companyId },
                    JournalEntry: { date: { gte: startDate, lte: endDate }, status: true }
                },
                _sum: { debit: true, credit: true }
            });
            totalPurchasesAmt = (purchasesAgg._sum.debit?.toNumber() || 0) - (purchasesAgg._sum.credit?.toNumber() || 0);
        }

        const stock = await prisma.stockLedger.groupBy({
            by: ['productId'],
            where: { companyId, date: { lte: endDate } },
            _sum: { qtyIn: true, qtyOut: true }
        });
        
        // Generate chart data: grouped by month within FY
        const salesLines = await prisma.journalLine.findMany({
            where: {
                Account: { type: AccountType.INCOME, companyId },
                JournalEntry: { date: { gte: startDate, lte: endDate }, status: true }
            },
            select: { credit: true, debit: true, JournalEntry: { select: { date: true } } }
        });

        const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
        const chartDataMap = new Map<string, { revenue: number; purchases: number }>();

        let current = new Date(startDate);
        while (current <= endDate) {
            const m = monthNames[current.getMonth()];
            if (!chartDataMap.has(m)) chartDataMap.set(m, { revenue: 0, purchases: 0 });
            current.setMonth(current.getMonth() + 1);
        }

        for (const line of salesLines) {
            const entry = (line as any).JournalEntry || (line as any).entry;
            const m = monthNames[entry.date.getMonth()];
            const net = (line.credit?.toNumber() || 0) - (line.debit?.toNumber() || 0);
            if (chartDataMap.has(m)) {
                chartDataMap.get(m)!.revenue += net;
            }
        }

        for (const inv of purchaseInvoices) {
            const m = monthNames[new Date(inv.date).getMonth()];
            if (chartDataMap.has(m)) {
                chartDataMap.get(m)!.purchases += Number(inv.totalAmount || 0);
            }
        }

        const chartData = Array.from(chartDataMap.entries()).map(([name, vals]) => ({
            name,
            revenue: Math.round(vals.revenue),
            purchases: Math.round(vals.purchases)
        }));

        const currency = await prisma.currency.findFirst({
            where: { companyId, isBase: true }
        });

        // Operational Metrics: Production Accruals, Stage Stock, Cash & Bank, Draft Import Bills
        const [pendingAccruals, stageStockGroups, totalProductionBatches, draftInvoicesCount, cashBankAgg] = await Promise.all([
            prisma.productionAccrual.findMany({
                where: { companyId, status: { in: ['PENDING', 'PARTIAL'] } },
                select: {
                    id: true,
                    accrualNo: true,
                    productionId: true,
                    stage: true,
                    serviceType: true,
                    qty: true,
                    billedQty: true,
                    rate: true,
                    amount: true,
                    date: true,
                    Product: { select: { name: true, hsCode: true } },
                    Unit: { select: { code: true } },
                    ProductionRecord: { select: { id: true } }
                },
                orderBy: { date: 'desc' }
            }),
            prisma.stockLedger.groupBy({
                by: ['stage', 'isEFS'],
                where: { companyId, date: { lte: endDate } },
                _sum: { qtyIn: true, qtyOut: true }
            }),
            prisma.productionRecord.count({ where: { companyId } }),
            prisma.purchaseInvoice.count({ where: { companyId, status: 'DRAFT' } }),
            prisma.journalLine.aggregate({
                where: {
                    Account: {
                        companyId,
                        type: AccountType.ASSET,
                        OR: [
                            { name: { contains: 'Cash', mode: 'insensitive' } },
                            { name: { contains: 'Bank', mode: 'insensitive' } }
                        ]
                    },
                    JournalEntry: { date: { lte: endDate }, status: true }
                },
                _sum: { debit: true, credit: true }
            })
        ]);

        const unsettledBatchSet = new Set<string>();
        let remainingAccrualLiability = 0;
        let pendingYarnQty = 0;
        let pendingDyeingQty = 0;
        const recentPendingAccruals = pendingAccruals.slice(0, 5).map((acc) => {
            const totalQty = Number(acc.qty || 0);
            const billed = Number(acc.billedQty || 0);
            const remQty = Math.max(0, totalQty - billed);
            const rate = Number(acc.rate || 0);
            const remAmt = totalQty > 0 ? (remQty * (Number(acc.amount || 0) / totalQty)) : remQty * rate;
            return {
                id: acc.id,
                accrualNo: acc.accrualNo,
                batchId: acc.productionId,
                batchNo: acc.ProductionRecord?.id ? `BATCH-${acc.ProductionRecord.id.slice(0, 6).toUpperCase()}` : acc.accrualNo,
                productName: acc.Product?.name || 'Item',
                hsCode: acc.Product?.hsCode || null,
                stage: acc.serviceType || acc.stage || 'FINISH',
                remainingQty: remQty,
                remainingAmount: remAmt,
                unit: acc.Unit?.code || 'KG'
            };
        });

        for (const acc of pendingAccruals) {
            unsettledBatchSet.add(acc.productionId || acc.id);
            const totalQty = Number(acc.qty || 0);
            const billed = Number(acc.billedQty || 0);
            const remQty = Math.max(0, totalQty - billed);
            const rate = Number(acc.rate || 0);
            const remAmt = totalQty > 0 ? (remQty * (Number(acc.amount || 0) / totalQty)) : remQty * rate;
            remainingAccrualLiability += remAmt;
            const st = String(acc.serviceType || acc.stage || '').toUpperCase();
            if (st === 'RAW' || st === 'YARN') pendingYarnQty += remQty;
            else pendingDyeingQty += remQty;
        }

        let totalStockQty = 0;
        let efsStockQty = 0;
        let nonEfsStockQty = 0;
        const stockByStage: Record<string, number> = { RAW: 0, GREY: 0, FINISH: 0 };
        for (const g of stageStockGroups) {
            const net = (g._sum.qtyIn?.toNumber() || 0) - (g._sum.qtyOut?.toNumber() || 0);
            totalStockQty += net;
            if (g.isEFS) efsStockQty += net;
            else nonEfsStockQty += net;
            const stKey = g.stage || 'RAW';
            stockByStage[stKey] = (stockByStage[stKey] || 0) + net;
        }

        const cashAndBankBalance = (cashBankAgg._sum.debit?.toNumber() || 0) - (cashBankAgg._sum.credit?.toNumber() || 0);

        return {
            monthlySales: totalSales,
            totalPurchases: totalPurchasesAmt,
            totalReceivables: (receivables._sum.debit?.toNumber() || 0) - (receivables._sum.credit?.toNumber() || 0),
            totalPayables: (payables._sum.credit?.toNumber() || 0) - (payables._sum.debit?.toNumber() || 0),
            totalStockItems: stock.length,
            netProfit: totalSales - totalPurchasesAmt,
            currency: currency?.symbol || 'Rs',
            chartData,
            activeFY: activeFY?.name || 'Current Year',
            cashAndBankBalance,
            draftInvoicesCount,
            productionOps: {
                totalBatches: totalProductionBatches,
                unsettledBatchesCount: unsettledBatchSet.size,
                pendingAccrualsCount: pendingAccruals.length,
                remainingLiability: remainingAccrualLiability,
                pendingYarnQty,
                pendingDyeingQty,
                recentPendingAccruals
            },
            stockSnapshot: {
                totalQty: totalStockQty,
                efsQty: efsStockQty,
                nonEfsQty: nonEfsStockQty,
                rawQty: stockByStage.RAW || 0,
                greyQty: stockByStage.GREY || 0,
                finishQty: stockByStage.FINISH || 0
            }
        };
    }

    /**
     * Super Admin Dashboard Stats (Global)
     */
    static async getSuperAdminStats() {
        // 1. Total Companies
        const companiesCount = await prisma.company.count({ where: { deletedAt: null } });

        // 2. Total Users
        const usersCount = await prisma.user.count();

        // 3. Global Revenue (This Month)
        const now = new Date();
        const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

        const globalSales = await prisma.journalLine.aggregate({
            where: {
                Account: { type: AccountType.INCOME },
                JournalEntry: { date: { gte: startOfMonth }, status: true }
            },
            _sum: { credit: true }
        });

        // 4. Companies created this month
        const newCompanies = await prisma.company.count({
            where: { createdAt: { gte: startOfMonth } }
        });

        return {
            totalCompanies: companiesCount,
            totalUsers: usersCount,
            globalMonthlyRevenue: globalSales._sum.credit?.toNumber() || 0,
            newCompaniesThisMonth: newCompanies
        };
    }

    /**
     * Role-Based Stats
     */
    static async getRoleBasedStats(companyId: string, role: string) {
        const now = new Date();
        const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

        if (role === 'SALES') {
            const mySales = await prisma.salesInvoice.aggregate({
                where: { companyId, date: { gte: startOfMonth } },
                _sum: { totalAmount: true },
                _count: { id: true }
            });
            const pendingOrders = await prisma.salesOrder.count({
                where: { companyId, status: 'PENDING' }
            });
            return {
                monthlySales: mySales._sum.totalAmount?.toNumber() || 0,
                invoiceCount: mySales._count.id,
                pendingOrders
            };
        }

        if (role === 'PURCHASE') {
            const monthPurchases = await prisma.purchaseInvoice.aggregate({
                where: { companyId, date: { gte: startOfMonth } },
                _sum: { totalAmount: true }
            });
            const pendingPO = await prisma.purchaseOrder.count({
                where: { companyId, status: 'PENDING' }
            });
            return {
                monthlyPurchases: monthPurchases._sum.totalAmount?.toNumber() || 0,
                pendingPO
            };
        }

        if (role === 'WAREHOUSE') {
            const lowStock = await prisma.product.count({
                where: {
                    companyId,
                    // simplified low stock check, ideally needs stock ledger calculation
                }
            });
            return {
                lowStockItems: 0,
                pendingDelivery: await prisma.salesOrder.count({ where: { companyId, status: { in: ['APPROVED', 'PENDING'] } } }),
                pendingGRN: await prisma.purchaseOrder.count({ where: { companyId, status: { in: ['APPROVED', 'PENDING'] } } })
            };
        }

        return {};
    }

    /**
     * Tax Summary
     */
    static async getTaxSummary(companyId: string, startDate: Date, endDate: Date) {
        const taxes = await prisma.journalLine.groupBy({
            by: ['accountId'],
            where: {
                Account: { name: { contains: 'Tax' }, companyId },
                JournalEntry: { date: { gte: startDate, lte: endDate }, status: true }
            },
            _sum: { debit: true, credit: true }
        });

        const accounts = await prisma.account.findMany({ where: { companyId } });

        return taxes.map(t => {
            const acc = accounts.find(a => a.id === t.accountId);
            const net = (t._sum.credit?.toNumber() || 0) - (t._sum.debit?.toNumber() || 0);
            return {
                name: acc?.name,
                code: acc?.code,
                netTax: net
            };
        });
    }

    /**
     * Voucher Register
     */
    static async getVoucherRegister(companyId: string, type: string, startDate: Date, endDate: Date) {
        const where: any = {
            lines: { some: { Account: { companyId } } },
            date: { gte: startDate, lte: endDate },
            status: true
        };
        if (type !== 'ALL') {
            where.type = type;
        }

        const entries = await prisma.journalEntry.findMany({
            where,
            include: {
                lines: { include: { Account: true } }
            },
            orderBy: { date: 'asc' }
        });

        return entries.map(e => ({
            ...e,
            lines: e.lines.map(l => ({
                ...l,
                account: (l as any).Account || (l as any).account
            }))
        }));
    }

    /**
     * Trading Account (Gross Profit)
     */
    static async getTradingAccount(companyId: string, startDate: Date, endDate: Date) {
        // 1. Opening Stock (Value at startDate)
        const calculateStockValue = async (date: Date) => {
            const entries = await prisma.stockLedger.findMany({
                where: {
                    companyId,
                    date: { lt: date }
                }
            });

            const stockMap = new Map<string, { qty: number, value: number }>();

            for (const entry of entries) {
                const key = `${entry.productId}-${entry.variantId || 'null'}`;
                const curr = stockMap.get(key) || { qty: 0, value: 0 };

                const qtyIn = entry.qtyIn?.toNumber() || 0;
                const qtyOut = entry.qtyOut?.toNumber() || 0;
                const rate = entry.costRate?.toNumber() || 0;

                curr.value += (qtyIn * rate) - (qtyOut * rate);
                curr.qty += (qtyIn - qtyOut);
                stockMap.set(key, curr);
            }

            let totalValue = 0;
            for (const val of stockMap.values()) {
                totalValue += val.value;
            }
            return totalValue;
        };

        const openingStock = await calculateStockValue(startDate);
        const closingStock = await calculateStockValue(endDate);

        // 2. Purchases (Direct Expenses)
        const expenseAccounts = await prisma.account.findMany({
            where: {
                companyId,
                type: AccountType.EXPENSE,
                isPosting: true
            }
        });

        const directExpenseAccounts = expenseAccounts.filter(a =>
            a.name.toLowerCase().includes('purchase') ||
            a.name.toLowerCase().includes('cost of goods') ||
            a.name.toLowerCase().includes('cogs') ||
            a.name.toLowerCase().includes('freight') ||
            a.name.toLowerCase().includes('wages') ||
            a.name.toLowerCase().includes('custom')
        );
        const directAccountIds = directExpenseAccounts.map(a => a.id);

        const purchaseLines = await prisma.journalLine.aggregate({
            where: {
                accountId: { in: directAccountIds },
                JournalEntry: { date: { gte: startDate, lte: endDate }, status: true }
            },
            _sum: { debit: true, credit: true }
        });

        const purchasesTotal = (purchaseLines._sum.debit?.toNumber() || 0) - (purchaseLines._sum.credit?.toNumber() || 0);

        // 3. Sales (Revenue)
        const incomeAccounts = await prisma.account.findMany({
            where: { companyId, type: AccountType.INCOME, isPosting: true }
        });
        const incomeAccountIds = incomeAccounts.map(a => a.id);

        const salesLines = await prisma.journalLine.aggregate({
            where: {
                accountId: { in: incomeAccountIds },
                JournalEntry: { date: { gte: startDate, lte: endDate }, status: true }
            },
            _sum: { debit: true, credit: true }
        });

        const salesTotal = (salesLines._sum.credit?.toNumber() || 0) - (salesLines._sum.debit?.toNumber() || 0);

        // 4. Structure Result
        const debitSide = [
            { name: "Opening Stock", amount: openingStock },
            { name: "Purchases & Direct Expenses", amount: purchasesTotal }
        ];

        const creditSide = [
            { name: "Sales / Revenue", amount: salesTotal },
            { name: "Closing Stock", amount: closingStock }
        ];

        const totalDebits = openingStock + purchasesTotal;
        const totalCredits = salesTotal + closingStock;
        const grossProfit = totalCredits - totalDebits;

        return {
            debitSide,
            creditSide,
            totalDebits,
            totalCredits,
            grossProfit
        };
    }

    static async getConsolidatedTrialBalance(endDate: Date) {
        // 1. Fetch all active companies
        const companies = await prisma.company.findMany({
            where: { deletedAt: null },
            select: { id: true, name: true },
            orderBy: { name: 'asc' }
        });

        // 2. Fetch TB for each company
        const consolidatedMap = new Map<string, {
            code: string,
            name: string,
            type: string,
            companies: Record<string, number>,
            totalDebit: number,
            totalCredit: number
        }>();

        for (const company of companies) {
            const tb = await this.getTrialBalance(company.id, endDate);
            for (const line of tb) {
                const key = line.accountCode;
                const existing = consolidatedMap.get(key) || {
                    code: line.accountCode,
                    name: line.accountName,
                    type: line.type,
                    companies: {},
                    totalDebit: 0,
                    totalCredit: 0
                };

                existing.companies[company.id] = line.debit - line.credit; // Net val
                existing.totalDebit += line.debit;
                existing.totalCredit += line.credit;

                consolidatedMap.set(key, existing);
            }
        }

        // 3. Format Result
        const report = Array.from(consolidatedMap.values()).sort((a, b) => a.code.localeCompare(b.code));

        return {
            companies,
            report
        };
    }

    /**
     * Helper to merge hierarchical reports
     */
    private static mergeTrees(
        baseNodes: any[],
        newNodes: any[],
        companyId: string,
        mergedFn: (node: any, amount: number, companyId: string) => void
    ) {
        // Flatten newNodes for easier lookup
        const flatten = (nodes: any[]): any[] => {
            let res: any[] = [];
            for (const n of nodes) {
                res.push(n);
                if (n.children) res = res.concat(flatten(n.children));
                if (n.items) res = res.concat(flatten(n.items)); // For BS structure
            }
            return res;
        };
        const flatNew = flatten(newNodes);

        // Recursive merge into baseNodes
        // Actually, better to rebuild the tree from a Map of all codes
        return; // This approach is too complex for simple merge.
    }

    // SIMPLIFIED APPROACH:
    // We already have generic "Get Report for Company"
    // We will return a structure that mimics the single report but amounts are objects { [compId]: val, total: val }
    // To do this, we'll collect all nodes from all companies into a Map<Code, Node>
    // Then reconstruct the tree.

    static async getConsolidatedProfitLoss(startDate: Date, endDate: Date) {
        const companies = await prisma.company.findMany({
            where: { deletedAt: null },
            select: { id: true, name: true },
            orderBy: { name: 'asc' }
        });

        // Map<Code, { name, level, isPosting, type, amounts: {}, total: 0 }>
        const accountMap = new Map<string, any>();

        // We need to fetch flat structures to build the map easily.
        // Re-using getProfitLoss internal logic would be best but it's private.
        // We'll call getProfitLoss and flatten the result.

        const flattenTree = (nodes: any[], type: string) => {
            let res: any[] = [];
            for (const node of nodes) {
                res.push({ ...node, reportType: type });
                if (node.children) res = res.concat(flattenTree(node.children, type));
            }
            return res;
        };

        for (const company of companies) {
            const pl = await this.getProfitLoss(company.id, startDate, endDate);
            const flatIncome = flattenTree(pl.income, 'INCOME');
            const flatExpense = flattenTree(pl.expense, 'EXPENSE');

            [...flatIncome, ...flatExpense].forEach(item => {
                const key = item.code;
                const existing = accountMap.get(key) || {
                    code: item.code,
                    name: item.name,
                    level: item.level,
                    isPosting: item.isPosting,
                    reportType: item.reportType,
                    companies: {},
                    total: 0
                };

                existing.companies[company.id] = item.amount;
                existing.total += item.amount;
                accountMap.set(key, existing);
            });
        }

        // Rebuild Trees
        const buildTree = (type: string) => {
            const nodes = Array.from(accountMap.values())
                .filter(n => n.reportType === type)
                .sort((a, b) => a.code.localeCompare(b.code));

            // Basic hierarchy reconstruction based on levels
            // Assuming strict COA structure where parent code is prefix? Or just using levels.
            // Since we don't have parentId here easily, we rely on the fact that getProfitLoss returned a tree.
            // But we flattened it.
            // To reconstruct, we need parent linkage. 
            // The simpliest way for Consolidated View is FLATTENED LIST with indentation (level).
            // Frontend can render it.
            return nodes;
        };

        return {
            companies,
            income: buildTree('INCOME'),
            expense: buildTree('EXPENSE')
        };
    }

    static async getConsolidatedBalanceSheet(endDate: Date) {
        const companies = await prisma.company.findMany({
            where: { deletedAt: null },
            select: { id: true, name: true },
            orderBy: { name: 'asc' }
        });

        const accountMap = new Map<string, any>();

        const flattenBS = (section: any[], type: string) => {
            let res: any[] = [];
            for (const group of section) {
                // Groups in BS (Level 1)
                res.push({ code: group.code, name: group.name, amount: group.total || group.amount, level: 1, type }); // Group Header
                if (group.items) {
                    for (const item of group.items) {
                        res.push({ ...item, level: 2, type });
                    }
                }
            }
            return res;
        };

        for (const company of companies) {
            const bs = await this.getBalanceSheet(company.id, endDate);

            // Assets
            const assets = flattenBS(bs.assetSection, 'ASSET');
            // Liabilities
            const liabilities = flattenBS(bs.liabilitySection, 'LIABILITY');
            // Equity
            const equity = bs.equityItems.map((i: any) => ({ ...i, type: 'EQUITY' }));

            [...assets, ...liabilities, ...equity].forEach(item => {
                if (!item.code) return; // Skip if no code (e.g. profit line might need handling)
                const key = item.code;
                const existing = accountMap.get(key) || {
                    code: item.code,
                    name: item.name,
                    level: item.level,
                    type: item.type,
                    companies: {},
                    total: 0
                };

                existing.companies[company.id] = item.amount;
                existing.total += item.amount;
                accountMap.set(key, existing);
            });
        }

        const buildList = (type: string) => {
            return Array.from(accountMap.values())
                .filter(n => n.type === type)
                .sort((a, b) => a.code.localeCompare(b.code));
        }

        return {
            companies,
            assets: buildList('ASSET'),
            liabilities: buildList('LIABILITY'),
            equity: buildList('EQUITY')
        };
    }
}
