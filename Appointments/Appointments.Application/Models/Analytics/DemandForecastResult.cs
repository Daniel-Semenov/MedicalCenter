namespace Appointments.Application.Models.Analytics;

public class DemandForecastResult
{
    public string Method { get; set; } = null!;
    public bool IsReliable { get; set; }
    public double TrendSlope { get; set; }
    public double Level { get; set; }
    public IReadOnlyList<ForecastPointResult> Points { get; set; } = Array.Empty<ForecastPointResult>();
}

public class ForecastPointResult
{
    public int DayOffset { get; set; }
    public double Predicted { get; set; }
    public double LowerBound { get; set; }
    public double UpperBound { get; set; }
}
