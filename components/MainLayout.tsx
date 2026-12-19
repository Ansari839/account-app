"use client";

import React, { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Sidebar from "@/components/Sidebar";
import Header from "@/components/Header";

export default function MainLayout({ children }: { children: React.ReactNode }) {
    const router = useRouter();
    const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);

    useEffect(() => {
        const token = localStorage.getItem('token');
        const isLoggedIn = localStorage.getItem('isLoggedIn');

        if (!token || isLoggedIn !== 'true') {
            router.push('/auth/login');
        }
    }, [router]);

    return (
        <div className="flex min-h-screen bg-background text-foreground font-sans antialiased print:block print:min-h-0 print:!bg-white print:!text-black">
            {/* Sidebar */}
            <div className="print:hidden">
                <Sidebar mobileOpen={mobileMenuOpen} onCloseMobile={() => setMobileMenuOpen(false)} />
            </div>

            {/* Main Content Area */}
            <div className="flex-1 flex flex-col min-w-0 print:block print:w-full">
                <div className="print:hidden">
                    <Header onOpenMobileMenu={() => setMobileMenuOpen(true)} />
                </div>

                <main className="flex-1 px-3 sm:px-5 lg:px-8 py-6 sm:py-8 overflow-y-auto print:p-0 print:m-0 print:overflow-visible print:w-full">
                    <div className="w-full max-w-[1600px] mx-auto space-y-6 sm:space-y-7 print:space-y-0 print:w-full">
                        {children}
                    </div>
                </main>

                <footer className="bg-card border-t border-border/80 py-3 px-4 sm:px-6 text-center text-[11px] uppercase tracking-widest text-muted-foreground font-semibold print:hidden">
                    &copy; 2026 Antigravity Accounting. Built for Excellence.
                </footer>
            </div>
        </div>
    );
}
