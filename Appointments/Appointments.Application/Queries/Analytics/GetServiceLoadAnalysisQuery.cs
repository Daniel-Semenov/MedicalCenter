using Appointments.Application.DTO_s.Response.Analytics;
using Appointments.Shared.Common.Results;
using MediatR;

namespace Appointments.Application.Queries.Analytics;

public class GetServiceLoadAnalysisQuery : IRequest<Result<ServiceLoadAnalysisDto>>
{
    public DateTime FromDate { get; set; }
    public DateTime ToDate { get; set; }
    public Guid? SpecializationId { get; set; }
    public Guid? OfficeId { get; set; }
}
