"use client";

import React, { useEffect, useState } from 'react';
import { authenticatedFetch } from '@/lib/api-client';
import { useCompany } from '@/context/CompanyContext';
import SettingsLoading from './SettingsLoading';

interface VoucherSequence {
    type: string;
    prefix: string;
    nextValue: number;
    id?: string;
}

export default function VoucherSettings() {
    const { activeCompany } = useCompany();
    const [sequences, setSequences] = useState<VoucherSequence[]>([]);
    const [loading, setLoading] = useState(true);
    const [editingType, setEditingType] = useState<string | null>(null);
    const [editForm, setEditForm] = useState({ prefix: '', nextValue: 0 });

    const fetchSequences = async () => {
        try {
            setLoading(true);
            const res = await authenticatedFetch('/api/settings/vouchers');
            const data = await res.json();
            if (data.success) {
                setSequences(data.data);
            }
        } catch (error) {
            console.error(error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (activeCompany) {
            fetchSequences();
        }
    }, [activeCompany]);

    const handleEdit = (seq: VoucherSequence) => {
        setEditingType(seq.type);
        setEditForm({ prefix: seq.prefix, nextValue: seq.nextValue });
    };

    const handleSave = async (type: string) => {
        try {
            const res = await authenticatedFetch('/api/settings/vouchers', {
                method: 'POST',
                body: JSON.stringify({
                    type,
                    prefix: editForm.prefix,
                    nextValue: editForm.nextValue
                })
            });
            const data = await res.json();
            if (data.success) {
                setEditingType(null);
                fetchSequences();
            } else {
                alert(data.error);
            }
        } catch (error) {
            console.error(error);
            alert('Failed to save');
        }
    };

    if (loading) {
        return (
            <SettingsLoading 
                title="Loading Voucher Settings..." 
                description="Fetching numbering sequences and voucher prefixes." 
            />
        );
    }

    return (
        <div className="bg-card rounded-2xl border border-border shadow-sm overflow-hidden animate-in fade-in slide-in-from-bottom-4 duration-500">
            <div className="p-8 border-b border-border bg-muted/20">
                <h3 className="text-xl font-black text-foreground tracking-tight">Voucher Numbering</h3>
                <p className="text-sm font-bold text-muted-foreground mt-1">Configure prefixes and sequence numbers for different voucher types.</p>
            </div>

            <div className="overflow-x-auto p-4 md:p-8">
                <table className="w-full text-sm text-left">
                    <thead className="text-muted-foreground uppercase font-black text-[10px] tracking-widest border-b border-border">
                        <tr>
                            <th className="px-6 py-4">Voucher Type</th>
                            <th className="px-6 py-4">Prefix</th>
                            <th className="px-6 py-4">Next Number</th>
                            <th className="px-6 py-4">Preview</th>
                            <th className="px-6 py-4 text-right">Actions</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/50">
                        {sequences.map((seq) => (
                            <tr key={seq.type} className="hover:bg-slate-50 dark:hover:bg-slate-800/20 transition-colors group">
                                <td className="px-6 py-5 font-bold text-foreground">
                                    {seq.type.replace(/_/g, ' ')}
                                </td>
                                <td className="px-6 py-5">
                                    {editingType === seq.type ? (
                                        <input
                                            type="text"
                                            value={editForm.prefix}
                                            onChange={(e) => setEditForm({ ...editForm, prefix: e.target.value })}
                                            className="w-24 px-3 py-2 bg-background border border-border rounded-xl text-sm font-mono font-bold text-foreground outline-none focus:ring-2 focus:ring-primary/30 transition-all"
                                        />
                                    ) : (
                                        <span className="font-mono text-primary font-bold bg-primary/10 border border-primary/25 px-3 py-1.5 rounded-lg">
                                            {seq.prefix || '-'}
                                        </span>
                                    )}
                                </td>
                                <td className="px-6 py-5">
                                    {editingType === seq.type ? (
                                        <input
                                            type="number"
                                            value={editForm.nextValue}
                                            onChange={(e) => setEditForm({ ...editForm, nextValue: Number(e.target.value) })}
                                            className="w-24 px-3 py-2 bg-background border border-border rounded-xl text-sm font-mono font-bold text-foreground outline-none focus:ring-2 focus:ring-primary/30 transition-all"
                                        />
                                    ) : (
                                        <span className="font-mono font-medium text-muted-foreground">{seq.nextValue}</span>
                                    )}
                                </td>
                                <td className="px-6 py-5 text-muted-foreground font-mono text-sm font-medium">
                                    {editingType === seq.type
                                        ? `${editForm.prefix}${editForm.nextValue}`
                                        : (seq.prefix ? `${seq.prefix}${seq.nextValue}` : '-')
                                    }
                                </td>
                                <td className="px-6 py-5 text-right">
                                    {editingType === seq.type ? (
                                        <div className="flex items-center justify-end gap-2">
                                            <button
                                                onClick={() => handleSave(seq.type)}
                                                className="text-white font-bold text-[10px] uppercase tracking-widest bg-emerald-500 hover:bg-emerald-600 px-4 py-2 rounded-lg transition-colors shadow-lg shadow-emerald-500/20"
                                            >
                                                Save
                                            </button>
                                            <button
                                                onClick={() => setEditingType(null)}
                                                className="text-muted-foreground hover:text-slate-700 dark:hover:text-slate-300 font-bold text-[10px] uppercase tracking-widest bg-muted px-4 py-2 rounded-lg transition-colors"
                                            >
                                                Cancel
                                            </button>
                                        </div>
                                    ) : (
                                        <button
                                            onClick={() => handleEdit(seq)}
                                            className="text-primary font-bold text-xs hover:underline uppercase tracking-widest opacity-0 group-hover:opacity-100 transition-opacity"
                                        >
                                            Edit
                                        </button>
                                    )}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
