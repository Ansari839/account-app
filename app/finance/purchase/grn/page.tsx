"use client";

import React, { useState, useEffect } from 'react';
import MainLayout from '@/components/MainLayout';
import { authenticatedFetch } from '@/lib/api-client';
import DataTable, { Column } from '@/components/DataTable';
import { useRouter } from 'next/navigation';
import { format } from 'date-fns';
import { Plus, Eye, Edit2, Trash2, PackageCheck, CheckCircle2 } from 'lucide-react';

export default function GRNPage() {
    const router = useRouter();
    const [grns, setGrns] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetchGRNs();
    }, []);

    const fetchGRNs = async () => {
        setLoading(true);
        try {
            const res = await authenticatedFetch('/api/finance/purchase/grn');
            const json = await res.json();
            if (json.success) setGrns(json.data);
        } catch (e) { console.error(e); }
        setLoading(false);
    };

    const handleDelete = async (id: string) => {
        if (!confirm("Are you sure you want to delete this GRN? This will revert stock and PO fulfillment status.")) return;

        try {
            const res = await authenticatedFetch(`/api/finance/purchase/grn/${id}`, { method: 'DELETE' });
            if (res.ok) {
                fetchGRNs();
            } else {
                const json = await res.json();
                alert(json.error || "Failed to delete GRN");
            }
        } catch (e) {
            console.error(e);
        }
    };

    const billedCount = grns.filter(g => g.invoices?.length > 0).length;

    const columns: Column<any>[] = [
        {
            header: 'GRN #',
            accessor: (row) => (
                <button
                    type="button"
                    onClick={() => router.push(`/finance/purchase/grn/${row.id}`)}
                    className="font-mono font-bold text-primary hover:underline cursor-pointer"
                >
                    {row.grnNo}
                </button>
            )
        },
        { header: 'Date', accessor: (row) => <span className="font-mono text-xs text-muted-foreground">{format(new Date(row.date), 'dd/MM/yyyy')}</span> },
        { header: 'PO #', accessor: (row) => <span className="font-mono text-xs text-muted-foreground">{row.po?.poNo || '-'}</span> },
        { header: 'Supplier', accessor: (row) => <span className="font-semibold text-foreground">{row.supplier?.name || '-'}</span> },
        { header: 'Warehouse', accessor: (row) => <span className="text-muted-foreground">{row.warehouse?.name || '-'}</span> },
        {
            header: 'Status',
            accessor: (row) => row.invoices?.length > 0
                ? <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25">BILLED</span>
                : <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/25">UNBILLED</span>
        },
        {
            header: 'Items Rec.',
            className: 'text-right font-mono',
            accessor: (row) => row.items?.length || 0
        },
        {
            header: 'Actions',
            className: 'text-right',
            accessor: (row) => (
                <div className="flex justify-end gap-1">
                    <button
                        type="button"
                        onClick={() => router.push(`/finance/purchase/grn/${row.id}`)}
                        className="p-2 text-muted-foreground hover:text-primary hover:bg-primary/10 rounded-lg transition-colors cursor-pointer"
                        title="View/Print"
                    >
                        <Eye className="size-4" />
                    </button>
                    <button
                        type="button"
                        onClick={() => router.push(`/finance/purchase/grn/${row.id}/edit`)}
                        className="p-2 text-muted-foreground hover:text-amber-500 hover:bg-amber-500/10 rounded-lg transition-colors cursor-pointer"
                        title="Edit"
                    >
                        <Edit2 className="size-4" />
                    </button>
                    <button
                        type="button"
                        onClick={() => handleDelete(row.id)}
                        className="p-2 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-lg transition-colors cursor-pointer"
                        title="Delete"
                    >
                        <Trash2 className="size-4" />
                    </button>
                </div>
            )
        }
    ];

    return (
        <MainLayout>
            <div className="space-y-6 sm:space-y-7">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                    <div className="space-y-1 min-w-0">
                        <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.12em] text-primary">
                            Warehouse Receiving
                        </span>
                        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
                            Goods Received Notes
                        </h1>
                        <p className="text-xs sm:text-sm text-muted-foreground">Track inventory received against Purchase Orders.</p>
                    </div>
                    <button
                        type="button"
                        onClick={() => router.push('/finance/purchase/grn/new')}
                        className="w-full sm:w-auto h-10 px-4 bg-primary text-primary-foreground hover:bg-primary/90 rounded-xl font-semibold text-sm shadow-sm transition-all active:scale-[0.98] flex items-center justify-center gap-2 cursor-pointer shrink-0"
                    >
                        <Plus className="size-4" strokeWidth={2.5} />
                        <span>New GRN</span>
                    </button>
                </div>

                <div className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 sm:gap-4">
                    <div className="group p-4 sm:p-5 rounded-xl border border-primary/20 bg-gradient-to-br from-card via-primary/[0.04] to-primary/[0.11] flex items-center justify-between shadow-sm">
                        <div>
                            <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">Total GRNs</p>
                            <p className="text-2xl font-extrabold font-mono tabular-nums text-foreground mt-0.5">{grns.length}</p>
                        </div>
                        <div className="size-10 rounded-xl bg-primary/10 text-primary border border-primary/20 flex items-center justify-center transition-transform duration-300 group-hover:scale-110 group-hover:rotate-6">
                            <PackageCheck className="size-5" />
                        </div>
                    </div>
                    <div className="group p-4 sm:p-5 rounded-xl border border-primary/20 bg-gradient-to-br from-card via-primary/[0.04] to-primary/[0.11] flex items-center justify-between shadow-sm">
                        <div>
                            <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">Billed / Unbilled</p>
                            <p className="text-2xl font-extrabold font-mono tabular-nums text-foreground mt-0.5">{billedCount} / {grns.length - billedCount}</p>
                        </div>
                        <div className="size-10 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 flex items-center justify-center transition-transform duration-300 group-hover:scale-110 group-hover:rotate-6">
                            <CheckCircle2 className="size-5" />
                        </div>
                    </div>
                </div>

                <DataTable
                    data={grns}
                    columns={columns}
                    isLoading={loading}
                    searchPlaceholder="Search GRN #, PO #, supplier, warehouse..."
                    renderMobileCard={(row) => (
                        <div className="p-4 rounded-xl border border-border bg-card space-y-2.5 shadow-sm">
                            <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                    <div className="font-mono font-bold text-sm text-primary">{row.grnNo}</div>
                                    <div className="text-xs text-muted-foreground truncate">{row.supplier?.name || '-'} &bull; {row.warehouse?.name || '-'}</div>
                                </div>
                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border shrink-0 ${
                                    row.invoices?.length > 0
                                        ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/25'
                                        : 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/25'
                                }`}>
                                    {row.invoices?.length > 0 ? 'BILLED' : 'UNBILLED'}
                                </span>
                            </div>
                            <div className="flex items-center justify-between pt-2 border-t border-border/60">
                                <div className="text-xs font-mono text-muted-foreground">{format(new Date(row.date), 'dd/MM/yyyy')} &bull; {row.items?.length || 0} items</div>
                                <div className="flex gap-1">
                                    <button type="button" onClick={() => router.push(`/finance/purchase/grn/${row.id}`)} className="p-2 text-muted-foreground hover:text-primary rounded-lg"><Eye className="size-4" /></button>
                                    <button type="button" onClick={() => router.push(`/finance/purchase/grn/${row.id}/edit`)} className="p-2 text-muted-foreground hover:text-amber-500 rounded-lg"><Edit2 className="size-4" /></button>
                                    <button type="button" onClick={() => handleDelete(row.id)} className="p-2 text-muted-foreground hover:text-destructive rounded-lg"><Trash2 className="size-4" /></button>
                                </div>
                            </div>
                        </div>
                    )}
                />
            </div>
        </MainLayout>
    );
}
