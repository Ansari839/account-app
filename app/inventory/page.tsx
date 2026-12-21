"use client";

import React from 'react';
import MainLayout from '@/components/MainLayout';
import Link from 'next/link';
import { Package, Warehouse, Tags, ArrowRight } from 'lucide-react';

const inventoryModules = [
    {
        title: 'Item Master',
        desc: 'Product catalog, SKU management, and unit definitions.',
        path: '/inventory/products',
        icon: Package,
    },
    {
        title: 'Storage Locations',
        desc: 'Warehouse management and distribution center settings.',
        path: '/inventory/warehouses',
        icon: Warehouse,
    },
    {
        title: 'Categories',
        desc: 'Organize products into hierarchical categories.',
        path: '/inventory/categories',
        icon: Tags,
    }
];

export default function InventoryIndex() {
    return (
        <MainLayout>
            <div className="w-full max-w-[1600px] mx-auto px-3 sm:px-5 lg:px-8 space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
                <div className="flex flex-col gap-1.5">
                    <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-primary">Stock &amp; Catalog</span>
                    <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
                        Inventory Management
                    </h1>
                    <p className="text-muted-foreground text-xs sm:text-sm max-w-2xl">
                        Control your stock levels, warehouse locations, and product catalog efficiently.
                    </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 pt-2">
                    {inventoryModules.map((mod) => {
                        const Icon = mod.icon;
                        return (
                            <Link
                                key={mod.title}
                                href={mod.path}
                                className="group flex flex-col p-6 bg-gradient-to-br from-card via-primary/[0.03] to-primary/[0.09] border border-primary/20 rounded-2xl shadow-sm hover:shadow-md hover:border-primary/40 transition-all duration-200"
                            >
                                <div className="size-11 rounded-xl flex items-center justify-center mb-5 bg-primary/10 text-primary border border-primary/20 transition-transform duration-300 group-hover:scale-110 group-hover:rotate-3">
                                    <Icon size={22} strokeWidth={2} />
                                </div>
                                
                                <div className="flex-1">
                                    <h3 className="text-lg font-bold text-foreground mb-2 group-hover:text-primary transition-colors">
                                        {mod.title}
                                    </h3>
                                    <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                                        {mod.desc}
                                    </p>
                                </div>

                                <div className="mt-6 flex items-center text-sm font-semibold text-muted-foreground group-hover:text-primary transition-colors">
                                    <span>Manage Module</span>
                                    <ArrowRight size={16} className="ml-2 transform group-hover:translate-x-1 transition-transform" />
                                </div>
                            </Link>
                        );
                    })}
                </div>
            </div>
        </MainLayout>
    );
}
