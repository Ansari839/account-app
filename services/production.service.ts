import prisma from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { VoucherService } from "./voucher.service";

export class ProductionService {
    
    static async getAll(companyId: string) {
        const records = await prisma.productionRecord.findMany({
            where: { companyId },
            include: {
                Product: { include: { Unit: true } },
                Warehouse: true,
                ProductionInput: {
                    include: { Product: true }
                },
                ProductionOverhead: true
            },
            orderBy: { date: 'desc' }
        });

        // Fetch batchNo / File / Lot metadata from StockLedger in a single query
        const recordIds = records.map(r => r.id);
        const ledgers = recordIds.length > 0
            ? await prisma.stockLedger.findMany({
                where: {
                    companyId,
                    refType: 'PRODUCTION',
                    refId: { in: recordIds },
                    qtyIn: { gt: 0 }
                },
                select: { refId: true, batchNo: true }
            })
            : [];

        const batchMap = new Map<string, string>();
        for (const l of ledgers) {
            if (l.refId && l.batchNo && !batchMap.has(l.refId)) {
                batchMap.set(l.refId, l.batchNo);
            }
        }

        // Fetch ProductionAccruals in one batched query (with raw SQL fallback) to compute Settlement Status
        const accrualMap = new Map<string, Array<{ status: string; qty: number; billedQty: number }>>();
        if (recordIds.length > 0) {
            try {
                let accRows: any[] = [];
                const accModel = (prisma as any).productionAccrual;
                if (accModel?.findMany) {
                    accRows = await accModel.findMany({
                        where: { companyId, productionId: { in: recordIds } },
                        select: { productionId: true, status: true, qty: true, billedQty: true }
                    });
                } else {
                    accRows = await prisma.$queryRaw<any[]>`
                        SELECT "productionId", "status", "qty", "billedQty"
                        FROM "ProductionAccrual"
                        WHERE "companyId" = ${companyId}
                          AND "productionId" IS NOT NULL
                    `;
                }
                for (const a of accRows) {
                    if (!a.productionId) continue;
                    const list = accrualMap.get(a.productionId) || [];
                    list.push({
                        status: a.status,
                        qty: Number(a.qty || 0),
                        billedQty: Number(a.billedQty || 0)
                    });
                    accrualMap.set(a.productionId, list);
                }
            } catch (e) {
                console.warn("[ProductionService.getAll] Could not load accruals for settlement status:", e);
            }
        }

        return records.map(r => {
            const rawBatchNo = batchMap.get(r.id) || null;
            let cleanBatchNo = rawBatchNo || '';
            let lotNumber: string | null = null;
            let balesCount: string | null = null;
            let outputUom: string | null = r.Product?.Unit?.code || null;
            let netWeightKg: number | null = null;

            if (rawBatchNo) {
                if (rawBatchNo.includes(' [')) {
                    cleanBatchNo = rawBatchNo.split(' [')[0];
                }
                const uomMatch = rawBatchNo.match(/\[(\d+(?:\.\d+)?)\s*([A-Za-z]+)/i);
                if (uomMatch && uomMatch[2]) {
                    outputUom = uomMatch[2].toUpperCase();
                }
                const netMatch = rawBatchNo.match(/Net:\s*([\d.]+)\s*KG/i);
                if (netMatch) {
                    netWeightKg = parseFloat(netMatch[1]);
                }
                const lotMatch = rawBatchNo.match(/Lot:\s*([^|\]]+)/i);
                if (lotMatch && lotMatch[1]) {
                    lotNumber = lotMatch[1].trim();
                }
                const balesMatch = rawBatchNo.match(/Bales:\s*([^|\]]+)/i);
                if (balesMatch && balesMatch[1]) {
                    balesCount = balesMatch[1].trim();
                }
            }

            const totalRawInputKg = r.ProductionInput.reduce(
                (sum, i) => sum + Number(i.quantity || 0),
                0
            );
            const effectiveNetKg =
                netWeightKg && netWeightKg > 0
                    ? netWeightKg
                    : outputUom === 'KG'
                        ? Number(r.outputQuantity || 0)
                        : 0;
            const wastageKg =
                totalRawInputKg > effectiveNetKg && effectiveNetKg > 0
                    ? Math.round((totalRawInputKg - effectiveNetKg) * 100) / 100
                    : 0;
            const wastagePct =
                totalRawInputKg > 0 && effectiveNetKg > 0 && totalRawInputKg >= effectiveNetKg
                    ? Math.round(((totalRawInputKg - effectiveNetKg) / totalRawInputKg) * 10000) / 100
                    : 0;

            const recAccruals = accrualMap.get(r.id) || [];
            const pendingAccrualsCount = recAccruals.filter(
                a => a.status !== 'BILLED' && Math.max(0, a.qty - a.billedQty) > 0.001
            ).length;
            const someSettled = recAccruals.some(a => a.status === 'BILLED' || a.billedQty > 0.001);
            let settlementStatus: 'SETTLED' | 'PARTIAL' | 'UNSETTLED' = 'SETTLED';
            if (recAccruals.length > 0 && pendingAccrualsCount > 0) {
                settlementStatus = someSettled ? 'PARTIAL' : 'UNSETTLED';
            }

            return {
                ...r,
                batchNo: rawBatchNo,
                cleanBatchNo: cleanBatchNo || null,
                lotNumber,
                balesCount,
                outputUom,
                netWeightKg,
                effectiveNetKg,
                totalRawInputKg,
                wastageKg,
                wastagePct,
                settlementStatus,
                pendingAccrualsCount,
                totalAccrualsCount: recAccruals.length,
                outputProduct: r.Product,
                warehouse: r.Warehouse,
                inputs: r.ProductionInput.map(i => ({ ...i, product: i.Product })),
                overheads: r.ProductionOverhead
            };
        });
    }
    static async create(companyId: string, userId: string, data: any, txClient?: Prisma.TransactionClient) {
        const execute = async (tx: Prisma.TransactionClient) => {
            // 1. Calculate Input Costs (FIFO logic mockup for now, ideally fetch from stock ledger)
            // For simplicity in this implementation, we will fetch the latest average cost rate 
            // or require the cost to be passed if standard costing is used.
            let totalInputCost = new Prisma.Decimal(0);
            const processedInputs = [];

            for (const input of data.inputs) {
                // Fetch latest cost rate from Stock Ledger (simplified FIFO/Average)
                const lastStockIn = await tx.stockLedger.findFirst({
                    where: { companyId, productId: input.productId, qtyIn: { gt: 0 } },
                    orderBy: { date: 'desc' }
                });
                
                const costRate = lastStockIn ? lastStockIn.costRate : new Prisma.Decimal(0);
                const costValue = new Prisma.Decimal(input.quantity).mul(costRate);
                totalInputCost = totalInputCost.add(costValue);

                processedInputs.push({
                    ...input,
                    costValue
                });
            }

            // 2. Calculate Overhead Costs
            let totalOverheadCost = new Prisma.Decimal(0);
            for (const overhead of data.overheads) {
                totalOverheadCost = totalOverheadCost.add(new Prisma.Decimal(overhead.amount));
            }

            const totalCost = totalInputCost.add(totalOverheadCost);

            // 3. Create Production Record
            const production = await tx.productionRecord.create({
                data: {
                    companyId,
                    date: new Date(data.date),
                    outputProductId: data.outputProductId,
                    outputQuantity: data.outputQuantity,
                    warehouseId: data.warehouseId,
                    totalCost: totalCost,
                    status: "COMPLETED",
                    ProductionInput: {
                        create: processedInputs.map(input => ({
                            productId: input.productId,
                            quantity: input.quantity,
                            costValue: input.costValue,
                            lotNumber: input.lotNumber
                        }))
                    },
                    ProductionOverhead: {
                        create: data.overheads.map((overhead: any) => ({
                            description: overhead.description,
                            amount: overhead.amount,
                            purchaseInvoiceItemId: overhead.purchaseInvoiceItemId,
                            quantity: overhead.quantity,
                            unitId: overhead.unitId
                        }))
                    }
                },
                include: {
                    ProductionInput: true,
                    ProductionOverhead: true
                }
            });

            // Update Consumed Qty for Service Invoice Items
            for (const overhead of data.overheads) {
                if (overhead.purchaseInvoiceItemId && overhead.quantity) {
                    await tx.purchaseInvoiceItem.update({
                        where: { id: overhead.purchaseInvoiceItemId },
                        data: {
                            consumedQty: { increment: overhead.quantity }
                        }
                    });
                }
            }

            // 4. Update Stock Ledger
            // Output Item (WIP/FG)
            await tx.stockLedger.create({
                data: {
                    companyId,
                    productId: data.outputProductId,
                    warehouseId: data.warehouseId,
                    date: new Date(data.date),
                    qtyIn: data.outputQuantity,
                    qtyOut: 0,
                    costRate: totalCost.div(new Prisma.Decimal(data.outputQuantity || 1)),
                    refType: "PRODUCTION",
                    refId: production.id
                }
            });

            // Input Items (RM/WIP)
            for (const input of processedInputs) {
                await tx.stockLedger.create({
                    data: {
                        companyId,
                        productId: input.productId,
                        warehouseId: data.warehouseId, // Assuming consumed from same warehouse
                        date: new Date(data.date),
                        qtyIn: 0,
                        qtyOut: input.quantity,
                        costRate: input.costValue.div(new Prisma.Decimal(input.quantity || 1)),
                        refType: "PRODUCTION_CONSUMPTION",
                        refId: production.id
                    }
                });
            }

            // 5. Financial Posting (Journal Entry)
            // Fetch Accounts
            const outputProduct = await tx.product.findUnique({ where: { id: data.outputProductId } });
            const wipClearingMapping = await tx.systemAccountMapping.findUnique({
                where: { companyId_key: { companyId, key: "WIP_CLEARING_ACCOUNT" } }
            });

            let wipClearingAccountId = wipClearingMapping?.accountId;
            
            if (!wipClearingAccountId) {
                // Fallback: Try to find an account with name "WIP Clearing Account"
                const fallbackAcc = await tx.account.findFirst({
                    where: { companyId, name: { contains: "WIP Clearing" } }
                });
                if (fallbackAcc) {
                    wipClearingAccountId = fallbackAcc.id;
                }
            }

            const lines = [];

            // Debit: Output Product Inventory Account
            if (outputProduct?.inventoryAccountId) {
                lines.push({
                    accountId: outputProduct.inventoryAccountId,
                    debit: totalCost,
                    credit: 0,
                    narration: `Production Output for ${production.id}`
                });
            }

            // Credit: Input Product Inventory Accounts
            for (const input of processedInputs) {
                const inputProduct = await tx.product.findUnique({ where: { id: input.productId } });
                if (inputProduct?.inventoryAccountId) {
                    lines.push({
                        accountId: inputProduct.inventoryAccountId,
                        debit: 0,
                        credit: input.costValue,
                        narration: `Production Consumption for ${production.id}`
                    });
                }
            }
            
            // Credit: Overhead Accounts (WIP)
            for (const overhead of data.overheads) {
                const overheadAmt = new Prisma.Decimal(overhead.amount);
                if (overheadAmt.greaterThan(0)) {
                    let specificAccountId = null;
                    
                    // 1. Try to get the exact account used in the Purchase Invoice
                    if (overhead.purchaseInvoiceItemId) {
                        const piItem = await tx.purchaseInvoiceItem.findUnique({
                            where: { id: overhead.purchaseInvoiceItemId },
                            include: { Product: true }
                        });
                        if (piItem?.Product) {
                            specificAccountId = piItem.Product.purchaseAccountId || piItem.Product.inventoryAccountId;
                        }
                    }

                    // 2. Fallbacks
                    const finalAccountId = specificAccountId || wipClearingAccountId;
                    
                    if (finalAccountId) {
                        lines.push({
                            accountId: finalAccountId,
                            debit: 0,
                            credit: overheadAmt,
                            narration: `Production Overheads for ${production.id} ${overhead.description ? '- ' + overhead.description : ''}`
                        });
                    } else {
                        // Ultimate fallback
                        const cogsAcc = await tx.account.findFirst({
                            where: { companyId, name: { contains: "Cost of Goods Sold" } }
                        });
                        if (cogsAcc) {
                            lines.push({
                                accountId: cogsAcc.id,
                                debit: 0,
                                credit: overheadAmt,
                                narration: `Production Overheads (Fallback) for ${production.id}`
                            });
                        }
                    }
                }
            }

            // Create Journal Entry if lines are balanced (Simple check)
            const totalDebit = lines.reduce((acc, line) => acc.add(new Prisma.Decimal(line.debit)), new Prisma.Decimal(0));
            const totalCredit = lines.reduce((acc, line) => acc.add(new Prisma.Decimal(line.credit)), new Prisma.Decimal(0));

            if (totalDebit.equals(totalCredit) && lines.length > 0) {
                const voucherNo = await VoucherService.generateNumber(companyId, "JOURNAL", tx);
                await tx.journalEntry.create({
                    data: {
                        companyId,
                        number: voucherNo,
                        date: new Date(data.date),
                        type: "JOURNAL",
                        reference: `PROD-${production.id}`,
                        narration: "Production & Consumption Cost Roll-up",
                        createdById: userId,
                        lines: {
                            create: lines.map(line => ({
                                accountId: line.accountId,
                                debit: line.debit,
                                credit: line.credit,
                                narration: line.narration
                            }))
                        }
                    }
                });
            }

            return production;
        };

        if (txClient) {
            return await execute(txClient);
        } else {
            return await prisma.$transaction(async (tx) => await execute(tx));
        }
    }
}
