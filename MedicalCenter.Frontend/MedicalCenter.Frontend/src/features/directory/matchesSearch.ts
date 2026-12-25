export function matchesSearch(query: string, ...values: (string | null | undefined)[]): boolean
{
    const normalize = (value: string): string => value.toLocaleLowerCase('ru').replaceAll('ё', 'е');
    const terms = normalize(query.trim()).split(/\s+/);
    const searchable = normalize(values.filter(Boolean).join(' '));
    return terms.every((term) => searchable.includes(term));
}

