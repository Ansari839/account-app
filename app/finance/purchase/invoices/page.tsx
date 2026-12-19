"use client";

import React, { useState, useEffect, useMemo } from "react";
import MainLayout from "@/components/MainLayout";
import { authenticatedFetch } from "@/lib/api-client";
import DataTable, { Column } from "@/components/DataTable";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import {
    Eye,
    Edit2,
    Trash2,
    ArrowUp,
    ArrowDown,
    CheckSquare,
    X,
    Search,
    Calendar,
    FileText,
    DollarSign,
    Filter,
    RotateCcw,
    Package
} from "lucide-react";

export default function PurchaseInvoicesPage() {
    const router = useRouter();

    const [invoices, setInvoices] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
    const [bulkDeleting, setBulkDeleting] = useState(false);
    const [dateSort, setDateSort] = useState<"desc" | "asc">("desc");

    // Filters & Pagination
    const [searchQuery, setSearchQuery] = useState("");
    const [startDate, setStartDate] = useState("");
    const [endDate, setEndDate] = useState("");
    const [typeFilter, setTypeFilter] = useState<"ALL" | "LOCAL" | "IMPORT">("ALL");
    const [supplierFilter, setSupplierFilter] = useState("ALL");
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState<number>(25);

    useEffect(() => {
        fetchInvoices();
    }, []);

    const fetchInvoices = async () => {
        setLoading(true);
        try {
            const res = await authenticatedFetch("/api/finance/purchase/invoices");
            const json = await res.json();
            if (json.success) {
                setInvoices(json.data);
                setSelectedIds(new Set());
            }
        } catch (e) {
            console.error(e);
        }
        setLoading(false);
    };

    const uniqueSuppliers = useMemo(() => {
        const names = new Set<string>();
        invoices.forEach((inv) => {
            const sName = inv.supplier?.name || inv.Supplier?.name || inv.beneficiaryName;
            if (sName) names.add(sName);
        });
        return Array.from(names).sort((a, b) => a.localeCompare(b));
    }, [invoices]);

    const filteredInvoices = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return invoices
            .filter((inv) => {
                if (typeFilter === "LOCAL" && inv.isImport) return false;
                if (typeFilter === "IMPORT" && !inv.isImport) return false;

                const sName = inv.supplier?.name || inv.Supplier?.name || inv.beneficiaryName || "";
                if (supplierFilter !== "ALL" && sName !== supplierFilter) return false;

                if (startDate) {
                    const invDate = new Date(inv.date).toISOString().split("T")[0];
                    if (invDate < startDate) return false;
                }
                if (endDate) {
                    const invDate = new Date(inv.date).toISOString().split("T")[0];
                    if (invDate > endDate) return false;
                }

                if (!q) return true;
                const vNo = (inv.voucherNo || inv.JournalEntry?.number || "").toLowerCase();
                const itemsMatch = (inv.items || []).some((it: any) =>
                    (it.product?.name || it.Product?.name || "").toLowerCase().includes(q) ||
                    (it.product?.hsCode || it.Product?.hsCode || "").toLowerCase().includes(q)
                );
                return (
                    String(inv.invoiceNo || "").toLowerCase().includes(q) ||
                    vNo.includes(q) ||
                    sName.toLowerCase().includes(q) ||
                    String(inv.gdNumber || "").toLowerCase().includes(q) ||
                    String(inv.blNumber || "").toLowerCase().includes(q) ||
                    itemsMatch
                );
            })
            .sort((a, b) => {
                const tA = new Date(a.date).getTime();
                const tB = new Date(b.date).getTime();
                if (tA !== tB) return dateSort === "desc" ? tB - tA : tA - tB;
                return String(b.invoiceNo || "").localeCompare(String(a.invoiceNo || ""), undefined, { numeric: true });
            });
    }, [invoices, searchQuery, startDate, endDate, typeFilter, supplierFilter, dateSort]);

    // Reset to page 1 when filters change
    useEffect(() => {
        setCurrentPage(1);
    }, [searchQuery, startDate, endDate, typeFilter, supplierFilter, pageSize]);

    const totalPages = pageSize === 0 ? 1 : Math.max(1, Math.ceil(filteredInvoices.length / pageSize));
    const safePage = Math.min(currentPage, totalPages);

    const paginatedInvoices = useMemo(() => {
        if (pageSize === 0) return filteredInvoices;
        const startIdx = (safePage - 1) * pageSize;
        return filteredInvoices.slice(startIdx, startIdx + pageSize);
    }, [filteredInvoices, safePage, pageSize]);

    // KPI & Filtered Totals
    const summaryStats = useMemo(() => {
        let allAmount = 0;
        let localCount = 0;
        let importCount = 0;
        invoices.forEach((inv) => {
            allAmount += Number(inv.totalAmount || 0);
            if (inv.isImport) importCount++;
            else localCount++;
        });

        let filteredAmount = 0;
        let filteredTax = 0;
        let filteredQty = 0;
        filteredInvoices.forEach((inv) => {
            filteredAmount += Number(inv.totalAmount || 0);
            filteredTax += Number(inv.taxAmount || 0);
            (inv.items || []).forEach((it: any) => {
                filteredQty += Number(it.qty || 0);
            });
        });

        return {
            allCount: invoices.length,
            allAmount,
            localCount,
            importCount,
            filteredCount: filteredInvoices.length,
            filteredAmount,
            filteredTax,
            filteredQty
        };
    }, [invoices, filteredInvoices]);

    const hasActiveFilters = Boolean(searchQuery || startDate || endDate || typeFilter !== "ALL" || supplierFilter !== "ALL");

    const clearFilters = () => {
        setSearchQuery("");
        setStartDate("");
        setEndDate("");
        setTypeFilter("ALL");
        setSupplierFilter("ALL");
    };

    const allPageSelected = paginatedInvoices.length > 0 && paginatedInvoices.every((inv) => selectedIds.has(inv.id));

    const toggleSelectAll = () => {
        setSelectedIds((prev) => {
            const next = new Set(prev);
            if (allPageSelected) {
                paginatedInvoices.forEach((inv) => next.delete(inv.id));
            } else {
                paginatedInvoices.forEach((inv) => next.add(inv.id));
            }
            return next;
        });
    };

    const toggleSelectOne = (id: string) => {
        setSelectedIds((prev) => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
        });
    };

    const handleDelete = async (id: string) => {
        if (!confirm("Are you sure you want to delete this invoice? Linked journal entries and quantities will be reverted.")) return;

        try {
            const res = await authenticatedFetch(`/api/finance/purchase/invoices/${id}`, { method: 'DELETE' });
            if (res.ok) {
                fetchInvoices();
            } else {
                const json = await res.json();
                alert(json.error || "Failed to delete invoice");
            }
        } catch (e) {
            console.error(e);
        }
    };

    const handleBulkDelete = async () => {
        if (selectedIds.size === 0) return;
        const count = selectedIds.size;
        if (!confirm(`Are you sure you want to delete ${count} selected invoice(s)? Linked journal entries and stock quantities will be reverted.`)) return;

        setBulkDeleting(true);
        const ids = Array.from(selectedIds);
        const failed: string[] = [];
        for (const id of ids) {
            try {
                const res = await authenticatedFetch(`/api/finance/purchase/invoices/${id}`, { method: 'DELETE' });
                if (!res.ok) {
                    const json = await res.json().catch(() => ({}));
                    failed.push(json.error || id);
                }
            } catch (e: any) {
                failed.push(e?.message || id);
            }
        }
        setBulkDeleting(false);
        if (failed.length > 0) {
            alert(`${failed.length} invoice(s) could not be deleted:\n${failed.slice(0, 3).join("\n")}`);
        }
        await fetchInvoices();
    };

    const columns: Column<any>[] = [
        {
            header: (
                <input
                    type="checkbox"
                    checked={allPageSelected}
                    onChange={toggleSelectAll}
                    aria-label="Select all invoices on page"
                    className="w-4 h-4 rounded border-slate-300 dark:border-slate-600 text-indigo-600 focus:ring-indigo-500 cursor-pointer accent-indigo-600"
                />
            ),
            accessor: (row) => (
                <input
                    type="checkbox"
                    checked={selectedIds.has(row.id)}
                    onChange={() => toggleSelectOne(row.id)}
                    onClick={(e) => e.stopPropagation()}
                    aria-label={`Select invoice ${row.invoiceNo}`}
                    className="w-4 h-4 rounded border-slate-300 dark:border-slate-600 text-indigo-600 focus:ring-indigo-500 cursor-pointer accent-indigo-600"
                />
            )
        },
        { header: "Inv #", accessor: "invoiceNo" },
        {
            header: "Voucher #",
            accessor: (row) => {
                const vNo = row.voucherNo || row.JournalEntry?.number || null;
                if (!vNo) return <span className="text-slate-400">-</span>;
                return row.journalEntryId ? (
                    <button
                        type="button"
                        onClick={() => router.push(`/finance/vouchers/journal/${row.journalEntryId}`)}
                        className="font-mono text-xs font-bold px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-500/20 hover:bg-indigo-100 dark:hover:bg-indigo-500/20 transition-colors"
                        title="Open Voucher"
                    >
                        {vNo}
                    </button>
                ) : (
                    <span className="font-mono text-xs font-bold text-slate-600 dark:text-slate-300">{vNo}</span>
                );
            }
        },
        {
            header: (
                <button
                    type="button"
                    onClick={() => setDateSort((prev) => (prev === "desc" ? "asc" : "desc"))}
                    className="inline-flex items-center gap-1 font-bold uppercase tracking-widest hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
                    title={`Sort by Date (${dateSort === "desc" ? "Newest First" : "Oldest First"})`}
                >
                    <span>Date</span>
                    {dateSort === "desc" ? <ArrowDown size={12} /> : <ArrowUp size={12} />}
                </button>
            ),
            accessor: (row) => format(new Date(row.date), "dd/MM/yyyy"),
        },
        {
            header: "Type",
            accessor: (row) => {
                if (!row.isImport) {
                    return (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                            LOCAL
                        </span>
                    );
                }

                const hasEFS = row.items?.some((i: any) => i.isEFS);
                const hasNonEFS = row.items?.some((i: any) => !i.isEFS);

                return (
                    <div className="flex flex-wrap items-center gap-1.5">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider bg-sky-500/10 text-sky-600 dark:text-sky-400 border border-sky-500/20">
                            IMPORT
                        </span>
                        {row.status === 'DRAFT' && (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider bg-amber-500/20 text-amber-600 dark:text-amber-300 border border-amber-500/40">
                                DRAFT / INCOMPLETE
                            </span>
                        )}
                        {hasEFS && (
                            <span className="inline-flex items-center px-1.5 py-0.5 rounded-md text-[9px] font-black uppercase tracking-tighter bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30">
                                EFS
                            </span>
                        )}
                        {hasNonEFS && (
                            <span className="inline-flex items-center px-1.5 py-0.5 rounded-md text-[9px] font-black uppercase tracking-tighter bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20">
                                NON-EFS
                            </span>
                        )}
                    </div>
                );
            }
        },
        {
            header: "Supplier",
            accessor: (row) => row.supplier?.name || row.Supplier?.name || row.beneficiaryName || "-"
        },
        {
            header: "Amount",
            accessor: (row) => (
                <span className="font-mono font-bold">
                    {Number(row.totalAmount || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
            )
        },
        {
            header: "Ref",
            accessor: (row) =>
                row.gdNumber
                    ? `GD: ${row.gdNumber}`
                    : row.blNumber
                        ? `BL: ${row.blNumber}`
                        : row.po
                            ? `PO: ${row.po.poNo}`
                            : row.grn
                                ? `GRN: ${row.grn.grnNo}`
                                : "-",
        },
        {
            header: "Actions",
            accessor: (row) => (
                <div className="flex items-center gap-1.5">
                    <button
                        onClick={() => router.push(`/finance/purchase/invoices/${row.id}`)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-500/10 transition-colors border border-transparent hover:border-indigo-100 dark:hover:border-indigo-500/20"
                        title="View / Print Invoice"
                    >
                        <Eye size={16} />
                    </button>
                    <button
                        onClick={() => router.push(row.isImport ? `/finance/purchase/invoices/import?id=${row.id}` : `/finance/purchase/invoices/${row.id}/edit`)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-500/10 transition-colors border border-transparent hover:border-amber-100 dark:hover:border-amber-500/20"
                        title="Edit Invoice"
                    >
                        <Edit2 size={16} />
                    </button>
                    <button
                        onClick={() => handleDelete(row.id)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors border border-transparent hover:border-rose-100 dark:hover:border-rose-500/20"
                        title="Delete Invoice"
                    >
                        <Trash2 size={16} />
                    </button>
                </div>
            )
        }
    ];

    return (
        <MainLayout>
            <div className="space-y-6 sm:space-y-7">
                {/* HEADER */}
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                    <div className="space-y-1 min-w-0">
                        <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.12em] text-primary">
                            Procurement &amp; Payables
                        </span>
                        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
                            Purchase Invoices
                        </h1>
                        <p className="text-xs sm:text-sm text-muted-foreground">
                            Manage local &amp; import bills to be paid to suppliers.
                        </p>
                    </div>
                    <div className="flex flex-col sm:flex-row gap-2.5 w-full sm:w-auto shrink-0">
                        <button
                            type="button"
                            onClick={() => router.push('/finance/purchase/invoices/import')}
                            className="w-full sm:w-auto h-10 px-4 rounded-xl border border-primary/30 bg-primary/10 text-primary hover:bg-primary/20 font-semibold transition-all flex items-center justify-center gap-2 text-sm cursor-pointer"
                        >
                            <span>+ Add Import Invoice</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => router.push('/finance/purchase/invoices/new')}
                            className="w-full sm:w-auto h-10 px-4 rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 font-semibold shadow-sm transition-all active:scale-[0.98] flex items-center justify-center gap-2 text-sm cursor-pointer"
                        >
                            <span>+ Add Invoice</span>
                        </button>
                    </div>
                </div>

                {/* TOP KPI CARDS */}
                <div className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 sm:gap-4 xl:grid-cols-4">
                    <div className="group p-5 rounded-xl bg-gradient-to-br from-card via-primary/[0.04] to-primary/[0.11] border border-primary/20 shadow-sm hover:border-primary/40 hover:-translate-y-0.5 transition-all duration-300">
                        <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground">Total Invoices</span>
                            <div className="size-9 rounded-xl bg-primary/10 text-primary border border-primary/20 flex items-center justify-center transition-transform duration-300 group-hover:scale-110 group-hover:rotate-6">
                                <FileText className="size-4" />
                            </div>
                        </div>
                        <p className="text-2xl font-extrabold font-mono tabular-nums text-foreground mt-2">
                            {summaryStats.allCount}
                        </p>
                        <p className="text-xs text-muted-foreground mt-1">
                            {summaryStats.localCount} Local &bull; {summaryStats.importCount} Import
                        </p>
                    </div>

                    <div className="group p-5 rounded-xl bg-gradient-to-br from-card via-primary/[0.04] to-primary/[0.11] border border-primary/20 shadow-sm hover:border-emerald-500/40 hover:-translate-y-0.5 transition-all duration-300">
                        <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground">Total Purchase Value</span>
                            <div className="size-9 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 flex items-center justify-center transition-transform duration-300 group-hover:scale-110 group-hover:rotate-6">
                                <DollarSign className="size-4" />
                            </div>
                        </div>
                        <p className="text-2xl font-extrabold font-mono tabular-nums text-emerald-600 dark:text-emerald-400 mt-2 truncate">
                            Rs. {summaryStats.allAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </p>
                        <p className="text-xs text-muted-foreground mt-1">Across all posted bills</p>
                    </div>

                    <div className="group p-5 rounded-xl bg-gradient-to-br from-card via-primary/[0.04] to-primary/[0.11] border border-primary/20 shadow-sm hover:border-amber-500/40 hover:-translate-y-0.5 transition-all duration-300">
                        <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground">Filtered Bills</span>
                            <div className="size-9 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 flex items-center justify-center transition-transform duration-300 group-hover:scale-110 group-hover:rotate-6">
                                <Filter className="size-4" />
                            </div>
                        </div>
                        <p className="text-2xl font-extrabold font-mono tabular-nums text-foreground mt-2">
                            {summaryStats.filteredCount} <span className="text-sm font-semibold text-muted-foreground">of {summaryStats.allCount}</span>
                        </p>
                        <p className="text-xs text-muted-foreground font-mono mt-1">
                            Qty: {summaryStats.filteredQty.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                        </p>
                    </div>

                    <div className="group p-5 rounded-xl bg-gradient-to-br from-card via-primary/[0.06] to-primary/[0.14] border border-primary/30 shadow-sm hover:border-primary/50 hover:-translate-y-0.5 transition-all duration-300">
                        <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-primary">Filtered Total Amount</span>
                            <div className="size-9 rounded-xl bg-primary/15 text-primary border border-primary/25 flex items-center justify-center transition-transform duration-300 group-hover:scale-110 group-hover:rotate-6">
                                <Package className="size-4" />
                            </div>
                        </div>
                        <p className="text-2xl font-extrabold font-mono tabular-nums text-foreground mt-2 truncate">
                            Rs. {summaryStats.filteredAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </p>
                        <p className="text-xs text-muted-foreground font-mono mt-1">
                            Tax: Rs. {summaryStats.filteredTax.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </p>
                    </div>
                </div>

                {/* SEARCH & DATE FILTER BAR */}
                <div className="bg-card border border-border rounded-2xl p-4 sm:p-5 shadow-sm space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end">
                        <div className="sm:col-span-2 lg:col-span-4">
                            <label className="text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground block mb-1.5">Search</label>
                            <div className="relative">
                                <Search className="size-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                                <input
                                    type="text"
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    placeholder="Inv #, Voucher #, Supplier, Product, HS Code..."
                                    className="w-full h-10 pl-9 pr-8 bg-background/60 border border-border rounded-xl text-xs font-medium text-foreground placeholder:text-muted-foreground outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary"
                                />
                                {searchQuery && (
                                    <button
                                        type="button"
                                        onClick={() => setSearchQuery("")}
                                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                                    >
                                        <X className="size-3.5" />
                                    </button>
                                )}
                            </div>
                        </div>

                        <div className="lg:col-span-2">
                            <label className="text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground flex items-center gap-1 mb-1.5">
                                <Calendar className="size-3" /> From Date
                            </label>
                            <input
                                type="date"
                                value={startDate}
                                onChange={(e) => setStartDate(e.target.value)}
                                className="w-full h-10 px-3 bg-background/60 border border-border rounded-xl text-xs font-mono font-semibold text-foreground outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary"
                            />
                        </div>

                        <div className="lg:col-span-2">
                            <label className="text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground flex items-center gap-1 mb-1.5">
                                <Calendar className="size-3" /> To Date
                            </label>
                            <input
                                type="date"
                                value={endDate}
                                onChange={(e) => setEndDate(e.target.value)}
                                className="w-full h-10 px-3 bg-background/60 border border-border rounded-xl text-xs font-mono font-semibold text-foreground outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary"
                            />
                        </div>

                        <div className="lg:col-span-2">
                            <label className="text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground block mb-1.5">Supplier</label>
                            <select
                                value={supplierFilter}
                                onChange={(e) => setSupplierFilter(e.target.value)}
                                className="w-full h-10 px-3 bg-background/60 border border-border rounded-xl text-xs font-semibold text-foreground outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary"
                            >
                                <option value="ALL">All Suppliers</option>
                                {uniqueSuppliers.map((name) => (
                                    <option key={name} value={name}>{name}</option>
                                ))}
                            </select>
                        </div>

                        <div className="lg:col-span-1">
                            <label className="text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground block mb-1.5">Type</label>
                            <select
                                value={typeFilter}
                                onChange={(e) => setTypeFilter(e.target.value as any)}
                                className="w-full h-10 px-2.5 bg-background/60 border border-border rounded-xl text-xs font-semibold text-foreground outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary"
                            >
                                <option value="ALL">All</option>
                                <option value="LOCAL">Local</option>
                                <option value="IMPORT">Import</option>
                            </select>
                        </div>

                        <div className="lg:col-span-1">
                            <label className="text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground block mb-1.5">Rows</label>
                            <select
                                value={pageSize}
                                onChange={(e) => setPageSize(Number(e.target.value))}
                                className="w-full h-10 px-2.5 bg-background/60 border border-border rounded-xl text-xs font-mono font-semibold text-foreground outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary"
                            >
                                <option value={15}>15</option>
                                <option value={25}>25</option>
                                <option value={50}>50</option>
                                <option value={100}>100</option>
                                <option value={0}>All</option>
                            </select>
                        </div>
                    </div>

                    {/* FILTERED TOTALS STRIP */}
                    <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-border/60 text-xs">
                        <div className="flex flex-wrap items-center gap-3">
                            <span className="font-semibold text-muted-foreground">
                                Showing <strong className="text-foreground font-mono">{paginatedInvoices.length}</strong> of{" "}
                                <strong className="text-foreground font-mono">{filteredInvoices.length}</strong> filtered
                            </span>
                            <span className="text-border">|</span>
                            <span className="font-semibold text-muted-foreground">
                                Filtered Qty: <strong className="text-amber-600 dark:text-amber-400 font-mono">{summaryStats.filteredQty.toLocaleString(undefined, { maximumFractionDigits: 2 })}</strong>
                            </span>
                            <span className="text-border">|</span>
                            <span className="font-semibold text-muted-foreground">
                                Filtered Total: <strong className="text-emerald-600 dark:text-emerald-400 font-mono">Rs. {summaryStats.filteredAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong>
                            </span>
                        </div>

                        {hasActiveFilters && (
                            <button
                                type="button"
                                onClick={clearFilters}
                                className="px-3 py-1 rounded-lg bg-destructive/10 text-destructive border border-destructive/25 font-semibold flex items-center gap-1 hover:bg-destructive/15 transition-colors cursor-pointer"
                            >
                                <RotateCcw className="size-3" /> Clear Filters
                            </button>
                        )}
                    </div>
                </div>

                {selectedIds.size > 0 && (
                    <div className="p-3.5 rounded-xl bg-destructive/10 border border-destructive/30 flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-2 text-sm font-bold text-destructive">
                            <CheckSquare className="size-4" />
                            <span>{selectedIds.size} invoice(s) selected</span>
                        </div>
                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                onClick={() => setSelectedIds(new Set())}
                                disabled={bulkDeleting}
                                className="px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-card text-foreground border border-border hover:bg-muted/40 transition-colors flex items-center gap-1 cursor-pointer"
                            >
                                <X className="size-3.5" /> Clear
                            </button>
                            <button
                                type="button"
                                onClick={handleBulkDelete}
                                disabled={bulkDeleting}
                                className="px-4 py-1.5 rounded-xl text-xs font-bold bg-destructive hover:bg-destructive/90 text-white shadow-sm transition-colors flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                            >
                                <Trash2 className="size-3.5" /> {bulkDeleting ? "Deleting..." : `Delete Selected (${selectedIds.size})`}
                            </button>
                        </div>
                    </div>
                )}

                <DataTable
                    data={paginatedInvoices}
                    columns={columns}
                    isLoading={loading}
                    hideSearch={true}
                    renderMobileCard={(row) => {
                        const sName = row.supplier?.name || row.Supplier?.name || row.beneficiaryName || "Unknown";
                        return (
                            <div className="p-4 rounded-xl border border-border bg-card space-y-2.5 shadow-sm">
                                <div className="flex items-start justify-between gap-2">
                                    <div className="min-w-0">
                                        <div className="font-mono font-bold text-sm text-foreground truncate">{row.invoiceNo}</div>
                                        <div className="text-xs text-muted-foreground truncate">{sName}</div>
                                    </div>
                                    <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase border shrink-0 ${
                                        row.isImport
                                            ? 'bg-sky-500/10 text-sky-600 dark:text-sky-400 border-sky-500/20'
                                            : 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20'
                                    }`}>
                                        {row.isImport ? (row.status === 'DRAFT' ? 'IMPORT DRAFT' : 'IMPORT') : 'LOCAL'}
                                    </span>
                                </div>
                                <div className="flex items-center justify-between pt-2 border-t border-border/60">
                                    <div>
                                        <div className="text-[11px] font-mono text-muted-foreground">{format(new Date(row.date), "dd/MM/yyyy")}</div>
                                        <div className="text-sm font-mono font-extrabold tabular-nums text-foreground">
                                            Rs. {Number(row.totalAmount || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-1">
                                        <button type="button" onClick={() => router.push(`/finance/purchase/invoices/${row.id}`)} className="p-2 text-muted-foreground hover:text-primary rounded-lg"><Eye size={16} /></button>
                                        <button type="button" onClick={() => router.push(row.isImport ? `/finance/purchase/invoices/import?id=${row.id}` : `/finance/purchase/invoices/${row.id}/edit`)} className="p-2 text-muted-foreground hover:text-primary rounded-lg"><Edit2 size={16} /></button>
                                        <button type="button" onClick={() => handleDelete(row.id)} className="p-2 text-muted-foreground hover:text-destructive rounded-lg"><Trash2 size={16} /></button>
                                    </div>
                                </div>
                            </div>
                        );
                    }}
                    footer={paginatedInvoices.length > 0 ? (
                        <tr>
                            <td colSpan={5} className="px-4 sm:px-5 py-3 text-xs uppercase tracking-wider text-muted-foreground">
                                Filtered Total ({filteredInvoices.length} Bills &bull; Qty: {summaryStats.filteredQty.toLocaleString(undefined, { maximumFractionDigits: 2 })})
                            </td>
                            <td className="px-4 sm:px-5 py-3 text-right font-mono tabular-nums text-foreground whitespace-nowrap">
                                Rs. {summaryStats.filteredAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </td>
                            <td colSpan={2} />
                        </tr>
                    ) : undefined}
                    pagination={
                        totalPages > 1
                            ? {
                                  currentPage: safePage,
                                  totalPages,
                                  onPageChange: (p) => setCurrentPage(p)
                              }
                            : undefined
                    }
                />
            </div>
        </MainLayout>
    );
}
