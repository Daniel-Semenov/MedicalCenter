import type { JSX } from 'react';
import { Clock3 } from 'lucide-react';
import { useCallback, useState } from 'react';
import type { MedicalCenterGateway } from '../../application/MedicalCenterGateway';
import type { Slot } from '../../domain/medical';
import { Loading, Retry } from '../../shared/Components';
import { addDays, calendarLabel, clinicDateTime, dateKey, formatDayMonth, formatTime } from '../../shared/format';
import { useResource } from '../../shared/useResource';
import { useClock } from '../../shared/useClock';

export function SlotPicker({ gateway, doctorId, selected, onSelect }: {
    gateway: MedicalCenterGateway; doctorId: string; selected: Slot | null; onSelect: (slot: Slot | null) => void;
}): JSX.Element
{
    const [today] = useState(() => dateKey(new Date()));
    const [day, setDay] = useState(() => selected ? dateKey(new Date(selected.startTime)) : today);
    const [week, setWeek] = useState(() => day >= addDays(today, 7) ? 1 : 0);
    const load = useCallback((signal: AbortSignal) => gateway.listSlots(
        doctorId, clinicDateTime(day), clinicDateTime(addDays(day, 1)), signal
    ), [gateway, doctorId, day]);
    const { resource, reload } = useResource(load);
    const days = Array.from({ length: 7 }, (_, index) => addDays(today, week * 7 + index));
    const now = useClock();
    const slots = resource.status === 'ready' ? resource.data.filter((slot) => Date.parse(slot.startTime) > now)
        .sort((a, b) => Date.parse(a.startTime) - Date.parse(b.startTime)) : [];

    function selectDay(value: string): void
    {
        setDay(value);
        if (value !== day) onSelect(null);
    }

    function changeWeek(value: number): void
    {
        setWeek(value);
        selectDay(addDays(today, value * 7));
    }

    return (
        <div className="slot-picker">
            <div className="slot-calendar-heading">
                <h3>Дата приёма</h3>
                <div className="button-group">
                    <button type="button" className="icon-button icon-bordered" disabled={week === 0} aria-label="Предыдущая неделя" onClick={() => changeWeek(0)}>Предыдущая</button>
                    <button type="button" className="icon-button icon-bordered" disabled={week === 1} aria-label="Следующая неделя" onClick={() => changeWeek(1)}>Следующая</button>
                </div>
            </div>
            <div className="date-options" aria-label="Даты приёма">
                {days.map((value) =>
                {
                    const label = calendarLabel(clinicDateTime(value));

                    return (
                        <button type="button" key={value} className="date-option" aria-pressed={day === value}
                            aria-label={formatDayMonth(clinicDateTime(value))} onClick={() => selectDay(value)}>
                            <span>{label.weekday}</span><strong>{label.day}</strong><small>{label.month}</small>
                        </button>
                    );
                })}
            </div>
            <div className="available-times">
                <h3>Свободное время</h3>
                {resource.status === 'loading' ? <Loading label="Проверяем расписание…" /> :
                    resource.status === 'error' ? <Retry message={resource.message} onRetry={reload} /> :
                        slots.length ? (
                            <div className="time-options">
                                {slots.map((slot) => (
                                    <button type="button" key={slot.id} className="time-option"
                                        aria-pressed={selected?.id === slot.id} onClick={() => onSelect(slot)}>{formatTime(slot.startTime)}</button>
                                ))}
                            </div>
                        ) : <p className="slot-empty"><Clock3 size={18} />На эту дату свободного времени нет. Выберите другой день.</p>}
            </div>
        </div>
    );
}

