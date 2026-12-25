import type { JSX } from 'react';
import { AlertCircle, CalendarDays, CheckCircle2, Info, LoaderCircle } from 'lucide-react';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import type { AppointmentStatus } from '../domain/medical';
import { calendarLabel, initials } from './format';
import { errorMessage } from './useResource';

export function PageHeader({ title, description, action }: { title: string; description?: string; action?: ReactNode }): JSX.Element
{
    return (
        <header className="page-heading">
            <div>
                <h1 className="page-title">{title}</h1>
                {description && <p className="page-subtitle">{description}</p>}
            </div>
            {action}
        </header>
    );
}

export function SectionHeader({ title, action }: { title: string; action?: ReactNode }): JSX.Element
{
    return (
        <header className="section-header">
            <h2>{title}</h2>
            {action}
        </header>
    );
}

export function EmptyState({ title, description, action }: { title: string; description?: string; action?: ReactNode }): JSX.Element
{
    return (
        <div className="empty-state">
            <span className="icon-chip"><CalendarDays size={22} /></span>
            <h3>{title}</h3>
            {description && <p>{description}</p>}
            {action}
        </div>
    );
}

export function Notice({ children, tone = 'info' }: { children: ReactNode; tone?: 'error' | 'success' | 'info' }): JSX.Element
{
    const Icon = tone === 'error' ? AlertCircle : tone === 'success' ? CheckCircle2 : Info;

    return (
        <div className={'notice notice-' + tone} role={tone === 'error' ? 'alert' : 'status'}>
            <Icon size={18} aria-hidden="true" />
            <div>{children}</div>
        </div>
    );
}

export function Loading({ label = 'Загрузка…' }: { label?: string }): JSX.Element
{
    return <p className="loading" role="status"><LoaderCircle size={18} />{label}</p>;
}

export function Retry({ message, onRetry }: { message: string; onRetry: () => void }): JSX.Element
{
    return (
        <div className="retry">
            <Notice tone="error">{message}</Notice>
            <button type="button" className="button button-secondary" onClick={onRetry}>Повторить</button>
        </div>
    );
}

export function Avatar({ name, photoUrl, size = 'normal' }: { name: string; photoUrl?: string; size?: 'normal' | 'large' }): JSX.Element
{
    const [failedUrl, setFailedUrl] = useState<string>();
    return <span className={'avatar avatar-' + size} aria-hidden="true">
        {photoUrl && photoUrl !== failedUrl
            ? <img src={photoUrl} alt="" referrerPolicy="no-referrer" onError={() => setFailedUrl(photoUrl)} />
            : initials(name) || 'S'}
    </span>;
}

export function DateTile({ value }: { value: string }): JSX.Element
{
    const date = calendarLabel(value);

    return (
        <div className="date-tile">
            <strong>{date.day}</strong>
            <span>{date.month}</span>
        </div>
    );
}

const STATUS_LABELS: Record<AppointmentStatus, string> = { 1: 'Запланирован', 2: 'Завершён', 3: 'Отменён' };

export function StatusBadge({ status }: { status: AppointmentStatus }): JSX.Element
{
    return <span className={'status-badge status-' + status}><i />{STATUS_LABELS[status] ?? 'Неизвестен'}</span>;
}

type DialogProps = {
    title: string;
    children: ReactNode;
    onClose: () => void;
    locked?: boolean;
    wide?: boolean;
};

export function Dialog({ title, children, onClose, locked = false, wide = false }: DialogProps): JSX.Element
{
    const element = useRef<HTMLDialogElement>(null);
    const titleId = useId();

    useEffect(() =>
    {
        const dialog = element.current;

        if (dialog && !dialog.open)
        {
            dialog.showModal();
        }

        return () => dialog?.close();
    }, []);

    return (
        <dialog
            ref={element}
            aria-labelledby={titleId}
            className={'dialog' + (wide ? ' dialog-wide' : '')}
            onCancel={(event) =>
            {
                event.preventDefault();
                if (!locked) onClose();
            }}
            onClick={(event) =>
            {
                if (!locked && event.target === event.currentTarget) onClose();
            }}
        >
            <div className="dialog-content">
                <header className="dialog-heading">
                    <h2 id={titleId}>{title}</h2>
                    <button type="button" className="icon-button" aria-label="Закрыть" onClick={onClose} disabled={locked}>
                        Закрыть
                    </button>
                </header>
                {children}
            </div>
        </dialog>
    );
}

type ConfirmDeleteDialogProps = {
    title: string;
    message: ReactNode;
    confirmLabel?: string;
    onConfirm: () => Promise<void>;
    onClose: () => void;
};

export function ConfirmDeleteDialog({ title, message, confirmLabel = 'Удалить', onConfirm, onClose }: ConfirmDeleteDialogProps): JSX.Element
{
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');

    async function confirm(): Promise<void>
    {
        if (busy) return;
        setBusy(true);
        setError('');
        try
        {
            await onConfirm();
        }
        catch (reason)
        {
            setError(errorMessage(reason));
            setBusy(false);
        }
    }

    return (
        <Dialog title={title} onClose={onClose} locked={busy}>
            <p className="confirm-delete-message">{message}</p>
            {error && <Notice tone="error">{error}</Notice>}
            <div className="dialog-actions">
                <button type="button" className="button button-secondary" onClick={onClose} disabled={busy}>Отмена</button>
                <button type="button" className="button button-danger" onClick={() => void confirm()} disabled={busy}>
                    {busy ? 'Удаляем…' : confirmLabel}
                </button>
            </div>
        </Dialog>
    );
}

