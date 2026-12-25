using Appointments.Application.Interfaces;
using Appointments.Application.Models.Analytics;
using Appointments.Domain.Entities;
using Appointments.Infrastructure.Db;
using Microsoft.EntityFrameworkCore;

namespace Appointments.Infrastructure.Repositories;

public class ServiceAnalyticsRepository : IServiceAnalyticsRepository
{
    private readonly AppointmentsDbContext _context;

    public ServiceAnalyticsRepository(AppointmentsDbContext context)
    {
        _context = context;
    }

    public async Task<IReadOnlyList<ServiceDailyStat>> GetDailyStatsAsync(
        DateTime from,
        DateTime to,
        Guid? specializationId = null,
        Guid? officeId = null,
        CancellationToken cancellationToken = default)
    {
        var query = FilterAppointments(from, to, specializationId, officeId);

        return await query
            .GroupBy(a => new { a.ServiceId, Date = a.AppointmentDate.Date, a.Status })
            .Select(g => new ServiceDailyStat
            {
                ServiceId = g.Key.ServiceId,
                Date = g.Key.Date,
                Status = g.Key.Status,
                Count = g.Count()
            })
            .ToListAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<ServiceHourlyStat>> GetHourlyStatsAsync(
        DateTime from,
        DateTime to,
        Guid? specializationId = null,
        Guid? officeId = null,
        CancellationToken cancellationToken = default)
    {
        var query = FilterAppointments(from, to, specializationId, officeId);

        return await query
            .GroupBy(a => new { a.ServiceId, Hour = a.StartTime.Hour })
            .Select(g => new ServiceHourlyStat
            {
                ServiceId = g.Key.ServiceId,
                Hour = g.Key.Hour,
                Count = g.Count()
            })
            .ToListAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<ServiceInfo>> GetActiveServiceInfosAsync(
        CancellationToken cancellationToken = default)
    {
        var query = from service in _context.ServiceSnapshots.AsNoTracking()
            where service.IsActive
            join specialization in _context.SpecializationSnapshots.AsNoTracking()
                on service.SpecializationId equals specialization.Id into specGroup
            from specialization in specGroup.DefaultIfEmpty()
            select new ServiceInfo
            {
                ServiceId = service.Id,
                ServiceName = service.Name,
                SpecializationId = service.SpecializationId,
                SpecializationName = specialization != null ? specialization.Name : string.Empty
            };

        return await query.ToListAsync(cancellationToken);
    }

    private IQueryable<Appointment> FilterAppointments(
        DateTime from,
        DateTime to,
        Guid? specializationId,
        Guid? officeId)
    {
        var query = _context.Appointments
            .AsNoTracking()
            .Where(a => a.AppointmentDate >= from && a.AppointmentDate <= to);

        if (specializationId.HasValue)
        {
            query = query.Where(a => a.SpecializationId == specializationId.Value);
        }

        if (officeId.HasValue)
        {
            query = query.Where(a => a.OfficeId == officeId.Value);
        }

        return query;
    }
}
