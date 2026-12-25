import type { JSX } from 'react';
import { useCallback, useState } from 'react';
import { Stethoscope } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { useOptionalWorkspace } from '../../app/workspaceContext';
import type { Service, Specialization } from '../../domain/medical';
import { formatPrice } from '../../shared/format';
import { ServiceFormDialog, SpecializationFormDialog } from '../admin/AdminDialogs';
import { SERVICE_CATEGORIES } from './serviceCategories';
import { DirectorySearch, DirectoryStatus, NoMatches, useDirectory, type DirectoryPageProps } from './DirectoryControls';
import { matchesSearch } from './matchesSearch';
import { ConfirmDeleteDialog, Loading, PageHeader, Retry } from '../../shared/Components';
import { useResource } from '../../shared/useResource';

import type { MedicalCenterGateway } from '../../application/MedicalCenterGateway';

const LOAD_SERVICES = (gateway: MedicalCenterGateway, signal: AbortSignal): Promise<Service[]> => gateway.listServices(signal);

function ServiceCard({ service, canBook, onBook, onEdit, onDelete }: Omit<DirectoryPageProps, 'gateway'> & { service: Service; onEdit?: () => void; onDelete?: () => void }): JSX.Element
{
    const { name: categoryName, Icon } = SERVICE_CATEGORIES[service.category] ?? { name: 'Медицинская услуга', Icon: Stethoscope };
    const available = service.status === 1;

    return (
        <article className="panel directory-card">
            <div className="directory-card-heading">
                <span className="directory-card-icon"><Icon size={23} aria-hidden="true" /></span>
                <div>
                    <p>{categoryName}</p>
                    <h2>{service.name}</h2>
                </div>
            </div>
            <div className="directory-card-footer directory-service-footer">
                <span className="directory-price">{formatPrice(service.price)}</span>
                {!available && <span className="directory-card-note">Услуга недоступна</span>}
                {onEdit && (
                    <button
                        className="button button-secondary directory-book"
                        type="button"
                        onClick={onEdit}
                        aria-label={`Редактировать услугу ${service.name}`}
                    >
                        Редактировать
                    </button>
                )}
                {canBook && available && (
                    <button
                        className="button button-secondary directory-book"
                        type="button"
                        onClick={() => onBook({ serviceId: service.id })}
                        aria-label={`Записаться на услугу ${service.name}`}
                    >
                        Записаться
                    </button>
                )}
                {onDelete && (
                    <button
                        className="button button-danger directory-book"
                        type="button"
                        onClick={onDelete}
                        aria-label={`Удалить услугу ${service.name}`}
                    >
                        Удалить
                    </button>
                )}
            </div>
        </article>
    );
}

function SpecializationsTab({ gateway, isAdmin, onEdit, onDelete }: { gateway: MedicalCenterGateway; isAdmin: boolean; onEdit: (specialization: Specialization) => void; onDelete: (specialization: Specialization) => void }): JSX.Element
{
    const load = useCallback((signal: AbortSignal) => gateway.listSpecializations(signal), [gateway]);
    const { resource, reload } = useResource(load);

    if (resource.status === 'loading')
    {
        return <div className="panel directory-status"><Loading label="Загружаем специализации…" /></div>;
    }

    if (resource.status === 'error')
    {
        return <div className="panel directory-status"><Retry message={resource.message} onRetry={reload} /></div>;
    }

    if (resource.data.length === 0)
    {
        return <div className="panel directory-status" role="status">В справочнике пока нет специализаций.</div>;
    }

    return (
        <div className="spec-list">
            {resource.data.map((specialization) => (
                <article key={specialization.id} className="panel panel-pad spec-card">
                    <div className="spec-card-heading">
                        <div>
                            <h2>{specialization.name}</h2>
                            <p>{specialization.status === 1 ? 'Действует' : 'Недействует'}</p>
                        </div>
                        {isAdmin && (
                            <div className="spec-card-actions">
                                <button type="button" className="button button-secondary" onClick={() => onEdit(specialization)}
                                    aria-label={`Редактировать специализацию ${specialization.name}`}>
                                    Редактировать
                                </button>
                                <button type="button" className="button button-danger" onClick={() => onDelete(specialization)}
                                    aria-label={`Удалить специализацию ${specialization.name}`}>
                                    Удалить
                                </button>
                            </div>
                        )}
                    </div>
                    {specialization.services && specialization.services.length > 0 && (
                        <ul className="spec-service-list">
                            {specialization.services.map((service) => (
                                <li key={service.id}>
                                    <span>{service.name}{service.status !== 1 && <em className="spec-service-note"> · недоступна</em>}</span>
                                    <strong>{formatPrice(service.price)}</strong>
                                </li>
                            ))}
                        </ul>
                    )}
                </article>
            ))}
        </div>
    );
}

export function ServicesPage({ gateway, canBook, onBook }: DirectoryPageProps): JSX.Element
{
    const role = useOptionalWorkspace()?.role;
    const isAdmin = role === 'Admin';
    const { resource: state, reload: retry } = useDirectory(gateway, LOAD_SERVICES);
    const [tab, setTab] = useState<'services' | 'specializations'>('services');
    const [search, setSearch] = useState('');
    const [editing, setEditing] = useState<Service | 'new' | null>(null);
    const [editingSpec, setEditingSpec] = useState<Specialization | 'new' | null>(null);
    const [deletingService, setDeletingService] = useState<Service | null>(null);
    const [deletingSpec, setDeletingSpec] = useState<Specialization | null>(null);
    const [specRevision, setSpecRevision] = useState(0);
    const [searchParams, setSearchParams] = useSearchParams();
    const categoryParam = searchParams.get('category');
    const category = categoryParam && Object.hasOwn(SERVICE_CATEGORIES, categoryParam) ? categoryParam : '';

    function setCategory(value: string): void
    {
        const next = new URLSearchParams(searchParams);

        if (value)
        {
            next.set('category', value);
        }
        else
        {
            next.delete('category');
        }

        setSearchParams(next);
    }

    return (
        <section className="directory-page">
            <PageHeader title="Услуги и цены" description="Консультации, диагностика и анализы медицинского центра."
                action={isAdmin && (tab === 'services'
                    ? <button type="button" className="button button-primary" onClick={() => setEditing('new')}>Добавить услугу</button>
                    : <button type="button" className="button button-primary" onClick={() => setEditingSpec('new')}>Добавить специализацию</button>)} />
            <div className="visit-tabs" aria-label="Раздел каталога">
                <button type="button" aria-pressed={tab === 'services'} onClick={() => setTab('services')}>
                    Услуги{state.status === 'ready' && <span>{state.data.length}</span>}
                </button>
                <button type="button" aria-pressed={tab === 'specializations'} onClick={() => setTab('specializations')}>
                    Специализации
                </button>
            </div>
            {tab === 'services' ? (
                <DirectoryStatus state={state} retry={retry} emptyMessage="В каталоге пока нет услуг.">
                    {(services) => {
                        const filtered = services.filter((service) =>
                            (!category || String(service.category) === category) && matchesSearch(search, service.name));

                        return (
                            <>
                                <div className="directory-controls">
                                    <DirectorySearch label="Название услуги" value={search} onChange={setSearch} />
                                    <label className="directory-select">
                                        <span className="directory-visually-hidden">Категория услуги</span>
                                        <select className="input" value={category} onChange={(event) => setCategory(event.target.value)}>
                                            <option value="">Все категории</option>
                                            {Object.entries(SERVICE_CATEGORIES).map(([value, option]) => (
                                                <option key={value} value={value}>{option.name}</option>
                                            ))}
                                        </select>
                                    </label>
                                </div>
                                {filtered.length > 0 ? (
                                    <div className="directory-grid">
                                        {filtered.map((service) => (
                                            <ServiceCard key={service.id} service={service} canBook={canBook} onBook={onBook}
                                                onEdit={isAdmin ? () => setEditing(service) : undefined}
                                                onDelete={isAdmin ? () => setDeletingService(service) : undefined} />
                                        ))}
                                    </div>
                                ) : (
                                    <NoMatches onReset={() => { setSearch(''); setCategory(''); }} />
                                )}
                            </>
                        );
                    }}
                </DirectoryStatus>
            ) : (
                <SpecializationsTab key={specRevision} gateway={gateway} isAdmin={isAdmin} onEdit={setEditingSpec} onDelete={setDeletingSpec} />
            )}
            {editing && (
                <ServiceFormDialog
                    existing={editing === 'new' ? undefined : editing}
                    onClose={() => setEditing(null)}
                    onSaved={() => { setEditing(null); retry(); }}
                />
            )}
            {editingSpec && (
                <SpecializationFormDialog
                    existing={editingSpec === 'new' ? undefined : editingSpec}
                    onClose={() => setEditingSpec(null)}
                    onSaved={() => { setEditingSpec(null); setSpecRevision((value) => value + 1); retry(); }}
                />
            )}
            {deletingService && (
                <ConfirmDeleteDialog
                    title="Удаление услуги"
                    message={<>Удалить услугу <strong>{deletingService.name}</strong>? Действие нельзя отменить.</>}
                    onConfirm={async () => {
                        await gateway.deleteService(deletingService.id);
                        setDeletingService(null);
                        setSpecRevision((value) => value + 1);
                        retry();
                    }}
                    onClose={() => setDeletingService(null)}
                />
            )}
            {deletingSpec && (
                <ConfirmDeleteDialog
                    title="Удаление специализации"
                    message={<>Удалить специализацию <strong>{deletingSpec.name}</strong>? Действие нельзя отменить.</>}
                    onConfirm={async () => {
                        await gateway.deleteSpecialization(deletingSpec.id);
                        setDeletingSpec(null);
                        setSpecRevision((value) => value + 1);
                        retry();
                    }}
                    onClose={() => setDeletingSpec(null)}
                />
            )}
        </section>
    );
}

