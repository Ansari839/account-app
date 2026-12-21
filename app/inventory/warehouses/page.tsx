"use client";

import React, { useState, useEffect } from 'react';
import MainLayout from '@/components/MainLayout';
import { authenticatedFetch } from '@/lib/api-client';
import DataTable, { Column } from '@/components/DataTable';
import { useRouter } from 'next/navigation';
import { Pencil, Trash2, Plus } from 'lucide-react';

export default function WarehousesPage() {
    const router = useRouter();
    const [warehouses, setWarehouses] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetchWarehouses();
    }, []);

    const fetchWarehouses = async () => {
        setLoading(true);
        try {
            const res = await authenticatedFetch('/api/inventory/warehouses');
            const json = await res.json();
            if (json.success) setWarehouses(json.data);
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    const handleDelete = async (id: string) => {
        if (!confirm("Are you sure?")) return;
        const res = await authenticatedFetch(`/api/inventory/warehouses/${id}`, { method: 'DELETE' });
        if (res.ok) fetchWarehouses();
        else alert("Failed to delete. Ensure no stock transactions exist.");
    };

    const columns: Column<any>[] = [
        { header: 'Code', accessor: (row) => <span className="font-mono font-bold text-primary">{row.code}</span> },
        { header: 'Name', accessor: (row) => <span className="font-semibold text-foreground">{row.name}</span> },
        { header: 'Address', accessor: (row) => <span className="text-muted-foreground">{row.address || '-'}</span> },
        { 
            header: 'Default', 
            accessor: (row) => row.isDefault ? (
                <span className="px-2.5 py-0.5 bg-amber-500/10 text-amber-500 border border-amber-500/25 text-[10px] font-bold rounded-full uppercase">Default</span>
            ) : <span className="text-muted-foreground">-</span> 
        },
        {
            header: 'Actions',
            accessor: (row) => (
                <div className="flex gap-1.5 items-center">
                    <button 
                        onClick={() => router.push(`/inventory/warehouses/${row.id}/edit`)} 
                        className="p-1.5 text-muted-foreground hover:text-amber-500 hover:bg-amber-500/10 rounded-lg transition-colors cursor-pointer"
                        title="Edit Warehouse"
                    >
                        <Pencil size={16} />
                    </button>
                    <button 
                        onClick={() => handleDelete(row.id)} 
                        className="p-1.5 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-lg transition-colors cursor-pointer"
                        title="Delete Warehouse"
                    >
                        <Trash2 size={16} />
                    </button>
                </div>
            )
        }
    ];

    return (
        <MainLayout>
            <div className="w-full max-w-[1600px] mx-auto space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                    <div>
                        <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-primary">Storage Locations</span>
                        <h1 className="text-2xl sm:text-3xl font-extrabold text-foreground tracking-tight">Warehouses</h1>
                        <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">Set up and manage storage locations.</p>
                    </div>

                    <button
                        onClick={() => router.push('/inventory/warehouses/new')}
                        className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-primary text-primary-foreground px-5 py-2.5 rounded-xl font-semibold text-sm shadow-sm hover:bg-primary/90 transition-colors cursor-pointer"
                    >
                        <Plus size={16} /> New Warehouse
                    </button>
                </div>

                <DataTable
                    data={warehouses}
                    columns={columns}
                    isLoading={loading}
                    renderMobileCard={(row) => (
                        <div className="p-4 rounded-xl border border-border bg-card space-y-2">
                            <div className="flex items-center justify-between gap-2">
                                <span className="font-mono font-bold text-primary text-xs">{row.code}</span>
                                {row.isDefault && (
                                    <span className="px-2 py-0.5 bg-amber-500/10 text-amber-500 border border-amber-500/25 text-[10px] font-bold rounded-full uppercase">Default</span>
                                )}
                            </div>
                            <p className="font-semibold text-foreground text-sm">{row.name}</p>
                            <p className="text-xs text-muted-foreground">{row.address || '-'}</p>
                            <div className="flex justify-end gap-2 pt-1 border-t border-border/60">
                                <button onClick={() => router.push(`/inventory/warehouses/${row.id}/edit`)} className="p-1.5 text-muted-foreground hover:text-amber-500 rounded-lg"><Pencil size={15} /></button>
                                <button onClick={() => handleDelete(row.id)} className="p-1.5 text-muted-foreground hover:text-destructive rounded-lg"><Trash2 size={15} /></button>
                            </div>
                        </div>
                    )}
                />
            </div>
        </MainLayout>
    );
}
