"use client";

import React, { useEffect, useMemo, useState } from "react";
import MainLayout from "@/components/MainLayout";
import { authenticatedFetch } from "@/lib/api-client";
import { useNotifications } from "@/context/NotificationContext";
import {
    ShieldCheck, Plus, Search, Edit2, Trash2, X, FileCheck2,
    Layers, Percent, Hash, Calculator, CheckCircle2, AlertTriangle, Loader2
} from "lucide-react";
import { cn } from "@/lib/utils";

interface CardItemInput {
    inputHsCode: string;
    inputDescription: string;
    inputUom: string;
    perUnitWeightKg: number | string;
    sharePercent: number | string;
    wastageKg: number | string;
    wastagePercent: number | string;
    category: string;
}

interface EfsCard {
    id: string;
    certificateNo: string;
    licenceNo?: string | null;
    issueDate?: string | null;
    outputHsCode: string;
    outputDescription: string;
    outputUom: string;
    outputQty: number;
    status: string;
    remarks?: string | null;
    items: CardItemInput[];
}

const emptyItem = (): CardItemInput => ({
    inputHsCode: "",
    inputDescription: "",
    inputUom: "KG",
    perUnitWeightKg: 1,
    sharePercent: 100,
    wastageKg: 0.111,
    wastagePercent: 10,
    category: "Import"
});

export default function EfsAnalysisCardsPage() {
    const { showNotification } = useNotifications();
    const [cards, setCards] = useState<EfsCard[]>([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState("");
    const [hsFilter, setHsFilter] = useState("ALL");
    const [simQty, setSimQty] = useState<number>(1000);

    // Modal state
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingId, setEditingId] = useState<string | null>(null);
    const [saving, setSaving] = useState(false);
    const [form, setForm] = useState({
        certificateNo: "",
        licenceNo: "EFS-KEXP-0270628-290-19-10-2023",
        issueDate: new Date().toISOString().split("T")[0],
        outputHsCode: "",
        outputDescription: "",
        outputUom: "KG",
        outputQty: 1,
        status: "APPROVED",
        remarks: "",
        items: [emptyItem()] as CardItemInput[]
    });

    const fetchCards = async () => {
        setLoading(true);
        try {
            const res = await authenticatedFetch("/api/finance/production/efs-cards");
            const json = await res.json();
            if (json.success) {
                setCards(json.data || []);
            } else {
                showNotification("error", json.error || "Failed to load EFS Analysis Cards");
            }
        } catch (err: any) {
            showNotification("error", err.message || "Network error loading EFS cards");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchCards();
    }, []);

    const uniqueOutputHsCodes = useMemo(() => {
        return Array.from(new Set(cards.map((c) => c.outputHsCode))).sort();
    }, [cards]);

    const getCardSeq = (certNo: string) => {
        const m = certNo.match(/-\s*(\d+)\s*-/);
        return m ? parseInt(m[1], 10) : Number.MAX_SAFE_INTEGER;
    };

    const filteredCards = useMemo(() => {
        const q = search.trim().toLowerCase();
        return cards
            .filter((c) => {
                if (hsFilter !== "ALL" && c.outputHsCode !== hsFilter) return false;
                if (!q) return true;
                const hitHeader =
                    c.certificateNo.toLowerCase().includes(q) ||
                    c.outputHsCode.toLowerCase().includes(q) ||
                    c.outputDescription.toLowerCase().includes(q);
                const hitItem = c.items.some(
                    (it) =>
                        it.inputHsCode.toLowerCase().includes(q) ||
                        it.inputDescription.toLowerCase().includes(q)
                );
                return hitHeader || hitItem;
            })
            .sort((a, b) => {
                const seqA = getCardSeq(a.certificateNo);
                const seqB = getCardSeq(b.certificateNo);
                if (seqA !== seqB) return seqA - seqB;
                return a.certificateNo.localeCompare(b.certificateNo, undefined, { numeric: true });
            });
    }, [cards, search, hsFilter]);

    const stats = useMemo(() => {
        const approved = cards.filter((c) => c.status === "APPROVED").length;
        const multiYarn = cards.filter((c) => c.items.length > 1).length;
        const allWastages = cards.flatMap((c) => c.items.map((i) => Number(i.wastagePercent || 0)));
        const avgWastage = allWastages.length > 0 ? allWastages.reduce((a, b) => a + b, 0) / allWastages.length : 0;
        return {
            total: cards.length,
            approved,
            uniqueHs: uniqueOutputHsCodes.length,
            multiYarn,
            avgWastage
        };
    }, [cards, uniqueOutputHsCodes]);

    const openCreateModal = () => {
        setEditingId(null);
        setForm({
            certificateNo: "",
            licenceNo: "EFS-KEXP-0270628-290-19-10-2023",
            issueDate: new Date().toISOString().split("T")[0],
            outputHsCode: "",
            outputDescription: "",
            outputUom: "KG",
            outputQty: 1,
            status: "APPROVED",
            remarks: "",
            items: [emptyItem()]
        });
        setIsModalOpen(true);
    };

    const openEditModal = (card: EfsCard) => {
        setEditingId(card.id);
        setForm({
            certificateNo: card.certificateNo,
            licenceNo: card.licenceNo || "",
            issueDate: card.issueDate || "",
            outputHsCode: card.outputHsCode,
            outputDescription: card.outputDescription,
            outputUom: card.outputUom || "KG",
            outputQty: Number(card.outputQty || 1),
            status: card.status || "APPROVED",
            remarks: card.remarks || "",
            items: card.items.map((it) => ({
                inputHsCode: it.inputHsCode,
                inputDescription: it.inputDescription,
                inputUom: it.inputUom || "KG",
                perUnitWeightKg: Number(it.perUnitWeightKg),
                sharePercent: Number(it.sharePercent),
                wastageKg: Number(it.wastageKg),
                wastagePercent: Number(it.wastagePercent),
                category: it.category || "Import"
            }))
        });
        setIsModalOpen(true);
    };

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);
        try {
            const url = editingId
                ? `/api/finance/production/efs-cards/${editingId}`
                : "/api/finance/production/efs-cards";
            const method = editingId ? "PUT" : "POST";
            const res = await authenticatedFetch(url, {
                method,
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(form)
            });
            const json = await res.json();
            if (json.success) {
                showNotification("success", editingId ? "EFS Analysis Card updated!" : "EFS Analysis Card created!");
                setIsModalOpen(false);
                fetchCards();
            } else {
                showNotification("error", json.error || "Failed to save EFS Card");
            }
        } catch (err: any) {
            showNotification("error", err.message || "Error saving card");
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async (card: EfsCard) => {
        if (!confirm(`Delete EFS Analysis Card ${card.certificateNo}?`)) return;
        try {
            const res = await authenticatedFetch(`/api/finance/production/efs-cards/${card.id}`, {
                method: "DELETE"
            });
            const json = await res.json();
            if (json.success) {
                showNotification("success", "EFS Analysis Card deleted.");
                fetchCards();
            } else {
                showNotification("error", json.error || "Failed to delete");
            }
        } catch (err: any) {
            showNotification("error", err.message || "Delete failed");
        }
    };

    return (
        <MainLayout>
            <div className="w-full max-w-[1600px] mx-auto space-y-6 pb-24 animate-in fade-in duration-500">
                {/* Header */}
                <div className="bg-gradient-to-br from-card via-card to-primary/[0.08] rounded-2xl p-6 sm:p-8 border border-primary/20 shadow-sm flex flex-col md:flex-row justify-between md:items-center gap-4">
                    <div>
                        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary mb-2">
                            <ShieldCheck className="size-4" />
                            <span>Pakistan Customs • Rule 355 / Appendix III</span>
                        </div>
                        <h1 className="text-2xl sm:text-3xl font-black text-foreground tracking-tight">
                            EFS Analysis Certificates &amp; Consumption Cards
                        </h1>
                        <p className="text-xs sm:text-sm text-muted-foreground mt-1">
                            Approved Input-Output Ratios (IOR), multi-yarn blend combinations, and allowed wastage % per Export HS Code.
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={openCreateModal}
                        className="px-5 py-3 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground font-bold text-sm shadow-sm flex items-center gap-2 transition-all active:scale-[0.98] cursor-pointer shrink-0"
                    >
                        <Plus className="size-4" />
                        <span>Add EFS Card</span>
                    </button>
                </div>

                {/* KPI Strip */}
                <div className="grid grid-cols-1 min-[480px]:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="group bg-gradient-to-br from-card via-card to-primary/[0.06] border border-primary/20 hover:border-primary/40 hover:shadow-md rounded-2xl p-5 shadow-sm transition-all">
                        <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Approved Cards</span>
                            <span className="size-10 rounded-xl bg-primary/10 text-primary border border-primary/20 flex items-center justify-center transition-transform duration-300 group-hover:scale-110 group-hover:rotate-3">
                                <ShieldCheck className="size-5" />
                            </span>
                        </div>
                        <div className="mt-3 flex items-baseline gap-2">
                            <span className="text-2xl font-black font-mono text-foreground">{stats.approved}</span>
                            <span className="text-xs font-semibold text-muted-foreground">of {stats.total} Certificates</span>
                        </div>
                    </div>

                    <div className="group bg-gradient-to-br from-card via-card to-sky-500/[0.06] border border-sky-500/20 hover:border-sky-500/40 hover:shadow-md rounded-2xl p-5 shadow-sm transition-all">
                        <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Export HS Codes</span>
                            <span className="size-10 rounded-xl bg-sky-500/10 text-sky-600 dark:text-sky-400 border border-sky-500/20 flex items-center justify-center transition-transform duration-300 group-hover:scale-110 group-hover:rotate-3">
                                <Hash className="size-5" />
                            </span>
                        </div>
                        <div className="mt-3 flex items-baseline gap-2">
                            <span className="text-2xl font-black font-mono text-sky-600 dark:text-sky-400">{stats.uniqueHs}</span>
                            <span className="text-xs font-semibold text-muted-foreground">Unique HS Headings</span>
                        </div>
                    </div>

                    <div className="group bg-gradient-to-br from-card via-card to-emerald-500/[0.06] border border-emerald-500/20 hover:border-emerald-500/40 hover:shadow-md rounded-2xl p-5 shadow-sm transition-all">
                        <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Multi-Yarn Blends</span>
                            <span className="size-10 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 flex items-center justify-center transition-transform duration-300 group-hover:scale-110 group-hover:rotate-3">
                                <Layers className="size-5" />
                            </span>
                        </div>
                        <div className="mt-3 flex items-baseline gap-2">
                            <span className="text-2xl font-black font-mono text-emerald-600 dark:text-emerald-400">{stats.multiYarn}</span>
                            <span className="text-xs font-semibold text-muted-foreground">Combined Recipes</span>
                        </div>
                    </div>

                    <div className="group bg-gradient-to-br from-card via-card to-amber-500/[0.06] border border-amber-500/20 hover:border-amber-500/40 hover:shadow-md rounded-2xl p-5 shadow-sm transition-all">
                        <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Avg Allowed Wastage</span>
                            <span className="size-10 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 flex items-center justify-center transition-transform duration-300 group-hover:scale-110 group-hover:rotate-3">
                                <Percent className="size-5" />
                            </span>
                        </div>
                        <div className="mt-3 flex items-baseline gap-2">
                            <span className="text-2xl font-black font-mono text-amber-600 dark:text-amber-400">{stats.avgWastage.toFixed(2)}%</span>
                            <span className="text-xs font-semibold text-muted-foreground">IOCO Approved</span>
                        </div>
                    </div>
                </div>

                {/* Filter & Live Calculator Bar */}
                <div className="bg-card border border-primary/20 rounded-2xl p-4 sm:p-5 shadow-sm flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 flex-1">
                        <div className="relative flex-1 max-w-md">
                            <Search className="size-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2" />
                            <input
                                type="text"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Search Certificate #, Export HS, Input Yarn HS, Fabric..."
                                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-border bg-background text-xs sm:text-sm text-foreground outline-none focus:ring-2 focus:ring-primary/30"
                            />
                        </div>
                        <select
                            value={hsFilter}
                            onChange={(e) => setHsFilter(e.target.value)}
                            className="px-3 py-2.5 rounded-xl border border-border bg-background text-xs sm:text-sm font-bold text-foreground outline-none focus:ring-2 focus:ring-primary/30"
                        >
                            <option value="ALL">All Export HS Codes ({uniqueOutputHsCodes.length})</option>
                            {uniqueOutputHsCodes.map((hs) => (
                                <option key={hs} value={hs}>
                                    HS {hs} ({cards.filter((c) => c.outputHsCode === hs).length} card{cards.filter((c) => c.outputHsCode === hs).length > 1 ? "s" : ""})
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="flex items-center gap-2 bg-primary/[0.06] border border-primary/20 px-3.5 py-2 rounded-xl">
                        <Calculator className="size-4 text-primary shrink-0" />
                        <span className="text-xs font-bold text-muted-foreground whitespace-nowrap">Simulate Output:</span>
                        <input
                            type="number"
                            value={simQty}
                            min={1}
                            onChange={(e) => setSimQty(Number(e.target.value) || 0)}
                            className="w-24 px-2 py-1 rounded-lg border border-border bg-background text-xs font-mono font-black text-right text-foreground outline-none"
                        />
                        <span className="text-xs font-bold text-primary">Units / KG</span>
                    </div>
                </div>

                {/* List View Table */}
                {loading ? (
                    <div className="py-20 flex justify-center">
                        <Loader2 className="size-10 text-primary animate-spin" />
                    </div>
                ) : filteredCards.length === 0 ? (
                    <div className="bg-card border border-border rounded-2xl p-12 text-center space-y-2">
                        <FileCheck2 className="size-10 text-muted-foreground mx-auto opacity-50" />
                        <p className="text-sm font-bold text-foreground">No EFS Analysis Cards Found</p>
                        <p className="text-xs text-muted-foreground">Try clearing your search or add a new Analysis Certificate.</p>
                    </div>
                ) : (
                    <div className="bg-card border border-primary/20 rounded-2xl shadow-sm overflow-hidden">
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs min-w-[1050px]">
                                <thead className="border-b border-primary/25 bg-primary/[0.09] text-[11px] font-bold uppercase tracking-wider text-foreground">
                                    <tr>
                                        <th className="px-4 py-4 w-12 text-center whitespace-nowrap">#</th>
                                        <th className="px-4 py-4 whitespace-nowrap">Card # (Certificate No)</th>
                                        <th className="px-4 py-4">Export HS &amp; Output Item</th>
                                        <th className="px-4 py-4">Input Yarn Combination &amp; Allowed Wastage</th>
                                        <th className="px-4 py-4 text-right whitespace-nowrap">For {simQty.toLocaleString()} Output</th>
                                        <th className="px-4 py-4 text-center whitespace-nowrap">Status</th>
                                        <th className="px-4 py-4 text-center whitespace-nowrap">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-border/60">
                                    {filteredCards.map((card, rowIdx) => {
                                        const isApproved = card.status === "APPROVED";
                                        const totalGrossSim = card.items.reduce(
                                            (s, it) => s + simQty * (Number(it.perUnitWeightKg || 0) + Number(it.wastageKg || 0)),
                                            0
                                        );
                                        return (
                                            <tr key={card.id} className="hover:bg-primary/[0.04] transition-colors align-top">
                                                {/* Serial # */}
                                                <td className="px-4 py-4 text-center font-mono font-bold text-muted-foreground whitespace-nowrap">
                                                    {rowIdx + 1}
                                                </td>
                                                {/* Bold Card No */}
                                                <td className="px-4 py-4 whitespace-nowrap">
                                                    <div className="inline-block px-2.5 py-1 rounded-lg bg-primary/[0.07] border border-primary/20 font-mono text-sm font-black text-primary tracking-tight">
                                                        {card.certificateNo}
                                                    </div>
                                                    {card.issueDate && (
                                                        <div className="text-[11px] font-mono text-muted-foreground mt-1.5 pl-0.5">
                                                            Date: {card.issueDate}
                                                        </div>
                                                    )}
                                                </td>

                                                {/* Export HS & Output Description */}
                                                <td className="px-4 py-4">
                                                    <div className="flex items-center gap-2 flex-wrap">
                                                        <span className="px-2 py-0.5 rounded-md bg-primary/10 text-primary border border-primary/25 font-mono text-xs font-black">
                                                            HS {card.outputHsCode}
                                                        </span>
                                                        <span className="text-[11px] font-mono text-muted-foreground">
                                                            Base: {Number(card.outputQty)} {card.outputUom}
                                                        </span>
                                                    </div>
                                                    <div className="font-bold text-foreground text-xs sm:text-sm mt-1">
                                                        {card.outputDescription}
                                                    </div>
                                                </td>

                                                {/* Input Yarn Combination */}
                                                <td className="px-4 py-4">
                                                    <div className="space-y-1.5">
                                                        {card.items.map((it, idx) => (
                                                            <div
                                                                key={idx}
                                                                className="flex flex-wrap xl:flex-nowrap items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-primary/[0.04] border border-primary/15 text-[11px]"
                                                            >
                                                                <div className="flex items-center gap-2 min-w-0">
                                                                    <span className="font-mono font-black text-primary shrink-0">{it.inputHsCode}</span>
                                                                    <span className="font-semibold text-foreground truncate">{it.inputDescription}</span>
                                                                </div>
                                                                <div className="flex items-center gap-2 font-mono shrink-0 whitespace-nowrap">
                                                                    <span className="px-1.5 py-0.5 rounded bg-card border border-border font-bold text-foreground">
                                                                        {Number(it.sharePercent).toFixed(1)}%
                                                                    </span>
                                                                    <span className="text-muted-foreground">
                                                                        Net: {Number(it.perUnitWeightKg).toFixed(4)} KG
                                                                    </span>
                                                                    <span className="font-bold text-amber-600 dark:text-amber-400">
                                                                        +{Number(it.wastageKg).toFixed(4)} KG ({Number(it.wastagePercent).toFixed(1)}%)
                                                                    </span>
                                                                </div>
                                                            </div>
                                                        ))}
                                                    </div>
                                                </td>

                                                {/* Simulated Gross Qty */}
                                                <td className="px-4 py-4 text-right whitespace-nowrap">
                                                    <div className="font-mono text-sm font-black text-emerald-600 dark:text-emerald-400">
                                                        {totalGrossSim.toLocaleString(undefined, { maximumFractionDigits: 2 })} KG
                                                    </div>
                                                    {card.items.length > 1 && (
                                                        <div className="text-[10px] font-mono text-muted-foreground mt-1 space-y-0.5">
                                                            {card.items.map((it, idx) => (
                                                                <div key={idx}>
                                                                    {it.inputHsCode}: {(simQty * (Number(it.perUnitWeightKg || 0) + Number(it.wastageKg || 0))).toLocaleString(undefined, { maximumFractionDigits: 1 })} KG
                                                                </div>
                                                            ))}
                                                        </div>
                                                    )}
                                                </td>

                                                {/* Status */}
                                                <td className="px-4 py-4 text-center whitespace-nowrap">
                                                    <span className={cn(
                                                        "inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black uppercase border",
                                                        isApproved
                                                            ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/25"
                                                            : "bg-destructive/10 text-destructive border-destructive/25"
                                                    )}>
                                                        {isApproved ? <CheckCircle2 className="size-3" /> : <AlertTriangle className="size-3" />}
                                                        {card.status}
                                                    </span>
                                                </td>

                                                {/* Actions */}
                                                <td className="px-4 py-4 text-center whitespace-nowrap">
                                                    <div className="flex items-center justify-center gap-1.5">
                                                        <button
                                                            type="button"
                                                            onClick={() => openEditModal(card)}
                                                            className="p-2 rounded-xl bg-muted/50 hover:bg-primary hover:text-primary-foreground text-foreground transition-colors cursor-pointer"
                                                            title="Edit Card"
                                                        >
                                                            <Edit2 className="size-3.5" />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => handleDelete(card)}
                                                            className="p-2 rounded-xl bg-destructive/10 hover:bg-destructive hover:text-destructive-foreground text-destructive transition-colors cursor-pointer"
                                                            title="Delete Card"
                                                        >
                                                            <Trash2 className="size-3.5" />
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}

                {/* Create / Edit Modal */}
                {isModalOpen && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/60 backdrop-blur-sm">
                        <div className="bg-card border border-border rounded-2xl shadow-2xl w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden">
                            <div className="px-6 py-4 border-b border-border flex items-center justify-between bg-muted/20">
                                <div>
                                    <h3 className="text-lg font-black text-foreground">
                                        {editingId ? "Edit EFS Analysis Card" : "New EFS Analysis Card"}
                                    </h3>
                                    <p className="text-xs text-muted-foreground">Define approved Output HS Code, Input Yarn HS Code(s), Share %, and Wastage.</p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setIsModalOpen(false)}
                                    className="p-2 rounded-xl text-muted-foreground hover:text-foreground hover:bg-muted cursor-pointer"
                                >
                                    <X className="size-4" />
                                </button>
                            </div>

                            <form onSubmit={handleSave} className="p-6 overflow-y-auto space-y-5 flex-1">
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                    <div>
                                        <label className="text-xs font-bold text-muted-foreground uppercase">Certificate # *</label>
                                        <input
                                            required
                                            value={form.certificateNo}
                                            onChange={(e) => setForm({ ...form, certificateNo: e.target.value })}
                                            placeholder="KEXP-0270628-..."
                                            className="w-full mt-1 p-2.5 rounded-xl border border-border bg-background text-xs font-mono font-bold text-foreground outline-none"
                                        />
                                    </div>
                                    <div>
                                        <label className="text-xs font-bold text-muted-foreground uppercase">EFS Licence #</label>
                                        <input
                                            value={form.licenceNo}
                                            onChange={(e) => setForm({ ...form, licenceNo: e.target.value })}
                                            className="w-full mt-1 p-2.5 rounded-xl border border-border bg-background text-xs font-mono text-foreground outline-none"
                                        />
                                    </div>
                                    <div>
                                        <label className="text-xs font-bold text-muted-foreground uppercase">Status</label>
                                        <select
                                            value={form.status}
                                            onChange={(e) => setForm({ ...form, status: e.target.value })}
                                            className="w-full mt-1 p-2.5 rounded-xl border border-border bg-background text-xs font-bold text-foreground outline-none"
                                        >
                                            <option value="APPROVED">APPROVED</option>
                                            <option value="REJECTED">REJECTED</option>
                                        </select>
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                                    <div>
                                        <label className="text-xs font-bold text-muted-foreground uppercase">Output HS Code *</label>
                                        <input
                                            required
                                            value={form.outputHsCode}
                                            onChange={(e) => setForm({ ...form, outputHsCode: e.target.value })}
                                            placeholder="6006.3200"
                                            className="w-full mt-1 p-2.5 rounded-xl border border-border bg-background text-xs font-mono font-bold text-foreground outline-none"
                                        />
                                    </div>
                                    <div className="sm:col-span-2">
                                        <label className="text-xs font-bold text-muted-foreground uppercase">Output Item Description *</label>
                                        <input
                                            required
                                            value={form.outputDescription}
                                            onChange={(e) => setForm({ ...form, outputDescription: e.target.value })}
                                            placeholder="100% POLYESTER KNITTED DYED FABRICS"
                                            className="w-full mt-1 p-2.5 rounded-xl border border-border bg-background text-xs font-bold text-foreground outline-none"
                                        />
                                    </div>
                                    <div>
                                        <label className="text-xs font-bold text-muted-foreground uppercase">Output UOM</label>
                                        <select
                                            value={form.outputUom}
                                            onChange={(e) => setForm({ ...form, outputUom: e.target.value })}
                                            className="w-full mt-1 p-2.5 rounded-xl border border-border bg-background text-xs font-bold text-foreground outline-none"
                                        >
                                            <option value="KG">KG</option>
                                            <option value="PCS">PCS</option>
                                        </select>
                                    </div>
                                </div>

                                {/* Input Yarn Rows */}
                                <div className="space-y-3">
                                    <div className="flex items-center justify-between">
                                        <span className="text-xs font-black uppercase tracking-wider text-foreground flex items-center gap-1.5">
                                            <Layers className="size-4 text-primary" />
                                            Input EFS Yarn / Material Combination
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => setForm({ ...form, items: [...form.items, emptyItem()] })}
                                            className="px-3 py-1.5 rounded-lg bg-primary/10 text-primary border border-primary/25 text-xs font-bold hover:bg-primary hover:text-primary-foreground transition-colors cursor-pointer"
                                        >
                                            + Add Input Yarn
                                        </button>
                                    </div>

                                    {form.items.map((it, idx) => (
                                        <div key={idx} className="p-3.5 rounded-xl bg-muted/25 border border-border grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                                            <div className="sm:col-span-2 min-w-0">
                                                <label className="text-[10px] font-bold text-muted-foreground uppercase block">Input HS *</label>
                                                <input
                                                    required
                                                    value={it.inputHsCode}
                                                    onChange={(e) => {
                                                        const next = [...form.items];
                                                        next[idx].inputHsCode = e.target.value;
                                                        setForm({ ...form, items: next });
                                                    }}
                                                    placeholder="5402.4700"
                                                    className="w-full mt-1 p-2 rounded-lg border border-border bg-background text-xs font-mono font-bold text-foreground outline-none"
                                                />
                                            </div>
                                            <div className="sm:col-span-4 min-w-0">
                                                <label className="text-[10px] font-bold text-muted-foreground uppercase block">Yarn Description *</label>
                                                <input
                                                    required
                                                    value={it.inputDescription}
                                                    onChange={(e) => {
                                                        const next = [...form.items];
                                                        next[idx].inputDescription = e.target.value;
                                                        setForm({ ...form, items: next });
                                                    }}
                                                    placeholder="POLYESTER FDY YARN"
                                                    className="w-full mt-1 p-2 rounded-lg border border-border bg-background text-xs text-foreground outline-none"
                                                />
                                            </div>
                                            <div className="sm:col-span-2 min-w-0">
                                                <label className="text-[10px] font-bold text-muted-foreground uppercase block">Share %</label>
                                                <input
                                                    type="number"
                                                    step="any"
                                                    value={it.sharePercent}
                                                    onChange={(e) => {
                                                        const next = [...form.items];
                                                        next[idx].sharePercent = e.target.value;
                                                        setForm({ ...form, items: next });
                                                    }}
                                                    className="w-full mt-1 p-2 rounded-lg border border-border bg-background text-xs font-mono text-right text-foreground outline-none"
                                                />
                                            </div>
                                            <div className="sm:col-span-2 min-w-0">
                                                <label className="text-[10px] font-bold text-muted-foreground uppercase block">Net KG/Unit</label>
                                                <input
                                                    type="number"
                                                    step="any"
                                                    value={it.perUnitWeightKg}
                                                    onChange={(e) => {
                                                        const next = [...form.items];
                                                        next[idx].perUnitWeightKg = e.target.value;
                                                        setForm({ ...form, items: next });
                                                    }}
                                                    className="w-full mt-1 p-2 rounded-lg border border-border bg-background text-xs font-mono text-right text-foreground outline-none"
                                                />
                                            </div>
                                            <div className="sm:col-span-2 min-w-0 flex items-end gap-1.5">
                                                <div className="flex-1 min-w-0">
                                                    <label className="text-[10px] font-bold text-muted-foreground uppercase block">Wastage KG</label>
                                                    <input
                                                        type="number"
                                                        step="any"
                                                        value={it.wastageKg}
                                                        onChange={(e) => {
                                                            const next = [...form.items];
                                                            const wKg = parseFloat(e.target.value) || 0;
                                                            const nKg = parseFloat(String(next[idx].perUnitWeightKg)) || 0;
                                                            next[idx].wastageKg = e.target.value;
                                                            next[idx].wastagePercent = (nKg + wKg) > 0 ? Math.round((wKg / (nKg + wKg)) * 10000) / 100 : 0;
                                                            setForm({ ...form, items: next });
                                                        }}
                                                        className="w-full mt-1 p-2 rounded-lg border border-border bg-background text-xs font-mono text-right text-foreground outline-none"
                                                    />
                                                </div>
                                                {form.items.length > 1 && (
                                                    <button
                                                        type="button"
                                                        onClick={() => setForm({ ...form, items: form.items.filter((_, i) => i !== idx) })}
                                                        className="p-2 rounded-lg text-destructive hover:bg-destructive/10 cursor-pointer shrink-0"
                                                    >
                                                        <Trash2 className="size-3.5" />
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                    ))}
                                </div>

                                <div className="pt-4 border-t border-border flex justify-end gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setIsModalOpen(false)}
                                        className="px-4 py-2.5 rounded-xl border border-border text-xs font-bold text-foreground hover:bg-muted cursor-pointer"
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={saving}
                                        className="px-5 py-2.5 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-bold shadow-sm cursor-pointer disabled:opacity-50"
                                    >
                                        {saving ? "Saving..." : editingId ? "Save Changes" : "Create EFS Card"}
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                )}
            </div>
        </MainLayout>
    );
}
