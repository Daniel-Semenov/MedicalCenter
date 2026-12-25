using MassTransit;
using Messaging.Contracts.Events.Enums;
using Messaging.Contracts.Events.Specializations;
using Microsoft.EntityFrameworkCore;
using Services.Domain.Entities;
using Services.Domain.Enums;

namespace Services.Infrastructure.Data;

public static class CatalogSeeder
{
    private static readonly (string Name, (string Name, decimal Price, ServiceCategory Category)[] Services)[] DefaultCatalog =
    [
        ("Терапия",
        [
            ("Консультация терапевта", 120m, ServiceCategory.Consultation),
            ("Повторный приём терапевта", 90m, ServiceCategory.Consultation),
            ("Общий анализ крови", 60m, ServiceCategory.Analyses)
        ]),
        ("Кардиология",
        [
            ("Консультация кардиолога", 150m, ServiceCategory.Consultation),
            ("ЭКГ", 80m, ServiceCategory.Diagnostics),
            ("ЭхоКГ (УЗИ сердца)", 180m, ServiceCategory.Diagnostics)
        ]),
        ("Неврология",
        [
            ("Консультация невролога", 140m, ServiceCategory.Consultation),
            ("ЭЭГ", 160m, ServiceCategory.Diagnostics)
        ]),
        ("Хирургия",
        [
            ("Консультация хирурга", 130m, ServiceCategory.Consultation),
            ("УЗИ органов брюшной полости", 120m, ServiceCategory.Diagnostics)
        ]),
        ("Офтальмология",
        [
            ("Консультация офтальмолога", 110m, ServiceCategory.Consultation),
            ("Проверка зрения", 50m, ServiceCategory.Diagnostics)
        ])
    ];

    public static async Task SeedAsync(
        AppDbContext db,
        IPublishEndpoint publishEndpoint,
        CancellationToken cancellationToken = default)
    {
        if (await db.Specializations.AnyAsync(cancellationToken))
        {
            return;
        }

        foreach (var (name, services) in DefaultCatalog)
        {
            var specialization = new Specialization
            {
                Id = Guid.NewGuid(),
                Name = name,
                Status = SpecializationStatus.Active,
                CreatedAt = DateTime.UtcNow,
                Services = services.Select(service => new Service
                {
                    Id = Guid.NewGuid(),
                    Name = service.Name,
                    Price = service.Price,
                    Category = service.Category,
                    Status = ServiceStatus.Active,
                    CreatedAt = DateTime.UtcNow
                }).ToList()
            };

            db.Specializations.Add(specialization);

            await publishEndpoint.Publish(new SpecializationCreated
            {
                Id = specialization.Id,
                Name = specialization.Name,
                Status = SpecializationStatusSnapshot.Active,
                CreatedAt = specialization.CreatedAt,
                Services = specialization.Services.Select(service => new SpecializationServiceItemSnapshot
                {
                    Id = service.Id,
                    Name = service.Name,
                    Status = ServiceStatusSnapshot.Active
                }).ToList()
            }, cancellationToken);
        }

        // Bus outbox: события уходят в RabbitMQ только после SaveChanges.
        await db.SaveChangesAsync(cancellationToken);
    }
}
