using Appointments.Application.Models.Analytics;

namespace Appointments.Application.Interfaces;

public interface IDemandForecaster
{
    DemandForecastResult Forecast(IReadOnlyList<double> dailyHistory, int horizonDays);
}
