namespace Appointments.Application.DTO_s.Response.Analytics;

public class ServiceDemandForecastDto
{
    public Guid ServiceId { get; set; }
    public string ServiceName { get; set; } = null!;
    public Guid SpecializationId { get; set; }
    public string SpecializationName { get; set; } = null!;
    public double HistoricalDailyAverage { get; set; }
    public string TrendDirection { get; set; } = null!;
    public double TotalForecastDemand { get; set; }
    public DayOfWeek? PeakDayOfWeek { get; set; }
    public string Method { get; set; } = null!;
    public bool IsReliable { get; set; }
    public string Recommendation { get; set; } = null!;
    public IReadOnlyList<ForecastPointDto> Points { get; set; } = Array.Empty<ForecastPointDto>();
}
