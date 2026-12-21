"use client";

import React, { useState, useEffect } from "react";
import MainLayout from "@/components/MainLayout";
import { authenticatedFetch } from "@/lib/api-client";
import DataTable, { Column } from "@/components/DataTable";
import OpeningStockModal from "@/components/inventory/OpeningStockModal";
import { 
    Plus, 
    Layers, 
    Package, 
    Warehouse, 
    Tags, 
    Calculator, 
    AlertCircle, 
    Trash2, 
    Globe, 
    Sparkles, 
    ShieldAlert,
    Search,
    X,
    RotateCcw,
    Filter
} from "lucide-react";
import { useNotifications } from "@/context/NotificationContext";
import { cn } from "@/lib/utils";
import { format } from "date-fns";

export default function OpeningStockPage() {
    const { showNotification } = useNotifications();
    
    const [entries, setEntries] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [modalOpen, setModalOpen] = useState(false);

    // Multi-dimensional filters
    const [searchQuery, setSearchQuery] = useState("");
    const [warehouseFilter, setWarehouseFilter] = useState("ALL");
    const [originFilter, setOriginFilter] = useState("ALL");
    const [stageFilter, setStageFilter] = useState("ALL");

    useEffect(() => {
        fetchEntries();
    }, []);

    const fetchEntries = async () => {
        setLoading(true);
        try {
            const res = await authenticatedFetch("/api/inventory/opening");
            const json = await res.json();
            if (json.success) setEntries(json.data);
        } catch (e) {
            console.error("Error fetching opening entries:", e);
        } finally {
            setLoading(false);
        }
    };

    const handleDelete = async (id: string) => {
        if (!confirm("Are you sure you want to remove this opening stock record?")) return;

        try {
            const res = await authenticatedFetch(`/api/inventory/opening?id=${id}`, {
                method: "DELETE"
            });
            const json = await res.json();
            if (json.success) {
                showNotification("success", "Opening stock removed");
                fetchEntries();
            } else {
                showNotification("error", json.error || "Failed to delete");
            }
        } catch (e) {
            showNotification("error", "Network error");
        }
    };

    // Extract unique warehouses for filter dropdown
    const uniqueWarehouses = Array.from(new Set(entries.map(e => e.warehouseName).filter(Boolean))) as string[];

    // Apply multidimensional filtering
    const filteredEntries = entries.filter((row: any) => {
        if (searchQuery.trim()) {
            const q = searchQuery.toLowerCase().trim();
            const matchName = (row.productName || "").toLowerCase().includes(q);
            const matchCode = (row.productCode || "").toLowerCase().includes(q);
            const matchBatch = (row.batchNo || "").toLowerCase().includes(q);
            const matchWh = (row.warehouseName || "").toLowerCase().includes(q);
            if (!matchName && !matchCode && !matchBatch && !matchWh) return false;
        }

        if (warehouseFilter !== "ALL" && row.warehouseName !== warehouseFilter) {
            return false;
        }

        if (originFilter === "LOCAL" && row.origin !== "LOCAL") return false;
        if (originFilter === "IMPORT" && row.origin !== "IMPORT") return false;
        if (originFilter === "IMPORT_EFS" && (!row.isEFS || row.origin !== "IMPORT")) return false;
        if (originFilter === "IMPORT_NON_EFS" && (row.isEFS || row.origin !== "IMPORT")) return false;

        if (stageFilter !== "ALL") {
            const isSvc = row.isService || row.stage === "SERVICE";
            if (stageFilter === "SERVICE" && !isSvc) return false;
            if (stageFilter !== "SERVICE" && row.stage !== stageFilter) return false;
        }

        return true;
    });

    const hasActiveFilters = Boolean(searchQuery || warehouseFilter !== "ALL" || originFilter !== "ALL" || stageFilter !== "ALL");

    const resetFilters = () => {
        setSearchQuery("");
        setWarehouseFilter("ALL");
        setOriginFilter("ALL");
        setStageFilter("ALL");
    };

    // Calculate Summary Totals dynamically based on filtered entries
    const totalQty = filteredEntries.reduce((acc, e) => acc + (Number(e.qty) || 0), 0);
    const totalValue = filteredEntries.reduce((acc, e) => acc + (Number(e.totalValue) || 0), 0);
    const localCount = filteredEntries.filter(e => e.origin === "LOCAL").length;
    const importCount = filteredEntries.filter(e => e.origin === "IMPORT").length;

    const columns: Column<any>[] = [
        {
            header: "Product / Item",
            accessor: (row) => (
                <div>
                    <div className="flex items-center gap-2">
                        <span className="font-semibold text-foreground">{row.productName}</span>
                        {row.isService && (
                            <span className="px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-tight bg-primary/15 text-primary border border-primary/25">
                                Service / Unconsumed
                            </span>
                        )}
                    </div>
                    <span className="text-[10px] font-mono text-muted-foreground uppercase">{row.productCode}</span>
                </div>
            )
        },
        {
            header: "Type & Origin",
            accessor: (row) => (
                <div className="flex flex-wrap items-center gap-1.5">
                    {row.origin === "LOCAL" ? (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-status-posted/10 text-status-posted border border-status-posted/25">
                            LOCAL
                        </span>
                    ) : (
                        <>
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-sky-500/10 text-sky-500 border border-sky-500/25">
                                IMPORT
                            </span>
                            {row.isEFS ? (
                                <span className="px-1.5 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-tighter bg-amber-500/15 text-amber-500 border border-amber-500/30" title="Non-Saleable locally, only consumable in production">
                                    EFS
                                </span>
                            ) : (
                                <span className="px-1.5 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-tighter bg-primary/10 text-primary border border-primary/25">
                                    NON-EFS
                                </span>
                            )}
                        </>
                    )}
                </div>
            )
        },
        {
            header: "Stage",
            accessor: (row) => {
                const stageColors: Record<string, string> = {
                    RAW: "bg-status-validated/10 text-status-validated border-status-validated/25",
                    GREY: "bg-amber-500/10 text-amber-500 border-amber-500/25",
                    FINISH: "bg-status-posted/10 text-status-posted border-status-posted/25"
                };
                return (
                    <span className={cn("px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border", stageColors[row.stage] || "bg-muted text-muted-foreground border-border")}>
                        {row.stage}
                    </span>
                );
            }
        },
        {
            header: "Warehouse",
            accessor: "warehouseName"
        },
        {
            header: "Quantity",
            accessor: (row) => (
                <div className="font-mono tabular-nums font-bold text-foreground">
                    {Number(row.qty).toLocaleString()} <span className="text-[10px] font-sans text-muted-foreground">{row.unitName}</span>
                </div>
            )
        },
        {
            header: "Book Rate (PKR)",
            accessor: (row) => (
                <div className="font-mono tabular-nums text-foreground">
                    Rs. {Number(row.costRate).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                </div>
            )
        },
        {
            header: "ITP Rate (PKR)",
            accessor: (row) => (
                row.origin === "IMPORT" && Number(row.itpRate) > 0 ? (
                    <span className="font-mono tabular-nums text-amber-500 font-bold text-xs">
                        Rs. {Number(row.itpRate).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                    </span>
                ) : (
                    <span className="text-muted-foreground text-xs">—</span>
                )
            )
        },
        {
            header: "Total Value (PKR)",
            accessor: (row) => (
                <span className="font-mono tabular-nums font-bold text-foreground">
                    Rs. {Number(row.totalValue).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                </span>
            )
        },
        {
            header: "Batch / GD #",
            accessor: (row) => (
                <span className="text-xs font-mono text-muted-foreground">
                    {row.batchNo || "—"}
                </span>
            )
        },
        {
            header: "Actions",
            accessor: (row) => (
                <button
                    onClick={() => handleDelete(row.id)}
                    className="p-1.5 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-lg transition-colors cursor-pointer"
                    title="Remove Entry"
                >
                    <Trash2 size={16} />
                </button>
            )
        }
    ];

    return (
        <MainLayout>
            <div className="w-full max-w-[1600px] mx-auto space-y-6 animate-in fade-in duration-500 pb-20">
                {/* Header Action Bar */}
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4">
                    <div>
                        <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-primary">Inventory Master</span>
                        <h1 className="text-2xl sm:text-3xl font-extrabold text-foreground tracking-tight">
                            Opening Stock Entry
                        </h1>
                        <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
                            Record initial inventory balances with Local / Import, EFS, Stage, and Service tags.
                        </p>
                    </div>

                    <button
                        onClick={() => setModalOpen(true)}
                        className="w-full sm:w-auto px-5 py-2.5 bg-primary hover:bg-primary/90 text-primary-foreground font-semibold rounded-xl shadow-sm transition-all flex items-center justify-center gap-2 text-sm cursor-pointer"
                    >
                        <Plus size={18} /> Add Opening Stock
                    </button>
                </div>

                {/* Summary Metrics Cards */}
                <div className="grid grid-cols-1 min-[480px]:grid-cols-2 xl:grid-cols-4 gap-4">
                    <div className="group bg-gradient-to-br from-card via-primary/[0.04] to-primary/[0.10] p-5 rounded-xl border border-primary/20 shadow-sm flex items-center gap-4">
                        <div className="size-10 rounded-xl bg-primary/10 flex items-center justify-center text-primary transition-transform duration-300 group-hover:scale-110 group-hover:rotate-3">
                            <Package size={20} />
                        </div>
                        <div>
                            <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">Opening Lots</p>
                            <p className="text-2xl font-extrabold font-mono tabular-nums text-foreground mt-0.5">{filteredEntries.length}</p>
                            <span className="text-[10px] text-muted-foreground font-mono">Qty: {totalQty.toLocaleString(undefined, { maximumFractionDigits: 1 })}</span>
                        </div>
                    </div>

                    <div className="group bg-gradient-to-br from-card via-primary/[0.04] to-primary/[0.10] p-5 rounded-xl border border-primary/20 shadow-sm flex items-center gap-4">
                        <div className="size-10 rounded-xl bg-status-posted/10 flex items-center justify-center text-status-posted transition-transform duration-300 group-hover:scale-110 group-hover:rotate-3">
                            <Calculator size={20} />
                        </div>
                        <div>
                            <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">Total Book Value</p>
                            <p className="text-xl font-extrabold text-foreground mt-0.5 font-mono tabular-nums">
                                Rs. {totalValue.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                            </p>
                            <span className="text-[10px] text-muted-foreground">Filtered Valuation</span>
                        </div>
                    </div>

                    <div className="group bg-gradient-to-br from-card via-primary/[0.04] to-primary/[0.10] p-5 rounded-xl border border-primary/20 shadow-sm flex items-center gap-4">
                        <div className="size-10 rounded-xl bg-status-posted/10 flex items-center justify-center text-status-posted transition-transform duration-300 group-hover:scale-110 group-hover:rotate-3">
                            <Tags size={20} />
                        </div>
                        <div>
                            <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">Local Stock Lots</p>
                            <p className="text-2xl font-extrabold font-mono tabular-nums text-foreground mt-0.5">{localCount}</p>
                            <span className="text-[10px] text-muted-foreground">Domestic Purchases</span>
                        </div>
                    </div>

                    <div className="group bg-gradient-to-br from-card via-primary/[0.04] to-primary/[0.10] p-5 rounded-xl border border-primary/20 shadow-sm flex items-center gap-4">
                        <div className="size-10 rounded-xl bg-sky-500/10 flex items-center justify-center text-sky-500 transition-transform duration-300 group-hover:scale-110 group-hover:rotate-3">
                            <Globe size={20} />
                        </div>
                        <div>
                            <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">Import Stock Lots</p>
                            <p className="text-2xl font-extrabold font-mono tabular-nums text-foreground mt-0.5">{importCount}</p>
                            <span className="text-[10px] text-muted-foreground">EFS &amp; Commercial</span>
                        </div>
                    </div>
                </div>

                {/* Filter Controls Bar */}
                <div className="bg-card rounded-2xl p-4 sm:p-5 border border-border shadow-sm space-y-4">
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                        {/* Search Input */}
                        <div className="relative flex-1 min-w-[260px]">
                            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
                            <input
                                type="text"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder="Filter opening lots by Item name, P-Code, Batch/GD #, or Warehouse..."
                                className="w-full h-10 pl-10 pr-9 bg-background border border-border rounded-xl text-sm outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary text-foreground placeholder:text-muted-foreground"
                            />
                            {searchQuery && (
                                <button
                                    onClick={() => setSearchQuery("")}
                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                                >
                                    <X size={15} />
                                </button>
                            )}
                        </div>
                    </div>

                    {/* Filter Dropdowns Grid */}
                    <div className="grid grid-cols-1 min-[480px]:grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-border/60">
                        {/* Warehouse Filter */}
                        <div>
                            <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block mb-1">
                                Warehouse
                            </label>
                            <select
                                value={warehouseFilter}
                                onChange={(e) => setWarehouseFilter(e.target.value)}
                                className="w-full h-9 px-2.5 bg-background border border-border rounded-xl text-xs font-semibold text-foreground outline-none focus:ring-2 focus:ring-primary/25"
                            >
                                <option value="ALL">All Warehouses</option>
                                {uniqueWarehouses.map(wh => (
                                    <option key={wh} value={wh}>{wh}</option>
                                ))}
                            </select>
                        </div>

                        {/* Origin & Scheme Filter */}
                        <div>
                            <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block mb-1">
                                Origin / Scheme
                            </label>
                            <select
                                value={originFilter}
                                onChange={(e) => setOriginFilter(e.target.value)}
                                className="w-full h-9 px-2.5 bg-background border border-border rounded-xl text-xs font-semibold text-foreground outline-none focus:ring-2 focus:ring-primary/25"
                            >
                                <option value="ALL">All Origins</option>
                                <option value="LOCAL">Local Purchase Only</option>
                                <option value="IMPORT">All Imports</option>
                                <option value="IMPORT_EFS">Import EFS (Exempt)</option>
                                <option value="IMPORT_NON_EFS">Import Commercial</option>
                            </select>
                        </div>

                        {/* Stage Filter */}
                        <div>
                            <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block mb-1">
                                Stage / Material Type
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
                                <option value="SERVICE">Service / Unconsumed</option>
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

                {/* Table Section */}
                <DataTable 
                    data={filteredEntries} 
                    columns={columns} 
                    isLoading={loading}
                    renderMobileCard={(row) => (
                        <div className="p-4 rounded-xl border border-border bg-card space-y-2">
                            <div className="flex items-center justify-between gap-2">
                                <span className="font-semibold text-foreground text-sm truncate">{row.productName}</span>
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-primary/10 text-primary border border-primary/20">{row.stage}</span>
                            </div>
                            <div className="flex items-center justify-between text-xs text-muted-foreground font-mono">
                                <span>{row.warehouseName}</span>
                                <span className="font-bold text-foreground">{Number(row.qty).toLocaleString()} {row.unitName}</span>
                            </div>
                            <div className="flex items-center justify-between text-xs font-mono pt-1 border-t border-border/60">
                                <span className="text-muted-foreground">{row.origin}</span>
                                <span className="font-bold text-foreground">Rs. {Number(row.totalValue).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                            </div>
                        </div>
                    )}
                />
            </div>

            {/* Modal: Add Opening Stock Form */}
            <OpeningStockModal
                isOpen={modalOpen}
                onClose={() => setModalOpen(false)}
                onSuccess={fetchEntries}
            />
        </MainLayout>
    );
}
