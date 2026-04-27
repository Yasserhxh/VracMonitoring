namespace VracLoadingExe.Models;

public class EquipmentStatusDto
{
    public string Id { get; set; } = "";
    public string Code { get; set; } = "";
    public string Name { get; set; } = "";
    public string Type { get; set; } = "sensor";
    /// <summary>running | fault | stopped | unknown</summary>
    public string State { get; set; } = "unknown";
    public bool? Rm { get; set; }
    public bool? Df { get; set; }
    public bool? Fault { get; set; }
    public object? Value { get; set; }
    public string? Unit { get; set; }
    public DateTime LastChangedUtc { get; set; }
}
