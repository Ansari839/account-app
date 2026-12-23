"use client";

import React, { createContext, useContext, useState, useEffect } from 'react';
import { CheckCircle2, AlertCircle, AlertTriangle, Info, X } from 'lucide-react';

type NotificationType = 'info' | 'success' | 'warning' | 'error';

interface Notification {
    id: string;
    type: NotificationType;
    message: string;
    title?: string;
}

interface NotificationContextType {
    notifications: Notification[];
    showNotification: (type: NotificationType, message: string, title?: string) => void;
    removeNotification: (id: string) => void;
}

const NotificationContext = createContext<NotificationContextType | undefined>(undefined);

const STATUS_STYLE_MAP: Record<NotificationType, {
    headerBg: string;
    iconBg: string;
    badge: string;
    pillText: string;
    boxBg: string;
    btnClass: string;
    btnLabel: string;
    title: string;
    Icon: React.ElementType;
}> = {
    success: {
        headerBg: 'bg-emerald-500/10 border-b border-emerald-500/20',
        iconBg: 'bg-emerald-600 text-white shadow-sm',
        badge: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30',
        pillText: 'Operation Successful',
        boxBg: 'bg-emerald-500/[0.06] border-emerald-500/20 text-foreground',
        btnClass: 'bg-emerald-600 hover:bg-emerald-700 text-white',
        btnLabel: 'Done',
        title: 'Success',
        Icon: CheckCircle2,
    },
    error: {
        headerBg: 'bg-destructive/10 border-b border-destructive/20',
        iconBg: 'bg-destructive text-destructive-foreground shadow-sm',
        badge: 'bg-destructive/15 text-destructive border-destructive/30',
        pillText: 'Action Failed',
        boxBg: 'bg-destructive/[0.06] border-destructive/20 text-foreground',
        btnClass: 'bg-destructive hover:bg-destructive/90 text-destructive-foreground',
        btnLabel: 'Fix & Close',
        title: 'Error Occurred',
        Icon: AlertCircle,
    },
    warning: {
        headerBg: 'bg-amber-500/10 border-b border-amber-500/20',
        iconBg: 'bg-amber-600 text-white shadow-sm',
        badge: 'bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30',
        pillText: 'Attention Required',
        boxBg: 'bg-amber-500/[0.06] border-amber-500/20 text-foreground',
        btnClass: 'bg-amber-600 hover:bg-amber-700 text-white',
        btnLabel: 'Understood',
        title: 'Warning',
        Icon: AlertTriangle,
    },
    info: {
        headerBg: 'bg-primary/10 border-b border-primary/20',
        iconBg: 'bg-primary text-primary-foreground shadow-sm',
        badge: 'bg-primary/15 text-primary border-primary/30',
        pillText: 'System Notice',
        boxBg: 'bg-primary/[0.06] border-primary/20 text-foreground',
        btnClass: 'bg-primary hover:bg-primary/90 text-primary-foreground',
        btnLabel: 'OK',
        title: 'Information',
        Icon: Info,
    },
};

export function NotificationProvider({ children }: { children: React.ReactNode }) {
    const [notifications, setNotifications] = useState<Notification[]>([]);

    const showNotification = (type: NotificationType, message: string, title?: string) => {
        const id = Math.random().toString(36).substr(2, 9);
        setNotifications(prev => [...prev, { id, type, message, title }]);
    };

    const removeNotification = (id: string) => {
        setNotifications(prev => prev.filter(n => n.id !== id));
    };

    // Intercept native window.alert() across the entire app and render SyncPro Status Modal instead
    useEffect(() => {
        if (typeof window === 'undefined') return;
        const originalAlert = window.alert;

        window.alert = (rawMessage?: any) => {
            const msg = String(rawMessage ?? '').trim() || 'Notice';
            const lower = msg.toLowerCase();
            let detectedType: NotificationType = 'info';

            if (/\b(fail|failed|error|invalid|unable|cannot|not found|insufficient|exceed|denied|unauthorized|occurred|rejected|exception)\b/i.test(lower)) {
                detectedType = 'error';
            } else if (/\b(please|required|must|select|enter|warning|caution|missing|incomplete)\b/i.test(lower)) {
                detectedType = 'warning';
            } else if (/\b(success|successfully|updated|created|posted|saved|deleted|reverted|completed|imported|exported|settled|cleared|welcome)\b/i.test(lower)) {
                detectedType = 'success';
            }

            showNotification(detectedType, msg);
        };

        return () => {
            window.alert = originalAlert;
        };
    }, []);

    const active = notifications[notifications.length - 1];

    useEffect(() => {
        if (!active) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') removeNotification(active.id);
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [active]);

    const style = active ? STATUS_STYLE_MAP[active.type] : null;
    const StatusIcon = style?.Icon;

    return (
        <NotificationContext.Provider value={{ notifications, showNotification, removeNotification }}>
            {children}

            {/* SyncPro Color-Coded Status Modal / Popover Card */}
            {active && style && StatusIcon && (
                <div
                    className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/55 backdrop-blur-sm animate-in fade-in duration-200"
                    onClick={() => removeNotification(active.id)}
                >
                    <div
                        className="w-full max-w-md bg-card border border-border rounded-2xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200"
                        onClick={(e) => e.stopPropagation()}
                    >
                        {/* Colored Header Strip */}
                        <div className={`px-6 py-4 flex items-center justify-between gap-3 ${style.headerBg}`}>
                            <div className="flex items-center gap-3">
                                <div className={`size-10 rounded-xl flex items-center justify-center shrink-0 ${style.iconBg}`}>
                                    <StatusIcon className="size-5" />
                                </div>
                                <div>
                                    <span className={`inline-block text-[10px] font-bold uppercase tracking-[0.12em] px-2 py-0.5 rounded-full border mb-1 ${style.badge}`}>
                                        {style.pillText}
                                    </span>
                                    <h3 className="text-base font-extrabold text-foreground leading-none">
                                        {active.title || style.title}
                                    </h3>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => removeNotification(active.id)}
                                className="p-1.5 rounded-xl text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors cursor-pointer"
                                aria-label="Close modal"
                            >
                                <X className="size-4" />
                            </button>
                        </div>

                        {/* Tinted Message Body */}
                        <div className="p-6 space-y-4">
                            <div className={`p-4 rounded-xl border text-sm font-medium leading-relaxed break-words ${style.boxBg}`}>
                                {active.message}
                            </div>

                            <div className="flex justify-end gap-2">
                                {notifications.length > 1 && (
                                    <button
                                        type="button"
                                        onClick={() => setNotifications([])}
                                        className="px-4 py-2.5 rounded-xl text-xs font-bold border border-border bg-muted/40 hover:bg-muted text-foreground transition-colors cursor-pointer"
                                    >
                                        Clear All ({notifications.length})
                                    </button>
                                )}
                                <button
                                    type="button"
                                    onClick={() => removeNotification(active.id)}
                                    className={`px-5 py-2.5 rounded-xl text-xs font-bold shadow-sm transition-all active:scale-[0.98] cursor-pointer ${style.btnClass}`}
                                >
                                    {style.btnLabel}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </NotificationContext.Provider>
    );
}

export const useNotifications = () => {
    const context = useContext(NotificationContext);
    if (!context) throw new Error('useNotifications must be used within NotificationProvider');
    return context;
};
