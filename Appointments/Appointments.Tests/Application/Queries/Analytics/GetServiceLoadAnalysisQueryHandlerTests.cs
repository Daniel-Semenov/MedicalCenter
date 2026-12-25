using Appointments.Application.Interfaces;
using Appointments.Application.Models.Analytics;
using Appointments.Application.Queries.Analytics;
using Appointments.Domain.Entities;
using Moq;
using Xunit;

namespace Appointments.Tests.Application.Queries.Analytics;

public class GetServiceLoadAnalysisQueryHandlerTests
{
    private static readonly DateTime From = new(2026, 11, 1, 0, 0, 0, DateTimeKind.Utc);
    private static readonly DateTime To = new(2026, 11, 7, 0, 0, 0, DateTimeKind.Utc);

    private readonly Mock<IServiceAnalyticsRepository> _analyticsRepository = new();
    private readonly Guid _serviceAId = Guid.NewGuid();
    private readonly Guid _serviceBId = Guid.NewGuid();

    private GetServiceLoadAnalysisQueryHandler CreateHandler() => new(_analyticsRepository.Object);

    private void SetupServices()
    {
        _analyticsRepository
            .Setup(x => x.GetActiveServiceInfosAsync(It.IsAny<CancellationToken>()))
            .ReturnsAsync(new List<ServiceInfo>
            {
                new()
                {
                    ServiceId = _serviceAId,
                    ServiceName = "Cardiology consultation",
                    SpecializationId = Guid.NewGuid(),
                    SpecializationName = "Cardiology"
                },
                new()
                {
                    ServiceId = _serviceBId,
                    ServiceName = "ECG",
                    SpecializationId = Guid.NewGuid(),
                    SpecializationName = "Cardiology"
                }
            });
    }

    private void SetupDailyStats(List<ServiceDailyStat> stats)
    {
        _analyticsRepository
            .Setup(x => x.GetDailyStatsAsync(
                It.IsAny<DateTime>(), It.IsAny<DateTime>(),
                It.IsAny<Guid?>(), It.IsAny<Guid?>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(stats);
    }

    private void SetupHourlyStats(List<ServiceHourlyStat> stats)
    {
        _analyticsRepository
            .Setup(x => x.GetHourlyStatsAsync(
                It.IsAny<DateTime>(), It.IsAny<DateTime>(),
                It.IsAny<Guid?>(), It.IsAny<Guid?>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(stats);
    }

    private static GetServiceLoadAnalysisQuery CreateQuery() => new()
    {
        FromDate = From,
        ToDate = To
    };

    [Fact]
    public async Task Handle_WhenServicesHaveDifferentLoad_ShouldClassifyAndComputeMetrics()
    {
        SetupServices();
        SetupDailyStats(new List<ServiceDailyStat>
        {
            new() { ServiceId = _serviceAId, Date = new DateTime(2026, 11, 2), Status = AppointmentStatus.Completed, Count = 8 },
            new() { ServiceId = _serviceAId, Date = new DateTime(2026, 11, 3), Status = AppointmentStatus.Cancelled, Count = 2 },
            new() { ServiceId = _serviceBId, Date = new DateTime(2026, 11, 4), Status = AppointmentStatus.Completed, Count = 2 },
            new() { ServiceId = _serviceAId, Date = new DateTime(2026, 10, 28), Status = AppointmentStatus.Completed, Count = 5 }
        });
        SetupHourlyStats(new List<ServiceHourlyStat>
        {
            new() { ServiceId = _serviceAId, Hour = 10, Count = 8 },
            new() { ServiceId = _serviceAId, Hour = 14, Count = 2 }
        });

        var result = await CreateHandler().Handle(CreateQuery(), CancellationToken.None);

        Assert.True(result.IsSuccess);
        var analysis = result.Value!;
        Assert.Equal(12, analysis.TotalAppointments);
        Assert.Equal(2, analysis.Services.Count);

        var serviceA = analysis.Services.Single(s => s.ServiceId == _serviceAId);
        Assert.Equal(10, serviceA.TotalAppointments);
        Assert.Equal(8, serviceA.CompletedAppointments);
        Assert.Equal(2, serviceA.CancelledAppointments);
        Assert.Equal(20, serviceA.CancellationRatePercent);
        Assert.Equal(5, serviceA.PreviousPeriodAppointments);
        Assert.Equal(100, serviceA.TrendPercentChange);
        Assert.Equal("High", serviceA.LoadLevel);
        Assert.Equal(DayOfWeek.Monday, serviceA.PeakDayOfWeek);
        Assert.Equal(10, serviceA.PeakHour);
        Assert.Equal(7, serviceA.DailySeries.Count);
        Assert.Contains("grew", serviceA.Recommendation);

        var serviceB = analysis.Services.Single(s => s.ServiceId == _serviceBId);
        Assert.Equal("Low", serviceB.LoadLevel);
        Assert.Null(serviceB.TrendPercentChange);
    }

    [Fact]
    public async Task Handle_WhenCancellationRateIsHigh_ShouldRecommendReminders()
    {
        SetupServices();
        SetupDailyStats(new List<ServiceDailyStat>
        {
            new() { ServiceId = _serviceAId, Date = new DateTime(2026, 11, 2), Status = AppointmentStatus.Completed, Count = 5 },
            new() { ServiceId = _serviceAId, Date = new DateTime(2026, 11, 3), Status = AppointmentStatus.Cancelled, Count = 5 }
        });
        SetupHourlyStats(new List<ServiceHourlyStat>());

        var result = await CreateHandler().Handle(CreateQuery(), CancellationToken.None);

        Assert.True(result.IsSuccess);
        var serviceA = result.Value!.Services.Single(s => s.ServiceId == _serviceAId);
        Assert.Equal(50, serviceA.CancellationRatePercent);
        Assert.Contains("reminders", serviceA.Recommendation);
    }

    [Fact]
    public async Task Handle_WhenNoActiveServices_ShouldReturnNotFound()
    {
        _analyticsRepository
            .Setup(x => x.GetActiveServiceInfosAsync(It.IsAny<CancellationToken>()))
            .ReturnsAsync(new List<ServiceInfo>());
        SetupDailyStats(new List<ServiceDailyStat>());
        SetupHourlyStats(new List<ServiceHourlyStat>());

        var result = await CreateHandler().Handle(CreateQuery(), CancellationToken.None);

        Assert.True(result.IsFailure);
        Assert.Equal(404, result.Error!.StatusCode);
    }

    [Fact]
    public async Task Handle_WhenThereAreNoAppointments_ShouldReturnZeroLoad()
    {
        SetupServices();
        SetupDailyStats(new List<ServiceDailyStat>());
        SetupHourlyStats(new List<ServiceHourlyStat>());

        var result = await CreateHandler().Handle(CreateQuery(), CancellationToken.None);

        Assert.True(result.IsSuccess);
        Assert.Equal(0, result.Value!.TotalAppointments);
        Assert.All(result.Value.Services, s =>
        {
            Assert.Equal(0, s.TotalAppointments);
            Assert.Equal("Low", s.LoadLevel);
            Assert.Null(s.PeakDayOfWeek);
            Assert.Null(s.PeakHour);
        });
    }
}
