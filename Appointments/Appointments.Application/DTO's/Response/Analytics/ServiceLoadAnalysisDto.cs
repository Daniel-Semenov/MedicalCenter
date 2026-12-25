namespace Appointments.Application.DTO_s.Response.Analytics;

public class ServiceLoadAnalysisDto
{
    public DateTime FromDate { get; set; }
    public DateTime ToDate { get; set; }
    public int TotalAppointments { get; set; }
    public IReadOnlyList<ServiceLoadItemDto> Services { get; set; } = Array.Empty<ServiceLoadItemDto>();
}
