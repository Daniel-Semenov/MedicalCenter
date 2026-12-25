import { useEffect, useState } from 'react';
import type { MedicalCenterGateway } from '../application/MedicalCenterGateway';
import { errorMessage } from '../shared/useResource';

const MAX_PHOTO_BYTES = 10 * 1024 * 1024;
const PHOTO_TYPES = ['image/jpeg', 'image/png'];

type ProfilePhoto = {
    file: File | null;
    previewUrl: string | undefined;
    busy: boolean;
    error: string;
    message: string;
    select: (file: File | undefined) => void;
    cancel: () => void;
    save: () => Promise<void>;
    remove: () => Promise<void>;
};

export function useProfilePhoto(gateway: MedicalCenterGateway, refreshAccount: () => Promise<void>): ProfilePhoto
{
    const [file, setFile] = useState<File | null>(null);
    const [previewUrl, setPreviewUrl] = useState<string>();
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [message, setMessage] = useState('');

    useEffect(() =>
    {
        if (!file) { setPreviewUrl(undefined); return; }
        const url = URL.createObjectURL(file);
        setPreviewUrl(url);
        return () => URL.revokeObjectURL(url);
    }, [file]);

    function select(next: File | undefined): void
    {
        if (!next || busy) return;
        setError('');
        setMessage('');
        if (!PHOTO_TYPES.includes(next.type) || !/\.(jpe?g|png)$/i.test(next.name))
        {
            setError('Выберите фотографию в формате JPG или PNG.');
            return;
        }
        if (next.size === 0 || next.size > MAX_PHOTO_BYTES)
        {
            setError('Размер фотографии должен быть больше нуля и не превышать 10 МБ.');
            return;
        }
        if (next.name.length > 255)
        {
            setError('Сократите имя файла до 255 символов.');
            return;
        }
        setFile(next);
    }

    function cancel(): void
    {
        if (busy) return;
        setFile(null);
        setError('');
        setMessage('');
    }

    async function save(): Promise<void>
    {
        if (!file || busy) return;
        setBusy(true);
        setError('');
        setMessage('');
        try
        {
            await gateway.updateAccountPhoto(file);
            setFile(null);
            setMessage('Фотография сохранена.');
            try { await refreshAccount(); }
            catch { setMessage('Фотография сохранена. Обновите страницу, чтобы увидеть её в профиле.'); }
        }
        catch (reason) { setError(errorMessage(reason)); }
        finally { setBusy(false); }
    }

    async function remove(): Promise<void>
    {
        if (busy) return;
        setBusy(true);
        setError('');
        setMessage('');
        try
        {
            await gateway.deleteAccountPhoto();
            setFile(null);
            setMessage('Фотография удалена.');
            try { await refreshAccount(); }
            catch { setMessage('Фотография удалена. Обновите страницу, чтобы увидеть изменения.'); }
        }
        catch (reason) { setError(errorMessage(reason)); }
        finally { setBusy(false); }
    }

    return { file, previewUrl, busy, error, message, select, cancel, save, remove };
}
