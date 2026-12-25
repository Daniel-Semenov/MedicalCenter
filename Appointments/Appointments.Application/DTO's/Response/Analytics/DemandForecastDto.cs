namespace Appointments.Application.DTO_s.Response.Analytics;

public class DemandForecastDto
{
    public DateTime GeneratedAt { get; set; }
    public int HorizonDays { get; set; }
    public int HistoryDays { get; set; }
    public IReadOnlyList<ServiceDemandForecastDto> Services { get; set; } = Array.Empty<ServiceDemandForecastDto>();
}
