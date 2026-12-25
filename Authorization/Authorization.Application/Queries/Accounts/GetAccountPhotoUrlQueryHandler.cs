using Authorization.Application.DTO_s;
using Authorization.Application.Interfaces;
using Authorization.Shared.Common;
using MediatR;
using Microsoft.Extensions.Logging;

namespace Authorization.Application.Queries.Accounts;

public class GetAccountPhotoUrlQueryHandler : IRequestHandler<GetAccountPhotoUrlQuery, Result<AccountPhotoUrlResponse>>
{
    private readonly IAccountRepository _accountRepository;
    private readonly IDocumentsClient _documentsClient;
    private readonly ILogger<GetAccountPhotoUrlQueryHandler> _logger;

    public GetAccountPhotoUrlQueryHandler(
        IAccountRepository accountRepository,
        IDocumentsClient documentsClient,
        ILogger<GetAccountPhotoUrlQueryHandler> logger)
    {
        _accountRepository = accountRepository;
        _documentsClient = documentsClient;
        _logger = logger;
    }

    public async Task<Result<AccountPhotoUrlResponse>> Handle(GetAccountPhotoUrlQuery request, CancellationToken cancellationToken)
    {
        var getResult = await _accountRepository.GetByIdAsync(request.Id, cancellationToken);

        if (!getResult.IsSuccess)
        {
            return Result<AccountPhotoUrlResponse>.Failure(getResult.Error!);
        }

        var account = getResult.Value!;

        if (!account.PhotoId.HasValue)
        {
            return Result<AccountPhotoUrlResponse>.Success(new AccountPhotoUrlResponse());
        }

        try
        {
            var urls = await _documentsClient.GetPresignedUrlsAsync(new[] { account.PhotoId.Value }, cancellationToken);

            return Result<AccountPhotoUrlResponse>.Success(new AccountPhotoUrlResponse
            {
                PhotoUrl = urls.TryGetValue(account.PhotoId.Value, out var url) ? url : null
            });
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex,
                "Failed to resolve presigned URL from Documents for account {AccountId} photo. Returning without a photo URL.",
                account.Id);

            return Result<AccountPhotoUrlResponse>.Success(new AccountPhotoUrlResponse());
        }
    }
}
