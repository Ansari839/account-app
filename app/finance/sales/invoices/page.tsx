"use client";

import React, { useState, useEffect } from "react";
import MainLayout from "@/components/MainLayout";
import { authenticatedFetch } from "@/lib/api-client";
import DataTable, { Column } from "@/components/DataTable";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import { Eye, Pencil, Trash2, Plus, Receipt, Globe, DollarSign } from "lucide-react";

export default function SalesInvoicesPage() {
    const router = useRouter();

    const [invoices, setInvoices] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetchInvoices();
    }, []);

    const fetchInvoices = async () => {
        setLoading(true);
        try {
            const res = await authenticatedFetch("/api/finance/sales/invoices");
            const json = await res.json();
            if (json.success) setInvoices(json.data);
        } catch (e) {
            console.error(e);
        }
        setLoading(false);
    };

    const handleDelete = async (id: string) => {
        if (!confirm("Are you sure you want to delete this invoice? Linked journal entries and stock will be reverted.")) return;

        try {
            const res = await authenticatedFetch(`/api/finance/sales/invoices/${id}`, { method: 'DELETE' });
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

    const columns: Column<any>[] = [
        { header: "Inv #", accessor: (row) => <span className="font-mono font-bold text-primary">{row.invoiceNo}</span> },
        {
            header: "Date",
            accessor: (row) => <span className="font-mono text-muted-foreground">{format(new Date(row.date), "dd/MM/yyyy")}</span>,
        },
        { header: "Customer", accessor: (row) => <span className="font-semibold text-foreground">{row.customer?.name}</span> },
        {
            header: "Amount",
            accessor: (row) => <span className="font-mono tabular-nums font-bold text-foreground">{Number(row.totalAmount || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>,
        },
        {
            header: "Ref",
            accessor: (row) => (
                <span className="font-mono text-xs text-muted-foreground">
                    {row.order ? `SO: ${row.order.orderNo}` : row.do ? `DN: ${row.do.doNo}` : "-"}
                </span>
            ),
        },
        {
            header: "Actions",
            accessor: (row) => (
                <div className="flex gap-1.5">
                    <button
                        onClick={() => router.push(`/finance/sales/invoices/${row.id}`)}
                        className="p-1.5 text-muted-foreground hover:text-primary hover:bg-primary/10 rounded-lg transition-colors cursor-pointer"
                        title="View/Print"
                    >
                        <Eye size={16} />
                    </button>
                    <button
                        onClick={() => router.push(`/finance/sales/invoices/${row.id}/edit`)}
                        className="p-1.5 text-muted-foreground hover:text-amber-500 hover:bg-amber-500/10 rounded-lg transition-colors cursor-pointer"
                        title="Edit"
                    >
                        <Pencil size={16} />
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

    const totalRevenue = invoices.reduce((s, inv) => s + Number(inv.totalAmount || 0), 0);

    return (
        <MainLayout>
            <div className="w-full max-w-[1600px] mx-auto space-y-6">
                {/* HEADER */}
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                    <div>
                        <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-primary">Customer Billing</span>
                        <h1 className="text-2xl sm:text-3xl font-extrabold text-foreground tracking-tight">Sales Invoices</h1>
                        <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
                            Manage billings and receivables from customers.
                        </p>
                    </div>
                    <div className="flex flex-col sm:flex-row gap-2.5 w-full sm:w-auto">
                        <button
                            onClick={() => router.push('/finance/sales/invoices/export')}
                            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-primary/10 hover:bg-primary/15 text-primary border border-primary/25 px-5 py-2.5 rounded-xl font-semibold text-sm transition-all cursor-pointer"
                        >
                            <Globe size={16} /> Add Export Invoice
                        </button>
                        <button
                            onClick={() => router.push('/finance/sales/invoices/new')}
                            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-primary hover:bg-primary/90 text-primary-foreground px-5 py-2.5 rounded-xl font-semibold text-sm shadow-sm transition-all cursor-pointer"
                        >
                            <Plus size={16} /> Add Invoice
                        </button>
                    </div>
                </div>

                <div className="grid grid-cols-1 min-[480px]:grid-cols-2 gap-4">
                    <div className="group bg-gradient-to-br from-card via-primary/[0.04] to-primary/[0.10] border border-primary/20 rounded-xl p-4 sm:p-5 flex items-center justify-between">
                        <div>
                            <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Total Sales Invoices</p>
                            <p className="text-2xl font-extrabold font-mono tabular-nums text-foreground mt-1">{invoices.length}</p>
                        </div>
                        <div className="size-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center transition-transform duration-300 group-hover:scale-110 group-hover:rotate-3">
                            <Receipt size={20} />
                        </div>
                    </div>
                    <div className="group bg-gradient-to-br from-card via-primary/[0.04] to-primary/[0.10] border border-primary/20 rounded-xl p-4 sm:p-5 flex items-center justify-between">
                        <div>
                            <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Total Billed Value</p>
                            <p className="text-2xl font-extrabold font-mono tabular-nums text-status-posted mt-1">
                                {totalRevenue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </p>
                        </div>
                        <div className="size-10 rounded-xl bg-status-posted/10 text-status-posted flex items-center justify-center transition-transform duration-300 group-hover:scale-110 group-hover:rotate-3">
                            <DollarSign size={20} />
                        </div>
                    </div>
                </div>

                <DataTable
                    data={invoices}
                    columns={columns}
                    isLoading={loading}
                    renderMobileCard={(row) => (
                        <div className="p-4 rounded-xl border border-border bg-card space-y-2.5">
                            <div className="flex items-center justify-between gap-2">
                                <span className="font-mono font-bold text-primary text-sm">{row.invoiceNo}</span>
                                <span className="font-mono text-xs text-muted-foreground">{format(new Date(row.date), "dd/MM/yyyy")}</span>
                            </div>
                            <p className="font-semibold text-foreground text-sm truncate">{row.customer?.name}</p>
                            <div className="flex items-center justify-between text-xs font-mono">
                                <span className="text-muted-foreground">{row.order ? `SO: ${row.order.orderNo}` : row.do ? `DN: ${row.do.doNo}` : "-"}</span>
                                <span className="font-bold text-foreground">{Number(row.totalAmount || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                            </div>
                            <div className="flex justify-end gap-2 pt-1 border-t border-border/60">
                                <button onClick={() => router.push(`/finance/sales/invoices/${row.id}`)} className="p-1.5 text-muted-foreground hover:text-primary rounded-lg"><Eye size={15} /></button>
                                <button onClick={() => router.push(`/finance/sales/invoices/${row.id}/edit`)} className="p-1.5 text-muted-foreground hover:text-amber-500 rounded-lg"><Pencil size={15} /></button>
                                <button onClick={() => handleDelete(row.id)} className="p-1.5 text-muted-foreground hover:text-destructive rounded-lg"><Trash2 size={15} /></button>
                            </div>
                        </div>
                    )}
                />
            </div>
        </MainLayout>
    );
}
