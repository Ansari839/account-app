"use client";

import React, { useState } from 'react';
import MainLayout from '@/components/MainLayout';
import CompanySettings from '@/components/settings/CompanySettings';
import UnitSettings from '@/components/settings/UnitSettings';
import CurrencySettings from '@/components/settings/CurrencySettings';
import TaxSettings from '@/components/settings/TaxSettings';
import FiscalYearSettings from '@/components/settings/FiscalYearSettings';
import InventorySettings from '@/components/settings/InventorySettings';
import VoucherSettings from '@/components/settings/VoucherSettings';
import RoleSettings from '@/components/settings/RoleSettings';
import BackupSettings from '@/components/settings/BackupSettings';
import { 
    Building2, 
    Calendar, 
    Scale, 
    Coins, 
    Receipt, 
    Files, 
    Boxes, 
    ShieldCheck, 
    Settings,
    DatabaseBackup
} from 'lucide-react';
import { cn } from '@/lib/utils';

const TABS = [
    { id: 'company', label: 'Company Info', icon: <Building2 size={18} /> },
    { id: 'fiscal', label: 'Fiscal Years', icon: <Calendar size={18} /> },
    { id: 'units', label: 'Units', icon: <Scale size={18} /> },
    { id: 'currency', label: 'Currency', icon: <Coins size={18} /> },
    { id: 'tax', label: 'Tax Codes', icon: <Receipt size={18} /> },
    { id: 'vouchers', label: 'Vouchers', icon: <Files size={18} /> },
    { id: 'inventory', label: 'Inventory', icon: <Boxes size={18} /> },
    { id: 'roles', label: 'Roles & Access', icon: <ShieldCheck size={18} /> },
    { id: 'backup', label: 'Backup', icon: <DatabaseBackup size={18} /> },
];

export default function SettingsPage() {
    const [activeTab, setActiveTab] = useState('company');

    return (
        <MainLayout>
            <div className="w-full max-w-[1600px] mx-auto space-y-6 animate-in fade-in duration-700 pb-24">
                
                {/* Header */}
                <div className="bg-gradient-to-br from-card via-card to-primary/[0.08] rounded-2xl p-6 sm:p-8 shadow-sm relative overflow-hidden border border-primary/20 flex flex-col md:flex-row justify-between md:items-center gap-6">
                    <div className="relative z-10">
                        <div className="flex items-center gap-2 text-xs font-bold text-primary uppercase tracking-widest mb-2">
                            <Settings size={14} />
                            <span>Administration</span>
                        </div>
                        <h1 className="text-3xl sm:text-4xl font-black text-foreground tracking-tight">System Settings</h1>
                        <p className="text-muted-foreground font-medium mt-1 text-sm">Configure global rules, master data, and company profile.</p>
                    </div>
                </div>

                {/* Tab Navigation */}
                <div className="bg-card rounded-2xl border border-primary/20 p-2 shadow-sm overflow-x-auto scrollbar-hide">
                    <div className="flex gap-1.5 min-w-max">
                        {TABS.map(tab => (
                            <button
                                key={tab.id}
                                onClick={() => setActiveTab(tab.id)}
                                className={cn(
                                    "flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-sm transition-all duration-200 cursor-pointer",
                                    activeTab === tab.id
                                        ? "bg-primary text-primary-foreground shadow-sm"
                                        : "text-muted-foreground hover:text-foreground hover:bg-muted/60"
                                )}
                            >
                                {tab.icon}
                                {tab.label}
                            </button>
                        ))}
                    </div>
                </div>

                {/* Tab Content Container */}
                <div className="min-h-[500px]">
                    {activeTab === 'company' && <CompanySettings />}
                    {activeTab === 'fiscal' && <FiscalYearSettings />}
                    {activeTab === 'units' && <UnitSettings />}
                    {activeTab === 'currency' && <CurrencySettings />}
                    {activeTab === 'tax' && <TaxSettings />}
                    {activeTab === 'vouchers' && <VoucherSettings />}
                    {activeTab === 'inventory' && <InventorySettings />}
                    {activeTab === 'roles' && <RoleSettings />}
                    {activeTab === 'backup' && <BackupSettings />}
                </div>
            </div>
        </MainLayout>
    );
}
