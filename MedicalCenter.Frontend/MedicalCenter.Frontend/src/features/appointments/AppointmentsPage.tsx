import type { JSX } from 'react';
import { Clock3 } from 'lucide-react';
import { useCallback, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useWorkspace } from '../../app/workspaceContext';
import type { AppointmentSummary } from '../../domain/medical';
import { DateTile, EmptyState, Loading, Notice, PageHeader, Retry, StatusBadge } from '../../shared/Components';
import { formatDate, formatTime } from '../../shared/format';
import { useResource } from '../../shared/useResource';
import { ResultDialog } from '../results/ResultDialog';
import { AppointmentDetailsDialog } from './AppointmentDetailsDialog';
import { PatientSearch } from './PatientSearch';

function VisitRow({ appointment, onOpen }: { appointment: AppointmentSummary; onOpen: () => void }): JSX.Element
{
    return (
        <article className="panel visit-row">
            <DateTile value={appointment.startTime} />
            <div className="visit-row-main">
                <h3>{appointment.serviceName}</h3>
                <p>{appointment.doctorFullName}</p>
                <p><Clock3 size={15} />{formatTime(appointment.startTime)}–{formatTime(appointment.endTime)}</p>
            </div>
            <StatusBadge status={appointment.status} />
            <button className="button button-secondary" type="button" onClick={onOpen}
                aria-label={'Подробнее: ' + appointment.serviceName + ', ' + formatDate(appointment.startTime)}>
                Подробнее
            </button>
        </article>
    );
}

export function AppointmentsPage(): JSX.Element
{
    const { gateway, role, account, revision, refresh, book, receptionPatient, setReceptionPatient } = useWorkspace();
    const [tab, setTab] = useState<'upcoming' | 'history'>('upcoming');
    const [searchParams, setSearchParams] = useSearchParams();
    const [resultAppointment, setResultAppointment] = useState<AppointmentSummary | null>(null);
    const [notice, setNotice] = useState('');
    const viewingId = searchParams.get('view');
    const owner = role === 'Doctor' ? 'doctor' : 'patient';
    const ownerId = role === 'Doctor' ? account.doctorId : role === 'Receptionist' ? receptionPatient?.id : account.patientId;
    const canBook = role === 'Receptionist' || Boolean(role === 'Patient' && account.patientId);
    const load = useCallback((signal: AbortSignal) =>
        ownerId ? gateway.listAppointments(owner, ownerId, signal) : Promise.resolve([]), [gateway, ownerId, owner, revision]);
    const { resource, reload } = useResource(load);
    const all = resource.status === 'ready' ? resource.data : [];
    const upcoming = all.filter((item) => item.status === 1).sort((a, b) => Date.parse(a.startTime) - Date.parse(b.startTime));
    const history = all.filter((item) => item.status !== 1).sort((a, b) => Date.parse(b.startTime) - Date.parse(a.startTime));
    const visible = tab === 'upcoming' ? upcoming : history;
    const viewing = all.find((item) => item.id === viewingId);
    const title = role === 'Receptionist' ? 'Приёмы пациентов' : 'Мои приёмы';

    function changeView(id?: string): void
    {
        const next = new URLSearchParams(searchParams);
        if (id) next.set('view', id);
        else next.delete('view');
        setSearchParams(next, { replace: !id });
    }

    function showBooking(): void
    {
        book(receptionPatient && role === 'Receptionist' ? { patient: receptionPatient } : undefined);
    }

    return (
        <>
            <PageHeader title={title} description={role === 'Receptionist' ? 'Поиск пациента и управление записью' : 'Запланированные визиты и история посещений'}
                action={canBook && <button type="button" className="button button-primary" onClick={showBooking}>
                    {role === 'Receptionist' ? 'Записать на приём' : 'Записаться на приём'}
                </button>} />
            {notice && <div className="notice-block"><Notice tone="success">{notice}</Notice></div>}
            {role === 'Receptionist' && (
                <section className="panel panel-pad patient-panel">
                    <PatientSearch gateway={gateway} selected={receptionPatient}
                        onSelect={(patient) => { setReceptionPatient(patient); changeView(); setNotice(''); }} />
                </section>
            )}
            {!ownerId ? (
                <div className="panel"><EmptyState
                    title={role === 'Receptionist' ? 'Выберите пациента' : 'Профиль ещё не привязан'}
                    description={role === 'Receptionist' ? 'Введите имя или фамилию пациента, чтобы посмотреть его приёмы.' : 'Для доступа к приёмам обратитесь в регистратуру.'}
                /></div>
            ) : (
                <>
                    <div className="visit-tabs" aria-label="Фильтр приёмов">
                        <button type="button" aria-pressed={tab === 'upcoming'} onClick={() => setTab('upcoming')}>
                            Запланированные{resource.status === 'ready' && <span>{upcoming.length}</span>}
                        </button>
                        <button type="button" aria-pressed={tab === 'history'} onClick={() => setTab('history')}>
                            История{resource.status === 'ready' && <span>{history.length}</span>}
                        </button>
                    </div>
                    {resource.status === 'loading' ? <div className="panel"><Loading label="Загружаем приёмы…" /></div> :
                        resource.status === 'error' ? <div className="panel panel-pad"><Retry message={resource.message} onRetry={reload} /></div> :
                            visible.length ? <div className="visit-list">
                                {visible.map((appointment) => <VisitRow key={appointment.id} appointment={appointment} onOpen={() => changeView(appointment.id)} />)}
                            </div> : <div className="panel"><EmptyState
                                title={tab === 'upcoming' ? 'Запланированных приёмов нет' : 'История пока пуста'}
                                description={tab === 'upcoming' && canBook ? 'Выберите услугу, врача и удобное время.' : undefined}
                                action={tab === 'upcoming' && canBook && <button type="button" className="button button-primary" onClick={showBooking}>Выбрать время</button>}
                            /></div>}
                </>
            )}
            {viewingId && resource.status === 'ready' && ownerId && !viewing && (
                <div className="inline-notice"><Notice>Приём не найден в текущем списке.</Notice></div>
            )}
            {viewing && !resultAppointment && (
                <AppointmentDetailsDialog key={viewing.id} appointment={viewing}
                    onClose={() => changeView()}
                    onRescheduled={() => { changeView(); refresh(); setNotice('Приём перенесён.'); }}
                    onResult={() => { changeView(); setResultAppointment(viewing); }}
                />
            )}
            {resultAppointment && (
                <ResultDialog gateway={gateway} appointment={resultAppointment} canWrite={role === 'Doctor'}
                    onClose={() => setResultAppointment(null)}
                    onSaved={() => { refresh(); setNotice('Результат приёма сохранён.'); }}
                />
            )}
        </>
    );
}

