using Appointments.Application.DTO_s.Response.Analytics;
using Appointments.Application.Interfaces;
using Appointments.Application.Models.Analytics;
using Appointments.Domain.Entities;
using Appointments.Shared.Common.Errors;
using Appointments.Shared.Common.Results;
using MediatR;

namespace Appointments.Application.Queries.Analytics;

public class GetServiceLoadAnalysisQueryHandler
    : IRequestHandler<GetServiceLoadAnalysisQuery, Result<ServiceLoadAnalysisDto>>
{
    private const double HighCancellationRatePercent = 30;
    private const double SignificantTrendPercent = 25;
    private const double CriticalLoadRatio = 2.0;
    private const double HighLoadRatio = 1.25;
    private const double MediumLoadRatio = 0.5;

    private readonly IServiceAnalyticsRepository _analyticsRepository;

    public GetServiceLoadAnalysisQueryHandler(IServiceAnalyticsRepository analyticsRepository)
    {
        _analyticsRepository = analyticsRepository;
    }

    public async Task<Result<ServiceLoadAnalysisDto>> Handle(
        GetServiceLoadAnalysisQuery request, CancellationToken cancellationToken)
    {
        var periodDays = (request.ToDate - request.FromDate).Days + 1;
        var previousFrom = request.FromDate.AddDays(-periodDays);
        var previousTo = request.FromDate.AddDays(-1);

        var dailyStats = await _analyticsRepository.GetDailyStatsAsync(
            previousFrom, request.ToDate, request.SpecializationId, request.OfficeId, cancellationToken);

        var hourlyStats = await _analyticsRepository.GetHourlyStatsAsync(
            request.FromDate, request.ToDate, request.SpecializationId, request.OfficeId, cancellationToken);

        var services = await _analyticsRepository.GetActiveServiceInfosAsync(cancellationToken);

        if (request.SpecializationId.HasValue)
        {
            services = services.Where(s => s.SpecializationId == request.SpecializationId.Value).ToList();
        }

        if (services.Count == 0)
        {
            return Result<ServiceLoadAnalysisDto>.Failure(AnalyticsErrors.NoActiveServices());
        }

        var currentStats = dailyStats
            .Where(s => s.Date >= request.FromDate && s.Date <= request.ToDate)
            .ToList();

        var previousStats = dailyStats
            .Where(s => s.Date >= previousFrom && s.Date <= previousTo)
            .ToList();

        var grandTotal = currentStats.Sum(s => s.Count);
        var averagePerService = services.Count > 0 ? (double)grandTotal / services.Count : 0;

        var items = services
            .Select(service => BuildItem(
                service,
                currentStats.Where(s => s.ServiceId == service.ServiceId).ToList(),
                previousStats.Where(s => s.ServiceId == service.ServiceId).Sum(s => s.Count),
                hourlyStats.Where(s => s.ServiceId == service.ServiceId).ToList(),
                grandTotal,
                averagePerService,
                request.FromDate,
                request.ToDate))
            .OrderByDescending(i => i.TotalAppointments)
            .ThenBy(i => i.ServiceName)
            .ToList();

        var analysis = new ServiceLoadAnalysisDto
        {
            FromDate = request.FromDate,
            ToDate = request.ToDate,
            TotalAppointments = grandTotal,
            Services = items
        };

        return Result<ServiceLoadAnalysisDto>.Success(analysis);
    }

    private static ServiceLoadItemDto BuildItem(
        ServiceInfo service,
        IReadOnlyList<ServiceDailyStat> currentStats,
        int previousTotal,
        IReadOnlyList<ServiceHourlyStat> hourlyStats,
        int grandTotal,
        double averagePerService,
        DateTime from,
        DateTime to)
    {
        var total = currentStats.Sum(s => s.Count);
        var cancelled = currentStats.Where(s => s.Status == AppointmentStatus.Cancelled).Sum(s => s.Count);
        var completed = currentStats.Where(s => s.Status == AppointmentStatus.Completed).Sum(s => s.Count);
        var scheduled = currentStats.Where(s => s.Status == AppointmentStatus.Scheduled).Sum(s => s.Count);

        var cancellationRate = total > 0 ? (double)cancelled / total * 100 : 0;
        var shareOfDemand = grandTotal > 0 ? (double)total / grandTotal * 100 : 0;
        double? trendPercent = previousTotal > 0
            ? (double)(total - previousTotal) / previousTotal * 100
            : null;

        var dailySeries = new List<DailyLoadPointDto>();
        for (var date = from; date <= to; date = date.AddDays(1))
        {
            var dayStats = currentStats.Where(s => s.Date == date).ToList();
            dailySeries.Add(new DailyLoadPointDto
            {
                Date = date,
                TotalAppointments = dayStats.Sum(s => s.Count),
                CancelledAppointments = dayStats.Where(s => s.Status == AppointmentStatus.Cancelled).Sum(s => s.Count)
            });
        }

        return new ServiceLoadItemDto
        {
            ServiceId = service.ServiceId,
            ServiceName = service.ServiceName,
            SpecializationId = service.SpecializationId,
            SpecializationName = service.SpecializationName,
            TotalAppointments = total,
            CompletedAppointments = completed,
            ScheduledAppointments = scheduled,
            CancelledAppointments = cancelled,
            CancellationRatePercent = Math.Round(cancellationRate, 2),
            ShareOfDemandPercent = Math.Round(shareOfDemand, 2),
            PreviousPeriodAppointments = previousTotal,
            TrendPercentChange = trendPercent.HasValue ? Math.Round(trendPercent.Value, 2) : null,
            PeakDayOfWeek = ResolvePeakDayOfWeek(currentStats, total),
            PeakHour = ResolvePeakHour(hourlyStats),
            LoadLevel = ResolveLoadLevel(total, averagePerService),
            Recommendation = BuildRecommendation(cancellationRate, trendPercent),
            DailySeries = dailySeries
        };
    }

    private static DayOfWeek? ResolvePeakDayOfWeek(IReadOnlyList<ServiceDailyStat> stats, int total)
    {
        if (total == 0)
        {
            return null;
        }

        return stats
            .GroupBy(s => s.Date.DayOfWeek)
            .OrderByDescending(g => g.Sum(s => s.Count))
            .First()
            .Key;
    }

    private static int? ResolvePeakHour(IReadOnlyList<ServiceHourlyStat> stats)
    {
        if (stats.Count == 0)
        {
            return null;
        }

        return stats
            .OrderByDescending(s => s.Count)
            .First()
            .Hour;
    }

    private static string ResolveLoadLevel(int total, double averagePerService)
    {
        if (averagePerService <= 0)
        {
            return "Low";
        }

        var ratio = total / averagePerService;

        return ratio switch
        {
            >= CriticalLoadRatio => "Critical",
            >= HighLoadRatio => "High",
            >= MediumLoadRatio => "Medium",
            _ => "Low"
        };
    }

    private static string BuildRecommendation(double cancellationRatePercent, double? trendPercentChange)
    {
        if (cancellationRatePercent >= HighCancellationRatePercent)
        {
            return $"High cancellation rate ({cancellationRatePercent:F1}%). Consider appointment reminders and a waitlist to fill freed slots.";
        }

        if (trendPercentChange >= SignificantTrendPercent)
        {
            return $"Demand grew {trendPercentChange.Value:F1}% versus the previous period. Consider adding time slots for this service.";
        }

        if (trendPercentChange <= -SignificantTrendPercent)
        {
            return $"Demand dropped {Math.Abs(trendPercentChange.Value):F1}% versus the previous period. Consider promoting the service or reallocating unused slots.";
        }

        return "Load is stable. No action required.";
    }
}
