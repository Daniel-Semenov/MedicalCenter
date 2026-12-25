using Appointments.API.Extensions;
using Appointments.Application.Queries.Analytics;
using Appointments.Shared.Common.Constants;
using MediatR;
using Microsoft.AspNetCore.Mvc;

namespace Appointments.API.Controllers;

[ApiController]
[Route("api/appointments/analytics")]
public class AnalyticsController : ControllerBase
{
    private readonly IMediator _mediator;

    public AnalyticsController(IMediator mediator)
    {
        _mediator = mediator;
    }

    [HttpGet("service-load")]
    public async Task<IActionResult> GetServiceLoad(
        [FromQuery] DateTime from,
        [FromQuery] DateTime to,
        [FromQuery] Guid? specializationId,
        [FromQuery] Guid? officeId,
        CancellationToken cancellationToken)
    {
        from = DateTime.SpecifyKind(from, DateTimeKind.Utc);
        to = DateTime.SpecifyKind(to, DateTimeKind.Utc);

        var query = new GetServiceLoadAnalysisQuery
        {
            FromDate = from,
            ToDate = to,
            SpecializationId = specializationId,
            OfficeId = officeId
        };

        var result = await _mediator.Send(query, cancellationToken);

        return result.ToActionResult();
    }

    [HttpGet("demand-forecast")]
    public async Task<IActionResult> GetDemandForecast(
        [FromQuery] int horizonDays = AnalyticsConstants.DefaultHorizonDays,
        [FromQuery] int historyDays = AnalyticsConstants.DefaultHistoryDays,
        [FromQuery] Guid? specializationId = null,
        [FromQuery] Guid? officeId = null,
        [FromQuery] Guid? serviceId = null,
        CancellationToken cancellationToken = default)
    {
        var query = new GetDemandForecastQuery
        {
            HorizonDays = horizonDays,
            HistoryDays = historyDays,
            SpecializationId = specializationId,
            OfficeId = officeId,
            ServiceId = serviceId
        };

        var result = await _mediator.Send(query, cancellationToken);

        return result.ToActionResult();
    }
}
