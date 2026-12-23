"use client";

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
    LayoutDashboard, Folders, FileText, ShoppingCart, TrendingUp, Package,
    ScrollText, Settings, ChevronDown, Menu, X, LogOut, Building2, Users,
    Lock, Database, Link2
} from 'lucide-react';
import CompanySwitcher from './CompanySwitcher';
import { useCompany } from '@/context/CompanyContext';
import { SIDEBAR_PERMISSION_MAP } from '@/lib/permissions';
import { cn } from '@/lib/utils';

// ─────────────────────────────────────────────────────────────
// Menu items — each has an optional `permissionKey` (module ID
// stored in UserPermission.module).  Items WITHOUT a permissionKey
// are always shown to any authenticated user.
// ─────────────────────────────────────────────────────────────
type SubMenuItem = string | { name: string; path: string; permissionKey?: string };

interface MenuItem {
    name: string;
    icon: any;
    path: string;
    permissionKey?: string;
    adminOnly?: boolean;
    sub?: SubMenuItem[];
}

const menuItems: MenuItem[] = [
    { name: 'Dashboard',        icon: LayoutDashboard, path: '/finance/dashboard'  },          // always visible
    { name: 'Chart of Accounts', icon: Folders,        path: '/finance/coa',        permissionKey: 'chart-of-accounts' },
    { name: 'Vouchers',         icon: FileText,        path: '/finance/vouchers',   permissionKey: 'vouchers',
      sub: ['Journal', 'Payment', 'Receipt', 'Contra'] },
    { name: 'Purchase',         icon: ShoppingCart,    path: '/finance/purchase',   permissionKey: 'purchase',
      sub: ['orders', 'grn', 'invoices', 'invoices/import', 'returns'] },
    { name: 'Sales',            icon: TrendingUp,      path: '/finance/sales',      permissionKey: 'sales',
      sub: ['orders', 'delivery-notes', 'invoices', 'invoices/export', 'returns'] },
    { name: 'Inventory',        icon: Package,         path: '/inventory',          permissionKey: 'inventory',
      sub: [
          { name: 'Overview', path: '/inventory' },
          'Products',
          'Categories',
          'Warehouses',
          { name: 'Opening Stock', path: '/inventory/opening' }
      ] },
    { name: 'Reports',          icon: ScrollText,      path: '/finance/reports',    permissionKey: 'reports',
      sub: [
          { name: 'All Reports', path: '/finance/reports' },
          'trial-balance',
          'profit-loss',
          'balance-sheet',
          'ledger',
          { name: 'Inventory Stock', path: '/finance/reports/stock-summary' },
          { name: 'Sales (AR Aging)', path: '/finance/reports/aging?type=AR' },
          { name: 'Purchase (AP Aging)', path: '/finance/reports/aging?type=AP' }
      ] },
    { name: 'Production',       icon: Package,         path: '/finance/production', permissionKey: 'production',
      sub: [
          { name: 'Dashboard', path: '/finance/production' },
          'BOM',
          'Execution',
          { name: 'EFS Consumption Cards', path: '/finance/production/efs-cards' },
          { name: 'Reverse Consumption Planner', path: '/consumption-planner' }
      ] },
    // Settings: visible to CompanyAdmin/SuperAdmin only (handled separately)
    { name: 'Settings',         icon: Settings,        path: '/admin/settings',     adminOnly: true,
      sub: [
          { name: 'System Settings', path: '/admin/settings' },
          { name: 'Account Mapping', path: '/admin/settings/account-mapping' }
      ] },
];

const adminItems = [
    { name: 'Companies', icon: Building2, path: '/admin/companies' },
    { name: 'Users', icon: Users, path: '/admin/users' },
    { name: 'Access Control', icon: Lock, path: '/admin/rbac' },
    { name: 'Backup & Restore', icon: Database, path: '/admin/backup' },
];

export default function Sidebar({ mobileOpen = false, onCloseMobile }: { mobileOpen?: boolean; onCloseMobile?: () => void } = {}) {
    const pathname = usePathname();
    const [isCollapsed, setIsCollapsed] = useState(false);
    const [openDropdown, setOpenDropdown] = useState<string | null>(null);
    const [user, setUser] = useState<{ fullName: string; email: string; isSuperAdmin?: boolean } | null>(null);
    const { canAccess, permissionsRefreshing, activeCompany, permissionsLoaded, clearCompany, isManufacturing } = useCompany();

    useEffect(() => {
        if (onCloseMobile) onCloseMobile();
    }, [pathname]);

    useEffect(() => {
        const userStr = localStorage.getItem('user');
        if (userStr) {
            try { setUser(JSON.parse(userStr)); }
            catch (e) { console.error('Failed to parse user', e); }
        }
    }, []);

    const logout = async () => {
        try {
            const token = localStorage.getItem('token');
            // Clear API session cookie
            await fetch('/api/auth/clear-session', { method: 'POST', headers: { 'Authorization': `Bearer ${token}` } });
            await fetch('/api/auth/logout', { method: 'POST', headers: { 'Authorization': `Bearer ${token}` } });
        } catch (e) {
            console.error('Logout error', e);
        }
        
        clearCompany(); // Reset CompanyContext state
        
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        localStorage.removeItem('isLoggedIn');
        window.location.href = '/auth/login';
    };

    const isSuperAdmin   = !!user?.isSuperAdmin;
    const isCompanyAdmin = activeCompany?.role === 'ADMIN' || activeCompany?.role === 'OWNER';
    const hasFullAccess  = isSuperAdmin || isCompanyAdmin;

    // canSeeModule delegates to context's canAccess (which implements all RBAC rules)
    const canSeeModule = (moduleKey: string) => canAccess(moduleKey, 'VIEW');

    const visibleMenuItems = menuItems.filter((item: any) => {
        if (item.permissionKey === 'production' && !isManufacturing) return false;
        if (item.adminOnly)      return hasFullAccess;   // Settings — admin only
        if (!item.permissionKey) return true;            // Dashboard — always visible
        return canSeeModule(item.permissionKey);
    });

    // Auto-open the dropdown for the currently active route
    useEffect(() => {
        if (!pathname) return;
        const activeItem = visibleMenuItems.find(item => item.sub && pathname.startsWith(item.path));
        if (activeItem) {
            setOpenDropdown(activeItem.name);
        }
    }, [pathname]);

    const handleToggleDropdown = (itemName: string) => {
        if (isCollapsed) {
            setIsCollapsed(false);
            setOpenDropdown(itemName);
        } else {
            setOpenDropdown(prev => (prev === itemName ? null : itemName));
        }
    };

    const getSubDetails = (parentItem: MenuItem, sub: SubMenuItem) => {
        if (typeof sub === 'object') {
            const isSubActive = pathname === sub.path || (sub.path !== parentItem.path && pathname.startsWith(`${sub.path}/`));
            return {
                label: sub.name,
                subPath: sub.path,
                hasAccess: isSuperAdmin || !sub.permissionKey || canSeeModule(sub.permissionKey),
                isSubActive
            };
        }

        const parentModule = SIDEBAR_PERMISSION_MAP[parentItem.name];
        const subModuleKey = parentModule ? `${parentModule}.${sub.toLowerCase()}` : '';
        const hasAccess = isSuperAdmin || !subModuleKey || canSeeModule(subModuleKey);
        const subPath = sub.includes('/') ? `${parentItem.path}/${sub}` : `${parentItem.path}/${sub.toLowerCase()}`;
        
        let label = sub;
        if (sub === 'invoices/import') label = 'Import Bills';
        else if (sub === 'invoices/export') label = 'Export Invoices';
        else label = sub.split('-').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');

        const isSubActive = pathname === subPath || pathname.startsWith(`${subPath}/`);

        return { label, subPath, hasAccess, isSubActive };
    };

    return (
        <>
        {mobileOpen && (
            <div
                onClick={onCloseMobile}
                className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm lg:hidden"
                aria-hidden="true"
            />
        )}
        <aside
            className={cn(
                "h-screen bg-sidebar text-sidebar-foreground transition-all duration-300 ease-in-out border-r border-sidebar-border flex flex-col z-50",
                "fixed inset-y-0 left-0 lg:sticky lg:top-0",
                mobileOpen ? "translate-x-0 w-[280px] max-w-[85vw] shadow-2xl" : "-translate-x-full lg:translate-x-0",
                isCollapsed ? "lg:w-20" : "lg:w-64"
            )}
        >
            {/* Logo Section */}
            <div className="h-[74px] px-4 flex items-center justify-between border-b border-sidebar-border">
                {(!isCollapsed || mobileOpen) && (
                    <div className="flex items-center gap-3 min-w-0">
                        <div className="size-10 rounded-xl bg-primary text-primary-foreground flex items-center justify-center font-extrabold shadow-sm shrink-0">
                            A
                        </div>
                        <div className="min-w-0">
                            <span className="font-extrabold text-lg tracking-tight text-sidebar-foreground block truncate">
                                AccuSync
                            </span>
                            <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-sidebar-foreground/55 block">
                                Finance ERP
                            </span>
                        </div>
                    </div>
                )}
                {isCollapsed && !mobileOpen && (
                    <div className="mx-auto size-10 rounded-xl bg-primary text-primary-foreground flex items-center justify-center font-extrabold shadow-sm">
                        A
                    </div>
                )}
                <button
                    onClick={() => mobileOpen && onCloseMobile ? onCloseMobile() : setIsCollapsed(!isCollapsed)}
                    className="p-2 rounded-xl hover:bg-sidebar-accent text-sidebar-foreground/60 hover:text-sidebar-foreground transition-colors cursor-pointer shrink-0"
                    aria-label={mobileOpen ? "Close sidebar" : (isCollapsed ? "Expand sidebar" : "Collapse sidebar")}
                >
                    {mobileOpen ? <X size={18} /> : (isCollapsed ? <Menu size={18} /> : <X size={18} />)}
                </button>
            </div>

            {/* Company Switcher */}
            <div className="px-3 mt-4">
                <CompanySwitcher isCollapsed={isCollapsed && !mobileOpen} />
            </div>

            {/* Navigation */}
            <nav className="flex-1 px-3 py-4 space-y-1.5 overflow-y-auto">
                {/* Loading skeleton while permissions first load */}
                {!permissionsLoaded && (
                    <div className="space-y-1.5 animate-pulse">
                        {[...Array(5)].map((_, i) => (
                            <div key={i} className="h-10 rounded-xl bg-muted/60" style={{ opacity: 1 - i * 0.15 }} />
                        ))}
                    </div>
                )}
                {permissionsLoaded && visibleMenuItems.map((item) => {
                    const isSectionActive = pathname.startsWith(item.path);
                    const Icon = item.icon;
                    const hasSub = !!(item.sub && item.sub.length > 0);
                    const isOpen = openDropdown === item.name;
                    const showLabels = !isCollapsed || mobileOpen;

                    if (hasSub) {
                        return (
                            <div key={item.name} className="space-y-1">
                                <button
                                    type="button"
                                    onClick={() => handleToggleDropdown(item.name)}
                                    className={cn(
                                        "w-full h-11 flex items-center gap-3 px-3 rounded-xl transition-all duration-200 group relative text-left text-sm font-medium cursor-pointer",
                                        isSectionActive
                                            ? "bg-primary/15 text-primary font-semibold shadow-[inset_2px_0_0_var(--color-primary)]"
                                            : "text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-foreground"
                                    )}
                                    aria-expanded={isOpen}
                                >
                                    <Icon size={19} className={cn(
                                        "transition-colors shrink-0",
                                        isSectionActive ? "text-primary" : "text-sidebar-foreground/60 group-hover:text-primary"
                                    )} />

                                    {showLabels && (
                                        <span className="flex-1 truncate">{item.name}</span>
                                    )}

                                    {showLabels && (
                                        <ChevronDown size={14} className={cn(
                                            "transition-transform duration-200 opacity-60 group-hover:opacity-100 shrink-0",
                                            isOpen && "rotate-180 opacity-100 text-primary"
                                        )} />
                                    )}
                                </button>

                                {/* Sub-menu rendering */}
                                {showLabels && isOpen && (
                                    <div className="ml-7 border-l border-sidebar-border pl-2 space-y-1 py-1 animate-in slide-in-from-top-1 duration-200">
                                        {item.sub!.map((sub, idx) => {
                                            const { label, subPath, hasAccess, isSubActive } = getSubDetails(item, sub);
                                            if (!hasAccess) return null;

                                            const key = typeof sub === 'string' ? sub : sub.path;
                                            return (
                                                <Link
                                                    key={`${key}-${idx}`}
                                                    href={subPath}
                                                    className={cn(
                                                        "block px-3 py-2 text-xs sm:text-sm rounded-lg transition-colors",
                                                        isSubActive
                                                            ? "text-primary font-semibold bg-primary/10"
                                                            : "text-sidebar-foreground/65 hover:text-sidebar-foreground hover:bg-sidebar-accent"
                                                    )}
                                                >
                                                    {label}
                                                </Link>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>
                        );
                    }

                    return (
                        <div key={item.name} className="space-y-1">
                            <Link
                                href={item.path}
                                className={cn(
                                    "h-11 flex items-center gap-3 px-3 rounded-xl transition-all duration-200 group relative text-sm font-medium",
                                    isSectionActive
                                        ? "bg-primary/15 text-primary font-semibold shadow-[inset_2px_0_0_var(--color-primary)]"
                                        : "text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-foreground"
                                )}
                            >
                                <Icon size={19} className={cn(
                                    "transition-colors shrink-0",
                                    isSectionActive ? "text-primary" : "text-sidebar-foreground/60 group-hover:text-primary"
                                )} />

                                {showLabels && (
                                    <span className="flex-1 truncate">{item.name}</span>
                                )}
                            </Link>
                        </div>
                    );
                })}

                {/* Admin Section */}
                {isSuperAdmin && (
                    <div className="pt-4 mt-4 border-t border-sidebar-border">
                        {(!isCollapsed || mobileOpen) && (
                            <h3 className="px-3 text-[10px] font-bold text-sidebar-foreground/50 uppercase tracking-[0.12em] mb-2">
                                Administrator
                            </h3>
                        )}
                        {adminItems.map((item) => {
                            const isActive = pathname.startsWith(item.path);
                            const Icon = item.icon;

                            return (
                                <Link
                                    key={item.name}
                                    href={item.path}
                                    className={cn(
                                        "h-11 flex items-center gap-3 px-3 rounded-xl transition-all duration-200 group text-sm font-medium",
                                        isActive
                                            ? "bg-destructive/10 text-destructive font-semibold"
                                            : "text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-foreground"
                                    )}
                                >
                                    <Icon size={22} className={cn(
                                        "transition-colors",
                                        isActive ? "text-rose-500" : "text-slate-400 group-hover:text-white"
                                    )} />
                                    {!isCollapsed && (
                                        <span className="flex-1 truncate">{item.name}</span>
                                    )}
                                </Link>
                            );
                        })}
                    </div>
                )}
            </nav>

            {/* User Block */}
            <div className="p-3 border-t border-sidebar-border bg-sidebar">
                <div
                    onClick={logout}
                    className={cn(
                        "flex items-center gap-3 p-2.5 rounded-xl hover:bg-sidebar-accent group cursor-pointer transition-all duration-200",
                        isCollapsed && !mobileOpen && "justify-center"
                    )}
                >
                    <div className="size-9 rounded-lg bg-primary/15 text-primary border border-primary/25 flex items-center justify-center text-sm font-bold shrink-0">
                        {user?.fullName?.charAt(0) || 'U'}
                    </div>

                    {(!isCollapsed || mobileOpen) && (
                        <div className="flex-1 min-w-0">
                            <p className="text-sm font-semibold truncate text-sidebar-foreground">
                                {user?.fullName || 'User'}
                            </p>
                            <p className="text-[10px] uppercase tracking-wider text-sidebar-foreground/60 font-bold flex items-center gap-1 group-hover:text-destructive transition-colors">
                                <LogOut size={10} /> Logout
                            </p>
                        </div>
                    )}
                </div>
            </div>
        </aside>
        </>
    );
}
