"use client";

import React, { useState, useEffect } from "react";
import MainLayout from "@/components/MainLayout";
import { useRouter } from "next/navigation";
import { authenticatedFetch } from "@/lib/api-client";
import { Save, X, Plus, Trash2, Box, Loader2 } from "lucide-react";
import Combobox from "@/components/Combobox";

export default function NewBOMPage() {
    const router = useRouter();
    const [products, setProducts] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    const [formData, setFormData] = useState({
        name: "",
        outputProductId: "",
        outputQuantity: 1,
        inputs: [{ id: Date.now().toString(), productId: "", quantity: 1 }]
    });

    useEffect(() => {
        fetchProducts();
    }, []);

    const fetchProducts = async () => {
        try {
            const res = await authenticatedFetch("/api/inventory/products");
            const json = await res.json();
            if (json.success) {
                setProducts(json.data);
            }
        } catch (error) {
            console.error("Failed to fetch products", error);
        } finally {
            setLoading(false);
        }
    };

    const addInput = () => {
        setFormData({
            ...formData,
            inputs: [...formData.inputs, { id: Date.now().toString(), productId: "", quantity: 1 }]
        });
    };

    const removeInput = (id: string) => {
        setFormData({
            ...formData,
            inputs: formData.inputs.filter(item => item.id !== id)
        });
    };

    const updateInput = (id: string, field: string, value: any) => {
        setFormData({
            ...formData,
            inputs: formData.inputs.map(item => item.id === id ? { ...item, [field]: value } : item)
        });
    };

    const handleSave = async () => {
        if (!formData.name || !formData.outputProductId || formData.inputs.some(i => !i.productId)) {
            alert("Please fill all required fields.");
            return;
        }

        setSaving(true);
        try {
            const payload = {
                name: formData.name,
                outputProductId: formData.outputProductId,
                outputQuantity: Number(formData.outputQuantity),
                inputs: formData.inputs.map(i => ({
                    productId: i.productId,
                    quantity: Number(i.quantity)
                }))
            };

            const res = await authenticatedFetch("/api/finance/production/bom", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload)
            });

            const json = await res.json();
            if (json.success) {
                router.push("/finance/production/bom");
            } else {
                alert(json.error || "Failed to save BOM");
            }
        } catch (error) {
            console.error("Save error:", error);
            alert("Failed to save BOM");
        } finally {
            setSaving(false);
        }
    };

    const productOptions = products.map(p => ({ value: p.id, label: `${p.name} (${p.code})${p.hsCode ? ` [HS: ${p.hsCode}]` : ''}` }));

    return (
        <MainLayout>
            <div className="w-full max-w-[1600px] mx-auto px-3 sm:px-5 lg:px-8 space-y-6 animate-in fade-in duration-500 pb-20">
                {/* Header */}
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-gradient-to-br from-card via-primary/[0.03] to-primary/[0.09] p-5 sm:p-8 rounded-2xl shadow-sm relative overflow-hidden border border-primary/20">
                    <div>
                        <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-primary">Production Recipes</span>
                        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground flex items-center gap-3 mt-0.5">
                            Create BOM Template
                        </h1>
                        <p className="text-muted-foreground mt-1 text-xs sm:text-sm">Define a new recipe for manufacturing</p>
                    </div>
                </div>

                <div className="bg-card rounded-2xl border border-border p-5 sm:p-8 shadow-sm space-y-8">
                    {/* Basic Details */}
                    <div>
                        <h2 className="text-base sm:text-lg font-bold text-foreground mb-4">Formula Details</h2>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                            <div className="md:col-span-2">
                                <label className="block text-xs font-semibold text-foreground uppercase tracking-wider mb-2">Recipe Name</label>
                                <input
                                    type="text"
                                    value={formData.name}
                                    onChange={e => setFormData({ ...formData, name: e.target.value })}
                                    placeholder="e.g. Denim Fabric 75/72 Production"
                                    className="w-full h-11 px-3.5 rounded-xl bg-background border border-border text-foreground placeholder:text-muted-foreground outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary text-sm font-medium"
                                />
                            </div>
                            
                            <div>
                                <label className="block text-xs font-semibold text-foreground uppercase tracking-wider mb-2">Output Product (Finished Good)</label>
                                <Combobox
                                    options={productOptions}
                                    value={formData.outputProductId}
                                    onChange={(val) => setFormData({ ...formData, outputProductId: val })}
                                    placeholder="Select output product..."
                                    searchPlaceholder="Search products..."
                                    className="w-full"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-foreground uppercase tracking-wider mb-2">Output Quantity</label>
                                <input
                                    type="number"
                                    value={formData.outputQuantity}
                                    onChange={e => setFormData({ ...formData, outputQuantity: parseFloat(e.target.value) })}
                                    min="0.01"
                                    step="any"
                                    className="w-full h-11 px-3.5 rounded-xl bg-background border border-border text-foreground outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary text-sm font-mono tabular-nums font-medium"
                                />
                            </div>
                        </div>
                    </div>

                    {/* Inputs */}
                    <div>
                        <div className="flex items-center justify-between mb-4">
                            <h2 className="text-base sm:text-lg font-bold text-foreground">Raw Materials (Inputs)</h2>
                            <button 
                                onClick={addInput}
                                className="flex items-center gap-2 text-primary bg-primary/10 border border-primary/20 px-4 py-2 rounded-xl font-semibold hover:bg-primary/15 transition-colors text-sm cursor-pointer"
                            >
                                <Plus size={16} /> Add Material
                            </button>
                        </div>
                        
                        <div className="space-y-3">
                            {formData.inputs.map((input, index) => (
                                <div key={input.id} className="grid grid-cols-12 gap-3 sm:gap-4 items-center bg-muted/25 p-3.5 rounded-xl border border-border/70">
                                    <div className="col-span-2 sm:col-span-1 flex justify-center">
                                        <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center font-bold text-muted-foreground text-xs font-mono">
                                            {index + 1}
                                        </div>
                                    </div>
                                    <div className="col-span-10 sm:col-span-7">
                                        <Combobox
                                            options={productOptions}
                                            value={input.productId}
                                            onChange={(val) => updateInput(input.id, 'productId', val)}
                                            placeholder="Select raw material..."
                                            searchPlaceholder="Search materials..."
                                            className="w-full"
                                            position={formData.inputs.length > 2 && index >= formData.inputs.length - 2 ? 'top' : 'bottom'}
                                        />
                                    </div>
                                    <div className="col-span-9 sm:col-span-3">
                                        <input
                                            type="number"
                                            value={input.quantity}
                                            onChange={e => updateInput(input.id, 'quantity', parseFloat(e.target.value))}
                                            placeholder="Qty"
                                            min="0"
                                            step="any"
                                            className="w-full p-2.5 rounded-xl bg-background border border-border text-foreground outline-none focus:ring-2 focus:ring-primary/25 text-sm font-mono tabular-nums font-medium text-center"
                                        />
                                    </div>
                                    <div className="col-span-3 sm:col-span-1 flex justify-center">
                                        <button 
                                            onClick={() => removeInput(input.id)}
                                            className="p-2 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-lg transition-colors cursor-pointer"
                                        >
                                            <Trash2 size={18} />
                                        </button>
                                    </div>
                                </div>
                            ))}
                            {formData.inputs.length === 0 && (
                                <div className="text-center py-10 bg-muted/20 rounded-2xl border border-dashed border-border">
                                    <p className="text-muted-foreground font-medium text-sm">No raw materials added. Click &quot;Add Material&quot; to define inputs.</p>
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                {/* Actions */}
                <div className="flex items-center justify-end gap-3">
                    <button 
                        onClick={() => router.back()}
                        className="px-6 py-2.5 font-semibold text-muted-foreground hover:text-foreground hover:bg-muted rounded-xl transition-all text-sm cursor-pointer"
                    >
                        Cancel
                    </button>
                    <button 
                        onClick={handleSave}
                        disabled={saving}
                        className="flex items-center gap-2 bg-primary hover:bg-primary/90 disabled:opacity-50 text-primary-foreground px-7 py-2.5 rounded-xl font-semibold transition-all shadow-sm text-sm cursor-pointer"
                    >
                        {saving ? <Loader2 className="animate-spin w-5 h-5" /> : <Save className="w-5 h-5" />}
                        {saving ? "Saving..." : "Save Template"}
                    </button>
                </div>
            </div>
        </MainLayout>
    );
}
