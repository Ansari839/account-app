"use client";

import React, { useEffect, useState } from 'react';
import MainLayout from '@/components/MainLayout';
import { authenticatedFetch } from '@/lib/api-client';
import { useParams, useRouter } from 'next/navigation';
import { format } from 'date-fns';

export default function SalesInvoiceDetailPage() {
    const { id } = useParams();
    const router = useRouter();
    const [invoice, setInvoice] = useState<any>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (id) fetchInvoice();
    }, [id]);

    const fetchInvoice = async () => {
        try {
            const res = await authenticatedFetch(`/api/finance/sales/invoices/${id}`);
            const json = await res.json();
            if (json.success) setInvoice(json.data);
            else alert(json.error || "Failed to load invoice");
        } catch (e) {
            console.error(e);
        }
        setLoading(false);
    };

    if (loading) return (
        <MainLayout>
            <div className="flex items-center justify-center min-h-[400px]">
                <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
            </div>
        </MainLayout>
    );

    if (!invoice) return (
        <MainLayout>
            <div className="text-center py-20">
                <h2 className="text-3xl font-extrabold text-foreground uppercase tracking-tight">Invoice Not Found</h2>
                <p className="text-muted-foreground mt-2">The requested invoice could not be located or you don&apos;t have access.</p>
                <button onClick={() => router.back()} className="mt-8 bg-primary text-primary-foreground px-8 py-2.5 rounded-xl font-semibold shadow-sm cursor-pointer">← Go Back</button>
            </div>
        </MainLayout>
    );

    return (
        <MainLayout>
            <div className="w-full max-w-[1600px] mx-auto space-y-6 animate-in fade-in zoom-in-95 duration-500">
                {/* Header Action Bar */}
                <div className="flex justify-between items-center bg-card px-5 sm:px-6 py-4 rounded-2xl border border-border shadow-sm print:hidden">
                    <div className="flex items-center gap-4">
                        <button onClick={() => router.back()} className="p-2 hover:bg-muted rounded-full transition-colors font-bold text-lg text-muted-foreground hover:text-primary cursor-pointer">←</button>
                        <div>
                            <h1 className="text-xl sm:text-2xl font-extrabold text-foreground tracking-tight">Invoice {invoice.invoiceNo}</h1>
                            <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-2">
                                <span className="w-2 h-2 bg-status-posted rounded-full"></span>
                                Sales Confirmation
                            </p>
                        </div>
                    </div>
                    <div className="flex gap-4">
                        <button
                            onClick={() => window.print()}
                            className="bg-primary text-primary-foreground px-6 py-2.5 rounded-xl font-semibold shadow-sm hover:bg-primary/90 transition-all flex items-center gap-2 cursor-pointer"
                        >
                            <span>⎙</span> Print Invoice
                        </button>
                    </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 sm:gap-8">
                    {/* Main Invoice Document */}
                    <div className="lg:col-span-2 space-y-8">
                        <div className="bg-card p-6 sm:p-10 rounded-2xl border border-border shadow-sm print:shadow-none print:border-none print:p-0">
                            {/* Document Header */}
                            <div className="flex flex-col sm:flex-row justify-between items-start gap-4 mb-10 border-b border-border pb-8">
                                <div className="space-y-2">
                                    <h2 className="text-3xl sm:text-5xl font-extrabold text-foreground uppercase tracking-tighter">INVOICE</h2>
                                    <div className="bg-primary text-primary-foreground px-3 py-1 rounded-lg inline-block font-mono font-bold text-sm tracking-widest">{invoice.invoiceNo}</div>
                                </div>
                                <div className="sm:text-right">
                                    <div className="space-y-3">
                                        <div>
                                            <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider mb-1">Issue Date</p>
                                            <p className="text-lg sm:text-xl font-bold text-foreground font-mono">{format(new Date(invoice.date), 'dd MMMM yyyy')}</p>
                                        </div>
                                        {invoice.dueDate && (
                                            <div>
                                                <p className="text-[10px] font-bold text-destructive uppercase tracking-wider mb-1">Due Date</p>
                                                <p className="text-base sm:text-lg font-bold text-destructive font-mono">{format(new Date(invoice.dueDate), 'dd MMMM yyyy')}</p>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>

                            {/* Client Info */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 mb-10">
                                <div className="bg-muted/25 p-6 rounded-2xl border border-border">
                                    <p className="text-[10px] font-bold text-primary uppercase tracking-wider mb-3">Bill To Customer</p>
                                    <p className="text-xl sm:text-2xl font-bold text-foreground leading-tight">{invoice.customer?.name}</p>
                                    <p className="text-sm font-bold text-muted-foreground font-mono mt-1 uppercase">{invoice.customer?.code || "CUST-UNASSIGNED"}</p>

                                    <div className="mt-6 pt-4 border-t border-border flex gap-4">
                                        {invoice.order && (
                                            <div className="flex-1">
                                                <p className="text-[9px] font-bold text-muted-foreground uppercase tracking-wider mb-1">Order Ref</p>
                                                <p className="text-xs font-bold font-mono text-primary">{invoice.order.orderNo}</p>
                                            </div>
                                        )}
                                        {invoice.do && (
                                            <div className="flex-1">
                                                <p className="text-[9px] font-bold text-muted-foreground uppercase tracking-wider mb-1">Delivery Ref</p>
                                                <p className="text-xs font-bold font-mono text-status-posted">{invoice.do.doNo}</p>
                                            </div>
                                        )}
                                    </div>
                                </div>
                                <div className="p-6 border-2 border-dashed border-border rounded-2xl flex flex-col justify-center">
                                    <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider mb-2">Warehouse Location</p>
                                    <p className="text-lg sm:text-xl font-bold text-foreground">{invoice.warehouse?.name || "Main Warehouse"}</p>
                                </div>
                            </div>

                            {/* Items Table */}
                            <div className="overflow-x-auto">
                                <table className="w-full text-left mb-10 min-w-[600px]">
                                    <thead>
                                        <tr className="border-b-2 border-border">
                                            <th className="pb-4 text-[11px] font-bold uppercase tracking-wider text-muted-foreground px-2">Item Description</th>
                                            <th className="pb-4 text-center text-[11px] font-bold uppercase tracking-wider text-muted-foreground px-2 w-28">Qty</th>
                                            <th className="pb-4 text-right text-[11px] font-bold uppercase tracking-wider text-muted-foreground px-2 w-40">Rate</th>
                                            <th className="pb-4 text-right text-[11px] font-bold uppercase tracking-wider text-muted-foreground px-2 w-40">Amount</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-border/60">
                                        {invoice.items.map((it: any) => (
                                            <tr key={it.id} className="group">
                                                <td className="py-5 px-2">
                                                    <p className="font-bold text-foreground text-base sm:text-lg group-hover:text-primary transition-colors uppercase tracking-tight">{it.product?.name}</p>
                                                    <p className="text-[10px] font-mono text-muted-foreground font-bold uppercase tracking-wider mt-0.5">{it.product?.code}</p>
                                                </td>
                                                <td className="py-5 px-2 text-center">
                                                    <div className="bg-muted inline-block px-3 py-1 rounded-lg font-mono tabular-nums font-bold text-foreground">
                                                        {Number(it.qty).toLocaleString()}
                                                    </div>
                                                </td>
                                                <td className="py-5 px-2 text-right font-mono tabular-nums text-muted-foreground">{Number(it.rate).toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                                                <td className="py-5 px-2 text-right">
                                                    <span className="font-extrabold text-lg text-foreground font-mono tabular-nums tracking-tight">
                                                        {(Number(it.qty) * Number(it.rate)).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                                    </span>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                    <tfoot>
                                        <tr>
                                            <td colSpan={2} className="py-8"></td>
                                            <td className="py-8 text-right">
                                                <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider mb-1">Subtotal Amount</p>
                                                <p className="font-mono tabular-nums text-foreground font-bold">{Number(invoice.totalAmount - (invoice.taxAmount || 0) + (invoice.hasDiscount ? Number(invoice.discountAmount || 0) : 0)).toLocaleString(undefined, { minimumFractionDigits: 2 })}</p>

                                                {invoice.taxAmount > 0 && (
                                                    <div className="mt-4">
                                                        <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider mb-1">Tax Total</p>
                                                        <p className="font-mono tabular-nums text-foreground font-bold">+{Number(invoice.taxAmount).toLocaleString(undefined, { minimumFractionDigits: 2 })}</p>
                                                    </div>
                                                )}

                                                {invoice.hasDiscount && invoice.discountAmount > 0 && (
                                                    <div className="mt-4">
                                                        <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider mb-1">Discount</p>
                                                        <p className="font-mono tabular-nums text-destructive font-bold">-{Number(invoice.discountAmount).toLocaleString(undefined, { minimumFractionDigits: 2 })}</p>
                                                    </div>
                                                )}
                                            </td>
                                            <td className="py-8 text-right pl-6">
                                                <p className="text-[10px] font-bold text-primary uppercase tracking-wider mb-1">Grand Total</p>
                                                <p className="text-2xl sm:text-3xl font-extrabold text-foreground font-mono tabular-nums tracking-tight leading-none">
                                                    {Number(invoice.totalAmount).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                                </p>
                                            </td>
                                        </tr>
                                    </tfoot>
                                </table>
                            </div>
                        </div>
                    </div>

                    {/* Sidebar Area */}
                    <div className="space-y-6 print:hidden">
                        {/* Status Card */}
                        <div className="bg-gradient-to-br from-card via-primary/[0.06] to-primary/[0.14] border border-primary/20 text-foreground p-6 sm:p-8 rounded-2xl shadow-sm relative overflow-hidden">
                            <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-2">Invoice Security</p>
                            <h4 className="text-2xl sm:text-3xl font-extrabold italic tracking-tight text-status-posted mb-3">POSTED</h4>
                            <div className="h-1 w-12 bg-primary rounded-full mb-4"></div>
                            <p className="text-xs text-muted-foreground leading-relaxed font-medium">
                                This document is finalized and legally binding. Deletion or modification will trigger a mandatory reversal journal.
                            </p>
                        </div>

                        {/* Accounting Breakdown */}
                        <div className="bg-card p-6 sm:p-8 rounded-2xl border border-border shadow-sm">
                            <h3 className="font-bold text-[11px] uppercase tracking-wider text-muted-foreground mb-6 flex items-center gap-2">
                                <span className="w-2 h-2 bg-primary rounded-full animate-pulse"></span>
                                Ledger Postings
                            </h3>

                            {invoice.journalEntry ? (
                                <div className="space-y-5">
                                    <div className="flex justify-between items-center bg-muted/40 border border-border p-3 rounded-xl">
                                        <p className="text-[10px] font-bold text-muted-foreground uppercase truncate">Entry No: <span className="text-foreground font-mono">{invoice.journalEntry.number}</span></p>
                                        <button
                                            onClick={() => router.push(`/finance/vouchers/journal/${invoice.journalEntryId}`)}
                                            className="text-[10px] font-bold uppercase tracking-wider text-primary hover:text-primary/80 transition-colors cursor-pointer"
                                        >
                                            View Voucher
                                        </button>
                                    </div>

                                    <div className="space-y-3">
                                        {invoice.journalEntry.lines.map((line: any, idx: number) => (
                                            <div key={idx} className="group relative">
                                                <div className="flex justify-between items-start mb-1">
                                                    <p className="text-[11px] font-bold text-foreground truncate uppercase mt-0.5">{line.account?.name}</p>
                                                    <p className={`font-mono tabular-nums text-xs font-bold ${line.debit > 0 ? 'text-status-posted' : 'text-muted-foreground'}`}>
                                                        {line.debit > 0 ? `DR ${line.debit.toLocaleString()}` : `CR ${line.credit.toLocaleString()}`}
                                                    </p>
                                                </div>
                                                <div className="h-1 w-full bg-muted rounded-full overflow-hidden">
                                                    <div
                                                        className={`h-full rounded-full ${line.debit > 0 ? 'bg-status-posted' : 'bg-muted-foreground/40'}`}
                                                        style={{ width: `${Math.min(100, (Math.max(line.debit, line.credit) / invoice.totalAmount) * 100)}%` }}
                                                    ></div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            ) : (
                                <div className="text-center py-10 border-2 border-dashed border-border rounded-2xl">
                                    <p className="text-muted-foreground text-xs font-bold uppercase tracking-wider italic">Pending Journal Generation</p>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </MainLayout>
    );
}
