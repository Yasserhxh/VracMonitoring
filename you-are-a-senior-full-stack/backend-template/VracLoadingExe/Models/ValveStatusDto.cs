namespace VracLoadingExe.Models;

public sealed class ValveStatusDto : EquipmentStatusDto
{
    public bool? OpenLimit { get; set; }
    public bool? ClosedLimit { get; set; }
    public double? OpeningPercent { get; set; }
    public string PositionState { get; set; } = "unknown";
    public string DisplayLabel { get; set; } = "Inconnu";
}
