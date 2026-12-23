"use client";

import React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
    Download, Plus, FileText, ShoppingCart, PackageOpen, LineChart,
    Users, Wallet, Factory, Boxes, ArrowRight, Clock, Layers, Landmark, FileWarning
} from 'lucide-react';
import StatCard from './StatCard';
import PaymentLogs from './PaymentLogs';
import DashboardCharts from './DashboardCharts';

interface Stats {
    monthlySales: number;
    totalPurchases: number;
    totalReceivables: number;
    totalPayables: number;
    totalStockItems: number;
    netProfit: number;
    currency?: string;
    chartData?: { name: string, revenue: number; purchases?: number }[];
    activeFY?: string;
    cashAndBankBalance?: number;
    draftInvoicesCount?: number;
    productionOps?: {
        totalBatches: number;
        unsettledBatchesCount: number;
        pendingAccrualsCount: number;
        remainingLiability: number;
        pendingYarnQty: number;
        pendingDyeingQty: number;
        recentPendingAccruals: {
            id: string;
            accrualNo: string;
            batchId: string | null;
            batchNo: string;
            productName: string;
            hsCode: string | null;
            stage: string;
            remainingQty: number;
            remainingAmount: number;
            unit: string;
        }[];
    };
    stockSnapshot?: {
        totalQty: number;
        efsQty: number;
        nonEfsQty: number;
        rawQty: number;
        greyQty: number;
        finishQty: number;
    };
}

export default function CompanyAdminDashboard({ stats, loading }: { stats: Stats | null, loading: boolean }) {
    const router = useRouter();
    const [userName, setUserName] = React.useState<string>('');

    React.useEffect(() => {
        try {
            const raw = localStorage.getItem('user');
            if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed?.name) setUserName(parsed.name);
            }
        } catch {
            // ignore storage errors
        }
    }, []);

    const currencySymbol = stats?.currency || '$';

    const statCards = [
        { label: 'Total FY Sales', value: stats ? `${currencySymbol} ${Math.round(stats.monthlySales).toLocaleString()}` : `${currencySymbol} 0`, icon: LineChart, color: 'indigo' },
        { label: 'Total FY Purchases', value: stats ? `${currencySymbol} ${Math.round(stats.totalPurchases).toLocaleString()}` : `${currencySymbol} 0`, icon: PackageOpen, color: 'sky' },
        { label: 'Receivables', value: stats ? `${currencySymbol} ${Math.round(stats.totalReceivables).toLocaleString()}` : `${currencySymbol} 0`, icon: Users, color: 'rose' },
        { label: 'Payables', value: stats ? `${currencySymbol} ${Math.round(stats.totalPayables).toLocaleString()}` : `${currencySymbol} 0`, icon: Wallet, color: 'amber' }
    ];

    return (
        <div className="space-y-6 sm:space-y-7">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div className="space-y-1 min-w-0">
                    <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.12em] text-primary">
                        {userName ? `Welcome back, ${userName}` : 'Executive Dashboard'}
                    </span>
                    <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
                        Financial Overview
                    </h1>
                    <p className="text-xs sm:text-sm text-muted-foreground">
                        Company performance metrics.{' '}
                        {stats?.activeFY && (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-mono font-bold bg-primary/10 text-primary border border-primary/20 ml-1">
                                Active: {stats.activeFY}
                            </span>
                        )}
                    </p>
                </div>
                <div className="flex flex-col sm:flex-row gap-2.5 w-full sm:w-auto shrink-0">
                    <button
                        type="button"
                        onClick={() => router.push('/finance/reports')}
                        className="w-full sm:w-auto h-10 px-4 rounded-xl border border-border bg-card hover:bg-muted/40 text-foreground text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                        <Download className="size-4 shrink-0" />
                        <span>Export Report</span>
                    </button>
                    <button
                        type="button"
                        onClick={() => router.push('/finance/vouchers/journal/new')}
                        className="w-full sm:w-auto h-10 px-4 rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 text-sm font-semibold shadow-sm flex items-center justify-center gap-2 transition-all active:scale-[0.98] cursor-pointer"
                    >
                        <Plus className="size-4 shrink-0" strokeWidth={2.5} />
                        <span>New Voucher</span>
                    </button>
                </div>
            </div>

            {/* Quick Stats Grid */}
            <div className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 sm:gap-4 xl:grid-cols-4">
                {statCards.map((stat, i) => (
                    <StatCard key={i} {...stat} loading={loading} />
                ))}
            </div>

            {/* Animated Recharts Analytics */}
            <DashboardCharts
                chartData={stats?.chartData}
                monthlySales={stats?.monthlySales || 0}
                totalPurchases={stats?.totalPurchases || 0}
                totalReceivables={stats?.totalReceivables || 0}
                totalPayables={stats?.totalPayables || 0}
                currencySymbol={currencySymbol}
                loading={loading}
            />

            {/* Production, Settle & Physical Stock Operations Row */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Production & Unsettled Accruals */}
                <div className="lg:col-span-7 bg-card border border-primary/25 rounded-xl p-5 sm:p-6 shadow-sm flex flex-col justify-between space-y-5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                            <div className="size-11 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 flex items-center justify-center shrink-0">
                                <Factory className="size-5" />
                            </div>
                            <div>
                                <h3 className="text-base sm:text-lg font-bold text-foreground">Production &amp; Accrual Settle</h3>
                                <p className="text-xs text-muted-foreground">Live manufacturing batches &amp; pending stock/bill settlements</p>
                            </div>
                        </div>
                        <div className="flex items-center gap-2 flex-wrap">
                            <Link
                                href="/finance/production/execution/new"
                                className="px-3 py-1.5 rounded-xl text-xs font-bold border border-border bg-muted/40 hover:bg-muted text-foreground transition-colors"
                            >
                                + Record Production
                            </Link>
                            <Link
                                href="/finance/production"
                                className="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-primary text-primary-foreground hover:bg-primary/90 flex items-center gap-1.5 transition-colors shadow-sm"
                            >
                                <span>Settle Accruals</span>
                                <ArrowRight className="size-3.5" />
                            </Link>
                        </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        <div className="p-3.5 rounded-xl bg-amber-500/[0.07] border border-amber-500/20">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400 block">Unsettled Batches</span>
                            <span className="text-xl font-black font-mono text-foreground mt-1 block">
                                {stats?.productionOps?.unsettledBatchesCount || 0}
                            </span>
                            <span className="text-[11px] text-muted-foreground">of {stats?.productionOps?.totalBatches || 0} batches</span>
                        </div>
                        <div className="p-3.5 rounded-xl bg-destructive/10 border border-destructive/20">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-destructive block">Remaining Liability</span>
                            <span className="text-base sm:text-lg font-black font-mono text-destructive mt-1 block truncate">
                                {currencySymbol} {Math.round(stats?.productionOps?.remainingLiability || 0).toLocaleString()}
                            </span>
                            <span className="text-[11px] text-muted-foreground">{stats?.productionOps?.pendingAccrualsCount || 0} demands</span>
                        </div>
                        <div className="p-3.5 rounded-xl bg-emerald-500/[0.07] border border-emerald-500/20">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 block">Yarn Pending</span>
                            <span className="text-lg font-black font-mono text-emerald-600 dark:text-emerald-400 mt-1 block">
                                {Math.round(stats?.productionOps?.pendingYarnQty || 0).toLocaleString()} <span className="text-xs font-sans">KG</span>
                            </span>
                            <span className="text-[11px] text-muted-foreground">Stage 1</span>
                        </div>
                        <div className="p-3.5 rounded-xl bg-violet-500/[0.07] border border-violet-500/20">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-violet-700 dark:text-violet-400 block">Dyeing / Finish</span>
                            <span className="text-lg font-black font-mono text-violet-600 dark:text-violet-400 mt-1 block">
                                {Math.round(stats?.productionOps?.pendingDyeingQty || 0).toLocaleString()} <span className="text-xs font-sans">KG</span>
                            </span>
                            <span className="text-[11px] text-muted-foreground">Stage 2 &amp; 3</span>
                        </div>
                    </div>

                    {stats?.productionOps?.recentPendingAccruals && stats.productionOps.recentPendingAccruals.length > 0 ? (
                        <div className="space-y-2">
                            <div className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                                <Clock className="size-3.5 text-amber-500" />
                                <span>Latest Pending Demands</span>
                            </div>
                            <div className="divide-y divide-border/60 rounded-xl border border-border overflow-hidden bg-muted/15">
                                {stats.productionOps.recentPendingAccruals.map((acc) => (
                                    <Link
                                        key={acc.id}
                                        href="/finance/production"
                                        className="flex items-center justify-between gap-3 px-3.5 py-2.5 hover:bg-primary/[0.05] transition-colors text-xs"
                                    >
                                        <div className="flex items-center gap-2.5 min-w-0">
                                            <span className="font-mono font-bold text-primary shrink-0">{acc.batchNo}</span>
                                            <span className="font-semibold text-foreground truncate">{acc.productName}</span>
                                            {acc.hsCode && (
                                                <span className="hidden sm:inline-block px-1.5 py-0.5 rounded bg-muted border border-border font-mono text-[10px] text-muted-foreground shrink-0">
                                                    {acc.hsCode}
                                                </span>
                                            )}
                                        </div>
                                        <div className="flex items-center gap-3 shrink-0 font-mono">
                                            <span className="text-muted-foreground font-semibold">
                                                {acc.remainingQty.toLocaleString(undefined, { maximumFractionDigits: 1 })} {acc.unit}
                                            </span>
                                            <span className="font-bold text-destructive">
                                                {currencySymbol} {Math.round(acc.remainingAmount).toLocaleString()}
                                            </span>
                                        </div>
                                    </Link>
                                ))}
                            </div>
                        </div>
                    ) : (
                        <div className="p-4 rounded-xl bg-emerald-500/[0.07] border border-emerald-500/20 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                            All production accruals are settled.
                        </div>
                    )}
                </div>

                {/* Physical Stock & Cash / Drafts Column */}
                <div className="lg:col-span-5 flex flex-col gap-6">
                    {/* Physical Stage Stock Snapshot */}
                    <div className="bg-card border border-primary/25 rounded-xl p-5 sm:p-6 shadow-sm space-y-4 flex-1">
                        <div className="flex items-center justify-between gap-3">
                            <div className="flex items-center gap-3">
                                <div className="size-11 rounded-xl bg-primary/10 text-primary border border-primary/20 flex items-center justify-center shrink-0">
                                    <Boxes className="size-5" />
                                </div>
                                <div>
                                    <h3 className="text-base sm:text-lg font-bold text-foreground">Physical Stock Snapshot</h3>
                                    <p className="text-xs text-muted-foreground">{stats?.totalStockItems || 0} active SKUs across stages</p>
                                </div>
                            </div>
                            <Link
                                href="/inventory"
                                className="px-3 py-1.5 rounded-xl text-xs font-bold bg-primary/10 text-primary border border-primary/20 hover:bg-primary hover:text-primary-foreground transition-colors"
                            >
                                View Stock
                            </Link>
                        </div>

                        <div className="flex items-baseline justify-between p-3.5 rounded-xl bg-primary/[0.06] border border-primary/20">
                            <div>
                                <span className="text-[10px] font-bold uppercase tracking-wider text-primary block">Total On-Hand Weight</span>
                                <span className="text-2xl font-black font-mono text-foreground">
                                    {Math.round(stats?.stockSnapshot?.totalQty || 0).toLocaleString()} <span className="text-xs font-sans text-muted-foreground">KG</span>
                                </span>
                            </div>
                            <div className="text-right font-mono text-[11px] space-y-1">
                                <div className="px-2 py-0.5 rounded bg-sky-500/10 text-sky-700 dark:text-sky-400 border border-sky-500/20 font-bold">
                                    EFS: {Math.round(stats?.stockSnapshot?.efsQty || 0).toLocaleString()} KG
                                </div>
                                <div className="px-2 py-0.5 rounded bg-muted text-foreground border border-border font-bold">
                                    Local: {Math.round(stats?.stockSnapshot?.nonEfsQty || 0).toLocaleString()} KG
                                </div>
                            </div>
                        </div>

                        <div className="space-y-2.5 text-xs">
                            {[
                                { label: 'Raw Yarn (RAW)', qty: stats?.stockSnapshot?.rawQty || 0, bar: 'bg-emerald-500' },
                                { label: 'Grey Fabric (WIP)', qty: stats?.stockSnapshot?.greyQty || 0, bar: 'bg-amber-500' },
                                { label: 'Finished Goods (FINISH)', qty: stats?.stockSnapshot?.finishQty || 0, bar: 'bg-primary' },
                            ].map((st) => {
                                const total = Math.max(1, stats?.stockSnapshot?.totalQty || 1);
                                const pct = Math.min(100, Math.max(0, (st.qty / total) * 100));
                                return (
                                    <div key={st.label} className="space-y-1">
                                        <div className="flex justify-between font-semibold">
                                            <span className="text-muted-foreground">{st.label}</span>
                                            <span className="font-mono font-bold text-foreground">{Math.round(st.qty).toLocaleString()} KG</span>
                                        </div>
                                        <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                                            <div className={`h-full rounded-full ${st.bar}`} style={{ width: `${pct}%` }} />
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    {/* Cash & Bank + Draft Bills Mini Strip */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <Link
                            href="/finance/reports/ledger"
                            className="p-4 rounded-xl bg-card border border-primary/25 hover:border-primary/50 shadow-sm flex items-center gap-3 transition-all"
                        >
                            <div className="size-10 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 flex items-center justify-center shrink-0">
                                <Landmark className="size-5" />
                            </div>
                            <div className="min-w-0">
                                <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block">Cash &amp; Bank</span>
                                <span className="text-base font-black font-mono text-foreground truncate block">
                                    {currencySymbol} {Math.round(stats?.cashAndBankBalance || 0).toLocaleString()}
                                </span>
                            </div>
                        </Link>

                        <Link
                            href="/finance/purchase/invoices"
                            className="p-4 rounded-xl bg-card border border-primary/25 hover:border-amber-500/50 shadow-sm flex items-center gap-3 transition-all"
                        >
                            <div className="size-10 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 flex items-center justify-center shrink-0">
                                <FileWarning className="size-5" />
                            </div>
                            <div className="min-w-0">
                                <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block">Draft Bills</span>
                                <span className="text-base font-black font-mono text-foreground block">
                                    {stats?.draftInvoicesCount || 0} <span className="text-xs font-sans font-semibold text-muted-foreground">Incomplete</span>
                                </span>
                            </div>
                        </Link>
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 min-w-0">
                    <PaymentLogs currencySymbol={currencySymbol} />
                </div>

                <div className="bg-gradient-to-br from-card via-primary/[0.03] to-primary/[0.10] border border-primary/25 rounded-xl p-5 sm:p-6 shadow-sm">
                    <h3 className="text-base sm:text-lg font-bold mb-4 text-foreground">Quick Actions</h3>
                    <div className="space-y-3">
                        <Link href="/finance/production" className="group flex items-center gap-3.5 p-3.5 rounded-xl bg-card border border-border hover:border-amber-500/50 hover:bg-amber-500/[0.06] hover:-translate-y-0.5 hover:shadow-md transition-all duration-300">
                            <div className="size-11 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 flex items-center justify-center shrink-0 group-hover:bg-amber-500 group-hover:text-white group-hover:scale-110 group-hover:rotate-6 transition-all duration-300">
                                <Layers className="size-5" strokeWidth={2} />
                            </div>
                            <div className="min-w-0">
                                <p className="text-sm font-bold text-foreground truncate">Production &amp; Settle</p>
                                <p className="text-xs text-muted-foreground truncate">Settle accruals &amp; stage stock</p>
                            </div>
                        </Link>
                        <Link href="/finance/purchase/invoices/import" className="group flex items-center gap-3.5 p-3.5 rounded-xl bg-card border border-border hover:border-primary/50 hover:bg-primary/[0.06] hover:-translate-y-0.5 hover:shadow-md transition-all duration-300">
                            <div className="size-11 rounded-xl bg-primary/10 text-primary border border-primary/20 flex items-center justify-center shrink-0 group-hover:bg-primary group-hover:text-primary-foreground group-hover:scale-110 group-hover:rotate-6 transition-all duration-300">
                                <PackageOpen className="size-5" strokeWidth={2} />
                            </div>
                            <div className="min-w-0">
                                <p className="text-sm font-bold text-foreground truncate">New Import Bill</p>
                                <p className="text-xs text-muted-foreground truncate">GD, customs duties &amp; EFS stock</p>
                            </div>
                        </Link>
                        <Link href="/finance/reports" className="group flex items-center gap-3.5 p-3.5 rounded-xl bg-card border border-border hover:border-primary/50 hover:bg-primary/[0.06] hover:-translate-y-0.5 hover:shadow-md transition-all duration-300">
                            <div className="size-11 rounded-xl bg-primary/10 text-primary border border-primary/20 flex items-center justify-center shrink-0 group-hover:bg-primary group-hover:text-primary-foreground group-hover:scale-110 group-hover:rotate-6 transition-all duration-300">
                                <FileText className="size-5" strokeWidth={2} />
                            </div>
                            <div className="min-w-0">
                                <p className="text-sm font-bold text-foreground truncate">View Reports</p>
                                <p className="text-xs text-muted-foreground truncate">P&amp;L, Balance Sheet, Ledger</p>
                            </div>
                        </Link>
                        <Link href="/finance/sales/orders/new" className="group flex items-center gap-3.5 p-3.5 rounded-xl bg-card border border-border hover:border-emerald-500/50 hover:bg-emerald-500/[0.06] hover:-translate-y-0.5 hover:shadow-md transition-all duration-300">
                            <div className="size-11 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 flex items-center justify-center shrink-0 group-hover:bg-emerald-500 group-hover:text-white group-hover:scale-110 group-hover:rotate-6 transition-all duration-300">
                                <ShoppingCart className="size-5" strokeWidth={2} />
                            </div>
                            <div className="min-w-0">
                                <p className="text-sm font-bold text-foreground truncate">Create Sales Order</p>
                                <p className="text-xs text-muted-foreground truncate">Process new customer order</p>
                            </div>
                        </Link>
                    </div>
                </div>
            </div>
        </div>
    );
}
