"use client";

import React, { useState, useEffect, useMemo } from "react";
import MainLayout from "@/components/MainLayout";
import { useRouter } from "next/navigation";
import { authenticatedFetch } from "@/lib/api-client";
import { Hammer, Plus, Search, Loader2, X, Filter, Tag, Hash, Calendar, ArrowUp, ArrowDown, CheckCircle2, Clock, AlertTriangle, Layers } from "lucide-react";
import Combobox from "@/components/Combobox";

export default function ProductionExecutionPage() {
    const router = useRouter();
    const [records, setRecords] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);

    // Search & Filter states
    const [searchQuery, setSearchQuery] = useState("");
    const [hsCodeFilter, setHsCodeFilter] = useState("ALL");
    const [stageFilter, setStageFilter] = useState("ALL");
    const [settlementFilter, setSettlementFilter] = useState<"ALL" | "UNSETTLED" | "PARTIAL" | "SETTLED">("ALL");
    const [dateFrom, setDateFrom] = useState("");
    const [dateTo, setDateTo] = useState("");
    const [dateSort, setDateSort] = useState<"desc" | "asc">("desc");

    useEffect(() => {
        fetchRecords();
    }, []);

    const fetchRecords = async () => {
        try {
            const res = await authenticatedFetch("/api/finance/production/record");
            const json = await res.json();
            if (json.success) {
                setRecords(json.data);
            }
        } catch (error) {
            console.error("Failed to fetch records", error);
        } finally {
            setLoading(false);
        }
    };

    // Unique HS Codes for Combobox filter
    const uniqueHsCodes = useMemo(() => {
        const set = new Set<string>();
        records.forEach((r) => {
            const hs = r.outputProduct?.hsCode?.trim();
            if (hs) set.add(hs);
        });
        return Array.from(set).sort();
    }, [records]);

    const hsCodeOptions = useMemo(() => [
        { value: "ALL", label: "All HS Codes" },
        ...uniqueHsCodes.map((hs) => ({ value: hs, label: `HS: ${hs}` })),
        { value: "MISSING", label: "No HS Code" }
    ], [uniqueHsCodes]);

    // Settlement status counts for pills
    const settlementCounts = useMemo(() => {
        let unsettled = 0;
        let partial = 0;
        let settled = 0;
        records.forEach((r) => {
            const st = r.settlementStatus || "SETTLED";
            if (st === "UNSETTLED") unsettled++;
            else if (st === "PARTIAL") partial++;
            else settled++;
        });
        return { all: records.length, unsettled, partial, settled };
    }, [records]);

    // Filtered & Sorted records
    const filteredRecords = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        const filtered = records.filter((r) => {
            // Settlement filter
            if (settlementFilter !== "ALL") {
                const st = r.settlementStatus || "SETTLED";
                if (st !== settlementFilter) return false;
            }

            // HS Code dropdown filter
            if (hsCodeFilter !== "ALL") {
                const hs = r.outputProduct?.hsCode?.trim() || "";
                if (hsCodeFilter === "MISSING") {
                    if (hs) return false;
                } else if (hs !== hsCodeFilter) {
                    return false;
                }
            }

            // Stage filter
            if (stageFilter !== "ALL") {
                if ((r.outputStage || "").toUpperCase() !== stageFilter) return false;
            }

            // Date range filter
            if (dateFrom) {
                const recDate = new Date(r.date).toISOString().split("T")[0];
                if (recDate < dateFrom) return false;
            }
            if (dateTo) {
                const recDate = new Date(r.date).toISOString().split("T")[0];
                if (recDate > dateTo) return false;
            }

            // Free-text search across product, HS code, file/batch/lot, bales, date, status
            if (q) {
                const prodName = (r.outputProduct?.name || "").toLowerCase();
                const prodCode = (r.outputProduct?.code || "").toLowerCase();
                const hsCode = (r.outputProduct?.hsCode || "").toLowerCase();
                const lotNumber = (r.lotNumber || "").toLowerCase();
                const cleanBatch = (r.cleanBatchNo || "").toLowerCase();
                const rawBatch = (r.batchNo || "").toLowerCase();
                const bales = (r.balesCount || "").toLowerCase();
                const status = (r.status || "").toLowerCase();
                const dateStr = new Date(r.date).toLocaleDateString().toLowerCase();

                return (
                    prodName.includes(q) ||
                    prodCode.includes(q) ||
                    hsCode.includes(q) ||
                    lotNumber.includes(q) ||
                    cleanBatch.includes(q) ||
                    rawBatch.includes(q) ||
                    bales.includes(q) ||
                    status.includes(q) ||
                    dateStr.includes(q)
                );
            }

            return true;
        });

        return [...filtered].sort((a, b) => {
            const diff = new Date(a.date).getTime() - new Date(b.date).getTime();
            return dateSort === "asc" ? diff : -diff;
        });
    }, [records, searchQuery, hsCodeFilter, stageFilter, settlementFilter, dateFrom, dateTo, dateSort]);

    // Live Totals for Filtered Records
    const filteredTotals = useMemo(() => {
        let totalNetKg = 0;
        let totalPcs = 0;
        let totalRawInputKg = 0;
        let totalWastageKg = 0;
        let totalCost = 0;

        filteredRecords.forEach((r) => {
            const netKg = Number(r.effectiveNetKg || r.netWeightKg || (r.outputUom === "KG" ? r.outputQuantity : 0) || 0);
            totalNetKg += netKg;
            if (r.outputUom === "PCS") {
                totalPcs += Number(r.outputQuantity || 0);
            }
            totalRawInputKg += Number(r.totalRawInputKg || 0);
            totalWastageKg += Number(r.wastageKg || 0);
            totalCost += Number(r.totalCost || 0);
        });

        const avgWastagePct = totalRawInputKg > 0 ? (totalWastageKg / totalRawInputKg) * 100 : 0;
        return {
            count: filteredRecords.length,
            totalNetKg,
            totalPcs,
            totalRawInputKg,
            totalWastageKg,
            avgWastagePct,
            totalCost
        };
    }, [filteredRecords]);

    const hasActiveFilters =
        searchQuery.trim() !== "" ||
        hsCodeFilter !== "ALL" ||
        stageFilter !== "ALL" ||
        settlementFilter !== "ALL" ||
        dateFrom !== "" ||
        dateTo !== "";

    const clearFilters = () => {
        setSearchQuery("");
        setHsCodeFilter("ALL");
        setStageFilter("ALL");
        setSettlementFilter("ALL");
        setDateFrom("");
        setDateTo("");
    };

    return (
        <MainLayout>
            <div className="w-full max-w-[1600px] mx-auto px-2 sm:px-4 space-y-6 animate-in fade-in duration-500">
                
                {/* Header */}
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-gradient-to-br from-card via-primary/[0.04] to-primary/[0.10] p-6 rounded-2xl border border-primary/20 shadow-sm">
                    <div>
                        <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-foreground flex items-center gap-3">
                            <span className="p-2.5 rounded-xl bg-primary/10 text-primary border border-primary/20">
                                <Hammer className="w-6 h-6" />
                            </span>
                            Production Execution
                        </h1>
                        <p className="text-muted-foreground mt-1 font-medium text-sm">Record daily manufacturing output and consume raw materials.</p>
                    </div>
                    <button 
                        onClick={() => router.push('/finance/production/execution/new')}
                        className="flex items-center gap-2 bg-primary hover:bg-primary/90 text-primary-foreground px-6 py-3 rounded-xl font-bold transition-all shadow-sm active:scale-[0.98] cursor-pointer"
                    >
                        <Plus size={20} />
                        Record Production
                    </button>
                </div>

                {/* Search & Filter Bar */}
                <div className="bg-card rounded-2xl border border-primary/20 p-4 sm:p-5 shadow-sm space-y-3">
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
                        {/* Global Search */}
                        <div className="md:col-span-5 relative">
                            <Search className="w-4 h-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <input
                                type="text"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder="Search product, HS code, File / Batch #, bales..."
                                className="w-full pl-10 pr-9 py-2.5 rounded-xl bg-background border border-border text-sm text-foreground placeholder:text-muted-foreground outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-all"
                            />
                            {searchQuery && (
                                <button
                                    onClick={() => setSearchQuery("")}
                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                                    title="Clear search"
                                >
                                    <X size={15} />
                                </button>
                            )}
                        </div>

                        {/* HS Code Combobox Filter */}
                        <div className="md:col-span-2">
                            <Combobox
                                options={hsCodeOptions}
                                value={hsCodeFilter}
                                onChange={(val) => setHsCodeFilter(val || "ALL")}
                                placeholder="All HS Codes"
                                searchPlaceholder="Search HS Code..."
                                size="sm"
                                className="w-full"
                            />
                        </div>

                        {/* Stage Filter */}
                        <div className="md:col-span-2 relative">
                            <Filter className="w-3.5 h-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <select
                                value={stageFilter}
                                onChange={(e) => setStageFilter(e.target.value)}
                                className="w-full pl-8 pr-3 py-2.5 rounded-xl bg-background border border-border text-sm font-medium text-foreground outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
                            >
                                <option value="ALL">All Stages</option>
                                <option value="FINISH">Finished</option>
                                <option value="GREY">Grey WIP</option>
                            </select>
                        </div>

                        {/* Date From / To */}
                        <div className="md:col-span-3 flex items-center gap-2">
                            <div className="relative flex-1">
                                <Calendar className="w-3.5 h-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                <input
                                    type="date"
                                    value={dateFrom}
                                    onChange={(e) => setDateFrom(e.target.value)}
                                    title="From Date"
                                    className="w-full pl-8 pr-2 py-2.5 rounded-xl bg-background border border-border text-xs font-mono font-medium text-foreground outline-none focus:ring-2 focus:ring-primary/30"
                                />
                            </div>
                            <span className="text-muted-foreground text-xs font-bold">–</span>
                            <div className="relative flex-1">
                                <input
                                    type="date"
                                    value={dateTo}
                                    onChange={(e) => setDateTo(e.target.value)}
                                    title="To Date"
                                    className="w-full px-2.5 py-2.5 rounded-xl bg-background border border-border text-xs font-mono font-medium text-foreground outline-none focus:ring-2 focus:ring-primary/30"
                                />
                            </div>
                        </div>
                    </div>

                    {/* Settlement Status Filter Pills + Active Filter Summary & Date Sort Toggle */}
                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-border/60">
                        <div className="flex flex-wrap items-center gap-2">
                            <button
                                type="button"
                                onClick={() => setSettlementFilter("ALL")}
                                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all border cursor-pointer ${
                                    settlementFilter === "ALL"
                                        ? "bg-primary text-primary-foreground border-primary shadow-sm"
                                        : "bg-muted/50 text-muted-foreground border-border hover:text-foreground hover:bg-muted"
                                }`}
                            >
                                <Layers size={12} />
                                <span>All ({settlementCounts.all})</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => setSettlementFilter("UNSETTLED")}
                                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all border cursor-pointer ${
                                    settlementFilter === "UNSETTLED"
                                        ? "bg-destructive text-destructive-foreground border-destructive shadow-sm"
                                        : "bg-destructive/10 text-destructive border-destructive/25 hover:bg-destructive/20"
                                }`}
                            >
                                <Clock size={12} />
                                <span>Unsettled ({settlementCounts.unsettled})</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => setSettlementFilter("PARTIAL")}
                                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all border cursor-pointer ${
                                    settlementFilter === "PARTIAL"
                                        ? "bg-amber-600 text-white border-amber-600 shadow-sm"
                                        : "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/25 hover:bg-amber-500/20"
                                }`}
                            >
                                <AlertTriangle size={12} />
                                <span>Partial ({settlementCounts.partial})</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => setSettlementFilter("SETTLED")}
                                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all border cursor-pointer ${
                                    settlementFilter === "SETTLED"
                                        ? "bg-emerald-600 text-white border-emerald-600 shadow-sm"
                                        : "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/25 hover:bg-emerald-500/20"
                                }`}
                            >
                                <CheckCircle2 size={12} />
                                <span>Settled ({settlementCounts.settled})</span>
                            </button>
                        </div>

                        <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                            <span>
                                Showing <strong className="text-foreground">{filteredRecords.length}</strong> of{" "}
                                <strong className="text-foreground">{records.length}</strong>
                            </span>
                            <button
                                onClick={() => setDateSort((prev) => (prev === "desc" ? "asc" : "desc"))}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-muted/50 hover:bg-muted text-foreground font-semibold transition-colors border border-border cursor-pointer"
                                title="Toggle Date Sort Order"
                            >
                                {dateSort === "desc" ? <ArrowDown size={13} className="text-primary" /> : <ArrowUp size={13} className="text-primary" />}
                                <span>Date: {dateSort === "desc" ? "Newest (DESC)" : "Oldest (ASC)"}</span>
                            </button>
                            {hasActiveFilters && (
                                <button
                                    onClick={clearFilters}
                                    className="inline-flex items-center gap-1 text-primary hover:underline font-semibold cursor-pointer"
                                >
                                    <X size={13} /> Clear Filters
                                </button>
                            )}
                        </div>
                    </div>
                </div>

                {/* Content */}
                <div className="bg-card rounded-2xl border border-primary/20 p-6 shadow-sm min-h-[400px]">
                    {loading ? (
                        <div className="flex justify-center py-20">
                            <Loader2 className="w-10 h-10 text-primary animate-spin" />
                        </div>
                    ) : records.length === 0 ? (
                        <div className="text-center py-20">
                            <div className="w-20 h-20 bg-muted rounded-full flex items-center justify-center mx-auto mb-4">
                                <Hammer className="w-10 h-10 text-muted-foreground" />
                            </div>
                            <h3 className="text-xl font-bold text-foreground mb-2">No Production Records</h3>
                            <p className="text-muted-foreground max-w-md mx-auto">Start recording your production to track raw material consumption and finished goods inventory.</p>
                        </div>
                    ) : filteredRecords.length === 0 ? (
                        <div className="text-center py-16">
                            <div className="w-16 h-16 bg-muted rounded-full flex items-center justify-center mx-auto mb-4">
                                <Search className="w-8 h-8 text-muted-foreground" />
                            </div>
                            <h3 className="text-lg font-bold text-foreground mb-1">No Matching Records</h3>
                            <p className="text-muted-foreground text-sm mb-4">Try adjusting your search or filter criteria.</p>
                            <button
                                onClick={clearFilters}
                                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary/10 text-primary font-bold text-xs hover:bg-primary hover:text-primary-foreground transition-colors cursor-pointer"
                            >
                                <X size={14} /> Reset Filters
                            </button>
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm text-muted-foreground">
                                <thead className="border-b border-primary/20 bg-primary/12 text-[11px] font-bold uppercase tracking-wider text-foreground">
                                    <tr>
                                        <th scope="col" className="px-5 py-4 rounded-tl-xl">
                                            <button
                                                type="button"
                                                onClick={() => setDateSort((prev) => (prev === "desc" ? "asc" : "desc"))}
                                                className="inline-flex items-center gap-1.5 uppercase hover:text-primary transition-colors cursor-pointer"
                                                title={`Sort by Date (${dateSort === "desc" ? "currently DESC, click for ASC" : "currently ASC, click for DESC"})`}
                                            >
                                                <span>Date</span>
                                                {dateSort === "desc" ? (
                                                    <ArrowDown size={13} className="text-primary" />
                                                ) : (
                                                    <ArrowUp size={13} className="text-primary" />
                                                )}
                                            </button>
                                        </th>
                                        <th scope="col" className="px-5 py-4">File / Batch #</th>
                                        <th scope="col" className="px-5 py-4">Output Product</th>
                                        <th scope="col" className="px-5 py-4">HS Code</th>
                                        <th scope="col" className="px-5 py-4">Quantity</th>
                                        <th scope="col" className="px-5 py-4">Wastage</th>
                                        <th scope="col" className="px-5 py-4">Total Cost</th>
                                        <th scope="col" className="px-5 py-4 text-center">Status</th>
                                        <th scope="col" className="px-5 py-4 rounded-tr-xl text-center">Action</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-border/60">
                                    {filteredRecords.map((record) => (
                                        <tr key={record.id} className="hover:bg-primary/[0.04] transition-colors">
                                            <td className="px-5 py-4 font-medium font-mono text-foreground whitespace-nowrap">
                                                {new Date(record.date).toLocaleDateString()}
                                            </td>
                                            <td className="px-5 py-4">
                                                <div className="flex flex-col gap-1">
                                                    {record.lotNumber ? (
                                                        <span className="inline-flex items-center gap-1 w-fit px-2.5 py-0.5 rounded-md bg-primary/10 border border-primary/25 text-primary font-bold text-xs">
                                                            <Tag size={11} />
                                                            {record.lotNumber}
                                                        </span>
                                                    ) : (
                                                        <span className="text-xs text-muted-foreground italic">—</span>
                                                    )}
                                                    <div className="flex items-center gap-1.5 flex-wrap">
                                                        {record.cleanBatchNo && (
                                                            <span className="text-[11px] font-mono text-muted-foreground">
                                                                {record.cleanBatchNo}
                                                            </span>
                                                        )}
                                                        {record.balesCount && (
                                                            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-muted text-foreground border border-border/60">
                                                                {record.balesCount}
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-5 py-4">
                                                <div className="flex flex-col gap-0.5">
                                                    <span className="font-bold text-primary">
                                                        {record.outputProduct?.name}
                                                    </span>
                                                    <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
                                                        {record.outputProduct?.code && (
                                                            <span className="font-mono">{record.outputProduct.code}</span>
                                                        )}
                                                        {record.outputStage && (
                                                            <span className={`px-1.5 py-0.2 rounded font-semibold uppercase text-[10px] ${
                                                                record.outputStage === "GREY"
                                                                    ? "bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/25"
                                                                    : "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25"
                                                            }`}>
                                                                {record.outputStage}
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-5 py-4 whitespace-nowrap">
                                                {record.outputProduct?.hsCode ? (
                                                    <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-muted border border-border font-mono text-xs font-semibold text-foreground">
                                                        {record.outputProduct.hsCode}
                                                    </span>
                                                ) : (
                                                    <span className="text-muted-foreground text-xs">—</span>
                                                )}
                                            </td>
                                            <td className="px-5 py-4 font-medium whitespace-nowrap">
                                                <div className="text-foreground font-semibold font-mono">
                                                    {Number(record.outputQuantity).toLocaleString()}
                                                    {record.outputUom && (
                                                        <span className="text-xs text-muted-foreground ml-1 font-sans">{record.outputUom}</span>
                                                    )}
                                                </div>
                                                {record.netWeightKg && record.outputUom !== "KG" && (
                                                    <div className="text-[11px] text-muted-foreground font-mono">
                                                        {Number(record.netWeightKg).toLocaleString()} KG
                                                    </div>
                                                )}
                                            </td>
                                            <td className="px-5 py-4 whitespace-nowrap">
                                                {record.totalRawInputKg > 0 ? (
                                                    <div className="flex flex-col gap-0.5">
                                                        <span className={`inline-flex items-center w-fit px-2 py-0.5 rounded-md font-mono text-xs font-bold border ${
                                                            record.wastagePct > 0
                                                                ? "bg-destructive/10 text-destructive border-destructive/25"
                                                                : "bg-muted text-muted-foreground border-border"
                                                        }`}>
                                                            {Number(record.wastagePct || 0).toFixed(2)}%
                                                        </span>
                                                        {record.wastageKg > 0 && (
                                                            <span className="text-[11px] font-mono text-muted-foreground">
                                                                {Number(record.wastageKg).toLocaleString(undefined, { maximumFractionDigits: 2 })} KG
                                                            </span>
                                                        )}
                                                    </div>
                                                ) : (
                                                    <span className="text-muted-foreground text-xs">—</span>
                                                )}
                                            </td>
                                            <td className="px-5 py-4 font-medium font-mono text-foreground whitespace-nowrap">
                                                {Number(record.totalCost || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                            </td>
                                            <td className="px-5 py-4 text-center whitespace-nowrap">
                                                {record.settlementStatus === "UNSETTLED" ? (
                                                    <div className="inline-flex flex-col items-center gap-0.5">
                                                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-destructive/10 text-destructive border border-destructive/25">
                                                            <Clock size={11} />
                                                            UNSETTLED
                                                        </span>
                                                        {record.pendingAccrualsCount > 0 && (
                                                            <span className="text-[10px] text-destructive font-medium">
                                                                {record.pendingAccrualsCount} Pending
                                                            </span>
                                                        )}
                                                    </div>
                                                ) : record.settlementStatus === "PARTIAL" ? (
                                                    <div className="inline-flex flex-col items-center gap-0.5">
                                                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/25">
                                                            <AlertTriangle size={11} />
                                                            PARTIAL
                                                        </span>
                                                        {record.pendingAccrualsCount > 0 && (
                                                            <span className="text-[10px] text-amber-500 font-medium">
                                                                {record.pendingAccrualsCount} Pending
                                                            </span>
                                                        )}
                                                    </div>
                                                ) : (
                                                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25">
                                                        <CheckCircle2 size={11} />
                                                        SETTLED
                                                    </span>
                                                )}
                                            </td>
                                            <td className="px-5 py-4 text-center">
                                                <div className="flex items-center justify-center gap-3">
                                                    <button 
                                                        onClick={() => router.push(`/finance/production/execution/${record.id}`)} 
                                                        className="text-primary hover:underline font-semibold text-xs uppercase tracking-wider cursor-pointer"
                                                    >
                                                        View
                                                    </button>
                                                    <button 
                                                        onClick={() => router.push(`/finance/production/execution/${record.id}/edit`)} 
                                                        className="text-amber-600 dark:text-amber-400 hover:underline font-semibold text-xs uppercase tracking-wider cursor-pointer"
                                                    >
                                                        Edit
                                                    </button>
                                                    <button 
                                                        onClick={async () => {
                                                            if(confirm('Are you sure you want to delete this production record? This will revert stock and accounts.')) {
                                                                const res = await authenticatedFetch(`/api/finance/production/execution/${record.id}`, { method: 'DELETE' });
                                                                if (res.ok) fetchRecords();
                                                                else alert('Failed to delete.');
                                                            }
                                                        }}
                                                        className="text-destructive hover:underline font-semibold text-xs uppercase tracking-wider cursor-pointer"
                                                    >
                                                        Delete
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                                <tfoot className="bg-muted/50 border-t-2 border-border font-bold text-foreground">
                                    <tr>
                                        <td colSpan={4} className="px-5 py-4 whitespace-nowrap text-xs uppercase tracking-wider">
                                            Total ({filteredTotals.count} Record{filteredTotals.count === 1 ? "" : "s"})
                                        </td>
                                        <td className="px-5 py-4 whitespace-nowrap font-mono">
                                            <div className="text-foreground font-black">
                                                {filteredTotals.totalNetKg.toLocaleString(undefined, { maximumFractionDigits: 2 })}{" "}
                                                <span className="text-xs font-semibold text-muted-foreground font-sans">KG Net</span>
                                            </div>
                                            {filteredTotals.totalPcs > 0 && (
                                                <div className="text-[11px] text-emerald-600 dark:text-emerald-400 font-bold">
                                                    + {filteredTotals.totalPcs.toLocaleString()} PCS
                                                </div>
                                            )}
                                        </td>
                                        <td className="px-5 py-4 whitespace-nowrap font-mono">
                                            <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-bold bg-destructive/10 text-destructive border border-destructive/25">
                                                {filteredTotals.avgWastagePct.toFixed(2)}%
                                            </span>
                                            <div className="text-[11px] text-muted-foreground mt-0.5">
                                                {filteredTotals.totalWastageKg.toLocaleString(undefined, { maximumFractionDigits: 2 })} KG
                                            </div>
                                        </td>
                                        <td className="px-5 py-4 whitespace-nowrap font-mono font-black text-emerald-600 dark:text-emerald-400">
                                            {filteredTotals.totalCost.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                        </td>
                                        <td colSpan={2} className="px-5 py-4 text-right text-[11px] text-muted-foreground font-medium">
                                            Filtered Totals
                                        </td>
                                    </tr>
                                </tfoot>
                            </table>
                        </div>
                    )}
                </div>
            </div>
        </MainLayout>
    );
}
