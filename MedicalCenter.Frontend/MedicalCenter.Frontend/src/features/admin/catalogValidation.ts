// Mirrors Services.Application ValidationConstants and command validators.
export const NAME_MAX_LENGTH = 200;
export const PRICE_MIN_EXCLUSIVE = 0.01;

// Mirrors Profiles.Shared FieldLengthConstants / CareerConstants.
export const PERSON_NAME_MAX_LENGTH = 100;
export const EMAIL_MAX_LENGTH = 256;
export const CAREER_MIN_YEAR = 1950;

// Mirrors Offices.Domain ValidationConstants.
export const CITY_MAX_LENGTH = 100;
export const STREET_MAX_LENGTH = 100;
export const PHONE_PATTERN = /^\+?[1-9]\d{1,14}$/;

export function validateName(value: string, label: string): string | null
{
    const trimmed = value.trim();
    if (!trimmed) return `${label}: обязательное поле.`;
    if (trimmed.length > NAME_MAX_LENGTH) return `${label}: не длиннее ${NAME_MAX_LENGTH} символов.`;
    return null;
}

export function validatePersonName(value: string, label: string): string | null
{
    const trimmed = value.trim();
    if (!trimmed) return `${label}: обязательное поле.`;
    if (trimmed.length > PERSON_NAME_MAX_LENGTH) return `${label}: не длиннее ${PERSON_NAME_MAX_LENGTH} символов.`;
    return null;
}

export function validateEmail(value: string): string | null
{
    const trimmed = value.trim();
    if (!trimmed) return 'Электронная почта: обязательное поле.';
    if (trimmed.length > EMAIL_MAX_LENGTH) return `Электронная почта: не длиннее ${EMAIL_MAX_LENGTH} символов.`;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) return 'Укажите корректный адрес электронной почты.';
    return null;
}

export function normalizePhone(value: string): string
{
    return value.replace(/[\s\-().]/g, '');
}

export function validatePhone(value: string): string | null
{
    const normalized = normalizePhone(value);
    if (!normalized) return 'Телефон: обязательное поле.';
    if (!PHONE_PATTERN.test(normalized)) return 'Телефон: международный формат, например +375291234567.';
    return null;
}

export function validatePrice(value: number): string | null
{
    if (!Number.isFinite(value)) return 'Цена: укажите число.';
    if (value <= PRICE_MIN_EXCLUSIVE) return `Цена должна быть больше ${PRICE_MIN_EXCLUSIVE}.`;
    if (Number(value.toFixed(2)) !== value) return 'Цена: не более двух знаков после запятой.';
    return null;
}

export function findDuplicate(names: string[]): string | null
{
    const seen = new Set<string>();
    for (const name of names)
    {
        const key = name.trim();
        if (seen.has(key)) return key;
        seen.add(key);
    }
    return null;
}
