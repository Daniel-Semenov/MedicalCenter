import { useSyncExternalStore } from 'react';

export type Theme = 'light' | 'dark';

const STORAGE_KEY = 'medicalcenter-theme';
const listeners = new Set<() => void>();

function readStoredTheme(): Theme
{
    try
    {
        const stored = localStorage.getItem(STORAGE_KEY);
        if (stored === 'dark' || stored === 'light') return stored;
    }
    catch
    {
        // Storage can be unavailable (private mode); fall back to the light theme.
    }
    return 'light';
}

let theme: Theme = readStoredTheme();
document.documentElement.dataset.theme = theme;

function subscribe(listener: () => void): () => void
{
    listeners.add(listener);
    return () => { listeners.delete(listener); };
}

export function useTheme(): Theme
{
    return useSyncExternalStore(subscribe, () => theme);
}

export function toggleTheme(): void
{
    theme = theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = theme;
    try
    {
        localStorage.setItem(STORAGE_KEY, theme);
    }
    catch
    {
        // Theme still applies for the current session without persistence.
    }
    listeners.forEach((listener) => listener());
}
