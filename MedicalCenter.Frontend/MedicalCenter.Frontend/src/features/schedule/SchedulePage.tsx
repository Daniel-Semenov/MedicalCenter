import type { JSX } from 'react';
import { useCallback, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { MedicalCenterGateway } from '../../application/MedicalCenterGateway';
import { EmptyState, Notice, PageHeader } from '../../shared/Components';
import { useResource } from '../../shared/useResource';
import { DAYS, useScheduleEditor } from './useScheduleEditor';
import './schedule.css';

type SchedulePageProps = {
    gateway: MedicalCenterGateway;
    doctorId?: string | null;
    canChooseDoctor?: boolean;
};

function ScheduleEditor({ gateway, doctorId }: SchedulePageProps & { doctorId: string }): JSX.Element
{
    const { intervals, loading, loadError, saving, dirty, feedback, reload,
        addInterval, editInterval, removeInterval, save } = useScheduleEditor(gateway, doctorId);

    if (loading)
    {
        return <div className="panel schedule-status" role="status">Загружаем расписание…</div>;
    }

    if (loadError)
    {
        return <div className="panel schedule-status">
            <Notice tone="error">{loadError}</Notice>
            <button className="button button-secondary" onClick={reload} type="button">
                Повторить
            </button>
        </div>;
    }

    return <form className="panel schedule-editor" onSubmit={save}>
        <p className="schedule-timezone">
            Рабочие интервалы задаются в UTC. В карточках приёма время показано по Минску (UTC+3).
        </p>
        <div className="schedule-days">
            {DAYS.map((day) =>
            {
                const dayIntervals = intervals.filter((interval) => interval.dayOfWeek === day.value);
                return <div className="schedule-day" key={day.value}>
                    <h2 className="schedule-day__name">{day.label}</h2>
                    <div className="schedule-day__intervals">
                        {dayIntervals.length === 0 && <span className="schedule-day__empty">Выходной</span>}
                        {dayIntervals.map((interval, index) =>
                            <div className="schedule-interval" key={interval.key}>
                                <input
                                    aria-label={day.label + ', начало интервала ' + (index + 1)}
                                    className="input"
                                    disabled={saving}
                                    onChange={(event) => editInterval(interval.key, 'startTime', event.target.value)}
                                    required
                                    step="1"
                                    type="time"
                                    value={interval.startTime}
                                />
                                <span aria-hidden="true">–</span>
                                <input
                                    aria-label={day.label + ', конец интервала ' + (index + 1)}
                                    className="input"
                                    disabled={saving}
                                    onChange={(event) => editInterval(interval.key, 'endTime', event.target.value)}
                                    required
                                    step="1"
                                    type="time"
                                    value={interval.endTime}
                                />
                                <button
                                    aria-label={day.label + ', удалить интервал ' + (index + 1)}
                                    className="schedule-remove"
                                    disabled={saving}
                                    onClick={() => removeInterval(interval.key)}
                                    type="button"
                                >
                                    Удалить
                                </button>
                            </div>)}
                    </div>
                    <button
                        aria-label={day.label + ', добавить интервал'}
                        className="button button-secondary schedule-add"
                        disabled={saving}
                        onClick={() => addInterval(day.value)}
                        type="button"
                    >
                        Интервал
                    </button>
                </div>;
            })}
        </div>
        {feedback && <Notice tone={feedback.tone}>{feedback.text}</Notice>}
        <div className="schedule-editor__actions">
            <button className="button button-primary" disabled={saving || !dirty} type="submit">
                {saving ? 'Сохраняем…' : 'Сохранить расписание'}
            </button>
        </div>
    </form>;
}

export function SchedulePage({ gateway, doctorId, canChooseDoctor = false }: SchedulePageProps): JSX.Element
{
    const [searchParams] = useSearchParams();
    const [selectedDoctorId, setSelectedDoctorId] = useState(doctorId ?? searchParams.get('doctor') ?? '');
    const loadDoctors = useCallback((signal: AbortSignal) =>
        canChooseDoctor ? gateway.listDoctors(signal) : Promise.resolve([]), [gateway, canChooseDoctor]);
    const { resource: doctorsResource } = useResource(loadDoctors);
    const doctors = doctorsResource.status === 'ready' ? doctorsResource.data : [];
    const effectiveDoctorId = doctorId ?? selectedDoctorId;

    return <>
        <PageHeader title="Рабочее расписание" description="Укажите интервалы приёма для каждого дня недели." />
        {canChooseDoctor && !doctorId && (
            <label className="field schedule-doctor-select">Врач
                <select className="input" value={selectedDoctorId} onChange={(event) => setSelectedDoctorId(event.target.value)}>
                    <option value="">Выберите врача</option>
                    {doctors.map((doctor) => (
                        <option key={doctor.id} value={doctor.id}>
                            {doctor.fullName}{doctor.specializationName ? ' · ' + doctor.specializationName : ''}
                        </option>
                    ))}
                </select>
            </label>
        )}
        {effectiveDoctorId
            ? <ScheduleEditor key={effectiveDoctorId} doctorId={effectiveDoctorId} gateway={gateway} />
            : <EmptyState title={canChooseDoctor ? 'Выберите врача' : 'Профиль врача недоступен'}
                description={canChooseDoctor
                    ? 'Расписание задаёт администратор: выберите врача из списка выше.'
                    : 'Свяжите учётную запись с профилем врача, чтобы открыть расписание.'} />}
    </>;
}
