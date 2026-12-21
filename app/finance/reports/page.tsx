"use client";

import React, { useEffect, useState } from 'react';
import MainLayout from '@/components/MainLayout';
import Link from 'next/link';
import { 
    BarChart3, 
    PieChart, 
    TrendingUp, 
    ArrowRight, 
    Activity, 
    Box, 
    Layers, 
    Calculator,
    Globe2,
    Briefcase
} from 'lucide-react';
import { cn } from '@/lib/utils';

const reportGroups = [
    {
        title: 'Financial Statements',
        icon: <PieChart size={24} className="text-indigo-400" />,
        color: 'indigo',
        reports: [
            { name: 'Profit & Loss', path: '/finance/reports/profit-loss', desc: 'Income and expense statement' },
            { name: 'Balance Sheet', path: '/finance/reports/balance-sheet', desc: 'Assets, liabilities and equity' },
            { name: 'Cash Flow', path: '/finance/reports/cash-flow', desc: 'Direct cash movement' },
            { name: 'Trial Balance', path: '/finance/reports/trial-balance', desc: 'Account balance verification' },
            { name: 'Trading Account', path: '/finance/reports/trading', desc: 'Gross profit calculation' },
        ]
    },
    {
        title: 'Sub-Ledgers & Aging',
        icon: <Activity size={24} className="text-sky-400" />,
        color: 'sky',
        reports: [
            { name: 'General Ledger', path: '/finance/reports/ledger', desc: 'Detailed account transactions' },
            { name: 'AR Aging', path: '/finance/reports/aging?type=AR', desc: 'Customer outstanding analysis' },
            { name: 'AP Aging', path: '/finance/reports/aging?type=AP', desc: 'Supplier outstanding analysis' },
        ]
    },
    {
        title: 'Inventory & Tax',
        icon: <Box size={24} className="text-emerald-400" />,
        color: 'emerald',
        reports: [
            { name: 'Stock Summary', path: '/finance/reports/stock-summary', desc: 'Warehouse stock levels' },
            { name: 'Stock Item Wise', path: '/finance/reports/stock-item-wise', desc: 'Consolidated item stock' },
            { name: 'Stock Ledger', path: '/finance/reports/stock-ledger', desc: 'Item-wise movement audit' },
            { name: 'Tax Summary', path: '/finance/reports/tax-summary', desc: 'Collected vs paid tax' },
        ]
    }
];

export default function ReportsHub() {
    const [isSuperAdmin, setIsSuperAdmin] = useState(false);

    useEffect(() => {
        const userStr = localStorage.getItem('user');
        if (userStr) {
            try {
                const user = JSON.parse(userStr);
                setIsSuperAdmin(!!user.isSuperAdmin);
            } catch (e) {
                console.error("Failed to parse user", e);
            }
        }
    }, []);

    const consolidatedGroup = {
        title: 'Consolidated Intelligence',
        icon: <Globe2 size={24} className="text-violet-400" />,
        color: 'violet',
        reports: [
            { name: 'Combined Trial Balance', path: '/finance/reports/consolidated/trial-balance', desc: 'Multi-company TB aggregation' },
            { name: 'Combined Profit & Loss', path: '/finance/reports/consolidated/profit-loss', desc: 'Group Level Performance' },
            { name: 'Combined Balance Sheet', path: '/finance/reports/consolidated/balance-sheet', desc: 'Group Level Financial Position' },
        ]
    };

    const groupsToDisplay = isSuperAdmin ? [...reportGroups, consolidatedGroup] : reportGroups;

    return (
        <MainLayout>
            <div className="w-full max-w-[1600px] mx-auto px-3 sm:px-5 lg:px-8 space-y-6 sm:space-y-8 pb-20 animate-in fade-in duration-500">
                
                {/* Header Card */}
                <div className="bg-gradient-to-br from-card via-primary/[0.04] to-primary/[0.12] rounded-2xl p-6 sm:p-8 shadow-sm relative overflow-hidden border border-primary/20">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                        <div className="space-y-3">
                            <div className="inline-flex items-center gap-2 bg-primary/10 text-primary border border-primary/25 px-3.5 py-1.5 rounded-xl text-[11px] font-bold uppercase tracking-[0.12em]">
                                <BarChart3 size={15} /> Financial Intelligence
                            </div>
                            <h1 className="text-2xl sm:text-4xl font-extrabold text-foreground tracking-tight leading-tight">
                                Reports &amp; Analytics Hub
                            </h1>
                            <p className="text-muted-foreground text-xs sm:text-sm max-w-xl">
                                Access real-time financial statements, inventory movements, and tax insights across your organization.
                            </p>
                        </div>
                        
                        <div className="hidden md:flex items-center justify-center bg-card/80 border border-primary/20 rounded-2xl p-6 shadow-sm">
                            <TrendingUp size={56} className="text-primary/60" strokeWidth={1.5} />
                        </div>
                    </div>
                </div>

                {/* Report Grids */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    {groupsToDisplay.map((group, i) => (
                        <div key={i} className="bg-card rounded-2xl border border-border shadow-sm overflow-hidden flex flex-col">
                            {/* Group Header */}
                            <div className="p-5 sm:p-6 border-b border-border bg-gradient-to-r from-primary/[0.06] to-transparent">
                                <div className="flex items-center gap-3">
                                    <div className="size-11 rounded-xl flex items-center justify-center bg-primary/10 text-primary border border-primary/20">
                                        {group.icon}
                                    </div>
                                    <h3 className="text-base sm:text-lg font-bold text-foreground tracking-tight">{group.title}</h3>
                                </div>
                            </div>

                            {/* Reports List */}
                            <div className="p-3 sm:p-4 flex-1 flex flex-col gap-1.5">
                                {group.reports.map((report, j) => (
                                    <Link
                                        key={j}
                                        href={report.path}
                                        className="group p-3.5 rounded-xl hover:bg-primary/[0.06] border border-transparent hover:border-primary/20 transition-all flex flex-col gap-0.5"
                                    >
                                        <div className="flex items-center justify-between">
                                            <span className="font-semibold text-foreground group-hover:text-primary transition-colors text-sm">
                                                {report.name}
                                            </span>
                                            <ArrowRight size={14} className="opacity-0 group-hover:opacity-100 transition-all -translate-x-2 group-hover:translate-x-0 text-primary" />
                                        </div>
                                        <p className="text-xs text-muted-foreground">{report.desc}</p>
                                    </Link>
                                ))}
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </MainLayout>
    );
}
