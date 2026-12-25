using Appointments.Shared.Common.Constants;
using FluentValidation;

namespace Appointments.Application.Queries.Analytics;

public class GetDemandForecastQueryValidator : AbstractValidator<GetDemandForecastQuery>
{
    public GetDemandForecastQueryValidator()
    {
        RuleFor(x => x.HorizonDays)
            .InclusiveBetween(AnalyticsConstants.MinHorizonDays, AnalyticsConstants.MaxHorizonDays);
        RuleFor(x => x.HistoryDays)
            .InclusiveBetween(AnalyticsConstants.MinHistoryDays, AnalyticsConstants.MaxHistoryDays);
    }
}
