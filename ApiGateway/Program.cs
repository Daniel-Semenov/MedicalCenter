using System.Security.Claims;
using System.Text;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Authorization;
using Microsoft.IdentityModel.Tokens;
using Yarp.ReverseProxy.Configuration;
using Yarp.ReverseProxy.Transforms;

var builder = WebApplication.CreateBuilder(args);

var jwt = builder.Configuration.GetSection("Jwt");

builder.Services
    .AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(o => o.TokenValidationParameters = new TokenValidationParameters
    {
        ValidateIssuer = true,   ValidIssuer = jwt["Issuer"],
        ValidateAudience = true, ValidAudience = jwt["Audience"],
        ValidateLifetime = true, ClockSkew = TimeSpan.Zero,
        ValidateIssuerSigningKey = true,
        IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwt["SecretKey"]!))
    });

builder.Services.AddSingleton<IAuthorizationHandler, SelfOrRolesHandler>();
builder.Services.AddAuthorization(o =>
{
    o.AddPolicy("Authenticated",       p => p.RequireAuthenticatedUser());
    o.AddPolicy("Admin",               p => p.RequireRole(Roles.Admin));
    o.AddPolicy("AdminOrReceptionist", p => p.RequireRole(Roles.Admin, Roles.Receptionist));
    o.AddPolicy("AdminOrDoctor",       p => p.RequireRole(Roles.Admin, Roles.Doctor));
    o.AddPolicy("DoctorOnly",          p => p.RequireRole(Roles.Doctor));
    o.AddPolicy("Staff",               p => p.RequireRole(Roles.Admin, Roles.Receptionist, Roles.Doctor));
    o.AddPolicy("PatientSide",         p => p.RequireRole(Roles.Admin, Roles.Receptionist, Roles.Patient));

    o.AddPolicy("SelfOrStaff", p => p.RequireAuthenticatedUser()
        .AddRequirements(new SelfOrRolesRequirement(Roles.Admin, Roles.Receptionist, Roles.Doctor)));
    o.AddPolicy("SelfOrAdmin", p => p.RequireAuthenticatedUser()
        .AddRequirements(new SelfOrRolesRequirement(Roles.Admin)));

    o.FallbackPolicy = new AuthorizationPolicyBuilder().RequireAuthenticatedUser().Build();
});

builder.Services
    .AddReverseProxy()
    .LoadFromConfig(builder.Configuration.GetSection("ReverseProxy"))
    .AddTransforms(ctx => ctx.AddPathRemovePrefix($"/{ctx.Route.ClusterId}"));

var app = builder.Build();

app.UseAuthentication();
app.UseAuthorization();

app.MapGet("/__debug/routes", (IProxyConfigProvider provider) =>
        provider.GetConfig().Routes.Select(r => new { r.RouteId, Path = r.Match.Path }))
    .RequireAuthorization("Admin");   

app.MapReverseProxy();
app.Run();

public static class Roles   
{
    public const string Admin = "Admin", Doctor = "Doctor", Patient = "Patient", Receptionist = "Receptionist";
}

public sealed class SelfOrRolesRequirement(params string[] roles) : IAuthorizationRequirement
{
    public string[] Roles { get; } = roles;
}

public sealed class SelfOrRolesHandler : AuthorizationHandler<SelfOrRolesRequirement>
{
    protected override Task HandleRequirementAsync(AuthorizationHandlerContext ctx, SelfOrRolesRequirement req)
    {
        if (req.Roles.Any(ctx.User.IsInRole)) { ctx.Succeed(req); return Task.CompletedTask; }

        var routeId = (ctx.Resource as HttpContext)?.GetRouteValue("accountId")?.ToString();
        var sub = ctx.User.FindFirstValue(ClaimTypes.NameIdentifier);

        if (routeId is not null && string.Equals(routeId, sub, StringComparison.OrdinalIgnoreCase))
            ctx.Succeed(req);

        return Task.CompletedTask;
    }
}