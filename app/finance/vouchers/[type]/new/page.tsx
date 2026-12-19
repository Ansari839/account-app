"use client";

import React, { useState, useEffect } from 'react';
import MainLayout from '@/components/MainLayout';
import { authenticatedFetch } from '@/lib/api-client';
import { useNotifications } from '@/context/NotificationContext';
import { useParams, useRouter } from 'next/navigation';
import Combobox from '@/components/Combobox';
import { 
    Calendar, FileText, AlignLeft, 
    Trash2, Plus, ArrowLeft, 
    CheckCircle2, AlertTriangle, Save, RefreshCw
} from 'lucide-react';

interface JournalLine {
    accountId: string;
    debit: string | number;
    credit: string | number;
    narration: string;
}

export default function VoucherCreatePage() {
    const { type } = useParams();
    const router = useRouter();
    const { showNotification } = useNotifications();

    // State
    const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
    const [reference, setReference] = useState('');
    const [narration, setNarration] = useState('');
    const [lines, setLines] = useState<JournalLine[]>([
        { accountId: '', debit: '', credit: '', narration: '' },
        { accountId: '', debit: '', credit: '', narration: '' }
    ]);
    const [accounts, setAccounts] = useState<any[]>([]);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [editingCell, setEditingCell] = useState<string | null>(null);
    const [headerAccountId, setHeaderAccountId] = useState('');

    // Contra Specific State
    const [contraFrom, setContraFrom] = useState('');
    const [contraTo, setContraTo] = useState('');
    const [contraAmount, setContraAmount] = useState('');

    // Draft State
    const [draftData, setDraftData] = useState<any>(null);

    // Load Accounts
    useEffect(() => {
        authenticatedFetch('/api/accounts?isPosting=true')
            .then(res => res.json())
            .then(json => {
                if (json.accounts) {
                    setAccounts(json.accounts);
                }
            });
    }, []);

    // Load Draft from Local Storage on Mount
    useEffect(() => {
        const saved = localStorage.getItem(`draft_voucher_${type}`);
        if (saved) {
            try {
                const parsed = JSON.parse(saved);
                setDraftData(parsed);
            } catch (e) {
                console.error("Failed to parse draft", e);
            }
        }
    }, [type]);

    // Auto-Save Draft to Local Storage
    useEffect(() => {
        // Skip saving if a draft is awaiting user decision
        if (draftData) return;

        // Only save if there is actual data
        const hasData = lines.some(l => l.accountId || l.debit || l.credit || l.narration) || reference || narration || (type === 'contra' ? (contraFrom || contraTo || contraAmount) : headerAccountId);
        
        if (hasData) {
            const stateToSave = { date, reference, narration, headerAccountId, lines, contraFrom, contraTo, contraAmount };
            localStorage.setItem(`draft_voucher_${type}`, JSON.stringify(stateToSave));
        }
    }, [date, reference, narration, headerAccountId, lines, contraFrom, contraTo, contraAmount, type, draftData]);

    const restoreDraft = () => {
        if (draftData) {
            if (draftData.date) setDate(draftData.date);
            if (draftData.reference) setReference(draftData.reference);
            if (draftData.narration) setNarration(draftData.narration);
            if (draftData.headerAccountId) setHeaderAccountId(draftData.headerAccountId);
            if (draftData.lines && draftData.lines.length > 0) setLines(draftData.lines);
            if (draftData.contraFrom) setContraFrom(draftData.contraFrom);
            if (draftData.contraTo) setContraTo(draftData.contraTo);
            if (draftData.contraAmount) setContraAmount(draftData.contraAmount);
            setDraftData(null);
        }
    };

    const discardDraft = () => {
        setDraftData(null);
        localStorage.removeItem(`draft_voucher_${type}`);
    };

    // Helper: Totals
    const totalDebit = lines.reduce((sum, l) => sum + (Number(l.debit) || 0), 0);
    const totalCredit = lines.reduce((sum, l) => sum + (Number(l.credit) || 0), 0);
    const isGridBalanced = Math.abs(totalDebit - totalCredit) < 0.01;
    const isBalanced = (type === 'payment' || type === 'receipt') ? true : (type === 'contra' ? (contraFrom && contraTo && Number(contraAmount) > 0) : isGridBalanced);

    // Handlers
    const addLine = () => {
        const newIndex = lines.length;
        setLines([...lines, { accountId: '', debit: '', credit: '', narration: '' }]);
        setTimeout(() => {
            const el = document.getElementById(`combobox-line-${newIndex}`);
            if (el) el.focus();
        }, 50);
    };

    const handleGridKeyDown = (e: React.KeyboardEvent, rowIndex: number, field: string) => {
        const fields = (type === 'journal' || type === 'contra') 
            ? ['combobox', 'narration', 'debit', 'credit']
            : ['combobox', 'narration', 'amount'];
        const colIndex = fields.indexOf(field);
        const cellId = `${field}-${rowIndex}`;
        const isEditing = editingCell === cellId;
        
        if (e.key === 'F2') {
            e.preventDefault();
            setEditingCell(cellId);
            return;
        }

        if (e.key === 'Enter') {
            e.preventDefault();
            if (isEditing) {
                setEditingCell(null);
                if (rowIndex < lines.length - 1) document.getElementById(`${field}-line-${rowIndex + 1}`)?.focus();
            } else {
                setEditingCell(cellId);
            }
            return;
        }

        if (e.key === 'Escape') {
            setEditingCell(null);
            return;
        }
        
        if (!isEditing) {
            if (e.key === 'ArrowUp') {
                e.preventDefault();
                if (rowIndex > 0) document.getElementById(`${field}-line-${rowIndex - 1}`)?.focus();
            } else if (e.key === 'ArrowDown') {
                e.preventDefault();
                if (rowIndex < lines.length - 1) document.getElementById(`${field}-line-${rowIndex + 1}`)?.focus();
            } else if (e.key === 'ArrowLeft') {
                e.preventDefault();
                if (colIndex > 0) document.getElementById(`${fields[colIndex - 1]}-line-${rowIndex}`)?.focus();
                else if (rowIndex > 0) document.getElementById(`${fields[fields.length - 1]}-line-${rowIndex - 1}`)?.focus();
            } else if (e.key === 'ArrowRight') {
                e.preventDefault();
                if (colIndex < fields.length - 1) document.getElementById(`${fields[colIndex + 1]}-line-${rowIndex}`)?.focus();
                else if (rowIndex < lines.length - 1) document.getElementById(`${fields[0]}-line-${rowIndex + 1}`)?.focus();
            } else if (e.key.length === 1 && !e.ctrlKey && !e.altKey && !e.metaKey && field !== 'combobox') {
                setEditingCell(cellId);
                // If it's a number, and they start typing, we clear the previous value for Excel feel
                if (field === 'debit' || field === 'credit' || field === 'amount') {
                    if (/^[0-9.]$/.test(e.key)) {
                        const amountField = field === 'amount' ? (type === 'payment' ? 'debit' : 'credit') : field;
                        updateLine(rowIndex, { [amountField]: '' });
                    }
                } else if (field === 'narration') {
                    updateLine(rowIndex, { narration: '' });
                }
            }
        } else {
            // In edit mode
            if (e.key === 'ArrowUp') {
                e.preventDefault();
                setEditingCell(null);
                if (rowIndex > 0) document.getElementById(`${field}-line-${rowIndex - 1}`)?.focus();
            } else if (e.key === 'ArrowDown') {
                e.preventDefault();
                setEditingCell(null);
                if (rowIndex < lines.length - 1) document.getElementById(`${field}-line-${rowIndex + 1}`)?.focus();
            }
        }
    };

    const removeLine = (index: number) => {
        const minLines = (type === 'payment' || type === 'receipt') ? 1 : 2;
        if (lines.length <= minLines) {
            showNotification('error', `Voucher must have at least ${minLines} line${minLines > 1 ? 's' : ''}`);
            return;
        }
        setLines(lines.filter((_, i) => i !== index));
    };

    const updateLine = (index: number, updates: Partial<JournalLine>) => {
        setLines(prevLines => {
            const newLines = [...prevLines];
            newLines[index] = { ...newLines[index], ...updates };
            return newLines;
        });
    };

    const handleSubmit = async () => {
        // Validate Amounts
        const hasInvalidAmounts = lines.some(l => {
            const d = Number(l.debit) || 0;
            const c = Number(l.credit) || 0;
            return (d === 0 && c === 0) || (d < 0 || c < 0);
        });

        if (hasInvalidAmounts) {
            showNotification('error', 'All lines must have a valid non-zero amount');
            return;
        }

        if (lines.some(l => !l.accountId)) {
            showNotification('error', 'All lines must have an account selected');
            return;
        }

        if ((type === 'payment' || type === 'receipt') && !headerAccountId) {
            showNotification('error', `Please select a ${type === 'payment' ? 'Payment' : 'Receipt'} Account in the header`);
            return;
        }
        
        if (type === 'contra' && (!contraFrom || !contraTo || Number(contraAmount) <= 0)) {
            showNotification('error', 'Please fill all Contra transfer details correctly');
            return;
        }

        if (type !== 'contra' && !isBalanced) {
            showNotification('error', 'Voucher is not balanced');
            return;
        }

        setIsSubmitting(true);
        try {
            let submitLines = lines.map(l => ({
                accountId: l.accountId,
                debit: Number(l.debit) || 0,
                credit: Number(l.credit) || 0,
                narration: l.narration
            }));

            if (type === 'payment') {
                submitLines.push({
                    accountId: headerAccountId,
                    debit: 0,
                    credit: totalDebit,
                    narration: 'Total Payment'
                });
            } else if (type === 'receipt') {
                submitLines.push({
                    accountId: headerAccountId,
                    debit: totalCredit,
                    credit: 0,
                    narration: 'Total Receipt'
                });
            } else if (type === 'contra') {
                submitLines = [
                    { accountId: contraFrom, credit: Number(contraAmount), debit: 0, narration: narration || 'Contra Transfer' },
                    { accountId: contraTo, debit: Number(contraAmount), credit: 0, narration: narration || 'Contra Transfer' }
                ];
            }

            const body = {
                type: (type as string || 'JOURNAL').toUpperCase(),
                date: new Date(date),
                reference,
                narration,
                lines: submitLines
            };

            const res = await authenticatedFetch('/api/finance/vouchers/journal', {
                method: 'POST',
                body: JSON.stringify(body)
            });

            const json = await res.json();
            if (json.success) {
                showNotification('success', 'Voucher saved successfully!');
                localStorage.removeItem(`draft_voucher_${type}`);
                router.push(`/finance/vouchers/${type || 'journal'}`);
            } else {
                showNotification('error', json.error || 'Failed to create voucher');
            }
        } catch (error) {
            showNotification('error', 'Network error');
        } finally {
            setIsSubmitting(false);
        }
    };

    const accountOptions = accounts.map(acc => ({
        value: acc.id,
        label: `${acc.code} - ${acc.name}`
    }));

    return (
        <MainLayout>
            <div className="space-y-6 sm:space-y-7">
                {/* Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-br from-card via-primary/[0.04] to-primary/[0.12] border border-primary/20 p-5 sm:p-6 rounded-2xl shadow-sm">
                    <div className="flex items-center gap-4 min-w-0">
                        <button 
                            type="button"
                            onClick={() => router.back()} 
                            className="size-10 bg-card border border-border text-foreground rounded-xl hover:bg-muted/50 hover:border-primary/40 flex items-center justify-center shrink-0 transition-all cursor-pointer shadow-sm"
                            aria-label="Go back"
                        >
                            <ArrowLeft className="size-5" />
                        </button>
                        <div className="min-w-0">
                            <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.12em] text-primary">
                                Create Financial Transaction
                            </span>
                            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground truncate">
                                New {type ? type.toString().charAt(0).toUpperCase() + type.toString().slice(1).toLowerCase() : ''} Voucher
                            </h1>
                        </div>
                    </div>
                </div>

                {draftData && (
                    <div className="bg-amber-500/10 border border-amber-500/30 p-4 sm:p-5 rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-sm">
                        <div className="flex items-center gap-3.5 text-amber-700 dark:text-amber-300">
                            <div className="size-10 rounded-xl bg-amber-500/20 flex items-center justify-center shrink-0">
                                <RefreshCw className="size-5" />
                            </div>
                            <div>
                                <p className="font-bold text-sm sm:text-base text-foreground">Unsaved Draft Found!</p>
                                <p className="text-xs sm:text-sm text-muted-foreground">Would you like to restore the data you were previously working on?</p>
                            </div>
                        </div>
                        <div className="flex gap-2.5 shrink-0">
                            <button 
                                type="button"
                                onClick={discardDraft} 
                                className="px-4 h-10 text-amber-700 dark:text-amber-300 hover:bg-amber-500/15 rounded-xl font-semibold text-xs sm:text-sm transition-all cursor-pointer"
                            >
                                Discard
                            </button>
                            <button 
                                type="button"
                                onClick={restoreDraft} 
                                className="px-4 h-10 bg-amber-500 hover:bg-amber-600 text-white rounded-xl font-semibold text-xs sm:text-sm transition-all shadow-sm cursor-pointer"
                            >
                                Restore Data
                            </button>
                        </div>
                    </div>
                )}

                <div className="bg-card border border-border p-4 sm:p-6 lg:p-8 rounded-2xl shadow-sm space-y-6">
                    {/* Header Fields */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
                        <div className="space-y-1.5">
                            <label className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                                <Calendar className="size-3.5 text-primary" /> Date
                            </label>
                            <input 
                                type="date" 
                                value={date} 
                                onChange={e => setDate(e.target.value)} 
                                className="w-full h-11 px-3.5 rounded-xl border border-border bg-background/60 font-mono text-sm text-foreground outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary transition-all" 
                            />
                        </div>
                        <div className="space-y-1.5">
                            <label className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                                <FileText className="size-3.5 text-primary" /> Reference
                            </label>
                            <input 
                                type="text" 
                                placeholder="e.g. INV-001" 
                                value={reference} 
                                onChange={e => setReference(e.target.value)} 
                                className="w-full h-11 px-3.5 rounded-xl border border-border bg-background/60 text-sm text-foreground outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary transition-all placeholder:text-muted-foreground" 
                            />
                        </div>
                        <div className="sm:col-span-2 lg:col-span-3 space-y-1.5">
                            <label className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                                <AlignLeft className="size-3.5 text-primary" /> Narration
                            </label>
                            <textarea 
                                placeholder="Description of the transaction..." 
                                value={narration} 
                                onChange={e => setNarration(e.target.value)} 
                                className="w-full p-3.5 rounded-xl border border-border bg-background/60 text-sm text-foreground outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary transition-all h-20 resize-none placeholder:text-muted-foreground" 
                            />
                        </div>
                        {(type === 'payment' || type === 'receipt') && (
                            <div className="sm:col-span-2 lg:col-span-3 space-y-1.5 pt-4 border-t border-border">
                                <label className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                                    <FileText className="size-3.5 text-primary" /> {type === 'payment' ? 'Pay From (Cash/Bank)' : 'Receive Into (Cash/Bank)'}
                                </label>
                                <Combobox
                                    options={accountOptions}
                                    value={headerAccountId}
                                    onChange={setHeaderAccountId}
                                    placeholder={`Select ${type === 'payment' ? 'Payment' : 'Receipt'} Account...`}
                                    className="w-full"
                                />
                            </div>
                        )}
                    </div>

                    {type === 'contra' ? (
                        <div className="border border-border rounded-2xl p-5 sm:p-6 bg-muted/20 space-y-5">
                            <h3 className="text-base sm:text-lg font-bold text-foreground border-b border-border pb-3">Transfer Details</h3>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                                <div className="space-y-1.5">
                                    <label className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                                        <FileText className="size-3.5 text-primary" /> Transfer From
                                    </label>
                                    <Combobox
                                        options={accountOptions}
                                        value={contraFrom}
                                        onChange={setContraFrom}
                                        placeholder="Select Source Account..."
                                        className="w-full"
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <label className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                                        <FileText className="size-3.5 text-primary" /> Transfer To
                                    </label>
                                    <Combobox
                                        options={accountOptions}
                                        value={contraTo}
                                        onChange={setContraTo}
                                        placeholder="Select Destination Account..."
                                        className="w-full"
                                    />
                                </div>
                                <div className="md:col-span-2 space-y-1.5 pt-3 border-t border-border">
                                    <label className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                                        <FileText className="size-3.5 text-primary" /> Amount
                                    </label>
                                    <input 
                                        type="number" 
                                        placeholder="0.00" 
                                        value={contraAmount} 
                                        onChange={e => setContraAmount(e.target.value)} 
                                        className="w-full h-12 px-4 text-xl font-mono rounded-xl border border-border bg-card outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary text-foreground transition-all" 
                                        step="any"
                                    />
                                </div>
                            </div>
                        </div>
                    ) : (
                        <>
                            {/* Lines Table */}
                            <div className="border border-primary/20 rounded-2xl bg-card overflow-visible">
                                <div className="overflow-x-auto">
                                    <table className="w-full min-w-[680px] text-sm text-left">
                                        <thead className="border-b border-primary/20 bg-primary/12 text-[11px] font-bold uppercase tracking-wider text-foreground">
                                            <tr>
                                                <th className="px-4 py-3.5 w-[35%] rounded-tl-2xl">Account</th>
                                                <th className="px-4 py-3.5 w-[30%]">Narration</th>
                                                {type === 'journal' || type === 'contra' ? (
                                                    <>
                                                        <th className="px-4 py-3.5 w-[15%] text-right">Debit</th>
                                                        <th className="px-4 py-3.5 w-[15%] text-right">Credit</th>
                                                    </>
                                                ) : (
                                                    <th className="px-4 py-3.5 w-[20%] text-right">Amount</th>
                                                )}
                                                <th className="px-4 py-3.5 w-12 text-center rounded-tr-2xl">Act</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-border/60">
                                            {lines.map((line, idx) => (
                                                <tr key={idx} className="group hover:bg-primary/[0.03] transition-colors">
                                                    <td className="p-2.5 align-top">
                                                        <Combobox
                                                            id={`combobox-line-${idx}`}
                                                            options={accountOptions}
                                                            value={line.accountId}
                                                            onChange={(val) => updateLine(idx, { accountId: val })}
                                                            onKeyDown={(e) => handleGridKeyDown(e, idx, 'combobox')}
                                                            placeholder="Select Account..."
                                                            className="w-full"
                                                        />
                                                    </td>
                                                    <td className="p-2.5 align-top">
                                                        <input
                                                            id={`narration-line-${idx}`}
                                                            type="text"
                                                            readOnly={editingCell !== `narration-${idx}`}
                                                            placeholder="Line Note"
                                                            className={`w-full h-[42px] px-3 rounded-xl border border-border bg-background/60 outline-none transition-all placeholder:text-muted-foreground text-foreground ${editingCell === `narration-${idx}` ? 'ring-2 ring-primary/30 border-primary cursor-text' : 'focus:ring-2 focus:ring-primary/20 focus:border-primary cursor-default select-none'}`}
                                                            value={line.narration}
                                                            onChange={e => updateLine(idx, { narration: e.target.value })}
                                                            onKeyDown={(e) => handleGridKeyDown(e, idx, 'narration')}
                                                            onDoubleClick={() => setEditingCell(`narration-${idx}`)}
                                                            onBlur={() => setEditingCell(null)}
                                                        />
                                                    </td>
                                                    {type === 'journal' || type === 'contra' ? (
                                                        <>
                                                            <td className="p-2.5 align-top">
                                                                <input
                                                                    id={`debit-line-${idx}`}
                                                                    type="number"
                                                                    readOnly={editingCell !== `debit-${idx}`}
                                                                    placeholder="0.00"
                                                                    className={`[appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none w-full h-[42px] text-right px-3 rounded-xl border border-border bg-background/60 outline-none transition-all placeholder:text-muted-foreground font-mono text-foreground ${editingCell === `debit-${idx}` ? 'ring-2 ring-primary/30 border-primary cursor-text' : 'focus:ring-2 focus:ring-primary/20 focus:border-primary cursor-default select-none'}`}
                                                                    value={line.debit}
                                                                    onChange={e => updateLine(idx, { debit: e.target.value, credit: '' })}
                                                                    onKeyDown={(e) => handleGridKeyDown(e, idx, 'debit')}
                                                                    onDoubleClick={() => setEditingCell(`debit-${idx}`)}
                                                                    onBlur={() => setEditingCell(null)}
                                                                    step="any"
                                                                />
                                                            </td>
                                                            <td className="p-2.5 align-top">
                                                                <input
                                                                    id={`credit-line-${idx}`}
                                                                    type="number"
                                                                    readOnly={editingCell !== `credit-${idx}`}
                                                                    placeholder="0.00"
                                                                    className={`[appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none w-full h-[42px] text-right px-3 rounded-xl border border-border bg-background/60 outline-none transition-all placeholder:text-muted-foreground font-mono text-foreground ${editingCell === `credit-${idx}` ? 'ring-2 ring-primary/30 border-primary cursor-text' : 'focus:ring-2 focus:ring-primary/20 focus:border-primary cursor-default select-none'}`}
                                                                    value={line.credit}
                                                                    onChange={e => updateLine(idx, { credit: e.target.value, debit: '' })}
                                                                    onKeyDown={(e) => handleGridKeyDown(e, idx, 'credit')}
                                                                    onDoubleClick={() => setEditingCell(`credit-${idx}`)}
                                                                    onBlur={() => setEditingCell(null)}
                                                                    step="any"
                                                                />
                                                            </td>
                                                        </>
                                                    ) : (
                                                        <td className="p-2.5 align-top">
                                                            <input
                                                                id={`amount-line-${idx}`}
                                                                type="number"
                                                                readOnly={editingCell !== `amount-${idx}`}
                                                                placeholder="0.00"
                                                                className={`[appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none w-full h-[42px] text-right px-3 rounded-xl border border-border bg-background/60 outline-none transition-all placeholder:text-muted-foreground font-mono text-foreground ${editingCell === `amount-${idx}` ? 'ring-2 ring-primary/30 border-primary cursor-text' : 'focus:ring-2 focus:ring-primary/20 focus:border-primary cursor-default select-none'}`}
                                                                value={type === 'payment' ? line.debit : line.credit}
                                                                onChange={e => updateLine(idx, type === 'payment' ? { debit: e.target.value, credit: '' } : { credit: e.target.value, debit: '' })}
                                                                onKeyDown={(e) => handleGridKeyDown(e, idx, 'amount')}
                                                                onDoubleClick={() => setEditingCell(`amount-${idx}`)}
                                                                onBlur={() => setEditingCell(null)}
                                                                step="any"
                                                            />
                                                        </td>
                                                    )}
                                                    <td className="p-2.5 align-middle text-center">
                                                        <button
                                                            type="button"
                                                            onClick={() => removeLine(idx)}
                                                            className="p-2 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-xl transition-colors cursor-pointer"
                                                            title="Remove Line"
                                                        >
                                                            <Trash2 className="size-4" />
                                                        </button>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>

                            <div className="flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-4">
                                <button 
                                    type="button"
                                    onClick={addLine} 
                                    className="text-sm font-semibold text-primary hover:bg-primary/10 border border-primary/20 flex items-center justify-center gap-2 px-4 h-10 rounded-xl transition-colors cursor-pointer"
                                >
                                    <Plus className="size-4" strokeWidth={2.5} />
                                    Add Another Line
                                </button>

                                {/* Totals Display */}
                                <div className="flex items-center justify-between sm:justify-end gap-6 sm:gap-10 text-right bg-gradient-to-br from-card via-primary/[0.03] to-primary/[0.09] px-5 py-4 rounded-xl border border-primary/20 shadow-sm">
                                    {type === 'journal' || type === 'contra' ? (
                                        <>
                                            <div>
                                                <div className="text-muted-foreground text-[10px] uppercase font-bold tracking-wider mb-1">Total Debit</div>
                                                <div className="text-xl sm:text-2xl font-mono font-extrabold tabular-nums text-foreground">
                                                    {totalDebit.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                                </div>
                                            </div>
                                            <div className="w-px bg-border h-9 self-center"></div>
                                            <div>
                                                <div className="text-muted-foreground text-[10px] uppercase font-bold tracking-wider mb-1">Total Credit</div>
                                                <div className="text-xl sm:text-2xl font-mono font-extrabold tabular-nums text-foreground">
                                                    {totalCredit.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                                </div>
                                            </div>
                                        </>
                                    ) : (
                                        <div>
                                            <div className="text-muted-foreground text-[10px] uppercase font-bold tracking-wider mb-1">Total Amount</div>
                                            <div className="text-xl sm:text-2xl font-mono font-extrabold tabular-nums text-foreground">
                                                {(type === 'payment' ? totalDebit : totalCredit).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </>
                    )}

                    {/* Footer Actions */}
                    <div className="pt-6 border-t border-border flex flex-col-reverse sm:flex-row justify-between items-stretch sm:items-center gap-3">
                        <div className={`font-semibold text-sm flex items-center justify-center sm:justify-start gap-2 px-4 h-10 rounded-xl border transition-colors ${
                            isBalanced 
                                ? 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border-emerald-500/25' 
                                : 'text-destructive bg-destructive/10 border-destructive/25'
                        }`}>
                            {type === 'journal' || type === 'contra' ? (
                                isBalanced ? (
                                    <><CheckCircle2 className="size-4 shrink-0" /> Balanced</>
                                ) : (
                                    <><AlertTriangle className="size-4 shrink-0" /> Unbalanced (Diff: {Math.abs(totalDebit - totalCredit).toFixed(2)})</>
                                )
                            ) : (
                                <><CheckCircle2 className="size-4 shrink-0" /> Ready to Post</>
                            )}
                        </div>

                        <button
                            type="button"
                            onClick={handleSubmit}
                            disabled={isSubmitting || !isBalanced}
                            className="h-11 px-7 bg-primary text-primary-foreground hover:bg-primary/90 font-semibold rounded-xl shadow-sm transition-all active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer text-sm"
                        >
                            <Save className="size-4" strokeWidth={2.25} />
                            {isSubmitting ? 'Posting Voucher...' : 'Post Voucher'}
                        </button>
                    </div>
                </div>
            </div>
        </MainLayout>
    );
}
