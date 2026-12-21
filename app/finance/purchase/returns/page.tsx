
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import MainLayout from "@/components/MainLayout";
import { authenticatedFetch } from "@/lib/api-client";
import { Plus, Search, Eye, Edit, Trash2 } from "lucide-react";
import debounce from "lodash/debounce";
import DataTable, { Column } from "@/components/DataTable";

export default function PurchaseReturnsPage() {
    const router = useRouter();
    const [returns, setReturns] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState("");
    const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 1 });

    const fetchReturns = async () => {
        setLoading(true);
        try {
            const params = new URLSearchParams({
                page: pagination.page.toString(),
                limit: pagination.limit.toString(),
                search
            });
            const res = await authenticatedFetch(`/api/finance/purchase/returns?${params}`);
            const json = await res.json();
            if (json.success) {
                setReturns(json.data);
                setPagination(json.pagination);
            }
        } catch (error) {
            console.error("Failed to fetch returns", error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchReturns();
    }, [pagination.page, search]);

    const handleSearch = debounce((e: any) => {
        setSearch(e.target.value);
        setPagination({ ...pagination, page: 1 });
    }, 500);

    const columns: Column<any>[] = [
        { header: "Return No", accessor: "returnNo", className: "font-mono font-bold text-primary" },
        { header: "Date", accessor: (row) => <span className="font-mono text-xs text-muted-foreground">{new Date(row.date).toLocaleDateString()}</span> },
        { header: "Supplier", accessor: (row) => <span className="font-semibold text-foreground">{row.supplier?.name || '-'}</span> },
        { header: "Warehouse", accessor: (row) => <span className="text-muted-foreground">{row.warehouse?.name || '-'}</span> },
        { header: "Invoice Ref", accessor: (row) => row.invoice?.invoiceNo || '-', className: "font-mono text-xs text-muted-foreground" },
        { header: "Amount", accessor: (row) => <span className="font-mono font-bold tabular-nums text-foreground">Rs. {Number(row.totalAmount || 0).toLocaleString()}</span>, className: "text-right" },
        {
            header: "Actions",
            accessor: (row) => (
                <div className="flex gap-1 justify-end">
                    <button
                        type="button"
                        onClick={() => router.push(`/finance/purchase/returns/${row.id}`)}
                        className="p-2 hover:bg-primary/10 rounded-lg text-muted-foreground hover:text-primary transition-colors cursor-pointer"
                        title="View"
                    >
                        <Eye className="size-4" />
                    </button>
                    <button
                        type="button"
                        onClick={() => router.push(`/finance/purchase/returns/${row.id}/edit`)}
                        className="p-2 hover:bg-amber-500/10 rounded-lg text-muted-foreground hover:text-amber-500 transition-colors cursor-pointer"
                        title="Edit"
                    >
                        <Edit className="size-4" />
                    </button>
                    <button
                        type="button"
                        onClick={() => handleDelete(row.id)}
                        className="p-2 hover:bg-destructive/10 rounded-lg text-muted-foreground hover:text-destructive transition-colors cursor-pointer"
                        title="Delete"
                    >
                        <Trash2 className="size-4" />
                    </button>
                </div>
            ),
            className: "text-right"
        }
    ];

    const handleDelete = async (id: string) => {
        if (!confirm("Are you sure you want to delete this Purchase Return? This will reverse stock and accounting entries.")) return;

        try {
            const res = await authenticatedFetch(`/api/finance/purchase/returns/${id}`, { method: 'DELETE' });
            const json = await res.json();
            if (json.success) {
                fetchReturns();
            } else {
                alert("Failed to delete: " + json.error);
            }
        } catch (err) {
            console.error("Delete Error", err);
            alert("An error occurred while deleting.");
        }
    };

    return (
        <MainLayout>
            <div className="space-y-6 sm:space-y-7">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                    <div className="space-y-1 min-w-0">
                        <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.12em] text-primary">
                            Supplier Debit Notes
                        </span>
                        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
                            Purchase Returns
                        </h1>
                        <p className="text-xs sm:text-sm text-muted-foreground">Manage returned goods &amp; supplier credit adjustments.</p>
                    </div>
                    <button
                        type="button"
                        onClick={() => router.push("/finance/purchase/returns/new")}
                        className="w-full sm:w-auto h-10 px-4 flex items-center justify-center gap-2 bg-primary text-primary-foreground rounded-xl hover:bg-primary/90 transition-all active:scale-[0.98] font-semibold text-sm shadow-sm cursor-pointer shrink-0"
                    >
                        <Plus className="size-4" strokeWidth={2.5} />
                        <span>New Return</span>
                    </button>
                </div>

                <div className="relative max-w-md">
                    <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground size-4" />
                    <input
                        type="text"
                        placeholder="Search by Return No, Supplier, or Invoice..."
                        onChange={handleSearch}
                        className="w-full h-10 pl-10 pr-4 bg-card border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary transition-all text-sm text-foreground placeholder:text-muted-foreground"
                    />
                </div>

                <DataTable
                    data={returns}
                    columns={columns}
                    isLoading={loading}
                    hideSearch={true}
                    renderMobileCard={(row) => (
                        <div className="p-4 rounded-xl border border-border bg-card space-y-2.5 shadow-sm">
                            <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                    <div className="font-mono font-bold text-sm text-primary">{row.returnNo}</div>
                                    <div className="text-xs text-muted-foreground truncate">{row.supplier?.name || '-'}</div>
                                </div>
                                <span className="text-[11px] font-mono text-muted-foreground">{new Date(row.date).toLocaleDateString()}</span>
                            </div>
                            <div className="flex items-center justify-between pt-2 border-t border-border/60">
                                <div className="text-sm font-mono font-extrabold text-foreground">Rs. {Number(row.totalAmount || 0).toLocaleString()}</div>
                                <div className="flex gap-1">
                                    <button type="button" onClick={() => router.push(`/finance/purchase/returns/${row.id}`)} className="p-2 text-muted-foreground hover:text-primary rounded-lg"><Eye className="size-4" /></button>
                                    <button type="button" onClick={() => router.push(`/finance/purchase/returns/${row.id}/edit`)} className="p-2 text-muted-foreground hover:text-amber-500 rounded-lg"><Edit className="size-4" /></button>
                                    <button type="button" onClick={() => handleDelete(row.id)} className="p-2 text-muted-foreground hover:text-destructive rounded-lg"><Trash2 className="size-4" /></button>
                                </div>
                            </div>
                        </div>
                    )}
                    pagination={{
                        currentPage: pagination.page,
                        totalPages: pagination.totalPages,
                        onPageChange: (page) => setPagination({ ...pagination, page })
                    }}
                />
            </div>
        </MainLayout>
    );
}
