"use client";

import { useCompany } from "@/context/CompanyContext";
import { useRouter } from "next/navigation";
import { useState } from "react";

export default function CompanySwitcher({ isCollapsed }: { isCollapsed?: boolean }) {
    const { activeCompany, companies, switchCompany } = useCompany();
    const router = useRouter();
    const [isOpen, setIsOpen] = useState(false);

    if (!activeCompany) return null;

    const handleSwitch = (companyId: string) => {
        switchCompany(companyId);
        setIsOpen(false);
        // Force reload to refresh all data with new company context
        window.location.reload();
    };

    if (companies.length <= 1) {
        return (
            <div className={`px-3 py-2 text-sm text-sidebar-foreground/65 ${isCollapsed ? 'hidden' : 'block'}`}>
                <div className="font-semibold text-sidebar-foreground truncate">{activeCompany.name}</div>
                <div className="text-[11px] opacity-80">Current Company</div>
            </div>
        );
    }

    return (
        <div className="relative mb-2">
            {!isCollapsed ? (
                <div className="relative">
                    <button
                        onClick={() => setIsOpen(!isOpen)}
                        className="w-full flex items-center justify-between p-2.5 bg-sidebar-accent/70 hover:bg-sidebar-accent border border-sidebar-border rounded-xl transition-all cursor-pointer"
                    >
                        <div className="flex flex-col items-start truncate overflow-hidden min-w-0">
                            <span className="text-sm font-semibold text-sidebar-foreground truncate w-full text-left">
                                {activeCompany.name}
                            </span>
                            <span className="text-[10px] text-sidebar-foreground/60">Switch Company</span>
                        </div>
                        <span className="text-sidebar-foreground/60 text-xs ml-2 shrink-0">▼</span>
                    </button>

                    {isOpen && (
                        <>
                            <div
                                className="fixed inset-0 z-10"
                                onClick={() => setIsOpen(false)}
                            />
                            <div className="absolute top-full left-0 right-0 mt-2 bg-sidebar text-sidebar-foreground border border-sidebar-border rounded-2xl shadow-2xl z-20 overflow-hidden">
                                <div className="p-2 border-b border-sidebar-border">
                                    <span className="text-[10px] uppercase tracking-[0.12em] text-sidebar-foreground/55 font-bold px-2">Switch Organization</span>
                                </div>
                                <div className="max-h-[300px] overflow-y-auto py-1">
                                    {companies.map((company) => (
                                        <button
                                            key={company.id}
                                            onClick={() => handleSwitch(company.id)}
                                            className={`w-full text-left px-3 py-2.5 flex items-center gap-3 transition-all cursor-pointer ${activeCompany.id === company.id
                                                ? 'bg-primary/15 text-sidebar-foreground'
                                                : 'text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground'
                                                }`}
                                        >
                                            <div className={`size-8 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 ${activeCompany.id === company.id ? 'bg-primary text-primary-foreground' : 'bg-sidebar-accent text-sidebar-foreground/70'}`}>
                                                {company.name.substring(0, 1).toUpperCase()}
                                            </div>
                                            <div className="flex-1 min-w-0">
                                                <div className="font-semibold truncate text-sm">{company.name}</div>
                                                <div className="text-[10px] opacity-80 flex items-center gap-2">
                                                    {company.role === 'OWNER' && <span className="text-amber-400 font-semibold">Owner</span>}
                                                    {company.role === 'ADMIN' && <span className="text-primary font-semibold">Admin</span>}
                                                </div>
                                            </div>
                                            {activeCompany.id === company.id && (
                                                <div className="w-2 h-2 rounded-full bg-emerald-500 shrink-0"></div>
                                            )}
                                        </button>
                                    ))}
                                </div>
                                <div className="p-2 border-t border-sidebar-border bg-sidebar-accent/40">
                                    <button
                                        onClick={() => router.push('/auth/select-company')}
                                        className="w-full py-2 text-xs font-semibold text-center text-primary hover:bg-primary/10 rounded-xl transition-colors flex items-center justify-center gap-2 cursor-pointer"
                                    >
                                        <span>View All &amp; Stats</span>
                                        <span>&rarr;</span>
                                    </button>
                                </div>
                            </div>
                        </>
                    )}
                </div>
            ) : (
                <button
                    title={activeCompany.name}
                    className="size-10 mx-auto bg-primary/10 rounded-xl flex items-center justify-center text-xs font-bold text-primary border border-primary/25"
                >
                    {activeCompany.name.substring(0, 2).toUpperCase()}
                </button>
            )}
        </div>
    );
}
