import React from 'react';
import { Loader2 } from 'lucide-react';

interface SettingsLoadingProps {
    title?: string;
    description?: string;
}

export default function SettingsLoading({ 
    title = "Loading settings...", 
    description = "Please wait while we retrieve configuration data" 
}: SettingsLoadingProps) {
    return (
        <div className="bg-card border border-border p-16 rounded-2xl shadow-sm flex flex-col items-center justify-center text-center space-y-4 animate-in fade-in duration-300 min-h-[380px]">
            <div className="relative">
                <div className="w-14 h-14 rounded-2xl bg-primary/10 flex items-center justify-center text-primary">
                    <Loader2 size={28} className="animate-spin text-primary" />
                </div>
                <div className="absolute inset-0 rounded-2xl bg-primary/20 blur-xl animate-pulse -z-10" />
            </div>
            <div className="space-y-1.5">
                <h4 className="text-base font-bold text-foreground tracking-tight">
                    {title}
                </h4>
                <p className="text-xs font-medium text-muted-foreground max-w-sm">
                    {description}
                </p>
            </div>
        </div>
    );
}
