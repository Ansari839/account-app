"use client";

import React, { useState, useEffect } from "react";
import { authenticatedFetch } from "@/lib/api-client";
import { PackageOpen, Truck, Loader2 } from "lucide-react";
import SettingsLoading from "./SettingsLoading";

export default function InventorySettings() {
    const [settings, setSettings] = useState({
        INVENTORY_GRN_MANDATORY: false,
        INVENTORY_DO_MANDATORY: false,
        ENABLE_PRODUCTION_MODULE: false
    });
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        fetchSettings();
    }, []);

    const fetchSettings = async () => {
        try {
            const res = await authenticatedFetch("/api/settings/inventory");
            const json = await res.json();
            if (json.success) {
                setSettings({
                    INVENTORY_GRN_MANDATORY: json.data.INVENTORY_GRN_MANDATORY === 'true',
                    INVENTORY_DO_MANDATORY: json.data.INVENTORY_DO_MANDATORY === 'true',
                    ENABLE_PRODUCTION_MODULE: json.data.ENABLE_PRODUCTION_MODULE === 'true'
                });
            }
        } catch (error) {
            console.error(error);
        } finally {
            setLoading(false);
        }
    };

    const handleToggle = async (key: string, value: boolean) => {
        const newSettings = { ...settings, [key]: value };
        setSettings(newSettings);
        setSaving(true);

        try {
            await authenticatedFetch("/api/settings/inventory", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    INVENTORY_GRN_MANDATORY: newSettings.INVENTORY_GRN_MANDATORY,
                    INVENTORY_DO_MANDATORY: newSettings.INVENTORY_DO_MANDATORY,
                    ENABLE_PRODUCTION_MODULE: newSettings.ENABLE_PRODUCTION_MODULE
                })
            });
        } catch (error) {
            console.error("Failed to save setting:", error);
        } finally {
            setSaving(false);
        }
    };

    if (loading) {
        return (
            <SettingsLoading 
                title="Loading Inventory Settings..." 
                description="Fetching stock rules, mandatory GRN / DO workflows, and modules." 
            />
        );
    }

    return (
        <div className="bg-card rounded-2xl border border-border p-8 shadow-sm animate-in fade-in slide-in-from-bottom-4 duration-500">
            <div className="mb-8 border-b border-border pb-6">
                <h3 className="text-xl font-black text-foreground tracking-tight">Purchase & Sales Workflows</h3>
                <p className="text-sm font-bold text-muted-foreground mt-1">Configure mandatory document requirements for inventory transactions</p>
            </div>

            <div className="space-y-6">
                {/* GRN Toggle */}
                <div className="flex items-start justify-between p-6 rounded-2xl border border-border bg-muted/25 hover:border-primary/40 hover:shadow-md transition-all group">
                    <div className="flex-1">
                        <div className="flex items-center gap-4 mb-3">
                            <div className="w-12 h-12 rounded-xl bg-card shadow-sm border border-border flex items-center justify-center group-hover:scale-110 group-hover:border-primary/40 transition-all">
                                <PackageOpen className="w-6 h-6 text-primary" />
                            </div>
                            <p className="font-black text-lg text-foreground">Mandatory GRN (Goods Received Note)</p>
                        </div>
                        <p className="text-sm font-medium text-muted-foreground ml-13 pl-13">
                            When enabled, Purchase Invoices can only be created from a GRN.
                            <br />
                            When disabled, you can create Purchase Invoices directly from Purchase Orders.
                        </p>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer ml-4">
                        <input
                            type="checkbox"
                            className="sr-only peer"
                            checked={settings.INVENTORY_GRN_MANDATORY}
                            onChange={(e) => handleToggle('INVENTORY_GRN_MANDATORY', e.target.checked)}
                            disabled={saving}
                        />
                        <div className="w-12 h-7 bg-slate-200 peer-focus:outline-none rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-6 after:w-6 after:transition-all dark:border-slate-600 peer-checked:bg-primary"></div>
                    </label>
                </div>

                {/* DO Toggle */}
                <div className="flex items-start justify-between p-6 rounded-2xl border border-border bg-muted/25 hover:border-primary/40 hover:shadow-md transition-all group">
                    <div className="flex-1">
                        <div className="flex items-center gap-4 mb-3">
                            <div className="w-12 h-12 rounded-xl bg-card shadow-sm border border-border flex items-center justify-center group-hover:scale-110 group-hover:border-primary/40 transition-all">
                                <Truck className="w-6 h-6 text-primary" />
                            </div>
                            <p className="font-black text-lg text-foreground">Mandatory DO (Delivery Order)</p>
                        </div>
                        <p className="text-sm font-medium text-muted-foreground ml-13 pl-13">
                            When enabled, Sales Invoices can only be created from a Delivery Order.
                            <br />
                            When disabled, you can create Sales Invoices directly from Sales Orders.
                        </p>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer ml-4">
                        <input
                            type="checkbox"
                            className="sr-only peer"
                            checked={settings.INVENTORY_DO_MANDATORY}
                            onChange={(e) => handleToggle('INVENTORY_DO_MANDATORY', e.target.checked)}
                            disabled={saving}
                        />
                        <div className="w-12 h-7 bg-slate-200 peer-focus:outline-none rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-6 after:w-6 after:transition-all dark:border-slate-600 peer-checked:bg-primary"></div>
                    </label>
                </div>

                {/* Production Module Toggle */}
                <div className="flex items-start justify-between p-6 rounded-2xl border border-border bg-muted/25 hover:border-primary/40 hover:shadow-md transition-all group">
                    <div className="flex-1">
                        <div className="flex items-center gap-4 mb-3">
                            <div className="w-12 h-12 rounded-xl bg-card shadow-sm border border-border flex items-center justify-center group-hover:scale-110 group-hover:border-primary/40 transition-all">
                                <Loader2 className="w-6 h-6 text-primary" />
                            </div>
                            <p className="font-black text-lg text-foreground">Enable Production & Consumption</p>
                        </div>
                        <p className="text-sm font-medium text-muted-foreground ml-13 pl-13">
                            When enabled, you can manage Bill of Materials (BOM) and track production overheads / WIP inventory.
                        </p>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer ml-4">
                        <input
                            type="checkbox"
                            className="sr-only peer"
                            checked={settings.ENABLE_PRODUCTION_MODULE}
                            onChange={(e) => handleToggle('ENABLE_PRODUCTION_MODULE', e.target.checked)}
                            disabled={saving}
                        />
                        <div className="w-12 h-7 bg-slate-200 peer-focus:outline-none rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-6 after:w-6 after:transition-all dark:border-slate-600 peer-checked:bg-primary"></div>
                    </label>
                </div>
            </div>

            {saving && (
                <div className="mt-6 flex items-center justify-center gap-3 p-4 bg-primary/10 rounded-xl text-primary border border-primary/25">
                    <Loader2 className="w-5 h-5 animate-spin" />
                    <span className="font-black text-sm uppercase tracking-widest">Saving Preferences...</span>
                </div>
            )}
        </div>
    );
}
