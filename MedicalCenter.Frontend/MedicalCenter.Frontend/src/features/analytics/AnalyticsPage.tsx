import type { JSX } from 'react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Minus, TrendingDown, TrendingUp } from 'lucide-react';
import {
    Area, Bar, CartesianGrid, ComposedChart, Legend, Line,
    ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { useWorkspace } from '../../app/workspaceContext';
import type { AnalyticsFilter, ForecastPoint, ServiceDemandForecast, ServiceLoadItem } from '../../domain/medical';
import { EmptyState, Loading, Notice, PageHeader, Retry, SectionHeader } from '../../shared/Components';
import { addDays, dateKey, formatBuildingAddress, formatDate } from '../../shared/format';
import { useResource } from '../../shared/useResource';
import {
    formatChartDay, formatNumber, formatPercent, formatTrendPercent,
    LOAD_LEVEL_LABELS, TREND_LABELS, weekdayLabel,
} from './analyticsFormat';
import './analytics.css';

const PERIOD_OPTIONS = [
    { value: '7', label: '7 дней' },
    { value: '30', label: '30 дней' },
    { value: '90', label: '90 дней' },
    { value: 'custom', label: 'Произвольный' },
];

const HORIZON_OPTIONS = [7, 14, 30, 60, 90];

type SpecializationOption = { id: string; name: string };

type TooltipEntry = { name?: string; value?: number | string | [number, number]; color?: string; dataKey?: string | number };
type ChartTooltipProps = { active?: boolean; payload?: TooltipEntry[]; label?: string | number };

function ChartTooltip({ active, payload, label }: ChartTooltipProps): JSX.Element | null
{
    if (!active || !payload || payload.length === 0) return null;

    return (
        <div className="analytics-tooltip">
            <strong>{typeof label === 'string' ? formatDate(label) : label}</strong>
            {payload.map((entry) => (
                <p key={String(entry.dataKey)}>
                    <i style={{ background: entry.color }} />
                    {entry.name}:&nbsp;<b>{Array.isArray(entry.value)
                        ? formatNumber(entry.value[0]) + '–' + formatNumber(entry.value[1])
                        : formatNumber(Number(entry.value))}</b>
                </p>
            ))}
        </div>
    );
}

function TrendCell({ value }: { value: number | null }): JSX.Element
{
    if (value === null) return <span className="analytics-trend analytics-trend-flat">—</span>;
    const Icon = value > 0 ? TrendingUp : value < 0 ? TrendingDown : Minus;
    const tone = value > 0 ? 'up' : value < 0 ? 'down' : 'flat';

    return <span className={'analytics-trend analytics-trend-' + tone}><Icon size={14} aria-hidden="true" />{formatTrendPercent(value)}</span>;
}

function LoadChart({ service }: { service: ServiceLoadItem }): JSX.Element
{
    return (
        <div className="analytics-chart-body">
            <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={service.dailySeries} margin={{ top: 5, right: 10, bottom: 0, left: -15 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" vertical={false} />
                    <XAxis dataKey="date" tickFormatter={formatChartDay} tick={{ fontSize: 11, fill: 'var(--muted)' }} minTickGap={24} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: 'var(--muted)' }} />
                    <Tooltip content={<ChartTooltip />} />
                    <Legend wrapperStyle={{ fontSize: 12, color: 'var(--muted)' }} />
                    <Bar dataKey="totalAppointments" name="Приёмы" fill="var(--accent)" radius={[4, 4, 0, 0]} maxBarSize={26} />
                    <Bar dataKey="cancelledAppointments" name="Отмены" fill="#d98b7a" radius={[4, 4, 0, 0]} maxBarSize={26} />
                </ComposedChart>
            </ResponsiveContainer>
        </div>
    );
}

function ForecastChart({ service }: { service: ServiceDemandForecast }): JSX.Element
{
    return (
        <div className="analytics-chart-body">
            <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={service.points} margin={{ top: 5, right: 10, bottom: 0, left: -15 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" vertical={false} />
                    <XAxis dataKey="date" tickFormatter={formatChartDay} tick={{ fontSize: 11, fill: 'var(--muted)' }} minTickGap={24} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: 'var(--muted)' }} />
                    <Tooltip content={<ChartTooltip />} />
                    <Legend wrapperStyle={{ fontSize: 12, color: 'var(--muted)' }} />
                    <Area
                        dataKey={(point: ForecastPoint) => [point.lowerBound, point.upperBound]}
                        name="95% интервал"
                        stroke="none"
                        fill="var(--accent-soft)"
                        fillOpacity={0.9}
                        isAnimationActive={false}
                    />
                    <Line dataKey="predictedDemand" name="Прогноз спроса" stroke="var(--accent)" strokeWidth={2.5} dot={false} />
                </ComposedChart>
            </ResponsiveContainer>
        </div>
    );
}

export function AnalyticsPage(): JSX.Element
{
    const { gateway } = useWorkspace();
    const today = dateKey(new Date());
    const [period, setPeriod] = useState('30');
    const [customFrom, setCustomFrom] = useState(addDays(today, -29));
    const [customTo, setCustomTo] = useState(today);
    const [specializationId, setSpecializationId] = useState('');
    const [officeId, setOfficeId] = useState('');
    const [horizonDays, setHorizonDays] = useState(14);
    const [selectedLoadId, setSelectedLoadId] = useState<string | null>(null);
    const [selectedForecastId, setSelectedForecastId] = useState<string | null>(null);
    const [specializations, setSpecializations] = useState<SpecializationOption[]>([]);

    const fromDay = period === 'custom' ? customFrom : addDays(today, -(Number(period) - 1));
    const toDay = period === 'custom' ? customTo : today;
    const rangeValid = fromDay <= toDay;

    const filter = useMemo<AnalyticsFilter>(() => ({
        specializationId: specializationId || undefined,
        officeId: officeId || undefined,
    }), [specializationId, officeId]);

    const loadOffices = useCallback((signal: AbortSignal) => gateway.listOffices(signal), [gateway]);
    const offices = useResource(loadOffices);

    const loadAnalysis = useCallback((signal: AbortSignal) => rangeValid
        ? gateway.getServiceLoadAnalysis(fromDay, toDay, filter, signal)
        : Promise.reject(new Error('Дата начала периода позже даты окончания.')),
    [gateway, fromDay, toDay, filter, rangeValid]);
    const analysis = useResource(loadAnalysis);

    const loadForecast = useCallback((signal: AbortSignal) => rangeValid
        ? gateway.getDemandForecast(horizonDays, filter, signal)
        : Promise.reject(new Error('Дата начала периода позже даты окончания.')),
    [gateway, horizonDays, filter, rangeValid]);
    const forecast = useResource(loadForecast);

    const analysisData = analysis.resource.status === 'ready' ? analysis.resource.data : null;
    const forecastData = forecast.resource.status === 'ready' ? forecast.resource.data : null;

    useEffect(() =>
    {
        if (!analysisData || specializationId) return;
        const unique = new Map<string, string>();
        for (const service of analysisData.services)
        {
            if (service.specializationId) unique.set(service.specializationId, service.specializationName);
        }
        setSpecializations([...unique].map(([id, name]) => ({ id, name })));
    }, [analysisData, specializationId]);

    const selectedLoad = analysisData?.services.find((s) => s.serviceId === selectedLoadId) ?? analysisData?.services[0];
    const selectedForecast = forecastData?.services.find((s) => s.serviceId === selectedForecastId) ?? forecastData?.services[0];

    const totalCancelled = analysisData?.services.reduce((sum, s) => sum + s.cancelledAppointments, 0) ?? 0;
    const totalForecast = forecastData?.services.reduce((sum, s) => sum + s.totalForecastDemand, 0) ?? 0;
    const growingCount = forecastData?.services.filter((s) => s.trendDirection === 'Growing').length ?? 0;

    const officeOptions = offices.resource.status === 'ready' ? offices.resource.data.filter((o) => o.isActive) : [];

    return (
        <div className="analytics-page">
            <PageHeader title="Аналитика" description="Загрузка услуг и прогноз спроса на медицинские услуги." />

            <section className="panel panel-pad" aria-label="Фильтры аналитики">
                <div className="analytics-filters">
                    <label className="field">Период
                        <select className="input" value={period} onChange={(e) => setPeriod(e.target.value)}>
                            {PERIOD_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                        </select>
                    </label>
                    {period === 'custom' && <>
                        <label className="field">С
                            <input className="input" type="date" value={customFrom} max={customTo}
                                onChange={(e) => setCustomFrom(e.target.value)} />
                        </label>
                        <label className="field">По
                            <input className="input" type="date" value={customTo} min={customFrom}
                                onChange={(e) => setCustomTo(e.target.value)} />
                        </label>
                    </>}
                    <label className="field">Специализация
                        <select className="input" value={specializationId} onChange={(e) => setSpecializationId(e.target.value)}>
                            <option value="">Все специализации</option>
                            {specializations.map((option) => <option key={option.id} value={option.id}>{option.name}</option>)}
                        </select>
                    </label>
                    <label className="field">Офис
                        <select className="input" value={officeId} onChange={(e) => setOfficeId(e.target.value)}>
                            <option value="">Все офисы</option>
                            {officeOptions.map((office) => <option key={office.id} value={office.id}>{formatBuildingAddress(office.fullAddress)}</option>)}
                        </select>
                    </label>
                    <label className="field">Горизонт прогноза
                        <select className="input" value={horizonDays} onChange={(e) => setHorizonDays(Number(e.target.value))}>
                            {HORIZON_OPTIONS.map((days) => <option key={days} value={days}>{days} дней</option>)}
                        </select>
                    </label>
                </div>
            </section>

            {!rangeValid && <Notice tone="error">Дата начала периода позже даты окончания. Исправьте фильтр периода.</Notice>}

            {rangeValid && <>
                <section aria-label="Загрузка услуг">
                    <SectionHeader title="Загрузка услуг" />
                    {analysis.resource.status === 'loading' ? (
                        <div className="panel"><Loading label="Анализируем загрузку…" /></div>
                    ) : analysis.resource.status === 'error' ? (
                        <div className="panel panel-pad"><Retry message={analysis.resource.message} onRetry={analysis.reload} /></div>
                    ) : !analysisData || analysisData.services.length === 0 ? (
                        <div className="panel"><EmptyState title="Нет данных за период" description="Приёмы не найдены. Попробуйте расширить период или снять фильтры." /></div>
                    ) : (
                        <>
                            <div className="analytics-summary">
                                <span className="analytics-stat">Всего приёмов <strong>{formatNumber(analysisData.totalAppointments)}</strong></span>
                                <span className="analytics-stat">Отменено <strong>{formatNumber(totalCancelled)}</strong></span>
                                <span className="analytics-stat">Услуг <strong>{analysisData.services.length}</strong></span>
                            </div>
                            <div className="panel analytics-table-wrap">
                                <table className="analytics-table">
                                    <thead>
                                        <tr>
                                            <th>Услуга</th>
                                            <th className="num">Приёмы</th>
                                            <th className="num">Завершено</th>
                                            <th className="num">Запланировано</th>
                                            <th className="num">Отменено</th>
                                            <th className="num">Отмены</th>
                                            <th className="num">Доля спроса</th>
                                            <th className="num">Тренд</th>
                                            <th>Пик</th>
                                            <th>Загрузка</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {analysisData.services.map((service) => (
                                            <tr key={service.serviceId}
                                                className={service.serviceId === selectedLoad?.serviceId ? 'is-selected' : undefined}
                                                tabIndex={0}
                                                aria-selected={service.serviceId === selectedLoad?.serviceId}
                                                onClick={() => setSelectedLoadId(service.serviceId)}
                                                onKeyDown={(e) =>
                                                {
                                                    if (e.key === 'Enter' || e.key === ' ')
                                                    {
                                                        e.preventDefault();
                                                        setSelectedLoadId(service.serviceId);
                                                    }
                                                }}>
                                                <td className="analytics-service">
                                                    <strong>{service.serviceName}</strong>
                                                    <small>{service.specializationName}</small>
                                                </td>
                                                <td className="num">{service.totalAppointments}</td>
                                                <td className="num">{service.completedAppointments}</td>
                                                <td className="num">{service.scheduledAppointments}</td>
                                                <td className="num">{service.cancelledAppointments}</td>
                                                <td className="num">{formatPercent(service.cancellationRatePercent)}</td>
                                                <td className="num">{formatPercent(service.shareOfDemandPercent)}</td>
                                                <td className="num"><TrendCell value={service.trendPercentChange} /></td>
                                                <td>{weekdayLabel(service.peakDayOfWeek)}{service.peakHour !== null ? ', ' + service.peakHour + ':00' : ''}</td>
                                                <td><span className={'level-badge level-' + service.loadLevel}><i />{LOAD_LEVEL_LABELS[service.loadLevel]}</span></td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                            {selectedLoad && (
                                <div className="panel analytics-chart">
                                    <div className="analytics-chart-head">
                                        <h3>Динамика приёмов — {selectedLoad.serviceName}</h3>
                                        <span>{formatDate(fromDay)} — {formatDate(toDay)}</span>
                                    </div>
                                    <LoadChart service={selectedLoad} />
                                    <div className="analytics-recommendation">
                                        <Notice tone={selectedLoad.loadLevel === 'Critical' ? 'error' : 'info'}>{selectedLoad.recommendation}</Notice>
                                    </div>
                                    <p className="analytics-hint">Нажмите на строку таблицы, чтобы выбрать услугу для графика.</p>
                                </div>
                            )}
                        </>
                    )}
                </section>

                <section aria-label="Прогноз спроса">
                    <SectionHeader title="Прогноз спроса" />
                    {forecast.resource.status === 'loading' ? (
                        <div className="panel"><Loading label="Строим прогноз…" /></div>
                    ) : forecast.resource.status === 'error' ? (
                        <div className="panel panel-pad"><Retry message={forecast.resource.message} onRetry={forecast.reload} /></div>
                    ) : !forecastData || forecastData.services.length === 0 ? (
                        <div className="panel"><EmptyState title="Нет данных для прогноза" description="История приёмов пуста. Попробуйте снять фильтры." /></div>
                    ) : (
                        <>
                            <div className="analytics-summary">
                                <span className="analytics-stat">Прогноз на {forecastData.horizonDays} дней <strong>{formatNumber(totalForecast)}</strong></span>
                                <span className="analytics-stat">История <strong>{forecastData.historyDays} дней</strong></span>
                                <span className="analytics-stat">Услуг с ростом <strong>{growingCount}</strong></span>
                            </div>
                            <div className="panel analytics-table-wrap">
                                <table className="analytics-table">
                                    <thead>
                                        <tr>
                                            <th>Услуга</th>
                                            <th className="num">Прогноз, приёмов</th>
                                            <th className="num">Среднее в день</th>
                                            <th>Тренд</th>
                                            <th>Пик недели</th>
                                            <th>Надёжность</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {forecastData.services.map((service) => (
                                            <tr key={service.serviceId}
                                                className={service.serviceId === selectedForecast?.serviceId ? 'is-selected' : undefined}
                                                tabIndex={0}
                                                aria-selected={service.serviceId === selectedForecast?.serviceId}
                                                onClick={() => setSelectedForecastId(service.serviceId)}
                                                onKeyDown={(e) =>
                                                {
                                                    if (e.key === 'Enter' || e.key === ' ')
                                                    {
                                                        e.preventDefault();
                                                        setSelectedForecastId(service.serviceId);
                                                    }
                                                }}>
                                                <td className="analytics-service">
                                                    <strong>{service.serviceName}</strong>
                                                    <small>{service.specializationName}</small>
                                                </td>
                                                <td className="num">{formatNumber(service.totalForecastDemand)}</td>
                                                <td className="num">{formatNumber(service.historicalDailyAverage)}</td>
                                                <td><span className={'trend-badge trend-' + service.trendDirection}><i />{TREND_LABELS[service.trendDirection]}</span></td>
                                                <td>{weekdayLabel(service.peakDayOfWeek)}</td>
                                                <td>{service.isReliable ? 'Высокая' : 'Низкая'}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                            {selectedForecast && (
                                <div className="panel analytics-chart">
                                    <div className="analytics-chart-head">
                                        <h3>Прогноз спроса — {selectedForecast.serviceName}</h3>
                                        <span>Метод: {selectedForecast.method === 'HoltWinters' ? 'Хольт — Уинтерс (недельная сезонность)'
                                            : selectedForecast.method === 'LinearTrend' ? 'Линейный тренд' : 'Нет истории'}</span>
                                    </div>
                                    <ForecastChart service={selectedForecast} />
                                    <div className="analytics-recommendation">
                                        <Notice tone={selectedForecast.isReliable ? 'info' : 'error'}>{selectedForecast.recommendation}</Notice>
                                    </div>
                                    {!selectedForecast.isReliable && (
                                        <p className="analytics-hint">Для надёжного прогноза нужно минимум две недели истории приёмов. Сейчас прогноз приблизительный.</p>
                                    )}
                                </div>
                            )}
                        </>
                    )}
                </section>
            </>}
        </div>
    );
}
