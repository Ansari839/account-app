import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { AuthUtils } from "@/lib/auth-utils";

export async function POST(req: NextRequest) {
    try {
        const { companyId, error } = AuthUtils.getCompanyId(req);
        if (error) return error;

        const body = await req.json();
        const { accrualIds, items, warehouseId, date, remarks } = body;

        // Support both structured items array or plain accrualIds
        const settlementItems: any[] = [];
        if (items && Array.isArray(items) && items.length > 0) {
            settlementItems.push(...items);
        } else if (accrualIds && Array.isArray(accrualIds) && accrualIds.length > 0) {
            accrualIds.forEach((id: string) => {
                settlementItems.push({ accrualId: id });
            });
        }

        if (settlementItems.length === 0) {
            return NextResponse.json({ success: false, error: "Please select at least one accrual to settle." }, { status: 400 });
        }

        const settlementDate = date ? new Date(date) : new Date();
        const sessionStlTag = `STL-${Date.now()}`;

        const result = await prisma.$transaction(async (tx) => {
            const settledList = [];
            const pAccrualGetter = (tx as any).productionAccrual || (prisma as any).productionAccrual;
            // Track cumulative billed qty per accrual in case multiple lots settle the same accrual
            const accrualCumulativeBilled: Record<string, number> = {};

            // Find Accrued Liability account (Debit side)
            let accruedLiabilityAcc = await tx.account.findFirst({
                where: {
                    companyId,
                    OR: [
                        { code: '2130' },
                        { code: '2230' },
                        { name: { contains: 'Accrued', mode: 'insensitive' } },
                        { name: { contains: 'Unbilled', mode: 'insensitive' } }
                    ]
                }
            });
            if (!accruedLiabilityAcc) {
                accruedLiabilityAcc = await tx.account.findFirst({
                    where: { companyId, type: 'LIABILITY', isPosting: true }
                });
            }

            // Find Variance / Expense account if rate difference occurs
            let varianceAccount = await tx.account.findFirst({
                where: {
                    companyId,
                    OR: [
                        { name: { contains: 'Variance', mode: 'insensitive' } },
                        { name: { contains: 'Cost of Goods Sold', mode: 'insensitive' } },
                        { code: '5000' },
                        { type: 'EXPENSE', isPosting: true }
                    ]
                }
            });

            // Find Active Financial Year if available
            const activeFy = await tx.financialYear.findFirst({
                where: { companyId, isOpen: true }
            });

            for (const item of settlementItems) {
                const accId = item.accrualId;
                if (!accId) continue;

                let pAccrual: any = null;
                if (pAccrualGetter?.findUnique) {
                    pAccrual = await pAccrualGetter.findUnique({
                        where: { id: accId },
                        include: { Product: true }
                    });
                } else {
                    const raw = await tx.$queryRaw<any[]>`
                        SELECT pa.*, p.name as "productName", p.code as "productCode"
                        FROM "ProductionAccrual" pa
                        LEFT JOIN "Product" p ON pa."productId" = p.id
                        WHERE pa.id = ${accId} LIMIT 1
                    `;
                    if (raw && raw.length > 0) {
                        pAccrual = {
                            ...raw[0],
                            Product: { name: raw[0].productName, code: raw[0].productCode }
                        };
                    }
                }

                if (!pAccrual) continue;

                const totalQty = Number(pAccrual.qty);
                const currentBilled = (accrualCumulativeBilled[accId] !== undefined) ? accrualCumulativeBilled[accId] : Number(pAccrual.billedQty || 0);
                const remainingQty = Math.max(0, totalQty - currentBilled);
                if (remainingQty <= 0) continue;

                // Determine effective settlement values
                const qtyToSettle = (Number(item.qty) > 0) ? Math.min(Number(item.qty), remainingQty) : remainingQty;
                const newBilledQty = currentBilled + qtyToSettle;
                accrualCumulativeBilled[accId] = newBilledQty;
                const originalRate = Number(pAccrual.rate || 0);
                const stockRate = (Number(item.rate) > 0) ? Number(item.rate) : originalRate;
                
                // Which Product is actually being deducted from stock?
                // User can select a different yarn / product from their physical stock!
                const productIdToDeduct = item.productId || pAccrual.productId;
                const whToUse = item.warehouseId || warehouseId;

                if (!whToUse) {
                    throw new Error(`Target warehouse is required to deduct stock for ${pAccrual.accrualNo}.`);
                }

                const totalAccrualValue = Math.round((qtyToSettle * originalRate) * 100) / 100;
                const totalStockDeductValue = Math.round((qtyToSettle * stockRate) * 100) / 100;
                const lotRef = item.lotNo ? `-[${item.lotNo}]` : '';
                const hasPiRef = item.purchaseInvoiceItemId && !item.purchaseInvoiceItemId.startsWith('OPENING-') && !item.purchaseInvoiceItemId.startsWith('GRN-');
                const piRefTag = hasPiRef ? `-[PI:${item.purchaseInvoiceItemId}]` : '';

                // Fetch Product first to determine if it is a physical item or a processing service
                const inProduct = await tx.product.findUnique({
                    where: { id: productIdToDeduct },
                    include: { Category: true }
                });
                const isServiceSettlement = Boolean(inProduct?.isService);

                // 1. Deduct from StockLedger (tracks remaining unconsumed balance for both physical & service bills)
                await tx.stockLedger.create({
                    data: {
                        companyId,
                        productId: productIdToDeduct,
                        warehouseId: whToUse,
                        date: settlementDate,
                        qtyIn: 0,
                        qtyOut: qtyToSettle,
                        costRate: stockRate,
                        refType: 'PRODUCTION',
                        refId: pAccrual.productionId || pAccrual.id,
                        stage: pAccrual.stage || 'RAW',
                        batchNo: `STOCK-SETTLE-[${pAccrual.accrualNo}]${lotRef}${piRefTag}-[${sessionStlTag}]`
                    }
                });

                // 1.1 If this was an unconsumed purchase invoice item, increment consumedQty
                if (hasPiRef) {
                    await tx.purchaseInvoiceItem.update({
                        where: { id: item.purchaseInvoiceItemId },
                        data: { consumedQty: { increment: qtyToSettle } }
                    });
                }

                // 2. Identify Product's Inventory / Purchase / WIP Account (Credit side)
                let inventoryAccount = isServiceSettlement
                    ? (inProduct?.Category?.wipAccountId || inProduct?.purchaseAccountId || inProduct?.inventoryAccountId)
                    : (inProduct?.inventoryAccountId || inProduct?.Category?.wipAccountId);
                if (!inventoryAccount) {
                    const defInv = await tx.account.findFirst({
                        where: { 
                            companyId, 
                            OR: [
                                { name: { contains: 'Inventory', mode: 'insensitive' } },
                                { name: { contains: 'Stock', mode: 'insensitive' } },
                                { code: '1310' }
                            ],
                            type: 'ASSET', 
                            isPosting: true 
                        }
                    }) || await tx.account.findFirst({
                        where: { companyId, type: 'ASSET', isPosting: true }
                    });
                    inventoryAccount = defInv?.id;
                }

                // 3. Post General Ledger Entry
                if (accruedLiabilityAcc && inventoryAccount) {
                    const jvNo = `JV-SETTLE-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;
                    const rateVariance = Math.round((totalAccrualValue - totalStockDeductValue) * 100) / 100;

                    const glLines: any[] = [];
                    if (totalAccrualValue > 0) {
                        glLines.push({
                            accountId: accruedLiabilityAcc.id,
                            debit: totalAccrualValue,
                            credit: 0,
                            narration: `Clear Unbilled Accrual [${pAccrual.accrualNo}] (${qtyToSettle} @ Rs. ${originalRate})`
                        });
                    }
                    if (totalStockDeductValue > 0) {
                        glLines.push({
                            accountId: inventoryAccount,
                            debit: 0,
                            credit: totalStockDeductValue,
                            narration: `${isServiceSettlement ? 'Bill Offset' : 'Physical Stock Out'}: ${inProduct?.name || 'Material'} (${qtyToSettle} @ Rs. ${stockRate})`
                        });
                    }

                    if (Math.abs(rateVariance) > 0.01 && varianceAccount) {
                        if (rateVariance > 0) {
                            glLines.push({
                                accountId: varianceAccount.id,
                                debit: 0,
                                credit: rateVariance,
                                narration: `Accrual vs ${isServiceSettlement ? 'Bill' : 'Physical Stock'} Rate Variance [${pAccrual.accrualNo}]`
                            });
                        } else {
                            glLines.push({
                                accountId: varianceAccount.id,
                                debit: Math.abs(rateVariance),
                                credit: 0,
                                narration: `Accrual vs ${isServiceSettlement ? 'Bill' : 'Physical Stock'} Rate Variance [${pAccrual.accrualNo}]`
                            });
                        }
                    }

                    if (glLines.length >= 2) {
                        await tx.journalEntry.create({
                            data: {
                                companyId,
                                number: jvNo,
                                date: settlementDate,
                                type: 'JOURNAL',
                                financialYearId: activeFy?.id || null,
                                reference: pAccrual.accrualNo,
                                narration: `Settle Accrual [${pAccrual.accrualNo}] against ${isServiceSettlement ? 'Service Bill' : 'Physical Stock'}: ${inProduct?.name || 'Material'} (${qtyToSettle} @ Rs. ${stockRate}) [${sessionStlTag}]`,
                                lines: { create: glLines }
                            }
                        });
                    }
                }

                // 4. Update ProductionAccrual status & settled details
                const newStatus = newBilledQty >= (totalQty - 0.001) ? 'BILLED' : 'PARTIALLY_BILLED';
                const settledNote = `[Settled from Stock: ${inProduct?.name || 'Physical Stock'} - ${qtyToSettle} @ Rs. ${stockRate}]`;
                const finalRemarks = `${pAccrual.remarks || ''} ${settledNote}`.trim();

                let updatedInDb = false;
                try {
                    if (pAccrualGetter?.update) {
                        await pAccrualGetter.update({
                            where: { id: pAccrual.id },
                            data: {
                                productId: productIdToDeduct, // Update to the actual yarn/product settled
                                billedQty: newBilledQty,
                                status: newStatus,
                                remarks: finalRemarks
                            }
                        });
                        updatedInDb = true;
                    }
                } catch (updErr) {
                    console.warn("ProductionAccrual prisma update fallback to raw SQL:", updErr);
                }

                if (!updatedInDb) {
                    await tx.$executeRaw`
                        UPDATE "ProductionAccrual"
                        SET "productId" = ${productIdToDeduct},
                            "billedQty" = ${newBilledQty},
                            "status" = ${newStatus},
                            "remarks" = ${finalRemarks},
                            "updatedAt" = NOW()
                        WHERE "id" = ${pAccrual.id}
                    `;
                }

                settledList.push({
                    accrualNo: pAccrual.accrualNo,
                    productName: inProduct?.name || pAccrual.productName,
                    qty: qtyToSettle,
                    amount: totalStockDeductValue
                });
            }

            return settledList;
        });

        return NextResponse.json({
            success: true,
            data: result,
            message: `Successfully settled ${result.length} accrual batch(es) against physical warehouse stock.`
        });
    } catch (e: any) {
        console.error("Settle Accrual Stock Error:", e);
        return NextResponse.json({ success: false, error: e.message }, { status: 500 });
    }
}
