"use client";

import React, { useState, useEffect, useMemo } from "react";
import MainLayout from "@/components/MainLayout";
import { authenticatedFetch } from "@/lib/api-client";
import Combobox from "@/components/Combobox";
import { useParams, useRouter } from "next/navigation";
import {
    Save,
    ArrowLeft,
    Plus,
    Trash2,
    Building2,
    Calendar,
    Warehouse,
    Calculator,
    CheckCircle2,
    FileText,
    Eye,
    Sparkles
} from "lucide-react";
import { useNotifications } from "@/context/NotificationContext";

export default function EditPurchaseInvoicePage() {
    const { id } = useParams();
    const router = useRouter();
    const { showNotification } = useNotifications();

    const [loading, setLoading] = useState(true);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [savedModalOpen, setSavedModalOpen] = useState(false);

    const [suppliers, setSuppliers] = useState<any[]>([]);
    const [warehouses, setWarehouses] = useState<any[]>([]);
    const [products, setProducts] = useState<any[]>([]);
    const [units, setUnits] = useState<any[]>([]);
    const [taxCodes, setTaxCodes] = useState<any[]>([]);
    const [currencySymbol, setCurrencySymbol] = useState("Rs.");

    const [formData, setFormData] = useState<any>({
        invoiceNo: "",
        supplierId: "",
        warehouseId: "",
        date: new Date().toISOString().split("T")[0],
        dueDate: "",
        notes: "",
        hasDiscount: false,
        discountAmount: 0,
        discountType: "FIXED",
        items: [],
        taxes: []
    });

    useEffect(() => {
        if (!id) return;
        const loadAll = async () => {
            setLoading(true);
            try {
                const [invRes, supRes, accRes, whRes, prodRes, unitRes, taxRes, currRes] = await Promise.all([
                    authenticatedFetch(`/api/finance/purchase/invoices/${id}`),
                    authenticatedFetch("/api/finance/parties/suppliers"),
                    authenticatedFetch("/api/accounts?isPosting=true"),
                    authenticatedFetch("/api/inventory/warehouses"),
                    authenticatedFetch("/api/inventory/products"),
                    authenticatedFetch("/api/inventory/units"),
                    authenticatedFetch("/api/finance/tax"),
                    authenticatedFetch("/api/finance/currency")
                ]);

                const sups = supRes.ok ? (await supRes.json()).data || [] : [];
                const accs = accRes.ok ? (await accRes.json()).accounts || [] : [];
                const combined = [...sups];
                const seen = new Set(sups.map((s: any) => s.id));
                accs.forEach((a: any) => {
                    if (!seen.has(a.id)) {
                        combined.push(a);
                        seen.add(a.id);
                    }
                });
                setSuppliers(combined);

                if (whRes.ok) setWarehouses((await whRes.json()).data || []);
                if (prodRes.ok) setProducts((await prodRes.json()).data || []);
                if (unitRes.ok) setUnits((await unitRes.json()).data || []);
                if (taxRes.ok) setTaxCodes((await taxRes.json()).data || []);
                if (currRes.ok) {
                    const currs = (await currRes.json()).data || [];
                    const base = currs.find((c: any) => c.isBase) || currs[0];
                    if (base?.symbol) setCurrencySymbol(base.symbol);
                }

                if (!invRes.ok) {
                    showNotification("error", "Failed to load invoice details.");
                    router.push("/finance/purchase/invoices");
                    return;
                }

                const invJson = await invRes.json();
                const inv = invJson.data;
                if (!inv) {
                    showNotification("error", "Invoice not found.");
                    router.push("/finance/purchase/invoices");
                    return;
                }

                if (inv.isImport) {
                    router.replace(`/finance/purchase/invoices/import?id=${inv.id}`);
                    return;
                }

                setFormData({
                    invoiceNo: inv.invoiceNo || "",
                    supplierId: inv.supplierId || "",
                    warehouseId: inv.warehouseId || "",
                    date: inv.date ? new Date(inv.date).toISOString().split("T")[0] : new Date().toISOString().split("T")[0],
                    dueDate: inv.dueDate ? new Date(inv.dueDate).toISOString().split("T")[0] : "",
                    notes: inv.notes || "",
                    hasDiscount: Boolean(inv.hasDiscount),
                    discountAmount: Number(inv.discountAmount || 0),
                    discountType: inv.discountType || "FIXED",
                    items: (inv.items || []).map((it: any, idx: number) => ({
                        id: it.id || `${Date.now()}-${idx}`,
                        productId: it.productId || "",
                        productName: it.product?.name || it.Product?.name || "",
                        unitId: it.unitId || "",
                        poItemId: it.poItemId || null,
                        grnItemId: it.grnItemId || null,
                        qty: Number(it.qty || 0),
                        rate: Number(it.rate || 0),
                        total: Number(it.total || Number(it.qty || 0) * Number(it.rate || 0))
                    })),
                    taxes: (inv.taxes || []).map((t: any, idx: number) => ({
                        id: t.id || `tax-${idx}`,
                        taxCodeId: t.taxCodeId || "",
                        taxName: t.taxName || "",
                        taxRate: Number(t.rate ?? t.taxRate ?? 0),
                        taxAmount: Number(t.taxAmount || 0)
                    }))
                });
            } catch (err) {
                console.error(err);
                showNotification("error", "Error loading invoice.");
            } finally {
                setLoading(false);
            }
        };

        loadAll();
    }, [id]);

    const supplierOptions = useMemo(() => {
        return suppliers.map(s => {
            const isAcct = Boolean(s.type && !s.payableAccountId);
            return {
                value: s.id,
                label: isAcct
                    ? `[Account] ${s.name} (${s.code || "NO-CODE"}) • ${s.type}`
                    : `[Vendor] ${s.name} (${s.code})`
            };
        });
    }, [suppliers]);

    const productOptions = useMemo(() => {
        return products.map(p => ({
            value: p.id,
            label: `${p.name} (${p.code})${p.hsCode ? ` [HS: ${p.hsCode}]` : ""}`
        }));
    }, [products]);

    const addItem = () => {
        setFormData((prev: any) => ({
            ...prev,
            items: [
                ...prev.items,
                { id: Date.now().toString(), productId: "", productName: "", unitId: "", qty: 1, rate: 0, total: 0 }
            ]
        }));
    };

    const removeItem = (itemId: string) => {
        setFormData((prev: any) => ({
            ...prev,
            items: prev.items.filter((i: any) => i.id !== itemId)
        }));
    };

    const updateItem = (itemId: string, field: string, value: any) => {
        setFormData((prev: any) => ({
            ...prev,
            items: prev.items.map((item: any) => {
                if (item.id !== itemId) return item;
                const updated = { ...item, [field]: value };
                if (field === "productId") {
                    const prod = products.find(p => p.id === value);
                    if (prod) {
                        updated.productName = prod.name;
                        updated.unitId = prod.unitId || updated.unitId;
                        if (!updated.rate && prod.purchasePrice) {
                            updated.rate = Number(prod.purchasePrice);
                        }
                    }
                }
                updated.total = Number(updated.qty || 0) * Number(updated.rate || 0);
                return updated;
            })
        }));
    };

    const subtotal = useMemo(() => {
        return formData.items.reduce((sum: number, i: any) => sum + Number(i.qty || 0) * Number(i.rate || 0), 0);
    }, [formData.items]);

    const discountValue = useMemo(() => {
        if (!formData.hasDiscount) return 0;
        const val = Number(formData.discountAmount || 0);
        return formData.discountType === "PERCENTAGE" ? (subtotal * val) / 100 : val;
    }, [formData.hasDiscount, formData.discountAmount, formData.discountType, subtotal]);

    const netSubtotal = Math.max(0, subtotal - discountValue);

    const addTax = () => {
        setFormData((prev: any) => ({
            ...prev,
            taxes: [
                ...prev.taxes,
                { id: Date.now().toString(), taxCodeId: "", taxName: "", taxRate: 0, taxAmount: 0 }
            ]
        }));
    };

    const removeTax = (taxId: string) => {
        setFormData((prev: any) => ({
            ...prev,
            taxes: prev.taxes.filter((t: any) => t.id !== taxId)
        }));
    };

    const updateTax = (taxId: string, taxCodeId: string) => {
        const tc = taxCodes.find(t => t.id === taxCodeId);
        setFormData((prev: any) => ({
            ...prev,
            taxes: prev.taxes.map((t: any) => {
                if (t.id !== taxId) return t;
                const rate = tc ? Number(tc.rate || 0) : 0;
                return {
                    ...t,
                    taxCodeId,
                    taxName: tc ? tc.name : "",
                    taxRate: rate,
                    taxAmount: (netSubtotal * rate) / 100
                };
            })
        }));
    };

    const totalTax = useMemo(() => {
        return formData.taxes.reduce((sum: number, t: any) => sum + (netSubtotal * Number(t.taxRate || 0)) / 100, 0);
    }, [formData.taxes, netSubtotal]);

    const grandTotal = netSubtotal + totalTax;

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        const validItems = formData.items.filter((i: any) => i.productId && Number(i.qty) > 0);
        if (validItems.length === 0) {
            showNotification("error", "Please add at least one valid product with quantity > 0.");
            return;
        }
        if (!formData.supplierId) {
            showNotification("error", "Please select a supplier.");
            return;
        }

        setIsSubmitting(true);
        try {
            const payload = {
                ...formData,
                items: validItems,
                taxes: formData.taxes
                    .filter((t: any) => t.taxCodeId)
                    .map((t: any) => ({
                        taxCodeId: t.taxCodeId,
                        taxName: t.taxName,
                        taxRate: Number(t.taxRate || 0),
                        taxAmount: (netSubtotal * Number(t.taxRate || 0)) / 100
                    }))
            };

            const res = await authenticatedFetch(`/api/finance/purchase/invoices/${id}`, {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload)
            });

            if (res.ok) {
                showNotification("success", "Purchase Invoice updated successfully!");
                setSavedModalOpen(true);
            } else {
                const json = await res.json().catch(() => ({}));
                showNotification("error", json.error || "Failed to update invoice.");
            }
        } catch (err) {
            showNotification("error", "Network error while updating invoice.");
        } finally {
            setIsSubmitting(false);
        }
    };

    if (loading) {
        return (
            <MainLayout>
                <div className="flex flex-col items-center justify-center min-h-[60vh] gap-3">
                    <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
                    <p className="text-sm font-semibold text-muted-foreground">Loading Purchase Invoice...</p>
                </div>
            </MainLayout>
        );
    }

    return (
        <MainLayout>
            <form onSubmit={handleSubmit} className="w-full max-w-[1600px] mx-auto px-3 sm:px-5 lg:px-8 space-y-6 pb-32 animate-in fade-in duration-500">
                <div className="flex items-center justify-between">
                    <button
                        type="button"
                        onClick={() => router.push("/finance/purchase/invoices")}
                        className="flex items-center gap-2 text-sm font-semibold text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                    >
                        <ArrowLeft size={16} /> Back to Invoices
                    </button>
                    <span className="text-xs font-bold uppercase tracking-wider px-3 py-1 rounded-full bg-amber-500/10 text-amber-500 border border-amber-500/25">
                        Edit Bill #{formData.invoiceNo}
                    </span>
                </div>

                {/* Header Card */}
                <div className="bg-gradient-to-br from-card via-primary/[0.03] to-primary/[0.10] rounded-2xl p-5 sm:p-8 border border-primary/20 shadow-sm grid grid-cols-1 md:grid-cols-12 gap-5">
                    <div className="md:col-span-4 flex flex-col justify-between">
                        <div>
                            <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-amber-500">Edit Local Purchase</span>
                            <h1 className="text-2xl sm:text-3xl font-extrabold text-foreground tracking-tight mt-1">Edit Bill</h1>
                            <p className="text-xs sm:text-sm text-muted-foreground mt-1">Update invoice items, dates, taxes, and journal ledger.</p>
                        </div>
                    </div>

                    <div className="md:col-span-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                        <div className="sm:col-span-2">
                            <label className="text-xs font-semibold uppercase tracking-wider text-foreground flex items-center gap-1.5 mb-1.5">
                                <Building2 size={13} className="text-primary" /> Supplier / Account
                            </label>
                            <Combobox
                                options={supplierOptions}
                                value={formData.supplierId}
                                onChange={(val) => setFormData({ ...formData, supplierId: val })}
                                placeholder="Select supplier..."
                                searchPlaceholder="Search supplier..."
                                className="w-full"
                            />
                        </div>

                        <div>
                            <label className="text-xs font-semibold uppercase tracking-wider text-foreground flex items-center gap-1.5 mb-1.5">
                                <FileText size={13} className="text-primary" /> Supplier Bill / Invoice #
                            </label>
                            <input
                                type="text"
                                value={formData.invoiceNo}
                                onChange={(e) => setFormData({ ...formData, invoiceNo: e.target.value })}
                                className="w-full h-10 px-3.5 bg-background border border-border rounded-xl text-sm font-mono font-semibold text-foreground outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary"
                            />
                        </div>

                        <div>
                            <label className="text-xs font-semibold uppercase tracking-wider text-foreground flex items-center gap-1.5 mb-1.5">
                                <Warehouse size={13} className="text-primary" /> Target Warehouse
                            </label>
                            <Combobox
                                options={warehouses.map(w => ({ value: w.id, label: w.name }))}
                                value={formData.warehouseId}
                                onChange={(val) => setFormData({ ...formData, warehouseId: val })}
                                placeholder="Select warehouse..."
                                className="w-full"
                            />
                        </div>

                        <div>
                            <label className="text-xs font-semibold uppercase tracking-wider text-foreground flex items-center gap-1.5 mb-1.5">
                                <Calendar size={13} className="text-primary" /> Bill Date
                            </label>
                            <input
                                type="date"
                                value={formData.date}
                                onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                                className="w-full h-10 px-3.5 bg-background border border-border rounded-xl text-sm font-mono text-foreground outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary"
                            />
                        </div>

                        <div>
                            <label className="text-xs font-semibold uppercase tracking-wider text-foreground flex items-center gap-1.5 mb-1.5">
                                <Calendar size={13} className="text-primary" /> Due Date
                            </label>
                            <input
                                type="date"
                                value={formData.dueDate}
                                onChange={(e) => setFormData({ ...formData, dueDate: e.target.value })}
                                className="w-full h-10 px-3.5 bg-background border border-border rounded-xl text-sm font-mono text-foreground outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary"
                            />
                        </div>
                    </div>
                </div>

                {/* Items Section */}
                <div className="bg-card rounded-2xl border border-border p-4 sm:p-6 shadow-sm space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <h2 className="text-base sm:text-lg font-bold text-foreground">Billed Items</h2>
                        <button
                            type="button"
                            onClick={addItem}
                            className="px-4 py-2 rounded-xl bg-primary/10 text-primary font-semibold text-xs border border-primary/20 hover:bg-primary/15 transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                            <Plus size={14} /> Add Product
                        </button>
                    </div>

                    <div className="space-y-3">
                        {formData.items.map((item: any) => (
                            <div key={item.id} className="grid grid-cols-12 gap-3 items-center bg-muted/25 p-3 rounded-xl border border-border/70">
                                <div className="col-span-12 md:col-span-5">
                                    <Combobox
                                        options={productOptions}
                                        value={item.productId}
                                        onChange={(val) => updateItem(item.id, "productId", val)}
                                        placeholder="Select product..."
                                        searchPlaceholder="Search by name, code, or HS code..."
                                        className="w-full"
                                    />
                                </div>
                                <div className="col-span-4 md:col-span-2">
                                    <Combobox
                                        options={units.map(u => ({ value: u.id, label: u.name }))}
                                        value={item.unitId}
                                        onChange={(val) => updateItem(item.id, "unitId", val)}
                                        placeholder="Unit..."
                                        className="w-full"
                                    />
                                </div>
                                <div className="col-span-3 md:col-span-2">
                                    <input
                                        type="number"
                                        step="any"
                                        min="0"
                                        value={item.qty}
                                        onChange={(e) => updateItem(item.id, "qty", e.target.value)}
                                        placeholder="Qty"
                                        className="w-full px-3 py-2 bg-background border border-border rounded-xl text-sm font-mono tabular-nums font-bold text-foreground text-right outline-none focus:ring-2 focus:ring-primary/25"
                                    />
                                </div>
                                <div className="col-span-3 md:col-span-2">
                                    <input
                                        type="number"
                                        step="any"
                                        min="0"
                                        value={item.rate}
                                        onChange={(e) => updateItem(item.id, "rate", e.target.value)}
                                        placeholder="Rate"
                                        className="w-full px-3 py-2 bg-background border border-border rounded-xl text-sm font-mono tabular-nums font-bold text-foreground text-right outline-none focus:ring-2 focus:ring-primary/25"
                                    />
                                </div>
                                <div className="col-span-2 md:col-span-1 flex items-center justify-end gap-2">
                                    <span className="font-mono tabular-nums font-bold text-xs text-foreground hidden xl:inline">
                                        {(Number(item.qty || 0) * Number(item.rate || 0)).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() => removeItem(item.id)}
                                        className="p-2 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-xl transition-colors cursor-pointer"
                                        title="Remove Item"
                                    >
                                        <Trash2 size={16} />
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Taxes & Notes */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="bg-card rounded-2xl border border-border p-5 sm:p-6 shadow-sm space-y-4">
                        <div className="flex items-center justify-between">
                            <h3 className="text-sm font-bold text-foreground">Taxes</h3>
                            <button
                                type="button"
                                onClick={addTax}
                                className="px-3 py-1.5 rounded-xl bg-primary/10 text-primary font-semibold text-xs border border-primary/20 hover:bg-primary/15 flex items-center gap-1 cursor-pointer"
                            >
                                <Plus size={13} /> Add Tax
                            </button>
                        </div>
                        {formData.taxes.length === 0 ? (
                            <p className="text-xs text-muted-foreground">No taxes applied.</p>
                        ) : (
                            <div className="space-y-2.5">
                                {formData.taxes.map((t: any) => (
                                    <div key={t.id} className="flex items-center gap-3">
                                        <div className="flex-1">
                                            <Combobox
                                                options={taxCodes.map(tc => ({ value: tc.id, label: `${tc.name} (${tc.rate}%)` }))}
                                                value={t.taxCodeId}
                                                onChange={(val) => updateTax(t.id, val)}
                                                placeholder="Select tax..."
                                                className="w-full"
                                            />
                                        </div>
                                        <span className="font-mono tabular-nums text-xs font-bold text-foreground w-28 text-right">
                                            {currencySymbol} {((netSubtotal * Number(t.taxRate || 0)) / 100).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => removeTax(t.id)}
                                            className="p-2 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-xl cursor-pointer"
                                        >
                                            <Trash2 size={15} />
                                        </button>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    <div className="bg-card rounded-2xl border border-border p-5 sm:p-6 shadow-sm space-y-3">
                        <h3 className="text-sm font-bold text-foreground">Notes / Remarks</h3>
                        <textarea
                            rows={3}
                            value={formData.notes}
                            onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                            placeholder="Optional remarks for ledger narration..."
                            className="w-full p-3 bg-background border border-border rounded-xl text-sm text-foreground placeholder:text-muted-foreground outline-none focus:ring-2 focus:ring-primary/25"
                        />
                    </div>
                </div>

                {/* Sticky Footer Summary */}
                <div className="fixed bottom-0 left-0 lg:left-64 right-0 z-30 bg-card/95 backdrop-blur-xl border-t border-border px-4 sm:px-6 py-4 shadow-lg">
                    <div className="max-w-[1600px] mx-auto flex flex-wrap items-center justify-between gap-4">
                        <div className="flex flex-wrap items-center gap-6">
                            <div>
                                <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Subtotal</p>
                                <p className="text-base font-bold font-mono tabular-nums text-foreground">
                                    {currencySymbol} {subtotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                </p>
                            </div>
                            <div>
                                <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Tax Amount</p>
                                <p className="text-base font-bold font-mono tabular-nums text-amber-500">
                                    + {currencySymbol} {totalTax.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                </p>
                            </div>
                            <div className="flex items-center gap-2 pl-4 border-l border-border">
                                <Calculator size={18} className="text-primary" />
                                <div>
                                    <p className="text-[10px] font-bold uppercase tracking-wider text-primary">Grand Total</p>
                                    <p className="text-xl font-extrabold font-mono tabular-nums text-foreground">
                                        {currencySymbol} {grandTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                    </p>
                                </div>
                            </div>
                        </div>

                        <div className="flex items-center gap-3">
                            <button
                                type="button"
                                onClick={() => router.push("/finance/purchase/invoices")}
                                className="px-5 py-2.5 rounded-xl font-semibold text-xs text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={isSubmitting}
                                className="px-6 py-2.5 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-xs shadow-sm flex items-center gap-2 transition-all disabled:opacity-50 cursor-pointer"
                            >
                                {isSubmitting ? <Sparkles size={15} className="animate-spin" /> : <Save size={15} />}
                                {isSubmitting ? "Updating..." : "Update Bill"}
                            </button>
                        </div>
                    </div>
                </div>
            </form>

            {savedModalOpen && (
                <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
                    <div className="w-full max-w-md bg-card rounded-2xl border border-border shadow-2xl p-6 space-y-5 animate-in fade-in zoom-in-95 duration-200">
                        <div className="flex items-center gap-3">
                            <div className="w-11 h-11 rounded-xl bg-status-posted/15 text-status-posted border border-status-posted/30 flex items-center justify-center shrink-0">
                                <CheckCircle2 size={24} />
                            </div>
                            <div>
                                <h3 className="text-lg font-bold text-foreground">Invoice Updated!</h3>
                                <p className="text-xs text-muted-foreground font-medium">
                                    Purchase Invoice #{formData.invoiceNo} has been updated &amp; re-posted.
                                </p>
                            </div>
                        </div>
                        <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
                            <button
                                type="button"
                                onClick={() => router.push(`/finance/purchase/invoices/${id}`)}
                                className="flex-1 px-4 py-2.5 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
                            >
                                <Eye size={15} /> View Invoice
                            </button>
                            <button
                                type="button"
                                onClick={() => router.push("/finance/purchase/invoices")}
                                className="flex-1 px-4 py-2.5 rounded-xl bg-muted hover:bg-muted/80 text-foreground font-semibold text-xs flex items-center justify-center gap-2 transition-colors border border-border cursor-pointer"
                            >
                                <ArrowLeft size={15} /> Back to List
                            </button>
                            <button
                                type="button"
                                onClick={() => setSavedModalOpen(false)}
                                className="px-4 py-2.5 rounded-xl bg-status-posted/10 hover:bg-status-posted/20 text-status-posted font-semibold text-xs border border-status-posted/25 transition-colors cursor-pointer"
                            >
                                Stay Here
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </MainLayout>
    );
}
