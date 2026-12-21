"use client";

import React, { useState, useEffect } from 'react';
import MainLayout from '@/components/MainLayout';
import { authenticatedFetch } from '@/lib/api-client';
import Combobox from '@/components/Combobox';
import { useRouter } from 'next/navigation';
import { 
    Save, 
    ArrowLeft, 
    Plus, 
    Trash2, 
    ShoppingCart,
    Users,
    Calendar,
    Warehouse,
    Calculator,
    CheckCircle2
} from 'lucide-react';
import { useNotifications } from '@/context/NotificationContext';
import { cn } from '@/lib/utils';

export default function NewSalesOrderPage() {
    const router = useRouter();
    const { showNotification } = useNotifications();

    const [isSubmitting, setIsSubmitting] = useState(false);
    
    // Master Data
    const [customers, setCustomers] = useState<any[]>([]);
    const [warehouses, setWarehouses] = useState<any[]>([]);
    const [products, setProducts] = useState<any[]>([]);
    const [units, setUnits] = useState<any[]>([]);

    // Form Data
    const [formData, setFormData] = useState<any>({
        customerId: '',
        warehouseId: '',
        date: new Date().toISOString().split('T')[0],
        expectedDate: '',
        items: []
    });

    useEffect(() => {
        fetchDropdowns();
    }, []);

    const fetchDropdowns = async () => {
        try {
            const [custRes, accRes, whRes, prodRes, unitRes] = await Promise.all([
                authenticatedFetch('/api/finance/parties/customers'),
                authenticatedFetch('/api/accounts?type=ASSET&isPosting=true'),
                authenticatedFetch('/api/inventory/warehouses'),
                authenticatedFetch('/api/inventory/products'),
                authenticatedFetch('/api/inventory/units'),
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

            if (custRes.ok) setCustomers(combined);
            if (whRes.ok) setWarehouses((await whRes.json()).data || []);
            if (prodRes.ok) {
                const pJson = await prodRes.json();
                setProducts(pJson.data || (pJson.products ? pJson.products : []));
            }
            if (unitRes.ok) setUnits((await unitRes.json()).data || []);
        } catch (e) {
            console.error("Failed to load dropdowns", e);
        }
    };

    const addItem = () => {
        setFormData((prev: any) => ({
            ...prev,
            items: [...prev.items, { id: Date.now().toString(), productId: '', unitId: '', qty: 1, rate: 0, total: 0 }]
        }));
    };

    const updateItem = (id: string, field: string, value: any) => {
        setFormData((prev: any) => {
            const newItems = prev.items.map((item: any) => {
                if (item.id === id) {
                    let refinedValue = value;
                    if (field === "qty" || field === "rate") {
                        refinedValue = isNaN(value) ? 0 : value;
                    }
                    
                    const updatedItem = { ...item, [field]: refinedValue };

                    if (field === 'productId') {
                        const prod = products.find(p => p.id === value);
                        if (prod) {
                            updatedItem.rate = Number(prod.sellingPrice || 0);
                            if (prod.baseUnitId) {
                                updatedItem.unitId = prod.baseUnitId;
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

    const removeItem = (id: string) => {
        setFormData((prev: any) => ({
            ...prev,
            items: prev.items.filter((item: any) => item.id !== id)
        }));
    };

    const calculateTotal = () => {
        return formData.items.reduce((sum: number, item: any) => sum + (Number(item.total) || 0), 0);
    };

    const handleSubmit = async () => {
        if (!formData.customerId) {
            showNotification('error', 'Please select a Customer.');
            return;
        }

        const validItems = formData.items.filter((i: any) => i.productId && Number(i.qty) > 0);
        if (validItems.length === 0) {
            showNotification('error', 'Please add at least one valid item with quantity.');
            return;
        }

        setIsSubmitting(true);
        try {
            const res = await authenticatedFetch('/api/finance/sales/orders', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ ...formData, items: validItems })
            });

            if (res.ok) {
                showNotification('success', 'Sales Order created successfully!');
                router.push('/finance/sales/orders');
            } else {
                const json = await res.json();
                showNotification('error', json.error || 'Failed to create Sales Order.');
            }
        } catch (error) {
            showNotification('error', 'Network error while saving order.');
        } finally {
            setIsSubmitting(false);
        }
    };

    const customerOptions = customers.map(c => ({
        value: c.id,
        label: c.code ? `(${c.code}) ${c.name}` : c.name
    }));

    const warehouseOptions = [
        { value: '', label: 'Default Warehouse (Optional)' },
        ...warehouses.map(w => ({ value: w.id, label: w.name }))
    ];

    const productOptions = products.map(p => ({
        value: p.id,
        label: `${p.name} ${p.category?.name ? `[${p.category.name}]` : ''}${p.hsCode ? ` [HS: ${p.hsCode}]` : ''} - ${p.code}`,
        sublabel: p.hsCode ? `HS: ${p.hsCode}` : undefined
    }));

    const unitOptions = units.map(u => ({
        value: u.id,
        label: u.name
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
                        <ArrowLeft size={16} /> Back to Orders
                    </button>
                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-status-posted/10 border border-status-posted/25 text-xs font-semibold text-status-posted">
                        <CheckCircle2 size={14} /> New SO
                    </div>
                </div>

                {/* Header Card */}
                <div className="bg-gradient-to-br from-card via-primary/[0.03] to-primary/[0.10] rounded-2xl p-5 sm:p-8 shadow-sm relative border border-primary/20 z-20">
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-6 sm:gap-8">
                        <div className="col-span-12 md:col-span-4 space-y-1.5">
                            <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-primary">Sales Order</span>
                            <h1 className="text-2xl sm:text-3xl font-extrabold text-foreground tracking-tight">New Order</h1>
                            <p className="text-xs sm:text-sm text-muted-foreground">Create a Sales Order for customer</p>
                        </div>
                        
                        <div className="col-span-12 md:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
                            <div className="space-y-2">
                                <label className="flex items-center gap-2 text-xs font-semibold text-foreground uppercase tracking-wider">
                                    <Users size={14} className="text-primary" /> Customer
                                </label>
                                <Combobox
                                    options={customerOptions}
                                    value={formData.customerId}
                                    onChange={(val) => setFormData({ ...formData, customerId: val })}
                                    placeholder="Select customer..."
                                    className="w-full"
                                />
                            </div>

                            <div className="space-y-2">
                                <label className="flex items-center gap-2 text-xs font-semibold text-foreground uppercase tracking-wider">
                                    <Warehouse size={14} className="text-primary" /> Fulfill From Warehouse
                                </label>
                                <Combobox
                                    options={warehouseOptions}
                                    value={formData.warehouseId}
                                    onChange={(val) => setFormData({ ...formData, warehouseId: val })}
                                    placeholder="Default Warehouse (Optional)"
                                    className="w-full"
                                />
                            </div>

                            <div className="space-y-2">
                                <label className="flex items-center gap-2 text-xs font-semibold text-foreground uppercase tracking-wider">
                                    <Calendar size={14} className="text-primary" /> Order Date
                                </label>
                                <input
                                    type="date"
                                    value={formData.date}
                                    onChange={e => setFormData({ ...formData, date: e.target.value })}
                                    className="w-full h-10 px-3 rounded-xl bg-background border border-border text-foreground font-mono text-sm outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary"
                                />
                            </div>

                            <div className="space-y-2">
                                <label className="flex items-center gap-2 text-xs font-semibold text-foreground uppercase tracking-wider">
                                    <Calendar size={14} className="text-primary" /> Expected Delivery Date
                                </label>
                                <input
                                    type="date"
                                    value={formData.expectedDate}
                                    onChange={e => setFormData({ ...formData, expectedDate: e.target.value })}
                                    className="w-full h-10 px-3 rounded-xl bg-background border border-border text-foreground font-mono text-sm outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary"
                                />
                            </div>
                        </div>
                    </div>
                </div>

                {/* Items Section */}
                <div className="bg-card rounded-2xl border border-border shadow-sm overflow-hidden">
                    <div className="p-4 sm:p-6 border-b border-border flex flex-col sm:flex-row justify-between sm:items-center gap-3 bg-muted/20">
                        <h2 className="text-base sm:text-lg font-bold text-foreground flex items-center gap-2">
                            <ShoppingCart size={20} className="text-primary" /> Order Items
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
                                <div className="col-span-2">Quantity</div>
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
                                                onChange={val => updateItem(item.id, 'productId', val)}
                                                placeholder="Select product..."
                                                size="sm"
                                            />
                                        </div>
                                        <div className="col-span-2">
                                            <Combobox
                                                options={unitOptions}
                                                value={item.unitId}
                                                onChange={val => updateItem(item.id, 'unitId', val)}
                                                placeholder="Unit"
                                                size="sm"
                                            />
                                        </div>
                                        <div className="col-span-2">
                                            <input
                                                type="number"
                                                value={item.qty || ''}
                                                onChange={e => updateItem(item.id, 'qty', parseFloat(e.target.value))}
                                                placeholder="1"
                                                min="0"
                                                className="w-full p-2.5 rounded-xl bg-background border border-primary/30 text-primary outline-none focus:ring-2 focus:ring-primary/25 font-bold font-mono tabular-nums text-sm text-right"
                                            />
                                        </div>
                                        <div className="col-span-2">
                                            <input
                                                type="number"
                                                value={item.rate || ''}
                                                onChange={e => updateItem(item.id, 'rate', parseFloat(e.target.value))}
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
                                        No items. Please add items to the order.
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
                        <div className="w-11 h-11 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
                            <Calculator size={22} />
                        </div>
                        <div>
                            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Order Total</p>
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
                                "flex-1 md:flex-none px-7 py-3 rounded-xl font-semibold text-primary-foreground bg-primary hover:bg-primary/90 shadow-sm transition-all text-sm flex items-center justify-center gap-2 cursor-pointer",
                                (isSubmitting || formData.items.length === 0) && "opacity-70 cursor-not-allowed"
                            )}
                        >
                            <Save size={18} />
                            {isSubmitting ? 'Saving...' : 'Create Order'}
                        </button>
                    </div>
                </div>
            </div>
        </MainLayout>
    );
}
