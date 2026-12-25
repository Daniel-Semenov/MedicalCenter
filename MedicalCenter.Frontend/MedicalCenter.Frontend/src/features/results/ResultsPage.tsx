import { FileText, Search } from 'lucide-react';
import { useCallback, useState, type JSX } from 'react';
import { useWorkspace } from '../../app/workspaceContext';
import type { AppointmentSummary } from '../../domain/medical';
import { EmptyState, Loading, PageHeader, Retry } from '../../shared/Components';
import { formatDate } from '../../shared/format';
import { useResource } from '../../shared/useResource';
import { ResultDialog } from './ResultDialog';

export function ResultsPage(): JSX.Element
{
    const { gateway, account, revision } = useWorkspace();
    const [selected, setSelected] = useState<AppointmentSummary | null>(null);
    const load = useCallback((signal: AbortSignal) => account.patientId
        ? gateway.listAppointments('patient', account.patientId, signal) : Promise.resolve([]), [gateway, account.patientId, revision]);
    const { resource, reload } = useResource(load);
    const results = resource.status === 'ready' ? resource.data.filter((item) => Boolean(item.resultId))
        .sort((a, b) => Date.parse(b.startTime) - Date.parse(a.startTime)) : [];

    return (
        <>
            <PageHeader title="Результаты приёмов" description="Заключения врачей и документы по завершённым визитам" />
            {resource.status === 'loading' ? <div className="panel"><Loading label="Загружаем результаты…" /></div> :
                resource.status === 'error' ? <div className="panel panel-pad"><Retry message={resource.message} onRetry={reload} /></div> :
                    results.length ? (
                        <div className="visit-list">
                            {results.map((appointment) => (
                                <article className="panel visit-row result-row" key={appointment.id}>
                                    <span className="icon-chip chip-yellow"><FileText size={23} /></span>
                                    <div className="visit-row-main">
                                        <h3>{appointment.serviceName}</h3>
                                        <p>{appointment.doctorFullName} · {formatDate(appointment.startTime)}</p>
                                    </div>
                                    <button type="button" className="button button-secondary" onClick={() => setSelected(appointment)}>Открыть</button>
                                </article>
                            ))}
                        </div>
                    ) : <div className="panel"><EmptyState title="Результатов пока нет"
                        description={account.patientId ? 'Заключение появится после оформления врачом.' : 'Для доступа к результатам обратитесь в регистратуру.'}
                        action={<span className="empty-hint"><Search size={15} />Проверьте историю приёмов</span>} /></div>}
            {selected && <ResultDialog gateway={gateway} appointment={selected} canWrite={false}
                onClose={() => setSelected(null)} onSaved={() => setSelected(null)} />}
        </>
    );
}

