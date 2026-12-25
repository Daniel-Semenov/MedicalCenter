import type { JSX } from 'react';
import { useMemo, useState } from 'react';
import { MapPin, UsersRound } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useOptionalWorkspace } from '../../app/workspaceContext';
import type { Doctor } from '../../domain/medical';
import { DoctorFormDialog } from '../admin/AdminDialogs';
import { DirectorySearch, DirectoryStatus, NoMatches, useDirectory, type DirectoryPageProps } from './DirectoryControls';
import { matchesSearch } from './matchesSearch';
import { ConfirmDeleteDialog, PageHeader } from '../../shared/Components';
import { formatBuildingAddress } from '../../shared/format';
import { useAccountPhotoUrl } from '../../shared/RemoteAvatar';

import type { MedicalCenterGateway } from '../../application/MedicalCenterGateway';

const LOAD_DOCTORS = (gateway: MedicalCenterGateway, signal: AbortSignal): Promise<Doctor[]> => gateway.listDoctors(signal);

function DoctorPortrait({ gateway, doctor }: { gateway: MedicalCenterGateway; doctor: Doctor }): JSX.Element
{
    const [failedUrl, setFailedUrl] = useState<string | null>(null);
    const photoUrl = useAccountPhotoUrl(gateway, doctor.accountId, doctor.photoUrl);

    if (photoUrl && photoUrl !== failedUrl)
    {
        return (
            <img
                className="directory-portrait"
                src={photoUrl}
                alt=""
                loading="lazy"
                referrerPolicy="no-referrer"
                onError={() => setFailedUrl(photoUrl)}
            />
        );
    }

    const initials = [doctor.firstName?.[0], doctor.lastName?.[0]].filter(Boolean).join('');

    return (
        <span className="directory-portrait directory-initials" aria-hidden="true">
            {initials || <UsersRound size={24} />}
        </span>
    );
}

function DoctorCard({ gateway, doctor, canBook, onBook, onEdit, onSchedule, onDelete }: DirectoryPageProps & { doctor: Doctor; onEdit?: () => void; onSchedule?: () => void; onDelete?: () => void }): JSX.Element
{
    return (
        <article className="panel directory-card">
            <div className="directory-card-heading">
                <DoctorPortrait gateway={gateway} doctor={doctor} />
                <div>
                    <h2>{doctor.fullName}</h2>
                    <p>{doctor.specializationName || 'Специализация не указана'}</p>
                </div>
            </div>
            {(doctor.officeAddress || doctor.officeName) && (
                <p className="directory-card-detail">
                    <MapPin size={16} aria-hidden="true" />
                    <span>{formatBuildingAddress(doctor.officeAddress || doctor.officeName || '')}</span>
                </p>
            )}
            <div className="directory-card-footer">
                {!doctor.isActive && <span className="directory-card-note">Приём недоступен</span>}
                {onEdit && (
                    <button className="button button-secondary directory-book" type="button" onClick={onEdit}
                        aria-label={`Редактировать врача ${doctor.fullName}`}>
                        Редактировать
                    </button>
                )}
                {onSchedule && (
                    <button className="button button-secondary directory-book" type="button" onClick={onSchedule}
                        aria-label={`Расписание врача ${doctor.fullName}`}>
                        Расписание
                    </button>
                )}
                {canBook && doctor.isActive && (
                    <button
                        className="button button-secondary directory-book"
                        type="button"
                        onClick={() => onBook({ doctorId: doctor.id })}
                        aria-label={`Записаться к врачу ${doctor.fullName}`}
                    >
                        Записаться
                    </button>
                )}
                {onDelete && (
                    <button className="button button-danger directory-book" type="button" onClick={onDelete}
                        aria-label={`Удалить врача ${doctor.fullName}`}>
                        Удалить
                    </button>
                )}
            </div>
        </article>
    );
}

export function DoctorsPage({ gateway, canBook, onBook }: DirectoryPageProps): JSX.Element
{
    const role = useOptionalWorkspace()?.role;
    const isAdmin = role === 'Admin';
    const navigate = useNavigate();
    const { resource: state, reload: retry } = useDirectory(gateway, LOAD_DOCTORS);
    const [search, setSearch] = useState('');
    const [specialization, setSpecialization] = useState('');
    const [editing, setEditing] = useState<Doctor | 'new' | null>(null);
    const [deleting, setDeleting] = useState<Doctor | null>(null);
    const doctors = state.status === 'ready' ? state.data : undefined;
    const specializations = useMemo(() => Array.from(new Set(doctors?.flatMap(({ specializationName }) =>
        specializationName ? [specializationName] : []))).sort((left, right) => left.localeCompare(right, 'ru')), [doctors]);
    const filtered = useMemo(() => doctors?.filter((doctor) =>
        (!specialization || doctor.specializationName === specialization)
        && matchesSearch(search, doctor.fullName, doctor.specializationName, doctor.officeName)) ?? [],
    [doctors, search, specialization]);

    return (
        <section className="directory-page">
            <PageHeader title="Врачи" description="Найдите специалиста по имени или направлению."
                action={isAdmin && <button type="button" className="button button-primary" onClick={() => setEditing('new')}>Добавить врача</button>} />
            <DirectoryStatus state={state} retry={retry} emptyMessage="В справочнике пока нет врачей.">
                {() => (
                        <>
                            <div className="directory-controls">
                                <DirectorySearch label="Имя врача или специализация" value={search} onChange={setSearch} />
                                {specializations.length > 0 && (
                                    <label className="directory-select">
                                        <span className="directory-visually-hidden">Специализация</span>
                                        <select className="input" value={specialization} onChange={(event) => setSpecialization(event.target.value)}>
                                            <option value="">Все специализации</option>
                                            {specializations.map((name) => <option key={name}>{name}</option>)}
                                        </select>
                                    </label>
                                )}
                            </div>
                            {filtered.length > 0 ? (
                                <div className="directory-grid directory-grid-three">
                                    {filtered.map((doctor) => (
                                        <DoctorCard key={doctor.id} gateway={gateway} doctor={doctor} canBook={canBook} onBook={onBook}
                                            onEdit={isAdmin ? () => setEditing(doctor) : undefined}
                                            onSchedule={isAdmin ? () => navigate('/schedule?doctor=' + encodeURIComponent(doctor.id)) : undefined}
                                            onDelete={isAdmin ? () => setDeleting(doctor) : undefined} />
                                    ))}
                                </div>
                            ) : (
                                <NoMatches onReset={() => { setSearch(''); setSpecialization(''); }} />
                            )}
                        </>
                )}
            </DirectoryStatus>
            {editing && (
                <DoctorFormDialog
                    existing={editing === 'new' ? undefined : editing}
                    onClose={() => setEditing(null)}
                    onSaved={() => { setEditing(null); retry(); }}
                />
            )}
            {deleting && (
                <ConfirmDeleteDialog
                    title="Удаление врача"
                    message={<>Удалить врача <strong>{deleting.fullName}</strong>? Профиль будет удалён без возможности восстановления.</>}
                    onConfirm={async () => { await gateway.deleteDoctor(deleting.id); setDeleting(null); retry(); }}
                    onClose={() => setDeleting(null)}
                />
            )}
        </section>
    );
}

