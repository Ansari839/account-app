"use client";

import React, { useEffect, useState } from "react";
import MainLayout from "@/components/MainLayout";
import { authenticatedFetch } from "@/lib/api-client";
import { useRouter } from "next/navigation";
import { Plus, Search, FileCog, Loader2 } from "lucide-react";

export default function BOMPage() {
    const router = useRouter();
    const [templates, setTemplates] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetchTemplates();
    }, []);

    const fetchTemplates = async () => {
        try {
            const res = await authenticatedFetch("/api/finance/production/bom");
            const json = await res.json();
            if (json.success) {
                setTemplates(json.data);
            }
        } catch (error) {
            console.error("Failed to fetch BOM templates", error);
        } finally {
            setLoading(false);
        }
    };

    return (
        <MainLayout>
            <div className="w-full max-w-[1600px] mx-auto px-3 sm:px-5 lg:px-8 space-y-6 animate-in fade-in duration-500">
                
                {/* Header */}
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-gradient-to-br from-card via-primary/[0.03] to-primary/[0.09] p-5 sm:p-6 rounded-2xl border border-primary/20 shadow-sm">
                    <div>
                        <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-primary">Production Recipes</span>
                        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground flex items-center gap-3 mt-0.5">
                            <FileCog className="w-7 h-7 text-primary" />
                            Bill of Materials (BOM)
                        </h1>
                        <p className="text-muted-foreground mt-1 text-xs sm:text-sm">Define recipes and formulas for your manufactured goods.</p>
                    </div>
                    <button 
                        onClick={() => router.push('/finance/production/bom/new')}
                        className="w-full md:w-auto flex items-center justify-center gap-2 bg-primary hover:bg-primary/90 text-primary-foreground px-5 py-2.5 rounded-xl font-semibold text-sm transition-all shadow-sm cursor-pointer"
                    >
                        <Plus size={18} />
                        New BOM Template
                    </button>
                </div>

                {/* Content */}
                <div className="bg-card rounded-2xl border border-border p-5 sm:p-6 shadow-sm">
                    {loading ? (
                        <div className="flex justify-center py-20">
                            <Loader2 className="w-10 h-10 text-primary animate-spin" />
                        </div>
                    ) : templates.length === 0 ? (
                        <div className="text-center py-16">
                            <div className="w-16 h-16 bg-muted rounded-full flex items-center justify-center mx-auto mb-4">
                                <FileCog className="w-8 h-8 text-muted-foreground" />
                            </div>
                            <h3 className="text-lg font-bold text-foreground mb-2">No BOM Templates Found</h3>
                            <p className="text-xs sm:text-sm text-muted-foreground max-w-md mx-auto">You haven&apos;t defined any bill of materials yet. Create your first template to start manufacturing.</p>
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                            {templates.map(template => (
                                <div key={template.id} className="bg-muted/20 border border-border rounded-xl p-5 hover:border-primary/40 transition-colors group">
                                    <h3 className="font-bold text-lg text-foreground mb-1 group-hover:text-primary transition-colors">{template.name}</h3>
                                    <p className="text-xs sm:text-sm text-muted-foreground mb-4">Output: <span className="font-semibold text-foreground">{template.outputProduct?.name}</span> (Qty: <span className="font-mono">{template.outputQuantity}</span>)</p>
                                    
                                    <div className="space-y-2 mt-4 pt-4 border-t border-border">
                                        <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-2">Inputs ({template.inputs.length})</p>
                                        {template.inputs.slice(0, 3).map((input: any) => (
                                            <div key={input.id} className="flex justify-between text-xs sm:text-sm">
                                                <span className="text-muted-foreground truncate pr-4">{input.product?.name}</span>
                                                <span className="font-mono font-semibold text-foreground">{input.quantity}</span>
                                            </div>
                                        ))}
                                        {template.inputs.length > 3 && (
                                            <p className="text-xs text-primary font-semibold pt-1">+ {template.inputs.length - 3} more items</p>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </MainLayout>
    );
}
