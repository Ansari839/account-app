"use client";

import React, { useState, useEffect, useMemo } from "react";
import MainLayout from "@/components/MainLayout";
import { useRouter } from "next/navigation";
import { authenticatedFetch } from "@/lib/api-client";
import { Hammer, Plus, Search, Loader2, X, Filter, Tag, Hash, Calendar, ArrowUp, ArrowDown, CheckCircle2, Clock, AlertTriangle, Layers } from "lucide-react";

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

    // Unique HS Codes for dropdown filter
    const uniqueHsCodes = useMemo(() => {
        const set = new Set<string>();
        records.forEach((r) => {
            const hs = r.outputProduct?.hsCode?.trim();
            if (hs) set.add(hs);
        });
        return Array.from(set).sort();
    }, [records]);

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
            <div className="w-full max-w-[98%] 2xl:max-w-[1700px] mx-auto px-2 sm:px-4 space-y-6 animate-in fade-in duration-500">
                
                {/* Header */}
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-white dark:bg-slate-900 p-6 rounded-[2rem] border border-slate-200 dark:border-slate-800 shadow-sm">
                    <div>
                        <h1 className="text-3xl font-black tracking-tight text-slate-900 dark:text-white flex items-center gap-3">
                            <Hammer className="w-8 h-8 text-indigo-500" />
                            Production Execution
                        </h1>
                        <p className="text-slate-500 mt-1 font-medium">Record daily manufacturing output and consume raw materials.</p>
                    </div>
                    <button 
                        onClick={() => router.push('/finance/production/execution/new')}
                        className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-3 rounded-xl font-bold transition-all shadow-lg shadow-indigo-500/30 hover:shadow-indigo-500/50 hover:-translate-y-0.5"
                    >
                        <Plus size={20} />
                        Record Production
                    </button>
                </div>

                {/* Search & Filter Bar */}
                <div className="bg-white dark:bg-slate-900 rounded-[2rem] border border-slate-200 dark:border-slate-800 p-4 sm:p-5 shadow-sm space-y-3">
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
                        {/* Global Search */}
                        <div className="md:col-span-5 relative">
                            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <input
                                type="text"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder="Search product, HS code, File / Batch #, bales..."
                                className="w-full pl-10 pr-9 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-sm text-slate-800 dark:text-slate-100 placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500 transition-all"
                            />
                            {searchQuery && (
                                <button
                                    onClick={() => setSearchQuery("")}
                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                                    title="Clear search"
                                >
                                    <X size={15} />
                                </button>
                            )}
                        </div>

                        {/* HS Code Filter */}
                        <div className="md:col-span-2 relative">
                            <Hash className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <select
                                value={hsCodeFilter}
                                onChange={(e) => setHsCodeFilter(e.target.value)}
                                className="w-full pl-8 pr-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500"
                            >
                                <option value="ALL">All HS Codes</option>
                                {uniqueHsCodes.map((hs) => (
                                    <option key={hs} value={hs}>HS: {hs}</option>
                                ))}
                                <option value="MISSING">No HS Code</option>
                            </select>
                        </div>

                        {/* Stage Filter */}
                        <div className="md:col-span-2 relative">
                            <Filter className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <select
                                value={stageFilter}
                                onChange={(e) => setStageFilter(e.target.value)}
                                className="w-full pl-8 pr-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500"
                            >
                                <option value="ALL">All Stages</option>
                                <option value="FINISH">Finished</option>
                                <option value="GREY">Grey WIP</option>
                            </select>
                        </div>

                        {/* Date From / To */}
                        <div className="md:col-span-3 flex items-center gap-2">
                            <div className="relative flex-1">
                                <Calendar className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                <input
                                    type="date"
                                    value={dateFrom}
                                    onChange={(e) => setDateFrom(e.target.value)}
                                    title="From Date"
                                    className="w-full pl-8 pr-2 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 outline-none focus:ring-2 focus:ring-indigo-500/50"
                                />
                            </div>
                            <span className="text-slate-400 text-xs font-bold">–</span>
                            <div className="relative flex-1">
                                <input
                                    type="date"
                                    value={dateTo}
                                    onChange={(e) => setDateTo(e.target.value)}
                                    title="To Date"
                                    className="w-full px-2.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 outline-none focus:ring-2 focus:ring-indigo-500/50"
                                />
                            </div>
                        </div>
                    </div>

                    {/* Settlement Status Filter Pills + Active Filter Summary & Date Sort Toggle */}
                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800/80">
                        <div className="flex flex-wrap items-center gap-2">
                            <button
                                type="button"
                                onClick={() => setSettlementFilter("ALL")}
                                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all border ${
                                    settlementFilter === "ALL"
                                        ? "bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white shadow-sm"
                                        : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-700"
                                }`}
                            >
                                <Layers size={12} />
                                <span>All ({settlementCounts.all})</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => setSettlementFilter("UNSETTLED")}
                                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all border ${
                                    settlementFilter === "UNSETTLED"
                                        ? "bg-rose-600 text-white border-rose-600 shadow-sm"
                                        : "bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-500/25 hover:bg-rose-100 dark:hover:bg-rose-500/20"
                                }`}
                            >
                                <Clock size={12} />
                                <span>Unsettled ({settlementCounts.unsettled})</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => setSettlementFilter("PARTIAL")}
                                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all border ${
                                    settlementFilter === "PARTIAL"
                                        ? "bg-amber-600 text-white border-amber-600 shadow-sm"
                                        : "bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-500/25 hover:bg-amber-100 dark:hover:bg-amber-500/20"
                                }`}
                            >
                                <AlertTriangle size={12} />
                                <span>Partial ({settlementCounts.partial})</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => setSettlementFilter("SETTLED")}
                                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all border ${
                                    settlementFilter === "SETTLED"
                                        ? "bg-emerald-600 text-white border-emerald-600 shadow-sm"
                                        : "bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/25 hover:bg-emerald-100 dark:hover:bg-emerald-500/20"
                                }`}
                            >
                                <CheckCircle2 size={12} />
                                <span>Settled ({settlementCounts.settled})</span>
                            </button>
                        </div>

                        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                            <span>
                                Showing <strong className="text-slate-800 dark:text-slate-200">{filteredRecords.length}</strong> of{" "}
                                <strong className="text-slate-800 dark:text-slate-200">{records.length}</strong>
                            </span>
                            <button
                                onClick={() => setDateSort((prev) => (prev === "desc" ? "asc" : "desc"))}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold transition-colors"
                                title="Toggle Date Sort Order"
                            >
                                {dateSort === "desc" ? <ArrowDown size={13} className="text-indigo-500" /> : <ArrowUp size={13} className="text-indigo-500" />}
                                <span>Date: {dateSort === "desc" ? "Newest (DESC)" : "Oldest (ASC)"}</span>
                            </button>
                            {hasActiveFilters && (
                                <button
                                    onClick={clearFilters}
                                    className="inline-flex items-center gap-1 text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 font-semibold"
                                >
                                    <X size={13} /> Clear Filters
                                </button>
                            )}
                        </div>
                    </div>
                </div>

                {/* Content */}
                <div className="bg-white dark:bg-slate-900 rounded-[2rem] border border-slate-200 dark:border-slate-800 p-6 shadow-sm min-h-[400px]">
                    {loading ? (
                        <div className="flex justify-center py-20">
                            <Loader2 className="w-10 h-10 text-indigo-500 animate-spin" />
                        </div>
                    ) : records.length === 0 ? (
                        <div className="text-center py-20">
                            <div className="w-20 h-20 bg-slate-100 dark:bg-slate-800 rounded-full flex items-center justify-center mx-auto mb-4">
                                <Hammer className="w-10 h-10 text-slate-400" />
                            </div>
                            <h3 className="text-xl font-bold text-slate-900 dark:text-white mb-2">No Production Records</h3>
                            <p className="text-slate-500 max-w-md mx-auto">Start recording your production to track raw material consumption and finished goods inventory.</p>
                        </div>
                    ) : filteredRecords.length === 0 ? (
                        <div className="text-center py-16">
                            <div className="w-16 h-16 bg-slate-100 dark:bg-slate-800 rounded-full flex items-center justify-center mx-auto mb-4">
                                <Search className="w-8 h-8 text-slate-400" />
                            </div>
                            <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-1">No Matching Records</h3>
                            <p className="text-slate-500 text-sm mb-4">Try adjusting your search or filter criteria.</p>
                            <button
                                onClick={clearFilters}
                                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 font-bold text-xs hover:bg-indigo-100 dark:hover:bg-indigo-900/60 transition-colors"
                            >
                                <X size={14} /> Reset Filters
                            </button>
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm text-slate-500 dark:text-slate-400">
                                <thead className="text-xs text-slate-700 uppercase bg-slate-50 dark:bg-slate-800 dark:text-slate-300">
                                    <tr>
                                        <th scope="col" className="px-5 py-4 rounded-tl-xl">
                                            <button
                                                type="button"
                                                onClick={() => setDateSort((prev) => (prev === "desc" ? "asc" : "desc"))}
                                                className="inline-flex items-center gap-1.5 uppercase hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors cursor-pointer"
                                                title={`Sort by Date (${dateSort === "desc" ? "currently DESC, click for ASC" : "currently ASC, click for DESC"})`}
                                            >
                                                <span>Date</span>
                                                {dateSort === "desc" ? (
                                                    <ArrowDown size={13} className="text-indigo-500" />
                                                ) : (
                                                    <ArrowUp size={13} className="text-indigo-500" />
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
                                <tbody>
                                    {filteredRecords.map((record) => (
                                        <tr key={record.id} className="bg-white dark:bg-slate-900 border-b dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                                            <td className="px-5 py-4 font-medium text-slate-900 dark:text-white whitespace-nowrap">
                                                {new Date(record.date).toLocaleDateString()}
                                            </td>
                                            <td className="px-5 py-4">
                                                <div className="flex flex-col gap-1">
                                                    {record.lotNumber ? (
                                                        <span className="inline-flex items-center gap-1 w-fit px-2.5 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800/70 text-indigo-700 dark:text-indigo-300 font-bold text-xs">
                                                            <Tag size={11} />
                                                            {record.lotNumber}
                                                        </span>
                                                    ) : (
                                                        <span className="text-xs text-slate-400 italic">—</span>
                                                    )}
                                                    <div className="flex items-center gap-1.5 flex-wrap">
                                                        {record.cleanBatchNo && (
                                                            <span className="text-[11px] font-mono text-slate-400 dark:text-slate-500">
                                                                {record.cleanBatchNo}
                                                            </span>
                                                        )}
                                                        {record.balesCount && (
                                                            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                                                                {record.balesCount}
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-5 py-4">
                                                <div className="flex flex-col gap-0.5">
                                                    <span className="font-bold text-indigo-600 dark:text-indigo-400">
                                                        {record.outputProduct?.name}
                                                    </span>
                                                    <div className="flex items-center gap-2 text-[11px] text-slate-400">
                                                        {record.outputProduct?.code && (
                                                            <span className="font-mono">{record.outputProduct.code}</span>
                                                        )}
                                                        {record.outputStage && (
                                                            <span className={`px-1.5 py-0.2 rounded font-semibold uppercase text-[10px] ${
                                                                record.outputStage === "GREY"
                                                                    ? "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300"
                                                                    : "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300"
                                                            }`}>
                                                                {record.outputStage}
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-5 py-4 whitespace-nowrap">
                                                {record.outputProduct?.hsCode ? (
                                                    <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-xs font-semibold text-slate-700 dark:text-slate-200">
                                                        {record.outputProduct.hsCode}
                                                    </span>
                                                ) : (
                                                    <span className="text-slate-400 text-xs">—</span>
                                                )}
                                            </td>
                                            <td className="px-5 py-4 font-medium whitespace-nowrap">
                                                <div className="text-slate-900 dark:text-slate-100 font-semibold font-mono">
                                                    {Number(record.outputQuantity).toLocaleString()}
                                                    {record.outputUom && (
                                                        <span className="text-xs text-slate-400 ml-1 font-sans">{record.outputUom}</span>
                                                    )}
                                                </div>
                                                {record.netWeightKg && record.outputUom !== "KG" && (
                                                    <div className="text-[11px] text-slate-400 font-mono">
                                                        {Number(record.netWeightKg).toLocaleString()} KG
                                                    </div>
                                                )}
                                            </td>
                                            <td className="px-5 py-4 whitespace-nowrap">
                                                {record.totalRawInputKg > 0 ? (
                                                    <div className="flex flex-col gap-0.5">
                                                        <span className={`inline-flex items-center w-fit px-2 py-0.5 rounded-md font-mono text-xs font-bold border ${
                                                            record.wastagePct > 0
                                                                ? "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/25"
                                                                : "bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700"
                                                        }`}>
                                                            {Number(record.wastagePct || 0).toFixed(2)}%
                                                        </span>
                                                        {record.wastageKg > 0 && (
                                                            <span className="text-[11px] font-mono text-slate-400">
                                                                {Number(record.wastageKg).toLocaleString(undefined, { maximumFractionDigits: 2 })} KG
                                                            </span>
                                                        )}
                                                    </div>
                                                ) : (
                                                    <span className="text-slate-400 text-xs">—</span>
                                                )}
                                            </td>
                                            <td className="px-5 py-4 font-medium whitespace-nowrap">
                                                {Number(record.totalCost || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                            </td>
                                            <td className="px-5 py-4 text-center whitespace-nowrap">
                                                {record.settlementStatus === "UNSETTLED" ? (
                                                    <div className="inline-flex flex-col items-center gap-0.5">
                                                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-300 border border-rose-200 dark:border-rose-500/30">
                                                            <Clock size={11} />
                                                            UNSETTLED
                                                        </span>
                                                        {record.pendingAccrualsCount > 0 && (
                                                            <span className="text-[10px] text-rose-400 font-medium">
                                                                {record.pendingAccrualsCount} Pending
                                                            </span>
                                                        )}
                                                    </div>
                                                ) : record.settlementStatus === "PARTIAL" ? (
                                                    <div className="inline-flex flex-col items-center gap-0.5">
                                                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300 border border-amber-200 dark:border-amber-500/30">
                                                            <AlertTriangle size={11} />
                                                            PARTIAL
                                                        </span>
                                                        {record.pendingAccrualsCount > 0 && (
                                                            <span className="text-[10px] text-amber-400 font-medium">
                                                                {record.pendingAccrualsCount} Pending
                                                            </span>
                                                        )}
                                                    </div>
                                                ) : (
                                                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30">
                                                        <CheckCircle2 size={11} />
                                                        SETTLED
                                                    </span>
                                                )}
                                            </td>
                                            <td className="px-5 py-4 text-center">
                                                <div className="flex items-center justify-center gap-3">
                                                    <button 
                                                        onClick={() => router.push(`/finance/production/execution/${record.id}`)} 
                                                        className="text-blue-500 hover:text-blue-700 font-semibold text-xs uppercase tracking-wider"
                                                    >
                                                        View
                                                    </button>
                                                    <button 
                                                        onClick={() => router.push(`/finance/production/execution/${record.id}/edit`)} 
                                                        className="text-amber-500 hover:text-amber-700 font-semibold text-xs uppercase tracking-wider"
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
                                                        className="text-red-500 hover:text-red-700 font-semibold text-xs uppercase tracking-wider"
                                                    >
                                                        Delete
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                                <tfoot className="bg-slate-100/90 dark:bg-slate-800/80 border-t-2 border-slate-200 dark:border-slate-700 font-bold text-slate-800 dark:text-slate-100">
                                    <tr>
                                        <td colSpan={4} className="px-5 py-4 whitespace-nowrap text-xs uppercase tracking-wider">
                                            Total ({filteredTotals.count} Record{filteredTotals.count === 1 ? "" : "s"})
                                        </td>
                                        <td className="px-5 py-4 whitespace-nowrap font-mono">
                                            <div className="text-slate-900 dark:text-white font-black">
                                                {filteredTotals.totalNetKg.toLocaleString(undefined, { maximumFractionDigits: 2 })}{" "}
                                                <span className="text-xs font-semibold text-slate-400 font-sans">KG Net</span>
                                            </div>
                                            {filteredTotals.totalPcs > 0 && (
                                                <div className="text-[11px] text-emerald-600 dark:text-emerald-400 font-bold">
                                                    + {filteredTotals.totalPcs.toLocaleString()} PCS
                                                </div>
                                            )}
                                        </td>
                                        <td className="px-5 py-4 whitespace-nowrap font-mono">
                                            <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-bold bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/25">
                                                {filteredTotals.avgWastagePct.toFixed(2)}%
                                            </span>
                                            <div className="text-[11px] text-slate-400 mt-0.5">
                                                {filteredTotals.totalWastageKg.toLocaleString(undefined, { maximumFractionDigits: 2 })} KG
                                            </div>
                                        </td>
                                        <td className="px-5 py-4 whitespace-nowrap font-mono font-black text-emerald-600 dark:text-emerald-400">
                                            {filteredTotals.totalCost.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                        </td>
                                        <td colSpan={2} className="px-5 py-4 text-right text-[11px] text-slate-400 font-medium">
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
