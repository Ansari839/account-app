import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { AuthUtils } from "@/lib/auth-utils";

function extractStockBatchInfo(batchNo: string | null | undefined) {
    const src = batchNo || "";
    const stlMatch = src.match(/-\[(STL-[^\]]+)\]/);
    const piMatch = src.match(/-\[PI:([^\]]+)\]/);
    const rawBatch = src.replace(/-\[STL-[^\]]+\]/g, "").replace(/-\[PI:[^\]]+\]/g, "");
    const match = rawBatch.match(/^STOCK-SETTLE-\[([^\]]+)\](?:-\[(.*)\])?$/);
    return {
        accrualNo: match ? match[1] : null,
        lotNo: match ? (match[2] || null) : null,
        stlTag: stlMatch ? stlMatch[1] : null,
        piItemId: piMatch ? piMatch[1] : null
    };
}

async function findTargetAccrual(
    db: any,
    companyId: string,
    accrualNo: string | null,
    refId: string | null | undefined
) {
    if (accrualNo) {
        const byNo = await db.productionAccrual.findFirst({
            where: { companyId, accrualNo },
            include: {
                Product: { select: { id: true, name: true, code: true, hsCode: true } },
                ProductionRecord: { select: { id: true, Product: { select: { name: true } } } }
            }
        });
        if (byNo) return byNo;
    }
    if (refId) {
        const byId = await db.productionAccrual.findFirst({
            where: { companyId, id: refId },
            include: {
                Product: { select: { id: true, name: true, code: true, hsCode: true } },
                ProductionRecord: { select: { id: true, Product: { select: { name: true } } } }
            }
        });
        if (byId) return byId;

        if (!accrualNo) {
            return await db.productionAccrual.findFirst({
                where: { companyId, productionId: refId },
                include: {
                    Product: { select: { id: true, name: true, code: true, hsCode: true } },
                    ProductionRecord: { select: { id: true, Product: { select: { name: true } } } }
                }
            });
        }
    }
    return null;
}

async function adjustPiItemConsumedQty(
    tx: any,
    companyId: string,
    piItemId: string | null,
    lotNo: string | null,
    productId: string | null | undefined,
    qtyDelta: number
) {
    if (Math.abs(qtyDelta) < 0.0001) return;
    let piItem: any = null;
    if (piItemId) {
        piItem = await tx.purchaseInvoiceItem.findUnique({ where: { id: piItemId } });
    } else if (lotNo && productId) {
        piItem = await tx.purchaseInvoiceItem.findFirst({
            where: {
                productId,
                ...(qtyDelta < 0 ? { consumedQty: { gt: 0 } } : {}),
                PurchaseInvoice: { companyId, invoiceNo: lotNo }
            }
        });
    }
    if (piItem) {
        const rawNext = Math.max(0, Number(piItem.consumedQty || 0) + qtyDelta);
        const nextConsumed = rawNext <= 0.0001 ? 0 : Math.round(rawNext * 1000000) / 1000000;
        await tx.purchaseInvoiceItem.update({
            where: { id: piItem.id },
            data: { consumedQty: nextConsumed }
        });
    }
}

export async function GET(
    req: NextRequest,
    context: { params: Promise<{ id: string }> }
) {
    try {
        const { companyId, error } = AuthUtils.getCompanyId(req);
        if (error) return error;

        const { id } = await context.params;
        const rawId = id.replace(/^(STOCK-|INV-)/, "");
        const isStock = !id.startsWith("INV-");

        if (isStock) {
            const sl = await prisma.stockLedger.findUnique({
                where: { id: rawId },
                include: {
                    Product: { select: { id: true, name: true, code: true, hsCode: true } },
                    Warehouse: { select: { id: true, name: true } }
                }
            });

            if (!sl || sl.companyId !== companyId) {
                return NextResponse.json({ success: false, error: "Stock settlement record not found" }, { status: 404 });
            }

            const { accrualNo, lotNo } = extractStockBatchInfo(sl.batchNo);
            const acc = await findTargetAccrual(prisma, companyId, accrualNo, sl.refId);

            const jv = accrualNo ? await prisma.journalEntry.findFirst({
                where: { companyId, reference: accrualNo, number: { startsWith: "JV-SETTLE-" } },
                include: { lines: { include: { Account: { select: { code: true, name: true } } } } }
            }) : null;

            return NextResponse.json({
                success: true,
                data: {
                    id: `STOCK-${sl.id}`,
                    settlementId: sl.id,
                    settlementType: "STOCK",
                    accrualId: acc?.id || null,
                    accrualNo: accrualNo || acc?.accrualNo || "PAC-UNKNOWN",
                    accrualDate: acc?.date || sl.date,
                    stage: acc?.stage || sl.stage || "RAW",
                    serviceType: acc?.serviceType || "RAW_YARN",
                    productionId: acc?.productionId || sl.refId,
                    productionBatchNo: `Batch #${(acc?.productionId || sl.refId)?.slice(-6).toUpperCase()}`,
                    outputProductName: acc?.ProductionRecord?.Product?.name || "-",
                    productId: sl.productId,
                    productName: sl.Product?.name || "Raw Material",
                    productCode: sl.Product?.code || "",
                    hsCode: sl.Product?.hsCode || "",
                    warehouseId: sl.warehouseId,
                    warehouseName: sl.Warehouse?.name || "Warehouse",
                    lotNo: lotNo || "-",
                    qty: Number(sl.qtyOut),
                    rate: Number(sl.costRate),
                    amount: Math.round(Number(sl.qtyOut) * Number(sl.costRate) * 100) / 100,
                    settlementDate: sl.date ? new Date(sl.date).toISOString().split("T")[0] : "",
                    remarks: acc?.remarks || "",
                    journalEntry: jv ? {
                        id: jv.id,
                        number: jv.number,
                        date: jv.date,
                        narration: jv.narration,
                        lines: jv.lines.map((l: any) => ({
                            accountCode: l.Account?.code,
                            accountName: l.Account?.name,
                            debit: Number(l.debit),
                            credit: Number(l.credit)
                        }))
                    } : null
                }
            });
        } else {
            const piItem = await prisma.purchaseInvoiceItem.findUnique({
                where: { id: rawId },
                include: {
                    PurchaseInvoice: { include: { Supplier: true } },
                    Product: true
                }
            });

            if (!piItem) {
                return NextResponse.json({ success: false, error: "Invoice settlement item not found" }, { status: 404 });
            }

            return NextResponse.json({
                success: true,
                data: {
                    id: `INV-${piItem.id}`,
                    settlementId: piItem.id,
                    settlementType: "INVOICE",
                    accrualId: piItem.productionAccrualId,
                    qty: Number(piItem.qty),
                    rate: Number(piItem.rate),
                    amount: Math.round(Number(piItem.qty) * Number(piItem.rate) * 100) / 100,
                    invoiceNo: piItem.PurchaseInvoice?.invoiceNo
                }
            });
        }
    } catch (e: any) {
        console.error("Get Settlement Error:", e);
        return NextResponse.json({ success: false, error: e.message }, { status: 500 });
    }
}

export async function PUT(
    req: NextRequest,
    context: { params: Promise<{ id: string }> }
) {
    try {
        const { companyId, error } = AuthUtils.getCompanyId(req);
        if (error) return error;

        const { id } = await context.params;
        const rawId = id.replace(/^(STOCK-|INV-)/, "");
        const isStock = !id.startsWith("INV-");

        const body = await req.json();
        const { qty, rate, productId, warehouseId, settlementDate, remarks } = body;

        const newQty = Number(qty);
        const newRate = Number(rate);

        if (newQty <= 0) {
            return NextResponse.json({ success: false, error: "Settlement quantity must be greater than zero." }, { status: 400 });
        }

        const result = await prisma.$transaction(async (tx) => {
            if (isStock) {
                const sl = await tx.stockLedger.findUnique({
                    where: { id: rawId },
                    include: { Product: true }
                });

                if (!sl || sl.companyId !== companyId) {
                    throw new Error("Stock settlement record not found");
                }

                const oldQty = Number(sl.qtyOut);
                const oldRate = Number(sl.costRate);
                const qtyDiff = newQty - oldQty;

                const { accrualNo, lotNo, stlTag, piItemId } = extractStockBatchInfo(sl.batchNo);
                const acc = await findTargetAccrual(tx, companyId, accrualNo, sl.refId);

                // 1. Update StockLedger
                await tx.stockLedger.update({
                    where: { id: sl.id },
                    data: {
                        qtyOut: newQty,
                        costRate: newRate,
                        productId: productId || sl.productId,
                        warehouseId: warehouseId || sl.warehouseId,
                        date: settlementDate ? new Date(settlementDate) : sl.date
                    }
                });

                // 1.1 Adjust PurchaseInvoiceItem.consumedQty if linked to a purchase bill/GD lot
                await adjustPiItemConsumedQty(tx, companyId, piItemId, lotNo, sl.productId, qtyDiff);

                // 2. Update matching Journal Entry if exists
                if (accrualNo) {
                    const jvs = await tx.journalEntry.findMany({
                        where: { companyId, reference: accrualNo, number: { startsWith: "JV-SETTLE-" } },
                        orderBy: { createdAt: 'desc' }
                    });
                    const newTotalVal = Math.round(newQty * newRate * 100) / 100;
                    for (const jv of jvs) {
                        const stlMatches = stlTag ? jv.narration?.includes(`[${stlTag}]`) : false;
                        const qtyMatch = jv.narration?.match(/\(([\d.]+)\s*@/);
                        const jvQty = qtyMatch ? Number(qtyMatch[1]) : null;
                        const qtyMatches = jvQty !== null && Math.abs(jvQty - oldQty) < 0.01 && (!sl.Product?.name || jv.narration?.includes(sl.Product.name));
                        if (jvs.length > 1 && !stlMatches && !qtyMatches) continue;

                        if (settlementDate) {
                            await tx.journalEntry.update({
                                where: { id: jv.id },
                                data: { date: new Date(settlementDate) }
                            });
                        }
                        const lines = await tx.journalLine.findMany({ where: { entryId: jv.id } });
                        for (const line of lines) {
                            if (Number(line.debit) > 0) {
                                await tx.journalLine.update({
                                    where: { id: line.id },
                                    data: { debit: newTotalVal }
                                });
                            } else if (Number(line.credit) > 0) {
                                await tx.journalLine.update({
                                    where: { id: line.id },
                                    data: { credit: newTotalVal }
                                });
                            }
                        }
                        if (stlMatches || qtyMatches) break;
                    }
                }

                // 3. Update ProductionAccrual
                if (acc) {
                    const rawUpdated = Math.max(0, Number(acc.billedQty) + qtyDiff);
                    const updatedBilledQty = rawUpdated <= 0.001 ? 0 : Math.round(rawUpdated * 1000000) / 1000000;
                    const totalDemanded = Number(acc.qty);
                    const newStatus = updatedBilledQty <= 0.001
                        ? "PENDING"
                        : updatedBilledQty >= (totalDemanded - 0.001)
                            ? "BILLED"
                            : "PARTIALLY_BILLED";

                    const productObj = productId ? await tx.product.findUnique({ where: { id: productId } }) : sl.Product;
                    const oldStamp = `[Settled from Stock: ${sl.Product?.name || 'Physical Stock'} - ${oldQty} @ Rs. ${oldRate}]`;
                    const settledNote = `[Settled from Stock: ${productObj?.name || 'Stock'} - ${newQty} @ Rs. ${newRate}]`;
                    let cleanedRemarks = (acc.remarks || '');
                    if (cleanedRemarks.includes(oldStamp)) {
                        cleanedRemarks = cleanedRemarks.replace(oldStamp, settledNote).trim();
                    } else {
                        cleanedRemarks = `${cleanedRemarks.replace(/\[Settled from Stock:[^\]]+\]/g, '').trim()} ${settledNote}`.trim();
                    }

                    await tx.productionAccrual.update({
                        where: { id: acc.id },
                        data: {
                            productId: productId || acc.productId,
                            billedQty: updatedBilledQty,
                            status: newStatus,
                            remarks: cleanedRemarks
                        }
                    });
                }

                return { updated: true, newQty, newRate };
            } else {
                // Purchase Invoice Item settlement update
                const piItem = await tx.purchaseInvoiceItem.findUnique({ where: { id: rawId } });
                if (!piItem) throw new Error("Purchase invoice settlement line not found");

                const oldQty = Number(piItem.qty);
                const qtyDiff = newQty - oldQty;

                await tx.purchaseInvoiceItem.update({
                    where: { id: piItem.id },
                    data: {
                        qty: newQty,
                        rate: newRate,
                        total: Math.round(newQty * newRate * 100) / 100
                    }
                });

                if (piItem.productionAccrualId) {
                    const acc = await tx.productionAccrual.findUnique({ where: { id: piItem.productionAccrualId } });
                    if (acc) {
                        const rawUpdated = Math.max(0, Number(acc.billedQty) + qtyDiff);
                        const updatedBilledQty = rawUpdated <= 0.001 ? 0 : Math.round(rawUpdated * 1000000) / 1000000;
                        const totalDemanded = Number(acc.qty);
                        const newStatus = updatedBilledQty <= 0.001
                            ? "PENDING"
                            : updatedBilledQty >= (totalDemanded - 0.001)
                                ? "BILLED"
                                : "PARTIALLY_BILLED";
                        await tx.productionAccrual.update({
                            where: { id: acc.id },
                            data: {
                                billedQty: updatedBilledQty,
                                status: newStatus
                            }
                        });
                    }
                }

                return { updated: true, newQty, newRate };
            }
        });

        return NextResponse.json({
            success: true,
            data: result,
            message: "Settlement record updated successfully."
        });
    } catch (e: any) {
        console.error("Update Settlement Error:", e);
        return NextResponse.json({ success: false, error: e.message }, { status: 500 });
    }
}

export async function DELETE(
    req: NextRequest,
    context: { params: Promise<{ id: string }> }
) {
    try {
        const { companyId, error } = AuthUtils.getCompanyId(req);
        if (error) return error;

        const { id } = await context.params;
        const rawId = id.replace(/^(STOCK-|INV-|JV-)/, "");
        const isJv = id.startsWith("JV-");
        const isStock = !id.startsWith("INV-") && !isJv;

        const result = await prisma.$transaction(async (tx) => {
            if (isJv) {
                const jv = await tx.journalEntry.findUnique({ where: { id: rawId } });
                if (!jv || jv.companyId !== companyId) {
                    throw new Error("Journal settlement record not found or already deleted");
                }

                const qtyRateMatch = jv.narration?.match(/\(([\d.]+)\s*@\s*Rs\.\s*([\d.]+)\)/i);
                const parsedQty = qtyRateMatch ? Number(qtyRateMatch[1]) : 0;

                await tx.journalLine.deleteMany({ where: { entryId: jv.id } });
                await tx.journalEntry.delete({ where: { id: jv.id } });

                if (jv.reference) {
                    const acc = await tx.productionAccrual.findFirst({
                        where: { companyId, accrualNo: jv.reference }
                    });
                    if (acc) {
                        const rawNewBilled = parsedQty > 0 ? Math.max(0, Number(acc.billedQty) - parsedQty) : 0;
                        const newBilled = rawNewBilled <= 0.001 ? 0 : Math.round(rawNewBilled * 1000000) / 1000000;
                        const newStatus = newBilled <= 0.001 ? "PENDING" : "PARTIALLY_BILLED";
                        let cleanedRemarks = (acc.remarks || '');
                        if (newBilled <= 0.001) {
                            cleanedRemarks = cleanedRemarks.replace(/\[Settled from Stock:[^\]]+\]/g, '').trim();
                        }
                        await tx.productionAccrual.update({
                            where: { id: acc.id },
                            data: { billedQty: newBilled, status: newStatus, remarks: cleanedRemarks || null }
                        });
                    }
                }

                return { reverted: true, accrualNo: jv.reference || jv.number };
            } else if (isStock) {
                const sl = await tx.stockLedger.findUnique({
                    where: { id: rawId },
                    include: { Product: true }
                });

                if (!sl || sl.companyId !== companyId) {
                    throw new Error("Stock settlement record not found or already deleted");
                }

                const { accrualNo, lotNo, stlTag, piItemId } = extractStockBatchInfo(sl.batchNo);
                const acc = await findTargetAccrual(tx, companyId, accrualNo, sl.refId);

                // Detect Dual-UOM cleared qty if different from sl.qtyOut (e.g. "Deducted 11000 ... -> Cleared 1000 ...")
                let accrualRestoreQty = Number(sl.qtyOut || 0);
                if (acc?.remarks) {
                    const crossRemarkMatch = acc.remarks.match(new RegExp(`Deducted\\s+${Number(sl.qtyOut)}[^\\]]*->\\s*Cleared\\s+([\\d.]+)`, 'i'));
                    if (crossRemarkMatch && Number(crossRemarkMatch[1]) > 0) {
                        accrualRestoreQty = Number(crossRemarkMatch[1]);
                    }
                }

                // 1. Delete linked Journal Entries & Lines (only matching this settlement if partial remains)
                let deletedMatchingJv = false;
                if (accrualNo) {
                    const jvs = await tx.journalEntry.findMany({
                        where: { companyId, reference: accrualNo, number: { startsWith: "JV-SETTLE-" } },
                        orderBy: { createdAt: 'desc' }
                    });
                    for (const jv of jvs) {
                        const stlMatches = stlTag ? jv.narration?.includes(`[${stlTag}]`) : false;
                        const qtyMatch = jv.narration?.match(/\(([\d.]+)\s*@/);
                        const jvQty = qtyMatch ? Number(qtyMatch[1]) : null;
                        const viaMatch = jv.narration?.match(/via\s+([\d.]+)/i);
                        const viaQty = viaMatch ? Number(viaMatch[1]) : null;
                        const qtyMatches = (jvQty !== null && Math.abs(jvQty - Number(sl.qtyOut)) < 0.01) ||
                            (viaQty !== null && Math.abs(viaQty - Number(sl.qtyOut)) < 0.01);

                        if (stlMatches || (qtyMatches && (!sl.Product?.name || jv.narration?.includes(sl.Product.name)))) {
                            const clearedMatch = jv.narration?.match(/Cleared\s+([\d.]+)/i);
                            if (clearedMatch && Number(clearedMatch[1]) > 0) {
                                accrualRestoreQty = Number(clearedMatch[1]);
                            }
                            await tx.journalLine.deleteMany({ where: { entryId: jv.id } });
                            await tx.journalEntry.delete({ where: { id: jv.id } });
                            deletedMatchingJv = true;
                            break;
                        }
                    }

                    // Fallback: if full revert and no single JV matched by tag/qty, clean remaining JV-SETTLE for this accrual
                    const projectedBilled = acc ? Math.max(0, Number(acc.billedQty) - accrualRestoreQty) : 0;
                    if (!deletedMatchingJv && projectedBilled <= 0.001) {
                        for (const jv of jvs) {
                            await tx.journalLine.deleteMany({ where: { entryId: jv.id } });
                            await tx.journalEntry.delete({ where: { id: jv.id } });
                        }
                    }
                }

                const rawNewBilled = acc ? Math.max(0, Number(acc.billedQty) - accrualRestoreQty) : 0;
                const newBilled = rawNewBilled <= 0.001 ? 0 : Math.round(rawNewBilled * 1000000) / 1000000;
                const newStatus = newBilled <= 0.001 ? "PENDING" : "PARTIALLY_BILLED";

                // 2. Delete the StockLedger deduction (instantly restoring warehouse inventory)
                await tx.stockLedger.delete({ where: { id: sl.id } });

                // 2.1 If this settlement consumed a PurchaseInvoiceItem, restore its consumedQty
                await adjustPiItemConsumedQty(tx, companyId, piItemId, lotNo, sl.productId, -Number(sl.qtyOut || 0));

                // 3. Revert ProductionAccrual: reduce billedQty & set status back to PENDING if 0
                if (acc) {
                    const settledStamp = `[Settled from Stock: ${sl.Product?.name || 'Physical Stock'} - ${Number(sl.qtyOut)} @ Rs. ${Number(sl.costRate)}]`;
                    let cleanedRemarks = (acc.remarks || '');
                    if (newBilled <= 0.001) {
                        cleanedRemarks = cleanedRemarks.replace(/\[Settled from Stock:[^\]]+\]/g, '').trim();
                    } else {
                        cleanedRemarks = cleanedRemarks.replace(settledStamp, '').trim();
                    }

                    await tx.productionAccrual.update({
                        where: { id: acc.id },
                        data: {
                            billedQty: newBilled,
                            status: newStatus,
                            remarks: cleanedRemarks || null
                        }
                    });
                }

                return {
                    reverted: true,
                    accrualNo: accrualNo || acc?.accrualNo,
                    restoredQty: Number(sl.qtyOut),
                    productName: sl.Product?.name
                };
            } else {
                // For Purchase Invoice line settlement
                const piItem = await tx.purchaseInvoiceItem.findUnique({ where: { id: rawId } });
                if (!piItem) throw new Error("Purchase invoice line not found");

                let revertedAccNo = "Invoice Line Unlinked";
                if (piItem.productionAccrualId) {
                    const acc = await tx.productionAccrual.findUnique({ where: { id: piItem.productionAccrualId } });
                    if (acc) {
                        revertedAccNo = acc.accrualNo;
                        const rawNewBilled = Math.max(0, Number(acc.billedQty) - Number(piItem.qty));
                        const newBilled = rawNewBilled <= 0.001 ? 0 : Math.round(rawNewBilled * 1000000) / 1000000;
                        const newStatus = newBilled <= 0.001 ? "PENDING" : "PARTIALLY_BILLED";
                        // Remove the invoice stamp from remarks if present
                        const invoiceStampRegex = new RegExp(`\\[Billed via Invoice:[^\\]]+\\]`, 'g');
                        const cleanedRemarks = (acc.remarks || '').replace(invoiceStampRegex, '').trim();

                        await tx.productionAccrual.update({
                            where: { id: acc.id },
                            data: {
                                billedQty: newBilled,
                                status: newStatus,
                                remarks: cleanedRemarks || null
                            }
                        });
                    }
                    await tx.purchaseInvoiceItem.update({
                        where: { id: piItem.id },
                        data: { productionAccrualId: null }
                    });
                }

                return { reverted: true, accrualNo: revertedAccNo };
            }
        });

        return NextResponse.json({
            success: true,
            data: result,
            message: `Settlement reverted successfully. Physical stock restored and accrual returned to Pending.`
        });
    } catch (e: any) {
        console.error("Delete/Revert Settlement Error:", e);
        return NextResponse.json({ success: false, error: e.message }, { status: 500 });
    }
}
