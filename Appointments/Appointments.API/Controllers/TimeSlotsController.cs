using Appointments.API.Extensions;
using Appointments.Application.Commands.TimeSlots;
using MediatR;
using Microsoft.AspNetCore.Mvc;

namespace Appointments.API.Controllers;

[ApiController]
[Route("api/time-slots")]
public class TimeSlotsController : ControllerBase
{
    private readonly IMediator _mediator;

    public TimeSlotsController(IMediator mediator)
    {
        _mediator = mediator;
    }

    [HttpPost("generate")]
    public async Task<IActionResult> Generate(CancellationToken cancellationToken)
    {
        var result = await _mediator.Send(new GenerateTimeSlotsCommand(), cancellationToken);

        return result.ToActionResult();
    }
}
