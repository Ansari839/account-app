"use client";

import React, { useState } from 'react';
import { Search, ChevronLeft, ChevronRight, Inbox, X } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface Column<T> {
    header: React.ReactNode;
    accessor: keyof T | ((item: T) => React.ReactNode);
    className?: string;
}

interface DataTableProps<T> {
    data: T[];
    columns: Column<T>[];
    searchPlaceholder?: string;
    onRowClick?: (item: T) => void;
    actions?: (item: T) => React.ReactNode;
    isLoading?: boolean;
    hideSearch?: boolean;
    renderMobileCard?: (item: T) => React.ReactNode;
    footer?: React.ReactNode;
    pagination?: {
        currentPage: number;
        totalPages: number;
        onPageChange: (page: number) => void;
    };
}

export default function DataTable<T extends { id: string | number }>({
    data,
    columns,
    searchPlaceholder = "Search records...",
    onRowClick,
    actions,
    isLoading = false,
    hideSearch = false,
    renderMobileCard,
    footer,
    pagination
}: DataTableProps<T>) {
    const [searchTerm, setSearchTerm] = useState('');

    const filteredData = hideSearch
        ? data
        : data.filter(item =>
              JSON.stringify(item).toLowerCase().includes(searchTerm.toLowerCase())
          );

    return (
        <div className="space-y-4">
            {/* Search & Actions Bar */}
            {!hideSearch && (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 print:hidden">
                    <div className="relative group flex-1 max-w-md">
                        <Search
                            className="size-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground group-focus-within:text-primary transition-colors"
                        />
                        <input
                            type="text"
                            placeholder={searchPlaceholder}
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="w-full h-10 pl-10 pr-9 bg-card border border-border rounded-xl text-sm text-foreground focus:ring-2 focus:ring-primary/25 focus:border-primary outline-none transition-all placeholder:text-muted-foreground"
                        />
                        {searchTerm && (
                            <button
                                type="button"
                                onClick={() => setSearchTerm('')}
                                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-muted-foreground hover:text-foreground cursor-pointer"
                                aria-label="Clear search"
                            >
                                <X className="size-3.5" />
                            </button>
                        )}
                    </div>
                    <div className="text-xs font-mono font-semibold text-muted-foreground">
                        Showing <span className="text-foreground font-bold">{filteredData.length}</span> of {data.length}
                    </div>
                </div>
            )}

            {/* Mobile Card List (when renderMobileCard is provided) */}
            {renderMobileCard && (
                <div className="md:hidden space-y-3">
                    {isLoading ? (
                        Array.from({ length: 4 }).map((_, i) => (
                            <div key={i} className="p-4 rounded-xl border border-border bg-card animate-pulse space-y-3">
                                <div className="h-4 bg-muted rounded w-1/2" />
                                <div className="h-3 bg-muted rounded w-3/4" />
                            </div>
                        ))
                    ) : filteredData.length > 0 ? (
                        filteredData.map((item) => (
                            <div key={item.id} onClick={() => onRowClick?.(item)}>
                                {renderMobileCard(item)}
                            </div>
                        ))
                    ) : (
                        <div className="p-10 rounded-xl border border-border bg-card text-center text-muted-foreground">
                            <Inbox className="size-9 text-muted-foreground/40 mx-auto mb-2" />
                            <p className="text-sm font-semibold text-foreground">No records found</p>
                            <p className="text-xs text-muted-foreground mt-0.5">Try adjusting your search criteria.</p>
                        </div>
                    )}
                </div>
            )}

            {/* Desktop Table Container */}
            <div className={cn(
                "bg-card border border-primary/20 rounded-2xl overflow-hidden shadow-sm print:shadow-none print:border print:border-slate-400 print:rounded-none",
                renderMobileCard && "hidden md:block"
            )}>
                <div className="overflow-x-auto">
                    <table className="w-full min-w-[680px] text-left border-collapse">
                        <thead>
                            <tr className="border-b border-primary/20 bg-primary/12 text-[11px] font-bold uppercase tracking-wider text-foreground">
                                {columns.map((col, i) => (
                                    <th key={i} className={cn("px-4 sm:px-5 py-3.5 whitespace-nowrap", col.className)}>
                                        {col.header}
                                    </th>
                                ))}
                                {actions && <th className="px-4 sm:px-5 py-3.5 text-right whitespace-nowrap">Actions</th>}
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-border/60">
                            {isLoading ? (
                                Array.from({ length: 5 }).map((_, i) => (
                                    <tr key={i} className="animate-pulse">
                                        {columns.map((_, j) => (
                                            <td key={j} className="px-4 sm:px-5 py-3.5">
                                                <div className="h-4 bg-muted rounded w-3/4"></div>
                                            </td>
                                        ))}
                                        {actions && <td className="px-4 sm:px-5 py-3.5"><div className="h-4 bg-muted rounded w-1/2 ml-auto"></div></td>}
                                    </tr>
                                ))
                            ) : filteredData.length > 0 ? filteredData.map((item) => (
                                <tr
                                    key={item.id}
                                    onClick={() => onRowClick?.(item)}
                                    className={cn(
                                        "group transition-colors hover:bg-primary/[0.04]",
                                        onRowClick && "cursor-pointer"
                                    )}
                                >
                                    {columns.map((col, j) => (
                                        <td key={j} className={cn(
                                            "px-4 sm:px-5 py-3.5 text-[13px] sm:text-sm font-medium text-foreground align-middle",
                                            col.className
                                        )}>
                                            {typeof col.accessor === 'function' ? col.accessor(item) : (item[col.accessor] as React.ReactNode)}
                                        </td>
                                    ))}
                                    {actions && (
                                        <td className="px-4 sm:px-5 py-3.5 text-right align-middle">
                                            {actions(item)}
                                        </td>
                                    )}
                                </tr>
                            )) : (
                                <tr>
                                    <td colSpan={columns.length + (actions ? 1 : 0)} className="px-6 py-14 text-center text-muted-foreground">
                                        <div className="flex flex-col items-center gap-2.5">
                                            <Inbox className="size-10 text-muted-foreground/35" />
                                            <p className="text-sm font-semibold text-foreground">No records found matching your criteria</p>
                                        </div>
                                    </td>
                                </tr>
                            )}
                        </tbody>
                        {footer && (
                            <tfoot className="bg-muted/50 border-t-2 border-border font-bold text-sm">
                                {footer}
                            </tfoot>
                        )}
                    </table>
                </div>
            </div>

            {/* Pagination */}
            {pagination && pagination.totalPages > 1 && (
                <div className="flex items-center justify-between px-2 py-4 print:hidden">
                    <div className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
                        Page <span className="text-foreground">{pagination.currentPage}</span> of <span className="text-foreground">{pagination.totalPages}</span>
                    </div>
                    <div className="flex gap-2">
                        <button
                            onClick={() => pagination.onPageChange(pagination.currentPage - 1)}
                            disabled={pagination.currentPage <= 1}
                            className="p-2 border border-border rounded-lg disabled:opacity-30 hover:bg-muted transition-colors"
                            aria-label="Previous page"
                        >
                            <ChevronLeft size={18} />
                        </button>
                        <button
                            onClick={() => pagination.onPageChange(pagination.currentPage + 1)}
                            disabled={pagination.currentPage >= pagination.totalPages}
                            className="p-2 border border-border rounded-lg disabled:opacity-30 hover:bg-muted transition-colors"
                            aria-label="Next page"
                        >
                            <ChevronRight size={18} />
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}
