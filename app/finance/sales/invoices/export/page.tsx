"use client";

import React, { useState, useEffect } from "react";
import MainLayout from "@/components/MainLayout";
import { authenticatedFetch } from "@/lib/api-client";
import Combobox from "@/components/Combobox";
import { useRouter } from "next/navigation";
import { 
    Save, 
    ArrowLeft, 
    Plus, 
    Trash2, 
    Receipt,
    Building2,
    Calendar,
    Warehouse,
    Calculator,
    CheckCircle2,
    Settings2,
    FileText,
    Truck
} from "lucide-react";
import { useNotifications } from '@/context/NotificationContext';
import { cn } from '@/lib/utils';

export default function NewExportSalesInvoicePage() {
    const router = useRouter();
    const { showNotification } = useNotifications();

    const [isSubmitting, setIsSubmitting] = useState(false);
    
    // Master Data
    const [sources, setSources] = useState<any[]>([]);
    const [customers, setCustomers] = useState<any[]>([]);
    const [warehouses, setWarehouses] = useState<any[]>([]);
    const [products, setProducts] = useState<any[]>([]);
    const [units, setUnits] = useState<any[]>([]);
    const [taxCodes, setTaxCodes] = useState<any[]>([]);
    const [accounts, setAccounts] = useState<any[]>([]);
    const [isDoMandatory, setIsDoMandatory] = useState(false);
    const [currency, setCurrency] = useState<{ symbol: string }>({ symbol: '$' });

    // Form Data
    const [formData, setFormData] = useState<any>({
        sourceType: "SO", // SO | DO | DIRECT
        sourceId: "",
        customerId: "",
        warehouseId: "",
        date: new Date().toISOString().split("T")[0],
        dueDate: "",
        hasDiscount: false,
        discountAmount: 0,
        discountType: "FIXED",
        exchangeRate: 1.0,
        foreignTotal: 0,
        items: [],
        taxes: [],
    });

    useEffect(() => {
        fetchSettings();
        fetchDropdowns();
    }, []);

    const fetchSettings = async () => {
        try {
            const res = await authenticatedFetch("/api/settings/inventory");
            const json = await res.json();
            if (json.success) {
                const mandatory = json.data.DO_MANDATORY === "true";
                setIsDoMandatory(mandatory);
                if (mandatory) {
                    setFormData((p: any) => ({ ...p, sourceType: "DO" }));
                }
            }
        } catch (e) { console.error(e); }
    };

    const fetchDropdowns = async () => {
        try {
            const [supRes, accRes, whRes, prodRes, unitRes, taxRes, currRes] = await Promise.all([
                authenticatedFetch("/api/finance/parties/customers"),
                authenticatedFetch('/api/accounts?isPosting=true'),
                authenticatedFetch("/api/inventory/warehouses"),
                authenticatedFetch("/api/inventory/products"),
                authenticatedFetch("/api/inventory/units"),
                authenticatedFetch("/api/finance/tax"),
                authenticatedFetch("/api/finance/currency"),
            ]);

            const sups = supRes.ok ? (await supRes.json()).data || [] : [];
            const accs = accRes.ok ? (await accRes.json()).accounts || [] : [];
            setAccounts(accs);
            
            const combined = [...sups];
            const existingIds = new Set(sups.map((s: any) => s.id));
            accs.forEach((a: any) => {
                if (!existingIds.has(a.id)) {
                    combined.push(a);
                    existingIds.add(a.id);
                }
            });

            setCustomers(combined);
            if (whRes.ok) setWarehouses((await whRes.json()).data || []);
            if (prodRes.ok) setProducts((await prodRes.json()).data || []);
            if (unitRes.ok) setUnits((await unitRes.json()).data || []);
            if (taxRes.ok) {
                const tJson = await taxRes.json();
                setTaxCodes(tJson.data || []);
            }
            
            if (currRes.ok) {
                const currJson = await currRes.json();
                if (currJson.success) {
                    const base = currJson.data.find((c: any) => c.isBase);
                    if (base) setCurrency({ symbol: base.symbol });
                }
            }
        } catch (e) { console.error(e); }
    };

    const fetchSources = async (type: string) => {
        try {
            const endpoint =
                type === "SO"
                    ? "/api/finance/sales/orders"
                    : "/api/finance/sales/delivery-notes";

            const res = await authenticatedFetch(endpoint);
            const json = await res.json();
            if (json.success) {
                let data = json.data;
                if (type === "DO") {
                    data = data.filter((d: any) => !d.invoices || d.invoices.length === 0);
                }
                setSources(data);
            }
        } catch (e) {
            console.error("Failed to load sources", e);
        }
    };

    useEffect(() => {
        if (formData.sourceType !== "DIRECT") {
            fetchSources(formData.sourceType);
        } else {
            setSources([]);
            setFormData((prev: any) => ({ ...prev, sourceId: '', items: [] }));
        }
    }, [formData.sourceType]);

    const handleSelectSource = (id: string) => {
        const source = sources.find((s) => s.id === id);
        if (!source) {
            setFormData((prev: any) => ({ ...prev, sourceId: '', items: [] }));
            return;
        }

        let items: any[] = [];
        if (formData.sourceType === "SO") {
            items = source.items.map((item: any) => {
                const available = item.qty - (item.invoicedQty || 0);
                return {
                    id: Date.now().toString() + Math.random(),
                    productId: item.productId,
                    productName: item.product?.name,
                    unitId: item.unitId,
                    soItemId: item.id,
                    qtyAvailable: available,
                    qty: Math.max(0, available),
                    foreignRate: item.rate,
                    rate: item.rate * formData.exchangeRate,
                    total: available * item.rate * formData.exchangeRate,
                };
            });
        } else {
            items = source.items.map((item: any) => ({
                id: Date.now().toString() + Math.random(),
                productId: item.productId,
                productName: item.product?.name,
                unitId: item.unitId,
                doItemId: item.id,
                soItemId: item.soItemId,
                qtyAvailable: item.qtyShipped,
                qty: item.qtyShipped,
                foreignRate: item.soItem?.rate || 0,
                rate: (item.soItem?.rate || 0) * formData.exchangeRate,
                total: item.qtyShipped * (item.soItem?.rate || 0) * formData.exchangeRate,
            }));
        }

        setFormData({
            ...formData,
            sourceId: id,
            customerId: source.customerId,
            items,
        });
    };

    const handleAddItem = () => {
        setFormData((prev: any) => ({
            ...prev,
            items: [
                ...prev.items,
                { id: Date.now().toString(), productId: "", productName: "", unitId: "", qty: 1, foreignRate: 0, rate: 0, taxCodeId: "", taxRate: 0, taxAmount: 0, total: 0 }
            ]
        }));
    };

    const handleRemoveItem = (id: string) => {
        setFormData((prev: any) => ({
            ...prev,
            items: prev.items.filter((item: any) => item.id !== id)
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
                    
                    if (field === "productId") {
                        const prod = products.find(p => p.id === value);
                        updatedItem.productName = prod?.name || "";
                        updatedItem.foreignRate = Number(prod?.salesPrice || 0);
                        updatedItem.rate = updatedItem.foreignRate * Number(formData.exchangeRate || 1);
                        if (prod?.baseUnitId) {
                            updatedItem.unitId = prod.baseUnitId;
                        } else if (prod?.baseUnit?.id) {
                            updatedItem.unitId = prod.baseUnit.id;
                        }
                    }

                    if (field === "foreignRate") {
                        updatedItem.rate = Number(refinedValue || 0) * Number(formData.exchangeRate || 1);
                    }

                    const subtotal = Number(updatedItem.qty || 0) * Number(updatedItem.rate || 0);
                    updatedItem.total = subtotal; // No more tax in item total
                    
                    return updatedItem;
                }
                return item;
            });
            return { ...prev, items: newItems };
        });
    };

    const calculateSummary = () => {
        const foreignTotal = formData.items.reduce((sum: number, item: any) => sum + ((Number(item.qty) || 0) * (Number(item.foreignRate) || 0)), 0);
        const subtotal = foreignTotal * Number(formData.exchangeRate || 1);
        const discount = formData.hasDiscount ? Number(formData.discountAmount || 0) : 0;
        
        let currentTotal = subtotal - discount;
        let taxTotal = 0;
        
        // Calculate cascading taxes
        const calculatedTaxes = (formData.taxes || []).map((tax: any) => {
            const baseAmount = tax.calculation === 'PREVIOUS_TOTAL' ? currentTotal : (subtotal - discount);
            // If they typed a rate, calculate it. Otherwise, use the manually entered taxAmount.
            const rate = Number(tax.rate) || 0;
            const taxAmount = rate > 0 ? (baseAmount * (rate / 100)) : (Number(tax.taxAmount) || 0);
            
            taxTotal += taxAmount;
            currentTotal += taxAmount;
            
            return { ...tax, baseAmount, taxAmount };
        });

        const grandTotal = subtotal - discount + taxTotal;
        
        return { foreignTotal, subtotal, discount, taxTotal, grandTotal, calculatedTaxes };
    };

    const handleAddTax = () => {
        setFormData((prev: any) => ({
            ...prev,
            taxes: [
                ...(prev.taxes || []),
                { id: Date.now().toString(), taxCodeId: "", taxName: "", calculation: "NET_TOTAL", rate: 0, taxAmount: 0 }
            ]
        }));
    };

    const handleRemoveTax = (id: string) => {
        setFormData((prev: any) => ({
            ...prev,
            taxes: (prev.taxes || []).filter((t: any) => t.id !== id)
        }));
    };

    const updateTax = (id: string, field: string, value: any) => {
        setFormData((prev: any) => ({
            ...prev,
            taxes: (prev.taxes || []).map((t: any) => {
                if (t.id === id) {
                    const updated = { ...t, [field]: value };
                    if (field === 'taxCodeId') {
                        if (value === 'MANUAL') {
                            updated.taxName = 'Manual Tax';
                        } else {
                            const tc = taxCodes.find(x => x.id === value);
                            if (tc) {
                                updated.taxName = tc.name;
                                updated.rate = Number(tc.rate);
                            }
                        }
                    }
                    // If they manually type tax amount, zero out the rate
                    if (field === 'taxAmount') {
                        updated.taxAmount = isNaN(value) ? 0 : value;
                        updated.rate = 0; // It becomes a fixed amount charge
                    }
                    return updated;
                }
                return t;
            })
        }));
    };

    const handleSubmit = async () => {
        if (!formData.customerId) {
            showNotification('error', 'Please select a Customer / Account.');
            return;
        }

        if (formData.sourceType === "DIRECT" && !formData.warehouseId) {
            showNotification('error', 'Please select a Warehouse for direct invoices.');
            return;
        }

        const validItems = formData.items.filter((i: any) => i.productId && Number(i.qty) > 0);
        if (validItems.length === 0) {
            showNotification('error', 'Please add at least one valid item.');
            return;
        }

        if (formData.sourceType !== "DIRECT") {
            const overFullfilled = formData.items.some((it: any) => it.qty > it.qtyAvailable);
            if (overFullfilled) {
                if (!confirm("One or more items exceed the remaining SO/DO quantity. An 'Addendum SO' will be automatically created for the excess. Proceed?")) {
                    return;
                }
            }
        }

        setIsSubmitting(true);
        try {
            const payload = {
                ...formData,
                items: validItems,
                orderId: formData.sourceType === "SO" ? formData.sourceId : undefined,
                doId: formData.sourceType === "DO" ? formData.sourceId : undefined,
                exchangeRate: formData.exchangeRate,
                foreignTotal: calculateSummary().foreignTotal,
                isExport: true
            };

            const res = await authenticatedFetch('/api/finance/sales/invoices', {
                method: 'POST',
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload),
            });

            if (res.ok) {
                showNotification('success', 'Sales Invoice created successfully!');
                router.push('/finance/sales/invoices');
            } else {
                const json = await res.json();
                showNotification('error', json.error || 'Failed to create invoice.');
            }
        } catch (error) {
            showNotification('error', 'Network error while saving invoice.');
        } finally {
            setIsSubmitting(false);
        }
    };

    const customerOptions = customers.map(s => ({
        value: s.id,
        label: `${s.code} - ${s.name}`
    }));

    const warehouseOptions = warehouses.map(w => ({
        value: w.id,
        label: w.name
    }));

    const productOptions = products.map(p => ({
        value: p.id,
        label: `${p.name} ${p.category?.name ? `[${p.category.name}]` : ''}${p.hsCode ? ` [HS: ${p.hsCode}]` : ''} - ${p.code}`,
        sublabel: p.hsCode ? `HS: ${p.hsCode}` : undefined
    }));

    const unitOptions = units.map(u => ({
        value: u.id,
        label: u.name
    }));

    const sourceOptions = sources.map(s => ({
        value: s.id,
        label: `${formData.sourceType === "SO" ? s.orderNo : s.doNo} - ${s.customer?.name || "Unknown"}`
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
                        <ArrowLeft size={16} /> Back to Invoices
                    </button>
                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 border border-primary/25 text-xs font-semibold text-primary">
                        <CheckCircle2 size={14} /> Export Invoice
                    </div>
                </div>

                {/* Header Card */}
                <div className="bg-gradient-to-br from-card via-primary/[0.03] to-primary/[0.10] rounded-2xl p-5 sm:p-8 shadow-sm relative border border-primary/20 z-20">
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8">
                        <div className="lg:col-span-4 space-y-4">
                            <div>
                                <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-primary">Foreign Currency Sales</span>
                                <h1 className="text-2xl sm:text-3xl font-extrabold text-foreground tracking-tight">Export Invoice</h1>
                                <p className="text-xs sm:text-sm text-muted-foreground">Create an Export Sales Invoice</p>
                            </div>
                            
                            <div className="bg-muted/40 rounded-xl p-1.5 flex gap-1 border border-border">
                                <button 
                                    onClick={() => setFormData({ ...formData, sourceType: "SO", sourceId: "", items: [] })}
                                    disabled={isDoMandatory}
                                    className={cn(
                                        "flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer",
                                        formData.sourceType === "SO" ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
                                        isDoMandatory && "opacity-50 cursor-not-allowed"
                                    )}
                                >
                                    <FileText size={14} /> SO
                                </button>
                                <button 
                                    onClick={() => setFormData({ ...formData, sourceType: "DO", sourceId: "", items: [] })}
                                    className={cn(
                                        "flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer",
                                        formData.sourceType === "DO" ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                                    )}
                                >
                                    <Truck size={14} /> DO
                                </button>
                                {!isDoMandatory && (
                                    <button 
                                        onClick={() => setFormData({ ...formData, sourceType: "DIRECT", sourceId: "", items: [] })}
                                        className={cn(
                                            "flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer",
                                            formData.sourceType === "DIRECT" ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                                        )}
                                    >
                                        <Settings2 size={14} /> Direct
                                    </button>
                                )}
                            </div>
                        </div>
                        
                        <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
                            {formData.sourceType !== "DIRECT" ? (
                                <div className="sm:col-span-2 space-y-2">
                                    <label className="flex items-center gap-2 text-xs font-semibold text-foreground uppercase tracking-wider">
                                        <FileText size={14} className="text-primary" /> Link {formData.sourceType}
                                    </label>
                                    <Combobox
                                        options={sourceOptions}
                                        value={formData.sourceId}
                                        onChange={(val) => handleSelectSource(val)}
                                        placeholder={`Select ${formData.sourceType}...`}
                                        className="w-full"
                                    />
                                </div>
                            ) : (
                                <>
                                    <div className="space-y-2">
                                        <label className="flex items-center gap-2 text-xs font-semibold text-foreground uppercase tracking-wider">
                                            <Building2 size={14} className="text-primary" /> Customer Account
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
                                            <Warehouse size={14} className="text-primary" /> Target Warehouse
                                        </label>
                                        <Combobox
                                            options={warehouseOptions}
                                            value={formData.warehouseId}
                                            onChange={(val) => setFormData({ ...formData, warehouseId: val })}
                                            placeholder="Choose Warehouse..."
                                            className="w-full"
                                        />
                                    </div>
                                </>
                            )}

                            <div className="space-y-2">
                                <label className="flex items-center gap-2 text-xs font-semibold text-foreground uppercase tracking-wider">
                                    <Calendar size={14} className="text-primary" /> Invoice Date
                                </label>
                                <input
                                    type="date"
                                    value={formData.date}
                                    onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                                    className="w-full h-10 px-3 rounded-xl bg-background border border-border text-foreground font-mono text-sm outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary"
                                />
                            </div>
                            <div className="space-y-2">
                                <label className="flex items-center gap-2 text-xs font-semibold text-foreground uppercase tracking-wider">
                                    <Calendar size={14} className="text-primary" /> Due Date
                                </label>
                                <input
                                    type="date"
                                    value={formData.dueDate}
                                    onChange={(e) => setFormData({ ...formData, dueDate: e.target.value })}
                                    className="w-full h-10 px-3 rounded-xl bg-background border border-border text-foreground font-mono text-sm outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary"
                                />
                            </div>
                            <div className="space-y-2">
                                <label className="flex items-center gap-2 text-xs font-semibold text-foreground uppercase tracking-wider">
                                    <Settings2 size={14} className="text-primary" /> Exchange Rate (PKR)
                                </label>
                                <input
                                    type="number"
                                    value={formData.exchangeRate}
                                    onChange={(e) => {
                                        const rate = parseFloat(e.target.value);
                                        setFormData((prev: any) => ({
                                            ...prev, 
                                            exchangeRate: rate,
                                            items: prev.items.map((item: any) => ({
                                                ...item,
                                                rate: Number(item.foreignRate || 0) * (isNaN(rate) ? 1 : rate),
                                                total: Number(item.qty || 0) * Number(item.foreignRate || 0) * (isNaN(rate) ? 1 : rate)
                                            }))
                                        }));
                                    }}
                                    className="w-full h-10 px-3 rounded-xl bg-background border border-border text-foreground font-mono tabular-nums font-bold text-sm outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary"
                                />
                            </div>
                        </div>
                    </div>
                </div>

                {/* Items Section */}
                <div className="bg-card rounded-2xl border border-border shadow-sm overflow-hidden">
                    <div className="p-4 sm:p-6 border-b border-border flex flex-col sm:flex-row justify-between sm:items-center gap-3 bg-muted/20">
                        <h2 className="text-base sm:text-lg font-bold text-foreground flex items-center gap-2">
                            <Receipt size={20} className="text-primary" /> Invoice Items
                        </h2>
                        {formData.sourceType === "DIRECT" && (
                            <button 
                                onClick={handleAddItem}
                                className="flex items-center justify-center gap-2 px-4 py-2 bg-primary/10 text-primary border border-primary/20 rounded-xl font-semibold text-sm hover:bg-primary/15 transition-colors cursor-pointer"
                            >
                                <Plus size={16} /> Add Product
                            </button>
                        )}
                    </div>

                    <div className="p-4 sm:p-6 overflow-x-auto">
                        <div className="min-w-[800px]">
                            <div className="grid grid-cols-12 gap-4 mb-3 px-4 py-2.5 rounded-xl bg-primary/12 border border-primary/20 text-[11px] font-bold uppercase tracking-wider text-foreground">
                                <div className="col-span-3">Product</div>
                                <div className="col-span-2">Unit</div>
                                {formData.sourceType !== "DIRECT" && <div className="col-span-1 text-center">Available</div>}
                                <div className={formData.sourceType !== "DIRECT" ? "col-span-1" : "col-span-2"}>Bill Qty</div>
                                <div className="col-span-1 text-right">Foreign Rate</div>
                                <div className="col-span-1 text-right">PKR Rate</div>
                                <div className="col-span-2 text-right">Total (PKR)</div>
                                {formData.sourceType === "DIRECT" && <div className="col-span-1 text-center">Act</div>}
                            </div>

                            <div className="space-y-3">
                                {formData.items.map((item: any) => (
                                    <div key={item.id} className="grid grid-cols-12 gap-4 items-center bg-muted/25 p-3 rounded-xl border border-border/70 transition-all hover:border-primary/30">
                                        <div className="col-span-4">
                                            {formData.sourceType !== "DIRECT" ? (
                                                <div className="px-2 font-semibold text-foreground">
                                                    {item.productName}
                                                </div>
                                            ) : (
                                                <Combobox
                                                    options={productOptions}
                                                    value={item.productId}
                                                    onChange={val => updateItem(item.id, 'productId', val)}
                                                    placeholder="Select product..."
                                                    size="sm"
                                                />
                                            )}
                                        </div>
                                        <div className="col-span-2">
                                            <Combobox
                                                options={unitOptions}
                                                value={item.unitId}
                                                onChange={val => updateItem(item.id, 'unitId', val)}
                                                placeholder="Select Unit"
                                                size="sm"
                                            />
                                        </div>
                                        
                                        {formData.sourceType !== "DIRECT" && (
                                            <div className="col-span-1 text-center text-sm">
                                                <span className="font-bold font-mono tabular-nums text-muted-foreground">{item.qtyAvailable}</span>
                                            </div>
                                        )}

                                        <div className="col-span-2">
                                            <input
                                                type="number"
                                                value={item.qty || ''}
                                                onChange={e => updateItem(item.id, 'qty', parseFloat(e.target.value))}
                                                placeholder="0"
                                                min="0"
                                                max={formData.sourceType !== "DIRECT" ? item.qtyAvailable : undefined}
                                                className="w-full p-2.5 rounded-xl bg-background border border-primary/30 text-primary outline-none focus:ring-2 focus:ring-primary/25 font-bold font-mono tabular-nums text-sm text-right"
                                            />
                                        </div>
                                        
                                        <div className="col-span-1">
                                            <input
                                                type="number"
                                                value={item.foreignRate || ''}
                                                onChange={e => updateItem(item.id, 'foreignRate', parseFloat(e.target.value))}
                                                placeholder="0.00"
                                                min="0"
                                                className="w-full p-2.5 rounded-xl bg-background border border-border text-foreground outline-none focus:ring-2 focus:ring-primary/25 text-sm font-mono tabular-nums text-right"
                                            />
                                        </div>
                                        
                                        <div className="col-span-1">
                                            <input
                                                type="number"
                                                value={item.rate || ''}
                                                disabled
                                                placeholder="0.00"
                                                className="w-full p-2.5 rounded-xl bg-muted/50 border border-border outline-none text-sm font-mono tabular-nums text-right text-muted-foreground cursor-not-allowed"
                                            />
                                        </div>

                                        <div className="col-span-2 flex items-center justify-end px-2">
                                            <span className="font-bold font-mono tabular-nums text-foreground">
                                                {item.total.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                            </span>
                                        </div>

                                        {formData.sourceType === "DIRECT" && (
                                            <div className="col-span-1 flex justify-center">
                                                <button 
                                                    onClick={() => handleRemoveItem(item.id)}
                                                    className="p-2 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-xl transition-colors cursor-pointer"
                                                >
                                                    <Trash2 size={18} />
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                ))}
                                {formData.items.length === 0 && (
                                    <div className="text-center p-12 border-2 border-dashed border-border rounded-2xl text-muted-foreground font-semibold">
                                        No items. Please select a source or add items.
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>

                {/* Taxes & Charges Section */}
                <div className="bg-card rounded-2xl border border-border shadow-sm overflow-hidden mt-6">
                    <div className="p-4 sm:p-6 border-b border-border flex flex-col sm:flex-row justify-between sm:items-center gap-3 bg-muted/20">
                        <h2 className="text-base sm:text-lg font-bold text-foreground flex items-center gap-2">
                            <Receipt size={20} className="text-primary" /> Taxes &amp; Charges
                        </h2>
                        <button 
                            onClick={handleAddTax}
                            className="flex items-center justify-center gap-2 px-4 py-2 bg-primary/10 text-primary border border-primary/20 rounded-xl font-semibold text-sm hover:bg-primary/15 transition-colors cursor-pointer"
                        >
                            <Plus size={16} /> Add Tax
                        </button>
                    </div>

                    <div className="p-4 sm:p-6 overflow-x-auto">
                        <div className="min-w-[700px]">
                            <div className="grid grid-cols-12 gap-4 mb-3 px-4 py-2.5 rounded-xl bg-primary/12 border border-primary/20 text-[11px] font-bold uppercase tracking-wider text-foreground">
                                <div className="col-span-3">Tax Type</div>
                                <div className="col-span-3">Calculate On</div>
                                <div className="col-span-2 text-right">Base Amount</div>
                                <div className="col-span-1 text-right">Rate %</div>
                                <div className="col-span-2 text-right">Tax Amount</div>
                                <div className="col-span-1 text-center">Act</div>
                            </div>

                            <div className="space-y-3">
                                {(formData.taxes || []).map((tax: any, index: number) => {
                                    const computed = calculateSummary().calculatedTaxes[index];
                                    return (
                                        <div key={tax.id} className="grid grid-cols-12 gap-4 items-center bg-muted/25 p-3 rounded-xl border border-border/70 transition-all hover:border-primary/30">
                                            <div className="col-span-3">
                                                <select
                                                    value={tax.taxCodeId || ''}
                                                    onChange={e => updateTax(tax.id, 'taxCodeId', e.target.value)}
                                                    className="w-full p-2.5 rounded-xl bg-background border border-border text-foreground outline-none focus:ring-2 focus:ring-primary/25 text-sm font-medium"
                                                >
                                                    <option value="">Select Tax...</option>
                                                    {taxCodes.map(t => (
                                                        <option key={t.id} value={t.id}>{t.name}</option>
                                                    ))}
                                                    <option value="MANUAL">Manual Tax</option>
                                                </select>
                                            </div>
                                            <div className="col-span-3">
                                                <select
                                                    value={tax.calculation}
                                                    onChange={e => updateTax(tax.id, 'calculation', e.target.value)}
                                                    className="w-full p-2.5 rounded-xl bg-background border border-border text-foreground outline-none focus:ring-2 focus:ring-primary/25 text-sm font-medium"
                                                >
                                                    <option value="NET_TOTAL">Net Total (Subtotal - Discount)</option>
                                                    <option value="PREVIOUS_TOTAL">Previous Row Total (Cascading)</option>
                                                </select>
                                            </div>
                                            <div className="col-span-2 text-right font-mono tabular-nums font-medium text-muted-foreground">
                                                {computed?.baseAmount?.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                            </div>
                                            <div className="col-span-1">
                                                <input
                                                    type="number"
                                                    value={tax.rate || ''}
                                                    onChange={e => updateTax(tax.id, 'rate', parseFloat(e.target.value))}
                                                    placeholder="0"
                                                    className="w-full p-2.5 rounded-xl bg-background border border-border text-foreground outline-none focus:ring-2 focus:ring-primary/25 text-sm font-mono tabular-nums text-right"
                                                />
                                            </div>
                                            <div className="col-span-2 text-right font-bold font-mono tabular-nums text-foreground">
                                                {computed?.taxAmount?.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                            </div>
                                            <div className="col-span-1 flex justify-center">
                                                <button 
                                                    onClick={() => handleRemoveTax(tax.id)}
                                                    className="p-2 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-xl transition-colors cursor-pointer"
                                                >
                                                    <Trash2 size={18} />
                                                </button>
                                            </div>
                                        </div>
                                    );
                                })}
                                {(formData.taxes || []).length === 0 && (
                                    <div className="text-center p-6 border-2 border-dashed border-border rounded-2xl text-muted-foreground font-semibold text-sm">
                                        No taxes added. Click &quot;Add Tax&quot; to apply document-level taxes.
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>

                {/* Discount Section */}
                <div className="bg-card rounded-2xl border border-border shadow-sm p-5 sm:p-6 mb-8 mt-6">
                    <div className="flex items-center justify-between mb-4">
                        <div>
                            <h2 className="text-base sm:text-lg font-bold text-foreground flex items-center gap-2">
                                Invoice Discount
                            </h2>
                            <p className="text-xs text-muted-foreground">Apply a document-level discount to this invoice.</p>
                        </div>
                        <label className="relative inline-flex items-center cursor-pointer">
                            <input 
                                type="checkbox" 
                                className="sr-only peer" 
                                checked={formData.hasDiscount}
                                onChange={e => setFormData({...formData, hasDiscount: e.target.checked})}
                            />
                            <div className="w-11 h-6 bg-muted peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-card after:border-border after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
                        </label>
                    </div>

                    {formData.hasDiscount && (
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-4 animate-in fade-in slide-in-from-top-2">
                            <div className="space-y-2">
                                <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Discount Amount</label>
                                <input
                                    type="number"
                                    value={formData.discountAmount || ''}
                                    onChange={e => setFormData({ ...formData, discountAmount: parseFloat(e.target.value) })}
                                    placeholder="0.00"
                                    min="0"
                                    className="w-full p-2.5 rounded-xl bg-background border border-border text-foreground outline-none focus:ring-2 focus:ring-primary/25 font-bold font-mono tabular-nums"
                                />
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* Sticky Footer */}
            <div className="fixed bottom-0 left-0 lg:left-64 right-0 p-4 z-40 bg-card/95 backdrop-blur-xl border-t border-border shadow-lg">
                <div className="max-w-[1600px] mx-auto px-2 sm:px-4 flex flex-col md:flex-row items-center justify-between gap-4">
                    <div className="flex flex-wrap items-center gap-4 sm:gap-6 md:gap-8">
                        <div className="flex flex-col">
                            <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Foreign Total</span>
                            <span className="text-base sm:text-lg font-bold font-mono tabular-nums text-foreground">
                                {currency.symbol} {calculateSummary().foreignTotal.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                            </span>
                        </div>
                        <div className="w-px h-8 bg-border hidden md:block"></div>
                        <div className="flex flex-col">
                            <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Subtotal (PKR)</span>
                            <span className="text-base sm:text-lg font-bold font-mono tabular-nums text-foreground">
                                {currency.symbol} {calculateSummary().subtotal.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                            </span>
                        </div>
                        
                        <div className="w-px h-8 bg-border hidden md:block"></div>
                        
                        <div className="flex flex-col">
                            <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Tax Amount</span>
                            <span className="text-base sm:text-lg font-bold font-mono tabular-nums text-foreground">
                                + {currency.symbol} {calculateSummary().taxTotal.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                            </span>
                        </div>

                        {formData.hasDiscount && (
                            <>
                                <div className="w-px h-8 bg-border hidden md:block"></div>
                                <div className="flex flex-col">
                                    <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Discount</span>
                                    <span className="text-base sm:text-lg font-bold font-mono tabular-nums text-destructive">
                                        - {currency.symbol} {calculateSummary().discount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                    </span>
                                </div>
                            </>
                        )}

                        <div className="w-px h-8 bg-border hidden md:block"></div>

                        <div className="flex items-center gap-3">
                            <div className="w-11 h-11 rounded-xl bg-primary/10 border border-primary/20 hidden md:flex items-center justify-center text-primary">
                                <Calculator size={22} />
                            </div>
                            <div>
                                <p className="text-[10px] font-bold text-primary uppercase tracking-wider">Grand Total</p>
                                <p className="text-xl sm:text-2xl font-extrabold font-mono tabular-nums text-foreground tracking-tight leading-none mt-0.5">
                                    {currency.symbol} {calculateSummary().grandTotal.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                </p>
                            </div>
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
                            {isSubmitting ? 'Saving...' : 'Create Invoice'}
                        </button>
                    </div>
                </div>
            </div>
        </MainLayout>
    );
}
