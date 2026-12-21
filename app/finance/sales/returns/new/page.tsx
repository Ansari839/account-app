"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { authenticatedFetch } from "@/lib/api-client";
import MainLayout from "@/components/MainLayout";
import Combobox from "@/components/Combobox";
import { 
    Save, 
    ArrowLeft, 
    Undo2,
    Users,
    Calendar,
    Warehouse,
    Plus,
    Trash2,
    Calculator,
    AlertCircle
} from 'lucide-react';
import { useNotifications } from '@/context/NotificationContext';
import { cn } from '@/lib/utils';

export default function CreateSalesReturnPage() {
    const router = useRouter();
    const { showNotification } = useNotifications();
    const [loading, setLoading] = useState(false);

    // Master Data
    const [customers, setCustomers] = useState<any[]>([]);
    const [warehouses, setWarehouses] = useState<any[]>([]);
    const [products, setProducts] = useState<any[]>([]);

    // Form State
    const [formData, setFormData] = useState({
        customerId: "",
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
            const [custRes, accRes, whRes, prodRes] = await Promise.all([
                authenticatedFetch("/api/finance/parties/customers"),
                authenticatedFetch('/api/accounts?type=ASSET&isPosting=true'),
                authenticatedFetch("/api/inventory/warehouses"),
                authenticatedFetch("/api/inventory/products")
            ]);

            const custs = custRes.ok ? (await custRes.json()).data || [] : [];
            const accs = accRes.ok ? (await accRes.json()).accounts || [] : [];
            const combined = [...custs];
            const existingIds = new Set(custs.map((c: any) => c.id));
            accs.forEach((a: any) => {
                if (!existingIds.has(a.id)) {
                    combined.push(a);
                    existingIds.add(a.id);
                }
            });

            setCustomers(combined);

            if (whRes.ok) {
                const json = await whRes.json();
                setWarehouses(json.data || []);
            }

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
        } catch (error) {
            console.error("Failed to fetch master data", error);
        }
    };

    const handleItemChange = (index: number, field: string, value: any) => {
        const newItems = [...formData.items];
        const item = { ...newItems[index], [field]: value };

        if (field === 'productId') {
            const product = products.find(p => p.id === value);
            if (product) {
                item.rate = Number(product.sellingPrice || product.salePrice || 0);
            }
        }

        item.total = Number(item.qty || 0) * Number(item.rate || 0);
        newItems[index] = item;
        setFormData({ ...formData, items: newItems });
    };

    const addItem = () => {
        setFormData({
            ...formData,
            items: [...formData.items, { id: Date.now().toString(), productId: "", qty: 1, rate: 0, total: 0 }]
        });
    };

    const removeItem = (index: number) => {
        const newItems = formData.items.filter((_, i) => i !== index);
        setFormData({ ...formData, items: newItems });
    };

    const handleSubmit = async () => {
        if (!formData.customerId || !formData.warehouseId) {
            showNotification('error', "Please select Customer and Warehouse");
            return;
        }

        const validItems = formData.items.filter(i => i.productId && Number(i.qty) > 0);
        if (validItems.length === 0) {
            showNotification('error', "Please add at least one valid item.");
            return;
        }

        setLoading(true);
        try {
            const res = await authenticatedFetch("/api/finance/sales/returns", {
                method: "POST",
                body: JSON.stringify({
                    customerId: formData.customerId,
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
            if (json.success) {
                showNotification('success', 'Sales Return created successfully!');
                router.push(`/finance/sales/returns/${json.data.id}`);
            } else {
                showNotification('error', json.error || "Failed to create return");
            }
        } catch (error) {
            showNotification('error', "An network error occurred");
        } finally {
            setLoading(false);
        }
    };

    const totalReturnAmount = formData.items.reduce((acc, item) => acc + (Number(item.qty || 0) * Number(item.rate || 0)), 0);

    const customerOptions = customers.map(c => ({
        value: c.id,
        label: c.code ? `(${c.code}) ${c.name}` : c.name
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

    return (
        <MainLayout>
            <div className="w-full max-w-[1600px] mx-auto px-3 sm:px-5 lg:px-8 space-y-6 pb-32 animate-in fade-in duration-500">
                {/* Header Action Bar */}
                <div className="flex items-center justify-between">
                    <button 
                        onClick={() => router.back()}
                        className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors font-semibold text-sm cursor-pointer"
                    >
                        <ArrowLeft size={16} /> Back to Returns
                    </button>
                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-destructive/10 border border-destructive/25 text-xs font-semibold text-destructive">
                        <Undo2 size={14} /> New Return
                    </div>
                </div>

                {/* Header Card */}
                <div className="bg-gradient-to-br from-card via-primary/[0.03] to-primary/[0.10] rounded-2xl p-5 sm:p-8 shadow-sm relative border border-primary/20 z-20">
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-6 sm:gap-8">
                        <div className="col-span-12 md:col-span-4 space-y-2">
                            <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-destructive">Credit Note</span>
                            <h1 className="text-2xl sm:text-3xl font-extrabold text-foreground tracking-tight">Sales Return</h1>
                            <p className="text-xs sm:text-sm text-muted-foreground">Issue credit note &amp; return stock</p>
                            <div className="inline-flex items-center gap-2 bg-destructive/10 text-destructive border border-destructive/20 px-3 py-1.5 rounded-lg text-xs font-semibold mt-2">
                                <AlertCircle size={14} /> Reverts Revenue &amp; Increases Stock
                            </div>
                        </div>
                        
                        <div className="col-span-12 md:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
                            <div className="col-span-1 sm:col-span-2 space-y-2">
                                <label className="flex items-center gap-2 text-xs font-semibold text-foreground uppercase tracking-wider">
                                    <Users size={14} className="text-primary" /> Customer Account
                                </label>
                                <Combobox
                                    options={customerOptions}
                                    value={formData.customerId}
                                    onChange={(val) => setFormData({ ...formData, customerId: val })}
                                    placeholder="Select Customer..."
                                    className="w-full"
                                />
                            </div>

                            <div className="space-y-2">
                                <label className="flex items-center gap-2 text-xs font-semibold text-foreground uppercase tracking-wider">
                                    <Warehouse size={14} className="text-primary" /> Receiving Warehouse
                                </label>
                                <Combobox
                                    options={warehouseOptions}
                                    value={formData.warehouseId}
                                    onChange={(val) => setFormData({ ...formData, warehouseId: val })}
                                    placeholder="Select Warehouse..."
                                    className="w-full"
                                />
                            </div>

                            <div className="space-y-2">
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
                            
                            <div className="col-span-1 sm:col-span-2 space-y-2">
                                <label className="flex items-center gap-2 text-xs font-semibold text-foreground uppercase tracking-wider">
                                    Remarks / Reason
                                </label>
                                <input
                                    type="text"
                                    value={formData.remarks}
                                    onChange={e => setFormData({ ...formData, remarks: e.target.value })}
                                    placeholder="e.g. Defective items, wrong dispatch..."
                                    className="w-full h-10 px-3 rounded-xl bg-background border border-border text-foreground text-sm outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary"
                                />
                            </div>
                        </div>
                    </div>
                </div>

                {/* Items Section */}
                <div className="bg-card rounded-2xl border border-border shadow-sm overflow-hidden animate-in slide-in-from-bottom-4 duration-500">
                    <div className="p-4 sm:p-6 border-b border-border flex flex-col sm:flex-row justify-between sm:items-center gap-3 bg-muted/20">
                        <h2 className="text-base sm:text-lg font-bold text-foreground flex items-center gap-2">
                            <Undo2 size={20} className="text-destructive" /> Returned Items
                        </h2>
                        <button 
                            onClick={addItem}
                            className="flex items-center justify-center gap-2 px-4 py-2 bg-primary/10 text-primary border border-primary/20 rounded-xl font-semibold text-sm hover:bg-primary/15 transition-colors cursor-pointer"
                        >
                            <Plus size={16} /> Add Item
                        </button>
                    </div>

                    <div className="p-4 sm:p-6 overflow-x-auto">
                        <div className="min-w-[800px]">
                            <div className="grid grid-cols-12 gap-4 mb-3 px-4 py-2.5 rounded-xl bg-primary/12 border border-primary/20 text-[11px] font-bold uppercase tracking-wider text-foreground">
                                <div className="col-span-5">Product</div>
                                <div className="col-span-2 text-right">Qty Returned</div>
                                <div className="col-span-2 text-right">Return Rate</div>
                                <div className="col-span-2 text-right">Total</div>
                                <div className="col-span-1 text-center">Act</div>
                            </div>

                            <div className="space-y-3">
                                {formData.items.map((item: any, i: number) => (
                                    <div key={item.id || i} className="grid grid-cols-12 gap-4 items-center bg-muted/25 p-3 rounded-xl border border-border/70 transition-all hover:border-primary/30">
                                        <div className="col-span-5">
                                            <Combobox
                                                options={productOptions}
                                                value={item.productId}
                                                onChange={val => handleItemChange(i, 'productId', val)}
                                                placeholder="Select product..."
                                                size="sm"
                                            />
                                        </div>
                                        
                                        <div className="col-span-2">
                                            <input
                                                type="number"
                                                value={item.qty || ''}
                                                onChange={e => handleItemChange(i, 'qty', e.target.value)}
                                                placeholder="0"
                                                min="0"
                                                className="w-full p-2.5 rounded-xl bg-background border border-destructive/30 text-destructive outline-none focus:ring-2 focus:ring-destructive/25 font-bold font-mono tabular-nums text-sm text-right"
                                            />
                                        </div>
                                        
                                        <div className="col-span-2">
                                            <input
                                                type="number"
                                                value={item.rate || ''}
                                                onChange={e => handleItemChange(i, 'rate', e.target.value)}
                                                placeholder="0.00"
                                                min="0"
                                                className="w-full p-2.5 rounded-xl bg-background border border-border text-foreground outline-none focus:ring-2 focus:ring-primary/25 text-sm font-mono tabular-nums text-right"
                                            />
                                        </div>

                                        <div className="col-span-2 flex items-center justify-end px-2">
                                            <span className="font-bold font-mono tabular-nums text-foreground">
                                                {item.total.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                            </span>
                                        </div>

                                        <div className="col-span-1 flex justify-center">
                                            <button 
                                                onClick={() => removeItem(i)}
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
                <div className="w-full max-w-[1600px] mx-auto px-2 sm:px-4 flex flex-col md:flex-row items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                        <div className="w-11 h-11 rounded-xl bg-destructive/10 border border-destructive/20 flex items-center justify-center text-destructive">
                            <Calculator size={22} />
                        </div>
                        <div>
                            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Total Credit</p>
                            <p className="text-2xl sm:text-3xl font-extrabold font-mono tabular-nums text-destructive tracking-tight">
                                $ {totalReturnAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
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
                            disabled={loading || formData.items.length === 0 || totalReturnAmount <= 0}
                            className={cn(
                                "flex-1 md:flex-none px-7 py-3 rounded-xl font-semibold text-destructive-foreground bg-destructive hover:bg-destructive/90 shadow-sm transition-all text-sm flex items-center justify-center gap-2 cursor-pointer",
                                (loading || formData.items.length === 0 || totalReturnAmount <= 0) && "opacity-70 cursor-not-allowed"
                            )}
                        >
                            <Save size={18} />
                            {loading ? 'Processing...' : 'Confirm Return'}
                        </button>
                    </div>
                </div>
            </div>
        </MainLayout>
    );
}
