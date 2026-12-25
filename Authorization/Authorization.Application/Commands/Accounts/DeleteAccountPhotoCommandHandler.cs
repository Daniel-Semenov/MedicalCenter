using Authorization.Application.Interfaces;
using Authorization.Shared.Common;
using MediatR;
using Microsoft.Extensions.Logging;

namespace Authorization.Application.Commands.Accounts;

public class DeleteAccountPhotoCommandHandler : IRequestHandler<DeleteAccountPhotoCommand, Result>
{
    private readonly IAccountRepository _accountRepository;
    private readonly IDocumentsClient _documentsClient;
    private readonly ILogger<DeleteAccountPhotoCommandHandler> _logger;

    public DeleteAccountPhotoCommandHandler(
        IAccountRepository accountRepository,
        IDocumentsClient documentsClient,
        ILogger<DeleteAccountPhotoCommandHandler> logger)
    {
        _accountRepository = accountRepository;
        _documentsClient = documentsClient;
        _logger = logger;
    }

    public async Task<Result> Handle(DeleteAccountPhotoCommand request, CancellationToken cancellationToken)
    {
        var getResult = await _accountRepository.GetByIdAsync(request.AccountId, cancellationToken);

        if (!getResult.IsSuccess)
        {
            return Result.Failure(getResult.Error!);
        }

        var account = getResult.Value!;

        if (!account.PhotoId.HasValue)
        {
            return Result.Success();
        }

        var photoId = account.PhotoId.Value;
        account.PhotoId = null;

        var updateResult = await _accountRepository.UpdateAsync(account, cancellationToken);

        if (!updateResult.IsSuccess)
        {
            return updateResult;
        }

        var saveResult = await _accountRepository.SaveChangesAsync(cancellationToken);

        if (!saveResult.IsSuccess)
        {
            return saveResult;
        }

        try
        {
            await _documentsClient.DeleteAsync(photoId, cancellationToken);
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex,
                "Failed to delete photo {DocumentId} for account {AccountId}. It is now orphaned in Documents.",
                photoId, account.Id);
        }

        return Result.Success();
    }
}
