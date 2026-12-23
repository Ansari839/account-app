"use client";

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
    Mail,
    Lock,
    ArrowRight,
    Loader2,
    ShieldCheck,
    Sun,
    Moon,
    Eye,
    EyeOff,
    Sparkles,
    Layers,
    BarChart3
} from 'lucide-react';
import { useNotifications } from '@/context/NotificationContext';
import { useCompany } from '@/context/CompanyContext';
import { useTheme } from '@/context/ThemeContext';
import { cn } from '@/lib/utils';

export default function LoginPage() {
    const router = useRouter();
    const { showNotification } = useNotifications();
    const { clearCompany } = useCompany();
    const { theme, toggleTheme } = useTheme();
    const [email, setEmail] = useState('admin@antigravity.erp');
    const [password, setPassword] = useState('Admin@123');
    const [showPassword, setShowPassword] = useState(false);
    const [isLoading, setIsLoading] = useState(false);

    useEffect(() => {
        // Force clear any stale company context state if the user visits the login page
        clearCompany();
    }, [clearCompany]);

    const handleLogin = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsLoading(true);

        try {
            const res = await fetch('/api/auth/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, password })
            });

            const json = await res.json();

            if (json.success) {
                const userName = json.data?.user?.name || json.data?.user?.email || 'User';
                showNotification(
                    'success',
                    `Welcome back, ${userName}! You are signed in to AccuSync ERP.`,
                    `Welcome, ${userName}`
                );
                localStorage.setItem('token', json.data.token);
                localStorage.setItem('user', JSON.stringify(json.data.user));
                localStorage.setItem('isLoggedIn', 'true');

                const companies = json.data.companies || [];
                localStorage.setItem('companies', JSON.stringify(companies));

                if (companies.length > 0) {
                    router.push('/auth/select-company');
                } else {
                    showNotification('error', 'No company assigned to your account. Contact admin.');
                }
            } else {
                showNotification('error', json.error || 'Invalid email or password');
            }
        } catch (err: any) {
            showNotification('error', 'Login server unreachable. Please try again.');
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-background text-foreground flex flex-col lg:flex-row font-sans transition-colors duration-300">
            {/* Left Side: Theme-Aware Branding Panel (Desktop) */}
            <div className="hidden lg:flex lg:w-[52%] relative overflow-hidden bg-gradient-to-br from-card via-primary/[0.06] to-primary/[0.16] border-r border-border flex-col justify-between p-12 xl:p-16">
                {/* Subtle Glow & Grid Overlay */}
                <div className="absolute -top-24 -left-24 w-96 h-96 bg-primary/15 rounded-full blur-3xl pointer-events-none" />
                <div className="absolute -bottom-24 -right-24 w-96 h-96 bg-primary/10 rounded-full blur-3xl pointer-events-none" />
                <div className="absolute inset-0 bg-[linear-gradient(to_right,var(--border)_1px,transparent_1px),linear-gradient(to_bottom,var(--border)_1px,transparent_1px)] bg-[size:64px_64px] opacity-25 pointer-events-none" />

                <div className="relative z-10 flex items-center gap-3.5">
                    <div className="size-12 rounded-xl bg-primary text-primary-foreground flex items-center justify-center shadow-lg shadow-primary/25 font-black text-xl">
                        A
                    </div>
                    <div>
                        <span className="text-xl font-extrabold tracking-tight text-foreground">
                            AccuSync <span className="text-primary">ERP</span>
                        </span>
                        <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                            Enterprise Accounting
                        </p>
                    </div>
                </div>

                <div className="relative z-10 space-y-6 max-w-xl">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-[0.12em] bg-primary/10 text-primary border border-primary/25">
                        <Sparkles className="size-3.5 shrink-0" />
                        SyncPro Console
                    </span>
                    <h1 className="text-4xl xl:text-5xl font-extrabold text-foreground leading-[1.12] tracking-tight">
                        Financial clarity, <br />
                        <span className="text-primary">engineered for scale.</span>
                    </h1>
                    <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                        The unified operating system for your business. Manage multi-company accounts, import GDs, production accruals, and real-time ledgers in one secure console.
                    </p>

                    <div className="grid grid-cols-2 gap-4 pt-4">
                        <div className="p-4 rounded-2xl border border-primary/20 bg-gradient-to-br from-card via-primary/[0.03] to-primary/[0.08] space-y-1.5">
                            <div className="size-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                                <Layers className="size-4" />
                            </div>
                            <div className="text-sm font-bold text-foreground">Multi-Company ERP</div>
                            <p className="text-xs text-muted-foreground">Role-based access &amp; instant workspace switching</p>
                        </div>
                        <div className="p-4 rounded-2xl border border-primary/20 bg-gradient-to-br from-card via-primary/[0.03] to-primary/[0.08] space-y-1.5">
                            <div className="size-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                                <BarChart3 className="size-4" />
                            </div>
                            <div className="text-sm font-bold text-foreground">Real-Time Ledgers</div>
                            <p className="text-xs text-muted-foreground">Automated GL, Inventory &amp; Production costing</p>
                        </div>
                    </div>
                </div>

                <div className="relative z-10 flex items-center gap-2 text-xs font-semibold text-muted-foreground">
                    <ShieldCheck className="size-4 text-emerald-500 shrink-0" />
                    <span>8-Hour Persistent Session &bull; End-to-End Encrypted</span>
                </div>
            </div>

            {/* Right Side: Auth Form */}
            <div className="w-full lg:w-[48%] flex-1 flex flex-col items-center justify-center p-4 sm:p-8 lg:p-12 relative bg-background">
                {/* Top-Right Theme Toggle */}
                <div className="w-full max-w-md flex items-center justify-between lg:justify-end mb-6 lg:mb-0 lg:absolute lg:top-6 lg:right-6">
                    <div className="flex lg:hidden items-center gap-2.5">
                        <div className="size-9 rounded-xl bg-primary text-primary-foreground flex items-center justify-center font-black text-base shadow-sm">
                            A
                        </div>
                        <span className="text-base font-extrabold tracking-tight text-foreground">
                            AccuSync <span className="text-primary">ERP</span>
                        </span>
                    </div>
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

                <div className="w-full max-w-md rounded-2xl border border-primary/20 bg-gradient-to-br from-card via-primary/[0.02] to-primary/[0.06] shadow-xl p-6 sm:p-8 space-y-6">
                    <div className="space-y-1.5">
                        <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.12em] text-primary">
                            Secure Sign In
                        </span>
                        <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
                            Welcome back
                        </h2>
                        <p className="text-xs sm:text-sm text-muted-foreground">
                            Enter your credentials to access your console
                        </p>
                    </div>

                    <form onSubmit={handleLogin} className="space-y-5">
                        <div className="space-y-4">
                            <div className="space-y-1.5">
                                <label className="block text-xs sm:text-sm font-semibold text-foreground">
                                    Work Email
                                </label>
                                <div className="relative group">
                                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-muted-foreground group-focus-within:text-primary transition-colors">
                                        <Mail className="size-4 shrink-0" />
                                    </div>
                                    <input
                                        type="email"
                                        value={email}
                                        onChange={(e) => setEmail(e.target.value)}
                                        required
                                        className="w-full h-11 pl-10 pr-3.5 rounded-xl bg-background border border-border text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary transition-all"
                                        placeholder="name@company.com"
                                    />
                                </div>
                            </div>

                            <div className="space-y-1.5">
                                <label className="block text-xs sm:text-sm font-semibold text-foreground">
                                    Password
                                </label>
                                <div className="relative group">
                                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-muted-foreground group-focus-within:text-primary transition-colors">
                                        <Lock className="size-4 shrink-0" />
                                    </div>
                                    <input
                                        type={showPassword ? 'text' : 'password'}
                                        value={password}
                                        onChange={(e) => setPassword(e.target.value)}
                                        required
                                        className="w-full h-11 pl-10 pr-10 rounded-xl bg-background border border-border text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary transition-all"
                                        placeholder="••••••••"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowPassword(p => !p)}
                                        className="absolute inset-y-0 right-0 pr-3 flex items-center text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                                    >
                                        {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                                    </button>
                                </div>
                            </div>
                        </div>

                        <div className="flex items-center justify-between gap-2 text-xs sm:text-sm">
                            <label className="flex items-center gap-2 text-muted-foreground cursor-pointer select-none">
                                <input
                                    type="checkbox"
                                    defaultChecked
                                    className="size-4 rounded border-border accent-primary cursor-pointer"
                                />
                                <span className="font-medium text-foreground">Remember me (8h)</span>
                            </label>
                            <a href="#" className="text-primary font-semibold hover:underline">
                                Forgot password?
                            </a>
                        </div>

                        <button
                            type="submit"
                            disabled={isLoading}
                            className={cn(
                                "w-full h-11 px-6 rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 font-semibold text-sm shadow-sm transition-all active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer group",
                                isLoading && "cursor-not-allowed"
                            )}
                        >
                            {isLoading ? (
                                <Loader2 className="size-4 animate-spin" />
                            ) : (
                                <>
                                    <span>Sign In to Console</span>
                                    <ArrowRight className="size-4 group-hover:translate-x-1 transition-transform" />
                                </>
                            )}
                        </button>
                    </form>

                    <div className="pt-4 border-t border-border/60 flex items-center justify-between text-[11px] text-muted-foreground">
                        <span className="flex items-center gap-1.5 font-semibold">
                            <ShieldCheck className="size-3.5 text-emerald-500 shrink-0" />
                            End-to-End Encrypted
                        </span>
                        <span className="font-mono">&copy; 2026 AccuSync ERP</span>
                    </div>
                </div>
            </div>
        </div>
    );
}
