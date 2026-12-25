namespace Offices.Application.DTO_s;

public class OfficeResponse
{
    public Guid Id { get; set; }
    public string FullAddress { get; set; } = null!;
    public string City { get; set; } = null!;
    public string Street { get; set; } = null!;
    public int HouseNumber { get; set; }
    public int OfficeNumber { get; set; }
    public bool IsActive { get; set; }
    public string PhoneNumber { get; set; } = null!;
    public string? PhotoUrl { get; set; }
}