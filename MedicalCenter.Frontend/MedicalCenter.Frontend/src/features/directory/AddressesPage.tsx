import type { JSX } from 'react';
import { useState } from 'react';
import { MapPin, Phone } from 'lucide-react';
import { useOptionalWorkspace } from '../../app/workspaceContext';
import type { Office } from '../../domain/medical';
import { OfficeFormDialog } from '../admin/AdminDialogs';
import { DirectorySearch, DirectoryStatus, NoMatches, useDirectory, type DirectoryPageProps } from './DirectoryControls';
import { matchesSearch } from './matchesSearch';
import { ConfirmDeleteDialog, PageHeader } from '../../shared/Components';
import { formatBuildingAddress } from '../../shared/format';

import type { MedicalCenterGateway } from '../../application/MedicalCenterGateway';

const LOAD_OFFICES = (gateway: MedicalCenterGateway, signal: AbortSignal): Promise<Office[]> => gateway.listOffices(signal);

function AddressCard({ office, onEdit, onDelete }: { office: Office; onEdit?: () => void; onDelete?: () => void }): JSX.Element
{
    const phone = office.phoneNumber?.replace(/[^\d+]/g, '');

    return (
        <article className="panel directory-card">
            <div className="directory-card-heading">
                <span className="directory-card-icon"><MapPin size={23} aria-hidden="true" /></span>
                <div>
                    <h2>{office.fullAddress ? formatBuildingAddress(office.fullAddress) : 'Адрес не указан'}</h2>
                    <p>{office.isActive ? 'Открыто' : 'Временно закрыто'}</p>
                </div>
            </div>
            {phone && (
                <a href={`tel:${phone}`} className="directory-phone">
                    <Phone size={16} aria-hidden="true" /> {office.phoneNumber}
                </a>
            )}
            {(onEdit || onDelete) && (
                <div className="directory-card-footer">
                    {onEdit && (
                        <button className="button button-secondary directory-book" type="button" onClick={onEdit}
                            aria-label={`Редактировать адрес ${office.fullAddress}`}>
                            Редактировать
                        </button>
                    )}
                    {onDelete && (
                        <button className="button button-danger directory-book" type="button" onClick={onDelete}
                            aria-label={`Удалить адрес ${office.fullAddress}`}>
                            Удалить
                        </button>
                    )}
                </div>
            )}
        </article>
    );
}

export function AddressesPage({ gateway }: Pick<DirectoryPageProps, 'gateway'>): JSX.Element
{
    const role = useOptionalWorkspace()?.role;
    const isAdmin = role === 'Admin';
    const { resource: state, reload: retry } = useDirectory(gateway, LOAD_OFFICES);
    const [search, setSearch] = useState('');
    const [editing, setEditing] = useState<Office | 'new' | null>(null);
    const [deleting, setDeleting] = useState<Office | null>(null);

    return (
        <section className="directory-page">
            <PageHeader title="Адреса" description="Адреса зданий медицинского центра и телефоны для связи. Номер кабинета вам подскажут на ресепшене."
                action={isAdmin && <button type="button" className="button button-primary" onClick={() => setEditing('new')}>Добавить адрес</button>} />
            <DirectoryStatus state={state} retry={retry} emptyMessage="В справочнике пока нет адресов.">
                {(offices) => {
                    const filtered = offices.filter((office) => matchesSearch(search, office.fullAddress, office.phoneNumber));

                    return (
                        <>
                            <div className="directory-controls">
                                <DirectorySearch label="Адрес или телефон" value={search} onChange={setSearch} />
                            </div>
                            {filtered.length > 0 ? (
                                <div className="directory-grid">
                                    {filtered.map((office) => (
                                        <AddressCard key={office.id} office={office}
                                            onEdit={isAdmin ? () => setEditing(office) : undefined}
                                            onDelete={isAdmin ? () => setDeleting(office) : undefined} />
                                    ))}
                                </div>
                            ) : (
                                <NoMatches onReset={() => setSearch('')} />
                            )}
                        </>
                    );
                }}
            </DirectoryStatus>
            {editing && (
                <OfficeFormDialog
                    existing={editing === 'new' ? undefined : editing}
                    onClose={() => setEditing(null)}
                    onSaved={() => { setEditing(null); retry(); }}
                />
            )}
            {deleting && (
                <ConfirmDeleteDialog
                    title="Удаление адреса"
                    message={<>Удалить адрес <strong>{deleting.fullAddress ? formatBuildingAddress(deleting.fullAddress) : 'без адреса'}</strong>? Действие нельзя отменить.</>}
                    onConfirm={async () => { await gateway.deleteOffice(deleting.id); setDeleting(null); retry(); }}
                    onClose={() => setDeleting(null)}
                />
            )}
        </section>
    );
}
