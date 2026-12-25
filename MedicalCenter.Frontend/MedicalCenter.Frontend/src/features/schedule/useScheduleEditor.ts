import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { MedicalCenterGateway } from '../../application/MedicalCenterGateway';
import type { ScheduleEntry } from '../../domain/medical';

export const DAYS = [
    { value: 1, label: 'Понедельник' },
    { value: 2, label: 'Вторник' },
    { value: 3, label: 'Среда' },
    { value: 4, label: 'Четверг' },
    { value: 5, label: 'Пятница' },
    { value: 6, label: 'Суббота' },
    { value: 0, label: 'Воскресенье' },
];

export type EditableInterval = ScheduleEntry & {
    key: number;
};

function editableTime(value: string): string
{
    return value.slice(5, 8) === ':00' ? value.slice(0, 5) : value.slice(0, 8);
}

function apiTime(value: string): string
{
    return value.length === 5 ? value + ':00' : value;
}

function validateSchedule(intervals: EditableInterval[]): string | null
{
    for (const day of DAYS)
    {
        const sorted = intervals
            .filter((interval) => interval.dayOfWeek === day.value)
            .sort((left, right) => left.startTime.localeCompare(right.startTime));
        let previousEnd = '';

        for (const interval of sorted)
        {
            const start = apiTime(interval.startTime);
            const end = apiTime(interval.endTime);
            if (!start || !end || start >= end)
            {
                return day.label + ': время окончания должно быть позже начала.';
            }
            if (start < previousEnd)
            {
                return day.label + ': рабочие интервалы пересекаются.';
            }
            previousEnd = end;
        }
    }
    return null;
}

type ScheduleEditorState = {
    intervals: EditableInterval[];
    loading: boolean;
    loadError: string;
    saving: boolean;
    dirty: boolean;
    feedback?: { tone: 'error' | 'success'; text: string };
    reload: () => void;
    addInterval: (dayOfWeek: number) => void;
    editInterval: (key: number, field: 'startTime' | 'endTime', value: string) => void;
    removeInterval: (key: number) => void;
    save: (event: FormEvent<HTMLFormElement>) => Promise<void>;
};

export function useScheduleEditor(gateway: MedicalCenterGateway, doctorId: string): ScheduleEditorState
{
    const nextKey = useRef(0);
    const [intervals, setIntervals] = useState<EditableInterval[]>([]);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState('');
    const [loadVersion, setLoadVersion] = useState(0);
    const [saving, setSaving] = useState(false);
    const [dirty, setDirty] = useState(false);
    const [feedback, setFeedback] = useState<{ tone: 'error' | 'success'; text: string }>();

    useEffect(() =>
    {
        const controller = new AbortController();
        setLoading(true);
        setLoadError('');
        setFeedback(undefined);
        setDirty(false);
        void gateway.getSchedule(doctorId, controller.signal).then((entries) =>
        {
            if (controller.signal.aborted)
            {
                return;
            }
            setIntervals(entries.map((entry) => ({
                ...entry,
                key: nextKey.current++,
                startTime: editableTime(entry.startTime),
                endTime: editableTime(entry.endTime),
            })));
        }).catch((error: unknown) =>
        {
            if (!controller.signal.aborted)
            {
                setLoadError(error instanceof Error ? error.message : 'Не удалось загрузить расписание.');
            }
        }).finally(() =>
        {
            if (!controller.signal.aborted)
            {
                setLoading(false);
            }
        });
        return () => controller.abort();
    }, [doctorId, gateway, loadVersion]);

    function changeIntervals(update: (current: EditableInterval[]) => EditableInterval[]): void
    {
        setIntervals(update);
        setDirty(true);
        setFeedback(undefined);
    }

    function addInterval(dayOfWeek: number): void
    {
        const key = nextKey.current++;
        changeIntervals((current) =>
        {
            const firstInterval = !current.some((interval) => interval.dayOfWeek === dayOfWeek);
            return [...current, {
                key, dayOfWeek,
                startTime: firstInterval ? '09:00' : '',
                endTime: firstInterval ? '17:00' : '',
            }];
        });
    }

    function editInterval(key: number, field: 'startTime' | 'endTime', value: string): void
    {
        changeIntervals((current) => current.map((interval) =>
            interval.key === key ? { ...interval, [field]: value } : interval));
    }

    async function save(event: FormEvent<HTMLFormElement>): Promise<void>
    {
        event.preventDefault();
        const validationMessage = validateSchedule(intervals);
        if (validationMessage)
        {
            setFeedback({ tone: 'error', text: validationMessage });
            return;
        }

        const entries = intervals.map(({ dayOfWeek, startTime, endTime }) => ({
            dayOfWeek,
            startTime: apiTime(startTime),
            endTime: apiTime(endTime),
        }));

        setSaving(true);
        setFeedback(undefined);
        try
        {
            await gateway.saveSchedule(doctorId, entries);
            setDirty(false);
            setFeedback({ tone: 'success', text: 'Расписание сохранено.' });
        }
        catch (error)
        {
            setFeedback({
                tone: 'error',
                text: error instanceof Error ? error.message : 'Не удалось сохранить расписание.',
            });
        }
        finally
        {
            setSaving(false);
        }
    }

    function removeInterval(key: number): void
    {
        changeIntervals((current) => current.filter((item) => item.key !== key));
    }

    return {
        intervals, loading, loadError, saving, dirty, feedback,
        reload: () => setLoadVersion((version) => version + 1),
        addInterval, editInterval, removeInterval, save,
    };
}
