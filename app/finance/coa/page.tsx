'use client';

import React, { useEffect, useState } from 'react';
import MainLayout from '@/components/MainLayout';
import Combobox from '@/components/Combobox';
import {
    BookOpen, Plus, Search, ChevronDown,
    ChevronRight, Folder, FileText,
    Edit3, Trash2, PieChart, Layers, Info, X as CloseIcon,
    Sparkles, CheckCircle2, AlertCircle
} from 'lucide-react';

interface Account {
    id: string;
    code: string;
    name: string;
    type: 'ASSET' | 'LIABILITY' | 'EQUITY' | 'REVENUE' | 'EXPENSE' | 'INCOME';
    description: string | null;
    parentId: string | null;
    openingBalance?: number | string;
    openingBalanceType?: 'DR' | 'CR';
    isPosting: boolean;
    children?: Account[];
    _count?: { children: number };
}

export default function ChartOfAccountsPage() {
    const [accounts, setAccounts] = useState<Account[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
    const [showModal, setShowModal] = useState(false);
    const [editingAccount, setEditingAccount] = useState<Account | null>(null);
    const [seeding, setSeeding] = useState(false);
    const [seedResult, setSeedResult] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
    const [formData, setFormData] = useState({
        id: '',
        code: '',
        name: '',
        type: 'EXPENSE' as any,
        description: '',
        parentId: '',
        isPosting: true,
        openingBalance: '0',
        openingBalanceType: 'DR' as 'DR' | 'CR'
    });

    useEffect(() => {
        fetchAccounts();
    }, []);

    // Handle ESC key to close modal
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                setShowModal(false);
            }
        };
        if (showModal) {
            window.addEventListener('keydown', handleKeyDown);
        }
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [showModal]);

    const getAuthHeaders = () => ({
        'Authorization': `Bearer ${localStorage.getItem('token')}`,
        'x-company-id': localStorage.getItem('activeCompanyId') || '',
    });

    const fetchAccounts = async () => {
        try {
            const res = await fetch('/api/accounts', { headers: getAuthHeaders() });
            if (res.ok) {
                const data = await res.json();
                setAccounts(data.accounts);
            }
        } catch (err) {
            console.error('Fetch accounts failed');
        } finally {
            setLoading(false);
        }
    };

    const handleSeedCOA = async () => {
        if (!confirm('Yeh action standard Pakistani Chart of Accounts seed karega.\n\nPehle se moujood accounts update NAHI honge (idempotent).\n\nContinue?')) return;
        setSeeding(true);
        setSeedResult(null);
        try {
            const res = await fetch('/api/finance/coa/seed', {
                method: 'POST',
                headers: getAuthHeaders()
            });
            const data = await res.json();
            if (data.success) {
                setSeedResult({ type: 'success', message: `✓ ${data.data.created} accounts created, ${data.data.skipped} already existed` });
                fetchAccounts();
                setExpandedIds(new Set()); // reset expand state
            } else {
                setSeedResult({ type: 'error', message: data.error || 'Seed failed' });
            }
        } catch (err) {
            setSeedResult({ type: 'error', message: 'Network error. Please try again.' });
        } finally {
            setSeeding(false);
            setTimeout(() => setSeedResult(null), 6000);
        }
    };

    useEffect(() => {
        const fetchSuggestedCode = async () => {
            if (!formData.parentId || editingAccount) return;
            try {
                const res = await fetch(`/api/accounts?suggestCode=true&parentId=${formData.parentId}`, {
                    headers: getAuthHeaders()
                });
                if (res.ok) {
                    const data = await res.json();
                    if (data.nextCode) {
                        setFormData(prev => ({ ...prev, code: data.nextCode }));
                    }
                }
            } catch (err) {
                console.error('Fetch suggested code failed');
            }
        };
        fetchSuggestedCode();
    }, [formData.parentId, editingAccount]);

    const buildTree = (list: Account[], parentId: string | null = null): Account[] => {
        return list
            .filter(a => a.parentId === parentId)
            .map(a => ({ ...a, children: buildTree(list, a.id) }));
    };

    const toggleExpand = (id: string) => {
        const next = new Set(expandedIds);
        if (next.has(id)) next.delete(id);
        else next.add(id);
        setExpandedIds(next);
    };

    const toggleAllExpand = () => {
        if (expandedIds.size > accounts.length / 2) {
            setExpandedIds(new Set());
        } else {
            setExpandedIds(new Set(accounts.map(a => a.id)));
        }
    };

    const handleSaveAccount = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            const method = editingAccount ? 'PATCH' : 'POST';
            const res = await fetch('/api/accounts', {
                method,
                headers: {
                    'Content-Type': 'application/json',
                    ...getAuthHeaders()
                },
                body: JSON.stringify(formData),
            });

            if (res.ok) {
                setShowModal(false);
                fetchAccounts();
            } else {
                const data = await res.json();
                alert(data.error || 'Failed to save account');
            }
        } catch (err) {
            console.error('Save account error:', err);
        }
    };

    const handleDeleteAccount = async (id: string) => {
        if (!confirm('Are you sure you want to delete this account? This will check for children and transactions.')) return;
        try {
            const res = await fetch(`/api/accounts?id=${id}`, {
                method: 'DELETE',
                headers: getAuthHeaders()
            });
            if (res.ok) {
                fetchAccounts();
            } else {
                const data = await res.json();
                alert(data.error || 'Failed to delete account');
            }
        } catch (err) {
            console.error('Delete account error:', err);
        }
    };

    const getFilteredAccounts = () => {
        if (!searchTerm) return accounts;

        const term = searchTerm.toLowerCase();
        const matches = accounts.filter(a =>
            a.name.toLowerCase().includes(term) ||
            a.code.toLowerCase().includes(term) ||
            a.type.toLowerCase().includes(term)
        );

        const resultIds = new Set<string>();
        matches.forEach(match => {
            resultIds.add(match.id);
            // Add all parents
            let parentId = match.parentId;
            while (parentId) {
                const parent = accounts.find(a => a.id === parentId);
                if (parent && !resultIds.has(parentId)) {
                    resultIds.add(parentId);
                    parentId = parent.parentId;
                } else {
                    break;
                }
            }
        });

        return accounts.filter(a => resultIds.has(a.id));
    };

    const filteredAccounts = getFilteredAccounts();
    const tree = buildTree(filteredAccounts);

    useEffect(() => {
        if (searchTerm) {
            setExpandedIds(new Set(filteredAccounts.map(a => a.id)));
        }
    }, [searchTerm, accounts]);

    const renderNode = (node: Account, depth: number = 0) => {
        const isExpanded = expandedIds.has(node.id);
        const hasChildren = node.children && node.children.length > 0;
        const indentPx = Math.min(depth, 5) * 18;

        return (
            <div key={node.id} className="select-none">
                <div
                    className={`flex items-center justify-between gap-2 sm:gap-3 group py-2.5 sm:py-3 px-3 sm:px-4 rounded-xl transition-all ${
                        depth === 0
                            ? 'bg-gradient-to-r from-card via-primary/[0.03] to-primary/[0.08] border border-primary/20 mb-2 shadow-sm hover:border-primary/40'
                            : 'hover:bg-primary/[0.05] border border-transparent hover:border-primary/15'
                    }`}
                    style={{ marginLeft: `${indentPx}px` }}
                >
                    <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
                        <button
                            type="button"
                            onClick={() => hasChildren && toggleExpand(node.id)}
                            className={`p-1 rounded-lg transition-colors shrink-0 ${hasChildren ? 'text-muted-foreground hover:text-foreground hover:bg-muted/40 cursor-pointer' : 'text-transparent cursor-default'}`}
                            aria-label={isExpanded ? 'Collapse' : 'Expand'}
                        >
                            {isExpanded ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
                        </button>

                        <div className={`size-9 sm:size-10 rounded-xl flex items-center justify-center shrink-0 transition-transform duration-300 group-hover:scale-105 ${
                            node.type === 'ASSET' ? 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25' :
                            node.type === 'LIABILITY' ? 'bg-amber-500/12 text-amber-600 dark:text-amber-400 border border-amber-500/25' :
                            node.type === 'REVENUE' || node.type === 'INCOME' ? 'bg-primary/12 text-primary border border-primary/25' :
                            'bg-rose-500/12 text-rose-600 dark:text-rose-400 border border-rose-500/25'
                        }`}>
                            {hasChildren ? <Folder className="size-4" /> : <FileText className="size-4" />}
                        </div>

                        <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-sm font-bold text-foreground truncate">{node.name}</span>
                                <span className="text-[10px] font-mono font-bold text-muted-foreground uppercase tracking-wider bg-muted/60 px-2 py-0.5 rounded-md border border-border shrink-0">
                                    {node.code}
                                </span>
                            </div>
                            <p className="text-[10px] text-muted-foreground font-bold uppercase tracking-wider mt-0.5">{node.type}</p>
                        </div>
                    </div>

                    <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                        <div className="hidden min-[480px]:block">
                            {node.isPosting ? (
                                <span className="px-2 py-0.5 rounded-full text-[10px] uppercase font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25">
                                    Posting
                                </span>
                            ) : (
                                <span className="px-2 py-0.5 rounded-full text-[10px] uppercase font-bold bg-muted text-muted-foreground border border-border">
                                    Group
                                </span>
                            )}
                        </div>

                        <div className="opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity flex items-center gap-1">
                            <button
                                type="button"
                                onClick={() => {
                                    setEditingAccount(node);
                                    setFormData({
                                        id: node.id,
                                        code: node.code,
                                        name: node.name,
                                        type: node.type,
                                        description: node.description || '',
                                        parentId: node.parentId || '',
                                        isPosting: node.isPosting,
                                        openingBalance: node.openingBalance?.toString() || '0',
                                        openingBalanceType: node.openingBalanceType || 'DR' as any
                                    });
                                    setShowModal(true);
                                }}
                                title="Edit Account"
                                className="p-1.5 sm:p-2 rounded-lg bg-card border border-border text-muted-foreground hover:text-primary hover:border-primary/40 transition-all cursor-pointer"
                            >
                                <Edit3 className="size-3.5 sm:size-4" />
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    setEditingAccount(null);
                                    setFormData({
                                        id: '',
                                        code: '',
                                        name: '',
                                        type: node.type,
                                        description: '',
                                        parentId: node.id,
                                        isPosting: true,
                                        openingBalance: '0',
                                        openingBalanceType: 'DR'
                                    });
                                    setShowModal(true);
                                }}
                                title="Add Child Account"
                                className="p-1.5 sm:p-2 rounded-lg bg-card border border-border text-muted-foreground hover:text-emerald-500 hover:border-emerald-500/40 transition-all cursor-pointer"
                            >
                                <Plus className="size-3.5 sm:size-4" />
                            </button>
                            <button
                                type="button"
                                onClick={() => handleDeleteAccount(node.id)}
                                title="Delete Account"
                                className="p-1.5 sm:p-2 rounded-lg bg-card border border-border text-muted-foreground hover:text-destructive hover:border-destructive/40 transition-all cursor-pointer"
                            >
                                <Trash2 className="size-3.5 sm:size-4" />
                            </button>
                        </div>
                    </div>
                </div>
                {isExpanded && hasChildren && (
                    <div className="animate-in slide-in-from-top-1 duration-200">
                        {node.children!.map(child => renderNode(child, depth + 1))}
                    </div>
                )}
            </div>
        );
    };

    return (
        <MainLayout>
            <div className="space-y-6 sm:space-y-7">
                {/* Header */}
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                    <div className="space-y-1 min-w-0">
                        <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.12em] text-primary">
                            Financial Structure &amp; Hierarchy
                        </span>
                        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
                            Chart of Accounts
                        </h1>
                        <p className="text-xs sm:text-sm text-muted-foreground">
                            Organize Assets, Liabilities, Equity, Income &amp; Expenses
                        </p>
                    </div>
                    <div className="flex flex-col sm:flex-row gap-2.5 w-full sm:w-auto shrink-0">
                        <button
                            type="button"
                            onClick={toggleAllExpand}
                            className="w-full sm:w-auto h-10 px-4 border border-border bg-card hover:bg-muted/40 text-foreground rounded-xl text-sm font-semibold transition-colors flex items-center justify-center gap-2 cursor-pointer"
                        >
                            <Layers className="size-4 shrink-0" />
                            <span>{expandedIds.size > accounts.length / 2 ? 'Collapse All' : 'Full Expand'}</span>
                        </button>
                        {accounts.length === 0 && (
                            <button
                                type="button"
                                onClick={handleSeedCOA}
                                disabled={seeding}
                                className="w-full sm:w-auto h-10 px-4 bg-emerald-600 text-white rounded-xl text-sm font-semibold shadow-sm hover:bg-emerald-500 transition-all flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
                            >
                                {seeding ? (
                                    <><div className="size-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> Seeding...</>
                                ) : (
                                    <><Sparkles className="size-4" /> Auto Seed COA</>
                                )}
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={() => {
                                setEditingAccount(null);
                                setFormData({ id: '', code: '', name: '', type: 'ASSET', description: '', parentId: '', isPosting: true, openingBalance: '0', openingBalanceType: 'DR' });
                                setShowModal(true);
                            }}
                            className="w-full sm:w-auto h-10 px-4 bg-primary text-primary-foreground hover:bg-primary/90 rounded-xl text-sm font-semibold shadow-sm transition-all active:scale-[0.98] flex items-center justify-center gap-2 cursor-pointer"
                        >
                            <Plus className="size-4 shrink-0" strokeWidth={2.5} />
                            <span>New Account</span>
                        </button>
                    </div>
                </div>

                {/* Seed Result Toast */}
                {seedResult && (
                    <div className={`flex items-center gap-3 px-4 py-3.5 rounded-xl border text-xs sm:text-sm font-semibold animate-in slide-in-from-top-2 duration-300 ${
                        seedResult.type === 'success'
                            ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-600 dark:text-emerald-400'
                            : 'bg-destructive/10 border-destructive/30 text-destructive'
                    }`}>
                        {seedResult.type === 'success' ? <CheckCircle2 className="size-4 shrink-0" /> : <AlertCircle className="size-4 shrink-0" />}
                        <span>{seedResult.message}</span>
                    </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-stretch">
                    <div className="sm:col-span-8 lg:col-span-9 flex items-center">
                        <div className="relative group w-full">
                            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground group-focus-within:text-primary transition-colors size-4" />
                            <input
                                type="text"
                                placeholder="Search by name, code or type..."
                                className="w-full h-11 bg-card border border-border rounded-xl pl-10 pr-4 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary transition-all shadow-sm"
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                            />
                        </div>
                    </div>
                    <div className="sm:col-span-4 lg:col-span-3 group p-4 bg-gradient-to-br from-card via-primary/[0.04] to-primary/[0.12] border border-primary/25 rounded-xl shadow-sm flex items-center justify-between">
                        <div>
                            <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-[0.12em] mb-0.5">Total Accounts</p>
                            <p className="text-2xl font-extrabold font-mono tabular-nums text-foreground">{accounts.length}</p>
                        </div>
                        <div className="size-10 bg-primary/10 text-primary border border-primary/20 rounded-xl flex items-center justify-center transition-all duration-300 group-hover:scale-110 group-hover:rotate-6">
                            <PieChart className="size-5" />
                        </div>
                    </div>
                </div>

                <div className="bg-card rounded-2xl p-3 sm:p-5 border border-border shadow-sm min-h-[380px]">
                    {loading ? (
                        <div className="h-[300px] flex flex-col items-center justify-center">
                            <div className="animate-spin size-8 border-4 border-primary border-t-transparent rounded-full mb-3" />
                            <p className="text-muted-foreground font-bold uppercase tracking-widest text-[11px]">Loading Hierarchy...</p>
                        </div>
                    ) : tree.length === 0 ? (
                        <div className="h-[300px] flex flex-col items-center justify-center text-muted-foreground">
                            <BookOpen className="size-10 mb-3 opacity-40" />
                            <p className="text-sm font-semibold text-foreground">No accounts found</p>
                            <p className="text-xs text-muted-foreground mt-1">Try adjusting your search or create a new account.</p>
                        </div>
                    ) : (
                        <div className="space-y-1">
                            {tree.map(node => renderNode(node))}
                        </div>
                    )}
                </div>

                {/* Info Card */}
                <div className="bg-gradient-to-br from-card via-primary/[0.02] to-primary/[0.07] border border-primary/20 p-5 sm:p-6 rounded-xl flex items-start gap-4 shadow-sm">
                    <div className="size-10 rounded-xl bg-primary/10 text-primary border border-primary/20 flex items-center justify-center shrink-0">
                        <Info className="size-5" />
                    </div>
                    <div className="min-w-0">
                        <h4 className="text-sm font-bold text-foreground mb-1">Hierarchy Management</h4>
                        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                            Use the Chart of Accounts to define your financial reporting structure. Parent accounts act as headers (aggregators), while child accounts are used for direct transaction entries.
                        </p>
                    </div>
                </div>

                {/* Management Modal */}
                {showModal && (
                    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 lg:p-6">
                        <div className="relative bg-card border border-border w-full max-w-2xl rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh] animate-in zoom-in-95 duration-200">
                            <div className="p-4 sm:p-6 border-b border-border flex justify-between items-center bg-muted/20">
                                <div>
                                    <h3 className="text-base sm:text-lg font-bold text-foreground">{editingAccount ? 'Edit Account' : 'New Account'}</h3>
                                    <p className="text-muted-foreground text-xs mt-0.5">Manage Financial Structure</p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setShowModal(false)}
                                    className="p-2 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-xl transition-colors cursor-pointer"
                                    aria-label="Close modal"
                                >
                                    <CloseIcon className="size-5" />
                                </button>
                            </div>
                            <form onSubmit={handleSaveAccount} className="p-4 sm:p-6 space-y-4 overflow-y-auto flex-1">
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <div className="space-y-1.5">
                                        <label className="text-xs font-semibold text-foreground block">Account Code</label>
                                        <input
                                            required
                                            className="w-full h-10 bg-background border border-border rounded-xl px-3.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary font-mono transition-all placeholder:text-muted-foreground"
                                            value={formData.code}
                                            onChange={e => setFormData({ ...formData, code: e.target.value })}
                                            placeholder="e.g. 1000"
                                        />
                                    </div>
                                    <div className="space-y-1.5">
                                        <label className="text-xs font-semibold text-foreground block">Type</label>
                                        <select
                                            className="w-full h-10 bg-background border border-border rounded-xl px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary font-semibold transition-all"
                                            value={formData.type}
                                            onChange={e => setFormData({ ...formData, type: e.target.value as any })}
                                        >
                                            <option value="ASSET">Asset</option>
                                            <option value="LIABILITY">Liability</option>
                                            <option value="EQUITY">Equity</option>
                                            <option value="REVENUE">Revenue</option>
                                            <option value="EXPENSE">Expense</option>
                                        </select>
                                    </div>
                                </div>
                                <div className="space-y-1.5">
                                    <label className="text-xs font-semibold text-foreground block">Account Name</label>
                                    <input
                                        required
                                        className="w-full h-10 bg-background border border-border rounded-xl px-3.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary transition-all placeholder:text-muted-foreground"
                                        value={formData.name}
                                        onChange={e => setFormData({ ...formData, name: e.target.value })}
                                        placeholder="e.g. Cash in Hand"
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <label className="text-xs font-semibold text-foreground block">Parent Account</label>
                                    <Combobox
                                        options={[
                                            { value: '', label: 'Root Account (No Parent)' },
                                            ...accounts
                                                .filter(a => a.id !== formData.id)
                                                .map(a => ({ value: a.id, label: `(${a.code}) ${a.name}` }))
                                        ]}
                                        value={formData.parentId}
                                        onChange={(pid) => {
                                            const parent = accounts.find(a => a.id === pid);
                                            setFormData({
                                                ...formData,
                                                parentId: pid,
                                                type: parent ? parent.type : formData.type
                                            });
                                        }}
                                        placeholder="Select parent account..."
                                    />
                                </div>
                                <div className="pt-1">
                                    <label className="flex items-center gap-3 cursor-pointer select-none">
                                        <div className="relative">
                                            <input
                                                type="checkbox"
                                                className="peer sr-only"
                                                checked={formData.isPosting}
                                                onChange={e => setFormData({ ...formData, isPosting: e.target.checked })}
                                            />
                                            <div className="w-10 h-6 bg-input rounded-full peer-checked:bg-primary transition-colors"></div>
                                            <div className="absolute left-1 top-1 w-4 h-4 bg-card rounded-full transition-transform peer-checked:translate-x-4 shadow-sm"></div>
                                        </div>
                                        <div>
                                            <p className="text-xs sm:text-sm font-semibold text-foreground">Is Posting Account?</p>
                                            <p className="text-[11px] text-muted-foreground">Allow transactions to be posted to this account</p>
                                        </div>
                                    </label>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <div className="space-y-1.5">
                                        <label className="text-xs font-semibold text-foreground block">Opening Balance</label>
                                        <input
                                            type="number"
                                            className="w-full h-10 bg-background border border-border rounded-xl px-3.5 text-sm font-mono text-foreground focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary transition-all placeholder:text-muted-foreground"
                                            value={formData.openingBalance}
                                            onChange={e => setFormData({ ...formData, openingBalance: e.target.value })}
                                            placeholder="0.00"
                                        />
                                    </div>
                                    <div className="space-y-1.5">
                                        <label className="text-xs font-semibold text-foreground block">Balance Type</label>
                                        <select
                                            className="w-full h-10 bg-background border border-border rounded-xl px-3 text-sm font-semibold text-foreground focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary transition-all"
                                            value={formData.openingBalanceType}
                                            onChange={e => setFormData({ ...formData, openingBalanceType: e.target.value as any })}
                                        >
                                            <option value="DR">Debit (DR)</option>
                                            <option value="CR">Credit (CR)</option>
                                        </select>
                                    </div>
                                </div>
                                <div className="space-y-1.5">
                                    <label className="text-xs font-semibold text-foreground block">Description</label>
                                    <textarea
                                        rows={2}
                                        className="w-full bg-background border border-border rounded-xl p-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary transition-all placeholder:text-muted-foreground resize-none"
                                        value={formData.description}
                                        onChange={e => setFormData({ ...formData, description: e.target.value })}
                                        placeholder="Optional description"
                                    />
                                </div>
                                <div className="flex flex-col-reverse sm:flex-row gap-3 pt-3 border-t border-border/60">
                                    <button
                                        type="button"
                                        onClick={() => setShowModal(false)}
                                        className="flex-1 h-10 px-4 rounded-xl border border-border bg-card text-foreground text-sm font-semibold hover:bg-muted/40 transition-colors cursor-pointer"
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        type="submit"
                                        className="flex-1 h-10 bg-primary hover:bg-primary/90 text-primary-foreground font-semibold rounded-xl text-sm shadow-sm transition-all active:scale-[0.98] cursor-pointer"
                                    >
                                        {editingAccount ? 'Update Account' : 'Create Account'}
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
