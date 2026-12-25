using Appointments.Application.Interfaces;
using Appointments.Application.Models.Analytics;

namespace Appointments.Application.Services;

public class HoltWintersDemandForecaster : IDemandForecaster
{
    private const int SeasonLength = 7;
    private const double Alpha = 0.3;
    private const double Beta = 0.05;
    private const double Gamma = 0.15;
    private const double ConfidenceZ = 1.96;
    private const int MinHistoryForSeasonality = 2 * SeasonLength;

    public const string HoltWintersMethod = "HoltWinters";
    public const string LinearTrendMethod = "LinearTrend";
    public const string NoHistoryMethod = "NoHistory";

    public DemandForecastResult Forecast(IReadOnlyList<double> dailyHistory, int horizonDays)
    {
        if (dailyHistory.Count == 0)
        {
            return BuildResult(NoHistoryMethod, isReliable: false, trendSlope: 0, level: 0,
                Enumerable.Repeat(0d, horizonDays).ToArray());
        }

        if (dailyHistory.Count < MinHistoryForSeasonality)
        {
            return ForecastWithLinearTrend(dailyHistory, horizonDays);
        }

        return ForecastWithHoltWinters(dailyHistory, horizonDays);
    }

    private static DemandForecastResult ForecastWithHoltWinters(IReadOnlyList<double> history, int horizonDays)
    {
        var firstSeasonAverage = history.Take(SeasonLength).Average();
        var secondSeasonAverage = history.Skip(SeasonLength).Take(SeasonLength).Average();

        var level = firstSeasonAverage;
        var trend = (secondSeasonAverage - firstSeasonAverage) / SeasonLength;

        var seasonal = new double[history.Count + horizonDays];
        for (var i = 0; i < SeasonLength; i++)
        {
            seasonal[i] = history[i] - firstSeasonAverage;
        }

        var residualSumOfSquares = 0d;
        var residualCount = 0;

        for (var t = SeasonLength; t < history.Count; t++)
        {
            var previousLevel = level;
            var previousTrend = trend;
            var seasonalIndex = t - SeasonLength;

            var fitted = previousLevel + previousTrend + seasonal[seasonalIndex];
            var residual = history[t] - fitted;
            residualSumOfSquares += residual * residual;
            residualCount++;

            level = Alpha * (history[t] - seasonal[seasonalIndex]) + (1 - Alpha) * (previousLevel + previousTrend);
            trend = Beta * (level - previousLevel) + (1 - Beta) * previousTrend;
            seasonal[t] = Gamma * (history[t] - level) + (1 - Gamma) * seasonal[seasonalIndex];
        }

        var sigma = Math.Sqrt(residualSumOfSquares / Math.Max(1, residualCount));

        var predictions = new double[horizonDays];
        var lowerBounds = new double[horizonDays];
        var upperBounds = new double[horizonDays];

        for (var h = 1; h <= horizonDays; h++)
        {
            var seasonalIndex = history.Count - SeasonLength + (h - 1) % SeasonLength;
            var predicted = Math.Max(0, level + h * trend + seasonal[seasonalIndex]);
            var margin = ConfidenceZ * sigma * Math.Sqrt(h);

            predictions[h - 1] = predicted;
            lowerBounds[h - 1] = Math.Max(0, predicted - margin);
            upperBounds[h - 1] = predicted + margin;
        }

        return new DemandForecastResult
        {
            Method = HoltWintersMethod,
            IsReliable = true,
            TrendSlope = trend,
            Level = level,
            Points = BuildPoints(predictions, lowerBounds, upperBounds)
        };
    }

    private static DemandForecastResult ForecastWithLinearTrend(IReadOnlyList<double> history, int horizonDays)
    {
        var n = history.Count;
        var meanX = (n - 1) / 2d;
        var meanY = history.Average();

        var numerator = 0d;
        var denominator = 0d;
        for (var i = 0; i < n; i++)
        {
            numerator += (i - meanX) * (history[i] - meanY);
            denominator += (i - meanX) * (i - meanX);
        }

        var slope = denominator > 0 ? numerator / denominator : 0;
        var intercept = meanY - slope * meanX;

        var residualSumOfSquares = 0d;
        for (var i = 0; i < n; i++)
        {
            var residual = history[i] - (intercept + slope * i);
            residualSumOfSquares += residual * residual;
        }

        var sigma = Math.Sqrt(residualSumOfSquares / Math.Max(1, n - 2));

        var predictions = new double[horizonDays];
        var lowerBounds = new double[horizonDays];
        var upperBounds = new double[horizonDays];

        for (var h = 1; h <= horizonDays; h++)
        {
            var predicted = Math.Max(0, intercept + slope * (n - 1 + h));
            var margin = ConfidenceZ * sigma * Math.Sqrt(h);

            predictions[h - 1] = predicted;
            lowerBounds[h - 1] = Math.Max(0, predicted - margin);
            upperBounds[h - 1] = predicted + margin;
        }

        return new DemandForecastResult
        {
            Method = LinearTrendMethod,
            IsReliable = false,
            TrendSlope = slope,
            Level = intercept + slope * (n - 1),
            Points = BuildPoints(predictions, lowerBounds, upperBounds)
        };
    }

    private static DemandForecastResult BuildResult(
        string method, bool isReliable, double trendSlope, double level, IReadOnlyList<double> predictions)
    {
        return new DemandForecastResult
        {
            Method = method,
            IsReliable = isReliable,
            TrendSlope = trendSlope,
            Level = level,
            Points = predictions
                .Select((p, i) => new ForecastPointResult
                {
                    DayOffset = i + 1,
                    Predicted = p,
                    LowerBound = p,
                    UpperBound = p
                })
                .ToList()
        };
    }

    private static IReadOnlyList<ForecastPointResult> BuildPoints(
        IReadOnlyList<double> predictions, IReadOnlyList<double> lowerBounds, IReadOnlyList<double> upperBounds)
    {
        return predictions
            .Select((p, i) => new ForecastPointResult
            {
                DayOffset = i + 1,
                Predicted = Math.Round(p, 2),
                LowerBound = Math.Round(lowerBounds[i], 2),
                UpperBound = Math.Round(upperBounds[i], 2)
            })
            .ToList();
    }
}
