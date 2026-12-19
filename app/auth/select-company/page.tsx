"use client";

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
    ArrowRight,
    LogOut,
    Star,
    Users,
    TrendingUp,
    Building2,
    Crown,
    ShieldCheck,
    User,
    Loader2,
    Sun,
    Moon
} from 'lucide-react';
import { useCompany, CompanyInfo } from '@/context/CompanyContext';
import { useTheme } from '@/context/ThemeContext';
import { cn } from '@/lib/utils';

export default function SelectCompanyPage() {
    const router = useRouter();
    const { companies, setCompanies, switchCompany, activeCompany, permissionsLoaded } = useCompany();
    const { theme, toggleTheme } = useTheme();
    const [hoveredId, setHoveredId] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [stats, setStats] = useState<Record<string, { sales: number; users: number }>>({});

    useEffect(() => {
        const stored = localStorage.getItem('companies');
        if (stored) {
            try {
                const parsed: CompanyInfo[] = JSON.parse(stored);
                if (parsed.length > 0) {
                    setCompanies(parsed);
                }
            } catch {
                router.push('/auth/login');
            }
        }
        setIsLoading(false);

        const token = localStorage.getItem('token');
        if (token) {
            fetch('/api/user/companies-stats', {
                headers: { 'Authorization': `Bearer ${token}` }
            })
                .then(res => res.json())
                .then(data => {
                    if (data.success) {
                        setStats(data.data);
                    }
                })
                .catch(console.error);
        }
    }, []);

    useEffect(() => {
        if (!isLoading && companies.length === 1 && activeCompany && permissionsLoaded) {
            window.location.href = '/finance/dashboard';
        }
    }, [isLoading, companies, activeCompany, permissionsLoaded, router]);

    useEffect(() => {
        if (!isLoading && companies.length === 0) {
            const token = localStorage.getItem('token');
            if (!token) {
                router.push('/auth/login');
            }
        }
    }, [isLoading, companies, router]);

    const handleSelectCompany = async (company: CompanyInfo) => {
        const token = localStorage.getItem('token');
        if (!token) {
            alert('Token is missing from localStorage!');
            return;
        }

        if (companies.length === 0) {
            setCompanies([company]);
        }
        
        try {
            await switchCompany(company); // PASS FULL OBJECT
            window.location.href = '/finance/dashboard';
        } catch (error: any) {
            alert(`Error switching: ${error.message}`);
        }
    };

    if (isLoading || companies.length <= 1) {
        return (
            <div className="min-h-screen bg-background flex flex-col items-center justify-center gap-4">
                <Loader2 className="w-8 h-8 animate-spin text-primary" />
                <span className="text-muted-foreground font-medium text-sm tracking-widest uppercase">Initializing Console...</span>
            </div>
        );
    }

    const getRoleConfig = (role: string) => {
        switch (role) {
            case 'OWNER': return {
                icon: Crown,
                label: 'Owner',
                color: 'text-amber-500',
                bg: 'bg-amber-500/10'
            };
            case 'ADMIN': return {
                icon: ShieldCheck,
                label: 'Admin',
                color: 'text-primary',
                bg: 'bg-primary/10'
            };
            default: return {
                icon: User,
                label: 'User',
                color: 'text-emerald-500',
                bg: 'bg-emerald-500/10'
            };
        }
    };

    return (
        <div className="min-h-screen bg-background text-foreground flex flex-col items-center justify-center p-4 sm:p-6 relative overflow-hidden font-sans transition-colors duration-300">
            {/* Subtle Theme Glow */}
            <div className="absolute -top-32 -right-32 w-96 h-96 bg-primary/10 rounded-full blur-3xl pointer-events-none" />
            <div className="absolute -bottom-32 -left-32 w-96 h-96 bg-primary/10 rounded-full blur-3xl pointer-events-none" />

            {/* Top-Right Theme Toggle */}
            <div className="w-full max-w-2xl flex justify-end mb-4 sm:mb-0 sm:fixed sm:top-6 sm:right-6 z-20">
                <button
                    type="button"
                    onClick={toggleTheme}
                    className="size-10 rounded-xl border border-border bg-card hover:bg-muted/40 text-muted-foreground hover:text-primary flex items-center justify-center transition-all cursor-pointer active:scale-95 shadow-sm"
                    title={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
                    aria-label="Toggle Light/Dark theme"
                >
                    {theme === 'light' ? <Moon className="size-4" /> : <Sun className="size-4" />}
                </button>
            </div>

            <div className="w-full max-w-2xl relative z-10 space-y-8">
                {/* Header */}
                <div className="text-center space-y-2.5">
                    <div className="size-14 rounded-2xl bg-primary text-primary-foreground mx-auto flex items-center justify-center shadow-lg shadow-primary/25 font-black text-2xl mb-4">
                        A
                    </div>
                    <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.12em] text-primary">
                        Workspace Selection
                    </span>
                    <h1 className="text-2xl sm:text-3xl font-extrabold text-foreground tracking-tight">
                        Select Company
                    </h1>
                    <p className="text-xs sm:text-sm text-muted-foreground">
                        Choose a workspace to continue to your dashboard
                    </p>
                </div>

                {/* Company Cards */}
                <div className="grid gap-4">
                    {companies.map((company) => {
                        const role = getRoleConfig(company.role);
                        const RoleIcon = role.icon;
                        const isHovered = hoveredId === company.id;

                        return (
                            <button
                                key={company.id}
                                type="button"
                                onClick={() => handleSelectCompany(company)}
                                onMouseEnter={() => setHoveredId(company.id)}
                                onMouseLeave={() => setHoveredId(null)}
                                className={cn(
                                    "w-full text-left p-4 sm:p-6 rounded-2xl border transition-all duration-300 group relative overflow-hidden cursor-pointer",
                                    "bg-gradient-to-br from-card via-primary/[0.03] to-primary/[0.10]",
                                    isHovered
                                        ? "border-primary shadow-lg shadow-primary/10 -translate-y-0.5"
                                        : "border-primary/20 shadow-sm hover:border-primary/50"
                                )}
                            >
                                <div className="flex items-start sm:items-center gap-4 sm:gap-5 relative z-10">
                                    {/* Company Icon */}
                                    <div className={cn(
                                        "size-12 sm:size-14 rounded-xl border flex items-center justify-center shrink-0 transition-all duration-300 group-hover:scale-110 group-hover:rotate-3",
                                        isHovered
                                            ? "bg-primary text-primary-foreground border-primary shadow-md shadow-primary/25"
                                            : "bg-primary/10 text-primary border-primary/20"
                                    )}>
                                        {company.logo ? (
                                            <img src={company.logo} alt={company.name} className="size-9 rounded-lg object-cover" />
                                        ) : (
                                            <Building2 className="size-6" />
                                        )}
                                    </div>

                                    {/* Company Info */}
                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-center gap-2 flex-wrap">
                                            <h3 className="text-base sm:text-lg font-bold text-foreground truncate">
                                                {company.name}
                                            </h3>
                                            {company.isDefault && (
                                                <Star className="size-3.5 fill-amber-400 text-amber-400 shrink-0" />
                                            )}
                                            <span className={cn(
                                                "inline-flex sm:hidden items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-bold uppercase tracking-wider",
                                                role.bg,
                                                role.color,
                                                "border-current/20"
                                            )}>
                                                <RoleIcon className="size-3" />
                                                {role.label}
                                            </span>
                                        </div>
                                        {company.email && (
                                            <p className="text-xs text-muted-foreground truncate mt-0.5">{company.email}</p>
                                        )}

                                        {/* Quick Stats */}
                                        <div className="flex flex-wrap gap-4 sm:gap-6 mt-3">
                                            <div className="flex items-center gap-2">
                                                <div className="size-7 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                                                    <TrendingUp className="size-3.5" />
                                                </div>
                                                <div>
                                                    <div className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider">Sales</div>
                                                    <div className="text-xs font-mono font-bold tabular-nums text-foreground">
                                                        {stats[company.id]?.sales ? `$${(stats[company.id].sales / 1000).toFixed(1)}k` : '$12.5k'}
                                                    </div>
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-2">
                                                <div className="size-7 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                                                    <Users className="size-3.5" />
                                                </div>
                                                <div>
                                                    <div className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider">Team</div>
                                                    <div className="text-xs font-mono font-bold tabular-nums text-foreground">
                                                        {stats[company.id]?.users || '4'}
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Role Badge + Arrow */}
                                    <div className="flex items-center gap-3 shrink-0 self-center">
                                        <div className={cn(
                                            "hidden sm:flex items-center gap-1.5 px-3 py-1 rounded-full border text-[10px] font-bold uppercase tracking-wider",
                                            role.bg,
                                            role.color,
                                            "border-current/20"
                                        )}>
                                            <RoleIcon className="size-3" />
                                            {role.label}
                                        </div>
                                        <div className={cn(
                                            "size-9 sm:size-10 rounded-xl border flex items-center justify-center transition-all duration-300 group-hover:translate-x-1",
                                            isHovered
                                                ? "bg-primary text-primary-foreground border-primary"
                                                : "bg-card text-muted-foreground border-border"
                                        )}>
                                            <ArrowRight className="size-4" />
                                        </div>
                                    </div>
                                </div>
                            </button>
                        );
                    })}
                </div>

                {/* Logout Link */}
                <div className="text-center pt-2">
                    <button
                        type="button"
                        onClick={() => {
                            localStorage.clear();
                            router.push('/auth/login');
                        }}
                        className="group inline-flex items-center gap-2 px-4 py-2 rounded-xl text-muted-foreground hover:text-foreground hover:bg-muted/40 text-xs font-bold uppercase tracking-wider transition-all cursor-pointer"
                    >
                        <LogOut className="size-4 group-hover:-translate-x-0.5 transition-transform" />
                        Sign out and switch account
                    </button>
                </div>

                <div className="text-center text-[10px] font-mono text-muted-foreground/60 uppercase tracking-[0.2em]">
                    &copy; Antigravity Accounting 2026
                </div>
            </div>
        </div>
    );
}
