"use client";

import React, { createContext, useContext, useState, useEffect } from 'react';

type Theme = 'light' | 'dark';
export type ColorThemeId = 'ocean' | 'emerald' | 'teal' | 'amethyst' | 'amber' | 'rose';

export const COLOR_THEME_PRESETS: Array<{ id: ColorThemeId; label: string; hue: number; swatch: string }> = [
    { id: 'ocean', label: 'Ocean Blue', hue: 245, swatch: '#3b82f6' },
    { id: 'emerald', label: 'Emerald', hue: 160, swatch: '#10b981' },
    { id: 'teal', label: 'SyncPro Teal', hue: 185, swatch: '#0d9488' },
    { id: 'amethyst', label: 'Amethyst', hue: 285, swatch: '#9333ea' },
    { id: 'amber', label: 'Amber Gold', hue: 65, swatch: '#f59e0b' },
    { id: 'rose', label: 'Crimson Rose', hue: 350, swatch: '#e11d48' },
];

interface ThemeContextType {
    theme: Theme;
    toggleTheme: () => void;
    colorTheme: ColorThemeId;
    setColorTheme: (id: ColorThemeId) => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
    const [theme, setTheme] = useState<Theme>('dark');
    const [colorTheme, setColorThemeState] = useState<ColorThemeId>('ocean');

    const applyBrandHue = (id: ColorThemeId) => {
        const preset = COLOR_THEME_PRESETS.find(p => p.id === id) || COLOR_THEME_PRESETS[0];
        document.documentElement.style.setProperty('--brand-hue', String(preset.hue));
    };

    useEffect(() => {
        const savedTheme = localStorage.getItem('theme') as Theme;
        if (savedTheme) {
            setTheme(savedTheme);
            document.documentElement.classList.toggle('dark', savedTheme === 'dark');
        }
        const savedColor = localStorage.getItem('app-color-theme') as ColorThemeId;
        if (savedColor && COLOR_THEME_PRESETS.some(p => p.id === savedColor)) {
            setColorThemeState(savedColor);
            applyBrandHue(savedColor);
        } else {
            applyBrandHue('ocean');
        }
    }, []);

    const toggleTheme = () => {
        const newTheme = theme === 'light' ? 'dark' : 'light';
        setTheme(newTheme);
        localStorage.setItem('theme', newTheme);
        document.documentElement.classList.toggle('dark', newTheme === 'dark');
    };

    const setColorTheme = (id: ColorThemeId) => {
        setColorThemeState(id);
        localStorage.setItem('app-color-theme', id);
        applyBrandHue(id);
    };

    return (
        <ThemeContext.Provider value={{ theme, toggleTheme, colorTheme, setColorTheme }}>
            {children}
        </ThemeContext.Provider>
    );
}

export const useTheme = () => {
    const context = useContext(ThemeContext);
    if (!context) throw new Error('useTheme must be used within ThemeProvider');
    return context;
};
