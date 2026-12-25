namespace Appointments.Application.DTO_s.Response.Analytics;

public class DailyLoadPointDto
{
    public DateTime Date { get; set; }
    public int TotalAppointments { get; set; }
    public int CancelledAppointments { get; set; }
}
