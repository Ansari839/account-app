"use client";

import React, { useState } from 'react';
import MainLayout from '@/components/MainLayout';
import { authenticatedFetch } from '@/lib/api-client';
import { useRouter } from 'next/navigation';
import { 
    Save, 
    ArrowLeft, 
    Warehouse,
    MapPin,
    Barcode,
    CheckCircle2
} from 'lucide-react';
import { useNotifications } from '@/context/NotificationContext';
import { cn } from '@/lib/utils';

export default function NewWarehousePage() {
    const router = useRouter();
    const { showNotification } = useNotifications();
    const [loading, setLoading] = useState(false);

    const [formData, setFormData] = useState({
        code: '',
        name: '',
        address: '',
        isDefault: false
    });

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        
        if (!formData.code.trim() || !formData.name.trim()) {
            showNotification('error', 'Warehouse Code and Name are required.');
            return;
        }

        setLoading(true);

        try {
            const res = await authenticatedFetch('/api/inventory/warehouses', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(formData)
            });

            const json = await res.json();

            if (res.ok && json.success) {
                showNotification('success', 'Warehouse created successfully!');
                router.push('/inventory/warehouses');
            } else {
                showNotification('error', json.error || "Failed to create warehouse");
            }
        } catch (err) {
            showNotification('error', "An error occurred while creating warehouse");
        } finally {
            setLoading(false);
        }
    };

    return (
        <MainLayout>
            <div className="w-full max-w-[98%] 2xl:max-w-[1700px] mx-auto px-2 sm:px-4 space-y-6 pb-32 animate-in fade-in duration-500">
                {/* Header Action Bar */}
                <div className="flex items-center justify-between">
                    <button 
                        onClick={() => router.back()}
                        className="flex items-center gap-2 text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white transition-colors font-bold text-sm"
                    >
                        <ArrowLeft size={16} /> Back to Warehouses
                    </button>
                    <div className="flex items-center gap-2 text-sm font-bold text-slate-400">
                        <Warehouse size={16} className="text-amber-500" /> New Warehouse
                    </div>
                </div>

                {/* Form Card */}
                <div className="bg-gradient-to-br from-card via-primary/[0.03] to-primary/[0.09] rounded-2xl p-6 sm:p-8 shadow-sm relative border border-primary/20">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8">
                        <div>
                            <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-primary">Storage Location</span>
                            <h1 className="text-2xl sm:text-3xl font-extrabold text-foreground tracking-tight mt-0.5">New Warehouse</h1>
                            <p className="text-xs sm:text-sm text-muted-foreground mt-1">Set up a new storage location for your inventory</p>
                            
                            <div className="mt-6 space-y-5">
                                <div className="space-y-2">
                                    <label className="flex items-center gap-2 text-xs font-semibold text-foreground uppercase tracking-wider">
                                        <Barcode size={14} className="text-primary" /> Warehouse Code <span className="text-destructive">*</span>
                                    </label>
                                    <input
                                        type="text"
                                        required
                                        placeholder="e.g. WH-01"
                                        className="w-full h-10 px-3.5 rounded-xl bg-background border border-border text-foreground placeholder:text-muted-foreground outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary font-mono text-sm"
                                        value={formData.code}
                                        onChange={e => setFormData({ ...formData, code: e.target.value })}
                                    />
                                </div>

                                <div className="space-y-2">
                                    <label className="flex items-center gap-2 text-xs font-semibold text-foreground uppercase tracking-wider">
                                        <Warehouse size={14} className="text-primary" /> Warehouse Name <span className="text-destructive">*</span>
                                    </label>
                                    <input
                                        type="text"
                                        required
                                        placeholder="e.g. Main Distribution Center"
                                        className="w-full h-10 px-3.5 rounded-xl bg-background border border-border text-foreground placeholder:text-muted-foreground outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary text-sm font-medium"
                                        value={formData.name}
                                        onChange={e => setFormData({ ...formData, name: e.target.value })}
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="flex flex-col justify-end space-y-5">
                            <div className="space-y-2">
                                <label className="flex items-center gap-2 text-xs font-semibold text-foreground uppercase tracking-wider">
                                    <MapPin size={14} className="text-primary" /> Location / Address
                                </label>
                                <textarea
                                    rows={3}
                                    placeholder="Enter physical address of the warehouse..."
                                    className="w-full p-3 rounded-xl bg-background border border-border text-foreground placeholder:text-muted-foreground outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary text-sm resize-none"
                                    value={formData.address}
                                    onChange={e => setFormData({ ...formData, address: e.target.value })}
                                />
                            </div>

                            <label className={cn(
                                "flex items-center gap-4 p-4 rounded-xl border cursor-pointer transition-all",
                                formData.isDefault 
                                    ? "bg-primary/10 border-primary/40 text-primary" 
                                    : "bg-card border-border text-muted-foreground hover:border-primary/30"
                            )}>
                                <div className="flex-1">
                                    <p className="font-bold text-foreground">Set as Default Warehouse</p>
                                    <p className="text-xs text-muted-foreground mt-0.5">Automatically select this warehouse for new transactions</p>
                                </div>
                                <div className="relative flex items-center justify-center">
                                    <input
                                        type="checkbox"
                                        className="sr-only"
                                        checked={formData.isDefault}
                                        onChange={e => setFormData({ ...formData, isDefault: e.target.checked })}
                                    />
                                    <div className={cn(
                                        "w-6 h-6 rounded-full flex items-center justify-center transition-all",
                                        formData.isDefault ? "bg-primary text-primary-foreground" : "bg-muted text-transparent"
                                    )}>
                                        <CheckCircle2 size={16} />
                                    </div>
                                </div>
                            </label>
                        </div>
                    </div>
                </div>
            </div>

            {/* Sticky Footer */}
            <div className="fixed bottom-0 left-0 lg:left-64 right-0 p-4 z-40 bg-card/95 backdrop-blur-xl border-t border-border shadow-lg">
                <div className="w-full max-w-[1600px] mx-auto px-2 sm:px-4 flex flex-col md:flex-row items-center justify-end gap-4">
                    <div className="flex gap-3 w-full md:w-auto">
                        <button 
                            onClick={() => router.back()}
                            className="flex-1 md:flex-none px-6 py-3 rounded-xl font-semibold text-muted-foreground hover:text-foreground hover:bg-muted transition-colors text-sm cursor-pointer"
                        >
                            Cancel
                        </button>
                        <button 
                            onClick={handleSubmit}
                            disabled={loading || !formData.code.trim() || !formData.name.trim()}
                            className={cn(
                                "flex-1 md:flex-none px-7 py-3 rounded-xl font-semibold text-primary-foreground bg-primary hover:bg-primary/90 shadow-sm transition-all text-sm flex items-center justify-center gap-2 cursor-pointer",
                                (loading || !formData.code.trim() || !formData.name.trim()) && "opacity-70 cursor-not-allowed"
                            )}
                        >
                            <Save size={18} />
                            {loading ? 'Saving...' : 'Save Warehouse'}
                        </button>
                    </div>
                </div>
            </div>
        </MainLayout>
    );
}
