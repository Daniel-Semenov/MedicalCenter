import type { JSX } from 'react';
import { CalendarCheck, CalendarDays, Check, MapPin, Stethoscope, UserRound } from 'lucide-react';
import { useCallback, useState } from 'react';
import type { BookingSelection } from '../../app/workspaceContext';
import { useWorkspace } from '../../app/workspaceContext';
import type { Patient, Slot } from '../../domain/medical';
import { Dialog, Loading, Notice, Retry } from '../../shared/Components';
import { formatDate, formatBuildingAddress, formatPrice, formatTime } from '../../shared/format';
import { errorMessage, useResource } from '../../shared/useResource';
import { PatientSearch } from './PatientSearch';
import { SlotPicker } from './SlotPicker';

const BOOKING_STEPS = ['Услуга и врач', 'Дата и время', 'Подтверждение'];

type BookingDialogProps = {
    selection: BookingSelection;
    onClose: () => void;
    onBooked: (id: string, patient: Patient) => void;
};

export function BookingDialog({ selection, onClose, onBooked }: BookingDialogProps): JSX.Element
{
    const { gateway, account, role } = useWorkspace();
    const [step, setStep] = useState(0);
    const [patient, setPatient] = useState<Patient | null>(() =>
        selection.patient ?? (role === 'Patient' && account.patientId ? { id: account.patientId, fullName: account.displayName } : null)
    );
    const [serviceId, setServiceId] = useState(selection.serviceId ?? '');
    const [doctorId, setDoctorId] = useState(selection.doctorId ?? '');
    const [slot, setSlot] = useState<Slot | null>(null);
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const load = useCallback((signal: AbortSignal) =>
        Promise.all([gateway.listServices(signal), gateway.listDoctors(signal)]), [gateway]);
    const { resource, reload } = useResource(load);
    const services = resource.status === 'ready' ? resource.data[0].filter((item) => item.status === 1) : [];
    const doctors = resource.status === 'ready' ? resource.data[1].filter((item) => item.isActive && item.officeId) : [];
    const compatible = serviceId ? doctors.filter((doctor) => doctor.serviceIds.includes(serviceId)) : doctors;
    const service = services.find((item) => item.id === serviceId);
    const doctor = compatible.find((item) => item.id === doctorId);
    const canContinue = step === 0 ? Boolean(patient && service && doctor) : Boolean(slot);

    function selectService(value: string): void
    {
        setServiceId(value);
        setSlot(null);
        const candidates = doctors.filter((item) => item.serviceIds.includes(value));

        if (!candidates.some((item) => item.id === doctorId))
        {
            setDoctorId(candidates.length === 1 ? candidates[0].id : '');
        }
    }

    function changeStep(value: number): void
    {
        if (value === 1 && step === 2) setSlot(null);
        setStep(value);
        setError('');
    }

    async function confirm(): Promise<void>
    {
        if (!patient || !service || !doctor || !slot || busy) return;

        setBusy(true);
        setError('');

        try
        {
            const id = await gateway.createAppointment({ patientId: patient.id, serviceId: service.id, timeSlotId: slot.id });
            onBooked(id, patient);
        }
        catch (reason)
        {
            setError(errorMessage(reason));
        }
        finally
        {
            setBusy(false);
        }
    }

    return (
        <Dialog title="Запись на приём" onClose={onClose} locked={busy} wide>
            <ol className="booking-steps">
                {BOOKING_STEPS.map((label, index) => (
                    <li key={label} className={index === step ? 'current' : index < step ? 'done' : ''}
                        aria-current={index === step ? 'step' : undefined}>
                        <span>{index < step ? <Check size={15} /> : index + 1}</span>{label}
                    </li>
                ))}
            </ol>
            {resource.status === 'loading' ? <Loading label="Загружаем каталог и врачей…" /> : resource.status === 'error' ? (
                <Retry message={resource.message} onRetry={reload} />
            ) : (
                <div className="booking-body">
                    {step === 0 && (
                        <>
                            {role === 'Receptionist' && <PatientSearch gateway={gateway} selected={patient} onSelect={setPatient} />}
                            <div className="form-grid">
                                <label className="field">Медицинская услуга
                                    <select className="input" value={service?.id ?? ''} onChange={(event) => selectService(event.target.value)}>
                                        <option value="">Выберите услугу</option>
                                        {services.map((item) => <option key={item.id} value={item.id}>{item.name} · {formatPrice(item.price)}</option>)}
                                    </select>
                                </label>
                                <label className="field">Врач
                                    <select className="input" value={doctor?.id ?? ''} onChange={(event) => { setDoctorId(event.target.value); setSlot(null); }}>
                                        <option value="">Выберите врача</option>
                                        {compatible.map((item) => <option key={item.id} value={item.id}>{item.fullName}{item.specializationName ? ' · ' + item.specializationName : ''}</option>)}
                                    </select>
                                </label>
                            </div>
                            {service && !compatible.length && <Notice>Для этой услуги пока нет врача с назначенным кабинетом.</Notice>}
                            {doctor?.officeAddress && <p className="inline-detail"><MapPin size={17} />{formatBuildingAddress(doctor.officeAddress)}</p>}
                        </>
                    )}
                    {step === 1 && doctor && (
                        <SlotPicker gateway={gateway} doctorId={doctor.id} selected={slot} onSelect={setSlot} />
                    )}
                    {step === 2 && doctor && service && slot && patient && (
                        <div className="booking-confirmation">
                            <span className="icon-chip chip-yellow"><CalendarCheck size={22} /></span>
                            <h3>{service.name}</h3>
                            <div className="confirmation-lines">
                                <p><CalendarDays size={18} />{formatDate(slot.startTime)}, {formatTime(slot.startTime)}–{formatTime(slot.endTime)}</p>
                                <p><Stethoscope size={18} />{doctor.fullName}</p>
                                <p><UserRound size={18} />{patient.fullName}</p>
                                {doctor.officeAddress && <p><MapPin size={18} />{formatBuildingAddress(doctor.officeAddress)}</p>}
                            </div>
                            <strong>{formatPrice(service.price)}</strong>
                        </div>
                    )}
                    {error && <Notice tone="error">{error}</Notice>}
                </div>
            )}
            <div className="dialog-actions">
                {step === 0 ? <button type="button" className="button button-secondary" onClick={onClose}>Отмена</button> :
                    <button type="button" className="button button-secondary" disabled={busy} onClick={() => changeStep(step - 1)}>Назад</button>}
                {step < 2 ? <button type="button" className="button button-primary" disabled={!canContinue || resource.status !== 'ready'}
                    onClick={() => changeStep(step + 1)}>Далее</button> :
                    <button type="button" className="button button-primary" disabled={busy || !slot} onClick={() => void confirm()}>
                        {busy ? 'Сохраняем…' : 'Подтвердить запись'}
                    </button>}
            </div>
        </Dialog>
    );
}

