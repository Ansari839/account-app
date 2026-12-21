"use client";

import React, { useState, useEffect } from 'react';
import MainLayout from '@/components/MainLayout';
import { authenticatedFetch } from '@/lib/api-client';
import DataTable, { Column } from '@/components/DataTable';
import { useRouter } from 'next/navigation';
import { Pencil, Trash2, Plus } from 'lucide-react';

export default function CategoriesPage() {
    const router = useRouter();
    const [categories, setCategories] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);

    const fetchCategories = async () => {
        setLoading(true);
        try {
            const res = await authenticatedFetch('/api/inventory/categories');
            const json = await res.json();
            if (json.success) setCategories(json.data);
        } catch (e) {
            console.error(e);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchCategories();
    }, []);

    const handleDelete = async (id: string) => {
        if (!confirm("Are you sure?")) return;
        const res = await authenticatedFetch(`/api/inventory/categories/${id}`, { method: 'DELETE' });
        if (res.ok) fetchCategories();
        else alert("Failed to delete. Ensure no products exist in this category.");
    };

    const columns: Column<any>[] = [
        { header: 'Name', accessor: (row: any) => <span className="font-semibold text-foreground">{row.name}</span> },
        { header: 'Parent Category', accessor: (row: any) => <span className="text-muted-foreground">{row.parent?.name || '-'}</span> },
        { 
            header: 'Type', 
            accessor: (row: any) => row.isService 
                ? <span className="px-2.5 py-0.5 text-[11px] font-semibold bg-status-posted/10 text-status-posted border border-status-posted/25 rounded-full">Service</span> 
                : <span className="px-2.5 py-0.5 text-[11px] font-semibold bg-muted text-muted-foreground border border-border rounded-full">Physical</span> 
        },
        { header: 'Products', accessor: (row: any) => <span className="font-mono tabular-nums font-bold text-foreground">{row._count?.products || 0}</span> },
        {
            header: 'Actions',
            accessor: (row: any) => (
                <div className="flex gap-1.5 items-center">
                    <button 
                        onClick={() => router.push(`/inventory/categories/${row.id}/edit`)} 
                        className="p-1.5 text-muted-foreground hover:text-amber-500 hover:bg-amber-500/10 rounded-lg transition-colors cursor-pointer"
                        title="Edit Category"
                    >
                        <Pencil size={16} />
                    </button>
                    <button 
                        onClick={() => handleDelete(row.id)} 
                        className="p-1.5 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-lg transition-colors cursor-pointer"
                        title="Delete Category"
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
                        <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-primary">Catalog Taxonomy</span>
                        <h1 className="text-2xl sm:text-3xl font-extrabold text-foreground tracking-tight">Categories</h1>
                        <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">Organize your products effectively.</p>
                    </div>

                    <button
                        onClick={() => router.push('/inventory/categories/new')}
                        className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-primary text-primary-foreground px-5 py-2.5 rounded-xl font-semibold text-sm shadow-sm hover:bg-primary/90 transition-colors cursor-pointer"
                    >
                        <Plus size={16} /> New Category
                    </button>
                </div>

                <DataTable
                    data={categories}
                    columns={columns}
                    isLoading={loading}
                    renderMobileCard={(row: any) => (
                        <div className="p-4 rounded-xl border border-border bg-card space-y-2">
                            <div className="flex items-center justify-between gap-2">
                                <span className="font-semibold text-foreground text-sm">{row.name}</span>
                                <span className="px-2 py-0.5 text-[10px] font-semibold rounded-full bg-muted text-muted-foreground border border-border">
                                    {row.isService ? 'Service' : 'Physical'}
                                </span>
                            </div>
                            <div className="flex items-center justify-between text-xs text-muted-foreground">
                                <span>Parent: {row.parent?.name || '-'}</span>
                                <span className="font-mono font-bold">{row._count?.products || 0} products</span>
                            </div>
                            <div className="flex justify-end gap-2 pt-1 border-t border-border/60">
                                <button onClick={() => router.push(`/inventory/categories/${row.id}/edit`)} className="p-1.5 text-muted-foreground hover:text-amber-500 rounded-lg"><Pencil size={15} /></button>
                                <button onClick={() => handleDelete(row.id)} className="p-1.5 text-muted-foreground hover:text-destructive rounded-lg"><Trash2 size={15} /></button>
                            </div>
                        </div>
                    )}
                />
            </div>
        </MainLayout>
    );
}
