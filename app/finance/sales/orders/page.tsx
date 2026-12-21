"use client";

import React, { useState, useEffect } from "react";
import MainLayout from "@/components/MainLayout";
import { authenticatedFetch } from "@/lib/api-client";
import DataTable, { Column } from "@/components/DataTable";
import { format } from "date-fns";
import { useRouter } from "next/navigation";
import { Eye, Pencil, Trash2, Plus, ShoppingBag, DollarSign } from "lucide-react";

export default function SalesOrdersPage() {
    const router = useRouter();
    const [orders, setOrders] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetchOrders();
    }, []);

    const fetchOrders = async () => {
        setLoading(true);
        try {
            const res = await authenticatedFetch("/api/finance/sales/orders");
            const json = await res.json();
            if (json.success) setOrders(json.data);
        } catch (e) {
            console.error(e);
        }
        setLoading(false);
    };

    const handleDelete = async (id: string) => {
        if (!confirm("Are you sure you want to delete this sales order?")) return;

        try {
            const res = await authenticatedFetch(`/api/finance/sales/orders/${id}`, { method: 'DELETE' });
            if (res.ok) {
                fetchOrders();
            } else {
                const json = await res.json();
                alert(json.error || "Failed to delete order");
            }
        } catch (e) {
            console.error(e);
        }
    };

    const columns: Column<any>[] = [
        { header: "Order #", accessor: (row) => <span className="font-mono font-bold text-primary">{row.orderNo}</span> },
        { header: "Date", accessor: (row) => <span className="font-mono text-muted-foreground">{format(new Date(row.date), "dd/MM/yyyy")}</span> },
        { header: "Customer", accessor: (row) => <span className="font-semibold text-foreground">{row.customer?.name}</span> },
        { header: "Amount", accessor: (row) => <span className="font-mono tabular-nums font-bold text-foreground">{Number(row.totalAmount || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span> },
        {
            header: "Status",
            accessor: (row) => (
                <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${row.status === 'CLOSED' ? 'bg-muted text-muted-foreground border-border' : 'bg-status-posted/10 text-status-posted border-status-posted/25'}`}>
                    {row.status || 'OPEN'}
                </span>
            )
        },
        {
            header: 'Progress',
            accessor: (row) => {
                const totalQty = row.items.reduce((sum: number, it: any) => sum + Number(it.qty), 0);
                const fulQty = row.items.reduce((sum: number, it: any) => sum + Number(it.fulfilledQty || 0), 0);
                const invQty = row.items.reduce((sum: number, it: any) => sum + Number(it.invoicedQty || 0), 0);

                const fulPerc = totalQty > 0 ? Math.round((fulQty / totalQty) * 100) : 0;
                const invPerc = totalQty > 0 ? Math.round((invQty / totalQty) * 100) : 0;

                return (
                    <div className="flex flex-col gap-1.5 w-24">
                        <div className="flex flex-col gap-0.5">
                            <div className="flex justify-between text-[9px] uppercase font-bold text-muted-foreground">
                                <span>Del</span>
                                <span className="font-mono">{fulPerc}%</span>
                            </div>
                            <div className="h-1.5 w-full bg-muted rounded-full overflow-hidden">
                                <div className="h-full bg-status-posted transition-all" style={{ width: `${fulPerc}%` }}></div>
                            </div>
                        </div>
                        <div className="flex flex-col gap-0.5">
                            <div className="flex justify-between text-[9px] uppercase font-bold text-muted-foreground">
                                <span>Inv</span>
                                <span className="font-mono">{invPerc}%</span>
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
            header: "Actions",
            accessor: (row) => (
                <div className="flex gap-1.5">
                    <button
                        onClick={() => router.push(`/finance/sales/orders/${row.id}`)}
                        className="p-1.5 text-muted-foreground hover:text-primary hover:bg-primary/10 rounded-lg transition-colors cursor-pointer"
                        title="View"
                    >
                        <Eye size={16} />
                    </button>
                    <button
                        onClick={() => router.push(`/finance/sales/orders/${row.id}/edit`)}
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

    const totalValue = orders.reduce((s, o) => s + Number(o.totalAmount || 0), 0);

    return (
        <MainLayout>
            <div className="w-full max-w-[1600px] mx-auto space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                    <div>
                        <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-primary">Sales &amp; Dispatch</span>
                        <h1 className="text-2xl sm:text-3xl font-extrabold text-foreground tracking-tight">Sales Orders</h1>
                        <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">Track and manage customer orders.</p>
                    </div>
                    <button
                        onClick={() => router.push('/finance/sales/orders/new')}
                        className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-primary hover:bg-primary/90 text-primary-foreground px-5 py-2.5 rounded-xl font-semibold text-sm shadow-sm transition-all cursor-pointer"
                    >
                        <Plus size={16} /> New Order
                    </button>
                </div>

                <div className="grid grid-cols-1 min-[480px]:grid-cols-2 gap-4">
                    <div className="group bg-gradient-to-br from-card via-primary/[0.04] to-primary/[0.10] border border-primary/20 rounded-xl p-4 sm:p-5 flex items-center justify-between">
                        <div>
                            <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Total Sales Orders</p>
                            <p className="text-2xl font-extrabold font-mono tabular-nums text-foreground mt-1">{orders.length}</p>
                        </div>
                        <div className="size-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center transition-transform duration-300 group-hover:scale-110 group-hover:rotate-3">
                            <ShoppingBag size={20} />
                        </div>
                    </div>
                    <div className="group bg-gradient-to-br from-card via-primary/[0.04] to-primary/[0.10] border border-primary/20 rounded-xl p-4 sm:p-5 flex items-center justify-between">
                        <div>
                            <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Total Order Value</p>
                            <p className="text-2xl font-extrabold font-mono tabular-nums text-status-posted mt-1">
                                {totalValue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </p>
                        </div>
                        <div className="size-10 rounded-xl bg-status-posted/10 text-status-posted flex items-center justify-center transition-transform duration-300 group-hover:scale-110 group-hover:rotate-3">
                            <DollarSign size={20} />
                        </div>
                    </div>
                </div>

                <DataTable
                    data={orders}
                    columns={columns}
                    isLoading={loading}
                    renderMobileCard={(row) => (
                        <div className="p-4 rounded-xl border border-border bg-card space-y-2.5">
                            <div className="flex items-center justify-between gap-2">
                                <span className="font-mono font-bold text-primary text-sm">{row.orderNo}</span>
                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${row.status === 'CLOSED' ? 'bg-muted text-muted-foreground border-border' : 'bg-status-posted/10 text-status-posted border-status-posted/25'}`}>
                                    {row.status || 'OPEN'}
                                </span>
                            </div>
                            <p className="font-semibold text-foreground text-sm truncate">{row.customer?.name}</p>
                            <div className="flex items-center justify-between text-xs text-muted-foreground font-mono">
                                <span>{format(new Date(row.date), "dd/MM/yyyy")}</span>
                                <span className="font-bold text-foreground">{Number(row.totalAmount || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                            </div>
                            <div className="flex justify-end gap-2 pt-1 border-t border-border/60">
                                <button onClick={() => router.push(`/finance/sales/orders/${row.id}`)} className="p-1.5 text-muted-foreground hover:text-primary rounded-lg"><Eye size={15} /></button>
                                <button onClick={() => router.push(`/finance/sales/orders/${row.id}/edit`)} className="p-1.5 text-muted-foreground hover:text-amber-500 rounded-lg"><Pencil size={15} /></button>
                                <button onClick={() => handleDelete(row.id)} className="p-1.5 text-muted-foreground hover:text-destructive rounded-lg"><Trash2 size={15} /></button>
                            </div>
                        </div>
                    )}
                />
            </div>
        </MainLayout>
    );
}
