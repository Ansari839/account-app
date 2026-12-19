"use client";

import React from 'react';
import {
    ResponsiveContainer,
    AreaChart,
    Area,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    PieChart,
    Pie,
    Cell,
} from 'recharts';
import { TrendingUp, PieChart as PieChartIcon } from 'lucide-react';

interface DashboardChartsProps {
    chartData?: { name: string; revenue: number; purchases?: number }[];
    monthlySales: number;
    totalPurchases: number;
    totalReceivables: number;
    totalPayables: number;
    currencySymbol?: string;
    loading?: boolean;
}

const DONUT_COLORS = [
    'var(--chart-1)',
    'var(--chart-2)',
    'var(--chart-3)',
    'var(--chart-4)',
];

function formatCompactMoney(val: number, symbol: string) {
    const abs = Math.abs(val);
    if (abs >= 1_000_000) return `${symbol}${(val / 1_000_000).toFixed(1)}M`;
    if (abs >= 1_000) return `${symbol}${(val / 1_000).toFixed(0)}k`;
    return `${symbol}${val}`;
}

export default function DashboardCharts({
    chartData = [],
    monthlySales,
    totalPurchases,
    totalReceivables,
    totalPayables,
    currencySymbol = 'Rs',
    loading = false,
}: DashboardChartsProps) {
    const revenueSeries = React.useMemo(() => {
        if (chartData && chartData.length > 0) return chartData;
        return [
            { name: 'Jul', revenue: 0, purchases: 0 },
            { name: 'Aug', revenue: 0, purchases: 0 },
            { name: 'Sep', revenue: 0, purchases: 0 },
            { name: 'Oct', revenue: 0, purchases: 0 },
            { name: 'Nov', revenue: 0, purchases: 0 },
            { name: 'Dec', revenue: 0, purchases: 0 },
        ];
    }, [chartData]);

    const breakdownData = React.useMemo(() => {
        const items = [
            { name: 'Sales', value: Math.max(0, Number(monthlySales || 0)), color: DONUT_COLORS[0] },
            { name: 'Purchases', value: Math.max(0, Number(totalPurchases || 0)), color: DONUT_COLORS[1] },
            { name: 'Receivables', value: Math.max(0, Number(totalReceivables || 0)), color: DONUT_COLORS[2] },
            { name: 'Payables', value: Math.max(0, Number(totalPayables || 0)), color: DONUT_COLORS[3] },
        ];
        const total = items.reduce((s, i) => s + i.value, 0);
        return { items, total };
    }, [monthlySales, totalPurchases, totalReceivables, totalPayables]);

    const donutPlotData = breakdownData.total > 0
        ? breakdownData.items.filter(i => i.value > 0)
        : [{ name: 'No Activity', value: 1, color: 'var(--border)' }];

    return (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Area Chart: Monthly Revenue Trend */}
            <div className="lg:col-span-2 bg-gradient-to-br from-card via-primary/[0.02] to-primary/[0.07] border border-primary/20 rounded-xl p-5 sm:p-6 shadow-sm flex flex-col min-w-0">
                <div className="flex items-center justify-between gap-3 mb-4">
                    <div className="flex items-center gap-3 min-w-0">
                        <div className="size-10 rounded-xl bg-primary/10 text-primary border border-primary/20 flex items-center justify-center shrink-0">
                            <TrendingUp className="size-5" />
                        </div>
                        <div className="min-w-0">
                            <h3 className="text-base sm:text-lg font-bold text-foreground truncate">
                                Monthly Revenue &amp; Purchases
                            </h3>
                            <p className="text-xs text-muted-foreground truncate">
                                Fiscal year income vs procurement trend
                            </p>
                        </div>
                    </div>
                    <div className="hidden sm:flex items-center gap-2 shrink-0">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-primary/10 text-primary border border-primary/20 text-[11px] font-mono font-bold">
                            <span className="size-2 rounded-full bg-primary" />
                            Sales: {formatCompactMoney(monthlySales, currencySymbol)}
                        </span>
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 text-[11px] font-mono font-bold">
                            <span className="size-2 rounded-full bg-emerald-500" />
                            Purchases: {formatCompactMoney(totalPurchases, currencySymbol)}
                        </span>
                    </div>
                </div>

                <div className="h-[260px] sm:h-[290px] w-full">
                    {loading ? (
                        <div className="h-full w-full rounded-xl bg-muted/40 animate-pulse" />
                    ) : (
                        <ResponsiveContainer width="100%" height="100%">
                            <AreaChart data={revenueSeries} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                                <defs>
                                    <linearGradient id="revenueAreaGrad" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor="var(--primary)" stopOpacity={0.35} />
                                        <stop offset="95%" stopColor="var(--primary)" stopOpacity={0.02} />
                                    </linearGradient>
                                    <linearGradient id="purchaseAreaGrad" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor="var(--chart-2)" stopOpacity={0.35} />
                                        <stop offset="95%" stopColor="var(--chart-2)" stopOpacity={0.02} />
                                    </linearGradient>
                                </defs>
                                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                                <XAxis
                                    dataKey="name"
                                    tick={{ fill: 'var(--muted-foreground)', fontSize: 11, fontFamily: 'var(--font-mono)' }}
                                    axisLine={{ stroke: 'var(--border)' }}
                                    tickLine={false}
                                />
                                <YAxis
                                    tickFormatter={(v) => formatCompactMoney(Number(v), currencySymbol)}
                                    tick={{ fill: 'var(--muted-foreground)', fontSize: 11, fontFamily: 'var(--font-mono)' }}
                                    axisLine={false}
                                    tickLine={false}
                                    width={64}
                                />
                                <Tooltip
                                    content={({ active, payload, label }) => {
                                        if (!active || !payload?.length) return null;
                                        return (
                                            <div className="bg-popover text-popover-foreground border border-border rounded-xl shadow-xl px-3.5 py-2.5 text-xs space-y-1">
                                                <div className="font-bold text-muted-foreground uppercase tracking-wider">{label}</div>
                                                {payload.map((entry: any) => (
                                                    <div key={entry.dataKey} className="flex items-center justify-between gap-4 font-mono font-bold">
                                                        <span className="capitalize text-muted-foreground">{entry.dataKey}:</span>
                                                        <span className="text-foreground">{currencySymbol}{Number(entry.value || 0).toLocaleString()}</span>
                                                    </div>
                                                ))}
                                            </div>
                                        );
                                    }}
                                />
                                <Area
                                    type="monotone"
                                    dataKey="revenue"
                                    stroke="var(--primary)"
                                    strokeWidth={2.5}
                                    fillOpacity={1}
                                    fill="url(#revenueAreaGrad)"
                                    isAnimationActive={true}
                                    animationDuration={900}
                                />
                                <Area
                                    type="monotone"
                                    dataKey="purchases"
                                    stroke="var(--chart-2)"
                                    strokeWidth={2.5}
                                    fillOpacity={1}
                                    fill="url(#purchaseAreaGrad)"
                                    isAnimationActive={true}
                                    animationDuration={1000}
                                />
                            </AreaChart>
                        </ResponsiveContainer>
                    )}
                </div>
            </div>

            {/* Donut Chart: Financial Mix */}
            <div className="bg-gradient-to-br from-card via-primary/[0.02] to-primary/[0.07] border border-primary/20 rounded-xl p-5 sm:p-6 shadow-sm flex flex-col justify-between min-w-0">
                <div className="flex items-center gap-3 mb-2">
                    <div className="size-10 rounded-xl bg-primary/10 text-primary border border-primary/20 flex items-center justify-center shrink-0">
                        <PieChartIcon className="size-5" />
                    </div>
                    <div className="min-w-0">
                        <h3 className="text-base sm:text-lg font-bold text-foreground truncate">
                            Financial Mix
                        </h3>
                        <p className="text-xs text-muted-foreground truncate">
                            Sales, purchases &amp; balances
                        </p>
                    </div>
                </div>

                <div className="relative h-[200px] w-full">
                    {loading ? (
                        <div className="h-full w-full rounded-xl bg-muted/40 animate-pulse" />
                    ) : (
                        <>
                            <ResponsiveContainer width="100%" height="100%">
                                <PieChart>
                                    <Pie
                                        data={donutPlotData}
                                        dataKey="value"
                                        nameKey="name"
                                        cx="50%"
                                        cy="50%"
                                        innerRadius={56}
                                        outerRadius={80}
                                        paddingAngle={breakdownData.total > 0 ? 3 : 0}
                                        stroke="none"
                                        isAnimationActive={true}
                                        animationDuration={850}
                                    >
                                        {donutPlotData.map((entry, idx) => (
                                            <Cell key={idx} fill={entry.color} />
                                        ))}
                                    </Pie>
                                    <Tooltip
                                        content={({ active, payload }) => {
                                            if (!active || !payload?.length || breakdownData.total === 0) return null;
                                            const item = payload[0];
                                            return (
                                                <div className="bg-popover text-popover-foreground border border-border rounded-xl shadow-xl px-3 py-2 text-xs">
                                                    <div className="font-semibold text-muted-foreground">{item.name}</div>
                                                    <div className="font-mono font-bold text-foreground">
                                                        {currencySymbol}{Number(item.value || 0).toLocaleString()}
                                                    </div>
                                                </div>
                                            );
                                        }}
                                    />
                                </PieChart>
                            </ResponsiveContainer>
                            {/* Centered Total */}
                            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                                <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                                    Volume
                                </span>
                                <span className="text-sm sm:text-base font-extrabold font-mono tabular-nums text-foreground">
                                    {formatCompactMoney(breakdownData.total, currencySymbol)}
                                </span>
                            </div>
                        </>
                    )}
                </div>

                {/* Legend */}
                <div className="grid grid-cols-2 gap-2 pt-3 border-t border-border/60">
                    {breakdownData.items.map((item) => (
                        <div key={item.name} className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg bg-card/70 border border-border/60 min-w-0">
                            <div className="flex items-center gap-1.5 min-w-0">
                                <span className="size-2.5 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                                <span className="text-[11px] font-semibold text-muted-foreground truncate">{item.name}</span>
                            </div>
                            <span className="text-[11px] font-mono font-bold tabular-nums text-foreground shrink-0">
                                {formatCompactMoney(item.value, currencySymbol)}
                            </span>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}
