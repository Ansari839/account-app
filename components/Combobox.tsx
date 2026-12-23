"use client";

import React, { useState, useRef, useEffect, useCallback, useLayoutEffect } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Search, X, Check } from "lucide-react";
import { cn } from "@/lib/utils";

export interface Option {
    value: string;
    label: string;
    sublabel?: string;
}

interface ComboboxProps {
    options: Option[];
    value: string;
    onChange: (value: string) => void;
    className?: string;
    disabled?: boolean;
    id?: string;
    placeholder?: string;
    searchPlaceholder?: string;
    onKeyDown?: (e: React.KeyboardEvent) => void;
    position?: 'top' | 'bottom';
    forceDark?: boolean;
    size?: 'sm' | 'md' | 'lg';
    clearable?: boolean;
}

export default function Combobox({ 
    options, 
    value, 
    onChange, 
    placeholder = "Select...", 
    searchPlaceholder = "Search...", 
    className, 
    disabled = false, 
    id, 
    onKeyDown, 
    position = 'bottom', 
    forceDark = false,
    size = 'md',
    clearable = false
}: ComboboxProps) {
    const [isOpen, setIsOpen] = useState(false);
    const [searchTerm, setSearchTerm] = useState("");
    const [highlightedIndex, setHighlightedIndex] = useState(-1);
    const [mounted, setMounted] = useState(false);
    const [dropdownStyle, setDropdownStyle] = useState<React.CSSProperties>({});
    const wrapperRef = useRef<HTMLDivElement>(null);
    const triggerRef = useRef<HTMLButtonElement>(null);
    const dropdownRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);
    const listRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        setMounted(true);
    }, []);

    // Auto-detect dark mode only for explicit non-dark:-prefixed dark classes
    const isDark = forceDark || 
        Boolean(className && /(?:^|\s)(?:bg-slate-900|bg-slate-950|text-white|border-slate-700|border-slate-800)(?:\s|$)/.test(className));

    const selectedOption = options.find(o => String(o.value) === String(value));

    const filteredOptions = options.filter(option =>
        option.label.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (option.sublabel && option.sublabel.toLowerCase().includes(searchTerm.toLowerCase())) ||
        String(option.value).toLowerCase().includes(searchTerm.toLowerCase())
    );

    // Reset highlight when search changes
    useEffect(() => {
        setHighlightedIndex(filteredOptions.length > 0 ? 0 : -1);
    }, [searchTerm, filteredOptions.length]);

    // Scroll highlighted item into view
    useEffect(() => {
        if (isOpen && highlightedIndex >= 0 && listRef.current) {
            const items = listRef.current.querySelectorAll('[data-combobox-item]');
            if (items[highlightedIndex]) {
                items[highlightedIndex].scrollIntoView({ block: 'nearest' });
            }
        }
    }, [highlightedIndex, isOpen]);

    // Close on click outside
    useEffect(() => {
        function handleClickOutside(event: MouseEvent) {
            const target = event.target as Node;
            const insideWrapper = wrapperRef.current?.contains(target);
            const insideDropdown = dropdownRef.current?.contains(target);
            if (!insideWrapper && !insideDropdown) {
                setIsOpen(false);
                setSearchTerm("");
            }
        }
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    // Compute fixed viewport coordinates for portal dropdown so overflow-x-auto containers never clip it
    const updateDropdownPosition = useCallback(() => {
        if (!triggerRef.current) return;
        const rect = triggerRef.current.getBoundingClientRect();
        const gap = 6;
        const maxDesiredHeight = 288; // max-h-72
        const spaceBelow = window.innerHeight - rect.bottom - gap;
        const spaceAbove = rect.top - gap;
        const openUpward = position === 'top' || (spaceBelow < 220 && spaceAbove > spaceBelow);
        const availableHeight = Math.max(140, Math.min(maxDesiredHeight, openUpward ? spaceAbove - 8 : spaceBelow - 8));

        setDropdownStyle({
            position: 'fixed',
            left: Math.max(8, Math.min(rect.left, window.innerWidth - Math.max(rect.width, 220) - 8)),
            width: rect.width,
            minWidth: Math.min(rect.width, window.innerWidth - 16),
            maxHeight: availableHeight,
            ...(openUpward
                ? { bottom: window.innerHeight - rect.top + gap }
                : { top: rect.bottom + gap }),
        });
    }, [position]);

    useLayoutEffect(() => {
        if (!isOpen) return;
        updateDropdownPosition();
        window.addEventListener('resize', updateDropdownPosition);
        window.addEventListener('scroll', updateDropdownPosition, true);
        return () => {
            window.removeEventListener('resize', updateDropdownPosition);
            window.removeEventListener('scroll', updateDropdownPosition, true);
        };
    }, [isOpen, updateDropdownPosition]);

    // Focus input on open
    useEffect(() => {
        if (isOpen) {
            setTimeout(() => {
                inputRef.current?.focus();
            }, 30);
        }
    }, [isOpen]);

    const selectOption = useCallback((val: string) => {
        onChange(val);
        setIsOpen(false);
        setSearchTerm("");
        // Return focus to trigger button so user can continue keyboard navigation
        requestAnimationFrame(() => {
            triggerRef.current?.focus();
        });
    }, [onChange]);

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Escape') {
            setIsOpen(false);
            setSearchTerm("");
            triggerRef.current?.focus();
            return;
        }

        if (e.key === 'Tab') {
            setIsOpen(false);
            setSearchTerm("");
            return;
        }

        if (e.key === 'ArrowDown') {
            e.preventDefault();
            setHighlightedIndex(prev => (prev < filteredOptions.length - 1 ? prev + 1 : prev));
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setHighlightedIndex(prev => (prev > 0 ? prev - 1 : prev));
        } else if (e.key === 'Enter') {
            e.preventDefault();
            if (highlightedIndex >= 0 && highlightedIndex < filteredOptions.length) {
                selectOption(filteredOptions[highlightedIndex].value);
            } else if (filteredOptions.length === 1) {
                selectOption(filteredOptions[0].value);
            }
        }
    };

    const sizeClasses = {
        sm: "py-1.5 px-3 text-xs rounded-lg min-h-[36px]",
        md: "py-2.5 px-3.5 text-sm rounded-xl min-h-[42px]",
        lg: "py-3 px-4 text-base rounded-2xl min-h-[48px]"
    }[size];

    return (
        <div className="relative w-full" ref={wrapperRef}>
            <button
                type="button"
                id={id}
                ref={triggerRef}
                disabled={disabled}
                className={cn(
                    "w-full border flex justify-between items-center transition-all shadow-sm focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary text-left cursor-pointer",
                    sizeClasses,
                    isDark 
                        ? "bg-slate-900/60 border-slate-700 text-white placeholder:text-slate-400 hover:border-slate-600" 
                        : "bg-card border-border text-foreground hover:border-primary/40",
                    disabled && "opacity-50 cursor-not-allowed",
                    className
                )}
                onClick={() => !disabled && setIsOpen(prev => !prev)}
                onKeyDown={(e) => {
                    if (onKeyDown) onKeyDown(e);
                    if (e.defaultPrevented) return;

                    if ((e.key === 'Enter' || e.key === ' ') && !isOpen) {
                        e.preventDefault();
                        setIsOpen(true);
                    } else if (e.key === 'ArrowDown' && !isOpen) {
                        e.preventDefault();
                        setIsOpen(true);
                    }
                }}
            >
                <span className={cn(
                    "block truncate font-medium flex-1 mr-2",
                    !selectedOption 
                        ? (isDark ? "text-slate-400" : "text-muted-foreground font-normal")
                        : (isDark ? "text-white" : "text-foreground")
                )}>
                    {selectedOption?.label || placeholder}
                </span>

                <div className="flex items-center gap-1 shrink-0">
                    {clearable && selectedOption && !disabled && (
                        <span
                            role="button"
                            tabIndex={0}
                            onClick={(e) => {
                                e.stopPropagation();
                                onChange("");
                            }}
                            className={cn(
                                "p-0.5 rounded hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors",
                                isDark ? "text-slate-400 hover:text-white" : "text-slate-400 hover:text-slate-600"
                            )}
                        >
                            <X size={14} />
                        </span>
                    )}
                    <ChevronDown 
                        size={16} 
                        className={cn(
                            "transition-transform duration-200",
                            isDark ? "text-slate-400" : "text-slate-400 dark:text-slate-500",
                            isOpen && "rotate-180"
                        )} 
                    />
                </div>
            </button>

            {isOpen && mounted && createPortal(
                <div 
                    ref={dropdownRef}
                    className={cn(
                        "fixed z-[99999] border rounded-xl shadow-2xl max-h-72 flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150",
                        isDark 
                            ? "bg-slate-900 border-slate-700 text-white shadow-black/70" 
                            : "bg-popover border-border text-popover-foreground shadow-xl"
                    )}
                    style={dropdownStyle}
                >
                    {/* Search Input Bar */}
                    <div className={cn(
                        "p-2.5 border-b sticky top-0 z-10 flex items-center gap-2",
                        isDark ? "border-slate-800 bg-slate-900" : "border-border bg-muted/30 backdrop-blur-sm"
                    )}>
                        <Search size={15} className={cn("shrink-0", isDark ? "text-slate-400" : "text-muted-foreground")} />
                        <input
                            ref={inputRef}
                            type="text"
                            className={cn(
                                "w-full text-sm outline-none bg-transparent font-medium",
                                isDark ? "text-white placeholder:text-slate-400" : "text-foreground placeholder:text-muted-foreground"
                            )}
                            placeholder={searchPlaceholder}
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            onKeyDown={handleKeyDown}
                        />
                        {searchTerm && (
                            <button
                                type="button"
                                onClick={() => setSearchTerm("")}
                                className="p-0.5 rounded text-slate-400 hover:text-slate-600 dark:hover:text-white transition-colors"
                            >
                                <X size={14} />
                            </button>
                        )}
                    </div>

                    {/* Options List */}
                    <div ref={listRef} className="overflow-y-auto flex-1 p-1.5 space-y-0.5">
                        {filteredOptions.length > 0 ? (
                            filteredOptions.map((option, idx) => {
                                const isSelected = String(option.value) === String(value);
                                const isHighlighted = highlightedIndex === idx;

                                return (
                                    <div
                                        key={`${option.value}-${idx}`}
                                        data-combobox-item
                                        className={cn(
                                            "px-3 py-2 text-sm rounded-lg cursor-pointer transition-colors flex items-center justify-between gap-2",
                                            isSelected 
                                                ? (isDark ? "bg-indigo-600/25 text-indigo-300 font-bold" : "bg-primary/15 text-primary font-semibold")
                                                : isHighlighted
                                                    ? (isDark ? "bg-slate-800 text-white font-medium" : "bg-muted/70 text-foreground font-medium")
                                                    : (isDark ? "text-slate-300 hover:bg-slate-800/60" : "text-foreground/85 hover:bg-muted/40")
                                        )}
                                        onMouseDown={(e) => {
                                            // Prevent input from losing focus prematurely
                                            e.preventDefault();
                                        }}
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            selectOption(option.value);
                                        }}
                                        onMouseEnter={() => setHighlightedIndex(idx)}
                                    >
                                        <div className="flex flex-col truncate">
                                            <span className="truncate">{option.label}</span>
                                            {option.sublabel && (
                                                <span className={cn(
                                                    "text-xs truncate font-normal",
                                                    isDark ? "text-slate-400" : "text-slate-400 dark:text-slate-500"
                                                )}>
                                                    {option.sublabel}
                                                </span>
                                            )}
                                        </div>
                                        {isSelected && (
                                            <Check size={15} className="shrink-0 text-primary" />
                                        )}
                                    </div>
                                );
                            })
                        ) : (
                            <div className="py-6 px-4 text-xs font-semibold text-slate-400 text-center flex flex-col items-center justify-center gap-1">
                                {searchTerm ? (
                                    <span>No results matching &ldquo;{searchTerm}&rdquo;</span>
                                ) : (
                                    <span>No options available</span>
                                )}
                            </div>
                        )}
                    </div>
                </div>,
                document.body
            )}
        </div>
    );
}
