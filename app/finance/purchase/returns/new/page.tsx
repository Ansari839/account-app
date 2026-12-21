"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { authenticatedFetch } from "@/lib/api-client";
import MainLayout from "@/components/MainLayout";
import Combobox from "@/components/Combobox";
import { ArrowLeft, Save, Trash2, Plus, ArrowUpRight, Building2, Warehouse, Calendar, FileText, Settings2 } from "lucide-react";
import { useNotifications } from '@/context/NotificationContext';
import { cn } from '@/lib/utils';

export default function CreatePurchaseReturnPage() {
    const router = useRouter();
    const { showNotification } = useNotifications();
    const [isSubmitting, setIsSubmitting] = useState(false);

    // Master Data
    const [suppliers, setSuppliers] = useState<any[]>([]);
    const [warehouses, setWarehouses] = useState<any[]>([]);
    const [products, setProducts] = useState<any[]>([]);
    const [units, setUnits] = useState<any[]>([]);

    // Form State
    const [formData, setFormData] = useState({
        supplierId: "",
        warehouseId: "",
        date: new Date().toISOString().split('T')[0],
        remarks: "",
        items: [] as any[]
    });

    useEffect(() => {
        fetchMasterData();
    }, []);

    const fetchMasterData = async () => {
        try {
            const [supRes, accRes, whRes, prodRes, unitRes] = await Promise.all([
                authenticatedFetch("/api/finance/parties/suppliers"),
                authenticatedFetch('/api/accounts?type=LIABILITY&isPosting=true'),
                authenticatedFetch("/api/inventory/warehouses"),
                authenticatedFetch("/api/inventory/products"),
                authenticatedFetch("/api/inventory/units")
            ]);

            const sups = supRes.ok ? (await supRes.json()).data || [] : [];
            const accs = accRes.ok ? (await accRes.json()).accounts || [] : [];
            const combined = [...sups];
            const existingIds = new Set(sups.map((s: any) => s.id));
            accs.forEach((a: any) => {
                if (!existingIds.has(a.id)) {
                    combined.push(a);
                    existingIds.add(a.id);
                }
            });

            setSuppliers(combined);

            if (whRes.ok) setWarehouses((await whRes.json()).data || []);
            
            if (prodRes.ok) {
                const json = await prodRes.json();
                if (Array.isArray(json.data)) {
                    setProducts(json.data);
                } else if (json.data && Array.isArray(json.data.products)) {
                    setProducts(json.data.products);
                } else {
                    setProducts(json.data || []);
                }
            }

            if (unitRes.ok) setUnits((await unitRes.json()).data || []);
        } catch (error) {
            console.error("Failed to fetch master data", error);
        }
    };

    const handleItemChange = (id: string, field: string, value: any) => {
        setFormData((prev: any) => {
            const newItems = prev.items.map((item: any) => {
                if (item.id === id) {
                    let refinedValue = value;
                    if (field === "qty" || field === "rate") {
                        refinedValue = isNaN(value) ? 0 : value;
                    }
                    const updatedItem = { ...item, [field]: refinedValue };

                    if (field === 'productId') {
                        const product = products.find(p => p.id === value);
                        if (product) {
                            updatedItem.rate = Number(product.purchasePrice || product.costPrice || 0);
                            if (product.baseUnitId) {
                                updatedItem.unitId = product.baseUnitId;
                            }
                        }
                    }

                    updatedItem.total = Number(updatedItem.qty || 0) * Number(updatedItem.rate || 0);
                    return updatedItem;
                }
                return item;
            });
            return { ...prev, items: newItems };
        });
    };

    const addItem = () => {
        setFormData(prev => ({
            ...prev,
            items: [...prev.items, { id: Date.now().toString(), productId: "", unitId: "", qty: 1, rate: 0, total: 0 }]
        }));
    };

    const removeItem = (id: string) => {
        setFormData(prev => ({ ...prev, items: prev.items.filter((item: any) => item.id !== id) }));
    };

    const calculateTotal = () => {
        return formData.items.reduce((sum, item) => sum + (Number(item.total) || 0), 0);
    };

    const handleSubmit = async () => {
        if (!formData.supplierId) {
            showNotification('error', "Please select a Supplier/Account.");
            return;
        }
        if (!formData.warehouseId) {
            showNotification('error', "Please select a Warehouse.");
            return;
        }

        const validItems = formData.items.filter(i => i.productId && i.qty > 0);
        if (validItems.length === 0) {
            showNotification('error', "Please add at least one valid item.");
            return;
        }

        setIsSubmitting(true);
        try {
            const res = await authenticatedFetch("/api/finance/purchase/returns", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    supplierId: formData.supplierId,
                    warehouseId: formData.warehouseId,
                    date: formData.date,
                    remarks: formData.remarks,
                    items: validItems.map(i => ({
                        productId: i.productId,
                        qty: Number(i.qty),
                        rate: Number(i.rate)
                    }))
                })
            });
            const json = await res.json();
            if (res.ok && json.success) {
                showNotification('success', 'Purchase Return / Debit Note created successfully!');
                router.push(`/finance/purchase/returns/${json.data.id}`);
            } else {
                showNotification('error', json.error || "Failed to create return");
            }
        } catch (error) {
            showNotification('error', "An error occurred while saving the return.");
        } finally {
            setIsSubmitting(false);
        }
    };

    const supplierOptions = suppliers.map(s => ({
        value: s.id,
        label: s.code ? `(${s.code}) ${s.name}` : s.name
    }));

    const warehouseOptions = warehouses.map(w => ({
        value: w.id,
        label: w.name
    }));

    const productOptions = products.map(p => ({
        value: p.id,
        label: `${p.name} (${p.code})${p.hsCode ? ` [HS: ${p.hsCode}]` : ''}`,
        sublabel: p.category?.name ? `Category: ${p.category.name}` : undefined
    }));

    const unitOptions = units.map(u => ({
        value: u.id,
        label: u.name
    }));

    return (
        <MainLayout>
            <div className="max-w-[98%] 2xl:max-w-[1700px] mx-auto px-2 sm:px-4 space-y-6 pb-32 animate-in fade-in duration-500">
                {/* Header Action Bar */}
                <div className="flex items-center justify-between">
                    <button 
                        onClick={() => router.back()}
                        className="flex items-center gap-2 text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white transition-colors font-bold text-sm"
                    >
                        <ArrowLeft size={16} /> Back to Returns
                    </button>
                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-destructive/10 border border-destructive/25 text-xs font-semibold text-destructive">
                        <ArrowUpRight size={14} /> New Debit Note
                    </div>
                </div>

                {/* Header Card */}
                <div className="bg-gradient-to-br from-card via-primary/[0.03] to-primary/[0.10] rounded-2xl p-5 sm:p-8 shadow-sm relative border border-primary/20 z-20">
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-6 sm:gap-8">
                        <div className="col-span-12 md:col-span-4 space-y-1.5">
                            <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-destructive">Debit Note</span>
                            <h1 className="text-2xl sm:text-3xl font-extrabold text-foreground tracking-tight">Purchase Return</h1>
                            <p className="text-xs sm:text-sm text-muted-foreground">Issue a Debit Note to supplier</p>
                        </div>
                        
                        <div className="col-span-12 md:col-span-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
                            <div className="lg:col-span-2 space-y-2">
                                <label className="flex items-center gap-2 text-xs font-semibold text-foreground uppercase tracking-wider">
                                    <Building2 size={14} className="text-primary" /> Supplier Account
                                </label>
                                <Combobox
                                    options={supplierOptions}
                                    value={formData.supplierId}
                                    onChange={(val) => setFormData({ ...formData, supplierId: val })}
                                    placeholder="Select supplier..."
                                    className="w-full"
                                />
                            </div>

                            <div className="lg:col-span-2 space-y-2">
                                <label className="flex items-center gap-2 text-xs font-semibold text-foreground uppercase tracking-wider">
                                    <Warehouse size={14} className="text-primary" /> From Warehouse
                                </label>
                                <Combobox
                                    options={warehouseOptions}
                                    value={formData.warehouseId}
                                    onChange={(val) => setFormData({ ...formData, warehouseId: val })}
                                    placeholder="Choose Warehouse..."
                                    className="w-full"
                                />
                            </div>

                            <div className="lg:col-span-2 space-y-2">
                                <label className="flex items-center gap-2 text-xs font-semibold text-foreground uppercase tracking-wider">
                                    <Calendar size={14} className="text-primary" /> Return Date
                                </label>
                                <input
                                    type="date"
                                    value={formData.date}
                                    onChange={e => setFormData({ ...formData, date: e.target.value })}
                                    className="w-full h-10 px-3 rounded-xl bg-background border border-border text-foreground font-mono text-sm outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary"
                                />
                            </div>

                            <div className="lg:col-span-4 space-y-2">
                                <label className="flex items-center gap-2 text-xs font-semibold text-foreground uppercase tracking-wider">
                                    <FileText size={14} className="text-primary" /> Reason / Remarks
                                </label>
                                <textarea
                                    value={formData.remarks}
                                    onChange={e => setFormData({ ...formData, remarks: e.target.value })}
                                    rows={1}
                                    className="w-full p-2.5 rounded-xl bg-background border border-border text-foreground text-sm outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary resize-none"
                                    placeholder="Enter reason for return..."
                                />
                            </div>
                        </div>
                    </div>
                </div>

                {/* Items Section */}
                <div className="bg-card rounded-2xl border border-border shadow-sm overflow-hidden">
                    <div className="p-4 sm:p-6 border-b border-border flex flex-col sm:flex-row justify-between sm:items-center gap-3 bg-muted/20">
                        <h2 className="text-base sm:text-lg font-bold text-foreground flex items-center gap-2">
                            <Settings2 size={20} className="text-destructive" /> Return Items
                        </h2>
                        <button 
                            onClick={addItem}
                            className="flex items-center justify-center gap-2 px-4 py-2 bg-primary/10 text-primary border border-primary/20 rounded-xl font-semibold text-sm hover:bg-primary/15 transition-colors cursor-pointer"
                        >
                            <Plus size={16} /> Add Product
                        </button>
                    </div>

                    <div className="p-4 sm:p-6 overflow-x-auto">
                        <div className="min-w-[800px]">
                            <div className="grid grid-cols-12 gap-4 mb-3 px-4 py-2.5 rounded-xl bg-primary/12 border border-primary/20 text-[11px] font-bold uppercase tracking-wider text-foreground">
                                <div className="col-span-4">Product</div>
                                <div className="col-span-2">Unit</div>
                                <div className="col-span-2">Return Qty</div>
                                <div className="col-span-2">Rate</div>
                                <div className="col-span-1 text-right">Total</div>
                                <div className="col-span-1 text-center">Act</div>
                            </div>

                            <div className="space-y-3">
                                {formData.items.map((item: any) => (
                                    <div key={item.id} className="grid grid-cols-12 gap-4 items-center bg-muted/25 p-3 rounded-xl border border-border/70 transition-all hover:border-primary/30 hover:bg-primary/[0.03]">
                                        <div className="col-span-4">
                                            <Combobox
                                                options={productOptions}
                                                value={item.productId}
                                                onChange={val => handleItemChange(item.id, 'productId', val)}
                                                placeholder="Select product..."
                                                size="sm"
                                            />
                                        </div>
                                        <div className="col-span-2">
                                            <Combobox
                                                options={unitOptions}
                                                value={item.unitId}
                                                onChange={val => handleItemChange(item.id, 'unitId', val)}
                                                placeholder="Unit"
                                                size="sm"
                                            />
                                        </div>
                                        
                                        <div className="col-span-2">
                                            <input
                                                type="number"
                                                value={item.qty || ''}
                                                onChange={e => handleItemChange(item.id, 'qty', parseFloat(e.target.value))}
                                                placeholder="0"
                                                min="0"
                                                className="w-full p-2.5 rounded-xl bg-background border border-destructive/30 text-destructive outline-none focus:ring-2 focus:ring-destructive/25 font-bold font-mono tabular-nums text-sm text-right"
                                            />
                                        </div>
                                        
                                        <div className="col-span-2">
                                            <input
                                                type="number"
                                                value={item.rate || ''}
                                                onChange={e => handleItemChange(item.id, 'rate', parseFloat(e.target.value))}
                                                placeholder="0.00"
                                                min="0"
                                                className="w-full p-2.5 rounded-xl bg-background border border-border text-foreground outline-none focus:ring-2 focus:ring-primary/25 text-sm font-mono tabular-nums text-right"
                                            />
                                        </div>

                                        <div className="col-span-1 flex items-center justify-end px-2">
                                            <span className="font-bold font-mono tabular-nums text-foreground">
                                                {item.total.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                            </span>
                                        </div>

                                        <div className="col-span-1 flex justify-center">
                                            <button 
                                                onClick={() => removeItem(item.id)}
                                                className="p-2 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-xl transition-colors cursor-pointer"
                                            >
                                                <Trash2 size={18} />
                                            </button>
                                        </div>
                                    </div>
                                ))}
                                {formData.items.length === 0 && (
                                    <div className="text-center p-12 border-2 border-dashed border-border rounded-2xl text-muted-foreground font-semibold">
                                        No items. Please add items to return.
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Sticky Footer */}
            <div className="fixed bottom-0 left-0 lg:left-64 right-0 p-4 z-40 bg-card/95 backdrop-blur-xl border-t border-border shadow-lg">
                <div className="max-w-[1600px] mx-auto px-2 sm:px-4 flex flex-col md:flex-row items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                        <div className="w-11 h-11 rounded-xl bg-destructive/10 border border-destructive/20 flex items-center justify-center text-destructive">
                            <ArrowUpRight size={22} />
                        </div>
                        <div>
                            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Total Return Value</p>
                            <p className="text-2xl sm:text-3xl font-extrabold font-mono tabular-nums text-foreground tracking-tight">
                                $ {calculateTotal().toLocaleString(undefined, { minimumFractionDigits: 2 })}
                            </p>
                        </div>
                    </div>

                    <div className="flex gap-3 w-full md:w-auto">
                        <button 
                            onClick={() => router.back()}
                            className="flex-1 md:flex-none px-6 py-3 rounded-xl font-semibold text-muted-foreground hover:text-foreground hover:bg-muted transition-colors text-sm cursor-pointer"
                        >
                            Cancel
                        </button>
                        <button 
                            onClick={handleSubmit}
                            disabled={isSubmitting || formData.items.length === 0}
                            className={cn(
                                "flex-1 md:flex-none px-7 py-3 rounded-xl font-semibold text-destructive-foreground bg-destructive hover:bg-destructive/90 shadow-sm transition-all text-sm flex items-center justify-center gap-2 cursor-pointer",
                                (isSubmitting || formData.items.length === 0) && "opacity-70 cursor-not-allowed"
                            )}
                        >
                            <Save size={18} />
                            {isSubmitting ? 'Processing...' : 'Confirm Return'}
                        </button>
                    </div>
                </div>
            </div>
        </MainLayout>
    );
}
