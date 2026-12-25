using Appointments.Application.Models.Analytics;

namespace Appointments.Application.Interfaces;

public interface IServiceAnalyticsRepository
{
    Task<IReadOnlyList<ServiceDailyStat>> GetDailyStatsAsync(
        DateTime from,
        DateTime to,
        Guid? specializationId = null,
        Guid? officeId = null,
        CancellationToken cancellationToken = default);

    Task<IReadOnlyList<ServiceHourlyStat>> GetHourlyStatsAsync(
        DateTime from,
        DateTime to,
        Guid? specializationId = null,
        Guid? officeId = null,
        CancellationToken cancellationToken = default);

    Task<IReadOnlyList<ServiceInfo>> GetActiveServiceInfosAsync(CancellationToken cancellationToken = default);
}
