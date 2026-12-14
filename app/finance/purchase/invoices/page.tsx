"use client";

import React, { useState, useEffect, useMemo } from "react";
import MainLayout from "@/components/MainLayout";
import { authenticatedFetch } from "@/lib/api-client";
import DataTable, { Column } from "@/components/DataTable";
import Combobox from "@/components/Combobox";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import { Eye, Edit2, Trash2, ArrowUpDown, ArrowUp, ArrowDown, CheckSquare, X } from "lucide-react";

export default function PurchaseInvoicesPage() {
    const router = useRouter();

    const [invoices, setInvoices] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
    const [bulkDeleting, setBulkDeleting] = useState(false);
    const [dateSort, setDateSort] = useState<"desc" | "asc">("desc");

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

    const sortedInvoices = useMemo(() => {
        return [...invoices].sort((a, b) => {
            const tA = new Date(a.date).getTime();
            const tB = new Date(b.date).getTime();
            if (tA !== tB) return dateSort === "desc" ? tB - tA : tA - tB;
            return String(b.invoiceNo || "").localeCompare(String(a.invoiceNo || ""), undefined, { numeric: true });
        });
    }, [invoices, dateSort]);

    const allSelected = sortedInvoices.length > 0 && selectedIds.size === sortedInvoices.length;

    const toggleSelectAll = () => {
        if (allSelected) {
            setSelectedIds(new Set());
        } else {
            setSelectedIds(new Set(sortedInvoices.map((inv) => inv.id)));
        }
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
                    checked={allSelected}
                    onChange={toggleSelectAll}
                    aria-label="Select all invoices"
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
            accessor: (row) => Number(row.totalAmount || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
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
            <div className="flex justify-between items-center mb-6">
                <div>
                    <h2 className="text-2xl font-black text-slate-800 dark:text-white uppercase tracking-tight">
                        Purchase Invoices
                    </h2>
                    <p className="text-slate-500">
                        Manage bills to be paid to suppliers.
                    </p>
                </div>
                <div className="flex gap-3">
                    <button
                        onClick={() => router.push('/finance/purchase/invoices/import')}
                        className="bg-fuchsia-600 text-white px-6 py-2 rounded-xl font-bold shadow-lg shadow-fuchsia-500/20 hover:bg-fuchsia-700 transition-all flex items-center gap-2"
                    >
                        <span className="text-xl">+</span> Add Import Invoice
                    </button>
                    <button
                        onClick={() => router.push('/finance/purchase/invoices/new')}
                        className="bg-indigo-600 text-white px-6 py-2 rounded-xl font-bold shadow-lg shadow-indigo-500/20 hover:bg-indigo-700 transition-all flex items-center gap-2"
                    >
                        <span className="text-xl">+</span> Add Invoice
                    </button>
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

            <DataTable data={sortedInvoices} columns={columns} isLoading={loading} />

            {/* Modals removed, use dedicated page /new or /edit */}
        </MainLayout>
    );
}
