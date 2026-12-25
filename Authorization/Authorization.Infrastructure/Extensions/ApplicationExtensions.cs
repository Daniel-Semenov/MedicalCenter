using Authorization.Domain.Constants;
using Authorization.Domain.Entities;
using Authorization.Infrastructure.Db;
using MassTransit;
using Messaging.Contracts.Events.Accounts;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.DependencyInjection;

namespace Authorization.Infrastructure.Extensions;

public static class ApplicationExtensions
{
    private static readonly (string Role, string Email, string Password, string FirstName, string LastName)[] DefaultAccounts =
    [
        (Roles.Admin, "admin@medicalcenter.local", "Admin123!", "Admin", "MedicalCenter"),
        (Roles.Receptionist, "receptionist@medicalcenter.local", "Receptionist123!", "Receptionist", "MedicalCenter"),
        (Roles.Doctor, "doctor@medicalcenter.local", "Doctor123!", "Doctor", "MedicalCenter")
    ];

    public static async Task<WebApplication> SeedIdentityAsync(this WebApplication app)
    {
        using var scope = app.Services.CreateScope();

        var roleManager =
            scope.ServiceProvider.GetRequiredService<RoleManager<ApplicationRole>>();

        foreach (var role in Roles.All)
        {
            if (!await roleManager.RoleExistsAsync(role))
            {
                await roleManager.CreateAsync(new ApplicationRole
                {
                    Name = role
                });
            }
        }

        await SeedDefaultAccountsAsync(scope.ServiceProvider);

        return app;
    }

    private static async Task SeedDefaultAccountsAsync(IServiceProvider services)
    {
        var userManager = services.GetRequiredService<UserManager<Account>>();
        var publishEndpoint = services.GetRequiredService<IPublishEndpoint>();
        var db = services.GetRequiredService<ApplicationDbContext>();

        foreach (var (role, email, password, firstName, lastName) in DefaultAccounts)
        {
            if (await userManager.FindByEmailAsync(email) is not null)
            {
                continue;
            }

            var account = new Account
            {
                UserName = email,
                Email = email,
                FirstName = firstName,
                LastName = lastName,
                CreatedAt = DateTime.UtcNow
            };

            var result = await userManager.CreateAsync(account, password);
            if (!result.Succeeded)
            {
                var errors = string.Join(", ", result.Errors.Select(e => e.Description));
                throw new InvalidOperationException(
                    $"Не удалось создать учётную запись {email}: {errors}");
            }

            await userManager.AddToRoleAsync(account, role);

            await publishEndpoint.Publish(new AccountCreated
            {
                Id = account.Id,
                Email = account.Email!,
                Role = role,
                FirstName = account.FirstName,
                LastName = account.LastName,
                MiddleName = account.MiddleName,
                IsActive = account.IsActive,
                CreatedAt = account.CreatedAt
            });
        }

        // Bus outbox: события уходят в RabbitMQ только после SaveChanges.
        await db.SaveChangesAsync();
    }
}
