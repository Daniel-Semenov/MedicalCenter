import type { LoadLevel, TrendDirection } from '../../domain/medical';

export const LOAD_LEVEL_LABELS: Record<LoadLevel, string> = {
    Low: 'Низкая',
    Medium: 'Средняя',
    High: 'Высокая',
    Critical: 'Критическая',
};

export const TREND_LABELS: Record<TrendDirection, string> = {
    Growing: 'Рост',
    Stable: 'Стабильно',
    Declining: 'Спад',
    InsufficientData: 'Мало данных',
};

const WEEKDAY_LABELS = ['Воскресенье', 'Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота'];

const DAY_FORMATTER = new Intl.DateTimeFormat('ru-RU', { day: '2-digit', month: '2-digit', timeZone: 'Europe/Minsk' });
const NUMBER_FORMATTER = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 1 });

export function weekdayLabel(value: number | null): string
{
    return value === null ? '—' : WEEKDAY_LABELS[value] ?? '—';
}

export function formatChartDay(value: string): string
{
    return DAY_FORMATTER.format(new Date(value));
}

export function formatNumber(value: number): string
{
    return NUMBER_FORMATTER.format(value);
}

export function formatPercent(value: number): string
{
    return NUMBER_FORMATTER.format(value) + '%';
}

export function formatTrendPercent(value: number | null): string
{
    if (value === null) return '—';
    const sign = value > 0 ? '+' : '';
    return sign + NUMBER_FORMATTER.format(value) + '%';
}
