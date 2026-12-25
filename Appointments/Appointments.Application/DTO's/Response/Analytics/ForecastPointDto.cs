namespace Appointments.Application.DTO_s.Response.Analytics;

public class ForecastPointDto
{
    public DateTime Date { get; set; }
    public double PredictedDemand { get; set; }
    public double LowerBound { get; set; }
    public double UpperBound { get; set; }
}
