import type { JSX } from 'react';
import { Moon, Sun } from 'lucide-react';
import { toggleTheme, useTheme } from './theme';

export function ThemeToggle({ withLabel = false }: { withLabel?: boolean }): JSX.Element
{
    const dark = useTheme() === 'dark';
    const label = dark ? 'Включить светлую тему' : 'Включить тёмную тему';

    return (
        <button
            type="button"
            className={withLabel ? 'button button-secondary theme-toggle' : 'icon-button theme-toggle'}
            aria-label={label}
            title={label}
            onClick={toggleTheme}
        >
            {dark ? <Sun size={17} aria-hidden="true" /> : <Moon size={17} aria-hidden="true" />}
            {withLabel && <span>{dark ? 'Светлая тема' : 'Тёмная тема'}</span>}
        </button>
    );
}
