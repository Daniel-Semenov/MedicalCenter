namespace Appointments.Application.DTO_s.Response.Analytics;

public class ServiceLoadItemDto
{
    public Guid ServiceId { get; set; }
    public string ServiceName { get; set; } = null!;
    public Guid SpecializationId { get; set; }
    public string SpecializationName { get; set; } = null!;
    public int TotalAppointments { get; set; }
    public int CompletedAppointments { get; set; }
    public int ScheduledAppointments { get; set; }
    public int CancelledAppointments { get; set; }
    public double CancellationRatePercent { get; set; }
    public double ShareOfDemandPercent { get; set; }
    public int PreviousPeriodAppointments { get; set; }
    public double? TrendPercentChange { get; set; }
    public DayOfWeek? PeakDayOfWeek { get; set; }
    public int? PeakHour { get; set; }
    public string LoadLevel { get; set; } = null!;
    public string Recommendation { get; set; } = null!;
    public IReadOnlyList<DailyLoadPointDto> DailySeries { get; set; } = Array.Empty<DailyLoadPointDto>();
}
