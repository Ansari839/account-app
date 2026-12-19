"use client";

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { BookOpen, CreditCard, Wallet, RefreshCcw } from 'lucide-react';

const TABS = [
    { id: 'journal', label: 'Journal', icon: BookOpen },
    { id: 'payment', label: 'Payment', icon: CreditCard },
    { id: 'receipt', label: 'Receipt', icon: Wallet },
    { id: 'contra', label: 'Contra', icon: RefreshCcw },
];

export default function VoucherTabs() {
    const pathname = usePathname();

    return (
        <div className="inline-flex max-w-full overflow-x-auto bg-primary/10 p-1 rounded-xl border border-primary/20 gap-1">
            {TABS.map(tab => {
                const path = `/finance/vouchers/${tab.id}`;
                const isActive = pathname === path || (pathname === '/finance/vouchers' && tab.id === 'journal');
                const Icon = tab.icon;

                return (
                    <Link
                        key={tab.id}
                        href={path}
                        className={`flex items-center gap-2 px-4 py-2 rounded-lg font-semibold text-xs sm:text-sm transition-all whitespace-nowrap ${
                            isActive
                                ? 'bg-primary text-primary-foreground shadow-sm'
                                : 'text-muted-foreground hover:text-primary hover:bg-primary/10'
                        }`}
                    >
                        <Icon className="size-4 shrink-0" />
                        <span>{tab.label}</span>
                    </Link>
                );
            })}
        </div>
    );
}
