import React from 'react';
import { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

interface StatCardProps {
    label: string;
    value: React.ReactNode;
    icon: LucideIcon;
    color: string;
    change?: string;
    loading?: boolean;
}

const ICON_COLOR_MAP: Record<string, { icon: string; orb: string; hoverBorder: string }> = {
    indigo: {
        icon: 'bg-primary/12 text-primary border-primary/20 group-hover:bg-primary group-hover:text-primary-foreground',
        orb: 'bg-primary/10 group-hover:bg-primary/20',
        hoverBorder: 'hover:border-primary/50 hover:shadow-primary/15',
    },
    sky: {
        icon: 'bg-sky-500/12 text-sky-600 dark:text-sky-400 border-sky-500/20 group-hover:bg-sky-500 group-hover:text-white',
        orb: 'bg-sky-500/10 group-hover:bg-sky-500/20',
        hoverBorder: 'hover:border-sky-500/50 hover:shadow-sky-500/15',
    },
    rose: {
        icon: 'bg-rose-500/12 text-rose-600 dark:text-rose-400 border-rose-500/20 group-hover:bg-rose-500 group-hover:text-white',
        orb: 'bg-rose-500/10 group-hover:bg-rose-500/20',
        hoverBorder: 'hover:border-rose-500/50 hover:shadow-rose-500/15',
    },
    amber: {
        icon: 'bg-amber-500/12 text-amber-600 dark:text-amber-400 border-amber-500/20 group-hover:bg-amber-500 group-hover:text-white',
        orb: 'bg-amber-500/10 group-hover:bg-amber-500/20',
        hoverBorder: 'hover:border-amber-500/50 hover:shadow-amber-500/15',
    },
    emerald: {
        icon: 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 border-emerald-500/20 group-hover:bg-emerald-500 group-hover:text-white',
        orb: 'bg-emerald-500/10 group-hover:bg-emerald-500/20',
        hoverBorder: 'hover:border-emerald-500/50 hover:shadow-emerald-500/15',
    },
};

export default function StatCard({ label, value, icon: Icon, color, change, loading }: StatCardProps) {
    const tone = ICON_COLOR_MAP[color] || ICON_COLOR_MAP.indigo;

    return (
        <div className={cn(
            "group p-6 min-h-[168px] bg-gradient-to-br from-card via-primary/[0.04] to-primary/[0.11] border border-primary/25 rounded-xl shadow-sm hover:shadow-xl hover:-translate-y-1.5 transition-all duration-300 relative overflow-hidden flex flex-col justify-between min-w-0 cursor-default",
            tone.hoverBorder
        )}>
            {/* Animated glowing corner orb */}
            <div className={cn(
                "absolute top-0 right-0 w-28 h-28 rounded-full -mr-8 -mt-8 group-hover:scale-[1.9] transition-transform duration-700 ease-out pointer-events-none",
                tone.orb
            )} />

            <div className="flex justify-between items-start gap-3 relative z-10 mb-4">
                <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-[0.12em] leading-snug">
                    {label}
                </p>
                <div className={cn(
                    "size-11 rounded-xl border flex items-center justify-center shrink-0 transition-all duration-300 group-hover:scale-110 group-hover:rotate-6 shadow-sm",
                    tone.icon
                )}>
                    <Icon className="size-5" strokeWidth={2.25} />
                </div>
            </div>

            <div className="flex items-end justify-between gap-2 relative z-10 min-w-0">
                {loading ? (
                    <div className="h-9 w-28 bg-muted animate-pulse rounded-xl" />
                ) : (
                    <h2 className="text-2xl sm:text-3xl font-extrabold font-mono tabular-nums text-foreground tracking-tight truncate">
                        {value}
                    </h2>
                )}

                {change && (
                    <span className={cn(
                        "text-[11px] font-mono font-bold px-2.5 py-1 rounded-lg border shrink-0 transition-transform duration-300 group-hover:scale-105",
                        change.startsWith('+')
                            ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/25'
                            : 'bg-destructive/10 text-destructive border-destructive/25'
                    )}>
                        {change}
                    </span>
                )}
            </div>
        </div>
    );
}
