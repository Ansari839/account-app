"use client";

import React, { useState, useEffect } from "react";
import MainLayout from "@/components/MainLayout";
import { authenticatedFetch } from "@/lib/api-client";
import Combobox from "@/components/Combobox";
import { useRouter } from "next/navigation";
import { 
    Save, 
    ArrowLeft, 
    Truck,
    Users,
    Calendar,
    Warehouse,
    ClipboardList,
    AlertCircle
} from 'lucide-react';
import { useNotifications } from '@/context/NotificationContext';
import { cn } from '@/lib/utils';

export default function NewDeliveryNotePage() {
    const router = useRouter();
    const { showNotification } = useNotifications();

    const [isSubmitting, setIsSubmitting] = useState(false);

    // Master Data
    const [orders, setOrders] = useState<any[]>([]);
    const [customers, setCustomers] = useState<any[]>([]);
    const [warehouses, setWarehouses] = useState<any[]>([]);
    const [units, setUnits] = useState<any[]>([]);

    // Form State
    const [formData, setFormData] = useState<any>({
        orderId: "",
        customerId: "",
        warehouseId: "",
        date: new Date().toISOString().split("T")[0],
        remarks: "",
        items: [],
    });

    useEffect(() => {
        fetchDropdowns();
    }, []);

    const fetchDropdowns = async () => {
        try {
            const [soRes, custRes, accRes, whRes, unitRes] = await Promise.all([
                authenticatedFetch("/api/finance/sales/orders?status=OPEN"),
                authenticatedFetch("/api/finance/parties/customers"),
                authenticatedFetch('/api/accounts?type=ASSET&isPosting=true'),
                authenticatedFetch("/api/inventory/warehouses"),
                authenticatedFetch("/api/inventory/units"),
            ]);

            if (soRes.ok) {
                const soData = await soRes.json();
                setOrders(soData.data || []);
            }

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

            if (whRes.ok) setWarehouses((await whRes.json()).data || []);
            if (unitRes.ok) setUnits((await unitRes.json()).data || []);
        } catch (e) {
            console.error("Failed to fetch dropdowns", e);
        }
    };

    const handleSelectOrder = (id: string) => {
        const order = orders.find(o => o.id === id);
        if (!order) {
            setFormData({ ...formData, orderId: id, items: [] });
            return;
        }

        const items = order.items.map((it: any) => ({
            id: it.id,
            productId: it.productId,
            productName: it.product?.name,
            productCode: it.product?.code,
            unitId: it.unitId,
            orderItemId: it.id,
            qtyOrdered: Number(it.qty),
            qtyFulfilled: Number(it.fulfilledQty || 0),
            qtyShipped: Math.max(0, Number(it.qty) - Number(it.fulfilledQty || 0)),
        }));

        setFormData({
            ...formData,
            orderId: id,
            customerId: order.customerId,
            warehouseId: order.warehouseId || "",
            items,
        });
    };

    const handleSubmit = async () => {
        if (!formData.orderId || !formData.warehouseId) {
            showNotification('error', 'Please select Sales Order and Warehouse.');
            return;
        }

        const validItems = formData.items.filter((i: any) => i.qtyShipped > 0);
        if (validItems.length === 0) {
            showNotification('error', 'Please ship at least one item.');
            return;
        }

        setIsSubmitting(true);
        try {
            const res = await authenticatedFetch("/api/finance/sales/delivery-notes", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ ...formData, items: validItems, isExport: false }),
            });

            const json = await res.json();
            if (res.ok && json.success) {
                showNotification('success', 'Delivery Note created successfully!');
                router.push('/finance/sales/delivery-notes');
            } else {
                showNotification('error', json.error || "Failed to create delivery note");
            }
        } catch (error) {
            showNotification('error', 'Network error while saving Delivery Note.');
        } finally {
            setIsSubmitting(false);
        }
    };

    const orderOptions = orders.map(o => ({
        value: o.id,
        label: `${o.orderNo} - ${o.customer?.name}`
    }));

    const customerOptions = customers.map(c => ({
        value: c.id,
        label: c.code ? `(${c.code}) ${c.name}` : c.name
    }));

    const warehouseOptions = warehouses.map(w => ({
        value: w.id,
        label: w.name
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
                        <ArrowLeft size={16} /> Back to Delivery Notes
                    </button>
                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-status-posted/10 border border-status-posted/25 text-xs font-semibold text-status-posted">
                        <Truck size={14} /> New DN
                    </div>
                </div>

                {/* Header Card */}
                <div className="bg-gradient-to-br from-card via-primary/[0.03] to-primary/[0.10] rounded-2xl p-5 sm:p-8 shadow-sm relative border border-primary/20 z-20">
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-6 sm:gap-8">
                        <div className="col-span-12 md:col-span-4 space-y-1.5">
                            <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-status-posted">Warehouse Dispatch</span>
                            <h1 className="text-2xl sm:text-3xl font-extrabold text-foreground tracking-tight">Delivery Note</h1>
                            <p className="text-xs sm:text-sm text-muted-foreground">Dispatch stock for Sales Order</p>
                        </div>
                        
                        <div className="col-span-12 md:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
                            <div className="col-span-1 sm:col-span-2 space-y-2">
                                <label className="flex items-center gap-2 text-xs font-semibold text-foreground uppercase tracking-wider">
                                    <ClipboardList size={14} className="text-primary" /> Sales Order Reference
                                </label>
                                <Combobox
                                    options={orderOptions}
                                    value={formData.orderId}
                                    onChange={handleSelectOrder}
                                    placeholder="Search Sales Order..."
                                    className="w-full"
                                />
                            </div>

                            <div className="space-y-2">
                                <label className="flex items-center gap-2 text-xs font-semibold text-foreground uppercase tracking-wider">
                                    <Users size={14} className="text-primary" /> Customer Account
                                </label>
                                <Combobox
                                    options={customerOptions}
                                    value={formData.customerId}
                                    onChange={(val) => setFormData({ ...formData, customerId: val })}
                                    placeholder="Auto-filled from SO..."
                                    disabled={true}
                                    className="w-full opacity-80"
                                />
                            </div>

                            <div className="space-y-2">
                                <label className="flex items-center gap-2 text-xs font-semibold text-foreground uppercase tracking-wider">
                                    <Warehouse size={14} className="text-primary" /> Dispatch Warehouse
                                </label>
                                <Combobox
                                    options={warehouseOptions}
                                    value={formData.warehouseId}
                                    onChange={(val) => setFormData({ ...formData, warehouseId: val })}
                                    placeholder="Select Warehouse..."
                                    className="w-full"
                                />
                            </div>
                        </div>
                    </div>
                </div>

                {/* Items Section */}
                {formData.orderId ? (
                    <div className="bg-card rounded-2xl border border-border shadow-sm overflow-hidden animate-in slide-in-from-bottom-4 duration-500">
                        <div className="p-4 sm:p-6 border-b border-border bg-muted/20">
                            <h2 className="text-base sm:text-lg font-bold text-foreground flex items-center gap-2">
                                <Truck size={20} className="text-status-posted" /> Items to Dispatch
                            </h2>
                        </div>

                        <div className="p-4 sm:p-6 overflow-x-auto">
                            <div className="min-w-[800px]">
                                <div className="grid grid-cols-12 gap-4 mb-3 px-4 py-2.5 rounded-xl bg-primary/12 border border-primary/20 text-[11px] font-bold uppercase tracking-wider text-foreground">
                                    <div className="col-span-5">Product</div>
                                    <div className="col-span-2">Unit</div>
                                    <div className="col-span-1 text-right">Ordered</div>
                                    <div className="col-span-1 text-right">Prev. Del</div>
                                    <div className="col-span-3">To Ship Now</div>
                                </div>

                                <div className="space-y-3">
                                    {formData.items.map((item: any, i: number) => {
                                        const remaining = item.qtyOrdered - item.qtyFulfilled;
                                        const isOver = item.qtyShipped > remaining;

                                        return (
                                            <div key={item.id} className="grid grid-cols-12 gap-4 items-center bg-muted/25 p-3 rounded-xl border border-border/70 transition-all hover:border-primary/30">
                                                <div className="col-span-5">
                                                    <div className="font-semibold text-sm text-foreground">{item.productName}</div>
                                                    <div className="text-xs font-mono text-muted-foreground">{item.productCode}</div>
                                                </div>
                                                <div className="col-span-2">
                                                    <Combobox
                                                        options={unitOptions}
                                                        value={item.unitId}
                                                        onChange={(val) => {
                                                            const n = [...formData.items];
                                                            n[i].unitId = val;
                                                            setFormData({ ...formData, items: n });
                                                        }}
                                                        placeholder="Unit"
                                                        size="sm"
                                                    />
                                                </div>
                                                
                                                <div className="col-span-1 text-right font-mono tabular-nums font-medium text-muted-foreground">
                                                    {item.qtyOrdered}
                                                </div>
                                                
                                                <div className="col-span-1 text-right font-mono tabular-nums font-medium text-muted-foreground">
                                                    {item.qtyFulfilled}
                                                </div>
                                                
                                                <div className="col-span-3 pl-4">
                                                    <div className="relative">
                                                        <input
                                                            type="number"
                                                            value={item.qtyShipped === '' ? '' : item.qtyShipped}
                                                            onChange={(e) => {
                                                                const val = e.target.value;
                                                                const n = [...formData.items];
                                                                n[i].qtyShipped = val === '' ? '' : parseFloat(val);
                                                                setFormData({ ...formData, items: n });
                                                            }}
                                                            className={cn(
                                                                "w-full p-2.5 rounded-xl bg-background border outline-none focus:ring-2 font-bold font-mono tabular-nums text-sm text-right transition-colors pr-12",
                                                                isOver 
                                                                    ? "border-destructive/50 focus:ring-destructive/25 text-destructive"
                                                                    : "border-status-posted/40 focus:ring-status-posted/25 text-status-posted"
                                                            )}
                                                        />
                                                        {isOver && (
                                                            <div className="absolute right-3 top-1/2 -translate-y-1/2 text-destructive" title="Exceeds ordered quantity">
                                                                <AlertCircle size={16} />
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    })}
                                    {formData.items.length === 0 && (
                                        <div className="text-center p-12 text-muted-foreground font-semibold">
                                            No items found in this Sales Order.
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                ) : (
                    <div className="bg-card/50 rounded-2xl border-2 border-dashed border-border p-12 sm:p-16 text-center">
                        <ClipboardList size={44} className="mx-auto text-muted-foreground/40 mb-4" />
                        <h3 className="text-lg sm:text-xl font-bold text-foreground mb-2">No Sales Order Selected</h3>
                        <p className="text-xs sm:text-sm text-muted-foreground max-w-sm mx-auto">
                            Please select a Sales Order from the header above to load the items for dispatch.
                        </p>
                    </div>
                )}
            </div>

            {/* Sticky Footer */}
            <div className="fixed bottom-0 left-0 lg:left-64 right-0 p-4 z-40 bg-card/95 backdrop-blur-xl border-t border-border shadow-lg">
                <div className="max-w-[1600px] mx-auto px-2 sm:px-4 flex flex-col md:flex-row items-center justify-end gap-4">
                    <div className="flex gap-3 w-full md:w-auto">
                        <button 
                            onClick={() => router.back()}
                            className="flex-1 md:flex-none px-6 py-3 rounded-xl font-semibold text-muted-foreground hover:text-foreground hover:bg-muted transition-colors text-sm cursor-pointer"
                        >
                            Cancel
                        </button>
                        <button 
                            onClick={handleSubmit}
                            disabled={isSubmitting || formData.items.length === 0 || !formData.orderId}
                            className={cn(
                                "flex-1 md:flex-none px-7 py-3 rounded-xl font-semibold text-primary-foreground bg-primary hover:bg-primary/90 shadow-sm transition-all text-sm flex items-center justify-center gap-2 cursor-pointer",
                                (isSubmitting || formData.items.length === 0 || !formData.orderId) && "opacity-70 cursor-not-allowed"
                            )}
                        >
                            <Save size={18} />
                            {isSubmitting ? 'Processing...' : 'Confirm Delivery'}
                        </button>
                    </div>
                </div>
            </div>
        </MainLayout>
    );
}
