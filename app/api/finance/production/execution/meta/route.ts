import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { AuthUtils } from "@/lib/auth-utils";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
    try {
        const { companyId, error } = AuthUtils.getCompanyId(req);
        if (error) return error;

        // Run all independent metadata queries in parallel to avoid sequential Neon round-trips
        const [
            rawProducts,
            rawServiceProducts,
            warehouses,
            units,
            rawServices,
            openingServices,
            grnServices,
            rawLedgers,
            invoiceItems,
            openingStockRecords,
            grnRawItems,
            suppliers,
            accounts
        ] = await Promise.all([
            prisma.product.findMany({
                where: {
                    deletedAt: null,
                    isService: false,
                    OR: [{ companyId }, { companyId: 'default-company' }]
                },
                include: { Unit: true, Category: true }
            }),
            prisma.product.findMany({
                where: {
                    deletedAt: null,
                    OR: [
                        { isService: true },
                        { Category: { isService: true } },
                        { Category: { name: { in: ['DYEING', 'PRINTING', 'WEAVING', 'KNITTING', 'SERVICES', 'PROCESSING'] } } }
                    ],
                    AND: [{ OR: [{ companyId }, { companyId: 'default-company' }] }]
                },
                include: { Unit: true, Category: true },
                orderBy: { name: 'asc' }
            }),
            prisma.warehouse.findMany({
                where: { companyId, deletedAt: null }
            }),
            prisma.unit.findMany({
                where: { companyId, deletedAt: null }
            }),
            prisma.purchaseInvoiceItem.findMany({
                where: {
                    PurchaseInvoice: { companyId, status: { not: 'DRAFT' } },
                    Product: { isService: true }
                },
                include: {
                    PurchaseInvoice: { select: { invoiceNo: true, date: true, Supplier: { select: { name: true } } } },
                    Product: { include: { Category: { select: { name: true } }, Unit: { select: { code: true } } } },
                    Unit: { select: { code: true } }
                },
                orderBy: { PurchaseInvoice: { date: 'asc' } }
            }),
            prisma.stockLedger.findMany({
                where: {
                    companyId,
                    refType: 'OPENING_STOCK',
                    Product: { isService: true }
                },
                include: {
                    Product: { include: { Category: { select: { name: true } }, Unit: { select: { code: true } } } },
                    Warehouse: { select: { name: true } }
                },
                orderBy: { date: 'asc' }
            }),
            prisma.gRNItem.findMany({
                where: {
                    grn: { companyId },
                    product: { isService: true }
                },
                include: {
                    grn: { select: { grnNo: true, date: true, supplier: { select: { name: true } } } },
                    product: { include: { Category: { select: { name: true } }, Unit: { select: { code: true } } } },
                    unit: { select: { code: true } }
                }
            }).catch(() => [] as any[]),
            prisma.stockLedger.findMany({
                where: { companyId },
                orderBy: { date: 'asc' }
            }),
            prisma.purchaseInvoiceItem.findMany({
                where: {
                    PurchaseInvoice: { companyId, status: { not: 'DRAFT' } },
                    Product: { isManufactured: false }
                },
                include: {
                    PurchaseInvoice: {
                        select: {
                            invoiceNo: true,
                            date: true,
                            isImport: true,
                            gdNumber: true,
                            Supplier: { select: { name: true } }
                        }
                    },
                    Product: {
                        select: {
                            id: true,
                            name: true,
                            code: true,
                            hsCode: true,
                            stage: true,
                            isService: true,
                            Unit: { select: { code: true } }
                        }
                    },
                    Unit: { select: { code: true } }
                },
                orderBy: { PurchaseInvoice: { date: 'desc' } }
            }),
            prisma.stockLedger.findMany({
                where: {
                    companyId,
                    refType: 'OPENING_STOCK',
                    Product: { isManufactured: false }
                },
                include: {
                    Product: {
                        select: {
                            id: true,
                            name: true,
                            code: true,
                            hsCode: true,
                            stage: true,
                            isService: true,
                            Unit: { select: { code: true } }
                        }
                    },
                    Warehouse: { select: { name: true } }
                },
                orderBy: { date: 'asc' }
            }),
            prisma.gRNItem.findMany({
                where: {
                    grn: { companyId },
                    product: { isManufactured: false, isService: false }
                },
                include: {
                    grn: { select: { grnNo: true, date: true, supplier: { select: { name: true } } } },
                    product: {
                        select: {
                            id: true,
                            name: true,
                            code: true,
                            hsCode: true,
                            stage: true,
                            isService: true,
                            Unit: { select: { code: true } }
                        }
                    },
                    unit: { select: { code: true } }
                }
            }).catch(() => [] as any[]),
            prisma.supplier.findMany({
                where: { companyId, deletedAt: null },
                select: { id: true, name: true, code: true, payableAccountId: true },
                orderBy: { name: 'asc' }
            }),
            prisma.account.findMany({
                where: { companyId, deletedAt: null, isPosting: true },
                select: { id: true, code: true, name: true, type: true },
                orderBy: { code: 'asc' }
            })
        ]);

        const products = rawProducts.map(p => ({
            id: p.id,
            name: p.name,
            code: p.code,
            hsCode: p.hsCode,
            isManufactured: p.isManufactured,
            isService: false,
            stage: p.stage,
            baseUnit: p.Unit ? { id: p.Unit.id, code: p.Unit.code } : null,
            category: p.Category ? { name: p.Category.name } : null
        }));

        const serviceProducts = rawServiceProducts.map(p => ({
            id: p.id,
            name: p.name,
            code: p.code,
            hsCode: p.hsCode,
            isService: true,
            stage: p.stage,
            baseUnit: p.Unit ? { id: p.Unit.id, code: p.Unit.code } : null,
            category: p.Category ? { name: p.Category.name } : null
        }));

        const detectServiceType = (catName?: string, prodName?: string): "DYEING" | "PRINTING" | "WEAVING" | "KNITTING" | "OTHER" => {
            const catUpper = (catName || "").toUpperCase();
            const prodUpper = (prodName || "").toUpperCase();
            if (catUpper.includes("DYE") || prodUpper.includes("DYE")) return "DYEING";
            if (catUpper.includes("PRINT") || prodUpper.includes("PRINT")) return "PRINTING";
            if (catUpper.includes("WEAV") || prodUpper.includes("WEAV")) return "WEAVING";
            if (catUpper.includes("KNIT") || prodUpper.includes("KNIT")) return "KNITTING";
            return "OTHER";
        };

        const unconsumedServices: any[] = rawServices
            .filter(item => Number(item.qty) > Number(item.consumedQty))
            .map(item => {
                const unconsumedQty = Number(item.qty) - Number(item.consumedQty);
                const rate = Number(item.rate);
                return {
                    id: item.id,
                    date: item.PurchaseInvoice.date,
                    invoiceNo: item.PurchaseInvoice.invoiceNo,
                    supplierName: item.PurchaseInvoice.Supplier.name,
                    productId: item.productId,
                    productName: item.Product.name,
                    productCode: item.Product.code,
                    hsCode: item.Product.hsCode || '',
                    categoryName: item.Product.Category?.name || '',
                    serviceType: detectServiceType(item.Product.Category?.name, item.Product.name),
                    unconsumedQty,
                    totalQty: Number(item.qty),
                    consumedQty: Number(item.consumedQty),
                    rate,
                    unit: item.Unit?.code || item.Product.Unit?.code || 'KG',
                    inclAmount: unconsumedQty * rate,
                    isOpening: false
                };
            });

        for (const op of openingServices) {
            const unconsumedQty = Number(op.qtyIn) - Number(op.qtyOut);
            if (unconsumedQty <= 0) continue;
            const infoText = op.batchNo ? op.batchNo : 'Opening Balance';
            unconsumedServices.push({
                id: `OPENING-SVC-${op.id}`,
                date: op.date,
                invoiceNo: op.batchNo ? op.batchNo : 'OPENING-BALANCE',
                supplierName: `[Opening] ${infoText}`,
                productId: op.productId,
                productName: op.Product.name,
                productCode: op.Product.code,
                hsCode: op.Product.hsCode || '',
                categoryName: op.Product.Category?.name || '',
                serviceType: detectServiceType(op.Product.Category?.name, op.Product.name),
                unconsumedQty,
                totalQty: Number(op.qtyIn),
                consumedQty: Number(op.qtyOut),
                rate: Number(op.costRate),
                unit: op.Product.Unit?.code || 'KG',
                inclAmount: unconsumedQty * Number(op.costRate),
                isOpening: true
            });
        }

        // Batch-fetch billed quantities for GRN services in 1 query (instead of N+1 aggregates)
        const grnServiceIds = grnServices.map(g => g.id);
        const grnBilledMap = new Map<string, number>();
        if (grnServiceIds.length > 0) {
            const billedAggs = await prisma.purchaseInvoiceItem.groupBy({
                by: ['grnItemId'],
                where: { grnItemId: { in: grnServiceIds } },
                _sum: { qty: true }
            });
            for (const b of billedAggs) {
                if (b.grnItemId) {
                    grnBilledMap.set(b.grnItemId, Number(b._sum.qty || 0));
                }
            }
        }

        for (const grnItem of grnServices) {
            const receivedQty = Number(grnItem.qtyReceived);
            if (receivedQty <= 0) continue;
            const alreadyBilledQty = grnBilledMap.get(grnItem.id) || 0;
            const unconsumedQty = Math.max(0, receivedQty - alreadyBilledQty);
            if (unconsumedQty <= 0) continue;

            unconsumedServices.push({
                id: `GRN-SVC-${grnItem.id}`,
                date: grnItem.grn.date,
                invoiceNo: `[GRN] ${grnItem.grn.grnNo}`,
                supplierName: grnItem.grn.supplier?.name ? `[GRN] ${grnItem.grn.supplier.name}` : `[GRN Receipt]`,
                productId: grnItem.productId,
                productName: grnItem.product?.name,
                productCode: grnItem.product?.code || '',
                hsCode: grnItem.product?.hsCode || '',
                categoryName: grnItem.product?.Category?.name || '',
                serviceType: detectServiceType(grnItem.product?.Category?.name, grnItem.product?.name),
                unconsumedQty,
                totalQty: receivedQty,
                consumedQty: alreadyBilledQty,
                rate: Number(grnItem.rate || 0),
                unit: grnItem.unit?.code || grnItem.product?.Unit?.code || 'KG',
                inclAmount: unconsumedQty * Number(grnItem.rate || 0),
                isOpening: false,
                isGRN: true
            });
        }

        // Current Stock Balances and Rates
        const stockRates: Record<string, { qty: number; rate: number }> = {};
        for (const l of rawLedgers) {
            const stg = l.stage || 'RAW';
            const efsKey = l.isEFS ? 'EFS' : 'STD';
            const key = `${l.productId}-${stg}-${efsKey}`;
            if (!stockRates[key]) stockRates[key] = { qty: 0, rate: 0 };
            const s = stockRates[key];
            const qIn = Number(l.qtyIn);
            const qOut = Number(l.qtyOut);
            const cRate = Number(l.costRate);
            if (qIn > 0) {
                const currentTotal = Math.max(0, s.qty) * s.rate;
                const newQty = s.qty + qIn;
                s.rate = newQty > 0 ? (currentTotal + qIn * cRate) / newQty : cRate;
                s.qty = newQty;
            }
            if (qOut > 0) {
                s.qty -= qOut;
            }
        }

        // Apply FIFO capping based on actual stock limits
        const availableLots: any[] = [];
        const itemsByProduct = invoiceItems.reduce((acc: any, item: any) => {
            if (!acc[item.productId]) acc[item.productId] = [];
            acc[item.productId].push(item);
            return acc;
        }, {});

        for (const [productId, items] of Object.entries(itemsByProduct)) {
            const itemList = items as any[];
            const isServiceProduct = Boolean(itemList[0]?.Product?.isService);
            const remainingByKey: Record<string, number> = {
                STD: stockRates[`${productId}-RAW-STD`] ? stockRates[`${productId}-RAW-STD`].qty : 0,
                EFS: stockRates[`${productId}-RAW-EFS`] ? stockRates[`${productId}-RAW-EFS`].qty : 0
            };

            for (const item of itemList) {
                const itemIsEfs = Boolean(item.isEFS);
                const efsBucket = itemIsEfs ? 'EFS' : 'STD';
                const remainingStock = remainingByKey[efsBucket] || 0;
                if (!isServiceProduct && remainingStock <= 0) continue;
                const unconsumedQty = Number(item.qty) - Number(item.consumedQty || 0);
                if (unconsumedQty <= 0) continue;
                const cappedQty = isServiceProduct ? unconsumedQty : Math.min(unconsumedQty, remainingStock);
                if (cappedQty > 0) {
                    const itemIsImport = Boolean(
                        itemIsEfs ||
                        item.PurchaseInvoice?.isImport ||
                        (item.PurchaseInvoice?.invoiceNo && item.PurchaseInvoice.invoiceNo.toUpperCase().startsWith('IMP-')) ||
                        item.PurchaseInvoice?.gdNumber
                    );
                    availableLots.push({
                        id: item.id,
                        productId: item.productId,
                        productName: item.Product?.name || 'Raw Material',
                        productCode: item.Product?.code || '',
                        hsCode: item.Product?.hsCode || '',
                        unitName: item.Unit?.code || item.Product?.Unit?.code || 'KG',
                        stage: item.Product?.stage || (isServiceProduct ? 'FINISH' : 'RAW'),
                        isService: isServiceProduct,
                        supplierName: item.PurchaseInvoice?.Supplier?.name || 'Vendor',
                        invoiceNo: item.PurchaseInvoice.invoiceNo,
                        gdNumber: item.PurchaseInvoice?.gdNumber || '',
                        date: item.PurchaseInvoice.date ? new Date(item.PurchaseInvoice.date).toISOString().split('T')[0] : '',
                        qty: cappedQty,
                        rate: Number(item.rate),
                        isOpening: false,
                        isEFS: itemIsEfs,
                        origin: itemIsImport ? 'IMPORT' : 'LOCAL'
                    });
                    if (!isServiceProduct) {
                        remainingByKey[efsBucket] = remainingStock - cappedQty;
                    }
                }
            }
        }

        for (const op of openingStockRecords) {
            const isEFS = Boolean(op.isEFS || (op.batchNo && op.batchNo.includes('[EFS]')));
            const isImport = Boolean(isEFS || (op.batchNo && op.batchNo.includes('[IMPORT]')));
            const stockKey = `${op.productId}-${op.stage || 'RAW'}-${isEFS ? 'EFS' : 'STD'}`;
            const remainingStock = stockRates[stockKey] ? stockRates[stockKey].qty : 0;

            if (remainingStock > 0) {
                availableLots.push({
                    id: `OPENING-${op.id}`,
                    productId: op.productId,
                    productName: op.Product?.name || 'Raw Material',
                    productCode: op.Product?.code || '',
                    hsCode: op.Product?.hsCode || '',
                    unitName: op.Product?.Unit?.code || 'KG',
                    stage: op.stage || op.Product?.stage || 'RAW',
                    isService: op.Product?.isService || false,
                    supplierName: `Opening Lot (${op.Warehouse?.name || 'Warehouse'})`,
                    invoiceNo: op.batchNo ? `OPENING (${op.batchNo})` : `OPENING-STOCK`,
                    date: op.date ? new Date(op.date).toISOString().split('T')[0] : '',
                    qty: Math.min(Number(op.qtyIn), remainingStock),
                    rate: Number(op.costRate),
                    isOpening: true,
                    isEFS,
                    origin: isImport ? 'IMPORT' : 'LOCAL'
                });
            }
        }

        for (const grnItem of grnRawItems) {
            const stockKey = `${grnItem.productId}-${grnItem.product?.stage || 'RAW'}-STD`;
            const remainingStock = stockRates[stockKey] ? stockRates[stockKey].qty : 0;
            const receivedQty = Number(grnItem.qtyReceived);

            if (remainingStock > 0 && receivedQty > 0) {
                const avail = Math.min(receivedQty, remainingStock);
                availableLots.push({
                    id: `GRN-${grnItem.id}`,
                    productId: grnItem.productId,
                    productName: grnItem.product?.name || 'Raw Material',
                    productCode: grnItem.product?.code || '',
                    hsCode: grnItem.product?.hsCode || '',
                    unitName: grnItem.unit?.code || grnItem.product?.Unit?.code || 'KG',
                    stage: grnItem.product?.stage || 'RAW',
                    isService: false,
                    supplierName: grnItem.grn.supplier?.name ? `[GRN] ${grnItem.grn.supplier.name}` : `[GRN Receipt]`,
                    invoiceNo: `GRN: ${grnItem.grn.grnNo}`,
                    date: grnItem.grn.date ? new Date(grnItem.grn.date).toISOString().split('T')[0] : '',
                    qty: avail,
                    rate: Number(grnItem.rate || 0),
                    isOpening: false,
                    isGRN: true,
                    isEFS: false,
                    origin: 'LOCAL'
                });
            }
        }

        return NextResponse.json({
            success: true,
            data: { products, serviceProducts, warehouses, units, unconsumedServices, stockRates, availableLots, suppliers, accounts }
        });
    } catch (e: any) {
        return NextResponse.json({ success: false, error: e.message }, { status: 500 });
    }
}
