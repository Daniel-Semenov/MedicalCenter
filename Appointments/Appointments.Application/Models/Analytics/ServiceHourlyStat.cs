namespace Appointments.Application.Models.Analytics;

public class ServiceHourlyStat
{
    public Guid ServiceId { get; set; }
    public int Hour { get; set; }
    public int Count { get; set; }
}
