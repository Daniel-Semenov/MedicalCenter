import type { JSX } from 'react';
import { Clock3 } from 'lucide-react';
import { useCallback } from 'react';
import { Link } from 'react-router-dom';
import { useWorkspace } from '../../app/workspaceContext';
import type { AppointmentSummary } from '../../domain/medical';
import { Avatar, DateTile, EmptyState, Loading, Notice, Retry, SectionHeader, StatusBadge } from '../../shared/Components';
import { formatTime } from '../../shared/format';
import { useResource } from '../../shared/useResource';
import { HomePage } from '../home/HomePage';
import { findUpcomingVisit } from '../appointments/findUpcomingVisit';
import { useClock } from '../../shared/useClock';

function NextVisit({ appointment, doctorView }: { appointment: AppointmentSummary; doctorView: boolean }): JSX.Element
{
    return (
        <article className="next-visit">
            <div className="next-visit-main">
                <DateTile value={appointment.startTime} />
                <div className="next-visit-text">
                    <StatusBadge status={appointment.status} />
                    <h3>{appointment.serviceName}</h3>
                    <p><Clock3 size={16} />{formatTime(appointment.startTime)}–{formatTime(appointment.endTime)}</p>
                </div>
            </div>
            <div className="next-visit-bottom">
                <div className="visit-doctor">
                    <Avatar name={appointment.doctorFullName} />
                    <span><strong>{appointment.doctorFullName}</strong><small>Специалист</small></span>
                </div>
                <Link className="button button-secondary" to={'/appointments?view=' + encodeURIComponent(appointment.id)}>
                    {doctorView ? 'К приёму' : 'Подробнее'}
                </Link>
            </div>
        </article>
    );
}

export function OverviewPage(): JSX.Element
{
    const { gateway, account, role, revision, book } = useWorkspace();
    const owner = role === 'Doctor' ? 'doctor' : 'patient';
    const ownerId = role === 'Doctor' ? account.doctorId : role === 'Patient' ? account.patientId : undefined;
    const canBook = role === 'Receptionist' || Boolean(role === 'Patient' && account.patientId);
    const load = useCallback((signal: AbortSignal) =>
        ownerId ? gateway.listAppointments(owner, ownerId, signal) : Promise.resolve([]), [gateway, owner, ownerId, revision]);
    const { resource, reload } = useResource(load);
    const now = useClock();
    const next = resource.status === 'ready' ? findUpcomingVisit(resource.data, now) : undefined;
    return (
        <HomePage gateway={gateway} onBook={canBook ? book : undefined}>
            <section className="home-personal"><div className="site-container">
            {((role === 'Patient' && !account.patientId) || (role === 'Doctor' && !account.doctorId)) && (
                <Notice>{role === 'Patient' ? 'Подключаем профиль пациента. Запись станет доступна после подключения.'
                    : 'К учётной записи пока не привязан профиль врача. Обратитесь в регистратуру.'}</Notice>
            )}

            <section className="panel overview-section overview-visit">
                <SectionHeader title={role === 'Receptionist' ? 'Регистратура' : ownerId ? 'Ближайший приём' : 'Медицинский центр'}
                    action={ownerId && <Link className="text-link" to="/appointments">Все приёмы</Link>} />
                {role === 'Receptionist' ? (
                    <EmptyState title="Найдите пациента" description="Откройте его приёмы или выберите время для новой записи."
                        action={<Link className="button button-primary" to="/appointments">К приёмам</Link>} />
                ) : !ownerId ? (
                    <EmptyState title="Специалисты и адреса" description="Выберите врача или уточните адрес и телефон центра."
                        action={<Link className="button button-secondary" to="/doctors">Список врачей</Link>} />
                ) : resource.status === 'loading' ? (
                    <Loading label="Загружаем приёмы…" />
                ) : resource.status === 'error' ? (
                    <Retry message={resource.message} onRetry={reload} />
                ) : next ? <NextVisit appointment={next} doctorView={role === 'Doctor'} /> : (
                    <EmptyState title="Ближайших приёмов пока нет"
                        description={canBook ? 'Выберите специалиста и подходящее время.' : undefined}
                        action={canBook && <button type="button" className="button button-secondary" onClick={() => book()}>Записаться</button>} />
                )}
            </section>
            </div></section>
        </HomePage>
    );
}
