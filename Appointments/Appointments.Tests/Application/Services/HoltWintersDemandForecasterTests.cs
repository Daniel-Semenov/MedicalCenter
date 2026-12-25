using Appointments.Application.Services;
using Xunit;

namespace Appointments.Tests.Application.Services;

public class HoltWintersDemandForecasterTests
{
    private readonly HoltWintersDemandForecaster _forecaster = new();

    private static double[] BuildSeasonalSeries(int weeks)
    {
        var pattern = new double[] { 10, 12, 14, 16, 20, 30, 8 };
        return Enumerable.Range(0, weeks * 7)
            .Select(i => pattern[i % 7])
            .ToArray();
    }

    [Fact]
    public void Forecast_WhenHistoryHasWeeklySeasonality_ShouldReproducePattern()
    {
        var history = BuildSeasonalSeries(8);
        var pattern = new double[] { 10, 12, 14, 16, 20, 30, 8 };

        var result = _forecaster.Forecast(history, 7);

        Assert.Equal(HoltWintersDemandForecaster.HoltWintersMethod, result.Method);
        Assert.True(result.IsReliable);
        Assert.Equal(7, result.Points.Count);

        for (var i = 0; i < 7; i++)
        {
            Assert.InRange(result.Points[i].Predicted, pattern[i] - 1, pattern[i] + 1);
        }
    }

    [Fact]
    public void Forecast_WhenHistoryIsEmpty_ShouldReturnZeroForecast()
    {
        var result = _forecaster.Forecast(Array.Empty<double>(), 14);

        Assert.Equal(HoltWintersDemandForecaster.NoHistoryMethod, result.Method);
        Assert.False(result.IsReliable);
        Assert.Equal(14, result.Points.Count);
        Assert.All(result.Points, p => Assert.Equal(0, p.Predicted));
    }

    [Fact]
    public void Forecast_WhenHistoryIsTooShortForSeasonality_ShouldFallBackToLinearTrend()
    {
        var history = new double[] { 2, 4, 6, 8, 10 };

        var result = _forecaster.Forecast(history, 7);

        Assert.Equal(HoltWintersDemandForecaster.LinearTrendMethod, result.Method);
        Assert.False(result.IsReliable);
        Assert.Equal(7, result.Points.Count);
        Assert.True(result.TrendSlope > 0);
    }

    [Fact]
    public void Forecast_WhenHistoryIsConstant_ShouldPredictSameLevel()
    {
        var history = Enumerable.Repeat(5d, 28).ToArray();

        var result = _forecaster.Forecast(history, 7);

        Assert.True(result.IsReliable);
        Assert.All(result.Points, p => Assert.InRange(p.Predicted, 4.9, 5.1));
    }

    [Fact]
    public void Forecast_WhenDemandIsGrowing_ShouldIncreasePredictions()
    {
        var history = Enumerable.Range(1, 28).Select(i => (double)i).ToArray();

        var result = _forecaster.Forecast(history, 7);

        Assert.True(result.TrendSlope > 0);
        Assert.True(result.Points[^1].Predicted > result.Points[0].Predicted);
    }

    [Fact]
    public void Forecast_ShouldKeepBoundsOrderedAndNonNegative()
    {
        var random = new Random(42);
        var history = BuildSeasonalSeries(6)
            .Select(v => Math.Max(0, v + random.NextDouble() * 6 - 3))
            .ToArray();

        var result = _forecaster.Forecast(history, 30);

        Assert.All(result.Points, p =>
        {
            Assert.True(p.LowerBound >= 0);
            Assert.True(p.LowerBound <= p.Predicted);
            Assert.True(p.UpperBound >= p.Predicted);
        });
    }
}
