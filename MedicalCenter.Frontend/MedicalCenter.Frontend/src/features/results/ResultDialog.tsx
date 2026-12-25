import type { JSX } from 'react';
import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import type { MedicalCenterGateway } from '../../application/MedicalCenterGateway';
import type { AppointmentSummary, ResultInput, VisitResult } from '../../domain/medical';
import { Dialog, EmptyState, Notice } from '../../shared/Components';
import { formatDate, formatTime } from '../../shared/format';
import './result.css';

type ResultDialogProps = {
    gateway: MedicalCenterGateway;
    appointment: AppointmentSummary;
    canWrite: boolean;
    onClose: () => void;
    onSaved: () => void;
};

const EMPTY_FORM: ResultInput = { complaints: '', conclusion: '', recommendations: '' };
const MAX_LENGTH = 2000;
const RESULT_FIELDS = [
    { name: 'complaints', label: 'Жалобы' },
    { name: 'conclusion', label: 'Заключение' },
    { name: 'recommendations', label: 'Рекомендации' },
] satisfies { name: keyof ResultInput; label: string }[];

function resultInput(result: ResultInput): ResultInput
{
    return {
        complaints: result.complaints.trim(),
        conclusion: result.conclusion.trim(),
        recommendations: result.recommendations.trim(),
    };
}

function VisitResultDialog({ gateway, appointment, canWrite, onClose, onSaved }: ResultDialogProps): JSX.Element
{
    const appointmentResultId = appointment.resultId ?? null;
    const [result, setResult] = useState<VisitResult | null>(null);
    const [form, setForm] = useState(EMPTY_FORM);
    const [editing, setEditing] = useState(canWrite && !appointmentResultId && appointment.status === 1);
    const [loading, setLoading] = useState(Boolean(appointmentResultId));
    const [loadError, setLoadError] = useState('');
    const [loadVersion, setLoadVersion] = useState(0);
    const [saving, setSaving] = useState(false);
    const [downloading, setDownloading] = useState(false);
    const [feedback, setFeedback] = useState<{ tone: 'error' | 'success'; text: string }>();

    useEffect(() =>
    {
        if (!appointmentResultId)
        {
            return;
        }

        const controller = new AbortController();
        setLoading(true);
        setLoadError('');
        void gateway.getResult(appointmentResultId, controller.signal).then((loaded) =>
        {
            if (!controller.signal.aborted)
            {
                setResult(loaded);
                setForm(resultInput(loaded));
            }
        }).catch((error: unknown) =>
        {
            if (!controller.signal.aborted)
            {
                setLoadError(error instanceof Error ? error.message : 'Не удалось загрузить результат.');
            }
        }).finally(() =>
        {
            if (!controller.signal.aborted)
            {
                setLoading(false);
            }
        });
        return () => controller.abort();
    }, [appointmentResultId, gateway, loadVersion]);

    async function save(event: FormEvent<HTMLFormElement>): Promise<void>
    {
        event.preventDefault();
        if (!canWrite || (!result && appointment.status !== 1))
        {
            return;
        }

        const data = resultInput(form);
        const missing = RESULT_FIELDS.find(({ name }) => !data[name] || data[name].length > MAX_LENGTH);
        if (missing)
        {
            setFeedback({ tone: 'error', text: 'Заполните поле «' + missing.label + '» (до 2 000 знаков).' });
            return;
        }

        setSaving(true);
        setFeedback(undefined);
        try
        {
            if (result)
            {
                await gateway.updateResult(result.id, data);
                setResult({ ...result, ...data });
            }
            else
            {
                const id = await gateway.createResult(appointment.id, data);
                setResult({
                    id,
                    appointmentId: appointment.id,
                    doctorFullName: appointment.doctorFullName,
                    serviceName: appointment.serviceName,
                    ...data,
                });
            }

            setForm(data);
            setEditing(false);
            setFeedback({ tone: 'success', text: 'Результат приёма сохранён.' });
            onSaved();
        }
        catch (error)
        {
            setFeedback({
                tone: 'error',
                text: error instanceof Error ? error.message : 'Не удалось сохранить результат приёма.',
            });
        }
        finally
        {
            setSaving(false);
        }
    }

    async function download(id: string): Promise<void>
    {
        setDownloading(true);
        setFeedback(undefined);
        try
        {
            const blob = await gateway.downloadResult(id);
            const url = URL.createObjectURL(blob);
            const anchor = document.createElement('a');
            anchor.href = url;
            const fileName = 'appointment-result-' + id;
            anchor.download = fileName + '.pdf';
            document.body.append(anchor);
            anchor.click();
            anchor.remove();
            window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        }
        catch (error)
        {
            setFeedback({
                tone: 'error',
                text: error instanceof Error ? error.message : 'Не удалось скачать результат приёма.',
            });
        }
        finally
        {
            setDownloading(false);
        }
    }

    function startEditing(current: VisitResult): void
    {
        setForm(resultInput(current));
        setFeedback(undefined);
        setEditing(true);
    }

    function cancelEdit(): void
    {
        if (result)
        {
            setForm(resultInput(result));
            setFeedback(undefined);
            setEditing(false);
        }
        else
        {
            onClose();
        }
    }

    return <Dialog
        title={editing ? (result ? 'Редактировать результат' : 'Оформить результат приёма') : 'Результат приёма'}
        onClose={onClose}
        locked={saving}
        wide
    >
        <div className="visit-result">
            <div className="visit-result__appointment">
                <strong>{appointment.serviceName}</strong>
                <span>{appointment.doctorFullName} · {formatDate(appointment.startTime)}, {formatTime(appointment.startTime)}</span>
                {result?.patientFullName && <span>Пациент · {result.patientFullName}</span>}
            </div>
            {loading && <p className="visit-result__state" role="status">Загружаем результат…</p>}
            {loadError && <>
                <Notice tone="error">{loadError}</Notice>
                <div className="dialog-actions">
                    <button className="button button-secondary" onClick={() => setLoadVersion((version) => version + 1)} type="button">
                        Повторить
                    </button>
                </div>
            </>}
            {!loading && !loadError && (editing
                ? <form className="form-grid visit-result__form" onSubmit={save}>
                    {RESULT_FIELDS.map(({ name, label }) =>
                        <label className="field" key={name}>
                            <span>{label}</span>
                            <textarea
                                className="input"
                                disabled={saving}
                                maxLength={MAX_LENGTH}
                                onChange={(event) =>
                                {
                                    const { value } = event.target;
                                    setForm((current) => ({ ...current, [name]: value }));
                                }}
                                required
                                rows={3}
                                value={form[name]}
                            />
                        </label>)}
                    {feedback && <Notice tone={feedback.tone}>{feedback.text}</Notice>}
                    <div className="dialog-actions">
                        <button className="button button-secondary" disabled={saving} onClick={cancelEdit} type="button">Отмена</button>
                        <button className="button button-primary" disabled={saving} type="submit">
                            {saving ? 'Сохраняем…' : 'Сохранить результат'}
                        </button>
                    </div>
                </form>
                : result
                    ? <>
                        <dl className="visit-result__details">
                            {RESULT_FIELDS.map(({ name, label }) =>
                                <div key={name}>
                                    <dt>{label}</dt>
                                    <dd>{result[name]}</dd>
                                </div>)}
                        </dl>
                        {feedback && <Notice tone={feedback.tone}>{feedback.text}</Notice>}
                        <div className="dialog-actions">
                            {canWrite && <button className="button button-secondary" onClick={() => startEditing(result)} type="button">
                                Редактировать
                            </button>}
                            <button className="button button-primary" disabled={downloading} onClick={() => void download(result.id)} type="button">
                                {downloading ? 'Подготавливаем…' : 'Скачать PDF'}
                            </button>
                        </div>
                    </>
                    : <EmptyState title="Результат пока не оформлен" />)}
        </div>
    </Dialog>;
}

export function ResultDialog(props: ResultDialogProps): JSX.Element
{
    return <VisitResultDialog key={props.appointment.id + ':' + (props.appointment.resultId ?? '')} {...props} />;
}
