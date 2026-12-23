import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { AuthUtils } from "@/lib/auth-utils";

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    try {
        const { companyId, error } = AuthUtils.getCompanyId(req);
        if (error) return error;

        const { id } = await params;
        const existing = await prisma.efsAnalysisCard.findFirst({ where: { id, companyId } });
        if (!existing) {
            return NextResponse.json({ success: false, error: "EFS Analysis Card not found" }, { status: 404 });
        }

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

        const updated = await prisma.$transaction(async (tx) => {
            await tx.efsAnalysisCardItem.deleteMany({ where: { cardId: id } });
            return tx.efsAnalysisCard.update({
                where: { id },
                data: {
                    certificateNo: String(certificateNo || existing.certificateNo).trim(),
                    licenceNo: licenceNo !== undefined ? (licenceNo || null) : existing.licenceNo,
                    issueDate: issueDate !== undefined ? (issueDate || null) : existing.issueDate,
                    outputHsCode: String(outputHsCode || existing.outputHsCode).trim(),
                    outputDescription: String(outputDescription || existing.outputDescription).trim(),
                    outputUom: outputUom || existing.outputUom,
                    outputQty: Number(outputQty) || 1,
                    status: status || existing.status,
                    remarks: remarks !== undefined ? (remarks || null) : existing.remarks,
                    items: {
                        create: (items || []).map((it: any) => ({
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
        });

        return NextResponse.json({ success: true, data: updated });
    } catch (e: any) {
        console.error("EFS Card PUT Error:", e);
        return NextResponse.json({ success: false, error: e.message }, { status: 500 });
    }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    try {
        const { companyId, error } = AuthUtils.getCompanyId(req);
        if (error) return error;

        const { id } = await params;
        const existing = await prisma.efsAnalysisCard.findFirst({ where: { id, companyId } });
        if (!existing) {
            return NextResponse.json({ success: false, error: "EFS Analysis Card not found" }, { status: 404 });
        }

        await prisma.efsAnalysisCard.delete({ where: { id } });
        return NextResponse.json({ success: true, message: "EFS Analysis Card deleted." });
    } catch (e: any) {
        console.error("EFS Card DELETE Error:", e);
        return NextResponse.json({ success: false, error: e.message }, { status: 500 });
    }
}
