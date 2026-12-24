import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { AuthUtils } from "@/lib/auth-utils";

export const APPROVED_EFS_CARDS_SEED = [
    {
        certificateNo: "KEXP-0270628-1-19-10-2023",
        licenceNo: "EFS-KEXP-0270628-290-19-10-2023",
        issueDate: "2023-10-19",
        outputHsCode: "5210.2100",
        outputDescription: "BLENDED BLEACHED FABRIC (PLAIN WEAVE)",
        outputUom: "KG",
        outputQty: 1,
        status: "APPROVED",
        items: [
            { inputHsCode: "5206.1100", inputDescription: "PC YARN (714.29 DECITEX OR MORE)", inputUom: "KG", perUnitWeightKg: 1, sharePercent: 100, wastageKg: 0.111, wastagePercent: 10, category: "Import" }
        ]
    },
    {
        certificateNo: "KEXP-0270628-2-19-10-2023",
        licenceNo: "EFS-KEXP-0270628-290-19-10-2023",
        issueDate: "2023-10-19",
        outputHsCode: "6006.3200",
        outputDescription: "100% POLYESTER KNITTED DYED FABRICS",
        outputUom: "KG",
        outputQty: 1,
        status: "APPROVED",
        items: [
            { inputHsCode: "5402.4700", inputDescription: "POLYESTER FDY YARN", inputUom: "KG", perUnitWeightKg: 1, sharePercent: 100, wastageKg: 0.111, wastagePercent: 10, category: "Import" }
        ]
    },
    {
        certificateNo: "KEXP-0270628-3-19-10-2023",
        licenceNo: "EFS-KEXP-0270628-290-19-10-2023",
        issueDate: "2023-10-19",
        outputHsCode: "6214.9030",
        outputDescription: "100% POLYESTER LADIES CHADDAR (DUPATTA)",
        outputUom: "KG",
        outputQty: 1,
        status: "APPROVED",
        items: [
            { inputHsCode: "5402.3300", inputDescription: "POLYESTER YARN", inputUom: "KG", perUnitWeightKg: 1, sharePercent: 100, wastageKg: 0.0523, wastagePercent: 4.97, category: "Import" }
        ]
    },
    {
        certificateNo: "KEXP-0270628-4-19-10-2023",
        licenceNo: "EFS-KEXP-0270628-290-19-10-2023",
        issueDate: "2023-10-19",
        outputHsCode: "6214.9020",
        outputDescription: "100% POLYESTER SCARF",
        outputUom: "PCS",
        outputQty: 1,
        status: "APPROVED",
        items: [
            { inputHsCode: "5402.3300", inputDescription: "POLYESTER DTY YARN", inputUom: "KG", perUnitWeightKg: 0.175, sharePercent: 100, wastageKg: 0.0261, wastagePercent: 12.98, category: "Import" }
        ]
    },
    {
        certificateNo: "KEXP-0270628-5-19-10-2023",
        licenceNo: "EFS-KEXP-0270628-290-19-10-2023",
        issueDate: "2023-10-19",
        outputHsCode: "5512.1900",
        outputDescription: "100% POLYESTER PRINTED VOILE",
        outputUom: "KG",
        outputQty: 1,
        status: "APPROVED",
        items: [
            { inputHsCode: "5402.4700", inputDescription: "POLYESTER FDY YARN", inputUom: "KG", perUnitWeightKg: 1, sharePercent: 100, wastageKg: 0.111, wastagePercent: 10, category: "Import" }
        ]
    },
    {
        certificateNo: "KEXP-0270628-6-19-10-2023",
        licenceNo: "EFS-KEXP-0270628-290-19-10-2023",
        issueDate: "2023-10-19",
        outputHsCode: "5515.2190",
        outputDescription: "ACRYLIC FABRIC",
        outputUom: "KG",
        outputQty: 1,
        status: "APPROVED",
        items: [
            { inputHsCode: "5509.3100", inputDescription: "ACRYLIC YARN (SINGLE YARN)", inputUom: "KG", perUnitWeightKg: 1, sharePercent: 100, wastageKg: 0.111, wastagePercent: 10, category: "Import" }
        ]
    },
    {
        certificateNo: "KEXP-0270628-8-29-11-2023",
        licenceNo: "EFS-KEXP-0270628-290-19-10-2023",
        issueDate: "2023-11-30",
        outputHsCode: "6117.1020",
        outputDescription: "POLYESTER SCARF (SCARVES)",
        outputUom: "PCS",
        outputQty: 1,
        status: "APPROVED",
        items: [
            { inputHsCode: "5402.4700", inputDescription: "OTHER, OF POLYESTERS", inputUom: "KG", perUnitWeightKg: 0.448, sharePercent: 100, wastageKg: 0.0669, wastagePercent: 12.99, category: "Import" }
        ]
    },
    {
        certificateNo: "KEXP-0270628-9-29-11-2023",
        licenceNo: "EFS-KEXP-0270628-290-19-10-2023",
        issueDate: "2023-11-30",
        outputHsCode: "6109.9090",
        outputDescription: "MEN'S VEST",
        outputUom: "PCS",
        outputQty: 1,
        status: "APPROVED",
        items: [
            { inputHsCode: "5206.1100", inputDescription: "PC YARN (714.29 DECITEX OR MORE)", inputUom: "KG", perUnitWeightKg: 0.08, sharePercent: 100, wastageKg: 0.0119, wastagePercent: 12.95, category: "Import" }
        ]
    },
    {
        certificateNo: "KEXP-0270628-10-29-11-2023",
        licenceNo: "EFS-KEXP-0270628-290-19-10-2023",
        issueDate: "2023-11-30",
        outputHsCode: "6117.1030",
        outputDescription: "POLYESTER LADIES CHADDAR (DUPATTA)",
        outputUom: "PCS",
        outputQty: 1,
        status: "APPROVED",
        items: [
            { inputHsCode: "5402.4700", inputDescription: "OTHER, OF POLYESTERS", inputUom: "KG", perUnitWeightKg: 0.1, sharePercent: 100, wastageKg: 0.0149, wastagePercent: 12.97, category: "Import" }
        ]
    },
    {
        certificateNo: "KEXP-0270628-11-06-12-2023",
        licenceNo: "EFS-KEXP-0270628-290-19-10-2023",
        issueDate: "2023-11-30",
        outputHsCode: "6109.9090",
        outputDescription: "MEN'S VEST (20/80 BLEND)",
        outputUom: "PCS",
        outputQty: 1,
        status: "APPROVED",
        items: [
            { inputHsCode: "5206.1300", inputDescription: "PC YARN (<232.56 TO 192.31 DECITEX)", inputUom: "KG", perUnitWeightKg: 0.016, sharePercent: 20, wastageKg: 0.0024, wastagePercent: 13.04, category: "Import" },
            { inputHsCode: "5402.4700", inputDescription: "OTHER, OF POLYESTERS", inputUom: "KG", perUnitWeightKg: 0.064, sharePercent: 80, wastageKg: 0.016, wastagePercent: 20, category: "Import" }
        ]
    },
    {
        certificateNo: "KEXP-0270628-12-20-12-2023",
        licenceNo: "EFS-KEXP-0270628-290-19-10-2023",
        issueDate: "2023-11-30",
        outputHsCode: "6006.3200",
        outputDescription: "DYED FABRICS (METALLISED + POLYESTER)",
        outputUom: "KG",
        outputQty: 1,
        status: "APPROVED",
        items: [
            { inputHsCode: "5605.0000", inputDescription: "METALLISED YARN", inputUom: "KG", perUnitWeightKg: 0.153, sharePercent: 15.3, wastageKg: 0.027, wastagePercent: 15, category: "Import" },
            { inputHsCode: "5402.4700", inputDescription: "OTHER, OF POLYESTERS", inputUom: "KG", perUnitWeightKg: 0.847, sharePercent: 84.7, wastageKg: 0.1495, wastagePercent: 15, category: "Import" }
        ]
    },
    {
        certificateNo: "KEXP-0270628-13-30-01-2024",
        licenceNo: "EFS-KEXP-0270628-290-19-10-2023",
        issueDate: "2024-01-30",
        outputHsCode: "6006.3200",
        outputDescription: "POLYESTER DYED FABRICS (DTY)",
        outputUom: "KG",
        outputQty: 1,
        status: "APPROVED",
        items: [
            { inputHsCode: "5402.3300", inputDescription: "OF POLYESTERS (DTY YARN)", inputUom: "KG", perUnitWeightKg: 1, sharePercent: 100, wastageKg: 0.111, wastagePercent: 10, category: "Import" }
        ]
    },
    {
        certificateNo: "KEXP-0270628-14-30-01-2024",
        licenceNo: "EFS-KEXP-0270628-290-19-10-2023",
        issueDate: "2024-01-30",
        outputHsCode: "5210.2100",
        outputDescription: "BLENDED BLEACHED FABRICS (PLAIN WEAVE)",
        outputUom: "KG",
        outputQty: 1,
        status: "APPROVED",
        items: [
            { inputHsCode: "5206.1100", inputDescription: "PC YARN (714.29 DECITEX OR MORE)", inputUom: "KG", perUnitWeightKg: 1, sharePercent: 100, wastageKg: 0.111, wastagePercent: 10, category: "Import" }
        ]
    },
    {
        certificateNo: "KEXP-0270628-15-07-05-2024",
        licenceNo: "EFS-KEXP-0270628-290-19-10-2023",
        issueDate: "2024-05-07",
        outputHsCode: "5515.1290",
        outputDescription: "OTHER WOVEN FABRICS OF SYNTHETIC STAPLE FIBRES",
        outputUom: "KG",
        outputQty: 1,
        status: "APPROVED",
        items: [
            { inputHsCode: "5509.2100", inputDescription: "SINGLE YARN (40%)", inputUom: "KG", perUnitWeightKg: 0.4, sharePercent: 40, wastageKg: 0.0878, wastagePercent: 18, category: "Import" },
            { inputHsCode: "5402.3300", inputDescription: "OF POLYESTERS (60%)", inputUom: "KG", perUnitWeightKg: 0.6, sharePercent: 60, wastageKg: 0.1317, wastagePercent: 18, category: "Import" }
        ]
    }
];

export async function GET(req: NextRequest) {
    try {
        const { companyId, error } = AuthUtils.getCompanyId(req);
        if (error) return error;

        const { searchParams } = new URL(req.url);
        const outputHsCode = searchParams.get("outputHsCode");
        const includeAvailability = searchParams.get("includeAvailability") === "true";

        const existingCount = await prisma.efsAnalysisCard.count({ where: { companyId } });
        if (existingCount === 0) {
            for (const seed of APPROVED_EFS_CARDS_SEED) {
                await prisma.efsAnalysisCard.create({
                    data: {
                        companyId,
                        certificateNo: seed.certificateNo,
                        licenceNo: seed.licenceNo,
                        issueDate: seed.issueDate,
                        outputHsCode: seed.outputHsCode,
                        outputDescription: seed.outputDescription,
                        outputUom: seed.outputUom,
                        outputQty: seed.outputQty,
                        status: seed.status,
                        items: { create: seed.items }
                    }
                });
            }
        }

        const where: any = { companyId };
        if (outputHsCode) {
            where.outputHsCode = { contains: outputHsCode.trim(), mode: "insensitive" };
        }

        const cards = await prisma.efsAnalysisCard.findMany({
            where,
            include: { items: true },
            orderBy: [{ outputHsCode: "asc" }, { certificateNo: "asc" }]
        });

        let incomingByHs: Record<string, {
            totalQty: number;
            docs: Array<{
                type: "DRAFT_IMPORT" | "DRAFT_BILL" | "PO";
                refNo: string;
                gdNumber?: string | null;
                supplierName?: string | null;
                date?: string | null;
                qty: number;
                isEFS: boolean;
                productName: string;
                productCode: string;
            }>;
        }> = {};

        if (includeAvailability) {
            const [draftInvoiceItems, openPoItems] = await Promise.all([
                prisma.purchaseInvoiceItem.findMany({
                    where: {
                        PurchaseInvoice: {
                            companyId,
                            status: { in: ["DRAFT", "INCOMPLETE", "PENDING"] }
                        }
                    },
                    include: {
                        Product: { select: { name: true, code: true, hsCode: true } },
                        PurchaseInvoice: {
                            select: {
                                invoiceNo: true,
                                gdNumber: true,
                                date: true,
                                isImport: true,
                                Supplier: { select: { name: true } }
                            }
                        }
                    }
                }),
                prisma.purchaseOrderItem.findMany({
                    where: {
                        po: {
                            companyId,
                            status: { notIn: ["COMPLETED", "CANCELLED", "CLOSED"] }
                        }
                    },
                    include: {
                        product: { select: { name: true, code: true, hsCode: true } },
                        po: {
                            select: {
                                poNo: true,
                                date: true,
                                expectedDate: true,
                                supplier: { select: { name: true } }
                            }
                        }
                    }
                })
            ]);

            const pushDoc = (hs: string | null | undefined, doc: any) => {
                const cleanHs = hs?.trim();
                if (!cleanHs || doc.qty <= 0) return;
                if (!incomingByHs[cleanHs]) {
                    incomingByHs[cleanHs] = { totalQty: 0, docs: [] };
                }
                incomingByHs[cleanHs].totalQty += doc.qty;
                incomingByHs[cleanHs].docs.push(doc);
            };

            for (const it of draftInvoiceItems) {
                const q = Number(it.qty || 0);
                if (q <= 0) continue;
                pushDoc(it.Product?.hsCode, {
                    type: it.PurchaseInvoice.isImport ? "DRAFT_IMPORT" : "DRAFT_BILL",
                    refNo: it.PurchaseInvoice.invoiceNo,
                    gdNumber: it.PurchaseInvoice.gdNumber,
                    supplierName: it.PurchaseInvoice.Supplier?.name || null,
                    date: it.PurchaseInvoice.date ? it.PurchaseInvoice.date.toISOString().split("T")[0] : null,
                    qty: q,
                    isEFS: Boolean(it.isEFS),
                    productName: it.Product?.name || "-",
                    productCode: it.Product?.code || "-"
                });
            }

            for (const it of openPoItems) {
                const pendingQty = Math.max(0, Number(it.qty || 0) - Math.max(Number(it.receivedQty || 0), Number(it.invoicedQty || 0)));
                if (pendingQty <= 0) continue;
                pushDoc(it.product?.hsCode, {
                    type: "PO",
                    refNo: it.po.poNo,
                    gdNumber: null,
                    supplierName: it.po.supplier?.name || null,
                    date: (it.po.expectedDate || it.po.date)?.toISOString().split("T")[0] || null,
                    qty: pendingQty,
                    isEFS: false,
                    productName: it.product?.name || "-",
                    productCode: it.product?.code || "-"
                });
            }
        }

        return NextResponse.json({ success: true, data: cards, incomingByHs });
    } catch (e: any) {
        console.error("EFS Cards GET Error:", e);
        return NextResponse.json({ success: false, error: e.message }, { status: 500 });
    }
}

export async function POST(req: NextRequest) {
    try {
        const { companyId, error } = AuthUtils.getCompanyId(req);
        if (error) return error;

        const body = await req.json();
        const {
            certificateNo,
            licenceNo,
            issueDate,
            outputHsCode,
            outputDescription,
            outputUom,
            outputQty,
            status,
            remarks,
            items
        } = body;

        if (!certificateNo || !outputHsCode || !outputDescription || !Array.isArray(items) || items.length === 0) {
            return NextResponse.json(
                { success: false, error: "Certificate #, Output HS Code, Description, and at least one Input Yarn are required." },
                { status: 400 }
            );
        }

        const created = await prisma.efsAnalysisCard.create({
            data: {
                companyId,
                certificateNo: String(certificateNo).trim(),
                licenceNo: licenceNo ? String(licenceNo).trim() : null,
                issueDate: issueDate || null,
                outputHsCode: String(outputHsCode).trim(),
                outputDescription: String(outputDescription).trim(),
                outputUom: outputUom || "KG",
                outputQty: Number(outputQty) || 1,
                status: status || "APPROVED",
                remarks: remarks || null,
                items: {
                    create: items.map((it: any) => ({
                        inputHsCode: String(it.inputHsCode || "").trim(),
                        inputDescription: String(it.inputDescription || "").trim(),
                        inputUom: it.inputUom || "KG",
                        perUnitWeightKg: Number(it.perUnitWeightKg) || 0,
                        sharePercent: Number(it.sharePercent) || 0,
                        wastageKg: Number(it.wastageKg) || 0,
                        wastagePercent: Number(it.wastagePercent) || 0,
                        category: it.category || "Import"
                    }))
                }
            },
            include: { items: true }
        });

        return NextResponse.json({ success: true, data: created });
    } catch (e: any) {
        console.error("EFS Cards POST Error:", e);
        return NextResponse.json({ success: false, error: e.message }, { status: 500 });
    }
}
