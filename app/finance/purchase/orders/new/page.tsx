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
    PackageOpen,
    Calculator,
    Calendar,
    Building2,
    CheckCircle2
} from 'lucide-react';
import { useNotifications } from '@/context/NotificationContext';
import { cn } from '@/lib/utils';

export default function NewPurchaseOrderPage() {
    const router = useRouter();
    const { showNotification } = useNotifications();

    const [isSubmitting, setIsSubmitting] = useState(false);
    
    // Master Data
    const [suppliers, setSuppliers] = useState<any[]>([]);
    const [products, setProducts] = useState<any[]>([]);
    const [units, setUnits] = useState<any[]>([]);

    // Form Data
    const [formData, setFormData] = useState({
        supplierId: '',
        date: new Date().toISOString().split('T')[0],
        expectedDate: '',
        items: [
            { id: Date.now().toString(), productId: '', unitId: '', qty: 1, rate: 0, total: 0 }
        ]
    });

    useEffect(() => {
        fetchDropdowns();
    }, []);

    const fetchDropdowns = async () => {
        try {
            const [accRes, prodRes, unitRes] = await Promise.all([
                authenticatedFetch('/api/accounts?type=LIABILITY&isPosting=true'), 
                authenticatedFetch('/api/inventory/products'),
                authenticatedFetch('/api/inventory/units'),
            ]);

            if (accRes.ok) {
                const response = await accRes.json();
                setSuppliers(response.accounts || response.data || []);
            }
            if (prodRes.ok) setProducts((await prodRes.json()).data);
            if (unitRes.ok) setUnits((await unitRes.json()).data);
        } catch (e) {
            console.error("Failed to load dropdowns", e);
        }
    };

    const addItem = () => {
        setFormData(prev => ({
            ...prev,
            items: [...prev.items, { id: Date.now().toString(), productId: '', unitId: '', qty: 1, rate: 0, total: 0 }]
        }));
    };

    const updateItem = (id: string, field: string, value: any) => {
        setFormData(prev => {
            const newItems = prev.items.map(item => {
                if (item.id === id) {
                    const updatedItem = { ...item, [field]: value };
                    
                    // Auto-fill unit and rate if product changes
                    if (field === 'productId') {
                        const product = products.find(p => p.id === value);
                        if (product) {
                            updatedItem.unitId = product.baseUnitId || '';
                            updatedItem.rate = product.costPrice || 0;
                        }
                    }

                    // Auto-calc total
                    const q = Number(updatedItem.qty) || 0;
                    const r = Number(updatedItem.rate) || 0;
                    updatedItem.total = q * r;

                    return updatedItem;
                }
                return item;
            });
            return { ...prev, items: newItems };
        });
    };

    const removeItem = (id: string) => {
        setFormData(prev => ({
            ...prev,
            items: prev.items.filter(item => item.id !== id)
        }));
    };

    const calculateGrandTotal = () => {
        return formData.items.reduce((sum, item) => sum + (Number(item.total) || 0), 0);
    };

    const handleSubmit = async () => {
        if (!formData.supplierId) {
            showNotification('error', 'Please select a Supplier.');
            return;
        }
        
        const validItems = formData.items.filter(i => i.productId && Number(i.qty) > 0);
        if (validItems.length === 0) {
            showNotification('error', 'Please add at least one valid item.');
            return;
        }

        setIsSubmitting(true);
        try {
            const res = await authenticatedFetch('/api/finance/purchase/orders', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    ...formData,
                    items: validItems
                })
            });

            if (res.ok) {
                showNotification('success', 'Purchase Order created successfully!');
                router.push('/finance/purchase/orders');
            } else {
                const json = await res.json();
                showNotification('error', json.error || 'Failed to create PO.');
            }
        } catch (error) {
            showNotification('error', 'Network error while saving PO.');
        } finally {
            setIsSubmitting(false);
        }
    };

    const supplierOptions = suppliers.map(s => ({
        value: s.id,
        label: `${s.code} - ${s.name}`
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
                        <CheckCircle2 size={14} /> Draft Mode
                    </div>
                </div>

                {/* Header Card */}
                <div className="bg-gradient-to-br from-card via-primary/[0.03] to-primary/[0.10] rounded-2xl p-5 sm:p-8 shadow-sm relative border border-primary/20 z-20">
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-6 sm:gap-8">
                        <div className="col-span-12 md:col-span-4 space-y-1.5">
                            <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-primary">Purchase Order</span>
                            <h1 className="text-2xl sm:text-3xl font-extrabold text-foreground tracking-tight">New PO</h1>
                            <p className="text-xs sm:text-sm text-muted-foreground">Create a new purchase order</p>
                        </div>
                        
                        <div className="col-span-12 md:col-span-8 grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6">
                            <div className="sm:col-span-2 space-y-2">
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
                        </div>
                    </div>
                </div>

                {/* Items Section */}
                <div className="bg-card rounded-2xl border border-border shadow-sm">
                    <div className="p-4 sm:p-6 border-b border-border flex flex-col sm:flex-row justify-between sm:items-center gap-3 bg-muted/20 rounded-t-2xl">
                        <h2 className="text-base sm:text-lg font-bold text-foreground flex items-center gap-2">
                            <PackageOpen size={20} className="text-primary" /> Line Items
                        </h2>
                        <button 
                            onClick={addItem}
                            className="flex items-center justify-center gap-2 px-4 py-2 bg-primary/10 text-primary border border-primary/20 rounded-xl font-semibold text-sm hover:bg-primary/15 transition-colors cursor-pointer"
                        >
                            <Plus size={16} /> Add Product
                        </button>
                    </div>

                    <div className="p-4 sm:p-6 min-h-[250px] overflow-x-auto">
                        <div className="min-w-[720px]">
                            <div className="grid grid-cols-12 gap-4 mb-3 px-4 py-2.5 rounded-xl bg-primary/12 border border-primary/20 text-[11px] font-bold uppercase tracking-wider text-foreground">
                                <div className="col-span-5">Product</div>
                                <div className="col-span-2">Unit</div>
                                <div className="col-span-2">Quantity</div>
                                <div className="col-span-2 text-right">Rate / Total</div>
                                <div className="col-span-1 text-center">Act</div>
                            </div>

                            <div className="space-y-3">
                                {formData.items.map((item) => (
                                    <div key={item.id} className="grid grid-cols-12 gap-4 items-center bg-muted/25 p-3 rounded-xl border border-border/70 transition-all hover:border-primary/30 hover:bg-primary/[0.03]">
                                        <div className="col-span-5">
                                            <Combobox
                                                options={productOptions}
                                                value={item.productId}
                                                onChange={val => updateItem(item.id, 'productId', val)}
                                                placeholder="Select a product..."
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
                                                onChange={e => updateItem(item.id, 'qty', e.target.value)}
                                                placeholder="0"
                                                min="1"
                                                className="w-full p-2.5 rounded-xl bg-background border border-border text-foreground outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary text-sm font-mono tabular-nums"
                                            />
                                        </div>
                                        <div className="col-span-2 flex flex-col items-end">
                                            <input
                                                type="number"
                                                value={item.rate || ''}
                                                onChange={e => updateItem(item.id, 'rate', e.target.value)}
                                                placeholder="0.00"
                                                min="0"
                                                className="w-full p-2.5 rounded-xl bg-background border border-border text-foreground outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary text-sm font-mono tabular-nums text-right mb-1"
                                            />
                                            <span className="text-xs font-bold font-mono tabular-nums text-primary tracking-tight">
                                                $ {item.total.toLocaleString(undefined, { minimumFractionDigits: 2 })}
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
                            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Grand Total</p>
                            <p className="text-2xl sm:text-3xl font-extrabold font-mono tabular-nums text-foreground tracking-tight">
                                $ {calculateGrandTotal().toLocaleString(undefined, { minimumFractionDigits: 2 })}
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
                            disabled={isSubmitting}
                            className={cn(
                                "flex-1 md:flex-none px-7 py-3 rounded-xl font-semibold text-primary-foreground bg-primary hover:bg-primary/90 shadow-sm transition-all text-sm flex items-center justify-center gap-2 cursor-pointer",
                                isSubmitting && "opacity-70 cursor-not-allowed"
                            )}
                        >
                            <Save size={18} />
                            {isSubmitting ? 'Saving...' : 'Save Order'}
                        </button>
                    </div>
                </div>
            </div>
        </MainLayout>
    );
}
