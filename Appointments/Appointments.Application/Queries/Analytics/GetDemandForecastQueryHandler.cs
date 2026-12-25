using Appointments.Application.DTO_s.Response.Analytics;
using Appointments.Application.Interfaces;
using Appointments.Application.Models.Analytics;
using Appointments.Shared.Common.Errors;
using Appointments.Shared.Common.Results;
using MediatR;

namespace Appointments.Application.Queries.Analytics;

public class GetDemandForecastQueryHandler
    : IRequestHandler<GetDemandForecastQuery, Result<DemandForecastDto>>
{
    private const double TrendThresholdPerWeek = 0.1;

    private readonly IServiceAnalyticsRepository _analyticsRepository;
    private readonly IDemandForecaster _demandForecaster;

    public GetDemandForecastQueryHandler(
        IServiceAnalyticsRepository analyticsRepository,
        IDemandForecaster demandForecaster)
    {
        _analyticsRepository = analyticsRepository;
        _demandForecaster = demandForecaster;
    }

    public async Task<Result<DemandForecastDto>> Handle(
        GetDemandForecastQuery request, CancellationToken cancellationToken)
    {
        var today = DateTime.UtcNow.Date;
        var historyFrom = today.AddDays(-request.HistoryDays);
        var historyTo = today.AddDays(-1);

        var dailyStats = await _analyticsRepository.GetDailyStatsAsync(
            historyFrom, historyTo, request.SpecializationId, request.OfficeId, cancellationToken);

        var services = await _analyticsRepository.GetActiveServiceInfosAsync(cancellationToken);

        if (request.SpecializationId.HasValue)
        {
            services = services.Where(s => s.SpecializationId == request.SpecializationId.Value).ToList();
        }

        if (request.ServiceId.HasValue)
        {
            services = services.Where(s => s.ServiceId == request.ServiceId.Value).ToList();
        }

        if (services.Count == 0)
        {
            return Result<DemandForecastDto>.Failure(AnalyticsErrors.NoActiveServices());
        }

        var items = services
            .Select(service => BuildItem(service, dailyStats, historyFrom, request.HistoryDays, request.HorizonDays, today))
            .OrderByDescending(i => i.TotalForecastDemand)
            .ThenBy(i => i.ServiceName)
            .ToList();

        var forecast = new DemandForecastDto
        {
            GeneratedAt = DateTime.UtcNow,
            HorizonDays = request.HorizonDays,
            HistoryDays = request.HistoryDays,
            Services = items
        };

        return Result<DemandForecastDto>.Success(forecast);
    }

    private ServiceDemandForecastDto BuildItem(
        ServiceInfo service,
        IReadOnlyList<ServiceDailyStat> dailyStats,
        DateTime historyFrom,
        int historyDays,
        int horizonDays,
        DateTime today)
    {
        var serviceStats = dailyStats.Where(s => s.ServiceId == service.ServiceId).ToList();

        var series = Enumerable.Range(0, historyDays)
            .Select(offset =>
            {
                var date = historyFrom.AddDays(offset);
                return (double)serviceStats.Where(s => s.Date == date).Sum(s => s.Count);
            })
            .ToList();

        var forecast = _demandForecaster.Forecast(series, horizonDays);
        var isReliable = forecast.IsReliable && series.Sum() > 0;

        var points = forecast.Points
            .Select(p => new ForecastPointDto
            {
                Date = today.AddDays(p.DayOffset - 1),
                PredictedDemand = p.Predicted,
                LowerBound = p.LowerBound,
                UpperBound = p.UpperBound
            })
            .ToList();

        return new ServiceDemandForecastDto
        {
            ServiceId = service.ServiceId,
            ServiceName = service.ServiceName,
            SpecializationId = service.SpecializationId,
            SpecializationName = service.SpecializationName,
            HistoricalDailyAverage = Math.Round(series.Average(), 2),
            TrendDirection = ResolveTrendDirection(forecast, isReliable),
            TotalForecastDemand = Math.Round(points.Sum(p => p.PredictedDemand), 1),
            PeakDayOfWeek = ResolvePeakDayOfWeek(serviceStats),
            Method = forecast.Method,
            IsReliable = isReliable,
            Recommendation = BuildRecommendation(isReliable, ResolveTrendDirection(forecast, isReliable)),
            Points = points
        };
    }

    private static string ResolveTrendDirection(DemandForecastResult forecast, bool isReliable)
    {
        if (!isReliable)
        {
            return "InsufficientData";
        }

        var weeklyChange = forecast.TrendSlope * 7 / Math.Max(forecast.Level, 1);

        return weeklyChange switch
        {
            > TrendThresholdPerWeek => "Growing",
            < -TrendThresholdPerWeek => "Declining",
            _ => "Stable"
        };
    }

    private static DayOfWeek? ResolvePeakDayOfWeek(IReadOnlyList<ServiceDailyStat> stats)
    {
        if (stats.Count == 0)
        {
            return null;
        }

        return stats
            .GroupBy(s => s.Date.DayOfWeek)
            .OrderByDescending(g => g.Sum(s => s.Count))
            .First()
            .Key;
    }

    private static string BuildRecommendation(bool isReliable, string trendDirection)
    {
        if (!isReliable)
        {
            return "Not enough historical data for a reliable forecast. Collect at least two weeks of appointment history.";
        }

        return trendDirection switch
        {
            "Growing" => "Demand is growing. Consider adding time slots and staff for this service.",
            "Declining" => "Demand is declining. Consider promoting the service or reallocating unused slots.",
            _ => "Demand is stable. Current capacity planning can be maintained."
        };
    }
}
