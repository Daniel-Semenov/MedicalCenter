const LOCALE = 'ru-BY';
const CLINIC_TIME_ZONE = 'Europe/Minsk';
const FULL_DATE_FORMATTER = new Intl.DateTimeFormat(LOCALE, { dateStyle: 'long', timeZone: CLINIC_TIME_ZONE });
const TIME_FORMATTER = new Intl.DateTimeFormat(LOCALE, { hour: '2-digit', minute: '2-digit', timeZone: CLINIC_TIME_ZONE });
const DAY_MONTH_FORMATTER = new Intl.DateTimeFormat(LOCALE, { day: 'numeric', month: 'long', timeZone: CLINIC_TIME_ZONE });
const MONTH_FORMATTER = new Intl.DateTimeFormat('ru-RU', { month: 'short', timeZone: CLINIC_TIME_ZONE });
const WEEKDAY_FORMATTER = new Intl.DateTimeFormat('ru-RU', { weekday: 'short', timeZone: CLINIC_TIME_ZONE });
const CURRENCY_FORMATTER = new Intl.NumberFormat(LOCALE, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const LONG_DAY_FORMATTER = new Intl.DateTimeFormat('ru-RU', {
    weekday: 'long', day: 'numeric', month: 'long', timeZone: CLINIC_TIME_ZONE,
});
const DAY_FORMATTER = new Intl.DateTimeFormat('en-US', { day: 'numeric', timeZone: CLINIC_TIME_ZONE });
const DATE_KEY_FORMATTER = new Intl.DateTimeFormat('en-CA', {
    year: 'numeric', month: '2-digit', day: '2-digit', timeZone: CLINIC_TIME_ZONE,
});

export function formatLongDay(now: number): string
{
    return capitalize(LONG_DAY_FORMATTER.format(now));
}

export function formatDate(value: string | Date): string
{
    return FULL_DATE_FORMATTER.format(new Date(value));
}

export function formatDayMonth(value: string | Date): string
{
    return DAY_MONTH_FORMATTER.format(new Date(value));
}

export function formatTime(value: string): string
{
    return TIME_FORMATTER.format(new Date(value));
}

export function calendarLabel(value: string | Date): { day: string; month: string; weekday: string }
{
    const date = new Date(value);
    const day = DAY_FORMATTER.format(date);

    return { day, month: MONTH_FORMATTER.format(date).replace('.', ''), weekday: WEEKDAY_FORMATTER.format(date) };
}

export function dateKey(date: Date): string
{
    const parts = DATE_KEY_FORMATTER.formatToParts(date);
    const getPart = (key: string): string | undefined => parts.find((part) => part.type === key)?.value;

    return [getPart('year'), getPart('month'), getPart('day')].join('-');
}

export function addDays(day: string, count: number): string
{
    const date = new Date(day + 'T12:00:00Z');
    date.setUTCDate(date.getUTCDate() + count);

    return date.toISOString().slice(0, 10);
}

// The clinic calendar uses Minsk local time. The service expects UTC bounds.
export function clinicDateTime(day: string, time = '00:00:00'): string
{
    return new Date(day + 'T' + time + '+03:00').toISOString();
}

export function formatPrice(amount: number): string
{
    return CURRENCY_FORMATTER.format(amount) + ' BYN';
}

// Office addresses are building-level; the room number is not part of the patient-facing address.
export function formatBuildingAddress(fullAddress: string): string
{
    return fullAddress.replace(/\/\d+$/, '').trim();
}

export function initials(name: string): string
{
    return name.trim().split(/\s+/).slice(0, 2).map((part) => part.charAt(0)).join('').toUpperCase();
}

export function capitalize(value: string): string
{
    return value.charAt(0).toUpperCase() + value.slice(1);
}

