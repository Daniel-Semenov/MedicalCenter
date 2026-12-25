namespace Appointments.Application.Models.Analytics;

public class ServiceInfo
{
    public Guid ServiceId { get; set; }
    public string ServiceName { get; set; } = null!;
    public Guid SpecializationId { get; set; }
    public string SpecializationName { get; set; } = null!;
}
