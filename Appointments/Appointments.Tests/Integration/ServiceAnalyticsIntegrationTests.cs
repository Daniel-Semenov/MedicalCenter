using Appointments.Application.Queries.Analytics;
using Appointments.Domain.Entities;
using Appointments.Infrastructure.Repositories;
using Xunit;

namespace Appointments.Tests.Integration;

[Collection(PostgresCollection.Name)]
public class ServiceAnalyticsIntegrationTests
{
    private readonly PostgresFixture _fx;

    public ServiceAnalyticsIntegrationTests(PostgresFixture fx)
    {
        _fx = fx;
    }

    private static Appointment NewAppointment(Seed seed, DateTime date, int hour, AppointmentStatus status, int minute = 0) => new()
    {
        Id = Guid.NewGuid(),
        PatientId = seed.PatientId,
        DoctorId = seed.DoctorId,
        ServiceId = seed.ServiceId,
        SpecializationId = seed.SpecializationId,
        OfficeId = seed.OfficeId,
        AppointmentDate = date,
        StartTime = date.AddHours(hour).AddMinutes(minute),
        EndTime = date.AddHours(hour).AddMinutes(minute + 20),
        Status = status,
        CreatedAt = DateTime.UtcNow
    };

    [Fact]
    public async Task GetDailyStatsAsync_ShouldGroupByDayAndStatus()
    {
        var seed = await TestData.SeedAsync(_fx);
        var day = DateTime.UtcNow.Date.AddDays(-3);

        await _fx.ExecuteDbAsync(async db =>
        {
            db.Appointments.AddRange(
                NewAppointment(seed, day, 9, AppointmentStatus.Completed),
                NewAppointment(seed, day, 10, AppointmentStatus.Completed),
                NewAppointment(seed, day, 11, AppointmentStatus.Cancelled),
                NewAppointment(seed, day.AddDays(1), 9, AppointmentStatus.Scheduled));

            await db.SaveChangesAsync();
        });

        var stats = await _fx.QueryDbAsync(db =>
            new ServiceAnalyticsRepository(db).GetDailyStatsAsync(day, day.AddDays(1), seed.SpecializationId));

        Assert.Equal(3, stats.Count);
        Assert.Equal(2, stats.Single(s => s.Date == day && s.Status == AppointmentStatus.Completed).Count);
        Assert.Equal(1, stats.Single(s => s.Date == day && s.Status == AppointmentStatus.Cancelled).Count);
        Assert.Equal(1, stats.Single(s => s.Date == day.AddDays(1) && s.Status == AppointmentStatus.Scheduled).Count);
    }

    [Fact]
    public async Task GetHourlyStatsAsync_ShouldGroupByHour()
    {
        var seed = await TestData.SeedAsync(_fx);
        var day = DateTime.UtcNow.Date.AddDays(-2);

        await _fx.ExecuteDbAsync(async db =>
        {
            db.Appointments.AddRange(
                NewAppointment(seed, day, 9, AppointmentStatus.Completed),
                NewAppointment(seed, day, 9, AppointmentStatus.Completed, minute: 30),
                NewAppointment(seed, day, 14, AppointmentStatus.Completed));

            await db.SaveChangesAsync();
        });

        var stats = await _fx.QueryDbAsync(db =>
            new ServiceAnalyticsRepository(db).GetHourlyStatsAsync(day, day, seed.SpecializationId));

        Assert.Equal(2, stats.Count);
        Assert.Equal(2, stats.Single(s => s.Hour == 9).Count);
        Assert.Equal(1, stats.Single(s => s.Hour == 14).Count);
    }

    [Fact]
    public async Task GetServiceLoadAnalysisQuery_ShouldComputeMetricsAgainstPreviousPeriod()
    {
        var seed = await TestData.SeedAsync(_fx);
        var to = DateTime.UtcNow.Date.AddDays(-1);
        var from = to.AddDays(-6);

        await _fx.ExecuteDbAsync(async db =>
        {
            db.Appointments.AddRange(
                NewAppointment(seed, from.AddDays(1), 9, AppointmentStatus.Completed),
                NewAppointment(seed, from.AddDays(2), 10, AppointmentStatus.Completed),
                NewAppointment(seed, from.AddDays(3), 11, AppointmentStatus.Completed),
                NewAppointment(seed, from.AddDays(4), 9, AppointmentStatus.Completed),
                NewAppointment(seed, from.AddDays(5), 12, AppointmentStatus.Cancelled),
                NewAppointment(seed, from.AddDays(-3), 9, AppointmentStatus.Completed),
                NewAppointment(seed, from.AddDays(-2), 10, AppointmentStatus.Completed));

            await db.SaveChangesAsync();
        });

        var result = await _fx.SendAsync(new GetServiceLoadAnalysisQuery { FromDate = from, ToDate = to });

        Assert.True(result.IsSuccess);
        var service = result.Value!.Services.Single(s => s.ServiceId == seed.ServiceId);
        Assert.Equal(5, service.TotalAppointments);
        Assert.Equal(4, service.CompletedAppointments);
        Assert.Equal(1, service.CancelledAppointments);
        Assert.Equal(20, service.CancellationRatePercent);
        Assert.Equal(2, service.PreviousPeriodAppointments);
        Assert.Equal(150, service.TrendPercentChange);
        Assert.Equal(7, service.DailySeries.Count);
        Assert.Equal(9, service.PeakHour);
    }

    [Fact]
    public async Task GetDemandForecastQuery_ShouldReturnReliableForecastWithBounds()
    {
        var seed = await TestData.SeedAsync(_fx);
        var today = DateTime.UtcNow.Date;

        await _fx.ExecuteDbAsync(async db =>
        {
            for (var i = 1; i <= 28; i++)
            {
                db.Appointments.Add(NewAppointment(seed, today.AddDays(-i), 9, AppointmentStatus.Completed));
            }

            await db.SaveChangesAsync();
        });

        var result = await _fx.SendAsync(new GetDemandForecastQuery { HorizonDays = 7, HistoryDays = 60 });

        Assert.True(result.IsSuccess);
        var service = result.Value!.Services.Single(s => s.ServiceId == seed.ServiceId);
        Assert.True(service.IsReliable);
        Assert.Equal("HoltWinters", service.Method);
        Assert.Equal(7, service.Points.Count);
        Assert.Equal(today, service.Points[0].Date);
        Assert.All(service.Points, p =>
        {
            Assert.True(p.LowerBound >= 0);
            Assert.True(p.LowerBound <= p.PredictedDemand);
            Assert.True(p.UpperBound >= p.PredictedDemand);
        });
    }
}
