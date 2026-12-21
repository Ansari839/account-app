"use client";

import React, { useState, useEffect } from 'react';
import MainLayout from '@/components/MainLayout';
import { authenticatedFetch } from '@/lib/api-client';
import DataTable, { Column } from '@/components/DataTable';
import { useRouter } from 'next/navigation';
import { format } from 'date-fns';
import { Plus, Eye, Edit2, Trash2, ClipboardList, Coins } from 'lucide-react';

export default function PurchaseOrdersPage() {
    const router = useRouter();
    const [orders, setOrders] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetchOrders();
    }, []);

    const fetchOrders = async () => {
        setLoading(true);
        try {
            const res = await authenticatedFetch('/api/finance/purchase/orders');
            const json = await res.json();
            if (json.success) setOrders(json.data);
        } catch (e) { console.error(e); }
        setLoading(false);
    };

    const handleDelete = async (id: string) => {
        if (!confirm('Are you sure you want to delete this PO?')) return;
        const res = await authenticatedFetch(`/api/finance/purchase/orders/${id}`, { method: 'DELETE' });
        if (res.ok) fetchOrders();
        else {
            const json = await res.json();
            alert(json.error || "Failed to delete");
        }
    };

    const totalOrderAmount = orders.reduce((s, o) => s + Number(o.totalAmount || 0), 0);

    const columns: Column<any>[] = [
        {
            header: 'PO #',
            accessor: (row) => (
                <button
                    type="button"
                    onClick={() => router.push(`/finance/purchase/orders/${row.id}`)}
                    className="font-mono font-bold text-primary hover:underline cursor-pointer"
                >
                    {row.poNo}
                </button>
            )
        },
        { header: 'Date', accessor: (row) => <span className="font-mono text-xs text-muted-foreground">{format(new Date(row.date), 'dd/MM/yyyy')}</span> },
        { header: 'Supplier', accessor: (row) => <span className="font-semibold text-foreground">{row.supplier?.name || '-'}</span> },
        { header: 'Amount', accessor: (row) => <span className="font-mono font-bold tabular-nums text-foreground">Rs. {Number(row.totalAmount || 0).toLocaleString()}</span>, className: 'text-right' },
        {
            header: 'Status',
            accessor: (row) => (
                <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${
                    row.status === 'CLOSED'
                        ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/25'
                        : row.status === 'OPEN'
                            ? 'bg-primary/10 text-primary border-primary/25'
                            : 'bg-muted text-muted-foreground border-border'
                }`}>
                    {row.status}
                </span>
            )
        },
        {
            header: 'Progress',
            accessor: (row) => {
                const totalQty = row.items.reduce((sum: number, it: any) => sum + Number(it.qty), 0);
                const recQty = row.items.reduce((sum: number, it: any) => sum + Number(it.receivedQty || 0), 0);
                const invQty = row.items.reduce((sum: number, it: any) => sum + Number(it.invoicedQty || 0), 0);

                const recPerc = totalQty > 0 ? Math.round((recQty / totalQty) * 100) : 0;
                const invPerc = totalQty > 0 ? Math.round((invQty / totalQty) * 100) : 0;

                return (
                    <div className="flex flex-col gap-1.5 w-24">
                        <div className="flex flex-col gap-0.5">
                            <div className="flex justify-between text-[9px] font-mono uppercase font-bold text-muted-foreground">
                                <span>Rec</span>
                                <span>{recPerc}%</span>
                            </div>
                            <div className="h-1.5 w-full bg-muted rounded-full overflow-hidden">
                                <div className="h-full bg-emerald-500 transition-all" style={{ width: `${recPerc}%` }}></div>
                            </div>
                        </div>
                        <div className="flex flex-col gap-0.5">
                            <div className="flex justify-between text-[9px] font-mono uppercase font-bold text-muted-foreground">
                                <span>Inv</span>
                                <span>{invPerc}%</span>
                            </div>
                            <div className="h-1.5 w-full bg-muted rounded-full overflow-hidden">
                                <div className="h-full bg-primary transition-all" style={{ width: `${invPerc}%` }}></div>
                            </div>
                        </div>
                    </div>
                );
            }
        },
        {
            header: 'Actions',
            className: 'text-right',
            accessor: (row) => (
                <div className="flex justify-end gap-1">
                    <button type="button" onClick={() => router.push(`/finance/purchase/orders/${row.id}`)} className="p-2 text-muted-foreground hover:text-primary hover:bg-primary/10 rounded-lg transition-colors cursor-pointer" title="View Detail">
                        <Eye className="size-4" />
                    </button>
                    <button type="button" onClick={() => router.push(`/finance/purchase/orders/${row.id}/edit`)} className="p-2 text-muted-foreground hover:text-amber-500 hover:bg-amber-500/10 rounded-lg transition-colors cursor-pointer" title="Edit">
                        <Edit2 className="size-4" />
                    </button>
                    <button type="button" onClick={() => handleDelete(row.id)} className="p-2 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-lg transition-colors cursor-pointer" title="Delete">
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
                            Procurement Orders
                        </span>
                        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
                            Purchase Orders
                        </h1>
                        <p className="text-xs sm:text-sm text-muted-foreground">Create and manage orders to suppliers.</p>
                    </div>
                    <button
                        type="button"
                        onClick={() => router.push('/finance/purchase/orders/new')}
                        className="w-full sm:w-auto h-10 px-4 bg-primary text-primary-foreground hover:bg-primary/90 rounded-xl font-semibold text-sm shadow-sm flex items-center justify-center gap-2 transition-all active:scale-[0.98] cursor-pointer shrink-0"
                    >
                        <Plus className="size-4" strokeWidth={2.5} />
                        <span>New Order</span>
                    </button>
                </div>

                <div className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 sm:gap-4">
                    <div className="group p-4 sm:p-5 rounded-xl border border-primary/20 bg-gradient-to-br from-card via-primary/[0.04] to-primary/[0.11] flex items-center justify-between shadow-sm">
                        <div>
                            <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">Total Purchase Orders</p>
                            <p className="text-2xl font-extrabold font-mono tabular-nums text-foreground mt-0.5">{orders.length}</p>
                        </div>
                        <div className="size-10 rounded-xl bg-primary/10 text-primary border border-primary/20 flex items-center justify-center transition-transform duration-300 group-hover:scale-110 group-hover:rotate-6">
                            <ClipboardList className="size-5" />
                        </div>
                    </div>
                    <div className="group p-4 sm:p-5 rounded-xl border border-primary/20 bg-gradient-to-br from-card via-primary/[0.04] to-primary/[0.11] flex items-center justify-between shadow-sm">
                        <div className="min-w-0">
                            <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">Total Order Value</p>
                            <p className="text-2xl font-extrabold font-mono tabular-nums text-foreground mt-0.5 truncate">Rs. {totalOrderAmount.toLocaleString()}</p>
                        </div>
                        <div className="size-10 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 flex items-center justify-center shrink-0 transition-transform duration-300 group-hover:scale-110 group-hover:rotate-6">
                            <Coins className="size-5" />
                        </div>
                    </div>
                </div>

                <DataTable
                    data={orders}
                    columns={columns}
                    isLoading={loading}
                    searchPlaceholder="Search PO #, supplier, status..."
                    renderMobileCard={(row) => (
                        <div className="p-4 rounded-xl border border-border bg-card space-y-2.5 shadow-sm">
                            <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                    <div className="font-mono font-bold text-sm text-primary">{row.poNo}</div>
                                    <div className="text-xs text-muted-foreground truncate">{row.supplier?.name || '-'}</div>
                                </div>
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-primary/10 text-primary border border-primary/25 shrink-0">{row.status}</span>
                            </div>
                            <div className="flex items-center justify-between pt-2 border-t border-border/60">
                                <div>
                                    <div className="text-[11px] font-mono text-muted-foreground">{format(new Date(row.date), 'dd/MM/yyyy')}</div>
                                    <div className="text-sm font-mono font-extrabold text-foreground">Rs. {Number(row.totalAmount || 0).toLocaleString()}</div>
                                </div>
                                <div className="flex gap-1">
                                    <button type="button" onClick={() => router.push(`/finance/purchase/orders/${row.id}`)} className="p-2 text-muted-foreground hover:text-primary rounded-lg"><Eye className="size-4" /></button>
                                    <button type="button" onClick={() => router.push(`/finance/purchase/orders/${row.id}/edit`)} className="p-2 text-muted-foreground hover:text-amber-500 rounded-lg"><Edit2 className="size-4" /></button>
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
