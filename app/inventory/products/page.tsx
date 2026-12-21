"use client";

import React, { useState, useEffect } from 'react';
import MainLayout from '@/components/MainLayout';
import { authenticatedFetch } from '@/lib/api-client';
import DataTable, { Column } from '@/components/DataTable';
import { useRouter } from 'next/navigation';
import OpeningStockModal, { OpeningStockProduct } from '@/components/inventory/OpeningStockModal';
import { Layers, PackagePlus, Eye, Pencil, Trash2, Search, X, RotateCcw, Filter, FolderTree } from 'lucide-react';
import { cn } from '@/lib/utils';

export default function ProductsPage() {
    const router = useRouter();
    const [products, setProducts] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [openingModalOpen, setOpeningModalOpen] = useState(false);
    const [selectedProduct, setSelectedProduct] = useState<OpeningStockProduct | null>(null);

    // Filter states
    const [searchQuery, setSearchQuery] = useState('');
    const [categoryFilter, setCategoryFilter] = useState('ALL');
    const [stageFilter, setStageFilter] = useState('ALL');
    const [typeFilter, setTypeFilter] = useState('ALL');

    useEffect(() => {
        fetchProducts();
    }, []);

    const fetchProducts = async () => {
        setLoading(true);
        try {
            const res = await authenticatedFetch('/api/inventory/products');
            const json = await res.json();
            if (json.success) setProducts(json.data);
        } catch (e) { 
            console.error(e); 
        } finally {
            setLoading(false);
        }
    };

    const handleDelete = async (id: string) => {
        if (!confirm("Are you sure you want to delete this product?")) return;
        try {
            const res = await authenticatedFetch(`/api/inventory/products/${id}`, { method: 'DELETE' });
            if (res.ok) {
                fetchProducts();
            } else {
                const json = await res.json();
                alert(json.error || "Failed to delete product. Ensure it has no stock transactions.");
            }
        } catch (e) {
            console.error(e);
            alert("An error occurred while deleting the product.");
        }
    };

    // Extract unique categories
    const uniqueCategories = Array.from(new Set(products.map(p => p.category?.name).filter(Boolean))) as string[];

    // Apply multidimensional filtering
    const filteredProducts = products.filter((p: any) => {
        if (searchQuery.trim()) {
            const q = searchQuery.toLowerCase().trim();
            const matchName = (p.name || '').toLowerCase().includes(q);
            const matchCode = (p.code || '').toLowerCase().includes(q);
            const matchHS = (p.hsCode || '').toLowerCase().includes(q);
            if (!matchName && !matchCode && !matchHS) return false;
        }

        if (categoryFilter !== 'ALL' && p.category?.name !== categoryFilter) {
            return false;
        }

        if (stageFilter !== 'ALL') {
            const isSvc = p.isService || p.stage === 'SERVICE';
            if (stageFilter === 'SERVICE' && !isSvc) return false;
            if (stageFilter !== 'SERVICE' && p.stage !== stageFilter) return false;
        }

        if (typeFilter === 'MANUFACTURED' && !p.isManufactured) return false;
        if (typeFilter === 'PURCHASED' && !p.isPurchased) return false;
        if (typeFilter === 'SERVICES' && !p.isService) return false;

        return true;
    });

    const hasActiveFilters = Boolean(searchQuery || categoryFilter !== 'ALL' || stageFilter !== 'ALL' || typeFilter !== 'ALL');

    const resetFilters = () => {
        setSearchQuery('');
        setCategoryFilter('ALL');
        setStageFilter('ALL');
        setTypeFilter('ALL');
    };

    const columns: Column<any>[] = [
        { header: 'P-Code', accessor: (row) => <span className="font-mono text-xs font-bold text-primary">{row.code}</span> },
        { 
            header: 'Product Name', 
            accessor: (row) => (
                <div>
                    <span className="font-semibold text-foreground">{row.name}</span>
                    {row.isService && (
                        <span className="ml-2 px-1.5 py-0.5 rounded text-[9px] font-bold uppercase bg-primary/15 text-primary border border-primary/25">
                            Service
                        </span>
                    )}
                </div>
            ) 
        },
        { header: 'HS Code', accessor: (row) => <span className="font-mono text-xs font-bold text-muted-foreground">{row.hsCode || '-'}</span> },
        { header: 'Category', accessor: (row) => <span className="text-xs font-semibold text-foreground">{row.category?.name || '-'}</span> },
        {
            header: 'Stage',
            accessor: (row) => {
                const isSvc = row.isService || row.stage === 'SERVICE';
                return (
                    <span className={cn(
                        "text-[10px] uppercase font-bold px-2.5 py-0.5 rounded-full tracking-wider border",
                        isSvc
                            ? "bg-primary/15 text-primary border-primary/25"
                            : row.stage === 'RAW'
                                ? "bg-status-validated/10 text-status-validated border-status-validated/25"
                                : (row.stage === 'WIP' || row.stage === 'GREY')
                                    ? "bg-amber-500/10 text-amber-500 border-amber-500/25"
                                    : "bg-status-posted/10 text-status-posted border-status-posted/25"
                    )}>
                        {isSvc ? 'SERVICE' : (row.stage || 'RAW')}
                    </span>
                );
            }
        },
        { header: 'Base Unit', accessor: (row) => <span className="text-xs uppercase font-bold bg-muted px-2.5 py-0.5 rounded-full text-muted-foreground">{row.baseUnit?.name || '-'}</span> },
        { header: 'Variants', accessor: (row) => <span className="font-mono tabular-nums text-xs font-bold text-foreground">{row.variants?.length || 0}</span> },
        {
            header: 'Actions',
            accessor: (row) => (
                <div className="flex gap-1.5 items-center">
                    <button 
                        className="p-1.5 text-muted-foreground hover:text-primary hover:bg-primary/10 rounded-lg transition-colors cursor-pointer"
                        title="Add Opening Stock"
                        onClick={() => {
                            setSelectedProduct({
                                id: row.id,
                                name: row.name,
                                code: row.code,
                                stage: row.stage,
                                isService: row.isService
                            });
                            setOpeningModalOpen(true);
                        }}
                    >
                        <PackagePlus size={16} />
                    </button>
                    <button 
                        className="p-1.5 text-muted-foreground hover:text-primary hover:bg-primary/10 rounded-lg transition-colors cursor-pointer"
                        title="View Details"
                        onClick={() => router.push(`/inventory/products/${row.id}`)}
                    >
                        <Eye size={16} />
                    </button>
                    <button 
                        className="p-1.5 text-muted-foreground hover:text-amber-500 hover:bg-amber-500/10 rounded-lg transition-colors cursor-pointer"
                        title="Edit Product"
                        onClick={() => router.push(`/inventory/products/${row.id}/edit`)}
                    >
                        <Pencil size={16} />
                    </button>
                    <button 
                        className="p-1.5 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-lg transition-colors cursor-pointer"
                        title="Delete Product"
                        onClick={() => handleDelete(row.id)}
                    >
                        <Trash2 size={16} />
                    </button>
                </div>
            )
        }
    ];

    return (
        <MainLayout>
            <div className="w-full max-w-[1600px] mx-auto space-y-6 animate-in fade-in duration-500 pb-20">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4">
                    <div>
                        <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-primary">Item Master</span>
                        <h1 className="text-2xl sm:text-3xl font-extrabold text-foreground tracking-tight">Products</h1>
                        <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">Manage your product catalog, stage classifications, and opening stock.</p>
                    </div>

                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full sm:w-auto">
                        <button
                            onClick={() => {
                                setSelectedProduct(null);
                                setOpeningModalOpen(true);
                            }}
                            className="bg-primary/10 hover:bg-primary/15 text-primary border border-primary/25 px-4 py-2.5 rounded-xl font-semibold transition-colors flex items-center justify-center gap-2 text-sm cursor-pointer"
                        >
                            <Layers size={16} /> Opening Stock
                        </button>
                        <button
                            onClick={() => router.push('/inventory/products/new')}
                            className="bg-primary text-primary-foreground px-5 py-2.5 rounded-xl font-semibold shadow-sm hover:bg-primary/90 transition-colors text-sm cursor-pointer"
                        >
                            + New Product
                        </button>
                    </div>
                </div>

                {/* Filter Controls Bar */}
                <div className="bg-card rounded-2xl p-4 sm:p-5 border border-border shadow-sm space-y-4">
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                        <div className="relative flex-1 min-w-[260px]">
                            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
                            <input
                                type="text"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder="Filter products by Name, P-Code, or HS Code..."
                                className="w-full h-10 pl-10 pr-9 bg-background border border-border rounded-xl text-sm outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary text-foreground placeholder:text-muted-foreground"
                            />
                            {searchQuery && (
                                <button
                                    onClick={() => setSearchQuery('')}
                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                                >
                                    <X size={15} />
                                </button>
                            )}
                        </div>
                    </div>

                    <div className="grid grid-cols-1 min-[480px]:grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-border/60">
                        {/* Category Filter */}
                        <div>
                            <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block mb-1">
                                Category
                            </label>
                            <select
                                value={categoryFilter}
                                onChange={(e) => setCategoryFilter(e.target.value)}
                                className="w-full h-9 px-2.5 bg-background border border-border rounded-xl text-xs font-semibold text-foreground outline-none focus:ring-2 focus:ring-primary/25"
                            >
                                <option value="ALL">All Categories</option>
                                {uniqueCategories.map(cat => (
                                    <option key={cat} value={cat}>{cat}</option>
                                ))}
                            </select>
                        </div>

                        {/* Stage Filter */}
                        <div>
                            <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block mb-1">
                                Stage
                            </label>
                            <select
                                value={stageFilter}
                                onChange={(e) => setStageFilter(e.target.value)}
                                className="w-full h-9 px-2.5 bg-background border border-border rounded-xl text-xs font-semibold text-foreground outline-none focus:ring-2 focus:ring-primary/25"
                            >
                                <option value="ALL">All Stages</option>
                                <option value="RAW">RAW Material</option>
                                <option value="GREY">GREY / WIP</option>
                                <option value="FINISH">Finished Goods</option>
                                <option value="SERVICE">Service Item</option>
                            </select>
                        </div>

                        {/* Type / Behavior Filter */}
                        <div>
                            <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block mb-1">
                                Product Behavior
                            </label>
                            <select
                                value={typeFilter}
                                onChange={(e) => setTypeFilter(e.target.value)}
                                className="w-full h-9 px-2.5 bg-background border border-border rounded-xl text-xs font-semibold text-foreground outline-none focus:ring-2 focus:ring-primary/25"
                            >
                                <option value="ALL">All Behaviors</option>
                                <option value="MANUFACTURED">Manufactured Products</option>
                                <option value="PURCHASED">Purchased Products</option>
                                <option value="SERVICES">Services Only</option>
                            </select>
                        </div>

                        {/* Reset Filters */}
                        <div className="flex items-end">
                            <button
                                onClick={resetFilters}
                                disabled={!hasActiveFilters}
                                className={cn(
                                    "w-full h-9 px-3 rounded-xl text-xs font-semibold transition-all flex items-center justify-center gap-1.5 border cursor-pointer",
                                    hasActiveFilters
                                        ? "bg-destructive/10 text-destructive border-destructive/25 hover:bg-destructive/15"
                                        : "opacity-40 cursor-not-allowed bg-muted/40 text-muted-foreground border-border"
                                )}
                            >
                                <RotateCcw size={12} /> Clear Filters
                            </button>
                        </div>
                    </div>
                </div>

                <DataTable
                    data={filteredProducts}
                    columns={columns}
                    isLoading={loading}
                    renderMobileCard={(row) => (
                        <div className="p-4 rounded-xl border border-border bg-card space-y-2.5">
                            <div className="flex items-center justify-between gap-2">
                                <span className="font-mono font-bold text-primary text-xs">{row.code}</span>
                                <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20">
                                    {row.isService || row.stage === 'SERVICE' ? 'SERVICE' : (row.stage || 'RAW')}
                                </span>
                            </div>
                            <p className="font-semibold text-foreground text-sm truncate">{row.name}</p>
                            <div className="flex items-center justify-between text-xs text-muted-foreground font-mono">
                                <span>HS: {row.hsCode || '-'}</span>
                                <span>{row.category?.name || '-'} ({row.baseUnit?.name || '-'})</span>
                            </div>
                            <div className="flex justify-end gap-2 pt-1 border-t border-border/60">
                                <button onClick={() => router.push(`/inventory/products/${row.id}`)} className="p-1.5 text-muted-foreground hover:text-primary rounded-lg"><Eye size={15} /></button>
                                <button onClick={() => router.push(`/inventory/products/${row.id}/edit`)} className="p-1.5 text-muted-foreground hover:text-amber-500 rounded-lg"><Pencil size={15} /></button>
                                <button onClick={() => handleDelete(row.id)} className="p-1.5 text-muted-foreground hover:text-destructive rounded-lg"><Trash2 size={15} /></button>
                            </div>
                        </div>
                    )}
                />
            </div>

            <OpeningStockModal
                isOpen={openingModalOpen}
                onClose={() => setOpeningModalOpen(false)}
                product={selectedProduct}
                onSuccess={fetchProducts}
            />
        </MainLayout>
    );
}
