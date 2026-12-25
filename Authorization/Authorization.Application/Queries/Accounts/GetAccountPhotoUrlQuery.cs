using Authorization.Application.DTO_s;
using Authorization.Shared.Common;
using MediatR;

namespace Authorization.Application.Queries.Accounts;

public class GetAccountPhotoUrlQuery : IRequest<Result<AccountPhotoUrlResponse>>
{
    public Guid Id { get; set; }
}
