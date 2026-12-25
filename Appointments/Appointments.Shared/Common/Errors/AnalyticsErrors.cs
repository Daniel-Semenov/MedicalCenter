using Microsoft.AspNetCore.Http;

namespace Appointments.Shared.Common.Errors;

public static class AnalyticsErrors
{
    public static Error NoActiveServices() =>
        new(
            "ANALYTICS_NO_ACTIVE_SERVICES",
            "No active services or specializations are available for analytics.",
            StatusCodes.Status404NotFound);
}
