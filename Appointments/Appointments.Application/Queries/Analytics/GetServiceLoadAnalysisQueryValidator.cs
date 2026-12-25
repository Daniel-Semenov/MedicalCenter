using Appointments.Shared.Common.Constants;
using FluentValidation;

namespace Appointments.Application.Queries.Analytics;

public class GetServiceLoadAnalysisQueryValidator : AbstractValidator<GetServiceLoadAnalysisQuery>
{
    public GetServiceLoadAnalysisQueryValidator()
    {
        RuleFor(x => x).Must(x => x.ToDate > x.FromDate).WithMessage("ToDate must be after FromDate");
        RuleFor(x => x)
            .Must(x => (x.ToDate - x.FromDate).TotalDays <= AnalyticsConstants.MaxAnalysisPeriodDays)
            .WithMessage($"Analysis period must not exceed {AnalyticsConstants.MaxAnalysisPeriodDays} days");
    }
}
