using Appointments.Application.DTO_s.Response.Analytics;
using Appointments.Shared.Common.Results;
using MediatR;

namespace Appointments.Application.Queries.Analytics;

public class GetDemandForecastQuery : IRequest<Result<DemandForecastDto>>
{
    public int HorizonDays { get; set; }
    public int HistoryDays { get; set; }
    public Guid? SpecializationId { get; set; }
    public Guid? OfficeId { get; set; }
    public Guid? ServiceId { get; set; }
}
