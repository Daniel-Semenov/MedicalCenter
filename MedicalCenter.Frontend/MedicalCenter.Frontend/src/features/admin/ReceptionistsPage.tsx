import type { JSX } from 'react';
import { useCallback, useState } from 'react';
import { MapPin } from 'lucide-react';
import { useWorkspace } from '../../app/workspaceContext';
import type { Receptionist } from '../../domain/medical';
import { ConfirmDeleteDialog, EmptyState, Loading, PageHeader, Retry } from '../../shared/Components';
import { formatBuildingAddress } from '../../shared/format';
import { RemoteAvatar } from '../../shared/RemoteAvatar';
import { useResource } from '../../shared/useResource';
import { ReceptionistFormDialog } from './AdminDialogs';
import '../directory/directory.css';

export function ReceptionistsPage(): JSX.Element
{
    const { gateway } = useWorkspace();
    const [editing, setEditing] = useState<Receptionist | 'new' | null>(null);
    const [deleting, setDeleting] = useState<Receptionist | null>(null);
    const load = useCallback((signal: AbortSignal) => gateway.listReceptionists(signal), [gateway]);
    const { resource, reload } = useResource(load);

    return (
        <section className="directory-page">
            <PageHeader title="Регистраторы" description="Учётные записи и адреса работы регистраторов."
                action={<button type="button" className="button button-primary" onClick={() => setEditing('new')}>Добавить регистратора</button>} />
            {resource.status === 'loading' ? (
                <div className="panel"><Loading label="Загружаем список…" /></div>
            ) : resource.status === 'error' ? (
                <div className="panel panel-pad"><Retry message={resource.message} onRetry={reload} /></div>
            ) : resource.data.length === 0 ? (
                <div className="panel"><EmptyState title="Регистраторов пока нет" description="Создайте первую учётную запись регистратора." /></div>
            ) : (
                <div className="directory-grid directory-grid-three">
                    {resource.data.map((receptionist) => (
                        <article key={receptionist.id} className="panel directory-card">
                            <div className="directory-card-heading">
                                <RemoteAvatar gateway={gateway} accountId={receptionist.accountId} name={receptionist.fullName} size="large" />
                                <div>
                                    <h2>{receptionist.fullName}</h2>
                                    <p>{receptionist.email}</p>
                                </div>
                            </div>
                            <p className="directory-card-detail">
                                <MapPin size={16} aria-hidden="true" />
                                <span>{receptionist.officeAddress || receptionist.officeName
                                    ? formatBuildingAddress(receptionist.officeAddress || receptionist.officeName || '')
                                    : 'Адрес не указан'}</span>
                            </p>
                            <div className="directory-card-footer">
                                <button type="button" className="button button-secondary directory-book" onClick={() => setEditing(receptionist)}
                                    aria-label={`Редактировать регистратора ${receptionist.fullName}`}>
                                    Редактировать
                                </button>
                                <button type="button" className="button button-danger directory-book" onClick={() => setDeleting(receptionist)}
                                    aria-label={`Удалить регистратора ${receptionist.fullName}`}>
                                    Удалить
                                </button>
                            </div>
                        </article>
                    ))}
                </div>
            )}
            {editing && (
                <ReceptionistFormDialog
                    existing={editing === 'new' ? undefined : editing}
                    onClose={() => setEditing(null)}
                    onSaved={() => { setEditing(null); reload(); }}
                />
            )}
            {deleting && (
                <ConfirmDeleteDialog
                    title="Удаление регистратора"
                    message={<>Удалить регистратора <strong>{deleting.fullName}</strong>? Профиль будет удалён без возможности восстановления.</>}
                    onConfirm={async () => { await gateway.deleteReceptionist(deleting.id); setDeleting(null); reload(); }}
                    onClose={() => setDeleting(null)}
                />
            )}
        </section>
    );
}