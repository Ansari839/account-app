"use client";

import React, { useEffect, useState } from 'react';
import MainLayout from '@/components/MainLayout';
import { authenticatedFetch } from '@/lib/api-client';
import { useParams, useRouter } from 'next/navigation';
import { format } from 'date-fns';

export default function SalesOrderDetailPage() {
    const { id } = useParams();
    const router = useRouter();
    const [order, setOrder] = useState<any>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (id) fetchOrder();
    }, [id]);

    const fetchOrder = async () => {
        try {
            const res = await authenticatedFetch(`/api/finance/sales/orders/${id}`);
            const json = await res.json();
            if (json.success) setOrder(json.data);
            else alert(json.error || "Failed to load order");
        } catch (e) { console.error(e); }
        setLoading(false);
    };

    if (loading) return (
        <MainLayout>
            <div className="flex items-center justify-center min-h-[400px]">
                <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
            </div>
        </MainLayout>
    );

    if (!order) return (
        <MainLayout>
            <div className="text-center py-20">
                <h2 className="text-3xl font-extrabold text-foreground uppercase tracking-tight">Order Not Found</h2>
                <button onClick={() => router.back()} className="mt-8 bg-primary text-primary-foreground px-8 py-2.5 rounded-xl font-semibold cursor-pointer">← Go Back</button>
            </div>
        </MainLayout>
    );

    return (
        <MainLayout>
            <div className="w-full max-w-[1400px] mx-auto space-y-6">
                <div className="flex justify-between items-center bg-card px-6 py-4 rounded-2xl border border-border shadow-sm print:hidden">
                    <div className="flex items-center gap-4">
                        <button onClick={() => router.back()} className="p-2 text-muted-foreground hover:text-primary font-bold text-lg cursor-pointer">←</button>
                        <div>
                            <h1 className="text-xl sm:text-2xl font-extrabold text-foreground tracking-tight">Order {order.orderNo}</h1>
                            <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-2">
                                <span className={`w-2 h-2 rounded-full ${order.status === 'CLOSED' ? 'bg-muted-foreground' : 'bg-status-posted'}`}></span>
                                {order.status || 'OPEN'} Order
                            </p>
                        </div>
                    </div>
                </div>

                <div className="bg-card p-6 sm:p-12 rounded-2xl border border-border shadow-sm">
                    <div className="flex flex-col sm:flex-row justify-between items-start gap-4 mb-10 border-b border-border pb-8">
                        <div>
                            <h2 className="text-3xl sm:text-5xl font-extrabold text-foreground uppercase tracking-tighter">SALES ORDER</h2>
                            <p className="text-sm font-mono font-bold text-primary mt-2 tracking-widest">{order.orderNo}</p>
                        </div>
                        <div className="sm:text-right">
                            <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider mb-1">Order Date</p>
                            <p className="text-lg sm:text-xl font-bold text-foreground font-mono">{format(new Date(order.date), 'dd MMMM yyyy')}</p>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-10">
                        <div className="bg-muted/25 p-6 rounded-2xl border border-border">
                            <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider mb-3">Customer Details</p>
                            <p className="text-xl sm:text-2xl font-bold text-foreground">{order.customer?.name}</p>
                            <p className="text-sm font-bold text-muted-foreground font-mono mt-1 uppercase">{order.customer?.code}</p>
                        </div>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-left mb-10 min-w-[600px]">
                            <thead>
                                <tr className="border-b-2 border-border">
                                    <th className="pb-4 text-[11px] font-bold uppercase tracking-wider text-muted-foreground px-2">Product</th>
                                    <th className="pb-4 text-center text-[11px] font-bold uppercase tracking-wider text-muted-foreground px-2 w-32">Qty</th>
                                    <th className="pb-4 text-right text-[11px] font-bold uppercase tracking-wider text-muted-foreground px-2 w-48">Rate</th>
                                    <th className="pb-4 text-right text-[11px] font-bold uppercase tracking-wider text-muted-foreground px-2 w-48">Total</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-border/60">
                                {order.items.map((it: any) => (
                                    <tr key={it.id}>
                                        <td className="py-5 px-2 font-bold text-base sm:text-lg text-foreground">{it.product?.name}</td>
                                        <td className="py-5 px-2 text-center font-mono tabular-nums font-bold text-foreground">{Number(it.qty).toLocaleString()}</td>
                                        <td className="py-5 px-2 text-right font-mono tabular-nums text-muted-foreground">{Number(it.rate).toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                                        <td className="py-5 px-2 text-right font-extrabold text-lg font-mono tabular-nums text-foreground">{(Number(it.qty) * Number(it.rate)).toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                                    </tr>
                                ))}
                            </tbody>
                            <tfoot>
                                <tr>
                                    <td colSpan={3} className="py-8 text-right font-bold text-muted-foreground uppercase tracking-wider">Grand Total</td>
                                    <td className="py-8 text-right text-2xl sm:text-3xl font-extrabold text-primary font-mono tabular-nums tracking-tight">
                                        {Number(order.totalAmount).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                    </td>
                                </tr>
                            </tfoot>
                        </table>
                    </div>
                </div>
            </div>
        </MainLayout>
    );
}
