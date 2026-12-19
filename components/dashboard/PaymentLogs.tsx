"use client";

import React, { useEffect, useState } from 'react';
import { authenticatedFetch } from '@/lib/api-client';
import { CheckCheck, Check, User, Clock, ArrowUpRight, ArrowDownRight, CreditCard, Banknote } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';

export default function PaymentLogs({ currencySymbol = '$' }: { currencySymbol?: string }) {
    const [logs, setLogs] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [unreadCount, setUnreadCount] = useState(0);

    const fetchLogs = async () => {
        try {
            const res = await authenticatedFetch('/api/finance/dashboard/logs', { cache: 'no-store' });
            const json = await res.json();
            if (json.success) {
                setLogs(json.data);
                const unread = json.data.filter((l: any) => !l.isViewed).length;
                setUnreadCount(unread);
            }
        } catch (error) {
            console.error("Failed to fetch logs:", error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchLogs();
    }, []);

    const markAsRead = async () => {
        if (unreadCount === 0) return;
        
        try {
            const res = await authenticatedFetch('/api/finance/dashboard/logs/mark-viewed', { method: 'POST' });
            const json = await res.json();
            if (json.success) {
                setUnreadCount(0);
                setLogs(logs.map(l => ({ ...l, isViewed: true })));
            }
        } catch (error) {
            console.error("Failed to mark as read:", error);
        }
    };

    if (loading) {
        return (
            <div className="bg-gradient-to-br from-card via-primary/[0.02] to-primary/[0.06] border border-primary/20 rounded-2xl p-6 h-[400px] flex items-center justify-center shadow-sm">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
            </div>
        );
    }

    return (
        <div className="bg-gradient-to-br from-card via-primary/[0.02] to-primary/[0.06] border border-primary/20 rounded-2xl p-5 sm:p-6 h-[400px] flex flex-col relative overflow-hidden shadow-sm">
            <div className="flex items-center justify-between gap-2 mb-4">
                <div className="flex items-center gap-2.5 min-w-0">
                    <h3 className="text-base sm:text-lg font-bold text-foreground truncate">Recent Payments &amp; Receipts</h3>
                    {unreadCount > 0 && (
                        <span className="bg-destructive text-white text-[10px] font-bold px-2 py-0.5 rounded-full animate-pulse shrink-0">
                            {unreadCount} NEW
                        </span>
                    )}
                </div>
                <button 
                    onClick={markAsRead}
                    disabled={unreadCount === 0}
                    className={`flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-xl border transition-all shrink-0 ${
                        unreadCount > 0 
                            ? 'bg-primary/10 border-primary/25 text-primary hover:bg-primary/20 cursor-pointer'
                            : 'bg-muted/40 border-border text-muted-foreground cursor-not-allowed'
                    }`}
                >
                    {unreadCount > 0 ? <Check className="w-3.5 h-3.5" /> : <CheckCheck className="w-3.5 h-3.5" />}
                    {unreadCount > 0 ? 'Mark All Read' : 'All Read'}
                </button>
            </div>

            <div className="flex-1 overflow-y-auto pr-1 space-y-3 custom-scrollbar">
                {logs.length === 0 ? (
                    <div className="flex flex-col items-center justify-center h-full text-muted-foreground">
                        <Clock className="w-8 h-8 mb-2 opacity-40" />
                        <p className="text-sm font-semibold text-foreground">No recent logs found</p>
                        <p className="text-xs text-muted-foreground mt-0.5">Receipts and payment vouchers will appear here.</p>
                    </div>
                ) : (
                    logs.map((log) => {
                        const isReceipt = log.type === 'BR' || log.type === 'CR';
                        const isBank = log.type === 'BP' || log.type === 'BR';
                        const amount = log.lines.reduce((acc: number, line: any) => acc + Number(line.debit || 0), 0);

                        return (
                            <div key={log.id} className={`p-3.5 sm:p-4 rounded-xl border transition-all ${
                                !log.isViewed 
                                    ? 'bg-card border-primary/30 shadow-sm' 
                                    : 'bg-card/60 border-border/80'
                            }`}>
                                <div className="flex justify-between items-start gap-3 mb-2">
                                    <div className="flex items-center gap-2.5 min-w-0">
                                        <div className={`size-9 rounded-lg flex items-center justify-center shrink-0 ${
                                            isReceipt ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400' : 'bg-rose-500/10 text-rose-600 dark:text-rose-400'
                                        }`}>
                                            {isReceipt ? <ArrowDownRight className="w-4 h-4" /> : <ArrowUpRight className="w-4 h-4" />}
                                        </div>
                                        <div className="min-w-0">
                                            <p className="text-sm font-bold font-mono text-foreground flex items-center gap-2 truncate">
                                                {log.number}
                                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground font-bold tracking-wider uppercase">
                                                    {log.type}
                                                </span>
                                            </p>
                                            <p className="text-xs text-muted-foreground mt-0.5 flex items-center gap-1">
                                                {isBank ? <Banknote className="w-3 h-3" /> : <CreditCard className="w-3 h-3" />}
                                                {isBank ? 'Bank' : 'Cash'} {isReceipt ? 'Receipt' : 'Payment'}
                                            </p>
                                        </div>
                                    </div>
                                    <div className="text-right shrink-0">
                                        <p className={`text-sm font-mono font-bold tabular-nums ${isReceipt ? 'text-emerald-600 dark:text-emerald-400' : 'text-foreground'}`}>
                                            {isReceipt ? '+' : ''}{currencySymbol}{amount.toLocaleString()}
                                        </p>
                                        <p className="text-[10px] text-muted-foreground mt-1">
                                            {formatDistanceToNow(new Date(log.createdAt), { addSuffix: true })}
                                        </p>
                                    </div>
                                </div>
                                
                                <div className="flex items-center justify-between mt-3 pt-2.5 border-t border-border/60">
                                    <div className="flex items-center gap-1.5">
                                        <div className="size-5 rounded-full bg-primary/10 flex items-center justify-center">
                                            <User className="w-3 h-3 text-primary" />
                                        </div>
                                        <span className="text-xs font-semibold text-muted-foreground">
                                            {log.createdBy?.fullName || 'System / Unknown'}
                                        </span>
                                    </div>
                                    {!log.isViewed && (
                                        <span className="w-2 h-2 rounded-full bg-primary animate-pulse"></span>
                                    )}
                                </div>
                            </div>
                        );
                    })
                )}
            </div>
            
            <style jsx global>{`
                .custom-scrollbar::-webkit-scrollbar {
                    width: 4px;
                }
                .custom-scrollbar::-webkit-scrollbar-track {
                    background: transparent;
                }
                .custom-scrollbar::-webkit-scrollbar-thumb {
                    background-color: rgba(156, 163, 175, 0.3);
                    border-radius: 20px;
                }
                .dark .custom-scrollbar::-webkit-scrollbar-thumb {
                    background-color: rgba(75, 85, 99, 0.4);
                }
            `}</style>
        </div>
    );
}
