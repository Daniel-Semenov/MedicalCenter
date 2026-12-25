using Authorization.Shared.Common;
using MediatR;

namespace Authorization.Application.Commands.Accounts;

public class DeleteAccountPhotoCommand : IRequest<Result>
{
    public Guid AccountId { get; set; }
}
