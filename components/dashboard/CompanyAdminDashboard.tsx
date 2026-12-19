"use client";

import React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Download, Plus, FileText, ShoppingCart, PackageOpen, LineChart, Users, ClipboardList, Wallet } from 'lucide-react';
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
    chartData?: { name: string, revenue: number }[];
    activeFY?: string;
}

export default function CompanyAdminDashboard({ stats, loading }: { stats: Stats | null, loading: boolean }) {
    const router = useRouter();

    const currencySymbol = stats?.currency || '$';

    const statCards = [
        { label: 'Total FY Sales', value: stats ? `${currencySymbol}${stats.monthlySales.toLocaleString()}` : `${currencySymbol}0`, icon: LineChart, change: '+12.5%', color: 'indigo' },
        { label: 'Total FY Purchases', value: stats ? `${currencySymbol}${stats.totalPurchases.toLocaleString()}` : `${currencySymbol}0`, icon: PackageOpen, change: '+8.3%', color: 'sky' },
        { label: 'Receivables', value: stats ? `${currencySymbol}${stats.totalReceivables.toLocaleString()}` : `${currencySymbol}0`, icon: Users, change: '-2.4%', color: 'rose' },
        { label: 'Payables', value: stats ? `${currencySymbol}${stats.totalPayables.toLocaleString()}` : `${currencySymbol}0`, icon: Wallet, change: '+4.1%', color: 'amber' }
    ];

    return (
        <div className="space-y-6 sm:space-y-7">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div className="space-y-1 min-w-0">
                    <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.12em] text-primary">
                        Executive Dashboard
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

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 min-w-0">
                    <PaymentLogs currencySymbol={currencySymbol} />
                </div>

                <div className="bg-gradient-to-br from-card via-primary/[0.03] to-primary/[0.10] border border-primary/25 rounded-xl p-5 sm:p-6 shadow-sm">
                    <h3 className="text-base sm:text-lg font-bold mb-4 text-foreground">Quick Actions</h3>
                    <div className="space-y-3">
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
                        <Link href="/finance/purchase/orders/new" className="group flex items-center gap-3.5 p-3.5 rounded-xl bg-card border border-border hover:border-rose-500/50 hover:bg-rose-500/[0.06] hover:-translate-y-0.5 hover:shadow-md transition-all duration-300">
                            <div className="size-11 rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 flex items-center justify-center shrink-0 group-hover:bg-rose-500 group-hover:text-white group-hover:scale-110 group-hover:rotate-6 transition-all duration-300">
                                <PackageOpen className="size-5" strokeWidth={2} />
                            </div>
                            <div className="min-w-0">
                                <p className="text-sm font-bold text-foreground truncate">Create Purchase Order</p>
                                <p className="text-xs text-muted-foreground truncate">Order stock from suppliers</p>
                            </div>
                        </Link>
                    </div>
                </div>
            </div>
        </div>
    );
}
