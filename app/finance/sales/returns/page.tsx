"use client";

import React, { useState, useEffect } from "react";
import MainLayout from "@/components/MainLayout";
import { authenticatedFetch } from "@/lib/api-client";
import DataTable, { Column } from "@/components/DataTable";
import { format } from "date-fns";
import { useRouter } from "next/navigation";
import { Eye, Plus, RotateCcw } from "lucide-react";

export default function SalesReturnsPage() {
    const router = useRouter();
    const [returns, setReturns] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetchReturns();
    }, []);

    const fetchReturns = async () => {
        setLoading(true);
        try {
            const res = await authenticatedFetch("/api/finance/sales/returns");
            const json = await res.json();
            if (json.success) setReturns(json.data);
        } catch (e) {
            console.error(e);
        }
        setLoading(false);
    };

    const columns: Column<any>[] = [
        { header: "Return #", accessor: (row) => <span className="font-mono font-bold text-primary">{row.returnNo}</span> },
        { header: "Date", accessor: (row) => <span className="font-mono text-muted-foreground">{format(new Date(row.date), "dd/MM/yyyy")}</span> },
        { header: "Customer", accessor: (row) => <span className="font-semibold text-foreground">{row.customer?.name}</span> },
        { header: "Ref Invoice", accessor: (row) => <span className="font-mono text-xs text-muted-foreground">{row.invoice?.invoiceNo || "-"}</span> },
        { header: "Amount", accessor: (row) => <span className="font-mono tabular-nums font-bold text-foreground">{Number(row.totalAmount || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span> },
        {
            header: "Actions",
            accessor: (row) => (
                <div className="flex gap-1.5">
                    <button
                        className="p-1.5 text-muted-foreground hover:text-primary hover:bg-primary/10 rounded-lg transition-colors cursor-pointer"
                        onClick={() => router.push(`/finance/sales/returns/${row.id}`)}
                        title="View"
                    >
                        <Eye size={16} />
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
                        <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-destructive">Credit Notes</span>
                        <h1 className="text-2xl sm:text-3xl font-extrabold text-foreground tracking-tight">Sales Returns</h1>
                        <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">Manage customer returns and reversals.</p>
                    </div>
                    <button
                        onClick={() => router.push("/finance/sales/returns/new")}
                        className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-primary hover:bg-primary/90 text-primary-foreground px-5 py-2.5 rounded-xl font-semibold text-sm shadow-sm transition-all cursor-pointer"
                    >
                        <Plus size={16} /> New Return
                    </button>
                </div>

                <DataTable
                    data={returns}
                    columns={columns}
                    isLoading={loading}
                    renderMobileCard={(row) => (
                        <div className="p-4 rounded-xl border border-border bg-card space-y-2.5">
                            <div className="flex items-center justify-between gap-2">
                                <span className="font-mono font-bold text-primary text-sm">{row.returnNo}</span>
                                <span className="font-mono text-xs text-muted-foreground">{format(new Date(row.date), "dd/MM/yyyy")}</span>
                            </div>
                            <p className="font-semibold text-foreground text-sm truncate">{row.customer?.name}</p>
                            <div className="flex items-center justify-between text-xs font-mono">
                                <span className="text-muted-foreground">Inv: {row.invoice?.invoiceNo || "-"}</span>
                                <span className="font-bold text-foreground">{Number(row.totalAmount || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                            </div>
                            <div className="flex justify-end pt-1 border-t border-border/60">
                                <button onClick={() => router.push(`/finance/sales/returns/${row.id}`)} className="p-1.5 text-muted-foreground hover:text-primary rounded-lg"><Eye size={15} /></button>
                            </div>
                        </div>
                    )}
                />
            </div>
        </MainLayout>
    );
}
