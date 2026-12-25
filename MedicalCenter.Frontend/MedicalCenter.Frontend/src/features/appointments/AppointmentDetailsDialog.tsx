import type { JSX } from 'react';
import { CalendarDays, Clock3, MapPin, Stethoscope } from 'lucide-react';
import { useCallback, useState } from 'react';
import { useWorkspace } from '../../app/workspaceContext';
import type { AppointmentSummary, Slot } from '../../domain/medical';
import { Dialog, Loading, Notice, Retry, StatusBadge } from '../../shared/Components';
import { formatDate, formatBuildingAddress, formatTime } from '../../shared/format';
import { RemoteAvatar } from '../../shared/RemoteAvatar';
import { errorMessage, useResource } from '../../shared/useResource';
import { SlotPicker } from './SlotPicker';

export function AppointmentDetailsDialog({ appointment, onClose, onRescheduled, onResult }: {
    appointment: AppointmentSummary; onClose: () => void; onRescheduled: () => void; onResult: () => void;
}): JSX.Element
{
    const { gateway, role, account, receptionPatient } = useWorkspace();
    const [reschedule, setReschedule] = useState(false);
    const [slot, setSlot] = useState<Slot | null>(null);
    const [pending, setPending] = useState(false);
    const [error, setError] = useState('');
    const load = useCallback((signal: AbortSignal) => gateway.getAppointment(appointment.id, signal), [gateway, appointment.id]);
    const { resource, reload } = useResource(load);
    const detail = resource.status === 'ready' ? resource.data : undefined;
    const allowed = detail && (role === 'Doctor' ? detail.doctorId === account.doctorId :
        detail.patientId === (role === 'Receptionist' ? receptionPatient?.id : account.patientId));
    const canWrite = role === 'Doctor' && (appointment.status === 1 || Boolean(appointment.resultId));
    const hasResult = role !== 'Receptionist' && Boolean(appointment.resultId);
    const canReschedule = role !== 'Doctor' && appointment.canReschedule && Boolean(detail?.doctorId);
    const patientId = role !== 'Patient' && allowed ? detail?.patientId : undefined;
    const loadPatient = useCallback((signal: AbortSignal) =>
        patientId ? gateway.getPatient(patientId, signal) : Promise.resolve(null), [gateway, patientId]);
    const { resource: patientResource } = useResource(loadPatient);
    const patient = patientResource.status === 'ready' ? patientResource.data : null;

    async function save(): Promise<void>
    {
        if (!slot || pending) return;
        setPending(true);
        setError('');

        try
        {
            await gateway.rescheduleAppointment(appointment.id, slot.id);
            onRescheduled();
        }
        catch (reason)
        {
            setError(errorMessage(reason));
        }
        finally
        {
            setPending(false);
        }
    }

    return (
        <Dialog title={reschedule ? 'Перенос приёма' : 'Детали приёма'} onClose={onClose} locked={pending} wide={reschedule}>
            {resource.status === 'loading' ? <Loading /> : resource.status === 'error' ? (
                <Retry message={resource.message} onRetry={reload} />
            ) : !detail || !allowed ? <Notice tone="error">Этот приём недоступен в текущем профиле.</Notice> : reschedule ? (
                <>
                    <p className="dialog-context">{detail.serviceName} · {detail.doctorFullName}</p>
                    <SlotPicker gateway={gateway} doctorId={detail.doctorId} selected={slot} onSelect={setSlot} />
                    {error && <Notice tone="error">{error}</Notice>}
                    <div className="dialog-actions">
                        <button type="button" className="button button-secondary" disabled={pending} onClick={() => { setReschedule(false); setSlot(null); setError(''); }}>Назад</button>
                        <button type="button" className="button button-primary" disabled={!slot || pending} onClick={() => void save()}>
                            {pending ? 'Сохраняем…' : 'Сохранить новое время'}
                        </button>
                    </div>
                </>
            ) : (
                <>
                    <div className="detail-hero">
                        <StatusBadge status={detail.status} /><h3>{detail.serviceName}</h3>
                        <div className="confirmation-lines">
                            <p><CalendarDays size={18} />{formatDate(detail.startTime)}</p>
                            <p><Clock3 size={18} />{formatTime(detail.startTime)}–{formatTime(detail.endTime)}</p>
                            <p><Stethoscope size={18} />{detail.doctorFullName}</p>
                            {role !== 'Patient' && (
                                <div className="detail-patient">
                                    <RemoteAvatar gateway={gateway} accountId={patient?.accountId} name={detail.patientFullName} />
                                    <span>{detail.patientFullName}</span>
                                </div>
                            )}
                            {detail.officeAddress && <p><MapPin size={18} />{formatBuildingAddress(detail.officeAddress)}</p>}
                        </div>
                    </div>
                    {(canReschedule || canWrite || hasResult) && (
                        <div className="dialog-actions">
                            {canReschedule && <button type="button" className="button button-secondary" onClick={() => setReschedule(true)}>Перенести</button>}
                            {(canWrite || hasResult) && (
                                <button type="button" className="button button-primary" onClick={onResult}>
                                    {appointment.resultId ? 'Открыть результат' : 'Оформить результат'}
                                </button>
                            )}
                        </div>
                    )}
                </>
            )}
        </Dialog>
    );
}

