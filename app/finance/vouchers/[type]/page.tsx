"use client";

import React, { useEffect, useState } from 'react';
import MainLayout from '@/components/MainLayout';
import DataTable, { Column } from '@/components/DataTable';
import { useParams } from 'next/navigation';
import { authenticatedFetch } from '@/lib/api-client';
import Link from 'next/link';
import VoucherTabs from '@/components/VoucherTabs';
import { Plus, Edit3, Trash2, Eye, FileText, Coins } from 'lucide-react';

export default function GenericVoucherPage() {
    const { type } = useParams();
    const voucherType = (type as string)?.toUpperCase() || 'JOURNAL';

    const [vouchers, setVouchers] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [currency, setCurrency] = useState<{ symbol: string }>({ symbol: '$' });

    useEffect(() => {
        // Fetch base currency
        authenticatedFetch('/api/finance/currency')
            .then(res => res.json())
            .then(json => {
                if (json.success) {
                    const base = json.data.find((c: any) => c.isBase);
                    if (base) setCurrency({ symbol: base.symbol });
                }
            })
            .catch(err => console.error('Failed to fetch currency:', err));
    }, []);

    useEffect(() => {
        // Mapping types to API endpoints
        const url = `/api/finance/vouchers/journal?type=${type}`;

        authenticatedFetch(url)
            .then(res => res.json())
            .then(json => {
                if (json.success) {
                    setVouchers(json.data.map((v: any) => ({
                        ...v,
                        total: v.lines.reduce((sum: number, l: any) => sum + (Number(l.debit) || 0), 0)
                    })));
                }
                setLoading(false);
            })
            .catch(err => {
                console.error('Failed to fetch vouchers:', err);
                setLoading(false);
            });
    }, [type]);

    const handleDeleteVoucher = (id: string) => {
        if (!confirm('Delete this voucher?')) return;
        authenticatedFetch(`/api/finance/vouchers/${id}`, { method: 'DELETE' })
            .then(res => res.json())
            .then(json => {
                if (json.success) {
                    setVouchers(prev => prev.filter(x => x.id !== id));
                } else {
                    alert(json.error);
                }
            });
    };

    const totalVoucherAmount = vouchers.reduce((s, v) => s + Number(v.total || 0), 0);

    const columns: Column<any>[] = [
        {
            header: 'Voucher #',
            accessor: (v) => (
                <Link href={`/finance/vouchers/${type || 'journal'}/${v.id}`} className="text-primary hover:underline font-bold font-mono transition-colors">
                    {v.number}
                </Link>
            )
        },
        {
            header: 'Date',
            accessor: (v) => new Date(v.date).toLocaleDateString(),
            className: 'font-mono text-xs text-muted-foreground whitespace-nowrap'
        },
        {
            header: 'Type',
            accessor: (v) => (
                <span className="px-2 py-0.5 rounded-md bg-muted text-muted-foreground border border-border text-[10px] font-bold uppercase tracking-wider">
                    {v.type}
                </span>
            )
        },
        {
            header: 'Amount',
            accessor: (v) => (
                <span className="font-mono font-bold tabular-nums text-foreground">
                    {currency.symbol}
                    {Number(v.total || 0).toLocaleString(undefined, {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2
                    })}
                </span>
            ),
            className: 'text-right whitespace-nowrap'
        },
        {
            header: 'Status',
            accessor: () => (
                <span className="inline-flex items-center px-2.5 py-0.5 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25 rounded-full text-[10px] font-bold uppercase tracking-wider">
                    POSTED
                </span>
            )
        },
        { header: 'Narration', accessor: (v) => v.narration || '-', className: 'text-muted-foreground max-w-[260px] truncate' },
        {
            header: 'Actions',
            className: 'text-right',
            accessor: (v) => (
                <div className="flex items-center justify-end gap-1">
                    <Link href={`/finance/vouchers/${type || 'journal'}/${v.id}`}>
                        <button type="button" className="p-2 text-muted-foreground hover:text-primary hover:bg-primary/10 rounded-lg transition-colors cursor-pointer" title="View">
                            <Eye className="size-4" />
                        </button>
                    </Link>
                    <Link href={`/finance/vouchers/${type || 'journal'}/${v.id}/edit`}>
                        <button type="button" className="p-2 text-muted-foreground hover:text-primary hover:bg-primary/10 rounded-lg transition-colors cursor-pointer" title="Edit">
                            <Edit3 className="size-4" />
                        </button>
                    </Link>
                    <button
                        type="button"
                        onClick={(e) => {
                            e.preventDefault();
                            handleDeleteVoucher(v.id);
                        }}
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
                            Accounting Entries &amp; Transactions
                        </span>
                        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
                            Voucher Registry
                        </h1>
                        <p className="text-xs sm:text-sm text-muted-foreground">
                            Manage all journal, payment, receipt &amp; contra vouchers.
                        </p>
                    </div>
                    <Link href={`/finance/vouchers/${type || 'journal'}/new`} className="w-full sm:w-auto shrink-0">
                        <button type="button" className="w-full sm:w-auto h-10 px-4 bg-primary text-primary-foreground hover:bg-primary/90 font-semibold rounded-xl shadow-sm transition-all active:scale-[0.98] flex items-center justify-center gap-2 text-sm cursor-pointer">
                            <Plus className="size-4" strokeWidth={2.5} />
                            <span>New Voucher</span>
                        </button>
                    </Link>
                </div>

                {/* KPI Strip */}
                <div className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 sm:gap-4">
                    <div className="group p-4 sm:p-5 rounded-xl border border-primary/20 bg-gradient-to-br from-card via-primary/[0.04] to-primary/[0.11] flex items-center justify-between shadow-sm">
                        <div>
                            <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">Total {voucherType} Vouchers</p>
                            <p className="text-2xl font-extrabold font-mono tabular-nums text-foreground mt-0.5">{vouchers.length}</p>
                        </div>
                        <div className="size-10 rounded-xl bg-primary/10 text-primary border border-primary/20 flex items-center justify-center transition-transform duration-300 group-hover:scale-110 group-hover:rotate-6">
                            <FileText className="size-5" />
                        </div>
                    </div>
                    <div className="group p-4 sm:p-5 rounded-xl border border-primary/20 bg-gradient-to-br from-card via-primary/[0.04] to-primary/[0.11] flex items-center justify-between shadow-sm">
                        <div className="min-w-0">
                            <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">Total Registry Value</p>
                            <p className="text-2xl font-extrabold font-mono tabular-nums text-foreground mt-0.5 truncate">
                                {currency.symbol}{totalVoucherAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </p>
                        </div>
                        <div className="size-10 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 flex items-center justify-center shrink-0 transition-transform duration-300 group-hover:scale-110 group-hover:rotate-6">
                            <Coins className="size-5" />
                        </div>
                    </div>
                </div>

                <div className="space-y-4">
                    <VoucherTabs />

                    <DataTable
                        data={vouchers}
                        columns={columns}
                        isLoading={loading}
                        searchPlaceholder={`Search ${voucherType.toLowerCase()}s...`}
                        renderMobileCard={(v) => (
                            <div className="p-4 rounded-xl border border-border bg-card space-y-3 shadow-sm">
                                <div className="flex items-start justify-between gap-2">
                                    <div className="min-w-0">
                                        <Link href={`/finance/vouchers/${type || 'journal'}/${v.id}`} className="text-sm font-bold font-mono text-primary hover:underline block truncate">
                                            {v.number}
                                        </Link>
                                        <span className="text-[11px] font-mono text-muted-foreground">
                                            {new Date(v.date).toLocaleDateString()} &bull; {v.type}
                                        </span>
                                    </div>
                                    <span className="inline-flex items-center px-2 py-0.5 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25 rounded-full text-[10px] font-bold uppercase shrink-0">
                                        POSTED
                                    </span>
                                </div>
                                {v.narration && (
                                    <p className="text-xs text-muted-foreground line-clamp-2">{v.narration}</p>
                                )}
                                <div className="flex items-center justify-between pt-2 border-t border-border/60">
                                    <span className="text-sm font-mono font-extrabold tabular-nums text-foreground">
                                        {currency.symbol}{Number(v.total || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                    </span>
                                    <div className="flex items-center gap-1">
                                        <Link href={`/finance/vouchers/${type || 'journal'}/${v.id}`}>
                                            <button type="button" className="p-2 text-muted-foreground hover:text-primary rounded-lg" title="View"><Eye className="size-4" /></button>
                                        </Link>
                                        <Link href={`/finance/vouchers/${type || 'journal'}/${v.id}/edit`}>
                                            <button type="button" className="p-2 text-muted-foreground hover:text-primary rounded-lg" title="Edit"><Edit3 className="size-4" /></button>
                                        </Link>
                                        <button type="button" onClick={() => handleDeleteVoucher(v.id)} className="p-2 text-muted-foreground hover:text-destructive rounded-lg" title="Delete"><Trash2 className="size-4" /></button>
                                    </div>
                                </div>
                            </div>
                        )}
                        footer={vouchers.length > 0 ? (
                            <tr>
                                <td colSpan={3} className="px-4 sm:px-5 py-3 text-xs uppercase tracking-wider text-muted-foreground">
                                    Total ({vouchers.length} Vouchers)
                                </td>
                                <td className="px-4 sm:px-5 py-3 text-right font-mono tabular-nums text-foreground">
                                    {currency.symbol}{totalVoucherAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                </td>
                                <td colSpan={3} />
                            </tr>
                        ) : undefined}
                    />
                </div>
            </div>
        </MainLayout>
    );
}
