namespace VracLoadingExe.Models;

public sealed class AlarmDto
{
    public string Id { get; set; } = "";
    public string Severity { get; set; } = "info";
    public string Message { get; set; } = "";
    public string? EquipmentId { get; set; }
    public DateTime TimestampUtc { get; set; }
}
