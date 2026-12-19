"use client";

import React from 'react';
import { useRouter } from 'next/navigation';
import { useTheme, COLOR_THEME_PRESETS } from '@/context/ThemeContext';
import { useNotifications } from '@/context/NotificationContext';
import { useCompany } from '@/context/CompanyContext';
import { Search, Moon, Sun, Bell, LogOut, Menu, Calendar, Plus, Building2, Settings, ChevronDown, Palette, Check } from 'lucide-react';
import { authenticatedFetch } from '@/lib/api-client';
import { cn } from '@/lib/utils';

export default function Header({ onOpenMobileMenu }: { onOpenMobileMenu?: () => void }) {
    const router = useRouter();
    const { theme, toggleTheme, colorTheme, setColorTheme } = useTheme();
    const { notifications } = useNotifications();
    const [user, setUser] = React.useState<any>(null);
    const [profileOpen, setProfileOpen] = React.useState(false);

    React.useEffect(() => {
        const storedUser = localStorage.getItem('user');
        if (storedUser) {
            setUser(JSON.parse(storedUser));
        }
    }, []);
    const { clearCompany, activeCompany } = useCompany();
    const [activeFY, setActiveFY] = React.useState<string | null>(null);

    React.useEffect(() => {
        if (!activeCompany?.id) {
            setActiveFY(null);
            return;
        }
        
        const fetchFY = async () => {
            try {
                const res = await authenticatedFetch('/api/finance/fiscal-year', { cache: 'no-store' });
                const json = await res.json();
                if (json.success && Array.isArray(json.data)) {
                    const active = json.data.find((fy: any) => fy.isOpen === true);
                    if (active) {
                        setActiveFY(active.name);
                    } else {
                        setActiveFY('No Active FY');
                    }
                } else {
                    setActiveFY('API Error');
                }
            } catch (err) {
                console.error('Failed to fetch FY:', err);
                setActiveFY('Fetch Error');
            }
        };
        fetchFY();
    }, [activeCompany?.id]);

    const handleLogout = async () => {
        try {
            const token = localStorage.getItem('token');
            await fetch('/api/auth/clear-session', { method: 'POST', headers: { 'Authorization': `Bearer ${token}` } });
            await fetch('/api/auth/logout', {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${token}`
                }
            });
        } catch (error) {
            console.error('Logout failed:', error);
        }
        
        clearCompany(); // Reset CompanyContext state
        
        localStorage.clear();
        window.location.href = '/auth/login';
    };

    const initials = React.useMemo(() => {
        const name = (user?.fullName || 'Administrator').trim();
        const parts = name.split(/\s+/);
        if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
        return name.slice(0, 2).toUpperCase();
    }, [user?.fullName]);

    return (
        <header className="h-[74px] border-b border-sidebar-border bg-sidebar text-sidebar-foreground flex items-center justify-between gap-3 px-4 sm:px-6 lg:px-8 sticky top-0 z-40 transition-colors duration-300 shadow-sm">
            <div className="flex items-center gap-3 sm:gap-4 min-w-0">
                {onOpenMobileMenu && (
                    <button
                        type="button"
                        onClick={onOpenMobileMenu}
                        className="lg:hidden size-10 rounded-xl border border-sidebar-border bg-sidebar-accent hover:bg-sidebar-accent/80 text-sidebar-foreground flex items-center justify-center transition-colors cursor-pointer shrink-0"
                        aria-label="Open navigation menu"
                    >
                        <Menu className="size-5" />
                    </button>
                )}
                {/* Search Bar */}
                <div className="relative group hidden sm:block">
                    <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-sidebar-foreground/50 group-focus-within:text-primary transition-colors" strokeWidth={2.25} />
                    <input
                        type="text"
                        placeholder="Global search"
                        className="h-10 pl-10 pr-16 bg-sidebar-accent/80 border border-sidebar-border focus:border-primary rounded-xl w-52 md:w-72 text-sm focus:ring-2 focus:ring-primary/25 transition-all outline-none text-sidebar-foreground placeholder:text-sidebar-foreground/45"
                    />
                    <div className="absolute right-3 top-1/2 -translate-y-1/2 flex gap-1 pointer-events-none">
                        <kbd className="hidden md:inline-flex items-center px-1.5 py-0.5 rounded-md bg-sidebar text-[10px] font-mono font-bold text-sidebar-foreground/60 border border-sidebar-border">Alt</kbd>
                        <kbd className="hidden md:inline-flex items-center px-1.5 py-0.5 rounded-md bg-sidebar text-[10px] font-mono font-bold text-sidebar-foreground/60 border border-sidebar-border">K</kbd>
                    </div>
                </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
                {/* Active FY Badge */}
                <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-xl border border-emerald-500/25 bg-emerald-500/10">
                    <Calendar className="size-3.5 text-emerald-400 shrink-0" />
                    <span className="text-xs font-mono font-bold text-emerald-400 tracking-wider">{activeFY || 'Loading...'}</span>
                    <span className="size-2 rounded-full bg-emerald-400 animate-pulse" />
                </div>

                {/* Theme Toggle */}
                <button
                    type="button"
                    onClick={toggleTheme}
                    className="size-10 rounded-xl bg-sidebar-accent/80 border border-sidebar-border hover:border-primary/40 text-sidebar-foreground/75 hover:text-primary flex items-center justify-center transition-all active:scale-95 cursor-pointer"
                    title={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
                    aria-label="Toggle Light/Dark theme"
                >
                    {theme === 'light' ? <Moon className="size-4" strokeWidth={2.25} /> : <Sun className="size-4" strokeWidth={2.25} />}
                </button>

                {/* Notifications */}
                <button
                    type="button"
                    className="relative size-10 rounded-xl bg-sidebar-accent/80 border border-sidebar-border hover:border-primary/40 text-sidebar-foreground/75 hover:text-primary flex items-center justify-center transition-all active:scale-95 cursor-pointer"
                    aria-label="Notifications"
                >
                    <Bell className="size-4" strokeWidth={2.25} />
                    {notifications.length > 0 && (
                        <span className="absolute top-2 right-2 size-2.5 bg-rose-500 rounded-full border-2 border-sidebar animate-pulse" />
                    )}
                </button>

                {/* Quick New Voucher */}
                <button
                    type="button"
                    onClick={() => router.push('/finance/vouchers/journal/new')}
                    className="hidden xl:inline-flex items-center gap-1.5 h-10 px-3.5 rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 text-xs font-semibold shadow-sm transition-all active:scale-[0.98] cursor-pointer"
                >
                    <Plus className="size-4" strokeWidth={2.5} />
                    <span>New Voucher</span>
                </button>

                <div className="hidden sm:block h-7 w-px bg-sidebar-border mx-0.5" />

                {/* User Profile Dropdown */}
                <div className="relative">
                    <button
                        type="button"
                        onClick={() => setProfileOpen(prev => !prev)}
                        className="flex items-center gap-2.5 p-1.5 pr-2.5 rounded-xl bg-sidebar-accent/60 hover:bg-sidebar-accent border border-sidebar-border transition-all cursor-pointer"
                        aria-expanded={profileOpen}
                    >
                        <div className="size-8 rounded-lg bg-primary text-primary-foreground flex items-center justify-center text-xs font-extrabold shrink-0 shadow-sm">
                            {initials}
                        </div>
                        <div className="text-left hidden sm:block min-w-0">
                            <p className="text-xs font-bold text-sidebar-foreground truncate max-w-[120px] leading-tight">
                                {user?.fullName || 'Administrator'}
                            </p>
                            <p className="text-[10px] text-sidebar-foreground/60 font-semibold uppercase tracking-wider truncate max-w-[120px]">
                                {activeCompany?.role || (user?.isSuperAdmin ? 'Super Admin' : 'Power User')}
                            </p>
                        </div>
                        <ChevronDown className={cn("size-3.5 text-sidebar-foreground/60 transition-transform duration-200 hidden sm:block", profileOpen && "rotate-180")} />
                    </button>

                    {profileOpen && (
                        <>
                            <div
                                className="fixed inset-0 z-40"
                                onClick={() => setProfileOpen(false)}
                            />
                            <div className="absolute right-0 mt-2 w-64 rounded-2xl border border-sidebar-border bg-sidebar text-sidebar-foreground shadow-2xl z-50 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
                                <div className="p-3.5 border-b border-sidebar-border bg-sidebar-accent/40">
                                    <div className="flex items-center gap-3">
                                        <div className="size-10 rounded-xl bg-primary text-primary-foreground flex items-center justify-center text-sm font-extrabold shrink-0">
                                            {initials}
                                        </div>
                                        <div className="min-w-0">
                                            <p className="text-sm font-bold text-sidebar-foreground truncate">{user?.fullName || 'Administrator'}</p>
                                            <p className="text-xs text-sidebar-foreground/60 truncate">{user?.email || 'Power User'}</p>
                                        </div>
                                    </div>
                                    {activeCompany?.name && (
                                        <div className="mt-2.5 pt-2 border-t border-sidebar-border/70 flex items-center justify-between text-[11px]">
                                            <span className="text-sidebar-foreground/60 truncate">{activeCompany.name}</span>
                                            <span className="px-1.5 py-0.5 rounded bg-primary/15 text-primary font-bold uppercase text-[9px] shrink-0">
                                                {activeCompany.role}
                                            </span>
                                        </div>
                                    )}
                                </div>

                                <div className="p-1.5 space-y-0.5">
                                    <button
                                        type="button"
                                        onClick={() => { setProfileOpen(false); router.push('/auth/select-company'); }}
                                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs sm:text-sm text-sidebar-foreground/85 hover:bg-sidebar-accent hover:text-sidebar-foreground transition-colors cursor-pointer"
                                    >
                                        <Building2 className="size-4 text-primary shrink-0" />
                                        <span>Switch Workspace</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => { setProfileOpen(false); router.push('/settings/company'); }}
                                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs sm:text-sm text-sidebar-foreground/85 hover:bg-sidebar-accent hover:text-sidebar-foreground transition-colors cursor-pointer"
                                    >
                                        <Settings className="size-4 text-sidebar-foreground/70 shrink-0" />
                                        <span>Account &amp; Settings</span>
                                    </button>
                                </div>

                                {/* 6-Color Theme Switcher */}
                                <div className="px-3 py-2.5 border-t border-sidebar-border">
                                    <div className="flex items-center justify-between mb-2">
                                        <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-sidebar-foreground/60 flex items-center gap-1.5">
                                            <Palette className="size-3 text-primary" />
                                            Theme Color
                                        </span>
                                        <span className="text-[10px] font-semibold text-sidebar-foreground/80">
                                            {COLOR_THEME_PRESETS.find(p => p.id === colorTheme)?.label}
                                        </span>
                                    </div>
                                    <div className="grid grid-cols-6 gap-1.5">
                                        {COLOR_THEME_PRESETS.map((preset) => {
                                            const active = colorTheme === preset.id;
                                            return (
                                                <button
                                                    key={preset.id}
                                                    type="button"
                                                    onClick={() => setColorTheme(preset.id)}
                                                    title={preset.label}
                                                    aria-label={`Select ${preset.label} theme`}
                                                    className={cn(
                                                        "size-8 rounded-lg flex items-center justify-center transition-all cursor-pointer border",
                                                        active
                                                            ? "border-white scale-110 shadow-md"
                                                            : "border-white/15 hover:scale-105 opacity-85 hover:opacity-100"
                                                    )}
                                                    style={{ backgroundColor: preset.swatch }}
                                                >
                                                    {active && <Check className="size-3.5 text-white stroke-[3]" />}
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>

                                <div className="p-1.5 border-t border-sidebar-border">
                                    <button
                                        type="button"
                                        onClick={() => { setProfileOpen(false); handleLogout(); }}
                                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                                    >
                                        <LogOut className="size-4 shrink-0" />
                                        <span>Sign Out</span>
                                    </button>
                                </div>
                            </div>
                        </>
                    )}
                </div>
            </div>
        </header>
    );
}
