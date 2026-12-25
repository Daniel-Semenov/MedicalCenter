// Internal MinIO links need the frontend's same-origin proxy. Keep the signature unchanged.
export function resolvePhotoUrl(value: string | null | undefined): string | undefined
{
    if (!value) return undefined;
    if (value.startsWith('/') && !value.startsWith('//')) return value;
    try
    {
        const url = new URL(value);
        if (url.protocol !== 'http:' && url.protocol !== 'https:') return undefined;
        return url.host === 'minio:9000' ? '/media' + url.pathname + url.search : value;
    }
    catch { return undefined; }
}
