"use client";

import React, { useState, useEffect } from 'react';
import MainLayout from '@/components/MainLayout';
import { authenticatedFetch } from '@/lib/api-client';
import { useRouter } from 'next/navigation';
import { 
    Save, 
    ArrowLeft, 
    Tags,
    FolderTree,
} from 'lucide-react';
import { useNotifications } from '@/context/NotificationContext';
import { cn } from '@/lib/utils';
import Combobox from '@/components/Combobox';

export default function EditCategoryPage({ params }: { params: { id: string } }) {
    const router = useRouter();
    const { showNotification } = useNotifications();
    const [loading, setLoading] = useState(false);
    const [categories, setCategories] = useState<any[]>([]);
    const [isPageLoading, setIsPageLoading] = useState(true);
    const { id } = React.use(params as unknown as Promise<any>);

    const [formData, setFormData] = useState({
        name: '',
        parentId: '',
        isService: false,
        wipAccountId: ''
    });

    const [accounts, setAccounts] = useState<any[]>([]);

    useEffect(() => {
        const fetchData = async () => {
            try {
                const [resCat, resAll, resAcc] = await Promise.all([
                    authenticatedFetch(`/api/inventory/categories/${id}`),
                    authenticatedFetch('/api/inventory/categories'),
                    authenticatedFetch('/api/accounts')
                ]);
                const jsonCat = await resCat.json();
                const jsonAll = await resAll.json();
                
                if (jsonCat.success) {
                    setFormData({
                        name: jsonCat.data.name,
                        parentId: jsonCat.data.parentId || '',
                        isService: jsonCat.data.isService || false,
                        wipAccountId: jsonCat.data.wipAccountId || ''
                    });
                }
                if (jsonAll.success) setCategories(jsonAll.data);
                
                if (resAcc.ok) {
                    const jsonAcc = await resAcc.json();
                    setAccounts(jsonAcc.accounts || []);
                }
            } catch (e) {
                console.error(e);
            } finally {
                setIsPageLoading(false);
            }
        };
        fetchData();
    }, [id]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        
        if (!formData.name.trim()) {
            showNotification('error', 'Category Name is required.');
            return;
        }

        setLoading(true);

        try {
            const res = await authenticatedFetch(`/api/inventory/categories/${id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    name: formData.name,
                    parentId: formData.parentId || null,
                    isService: formData.isService,
                    wipAccountId: formData.isService ? (formData.wipAccountId || null) : null
                })
            });

            const json = await res.json();

            if (res.ok && json.success) {
                showNotification('success', 'Category created successfully!');
                router.push('/inventory/categories');
            } else {
                showNotification('error', json.error || "Failed to create category");
            }
        } catch (err) {
            showNotification('error', "An error occurred while creating category");
        } finally {
            setLoading(false);
        }
    };

    if (isPageLoading) return <MainLayout><div className="p-8 text-muted-foreground">Loading...</div></MainLayout>;

    return (
        <MainLayout>
            <div className="max-w-3xl mx-auto space-y-6 pb-32 animate-in fade-in duration-500">
                {/* Header Action Bar */}
                <div className="flex items-center justify-between">
                    <button 
                        onClick={() => router.back()}
                        className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors font-semibold text-sm cursor-pointer"
                    >
                        <ArrowLeft size={16} /> Back to Categories
                    </button>
                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 border border-primary/25 text-xs font-semibold text-primary">
                        <Tags size={14} /> Edit Category
                    </div>
                </div>

                {/* Form Card */}
                <div className="bg-gradient-to-br from-card via-primary/[0.03] to-primary/[0.09] rounded-2xl p-6 sm:p-8 shadow-sm relative border border-primary/20">
                    <div>
                        <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-primary">Catalog Taxonomy</span>
                        <h1 className="text-2xl sm:text-3xl font-extrabold text-foreground tracking-tight mt-0.5">Edit Category</h1>
                        <p className="text-xs sm:text-sm text-muted-foreground mt-1">Organize your products effectively</p>
                        
                        <div className="mt-6 space-y-5">
                            <div className="space-y-2">
                                <label className="flex items-center gap-2 text-xs font-semibold text-foreground uppercase tracking-wider">
                                    <Tags size={14} className="text-primary" /> Category Name <span className="text-destructive">*</span>
                                </label>
                                <input
                                    type="text"
                                    required
                                    placeholder="e.g. Electronics, Clothing..."
                                    className="w-full h-10 px-3.5 rounded-xl bg-background border border-border text-foreground placeholder:text-muted-foreground outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary text-sm font-medium"
                                    value={formData.name}
                                    onChange={e => setFormData({ ...formData, name: e.target.value })}
                                />
                            </div>

                            <div className="space-y-2">
                                <label className="flex items-center gap-2 text-xs font-semibold text-foreground uppercase tracking-wider">
                                    <FolderTree size={14} className="text-primary" /> Parent Category (Optional)
                                </label>
                                <select
                                    className="w-full h-10 px-3.5 rounded-xl bg-background border border-border text-foreground outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary text-sm font-medium"
                                    value={formData.parentId}
                                    onChange={e => setFormData({ ...formData, parentId: e.target.value })}
                                >
                                    <option value="">None (Top Level Category)</option>
                                    {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                                </select>
                            </div>

                            <div className="flex items-center gap-3 pt-4 border-t border-border">
                                <div className="relative flex items-center">
                                    <input
                                        type="checkbox"
                                        id="isService"
                                        className="w-4 h-4 rounded border-border accent-primary cursor-pointer"
                                        checked={formData.isService}
                                        onChange={e => setFormData({ ...formData, isService: e.target.checked })}
                                    />
                                </div>
                                <div>
                                    <label htmlFor="isService" className="text-sm font-semibold text-foreground cursor-pointer select-none">
                                        Is Service Category?
                                    </label>
                                    <p className="text-xs text-muted-foreground">
                                        Check this if this category is for services (e.g., Weaving, Dyeing) instead of physical items.
                                    </p>
                                </div>
                            </div>

                            {formData.isService && (
                                <div className="space-y-2 pt-4 border-t border-border animate-in fade-in slide-in-from-top-2 duration-300">
                                    <label className="flex items-center gap-2 text-xs font-semibold text-foreground uppercase tracking-wider">
                                        WIP Clearing Account (Optional)
                                    </label>
                                    <Combobox
                                        options={[
                                            { value: '', label: '— Select Current Asset Account —' },
                                            ...accounts.filter(a => a.type === 'ASSET').map(a => ({
                                                value: a.id,
                                                label: `(${a.code}) ${a.name}`
                                            }))
                                        ]}
                                        value={formData.wipAccountId || ''}
                                        onChange={(val) => setFormData({ ...formData, wipAccountId: val })}
                                        placeholder="— Select Current Asset Account —"
                                        searchPlaceholder="Search accounts..."
                                        position="bottom"
                                    />
                                    <p className="text-xs text-muted-foreground mt-1">
                                        When a Purchase Invoice is made for this service, its amount will be debited to this account.
                                    </p>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>

            {/* Sticky Footer */}
            <div className="fixed bottom-0 left-0 lg:left-64 right-0 p-4 z-40 bg-card/95 backdrop-blur-xl border-t border-border shadow-lg">
                <div className="max-w-3xl mx-auto flex flex-col md:flex-row items-center justify-end gap-4">
                    <div className="flex gap-3 w-full md:w-auto">
                        <button 
                            onClick={() => router.back()}
                            className="flex-1 md:flex-none px-6 py-3 rounded-xl font-semibold text-muted-foreground hover:text-foreground hover:bg-muted transition-colors text-sm cursor-pointer"
                        >
                            Cancel
                        </button>
                        <button 
                            onClick={handleSubmit}
                            disabled={loading || !formData.name.trim()}
                            className={cn(
                                "flex-1 md:flex-none px-7 py-3 rounded-xl font-semibold text-primary-foreground bg-primary hover:bg-primary/90 shadow-sm transition-all text-sm flex items-center justify-center gap-2 cursor-pointer",
                                (loading || !formData.name.trim()) && "opacity-70 cursor-not-allowed"
                            )}
                        >
                            <Save size={18} />
                            {loading ? 'Saving...' : 'Update Category'}
                        </button>
                    </div>
                </div>
            </div>
        </MainLayout>
    );
}
