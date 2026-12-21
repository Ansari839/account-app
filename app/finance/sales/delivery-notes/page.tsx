"use client";

import React, { useState, useEffect } from "react";
import MainLayout from "@/components/MainLayout";
import { authenticatedFetch } from "@/lib/api-client";
import DataTable, { Column } from "@/components/DataTable";
import { format } from "date-fns";
import { useRouter } from "next/navigation";
import { Eye, Trash2, Plus, Truck, CheckCircle2 } from "lucide-react";

export default function DeliveryNotesPage() {
    const router = useRouter();
    const [dns, setDns] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetchDNS();
    }, []);

    const fetchDNS = async () => {
        setLoading(true);
        try {
            const res = await authenticatedFetch("/api/finance/sales/delivery-notes");
            const json = await res.json();
            if (json.success) setDns(json.data);
        } catch (e) {
            console.error(e);
        }
        setLoading(false);
    };

    const handleDelete = async (id: string) => {
        if (!confirm("Are you sure you want to delete this delivery note? Stock will be reverted.")) return;

        try {
            const res = await authenticatedFetch(`/api/finance/sales/delivery-notes/${id}`, { method: 'DELETE' });
            if (res.ok) {
                fetchDNS();
            } else {
                const json = await res.json();
                alert(json.error || "Failed to delete delivery note");
            }
        } catch (e) {
            console.error(e);
        }
    };

    const columns: Column<any>[] = [
        { header: "DN #", accessor: (row) => <span className="font-mono font-bold text-primary">{row.doNo}</span> },
        { header: "Date", accessor: (row) => <span className="font-mono text-muted-foreground">{format(new Date(row.date), "dd/MM/yyyy")}</span> },
        { header: "Customer", accessor: (row) => <span className="font-semibold text-foreground">{row.customer?.name}</span> },
        { header: "Ref Order", accessor: (row) => <span className="font-mono text-xs text-muted-foreground">{row.order?.orderNo || "-"}</span> },
        { header: "Warehouse", accessor: (row) => <span className="text-foreground">{row.warehouse?.name}</span> },
        {
            header: "Status",
            accessor: (row) => (
                <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${row.invoices?.length > 0 ? 'bg-primary/10 text-primary border-primary/25' : 'bg-amber-500/10 text-amber-500 border-amber-500/25'}`}>
                    {row.invoices?.length > 0 ? 'INVOICED' : 'PENDING'}
                </span>
            )
        },
        {
            header: "Actions",
            accessor: (row) => (
                <div className="flex gap-1.5">
                    <button
                        onClick={() => router.push(`/finance/sales/delivery-notes/${row.id}`)}
                        className="p-1.5 text-muted-foreground hover:text-primary hover:bg-primary/10 rounded-lg transition-colors cursor-pointer"
                        title="View"
                    >
                        <Eye size={16} />
                    </button>
                    <button
                        onClick={() => handleDelete(row.id)}
                        className="p-1.5 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-lg transition-colors cursor-pointer"
                        title="Delete"
                    >
                        <Trash2 size={16} />
                    </button>
                </div>
            )
        }
    ];

    const invoicedCount = dns.filter(d => d.invoices?.length > 0).length;

    return (
        <MainLayout>
            <div className="w-full max-w-[1600px] mx-auto space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                    <div>
                        <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-primary">Warehouse Dispatch</span>
                        <h1 className="text-2xl sm:text-3xl font-extrabold text-foreground tracking-tight">Delivery Notes</h1>
                        <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">Manage goods dispatch and stock delivery.</p>
                    </div>
                    <button
                        onClick={() => router.push('/finance/sales/delivery-notes/new')}
                        className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-primary hover:bg-primary/90 text-primary-foreground px-5 py-2.5 rounded-xl font-semibold text-sm shadow-sm transition-all cursor-pointer"
                    >
                        <Plus size={16} /> New Delivery Note
                    </button>
                </div>

                <div className="grid grid-cols-1 min-[480px]:grid-cols-2 gap-4">
                    <div className="group bg-gradient-to-br from-card via-primary/[0.04] to-primary/[0.10] border border-primary/20 rounded-xl p-4 sm:p-5 flex items-center justify-between">
                        <div>
                            <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Total Delivery Notes</p>
                            <p className="text-2xl font-extrabold font-mono tabular-nums text-foreground mt-1">{dns.length}</p>
                        </div>
                        <div className="size-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center transition-transform duration-300 group-hover:scale-110 group-hover:rotate-3">
                            <Truck size={20} />
                        </div>
                    </div>
                    <div className="group bg-gradient-to-br from-card via-primary/[0.04] to-primary/[0.10] border border-primary/20 rounded-xl p-4 sm:p-5 flex items-center justify-between">
                        <div>
                            <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Invoiced / Pending</p>
                            <p className="text-2xl font-extrabold font-mono tabular-nums text-status-posted mt-1">
                                {invoicedCount} <span className="text-sm font-normal text-muted-foreground">/ {dns.length - invoicedCount}</span>
                            </p>
                        </div>
                        <div className="size-10 rounded-xl bg-status-posted/10 text-status-posted flex items-center justify-center transition-transform duration-300 group-hover:scale-110 group-hover:rotate-3">
                            <CheckCircle2 size={20} />
                        </div>
                    </div>
                </div>

                <DataTable
                    data={dns}
                    columns={columns}
                    isLoading={loading}
                    renderMobileCard={(row) => (
                        <div className="p-4 rounded-xl border border-border bg-card space-y-2.5">
                            <div className="flex items-center justify-between gap-2">
                                <span className="font-mono font-bold text-primary text-sm">{row.doNo}</span>
                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${row.invoices?.length > 0 ? 'bg-primary/10 text-primary border-primary/25' : 'bg-amber-500/10 text-amber-500 border-amber-500/25'}`}>
                                    {row.invoices?.length > 0 ? 'INVOICED' : 'PENDING'}
                                </span>
                            </div>
                            <p className="font-semibold text-foreground text-sm truncate">{row.customer?.name}</p>
                            <div className="flex items-center justify-between text-xs text-muted-foreground font-mono">
                                <span>{format(new Date(row.date), "dd/MM/yyyy")}</span>
                                <span>{row.warehouse?.name || '-'}</span>
                            </div>
                            <div className="flex justify-end gap-2 pt-1 border-t border-border/60">
                                <button onClick={() => router.push(`/finance/sales/delivery-notes/${row.id}`)} className="p-1.5 text-muted-foreground hover:text-primary rounded-lg"><Eye size={15} /></button>
                                <button onClick={() => handleDelete(row.id)} className="p-1.5 text-muted-foreground hover:text-destructive rounded-lg"><Trash2 size={15} /></button>
                            </div>
                        </div>
                    )}
                />
            </div>
        </MainLayout>
    );
}
