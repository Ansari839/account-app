"use client";

import React, { useState, useEffect, useMemo } from 'react';
import MainLayout from '@/components/MainLayout';
import { useParams, useSearchParams, useRouter } from 'next/navigation';
import { authenticatedFetch } from '@/lib/api-client';
import DataTable, { Column } from '@/components/DataTable';
import Combobox from '@/components/Combobox';
import { useCompany } from '@/context/CompanyContext';
import ReportPrintHeader, { ReportPrintFilter } from '@/components/reports/ReportPrintHeader';
import ReportPrintFooter from '@/components/reports/ReportPrintFooter';
import ReportPrintPreviewModal from '@/components/reports/ReportPrintPreviewModal';
import { 
    Printer, 
    RefreshCw, 
    Calendar, 
    FileBarChart, 
    ArrowLeft,
    TrendingUp,
    TrendingDown,
    Layers,
    Box,
    Search,
    Filter,
    X,
    FolderTree,
    SlidersHorizontal,
    Warehouse as WarehouseIcon,
    RotateCcw,
    Grid,
    ListFilter,
    Eye
} from 'lucide-react';
import { cn } from '@/lib/utils';

export default function ReportViewer() {
    const { type } = useParams();
    const router = useRouter();
    const searchParams = useSearchParams();
    const reportPath = type as string;
    const agingType = searchParams.get('type') || 'AR';
    const reportType = reportPath === 'aging'
        ? `${agingType === 'AP' ? 'AP' : 'AR'} AGING REPORT`
        : (reportPath?.replace(/-/g, ' ').toUpperCase() || 'REPORT');

    const { activeCompany } = useCompany();
    const [companyDetails, setCompanyDetails] = useState<any>(null);
    const [isPrintPreviewOpen, setIsPrintPreviewOpen] = useState(false);

    const [data, setData] = useState<any>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    // Ledger Specific State
    const [accounts, setAccounts] = useState<any[]>([]);
    const [selectedAccount, setSelectedAccount] = useState<string>(searchParams.get('accountId') || '');

    // Stock Specific State
    const [products, setProducts] = useState<any[]>([]);
    const [selectedProduct, setSelectedProduct] = useState<string>(searchParams.get('productId') || '');

    // Stock Multi-Dimension Filters
    const [stockSearch, setStockSearch] = useState('');
    const [stockCategoryFilter, setStockCategoryFilter] = useState('ALL');
    const [stockWarehouseFilter, setStockWarehouseFilter] = useState('ALL');
    const [stockOriginFilter, setStockOriginFilter] = useState('ALL');
    const [stockStageFilter, setStockStageFilter] = useState('ALL');
    const [stockStatusFilter, setStockStatusFilter] = useState('ALL');
    const [stockViewMode, setStockViewMode] = useState<'grouped' | 'flat'>('grouped');

    // Stock Ledger Specific Filters
    const [ledgerSearch, setLedgerSearch] = useState('');
    const [ledgerRefTypeFilter, setLedgerRefTypeFilter] = useState('ALL');
    const [ledgerMovementFilter, setLedgerMovementFilter] = useState('ALL');
    const [ledgerWarehouseFilter, setLedgerWarehouseFilter] = useState('ALL');

    // Default Dates
    const [dateRange, setDateRange] = useState({ start: '2025-01-01', end: '2026-12-31' });

    // Fetch Accounts for Dropdown
    useEffect(() => {
        if (reportPath === 'ledger') {
            authenticatedFetch('/api/accounts')
                .then(res => res.json())
                .then(json => {
                    const list = json.accounts || json.data || [];
                    if (Array.isArray(list)) {
                        const flat = list.map((a: any) => ({
                            value: a.id,
                            label: `${a.code} - ${a.name}`
                        }));
                        setAccounts(flat);
                    }
                });
        }
    }, [reportPath]);

    // Fetch Products for Dropdown
    useEffect(() => {
        if (reportPath === 'stock-ledger') {
            authenticatedFetch('/api/inventory/products')
                .then(res => res.json())
                .then(json => {
                    const list = json.data || [];
                    if (Array.isArray(list)) {
                        const flat = list.map((p: any) => ({
                            value: p.id,
                            label: `${p.code} - ${p.name}${p.hsCode ? ` [HS: ${p.hsCode}]` : ''}`
                        }));
                        setProducts(flat);
                    }
                });
        }
    }, [reportPath]);

    // Handle initial search params for product
    useEffect(() => {
        const prodId = searchParams.get('productId');
        if (prodId) setSelectedProduct(prodId);
    }, [searchParams]);

    // Auto-fetch logic
    useEffect(() => {
        if (reportPath === 'ledger' && !selectedAccount) return;
        if (reportPath === 'stock-ledger' && !selectedProduct) return;
        fetchData();
    }, [reportPath, selectedAccount, selectedProduct, agingType]);

    // Fetch full active company details for official address/phone/email
    useEffect(() => {
        authenticatedFetch('/api/admin/company')
            .then(res => res.json())
            .then(json => {
                if (json.success && json.data) {
                    setCompanyDetails(json.data);
                }
            })
            .catch(() => {});
    }, [activeCompany?.id]);

    const effectiveCompanyName = activeCompany?.name || companyDetails?.name || 'Ismail Hamed & Sons';
    const effectiveCompanyAddress = activeCompany?.address || companyDetails?.address;
    const effectiveCompanyPhone = activeCompany?.phone || companyDetails?.phone;
    const effectiveCompanyEmail = activeCompany?.email || companyDetails?.email;

    const currentPrintFilters = useMemo<ReportPrintFilter[]>(() => {
        const filters: ReportPrintFilter[] = [];
        if (reportPath === 'ledger' && selectedAccount) {
            const acc = accounts.find(a => a.value === selectedAccount);
            if (acc) filters.push({ label: 'Account', value: acc.label });
        }
        if (reportPath === 'stock-ledger' && selectedProduct) {
            const p = products.find(prod => prod.value === selectedProduct);
            if (p) filters.push({ label: 'Product', value: p.label });
        }
        if (reportPath === 'stock-summary' || reportPath === 'stock-item-wise') {
            if (stockCategoryFilter !== 'ALL') {
                filters.push({ label: 'Category', value: stockCategoryFilter });
            }
            if (stockWarehouseFilter !== 'ALL') {
                filters.push({ label: 'Warehouse', value: stockWarehouseFilter });
            }
            if (stockStageFilter !== 'ALL') {
                filters.push({ label: 'Stage', value: stockStageFilter });
            }
            if (stockOriginFilter !== 'ALL') {
                filters.push({ label: 'Origin', value: stockOriginFilter });
            }
            if (stockStatusFilter !== 'ALL') {
                filters.push({ label: 'Stock Status', value: stockStatusFilter });
            }
        }
        return filters;
    }, [reportPath, selectedAccount, accounts, selectedProduct, products, stockCategoryFilter, stockWarehouseFilter, stockStageFilter, stockOriginFilter, stockStatusFilter]);

    const fetchData = async () => {
        setLoading(true);
        setError(null);
        try {
            let url = `/api/finance/reports/${reportPath}?startDate=${dateRange.start}&endDate=${dateRange.end}`;

            if (reportPath === 'ledger') {
                if (!selectedAccount) {
                    setLoading(false);
                    return;
                }
                url += `&accountId=${selectedAccount}`;
            }

            if (reportPath === 'stock-ledger') {
                if (!selectedProduct) {
                    setLoading(false);
                    return;
                }
                url += `&productId=${selectedProduct}`;
            }

            if (reportPath === 'aging') {
                url += `&type=${agingType}`;
            }

            const res = await authenticatedFetch(url);
            const json = await res.json();

            if (json.success) {
                setData(json.data);
            } else {
                setError(json.error || "Failed to fetch report data");
                setData(null);
            }
        } catch (err) {
            setError("Connectivity error. Please try again.");
        } finally {
            setLoading(false);
        }
    };

    const renderReportContent = (isPrintView = false) => {
        if (loading) return (
            <div className="p-24 flex flex-col items-center justify-center">
                <div className="relative w-14 h-14 mb-5">
                    <div className="absolute inset-0 border-4 border-primary/20 rounded-full"></div>
                    <div className="absolute inset-0 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
                </div>
                <p className="text-muted-foreground font-bold uppercase tracking-wider text-xs animate-pulse">Computing Financials...</p>
            </div>
        );

        if (reportPath === 'ledger' && !selectedAccount) {
            return (
                <div className="bg-card rounded-2xl p-12 text-center h-64 flex flex-col items-center justify-center border border-dashed border-border">
                    <Layers size={44} className="text-muted-foreground/40 mb-3" />
                    <p className="text-muted-foreground font-semibold text-base">Select an account above to view its ledger.</p>
                </div>
            );
        }

        if (reportPath === 'stock-ledger' && !selectedProduct) {
            return (
                <div className="bg-card rounded-2xl p-12 text-center h-64 flex flex-col items-center justify-center border border-dashed border-border">
                    <Box size={44} className="text-muted-foreground/40 mb-3" />
                    <p className="text-muted-foreground font-semibold text-base">Select a product above to view its stock ledger.</p>
                </div>
            );
        }

        if (!data) return (
            <div className="bg-card rounded-2xl p-12 text-center border border-border">
                <FileBarChart size={44} className="text-muted-foreground/40 mb-3 mx-auto" />
                <h2 className="text-lg font-bold text-muted-foreground">{error || 'No Data Available'}</h2>
            </div>
        );

        const fmtAmt = (val: any) => Number(val || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

        // --- TRIAL BALANCE ---
        if (reportPath === 'trial-balance') {
            const rowWithIds = data.map((r: any, i: number) => ({ ...r, id: `tb-${i}` }));
            const totalDebit = rowWithIds.reduce((s: number, r: any) => s + Number(r.debit || 0), 0);
            const totalCredit = rowWithIds.reduce((s: number, r: any) => s + Number(r.credit || 0), 0);

            if (isPrintView) {
                return (
                    <div className="space-y-4 text-slate-900 bg-white">
                        <div className="grid grid-cols-3 gap-3 p-3 bg-slate-50 border border-slate-300 rounded-lg text-slate-900">
                            <div>
                                <p className="text-[9px] uppercase font-bold tracking-wider text-slate-500">Total Accounts</p>
                                <p className="text-sm font-black font-mono mt-0.5">{rowWithIds.length}</p>
                            </div>
                            <div className="text-right">
                                <p className="text-[9px] uppercase font-bold tracking-wider text-slate-500">Total Debit</p>
                                <p className="text-sm font-black font-mono text-indigo-700 mt-0.5">{fmtAmt(totalDebit)}</p>
                            </div>
                            <div className="text-right">
                                <p className="text-[9px] uppercase font-bold tracking-wider text-slate-500">Total Credit</p>
                                <p className="text-sm font-black font-mono text-slate-900 mt-0.5">{fmtAmt(totalCredit)}</p>
                            </div>
                        </div>
                        <table className="w-full border-collapse border border-slate-300 text-[9.5px] text-slate-900 bg-white">
                            <thead>
                                <tr className="bg-slate-100 border-b border-slate-300 text-slate-700">
                                    <th className="px-2 py-1.5 text-left font-bold uppercase tracking-wider w-[1%] whitespace-nowrap border-r border-slate-200">Code</th>
                                    <th className="px-2 py-1.5 text-left font-bold uppercase tracking-wider border-r border-slate-200">Account Name</th>
                                    <th className="px-2 py-1.5 text-left font-bold uppercase tracking-wider w-[1%] whitespace-nowrap border-r border-slate-200">Type</th>
                                    <th className="px-2 py-1.5 text-right font-bold uppercase tracking-wider w-[1%] whitespace-nowrap border-r border-slate-200">Debit</th>
                                    <th className="px-2 py-1.5 text-right font-bold uppercase tracking-wider w-[1%] whitespace-nowrap">Credit</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200">
                                {rowWithIds.map((row: any) => (
                                    <tr key={row.id} className="break-inside-avoid bg-white">
                                        <td className="px-2 py-1.5 font-mono whitespace-nowrap text-slate-600 border-r border-slate-200">{row.accountCode}</td>
                                        <td className="px-2 py-1.5 font-semibold text-slate-900 border-r border-slate-200">{row.accountName}</td>
                                        <td className="px-2 py-1.5 whitespace-nowrap border-r border-slate-200">
                                            <span className="text-[8px] uppercase font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-300">{row.type}</span>
                                        </td>
                                        <td className="px-2 py-1.5 text-right font-mono font-semibold whitespace-nowrap text-indigo-700 border-r border-slate-200">
                                            {Number(row.debit) > 0 ? fmtAmt(row.debit) : '-'}
                                        </td>
                                        <td className="px-2 py-1.5 text-right font-mono font-semibold whitespace-nowrap text-slate-800">
                                            {Number(row.credit) > 0 ? fmtAmt(row.credit) : '-'}
                                        </td>
                                    </tr>
                                ))}
                                <tr className="bg-slate-100 border-t-2 border-slate-400 font-bold text-slate-900 break-inside-avoid">
                                    <td colSpan={3} className="px-2 py-2 text-right uppercase tracking-wider text-[9px] border-r border-slate-200">Total</td>
                                    <td className="px-2 py-2 text-right font-mono font-black whitespace-nowrap text-indigo-800 border-r border-slate-200">{fmtAmt(totalDebit)}</td>
                                    <td className="px-2 py-2 text-right font-mono font-black whitespace-nowrap text-slate-950">{fmtAmt(totalCredit)}</td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                );
            }

            const columns: Column<any>[] = [
                { header: 'Code', accessor: (row: any) => <span className="font-mono text-slate-500">{row.accountCode}</span> },
                { header: 'Account Name', accessor: (row: any) => <span className="font-bold">{row.accountName}</span> },
                { header: 'Type', accessor: (row: any) => <span className="text-[10px] uppercase font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 px-2 py-1 rounded-full">{row.type}</span> },
                { header: 'Debit', accessor: (row: any) => row.debit > 0 ? <span className="font-mono font-bold text-indigo-600 dark:text-indigo-400 block text-right">{fmtAmt(row.debit)}</span> : <span className="block text-right text-slate-400">-</span> },
                { header: 'Credit', accessor: (row: any) => row.credit > 0 ? <span className="font-mono font-bold text-slate-700 dark:text-slate-300 block text-right">{fmtAmt(row.credit)}</span> : <span className="block text-right text-slate-400">-</span> },
            ];
            return (
                <div className="bg-white dark:bg-slate-900 rounded-[2rem] border border-slate-200 dark:border-slate-800 shadow-sm p-4 overflow-hidden">
                    <DataTable data={rowWithIds} columns={columns} />
                </div>
            );
        }

        // --- CASH FLOW ---
        if (reportPath === 'cash-flow') {
            const inflows = (data.inflows || []).map((r: any, i: number) => ({ ...r, id: `in-${i}` }));
            const outflows = (data.outflows || []).map((r: any, i: number) => ({ ...r, id: `out-${i}` }));
            const totalInflows = inflows.reduce((s: number, x: any) => s + Number(x.amount), 0);
            const totalOutflows = outflows.reduce((s: number, x: any) => s + Number(x.amount), 0);

            if (isPrintView) {
                const renderCfTable = (title: string, list: any[], total: number, accent: string) => (
                    <div className="space-y-2 break-inside-avoid">
                        <h3 className={`text-xs font-black uppercase tracking-wider ${accent}`}>{title}</h3>
                        <table className="w-full border-collapse border border-slate-300 text-[9.5px] text-slate-900 bg-white">
                            <thead>
                                <tr className="bg-slate-100 border-b border-slate-300 text-slate-700">
                                    <th className="px-2 py-1.5 text-left font-bold uppercase w-[1%] whitespace-nowrap border-r border-slate-200">Date</th>
                                    <th className="px-2 py-1.5 text-left font-bold uppercase w-[1%] whitespace-nowrap border-r border-slate-200">Ref</th>
                                    <th className="px-2 py-1.5 text-left font-bold uppercase border-r border-slate-200">Category</th>
                                    <th className="px-2 py-1.5 text-right font-bold uppercase w-[1%] whitespace-nowrap">Amount</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200">
                                {list.length === 0 ? (
                                    <tr><td colSpan={4} className="px-2 py-3 text-center text-slate-400">No records</td></tr>
                                ) : list.map((r: any) => (
                                    <tr key={r.id} className="bg-white">
                                        <td className="px-2 py-1 font-mono whitespace-nowrap border-r border-slate-200">{new Date(r.date).toLocaleDateString('en-GB')}</td>
                                        <td className="px-2 py-1 font-mono whitespace-nowrap border-r border-slate-200">{r.ref || '-'}</td>
                                        <td className="px-2 py-1 border-r border-slate-200">{r.category}</td>
                                        <td className="px-2 py-1 text-right font-mono font-semibold whitespace-nowrap">{fmtAmt(r.amount)}</td>
                                    </tr>
                                ))}
                                <tr className="bg-slate-100 border-t-2 border-slate-400 font-bold">
                                    <td colSpan={3} className="px-2 py-1.5 text-right uppercase text-[9px] border-r border-slate-200">Total</td>
                                    <td className="px-2 py-1.5 text-right font-mono font-black whitespace-nowrap">{fmtAmt(total)}</td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                );
                return (
                    <div className="space-y-4 text-slate-900 bg-white">
                        <div className="grid grid-cols-2 gap-4">
                            {renderCfTable('Inflows (Cash In)', inflows, totalInflows, 'text-emerald-700')}
                            {renderCfTable('Outflows (Cash Out)', outflows, totalOutflows, 'text-rose-700')}
                        </div>
                        <div className="p-3 bg-slate-100 border border-slate-400 rounded-lg flex justify-between items-center text-slate-950">
                            <span className="text-xs font-black uppercase tracking-wider">Net Cash Flow</span>
                            <span className="text-base font-black font-mono">{fmtAmt(data.netCashFlow)}</span>
                        </div>
                    </div>
                );
            }

            const columns: Column<any>[] = [
                { header: 'Date', accessor: (r: any) => new Date(r.date).toLocaleDateString() },
                { header: 'Ref', accessor: (r: any) => <span className="font-mono">{r.ref || '-'}</span> },
                { header: 'Category', accessor: (r: any) => r.category },
                { header: 'Amount', accessor: (r: any) => <span className="font-mono block text-right">{fmtAmt(r.amount)}</span> },
            ];

            return (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                    <div className="space-y-4">
                        <div className="flex items-center gap-2 mb-4">
                            <TrendingUp className="text-emerald-500" />
                            <h3 className="text-lg font-black text-emerald-500 uppercase tracking-tight">Inflows (Cash In)</h3>
                        </div>
                        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm p-4">
                            <DataTable data={inflows} columns={columns} />
                        </div>
                        <div className="p-6 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-900/50 rounded-2xl flex justify-between font-black text-emerald-700 dark:text-emerald-400">
                            <span>Total Inflows</span>
                            <span className="font-mono">{fmtAmt(totalInflows)}</span>
                        </div>
                    </div>
                    <div className="space-y-4">
                        <div className="flex items-center gap-2 mb-4">
                            <TrendingDown className="text-rose-500" />
                            <h3 className="text-lg font-black text-rose-500 uppercase tracking-tight">Outflows (Cash Out)</h3>
                        </div>
                        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm p-4">
                            <DataTable data={outflows} columns={columns} />
                        </div>
                        <div className="p-6 bg-rose-50 dark:bg-rose-900/20 border border-rose-200 dark:border-rose-900/50 rounded-2xl flex justify-between font-black text-rose-700 dark:text-rose-400">
                            <span>Total Outflows</span>
                            <span className="font-mono">{fmtAmt(totalOutflows)}</span>
                        </div>
                    </div>
                    <div className="md:col-span-2 p-6 sm:p-8 bg-slate-950 dark:bg-slate-950 rounded-3xl flex justify-between items-center shadow-2xl relative overflow-hidden border border-slate-800">
                        <div className="absolute inset-0 bg-indigo-500/10 rounded-full blur-3xl scale-150 pointer-events-none"></div>
                        <span className="text-2xl font-bold text-slate-300 relative z-10">Net Cash Flow</span>
                        <span className={cn(
                            "text-4xl sm:text-5xl font-black relative z-10 font-mono tracking-tight",
                            Number(data.netCashFlow) >= 0 ? "text-emerald-400" : "text-rose-400"
                        )}>
                            {fmtAmt(data.netCashFlow)}
                        </span>
                    </div>
                </div>
            );
        }

        // --- PROFIT & LOSS ---
        if (reportPath === 'profit-loss') {
            const income = data.income || [];
            const expense = data.expense || [];

            const incomeWithIds = income.map((r: any, i: number) => ({ ...r, id: `inc-${i}` }));
            const expenseWithIds = expense.map((r: any, i: number) => ({ ...r, id: `exp-${i}` }));

            if (isPrintView) {
                const renderPlTable = (title: string, list: any[], total: any, accent: string) => (
                    <div className="space-y-2 break-inside-avoid">
                        <h3 className={`text-xs font-black uppercase tracking-wider ${accent}`}>{title}</h3>
                        <table className="w-full border-collapse border border-slate-300 text-[9.5px] text-slate-900 bg-white">
                            <thead>
                                <tr className="bg-slate-100 border-b border-slate-300 text-slate-700">
                                    <th className="px-2 py-1.5 text-left font-bold uppercase border-r border-slate-200">Account</th>
                                    <th className="px-2 py-1.5 text-right font-bold uppercase w-[1%] whitespace-nowrap">Amount</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200">
                                {list.length === 0 ? (
                                    <tr><td colSpan={2} className="px-2 py-3 text-center text-slate-400">No records</td></tr>
                                ) : list.map((r: any) => (
                                    <tr key={r.id} className="bg-white">
                                        <td className="px-2 py-1.5 font-semibold border-r border-slate-200">{r.name}</td>
                                        <td className="px-2 py-1.5 text-right font-mono font-semibold whitespace-nowrap">{fmtAmt(r.amount)}</td>
                                    </tr>
                                ))}
                                <tr className="bg-slate-100 border-t-2 border-slate-400 font-bold">
                                    <td className="px-2 py-1.5 text-right uppercase text-[9px] border-r border-slate-200">Total {title}</td>
                                    <td className="px-2 py-1.5 text-right font-mono font-black whitespace-nowrap">{fmtAmt(total)}</td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                );
                return (
                    <div className="space-y-4 text-slate-900 bg-white">
                        <div className="grid grid-cols-2 gap-4">
                            {renderPlTable('Income', incomeWithIds, data.totalIncome, 'text-emerald-700')}
                            {renderPlTable('Expenses', expenseWithIds, data.totalExpense, 'text-rose-700')}
                        </div>
                        <div className="p-3 bg-slate-100 border border-slate-400 rounded-lg flex justify-between items-center text-slate-950">
                            <span className="text-xs font-black uppercase tracking-wider">Net Profit / (Loss)</span>
                            <span className={`text-base font-black font-mono ${Number(data.netProfit) >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                                {fmtAmt(data.netProfit)}
                            </span>
                        </div>
                    </div>
                );
            }

            return (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                    <div className="space-y-4">
                        <h3 className="text-lg font-black text-emerald-500 uppercase tracking-tight flex items-center gap-2">
                            <TrendingUp /> Income
                        </h3>
                        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm p-4">
                            <DataTable
                                data={incomeWithIds}
                                columns={[
                                    { header: 'Account', accessor: (r: any) => <span className="font-bold">{r.name}</span> },
                                    { header: 'Amount', accessor: (r: any) => <span className="font-mono block text-right">{fmtAmt(r.amount)}</span> }
                                ]}
                            />
                        </div>
                        <div className="p-6 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-900/50 rounded-2xl flex justify-between font-black text-emerald-700 dark:text-emerald-400">
                            <span>Total Income</span>
                            <span className="font-mono">{fmtAmt(data.totalIncome)}</span>
                        </div>
                    </div>
                    <div className="space-y-4">
                        <h3 className="text-lg font-black text-rose-500 uppercase tracking-tight flex items-center gap-2">
                            <TrendingDown /> Expenses
                        </h3>
                        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm p-4">
                            <DataTable
                                data={expenseWithIds}
                                columns={[
                                    { header: 'Account', accessor: (r: any) => <span className="font-bold">{r.name}</span> },
                                    { header: 'Amount', accessor: (r: any) => <span className="font-mono block text-right">{fmtAmt(r.amount)}</span> }
                                ]}
                            />
                        </div>
                        <div className="p-6 bg-rose-50 dark:bg-rose-900/20 border border-rose-200 dark:border-rose-900/50 rounded-2xl flex justify-between font-black text-rose-700 dark:text-rose-400">
                            <span>Total Expense</span>
                            <span className="font-mono">{fmtAmt(data.totalExpense)}</span>
                        </div>
                    </div>
                    <div className="md:col-span-2 p-6 sm:p-8 bg-slate-950 dark:bg-slate-950 rounded-3xl flex justify-between items-center shadow-2xl relative overflow-hidden border border-slate-800">
                        <div className="absolute inset-0 bg-indigo-500/10 rounded-full blur-3xl scale-150 pointer-events-none"></div>
                        <span className="text-2xl font-bold text-slate-300 relative z-10">Net Profit / (Loss)</span>
                        <span className={cn(
                            "text-4xl sm:text-5xl font-black relative z-10 font-mono tracking-tight",
                            Number(data.netProfit) >= 0 ? "text-emerald-400" : "text-rose-400"
                        )}>
                            {fmtAmt(data.netProfit)}
                        </span>
                    </div>
                </div>
            );
        }

        // --- BALANCE SHEET ---
        if (reportPath === 'balance-sheet') {
            const assetGroups = data.assetSection || [];
            const liabilityGroups = data.liabilitySection || [];
            const equityItems = (data.equityItems || []).map((r: any, i: number) => ({ ...r, id: `eq-${i}` }));

            const totalAssets = Number(data.totalAssets || 0);
            const totalLiabilities = Number(data.totalLiabilities || 0);
            const totalEquity = Number(data.totalEquity || 0);

            if (isPrintView) {
                const renderPrintBsGroup = (group: any, idx: number) => (
                    <div key={idx} className="mb-3 break-inside-avoid">
                        <table className="w-full border-collapse border border-slate-300 text-[9.5px] text-slate-900 bg-white">
                            <thead>
                                <tr className="bg-slate-100 border-b border-slate-300 text-slate-700">
                                    <th className="px-2 py-1.5 text-left font-bold uppercase tracking-wider border-r border-slate-200">{group.name}</th>
                                    <th className="px-2 py-1.5 text-right font-bold uppercase tracking-wider w-[1%] whitespace-nowrap">Amount</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200">
                                {(group.items || []).map((r: any, i: number) => (
                                    <tr key={i} className="bg-white">
                                        <td className="px-2 py-1 font-medium border-r border-slate-200">{r.name}</td>
                                        <td className="px-2 py-1 text-right font-mono font-semibold whitespace-nowrap">{fmtAmt(r.amount)}</td>
                                    </tr>
                                ))}
                                <tr className="bg-slate-50 border-t border-slate-300 font-bold">
                                    <td className="px-2 py-1.5 text-right text-[9px] uppercase border-r border-slate-200">Total {group.name}</td>
                                    <td className="px-2 py-1.5 text-right font-mono font-black whitespace-nowrap">{fmtAmt(group.total)}</td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                );
                return (
                    <div className="grid grid-cols-2 gap-4 text-slate-900 bg-white">
                        <div className="space-y-3">
                            <div className="px-3 py-2 bg-slate-100 border border-slate-300 rounded text-center text-xs font-black uppercase tracking-widest">ASSETS</div>
                            {assetGroups.map((g: any, i: number) => renderPrintBsGroup(g, i))}
                            <div className="px-3 py-2 bg-slate-200 border border-slate-400 rounded flex justify-between items-center text-xs font-black">
                                <span>TOTAL ASSETS</span>
                                <span className="font-mono">{fmtAmt(totalAssets)}</span>
                            </div>
                        </div>
                        <div className="space-y-3">
                            <div className="px-3 py-2 bg-slate-100 border border-slate-300 rounded text-center text-xs font-black uppercase tracking-widest">LIABILITIES &amp; EQUITY</div>
                            {liabilityGroups.map((g: any, i: number) => renderPrintBsGroup(g, i))}
                            <div className="px-3 py-1.5 bg-slate-50 border border-slate-300 rounded flex justify-between text-[10px] font-bold">
                                <span>Total Liabilities</span>
                                <span className="font-mono">{fmtAmt(totalLiabilities)}</span>
                            </div>
                            {renderPrintBsGroup({ name: "Shareholders' Equity", items: equityItems, total: totalEquity }, 999)}
                            <div className="px-3 py-2 bg-slate-200 border border-slate-400 rounded flex justify-between items-center text-xs font-black">
                                <span>TOTAL LIAB. &amp; EQUITY</span>
                                <span className="font-mono">{fmtAmt(totalLiabilities + totalEquity)}</span>
                            </div>
                        </div>
                    </div>
                );
            }

            const renderGroup = (group: any, idx: number, prefix: string) => (
                <div key={idx} className="mb-6">
                    <h4 className="text-sm font-black uppercase tracking-widest text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800 pb-2 mb-4 pl-2">
                        {group.name}
                    </h4>
                    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 overflow-hidden shadow-sm mb-2">
                        <DataTable
                            data={group.items.map((r: any, i: number) => ({ ...r, id: `${prefix}-${idx}-${i}` }))}
                            columns={[
                                { header: 'Account', accessor: (r: any) => <span className="font-bold">{r.name}</span> },
                                { header: 'Amount', accessor: (r: any) => <span className="font-mono">{Number(r.amount).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span> }
                            ]}
                        />
                    </div>
                    <div className="flex justify-between font-black text-sm mt-2 px-6 py-4 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-100 dark:border-slate-800">
                        <span className="text-slate-500">Total {group.name}</span>
                        <span className="font-mono text-slate-800 dark:text-slate-200">{Number(group.total).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                    </div>
                </div>
            );

            return (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
                    {/* ASSETS */}
                    <div className="space-y-6">
                        <h3 className="text-2xl font-black bg-slate-100 dark:bg-slate-800/50 p-4 rounded-2xl text-center text-slate-800 dark:text-slate-200 uppercase tracking-widest border border-slate-200 dark:border-slate-800">
                            ASSETS
                        </h3>

                        {assetGroups.map((g: any, i: number) => renderGroup(g, i, 'ast'))}

                        <div className="flex justify-between items-center text-xl font-black bg-indigo-600 text-white p-6 rounded-2xl shadow-xl shadow-indigo-500/30 border border-indigo-500 print:bg-slate-100 print:text-black print:border-slate-400 print:shadow-none">
                            <span>TOTAL ASSETS</span>
                            <span className="font-mono text-2xl print:text-black">{totalAssets.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                        </div>
                    </div>

                    {/* LIABILITIES & EQUITY */}
                    <div className="space-y-6">
                        <h3 className="text-2xl font-black bg-slate-100 dark:bg-slate-800/50 p-4 rounded-2xl text-center text-slate-800 dark:text-slate-200 uppercase tracking-widest border border-slate-200 dark:border-slate-800">
                            LIABILITIES & EQUITY
                        </h3>

                        {liabilityGroups.map((g: any, i: number) => renderGroup(g, i, 'liab'))}

                        <div className="flex justify-between font-black text-sm px-6 py-4 bg-slate-100 dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700">
                            <span className="text-slate-600 dark:text-slate-400">Total Liabilities</span>
                            <span className="font-mono text-slate-800 dark:text-white">{totalLiabilities.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                        </div>

                        {/* Equity Section */}
                        <div className="mt-8">
                            <h4 className="text-sm font-black uppercase tracking-widest text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800 pb-2 mb-4 pl-2">
                                Shareholders' Equity
                            </h4>
                            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 overflow-hidden shadow-sm mb-2">
                                <DataTable
                                    data={equityItems}
                                    columns={[
                                        { header: 'Account', accessor: (r: any) => <span className="font-bold">{r.name}</span> },
                                        { header: 'Amount', accessor: (r: any) => <span className="font-mono">{Number(r.amount).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span> }
                                    ]}
                                />
                            </div>
                            <div className="flex justify-between font-black text-sm mt-2 px-6 py-4 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-100 dark:border-slate-800">
                                <span className="text-slate-500">Total Equity</span>
                                <span className="font-mono text-slate-800 dark:text-slate-200">{totalEquity.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                            </div>
                        </div>

                        <div className="flex justify-between items-center text-xl font-black bg-slate-950 text-white p-6 rounded-2xl shadow-xl shadow-slate-900/50 border border-slate-800 print:bg-slate-100 print:text-black print:border-slate-400 print:shadow-none">
                            <span>TOTAL LIAB. & EQUITY</span>
                            <span className="font-mono text-2xl print:text-black">{(totalLiabilities + totalEquity).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                        </div>
                    </div>
                </div>
            );
        }

        // --- STOCK REPORT (STOCK SUMMARY & STOCK ITEM WISE) ---
        if (reportPath === 'stock-summary' || reportPath === 'stock-item-wise') {
            const isSummary = reportPath === 'stock-summary';
            const rawList: any[] = Array.isArray(data) ? data : [];

            // Extract unique categories and warehouses for filters
            const uniqueCategories = Array.from(new Set(rawList.map((r: any) => r.category).filter(Boolean))) as string[];
            const uniqueWarehouses = Array.from(new Set(rawList.map((r: any) => r.warehouse).filter(Boolean))) as string[];

            // Apply all multidimensional filters
            const filteredRows = rawList.filter((item: any) => {
                // Search query: matches product name, code, hs code, warehouse
                if (stockSearch.trim()) {
                    const q = stockSearch.toLowerCase().trim();
                    const matchName = item.productName?.toLowerCase().includes(q);
                    const matchCode = item.productCode?.toLowerCase().includes(q);
                    const matchHS = item.hsCode?.toLowerCase().includes(q);
                    const matchWh = item.warehouse?.toLowerCase().includes(q);
                    if (!matchName && !matchCode && !matchHS && !matchWh) return false;
                }

                // Category filter
                if (stockCategoryFilter !== 'ALL' && item.category !== stockCategoryFilter) {
                    return false;
                }

                // Warehouse filter (for stock-summary)
                if (isSummary && stockWarehouseFilter !== 'ALL' && item.warehouse !== stockWarehouseFilter) {
                    return false;
                }

                // Origin & Scheme filter
                if (stockOriginFilter === 'LOCAL' && item.origin !== 'LOCAL') return false;
                if (stockOriginFilter === 'IMPORT' && item.origin !== 'IMPORT') return false;
                if (stockOriginFilter === 'IMPORT_EFS' && (!item.isEFS || item.origin !== 'IMPORT')) return false;
                if (stockOriginFilter === 'IMPORT_NON_EFS' && (item.isEFS || item.origin !== 'IMPORT')) return false;

                // Stage filter
                if (stockStageFilter !== 'ALL') {
                    const isSvc = item.isService || item.stage === 'SERVICE';
                    if (stockStageFilter === 'SERVICE' && !isSvc) return false;
                    if (stockStageFilter === 'RAW' && (item.stage !== 'RAW' || isSvc)) return false;
                    if (stockStageFilter === 'GREY' && ((item.stage !== 'GREY' && item.stage !== 'WIP') || isSvc)) return false;
                    if (stockStageFilter === 'FINISH' && (item.stage !== 'FINISH' || isSvc)) return false;
                }

                // Stock Status filter
                const stockVal = Number(item.stock) || 0;
                if (stockStatusFilter === 'IN_STOCK' && stockVal <= 0) return false;
                if (stockStatusFilter === 'ZERO_STOCK' && stockVal !== 0) return false;
                if (stockStatusFilter === 'NEGATIVE_STOCK' && stockVal >= 0) return false;

                return true;
            });

            // Summary Totals on filtered rows
            const totalQty = filteredRows.reduce((sum: number, r: any) => sum + (Number(r.stock) || 0), 0);
            const totalVal = filteredRows.reduce((sum: number, r: any) => sum + (Number(r.totalAmount) || 0), 0);

            // Group by Category
            const categoryGroups: Record<string, any[]> = {};
            filteredRows.forEach((r: any) => {
                const cat = r.category || 'Uncategorized';
                if (!categoryGroups[cat]) categoryGroups[cat] = [];
                categoryGroups[cat].push(r);
            });

            const hasActiveFilters = Boolean(
                stockSearch || 
                stockCategoryFilter !== 'ALL' || 
                (isSummary && stockWarehouseFilter !== 'ALL') || 
                stockOriginFilter !== 'ALL' || 
                stockStageFilter !== 'ALL' || 
                stockStatusFilter !== 'ALL'
            );

            const resetFilters = () => {
                setStockSearch('');
                setStockCategoryFilter('ALL');
                setStockWarehouseFilter('ALL');
                setStockOriginFilter('ALL');
                setStockStageFilter('ALL');
                setStockStatusFilter('ALL');
            };

            const buildColumns = (forCategoryTable = false): Column<any>[] => {
                const cols: Column<any>[] = [
                    { 
                        header: 'Product Code', 
                        accessor: (row: any) => <span className="font-mono text-xs font-semibold text-slate-500">{row.productCode || '-'}</span> 
                    },
                    {
                        header: 'Product Name',
                        accessor: (row: any) => (
                            <button
                                onClick={(e) => {
                                    e.preventDefault();
                                    const targetId = row.productId || row.id;
                                    if (targetId) {
                                        setSelectedProduct(targetId);
                                        router.push(`/finance/reports/stock-ledger?productId=${targetId}`);
                                    }
                                }}
                                className="text-indigo-600 dark:text-indigo-400 hover:underline font-bold text-left transition-colors text-sm"
                            >
                                {row.productName}
                            </button>
                        )
                    },
                    { 
                        header: 'HS Code', 
                        accessor: (row: any) => <span className="font-mono text-xs font-bold text-slate-400">{row.hsCode || '-'}</span> 
                    },
                ];

                if (!forCategoryTable) {
                    cols.push({ 
                        header: 'Category', 
                        accessor: (row: any) => <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">{row.category || '-'}</span> 
                    });
                }

                cols.push({
                    header: 'Origin & Scheme',
                    accessor: (row: any) => (
                        row.origin === 'LOCAL' ? (
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                                LOCAL
                            </span>
                        ) : (
                            <div className="flex items-center gap-1">
                                <span className="px-1.5 py-0.5 rounded text-[9px] font-black uppercase bg-sky-500/15 text-sky-600 dark:text-sky-400 border border-sky-500/20">
                                    IMPORT
                                </span>
                                {row.isEFS ? (
                                    <span className="px-1.5 py-0.5 rounded text-[9px] font-black uppercase bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30" title="Export Facilitation Scheme (Duty Exempt)">
                                        EFS
                                    </span>
                                ) : (
                                    <span className="px-1.5 py-0.5 rounded text-[9px] font-black uppercase bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20">
                                        NON-EFS
                                    </span>
                                )}
                            </div>
                        )
                    )
                });

                if (isSummary) {
                    cols.push({
                        header: 'Warehouse',
                        accessor: (row: any) => <span className="text-slate-600 dark:text-slate-300 font-medium text-xs">{row.warehouse || '-'}</span>
                    });
                }

                cols.push(
                    { 
                        header: 'Stage', 
                        accessor: (row: any) => {
                            const isSvc = row.isService || row.stage === 'SERVICE';
                            return (
                                <span className={cn(
                                    "text-[10px] uppercase font-black px-2 py-0.5 rounded-md tracking-wider border",
                                    isSvc
                                        ? "bg-purple-500/15 text-purple-600 dark:text-purple-400 border-purple-500/30"
                                        : row.stage === 'RAW'
                                            ? "bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border-indigo-500/20"
                                            : (row.stage === 'WIP' || row.stage === 'GREY')
                                                ? "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20"
                                                : "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20"
                                )}>
                                    {isSvc ? 'SERVICE' : (row.stage || 'RAW')}
                                </span>
                            );
                        } 
                    },
                    { 
                        header: 'Unit', 
                        accessor: (row: any) => <span className="text-xs uppercase font-bold bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-full text-slate-500">{row.unit || 'KG'}</span> 
                    },
                    { 
                        header: 'Stock', 
                        accessor: (row: any) => row.stock > 0 ? (
                            <span className="font-black text-emerald-600 dark:text-emerald-400 font-mono text-sm">
                                {Number(row.stock).toLocaleString(undefined, { maximumFractionDigits: 2 })}
                            </span>
                        ) : (
                            <span className="text-rose-500 font-black font-mono text-sm">{row.stock}</span>
                        )
                    },
                    { 
                        header: 'Avg Rate', 
                        accessor: (row: any) => (
                            <span className="font-mono text-slate-600 dark:text-slate-300 font-medium text-xs">
                                Rs. {Number(row.avgRate || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </span>
                        ) 
                    },
                    { 
                        header: 'Stock Amount', 
                        accessor: (row: any) => (
                            <span className="font-black text-indigo-600 dark:text-indigo-400 font-mono text-sm">
                                Rs. {Number(row.totalAmount || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </span>
                        ) 
                    }
                );

                return cols;
            };

            if (isPrintView) {
                return (
                    <div className="space-y-4 text-slate-900 bg-white">
                        <div className="grid grid-cols-3 gap-3 p-3 bg-slate-50 border border-slate-300 rounded-lg text-slate-900">
                            <div>
                                <p className="text-[9px] uppercase font-bold tracking-wider text-slate-500">Total Stock Valuation</p>
                                <p className="text-sm font-black font-mono text-indigo-700 mt-0.5">Rs. {fmtAmt(totalVal)}</p>
                            </div>
                            <div>
                                <p className="text-[9px] uppercase font-bold tracking-wider text-slate-500">Total Stock Qty</p>
                                <p className="text-sm font-black font-mono text-emerald-700 mt-0.5">{totalQty.toLocaleString(undefined, { maximumFractionDigits: 2 })}</p>
                            </div>
                            <div className="text-right">
                                <p className="text-[9px] uppercase font-bold tracking-wider text-slate-500">Categories / Items</p>
                                <p className="text-sm font-black font-mono mt-0.5">{Object.keys(categoryGroups).length} / {filteredRows.length}</p>
                            </div>
                        </div>

                        <table className="w-full border-collapse border border-slate-300 text-[9px] text-slate-900 bg-white">
                            <thead>
                                <tr className="bg-slate-100 border-b border-slate-300 text-slate-700">
                                    <th className="px-1.5 py-1.5 text-left font-bold uppercase w-[1%] whitespace-nowrap border-r border-slate-200">Code / HS</th>
                                    <th className="px-1.5 py-1.5 text-left font-bold uppercase border-r border-slate-200">Product</th>
                                    {isSummary && (
                                        <th className="px-1.5 py-1.5 text-left font-bold uppercase w-[1%] whitespace-nowrap border-r border-slate-200">Warehouse</th>
                                    )}
                                    <th className="px-1.5 py-1.5 text-left font-bold uppercase w-[1%] whitespace-nowrap border-r border-slate-200">Origin / Stage</th>
                                    <th className="px-1.5 py-1.5 text-right font-bold uppercase w-[1%] whitespace-nowrap border-r border-slate-200">Qty</th>
                                    <th className="px-1.5 py-1.5 text-right font-bold uppercase w-[1%] whitespace-nowrap border-r border-slate-200">Avg Rate</th>
                                    <th className="px-1.5 py-1.5 text-right font-bold uppercase w-[1%] whitespace-nowrap">Amount</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200">
                                {filteredRows.map((row: any, idx: number) => {
                                    const codeLabel = row.productCode || row.sku || '-';
                                    const nameLabel = row.productName || row.name || '-';
                                    const catLabel = row.category && row.category !== '-' ? row.category : row.categoryName;
                                    const originLabel = row.origin === 'LOCAL'
                                        ? 'LOCAL'
                                        : row.origin === 'IMPORT'
                                            ? (row.isEFS ? 'IMPORT (EFS)' : 'IMPORT (NON-EFS)')
                                            : (row.originType || row.lotNo || '-');
                                    const stageLabel = row.isService ? 'SERVICE' : (row.stage || '');
                                    return (
                                        <tr key={idx} className="break-inside-avoid bg-white">
                                            <td className="px-1.5 py-1 font-mono whitespace-nowrap border-r border-slate-200">
                                                <div className="font-semibold text-slate-900">{codeLabel}</div>
                                                {row.hsCode && row.hsCode !== '-' && <div className="text-[8px] text-slate-500">HS: {row.hsCode}</div>}
                                            </td>
                                            <td className="px-1.5 py-1 font-semibold border-r border-slate-200 text-slate-900">
                                                <div>{nameLabel}</div>
                                                {catLabel && <div className="text-[8px] font-normal text-slate-500">{catLabel}</div>}
                                            </td>
                                            {isSummary && (
                                                <td className="px-1.5 py-1 whitespace-nowrap border-r border-slate-200">{row.warehouse || '-'}</td>
                                            )}
                                            <td className="px-1.5 py-1 whitespace-nowrap border-r border-slate-200">
                                                <div>{originLabel}</div>
                                                {stageLabel && <div className="text-[8px] text-slate-500">{stageLabel}</div>}
                                            </td>
                                            <td className="px-1.5 py-1 text-right font-mono font-bold whitespace-nowrap border-r border-slate-200">
                                                {Number(row.stock || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })} {row.unit || ''}
                                            </td>
                                            <td className="px-1.5 py-1 text-right font-mono whitespace-nowrap border-r border-slate-200">{fmtAmt(row.avgRate)}</td>
                                            <td className="px-1.5 py-1 text-right font-mono font-bold whitespace-nowrap">{fmtAmt(row.totalAmount)}</td>
                                        </tr>
                                    );
                                })}
                                <tr className="bg-slate-100 border-t-2 border-slate-400 font-bold text-slate-900 break-inside-avoid">
                                    <td colSpan={isSummary ? 4 : 3} className="px-1.5 py-1.5 text-right uppercase text-[9px] border-r border-slate-200">Totals</td>
                                    <td className="px-1.5 py-1.5 text-right font-mono font-black whitespace-nowrap border-r border-slate-200">
                                        {totalQty.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                                    </td>
                                    <td className="px-1.5 py-1.5 border-r border-slate-200"></td>
                                    <td className="px-1.5 py-1.5 text-right font-mono font-black whitespace-nowrap">Rs. {fmtAmt(totalVal)}</td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                );
            }

            return (
                <div className="space-y-6">
                    {/* KPI Summary Cards */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm relative overflow-hidden">
                            <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-500/5 rounded-full blur-2xl pointer-events-none"></div>
                            <span className="text-xs font-bold text-slate-400 uppercase tracking-widest block">Total Stock Valuation</span>
                            <div className="text-2xl font-black text-indigo-600 dark:text-indigo-400 font-mono mt-1">
                                Rs. {totalVal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </div>
                            <span className="text-[11px] text-slate-400 mt-1 block">
                                {hasActiveFilters ? 'Based on active filters' : 'Entire current inventory'}
                            </span>
                        </div>
                        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm relative overflow-hidden">
                            <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-500/5 rounded-full blur-2xl pointer-events-none"></div>
                            <span className="text-xs font-bold text-slate-400 uppercase tracking-widest block">Total Stock Quantity</span>
                            <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400 font-mono mt-1">
                                {totalQty.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                            </div>
                            <span className="text-[11px] text-slate-400 mt-1 block">
                                {filteredRows.length} active lots / positions
                            </span>
                        </div>
                        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm relative overflow-hidden">
                            <div className="absolute top-0 right-0 w-32 h-32 bg-sky-500/5 rounded-full blur-2xl pointer-events-none"></div>
                            <span className="text-xs font-bold text-slate-400 uppercase tracking-widest block">Categories & Positions</span>
                            <div className="text-2xl font-black text-slate-800 dark:text-white font-mono mt-1">
                                {Object.keys(categoryGroups).length} <span className="text-sm font-medium text-slate-400">categories /</span> {filteredRows.length} <span className="text-sm font-medium text-slate-400">items</span>
                            </div>
                            <span className="text-[11px] text-slate-400 mt-1 block">
                                {rawList.length - filteredRows.length > 0 ? `${rawList.length - filteredRows.length} items hidden by filter` : 'Showing all items'}
                            </span>
                        </div>
                    </div>

                    {/* Category Fast-Filter Pills */}
                    {uniqueCategories.length > 0 && (
                        <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none print:hidden">
                            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider shrink-0 flex items-center gap-1 mr-1">
                                <FolderTree size={14}/> Categories:
                            </span>
                            <button
                                onClick={() => setStockCategoryFilter('ALL')}
                                className={cn(
                                    "px-3 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap shrink-0 border",
                                    stockCategoryFilter === 'ALL'
                                        ? "bg-indigo-600 text-white border-indigo-600 shadow-sm"
                                        : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800"
                                )}
                            >
                                All Categories ({rawList.length})
                            </button>
                            {uniqueCategories.map(cat => {
                                const catCount = rawList.filter(r => r.category === cat).length;
                                const isSelected = stockCategoryFilter === cat;
                                return (
                                    <button
                                        key={cat}
                                        onClick={() => setStockCategoryFilter(isSelected ? 'ALL' : cat)}
                                        className={cn(
                                            "px-3 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap shrink-0 border",
                                            isSelected
                                                ? "bg-indigo-600 text-white border-indigo-600 shadow-sm"
                                                : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800"
                                        )}
                                    >
                                        {cat} <span className={cn("ml-1 px-1.5 py-0.2 rounded-full text-[10px]", isSelected ? "bg-white/20 text-white" : "bg-slate-100 dark:bg-slate-800 text-slate-500")}>{catCount}</span>
                                    </button>
                                );
                            })}
                        </div>
                    )}

                    {/* Filter Controls Bar */}
                    <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4 print:hidden">
                        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                            {/* Search Box */}
                            <div className="relative flex-1 min-w-[260px]">
                                <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                                <input
                                    type="text"
                                    value={stockSearch}
                                    onChange={(e) => setStockSearch(e.target.value)}
                                    placeholder="Filter by Item name, Code, HS Code or Warehouse..."
                                    className="w-full pl-10 pr-9 py-2.5 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 rounded-xl text-sm font-medium outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800 dark:text-slate-200"
                                />
                                {stockSearch && (
                                    <button
                                        onClick={() => setStockSearch('')}
                                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                                    >
                                        <X size={15} />
                                    </button>
                                )}
                            </div>

                            {/* View Mode Toggle */}
                            <div className="flex items-center gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 self-start lg:self-auto">
                                <button
                                    onClick={() => setStockViewMode('grouped')}
                                    className={cn(
                                        "px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5",
                                        stockViewMode === 'grouped'
                                            ? "bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-sm"
                                            : "text-slate-600 dark:text-slate-400 hover:text-slate-900"
                                    )}
                                    title="Category Wise Grouped View"
                                >
                                    <FolderTree size={14} /> Category Wise
                                </button>
                                <button
                                    onClick={() => setStockViewMode('flat')}
                                    className={cn(
                                        "px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5",
                                        stockViewMode === 'flat'
                                            ? "bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-sm"
                                            : "text-slate-600 dark:text-slate-400 hover:text-slate-900"
                                    )}
                                    title="Flat Table View"
                                >
                                    <ListFilter size={14} /> Flat Table
                                </button>
                            </div>
                        </div>

                        {/* Multi-Value Dropdown Filters Grid */}
                        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 pt-1 border-t border-slate-100 dark:border-slate-800/80">
                            {/* Category Filter */}
                            <div>
                                <label className="text-[10px] font-black uppercase tracking-wider text-slate-400 block mb-1">
                                    Category
                                </label>
                                <select
                                    value={stockCategoryFilter}
                                    onChange={(e) => setStockCategoryFilter(e.target.value)}
                                    className="w-full py-1.5 px-2.5 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700/60 rounded-lg text-xs font-bold text-slate-700 dark:text-slate-300 outline-none focus:ring-1 focus:ring-indigo-500"
                                >
                                    <option value="ALL">All Categories</option>
                                    {uniqueCategories.map(cat => (
                                        <option key={cat} value={cat}>{cat}</option>
                                    ))}
                                </select>
                            </div>

                            {/* Warehouse Filter (if isSummary) */}
                            {isSummary && (
                                <div>
                                    <label className="text-[10px] font-black uppercase tracking-wider text-slate-400 block mb-1">
                                        Warehouse
                                    </label>
                                    <select
                                        value={stockWarehouseFilter}
                                        onChange={(e) => setStockWarehouseFilter(e.target.value)}
                                        className="w-full py-1.5 px-2.5 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700/60 rounded-lg text-xs font-bold text-slate-700 dark:text-slate-300 outline-none focus:ring-1 focus:ring-indigo-500"
                                    >
                                        <option value="ALL">All Warehouses</option>
                                        {uniqueWarehouses.map(wh => (
                                            <option key={wh} value={wh}>{wh}</option>
                                        ))}
                                    </select>
                                </div>
                            )}

                            {/* Origin & Scheme Filter */}
                            <div>
                                <label className="text-[10px] font-black uppercase tracking-wider text-slate-400 block mb-1">
                                    Origin / Scheme
                                </label>
                                <select
                                    value={stockOriginFilter}
                                    onChange={(e) => setStockOriginFilter(e.target.value)}
                                    className="w-full py-1.5 px-2.5 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700/60 rounded-lg text-xs font-bold text-slate-700 dark:text-slate-300 outline-none focus:ring-1 focus:ring-indigo-500"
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
                                <label className="text-[10px] font-black uppercase tracking-wider text-slate-400 block mb-1">
                                    Stage / Type
                                </label>
                                <select
                                    value={stockStageFilter}
                                    onChange={(e) => setStockStageFilter(e.target.value)}
                                    className="w-full py-1.5 px-2.5 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700/60 rounded-lg text-xs font-bold text-slate-700 dark:text-slate-300 outline-none focus:ring-1 focus:ring-indigo-500"
                                >
                                    <option value="ALL">All Stages</option>
                                    <option value="RAW">RAW Material</option>
                                    <option value="GREY">GREY / WIP</option>
                                    <option value="FINISH">Finished Goods</option>
                                    <option value="SERVICE">Service / Job-Work</option>
                                </select>
                            </div>

                            {/* Stock Status Filter */}
                            <div>
                                <label className="text-[10px] font-black uppercase tracking-wider text-slate-400 block mb-1">
                                    Stock Level
                                </label>
                                <select
                                    value={stockStatusFilter}
                                    onChange={(e) => setStockStatusFilter(e.target.value)}
                                    className="w-full py-1.5 px-2.5 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700/60 rounded-lg text-xs font-bold text-slate-700 dark:text-slate-300 outline-none focus:ring-1 focus:ring-indigo-500"
                                >
                                    <option value="ALL">All Stock Levels</option>
                                    <option value="IN_STOCK">In Stock (&gt; 0)</option>
                                    <option value="ZERO_STOCK">Zero Stock (= 0)</option>
                                    <option value="NEGATIVE_STOCK">Negative (&lt; 0)</option>
                                </select>
                            </div>

                            {/* Reset Filters Button */}
                            <div className="flex items-end">
                                <button
                                    onClick={resetFilters}
                                    disabled={!hasActiveFilters}
                                    className={cn(
                                        "w-full py-1.5 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 border",
                                        hasActiveFilters
                                            ? "bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-500/20 hover:bg-rose-100"
                                            : "opacity-40 cursor-not-allowed bg-slate-50 dark:bg-slate-800/40 text-slate-400 border-slate-200 dark:border-slate-700/40"
                                    )}
                                >
                                    <RotateCcw size={12} /> Clear Filters
                                </button>
                            </div>
                        </div>
                    </div>

                    {/* Stock Content: Category-Wise or Flat Table */}
                    {filteredRows.length === 0 ? (
                        <div className="bg-white dark:bg-slate-900 rounded-3xl p-12 text-center border border-slate-200 dark:border-slate-800 space-y-3">
                            <p className="text-slate-500 font-bold">No stock items match your filter criteria.</p>
                            {hasActiveFilters && (
                                <button
                                    onClick={resetFilters}
                                    className="px-4 py-2 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 rounded-xl text-xs font-bold hover:bg-indigo-100"
                                >
                                    Reset all filters
                                </button>
                            )}
                        </div>
                    ) : stockViewMode === 'grouped' ? (
                        <div className="space-y-6">
                            {Object.entries(categoryGroups).map(([catName, catItems]) => {
                                const catQty = catItems.reduce((s, x) => s + (Number(x.stock) || 0), 0);
                                const catVal = catItems.reduce((s, x) => s + (Number(x.totalAmount) || 0), 0);
                                const catRowsWithId = catItems.map((r, i) => ({ ...r, id: `cat-${catName}-${i}` }));

                                return (
                                    <div key={catName} className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
                                        {/* Category Header */}
                                        <div className="px-6 py-4 bg-slate-50/80 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                            <div className="flex items-center gap-3">
                                                <div className="w-9 h-9 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-600 dark:text-indigo-400 flex items-center justify-center font-bold">
                                                    <FolderTree size={18} />
                                                </div>
                                                <div>
                                                    <div className="flex items-center gap-2">
                                                        <h3 className="text-base font-black text-slate-900 dark:text-white tracking-tight">{catName}</h3>
                                                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300">
                                                            {catItems.length} {catItems.length === 1 ? 'item' : 'items'}
                                                        </span>
                                                    </div>
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-4 text-xs font-bold">
                                                <div className="px-3 py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400">
                                                    <span className="text-[10px] text-slate-400 uppercase tracking-widest block font-medium">Category Stock</span>
                                                    <span className="font-mono text-sm font-black">
                                                        {catQty.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                                                    </span>
                                                </div>
                                                <div className="px-3 py-1.5 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-600 dark:text-indigo-400">
                                                    <span className="text-[10px] text-slate-400 uppercase tracking-widest block font-medium">Category Valuation</span>
                                                    <span className="font-mono text-sm font-black">
                                                        Rs. {catVal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                                    </span>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Category Data Table */}
                                        <DataTable data={catRowsWithId} columns={buildColumns(true)} />

                                        {/* Category Subtotal Footer */}
                                        <div className="px-6 py-3 bg-slate-50 dark:bg-slate-800/40 border-t border-slate-200 dark:border-slate-800 flex justify-between items-center text-xs font-bold text-slate-600 dark:text-slate-300">
                                            <span>Subtotal for {catName}</span>
                                            <div className="flex gap-6 font-mono text-xs">
                                                <span>Total Qty: <strong className="text-emerald-600 dark:text-emerald-400">{catQty.toLocaleString(undefined, { maximumFractionDigits: 2 })}</strong></span>
                                                <span>Total Amount: <strong className="text-indigo-600 dark:text-indigo-400">Rs. {catVal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong></span>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    ) : (
                        <div className="bg-white dark:bg-slate-900 rounded-[2rem] border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
                            <DataTable data={filteredRows.map((r, i) => ({ ...r, id: `flat-${i}` }))} columns={buildColumns(false)} />
                        </div>
                    )}
                </div>
            );
        }

        // --- GENERAL LEDGER ---
        if (reportPath === 'ledger') {
            let balance = Number(data.openingBalance) || 0;
            let totalDebit = 0;
            let totalCredit = 0;
            const rows = [
                {
                    id: 'opening',
                    date: new Date(dateRange.start),
                    voucherNo: '-',
                    type: 'OPENING',
                    narration: 'Opening Balance',
                    debit: 0,
                    credit: 0,
                    balance: balance
                },
                ...(data.transactions || []).map((t: any) => {
                    const debit = Number(t.debit) || 0;
                    const credit = Number(t.credit) || 0;
                    totalDebit += debit;
                    totalCredit += credit;
                    balance += (debit - credit);
                    return { ...t, debit, credit, balance };
                })
            ];

            const fmtAmt = (val: number) => val.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

            if (isPrintView) {
                return (
                    <div className="space-y-4 text-slate-900 bg-white">
                        {/* Fixed Light-Paper Summary Strip */}
                        <div className="grid grid-cols-4 gap-3 p-3 bg-slate-50 border border-slate-300 rounded-lg text-slate-900">
                            <div>
                                <p className="text-[9px] uppercase font-bold tracking-wider text-slate-500">Opening Balance</p>
                                <p className="text-sm font-black font-mono text-slate-900 mt-0.5">{fmtAmt(Number(data.openingBalance || 0))}</p>
                            </div>
                            <div>
                                <p className="text-[9px] uppercase font-bold tracking-wider text-slate-500">Total Debit</p>
                                <p className="text-sm font-black font-mono text-emerald-700 mt-0.5">{fmtAmt(totalDebit)}</p>
                            </div>
                            <div>
                                <p className="text-[9px] uppercase font-bold tracking-wider text-slate-500">Total Credit</p>
                                <p className="text-sm font-black font-mono text-rose-700 mt-0.5">{fmtAmt(totalCredit)}</p>
                            </div>
                            <div className="text-right">
                                <p className="text-[9px] uppercase font-bold tracking-wider text-slate-500">Closing Balance</p>
                                <p className="text-sm font-black font-mono text-slate-950 mt-0.5">{fmtAmt(balance)}</p>
                            </div>
                        </div>

                        {/* A4-Fitted Table (Zero Overflow, Always Light Paper) */}
                        <table className="w-full border-collapse border border-slate-300 text-[9.5px] text-slate-900 bg-white">
                            <thead>
                                <tr className="bg-slate-100 border-b border-slate-300 text-slate-700">
                                    <th className="px-2 py-1.5 text-left font-bold uppercase tracking-wider w-[1%] whitespace-nowrap border-r border-slate-200">Date</th>
                                    <th className="px-2 py-1.5 text-left font-bold uppercase tracking-wider w-[1%] whitespace-nowrap border-r border-slate-200">Voucher</th>
                                    <th className="px-2 py-1.5 text-left font-bold uppercase tracking-wider w-[1%] whitespace-nowrap border-r border-slate-200">Type</th>
                                    <th className="px-2 py-1.5 text-left font-bold uppercase tracking-wider border-r border-slate-200">Narration</th>
                                    <th className="px-2 py-1.5 text-right font-bold uppercase tracking-wider w-[1%] whitespace-nowrap border-r border-slate-200">Debit</th>
                                    <th className="px-2 py-1.5 text-right font-bold uppercase tracking-wider w-[1%] whitespace-nowrap border-r border-slate-200">Credit</th>
                                    <th className="px-2 py-1.5 text-right font-bold uppercase tracking-wider w-[1%] whitespace-nowrap">Balance</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200">
                                {rows.map((r: any) => (
                                    <tr key={r.id} className="break-inside-avoid bg-white">
                                        <td className="px-2 py-1.5 font-mono whitespace-nowrap text-slate-700 border-r border-slate-200 align-top">
                                            {new Date(r.date).toLocaleDateString('en-GB')}
                                        </td>
                                        <td className="px-2 py-1.5 font-mono font-bold whitespace-nowrap text-slate-900 border-r border-slate-200 align-top">
                                            {r.voucherNo}
                                        </td>
                                        <td className="px-2 py-1.5 whitespace-nowrap border-r border-slate-200 align-top">
                                            <span className="text-[8px] uppercase font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-300">
                                                {r.type}
                                            </span>
                                        </td>
                                        <td className="px-2 py-1.5 text-slate-700 leading-snug border-r border-slate-200 align-top">
                                            {r.narration}
                                        </td>
                                        <td className="px-2 py-1.5 text-right font-mono whitespace-nowrap text-emerald-700 font-semibold border-r border-slate-200 align-top">
                                            {r.debit > 0 ? fmtAmt(r.debit) : '-'}
                                        </td>
                                        <td className="px-2 py-1.5 text-right font-mono whitespace-nowrap text-rose-700 font-semibold border-r border-slate-200 align-top">
                                            {r.credit > 0 ? fmtAmt(r.credit) : '-'}
                                        </td>
                                        <td className="px-2 py-1.5 text-right font-mono font-bold whitespace-nowrap text-slate-900 align-top">
                                            {fmtAmt(r.balance)}
                                        </td>
                                    </tr>
                                ))}
                                <tr className="bg-slate-100 border-t-2 border-slate-400 font-bold text-slate-900 break-inside-avoid">
                                    <td colSpan={4} className="px-2 py-2 text-right uppercase tracking-wider text-[9px] border-r border-slate-200">
                                        Period Totals / Closing Balance
                                    </td>
                                    <td className="px-2 py-2 text-right font-mono whitespace-nowrap text-emerald-800 border-r border-slate-200">
                                        {fmtAmt(totalDebit)}
                                    </td>
                                    <td className="px-2 py-2 text-right font-mono whitespace-nowrap text-rose-800 border-r border-slate-200">
                                        {fmtAmt(totalCredit)}
                                    </td>
                                    <td className="px-2 py-2 text-right font-mono font-black whitespace-nowrap text-slate-950">
                                        {fmtAmt(balance)}
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                );
            }

            const columns: Column<any>[] = [
                { header: 'Date', accessor: (r: any) => <span className="font-mono text-xs whitespace-nowrap text-slate-700 dark:text-slate-300">{new Date(r.date).toLocaleDateString('en-GB')}</span> },
                { header: 'Voucher No', accessor: (r: any) => <span className="font-mono text-xs font-bold whitespace-nowrap text-slate-800 dark:text-slate-200">{r.voucherNo}</span> },
                { header: 'Type', accessor: (r: any) => <span className="text-[10px] uppercase font-black bg-indigo-50 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300 px-2.5 py-0.5 rounded-full whitespace-nowrap">{r.type}</span> },
                { header: 'Narration', accessor: (r: any) => <span className="text-slate-700 dark:text-slate-300 text-xs font-medium leading-relaxed">{r.narration}</span> },
                { header: 'Debit', accessor: (r: any) => r.debit > 0 ? <span className="text-emerald-600 dark:text-emerald-400 font-bold font-mono text-xs whitespace-nowrap block text-right">{fmtAmt(r.debit)}</span> : <span className="text-slate-400 block text-right">-</span> },
                { header: 'Credit', accessor: (r: any) => r.credit > 0 ? <span className="text-rose-600 dark:text-rose-400 font-bold font-mono text-xs whitespace-nowrap block text-right">{fmtAmt(r.credit)}</span> : <span className="text-slate-400 block text-right">-</span> },
                { header: 'Balance', accessor: (r: any) => <span className="font-mono font-black text-xs whitespace-nowrap text-slate-900 dark:text-white block text-right">{fmtAmt(r.balance)}</span> },
            ];

            return (
                <div className="space-y-6">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                        <div className="p-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
                            <p className="text-[10px] uppercase font-black tracking-widest text-slate-500 dark:text-slate-400">Opening Balance</p>
                            <p className="text-2xl font-black text-slate-900 dark:text-white font-mono mt-1">{fmtAmt(Number(data.openingBalance || 0))}</p>
                        </div>
                        <div className="p-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
                            <p className="text-[10px] uppercase font-black tracking-widest text-slate-500 dark:text-slate-400">Total Debit</p>
                            <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 font-mono mt-1">{fmtAmt(totalDebit)}</p>
                        </div>
                        <div className="p-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
                            <p className="text-[10px] uppercase font-black tracking-widest text-slate-500 dark:text-slate-400">Total Credit</p>
                            <p className="text-2xl font-black text-rose-600 dark:text-rose-400 font-mono mt-1">{fmtAmt(totalCredit)}</p>
                        </div>
                        <div className="p-5 bg-indigo-50 dark:bg-indigo-950/40 rounded-2xl border border-indigo-200 dark:border-indigo-800/60 shadow-sm lg:text-right">
                            <p className="text-[10px] uppercase font-black tracking-widest text-indigo-600 dark:text-indigo-400">Closing Balance</p>
                            <p className="text-2xl font-black text-indigo-700 dark:text-indigo-300 font-mono tracking-tight mt-1">{fmtAmt(balance)}</p>
                        </div>
                    </div>
                    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm p-4">
                        <DataTable data={rows} columns={columns} />
                    </div>
                </div>
            );
        }

        // --- STOCK LEDGER ---
        if (reportPath === 'stock-ledger') {
            const rawLedger: any[] = Array.isArray(data) ? data : [];

            // Extract unique ref types and warehouses
            const uniqueRefTypes = Array.from(new Set(rawLedger.map((r: any) => r.refType).filter(Boolean))) as string[];
            const uniqueLedgerWarehouses = Array.from(new Set(rawLedger.map((r: any) => r.warehouse?.name).filter(Boolean))) as string[];

            // Filter ledger entries
            const filteredLedger = rawLedger.filter((row: any) => {
                if (ledgerSearch.trim()) {
                    const q = ledgerSearch.toLowerCase().trim();
                    const matchRef = (row.refNo || row.refId || '').toLowerCase().includes(q);
                    const matchProd = (row.product?.name || '').toLowerCase().includes(q);
                    const matchWh = (row.warehouse?.name || '').toLowerCase().includes(q);
                    if (!matchRef && !matchProd && !matchWh) return false;
                }

                if (ledgerRefTypeFilter !== 'ALL' && row.refType !== ledgerRefTypeFilter) {
                    return false;
                }

                if (ledgerWarehouseFilter !== 'ALL' && row.warehouse?.name !== ledgerWarehouseFilter) {
                    return false;
                }

                if (ledgerMovementFilter === 'IN' && !(Number(row.qtyIn) > 0)) {
                    return false;
                }

                if (ledgerMovementFilter === 'OUT' && !(Number(row.qtyOut) > 0)) {
                    return false;
                }

                return true;
            });

            const totalIn = filteredLedger.reduce((sum: number, r: any) => sum + (Number(r.qtyIn) || 0), 0);
            const totalOut = filteredLedger.reduce((sum: number, r: any) => sum + (Number(r.qtyOut) || 0), 0);
            const latestBalance = filteredLedger.length > 0 ? filteredLedger[filteredLedger.length - 1]?.balance : 0;

            const hasActiveLedgerFilters = Boolean(ledgerSearch || ledgerRefTypeFilter !== 'ALL' || ledgerMovementFilter !== 'ALL' || ledgerWarehouseFilter !== 'ALL');

            const resetLedgerFilters = () => {
                setLedgerSearch('');
                setLedgerRefTypeFilter('ALL');
                setLedgerMovementFilter('ALL');
                setLedgerWarehouseFilter('ALL');
            };

            const rowWithIds = filteredLedger.map((r: any, i: number) => ({ ...r, id: `sl-${i}` }));
            const columns: Column<any>[] = [
                { header: 'Date', accessor: (row: any) => <span className="font-mono text-sm">{new Date(row.date || row.createdAt).toLocaleDateString()}</span> },
                { header: 'Product', accessor: (row: any) => (
                    <div>
                        <span className="font-bold">{row.product?.name}</span>
                        {row.product?.hsCode && <span className="ml-1.5 text-[10px] font-mono text-slate-400">(HS: {row.product.hsCode})</span>}
                    </div>
                ) },
                { header: 'Warehouse', accessor: (row: any) => <span className="text-slate-500 font-medium">{row.warehouse?.name}</span> },
                { header: 'Ref Type', accessor: (row: any) => <span className="text-[10px] font-black uppercase bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 px-2 py-1 rounded-full">{row.refType}</span> },
                {
                    header: 'Ref No',
                    accessor: (row: any) => {
                        let link = '#';
                        if (row.refType === 'GRN') link = `/finance/purchase/grn/${row.refId}`;
                        if (row.refType === 'PURCHASE' || row.refType === 'INVOICE') link = `/finance/purchase/invoices/${row.refId}`;
                        if (row.refType === 'RETURN') link = `/finance/purchase/returns/${row.refId}`;
                        if (row.refType === 'SALE' || row.refType === 'SALES_INVOICE') link = `/finance/sales/invoices/${row.refId}`;

                        return (
                            <button
                                onClick={() => router.push(link)}
                                className="text-indigo-600 dark:text-indigo-400 hover:underline font-bold text-xs font-mono transition-colors"
                            >
                                {row.refNo || row.refId}
                            </button>
                        );
                    }
                },
                { header: 'Inward', accessor: (row: any) => row.qtyIn > 0 ? <span className="font-black text-emerald-600 dark:text-emerald-400 font-mono text-sm">+{Number(row.qtyIn).toLocaleString(undefined, { maximumFractionDigits: 4 })}</span> : '-' },
                { header: 'Outward', accessor: (row: any) => row.qtyOut > 0 ? <span className="font-black text-rose-500 dark:text-rose-400 font-mono text-sm">-{Number(row.qtyOut).toLocaleString(undefined, { maximumFractionDigits: 4 })}</span> : '-' },
                { header: 'Running Balance', accessor: (row: any) => <span className="font-black font-mono text-slate-800 dark:text-white text-sm">{Number(row.balance).toLocaleString(undefined, { maximumFractionDigits: 4 })}</span> },
            ];

            if (isPrintView) {
                return (
                    <div className="space-y-4 text-slate-900 bg-white">
                        <div className="grid grid-cols-3 gap-3 p-3 bg-slate-50 border border-slate-300 rounded-lg text-slate-900">
                            <div>
                                <p className="text-[9px] uppercase font-bold tracking-wider text-slate-500">Total Inward</p>
                                <p className="text-sm font-black font-mono text-emerald-700 mt-0.5">+{totalIn.toLocaleString(undefined, { maximumFractionDigits: 2 })}</p>
                            </div>
                            <div>
                                <p className="text-[9px] uppercase font-bold tracking-wider text-slate-500">Total Outward</p>
                                <p className="text-sm font-black font-mono text-rose-700 mt-0.5">-{totalOut.toLocaleString(undefined, { maximumFractionDigits: 2 })}</p>
                            </div>
                            <div className="text-right">
                                <p className="text-[9px] uppercase font-bold tracking-wider text-slate-500">Current Balance</p>
                                <p className="text-sm font-black font-mono text-slate-950 mt-0.5">{Number(latestBalance || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}</p>
                            </div>
                        </div>

                        <table className="w-full border-collapse border border-slate-300 text-[9.5px] text-slate-900 bg-white">
                            <thead>
                                <tr className="bg-slate-100 border-b border-slate-300 text-slate-700">
                                    <th className="px-2 py-1.5 text-left font-bold uppercase w-[1%] whitespace-nowrap border-r border-slate-200">Date</th>
                                    <th className="px-2 py-1.5 text-left font-bold uppercase w-[1%] whitespace-nowrap border-r border-slate-200">Ref Type</th>
                                    <th className="px-2 py-1.5 text-left font-bold uppercase w-[1%] whitespace-nowrap border-r border-slate-200">Ref #</th>
                                    <th className="px-2 py-1.5 text-left font-bold uppercase border-r border-slate-200">Warehouse</th>
                                    <th className="px-2 py-1.5 text-right font-bold uppercase w-[1%] whitespace-nowrap border-r border-slate-200">Inward</th>
                                    <th className="px-2 py-1.5 text-right font-bold uppercase w-[1%] whitespace-nowrap border-r border-slate-200">Outward</th>
                                    <th className="px-2 py-1.5 text-right font-bold uppercase w-[1%] whitespace-nowrap">Balance</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200">
                                {rowWithIds.map((row: any) => (
                                    <tr key={row.id} className="break-inside-avoid bg-white">
                                        <td className="px-2 py-1 font-mono whitespace-nowrap border-r border-slate-200">{new Date(row.date).toLocaleDateString('en-GB')}</td>
                                        <td className="px-2 py-1 whitespace-nowrap border-r border-slate-200">
                                            <span className="text-[8px] uppercase font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-300">{row.refType}</span>
                                        </td>
                                        <td className="px-2 py-1 font-mono font-bold whitespace-nowrap border-r border-slate-200">{row.refNo || row.refId || '-'}</td>
                                        <td className="px-2 py-1 border-r border-slate-200">{row.warehouse?.name || '-'}</td>
                                        <td className="px-2 py-1 text-right font-mono font-semibold whitespace-nowrap text-emerald-700 border-r border-slate-200">
                                            {row.qtyIn > 0 ? `+${row.qtyIn}` : '-'}
                                        </td>
                                        <td className="px-2 py-1 text-right font-mono font-semibold whitespace-nowrap text-rose-700 border-r border-slate-200">
                                            {row.qtyOut > 0 ? `-${row.qtyOut}` : '-'}
                                        </td>
                                        <td className="px-2 py-1 text-right font-mono font-bold whitespace-nowrap">{row.balance}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                );
            }

            return (
                <div className="space-y-6">
                    {/* KPI Cards */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 print:grid-cols-3">
                        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
                            <span className="text-xs font-bold text-slate-400 uppercase tracking-widest block">Total Inward (Receipts)</span>
                            <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400 font-mono mt-1">
                                +{totalIn.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                            </div>
                        </div>
                        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
                            <span className="text-xs font-bold text-slate-400 uppercase tracking-widest block">Total Outward (Issues)</span>
                            <div className="text-2xl font-black text-rose-500 dark:text-rose-400 font-mono mt-1">
                                -{totalOut.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                            </div>
                        </div>
                        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
                            <span className="text-xs font-bold text-slate-400 uppercase tracking-widest block">Current Balance</span>
                            <div className="text-2xl font-black text-slate-800 dark:text-white font-mono mt-1">
                                {Number(latestBalance || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}
                            </div>
                        </div>
                    </div>

                    {/* Stock Ledger Filter Controls */}
                    <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4 print:hidden">
                        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                            <div className="relative flex-1 min-w-[260px]">
                                <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                                <input
                                    type="text"
                                    value={ledgerSearch}
                                    onChange={(e) => setLedgerSearch(e.target.value)}
                                    placeholder="Filter by Ref #, Product, or Warehouse..."
                                    className="w-full pl-10 pr-9 py-2.5 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 rounded-xl text-sm font-medium outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800 dark:text-slate-200"
                                />
                                {ledgerSearch && (
                                    <button
                                        onClick={() => setLedgerSearch('')}
                                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                                    >
                                        <X size={15} />
                                    </button>
                                )}
                            </div>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1 border-t border-slate-100 dark:border-slate-800/80">
                            <div>
                                <label className="text-[10px] font-black uppercase tracking-wider text-slate-400 block mb-1">
                                    Ref Type
                                </label>
                                <select
                                    value={ledgerRefTypeFilter}
                                    onChange={(e) => setLedgerRefTypeFilter(e.target.value)}
                                    className="w-full py-1.5 px-2.5 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700/60 rounded-lg text-xs font-bold text-slate-700 dark:text-slate-300 outline-none focus:ring-1 focus:ring-indigo-500"
                                >
                                    <option value="ALL">All Ref Types</option>
                                    {uniqueRefTypes.map(rt => (
                                        <option key={rt} value={rt}>{rt}</option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className="text-[10px] font-black uppercase tracking-wider text-slate-400 block mb-1">
                                    Movement
                                </label>
                                <select
                                    value={ledgerMovementFilter}
                                    onChange={(e) => setLedgerMovementFilter(e.target.value)}
                                    className="w-full py-1.5 px-2.5 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700/60 rounded-lg text-xs font-bold text-slate-700 dark:text-slate-300 outline-none focus:ring-1 focus:ring-indigo-500"
                                >
                                    <option value="ALL">All Movements</option>
                                    <option value="IN">Inward Only (+)</option>
                                    <option value="OUT">Outward Only (-)</option>
                                </select>
                            </div>

                            <div>
                                <label className="text-[10px] font-black uppercase tracking-wider text-slate-400 block mb-1">
                                    Warehouse
                                </label>
                                <select
                                    value={ledgerWarehouseFilter}
                                    onChange={(e) => setLedgerWarehouseFilter(e.target.value)}
                                    className="w-full py-1.5 px-2.5 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700/60 rounded-lg text-xs font-bold text-slate-700 dark:text-slate-300 outline-none focus:ring-1 focus:ring-indigo-500"
                                >
                                    <option value="ALL">All Warehouses</option>
                                    {uniqueLedgerWarehouses.map(wh => (
                                        <option key={wh} value={wh}>{wh}</option>
                                    ))}
                                </select>
                            </div>

                            <div className="flex items-end">
                                <button
                                    onClick={resetLedgerFilters}
                                    disabled={!hasActiveLedgerFilters}
                                    className={cn(
                                        "w-full py-1.5 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 border",
                                        hasActiveLedgerFilters
                                            ? "bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-500/20 hover:bg-rose-100"
                                            : "opacity-40 cursor-not-allowed bg-slate-50 dark:bg-slate-800/40 text-slate-400 border-slate-200 dark:border-slate-700/40"
                                    )}
                                >
                                    <RotateCcw size={12} /> Clear Filters
                                </button>
                            </div>
                        </div>
                    </div>

                    <div className="bg-white dark:bg-slate-900 rounded-[2rem] border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
                        <DataTable data={rowWithIds} columns={columns} />
                    </div>
                </div>
            );
        }

        // --- AGING REPORT (AR / AP) ---
        if (reportPath === 'aging') {
            const rows = (Array.isArray(data) ? data : []).map((r: any, i: number) => ({ ...r, id: `ag-${i}` }));
            const columns: Column<any>[] = [
                { header: 'Code', accessor: (row: any) => <span className="font-mono text-xs text-muted-foreground">{row.accountCode}</span> },
                { header: 'Account Name', accessor: (row: any) => <span className="font-semibold text-foreground">{row.accountName}</span> },
                { header: '0-30 Days', accessor: (row: any) => <span className="font-mono tabular-nums block text-right text-foreground">{fmtAmt(row.buckets?.['0-30'])}</span> },
                { header: '31-60 Days', accessor: (row: any) => <span className="font-mono tabular-nums block text-right text-foreground">{fmtAmt(row.buckets?.['31-60'])}</span> },
                { header: '61-90 Days', accessor: (row: any) => <span className="font-mono tabular-nums block text-right text-amber-500">{fmtAmt(row.buckets?.['61-90'])}</span> },
                { header: '90+ Days', accessor: (row: any) => <span className="font-mono tabular-nums block text-right text-destructive font-semibold">{fmtAmt(row.buckets?.['90+'])}</span> },
                { header: 'Total Balance', accessor: (row: any) => <span className="font-mono tabular-nums block text-right font-bold text-primary">{fmtAmt(row.total)}</span> },
            ];
            return (
                <div className="space-y-4">
                    <DataTable data={rows} columns={columns} />
                </div>
            );
        }

        // --- TAX SUMMARY ---
        if (reportPath === 'tax-summary') {
            const rows = (Array.isArray(data) ? data : []).map((r: any, i: number) => ({ ...r, id: `tax-${i}` }));
            const columns: Column<any>[] = [
                { header: 'Account Code', accessor: (row: any) => <span className="font-mono text-xs text-muted-foreground">{row.code || '-'}</span> },
                { header: 'Tax Account', accessor: (row: any) => <span className="font-semibold text-foreground">{row.name || 'Tax Account'}</span> },
                {
                    header: 'Net Tax Balance',
                    accessor: (row: any) => (
                        <span className={cn("font-mono tabular-nums font-bold block text-right", Number(row.netTax) >= 0 ? "text-status-posted" : "text-destructive")}>
                            {fmtAmt(row.netTax)}
                        </span>
                    )
                },
            ];
            return (
                <div className="space-y-4">
                    <DataTable data={rows} columns={columns} />
                </div>
            );
        }

        return (
            <pre className="bg-card text-primary p-6 rounded-2xl overflow-auto text-xs font-mono border border-border shadow-sm">
                {JSON.stringify(data, null, 2)}
            </pre>
        );
    };

    return (
        <MainLayout>
            <div className="w-full max-w-[1600px] mx-auto px-3 sm:px-5 lg:px-8 space-y-6 animate-in fade-in duration-500 pb-24">
                
                {/* SCREEN ONLY HEADER */}
                <div className="print:hidden bg-gradient-to-br from-card via-primary/[0.04] to-primary/[0.10] rounded-2xl p-5 sm:p-8 shadow-sm relative overflow-hidden border border-primary/20 flex flex-col lg:flex-row justify-between lg:items-center gap-6">
                    <div>
                        <div className="flex items-center gap-2 text-xs font-bold text-primary uppercase tracking-wider mb-2">
                            <button onClick={() => router.push('/finance/reports')} className="hover:text-primary/80 transition-colors flex items-center gap-1 cursor-pointer">
                                <ArrowLeft size={14}/> Reports Hub
                            </button>
                            <span className="opacity-50">/</span>
                            <span className="text-foreground">{reportType}</span>
                        </div>
                        <h1 className="text-2xl sm:text-4xl font-extrabold text-foreground tracking-tight">{reportType}</h1>
                        <p className="text-muted-foreground text-xs sm:text-sm mt-1">Generate and analyze your real-time financial data.</p>
                    </div>

                    <div className="flex flex-wrap gap-2.5 sm:gap-3">
                        <button
                            onClick={fetchData}
                            className="flex items-center gap-2 px-4 py-2.5 bg-card border border-border rounded-xl text-sm font-semibold text-foreground hover:bg-muted transition-all shadow-sm cursor-pointer"
                        >
                            <RefreshCw size={16} className={loading ? "animate-spin" : ""} /> Refresh Data
                        </button>
                        <button
                            type="button"
                            onClick={() => setIsPrintPreviewOpen(true)}
                            className="flex items-center gap-2 px-4 py-2.5 bg-primary/10 hover:bg-primary/15 border border-primary/25 text-primary font-semibold text-sm rounded-xl transition-all cursor-pointer"
                        >
                            <Eye size={16} /> A4 Print Preview
                        </button>
                        <button
                            type="button"
                            onClick={() => window.print()}
                            className="flex items-center gap-2 px-5 py-2.5 bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-sm rounded-xl shadow-sm transition-all cursor-pointer"
                        >
                            <Printer size={16} /> Print / PDF (A4)
                        </button>
                    </div>
                </div>

                {/* Report Parameters Section - SCREEN ONLY */}
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4 print:hidden">
                    {/* Product Selection */}
                    {reportPath === 'stock-ledger' && (
                        <div className="p-5 bg-card border border-border rounded-2xl md:col-span-1 shadow-sm flex flex-col justify-end">
                            <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-2 flex items-center gap-2">
                                <Box size={14} className="text-primary"/> Select Product
                            </p>
                            <Combobox
                                options={products}
                                value={selectedProduct}
                                onChange={(val) => {
                                    setSelectedProduct(val);
                                    router.push(`/finance/reports/stock-ledger?productId=${val}`);
                                }}
                                placeholder="Search product..."
                            />
                        </div>
                    )}

                    {/* Account Selection */}
                    {reportPath === 'ledger' && (
                        <div className="p-5 bg-card border border-border rounded-2xl md:col-span-1 shadow-sm flex flex-col justify-end">
                            <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-2 flex items-center gap-2">
                                <Layers size={14} className="text-primary"/> Select Account
                            </p>
                            <Combobox
                                options={accounts}
                                value={selectedAccount}
                                onChange={(val) => setSelectedAccount(val)}
                                placeholder="Search account..."
                            />
                        </div>
                    )}

                    {/* Date Selection */}
                    <div className={cn(
                        "p-5 bg-card border border-border rounded-2xl flex flex-col md:flex-row gap-4 md:items-end shadow-sm",
                        (reportPath === 'ledger' || reportPath === 'stock-ledger') ? "md:col-span-3" : "md:col-span-4 lg:col-span-3"
                    )}>
                        <div className="flex-1">
                            <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-2 flex items-center gap-2">
                                <Calendar size={14} className="text-primary"/> Start Date
                            </p>
                            <input
                                type="date"
                                value={dateRange.start}
                                onChange={(e) => setDateRange({ ...dateRange, start: e.target.value })}
                                className="w-full h-11 px-3 bg-background border border-border rounded-xl font-mono text-sm outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary font-semibold text-foreground"
                            />
                        </div>
                        <div className="flex-1">
                            <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-2 flex items-center gap-2">
                                <Calendar size={14} className="text-primary"/> End Date
                            </p>
                            <input
                                type="date"
                                value={dateRange.end}
                                onChange={(e) => setDateRange({ ...dateRange, end: e.target.value })}
                                className="w-full h-11 px-3 bg-background border border-border rounded-xl font-mono text-sm outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary font-semibold text-foreground"
                            />
                        </div>
                        <button 
                            onClick={fetchData} 
                            className="px-6 py-2.5 bg-primary/10 text-primary font-semibold rounded-xl hover:bg-primary/15 transition-colors border border-primary/25 whitespace-nowrap h-11 cursor-pointer"
                        >
                            Apply Filters
                        </button>
                    </div>
                </div>

                {/* REPORT CONTENT AREA */}
                <div className={cn("min-h-[400px]", isPrintPreviewOpen && "print:hidden")}>
                    <div className="print:block print:w-full print:!bg-white print:!text-slate-900 print:px-2 print:py-1">
                        {/* PRINT ONLY LETTERHEAD HEADER */}
                        <div className="hidden print:block">
                            <ReportPrintHeader
                                companyName={effectiveCompanyName}
                                companyAddress={effectiveCompanyAddress}
                                companyPhone={effectiveCompanyPhone}
                                companyEmail={effectiveCompanyEmail}
                                reportTitle={reportType}
                                period={dateRange.start && dateRange.end ? `Period: ${new Date(dateRange.start).toLocaleDateString()} - ${new Date(dateRange.end).toLocaleDateString()}` : undefined}
                                filters={currentPrintFilters}
                            />
                        </div>

                        <div className="print:hidden">{renderReportContent(false)}</div>
                        {!isPrintPreviewOpen && (
                            <>
                                <div className="hidden print:block">{renderReportContent(true)}</div>

                                {/* PRINT ONLY SIGNATURE FOOTER */}
                                <div className="hidden print:block">
                                    <ReportPrintFooter />
                                </div>
                            </>
                        )}
                    </div>
                </div>

                {/* REALISTIC ON-SCREEN A4 PRINT PREVIEW MODAL */}
                <ReportPrintPreviewModal
                    isOpen={isPrintPreviewOpen}
                    onClose={() => setIsPrintPreviewOpen(false)}
                    companyName={effectiveCompanyName}
                    companyAddress={effectiveCompanyAddress}
                    companyPhone={effectiveCompanyPhone}
                    companyEmail={effectiveCompanyEmail}
                    reportTitle={reportType}
                    period={dateRange.start && dateRange.end ? `Period: ${new Date(dateRange.start).toLocaleDateString()} - ${new Date(dateRange.end).toLocaleDateString()}` : undefined}
                    filters={currentPrintFilters}
                >
                    {renderReportContent(true)}
                </ReportPrintPreviewModal>
            </div>
        </MainLayout>
    );
}
