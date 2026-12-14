import prisma from "@/lib/prisma";
import { Prisma } from "@prisma/client";

export class BOMService {
    
    // Create new BOM Template
    static async create(companyId: string, data: any, txClient?: Prisma.TransactionClient) {
        const client = txClient || prisma;
        
        const created = await client.bOMTemplate.create({
            data: {
                companyId,
                name: data.name,
                outputProductId: data.outputProductId,
                outputQuantity: data.outputQuantity,
                BOMInputItem: {
                    create: data.inputs.map((item: any) => ({
                        productId: item.productId,
                        quantity: item.quantity
                    }))
                }
            },
            include: {
                BOMInputItem: {
                    include: {
                        Product: true
                    }
                },
                Product: true
            }
        });
        return {
            ...created,
            outputProduct: created.Product,
            inputs: created.BOMInputItem.map(i => ({ ...i, product: i.Product }))
        };
    }

    // Get all BOM Templates for a company
    static async getAll(companyId: string) {
        const list = await prisma.bOMTemplate.findMany({
            where: { companyId },
            include: {
                Product: true,
                BOMInputItem: {
                    include: {
                        Product: true
                    }
                }
            },
            orderBy: { createdAt: 'desc' }
        });
        return list.map(b => ({
            ...b,
            outputProduct: b.Product,
            inputs: b.BOMInputItem.map(i => ({ ...i, product: i.Product }))
        }));
    }

    // Get a specific BOM Template
    static async getById(companyId: string, id: string) {
        const b = await prisma.bOMTemplate.findUnique({
            where: { id },
            include: {
                Product: true,
                BOMInputItem: {
                    include: {
                        Product: true
                    }
                }
            }
        });
        if (!b) return null;
        return {
            ...b,
            outputProduct: b.Product,
            inputs: b.BOMInputItem.map(i => ({ ...i, product: i.Product }))
        };
    }

    // Update a BOM Template
    static async update(companyId: string, id: string, data: any) {
        return await prisma.$transaction(async (tx) => {
            // First delete existing inputs
            await tx.bOMInputItem.deleteMany({
                where: { bomId: id }
            });

            // Update template and recreate inputs
            const updated = await tx.bOMTemplate.update({
                where: { id },
                data: {
                    name: data.name,
                    outputProductId: data.outputProductId,
                    outputQuantity: data.outputQuantity,
                    BOMInputItem: {
                        create: data.inputs.map((item: any) => ({
                            productId: item.productId,
                            quantity: item.quantity
                        }))
                    }
                },
                include: {
                    Product: true,
                    BOMInputItem: {
                        include: {
                            Product: true
                        }
                    }
                }
            });
            return {
                ...updated,
                outputProduct: updated.Product,
                inputs: updated.BOMInputItem.map(i => ({ ...i, product: i.Product }))
            };
        });
    }

    // Delete a BOM Template
    static async delete(companyId: string, id: string) {
        return await prisma.bOMTemplate.delete({
            where: { id }
        });
    }
}
