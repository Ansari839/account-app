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
            {/* HEADER */}
            <div className="flex flex-wrap justify-between items-center gap-4 mb-6">
                <div>
                    <h2 className="text-2xl font-black text-slate-800 dark:text-white uppercase tracking-tight">
                        Purchase Invoices
                    </h2>
                    <p className="text-slate-500 text-sm">
                        Manage bills to be paid to suppliers.
                    </p>
                </div>
                <div className="flex gap-3">
                    <button
                        onClick={() => router.push('/finance/purchase/invoices/import')}
                        className="bg-fuchsia-600 text-white px-5 py-2.5 rounded-xl font-bold shadow-lg shadow-fuchsia-500/20 hover:bg-fuchsia-700 transition-all flex items-center gap-2 text-sm"
                    >
                        <span className="text-lg">+</span> Add Import Invoice
                    </button>
                    <button
                        onClick={() => router.push('/finance/purchase/invoices/new')}
                        className="bg-indigo-600 text-white px-5 py-2.5 rounded-xl font-bold shadow-lg shadow-indigo-500/20 hover:bg-indigo-700 transition-all flex items-center gap-2 text-sm"
                    >
                        <span className="text-lg">+</span> Add Invoice
                    </button>
                </div>
            </div>

            {/* TOP KPI CARDS */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
                <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
                    <div className="flex items-center justify-between">
                        <span className="text-[11px] font-black uppercase tracking-widest text-slate-400">Total Invoices</span>
                        <FileText size={16} className="text-indigo-500" />
                    </div>
                    <p className="text-2xl font-black font-mono text-slate-900 dark:text-white mt-1.5">
                        {summaryStats.allCount}
                    </p>
                    <p className="text-xs text-slate-400 mt-1">
                        {summaryStats.localCount} Local • {summaryStats.importCount} Import
                    </p>
                </div>

                <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
                    <div className="flex items-center justify-between">
                        <span className="text-[11px] font-black uppercase tracking-widest text-slate-400">Total Purchase Value</span>
                        <DollarSign size={16} className="text-emerald-500" />
                    </div>
                    <p className="text-2xl font-black font-mono text-emerald-600 dark:text-emerald-400 mt-1.5">
                        Rs. {summaryStats.allAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </p>
                    <p className="text-xs text-slate-400 mt-1">Across all posted bills</p>
                </div>

                <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
                    <div className="flex items-center justify-between">
                        <span className="text-[11px] font-black uppercase tracking-widest text-slate-400">Filtered Bills</span>
                        <Filter size={16} className="text-amber-500" />
                    </div>
                    <p className="text-2xl font-black font-mono text-slate-900 dark:text-white mt-1.5">
                        {summaryStats.filteredCount} <span className="text-sm font-semibold text-slate-400">of {summaryStats.allCount}</span>
                    </p>
                    <p className="text-xs text-slate-400 mt-1">
                        Qty: {summaryStats.filteredQty.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                    </p>
                </div>

                <div className="p-5 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-500/30 shadow-sm">
                    <div className="flex items-center justify-between">
                        <span className="text-[11px] font-black uppercase tracking-widest text-indigo-600 dark:text-indigo-400">Filtered Total Amount</span>
                        <Package size={16} className="text-indigo-500" />
                    </div>
                    <p className="text-2xl font-black font-mono text-indigo-700 dark:text-indigo-300 mt-1.5">
                        Rs. {summaryStats.filteredAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </p>
                    <p className="text-xs text-indigo-500/80 dark:text-indigo-400/80 mt-1">
                        Tax: Rs. {summaryStats.filteredTax.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </p>
                </div>
            </div>

            {/* SEARCH & DATE FILTER BAR */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 mb-4 shadow-sm space-y-3">
                <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                    <div className="md:col-span-4">
                        <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 block mb-1">Search</label>
                        <div className="relative">
                            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                            <input
                                type="text"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder="Inv #, Voucher #, Supplier, Product, HS Code..."
                                className="w-full pl-9 pr-8 py-2 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold outline-none focus:ring-2 focus:ring-indigo-500"
                            />
                            {searchQuery && (
                                <button
                                    type="button"
                                    onClick={() => setSearchQuery("")}
                                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                                >
                                    <X size={14} />
                                </button>
                            )}
                        </div>
                    </div>

                    <div className="md:col-span-2">
                        <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 flex items-center gap-1 mb-1">
                            <Calendar size={11} /> From Date
                        </label>
                        <input
                            type="date"
                            value={startDate}
                            onChange={(e) => setStartDate(e.target.value)}
                            className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono font-bold outline-none focus:ring-2 focus:ring-indigo-500"
                        />
                    </div>

                    <div className="md:col-span-2">
                        <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 flex items-center gap-1 mb-1">
                            <Calendar size={11} /> To Date
                        </label>
                        <input
                            type="date"
                            value={endDate}
                            onChange={(e) => setEndDate(e.target.value)}
                            className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono font-bold outline-none focus:ring-2 focus:ring-indigo-500"
                        />
                    </div>

                    <div className="md:col-span-2">
                        <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 block mb-1">Supplier</label>
                        <select
                            value={supplierFilter}
                            onChange={(e) => setSupplierFilter(e.target.value)}
                            className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold outline-none focus:ring-2 focus:ring-indigo-500"
                        >
                            <option value="ALL">All Suppliers</option>
                            {uniqueSuppliers.map((name) => (
                                <option key={name} value={name}>{name}</option>
                            ))}
                        </select>
                    </div>

                    <div className="md:col-span-1">
                        <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 block mb-1">Type</label>
                        <select
                            value={typeFilter}
                            onChange={(e) => setTypeFilter(e.target.value as any)}
                            className="w-full px-2.5 py-2 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold outline-none focus:ring-2 focus:ring-indigo-500"
                        >
                            <option value="ALL">All</option>
                            <option value="LOCAL">Local</option>
                            <option value="IMPORT">Import</option>
                        </select>
                    </div>

                    <div className="md:col-span-1">
                        <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 block mb-1">Rows</label>
                        <select
                            value={pageSize}
                            onChange={(e) => setPageSize(Number(e.target.value))}
                            className="w-full px-2.5 py-2 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold outline-none focus:ring-2 focus:ring-indigo-500"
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
                <div className="flex flex-wrap items-center justify-between gap-3 pt-2.5 border-t border-slate-100 dark:border-slate-800 text-xs">
                    <div className="flex flex-wrap items-center gap-3">
                        <span className="font-bold text-slate-500 dark:text-slate-400">
                            Showing <strong className="text-slate-900 dark:text-white font-mono">{paginatedInvoices.length}</strong> of{" "}
                            <strong className="text-slate-900 dark:text-white font-mono">{filteredInvoices.length}</strong> filtered
                        </span>
                        <span className="text-slate-300 dark:text-slate-700">|</span>
                        <span className="font-bold text-slate-500 dark:text-slate-400">
                            Filtered Qty: <strong className="text-amber-600 dark:text-amber-400 font-mono">{summaryStats.filteredQty.toLocaleString(undefined, { maximumFractionDigits: 2 })}</strong>
                        </span>
                        <span className="text-slate-300 dark:text-slate-700">|</span>
                        <span className="font-bold text-slate-500 dark:text-slate-400">
                            Filtered Total: <strong className="text-emerald-600 dark:text-emerald-400 font-mono">Rs. {summaryStats.filteredAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong>
                        </span>
                    </div>

                    {hasActiveFilters && (
                        <button
                            type="button"
                            onClick={clearFilters}
                            className="px-3 py-1 rounded-lg bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-500/20 font-bold flex items-center gap-1 hover:bg-rose-100 transition-colors"
                        >
                            <RotateCcw size={12} /> Clear Filters
                        </button>
                    )}
                </div>
            </div>

            {selectedIds.size > 0 && (
                <div className="mb-4 p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-500/30 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2 text-sm font-bold text-rose-700 dark:text-rose-300">
                        <CheckSquare size={18} />
                        <span>{selectedIds.size} invoice(s) selected</span>
                    </div>
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={() => setSelectedIds(new Set())}
                            disabled={bulkDeleting}
                            className="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 transition-colors flex items-center gap-1"
                        >
                            <X size={14} /> Clear
                        </button>
                        <button
                            type="button"
                            onClick={handleBulkDelete}
                            disabled={bulkDeleting}
                            className="px-4 py-1.5 rounded-xl text-xs font-black bg-rose-600 hover:bg-rose-700 text-white shadow-sm transition-colors flex items-center gap-1.5 disabled:opacity-50"
                        >
                            <Trash2 size={14} /> {bulkDeleting ? "Deleting..." : `Delete Selected (${selectedIds.size})`}
                        </button>
                    </div>
                </div>
            )}

            <DataTable
                data={paginatedInvoices}
                columns={columns}
                isLoading={loading}
                hideSearch={true}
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
        </MainLayout>
    );
}
