using Appointments.Domain.Entities;

namespace Appointments.Application.Models.Analytics;

public class ServiceDailyStat
{
    public Guid ServiceId { get; set; }
    public DateTime Date { get; set; }
    public AppointmentStatus Status { get; set; }
    public int Count { get; set; }
}
