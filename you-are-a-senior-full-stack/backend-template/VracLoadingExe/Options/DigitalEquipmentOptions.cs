namespace VracLoadingExe.Options;

public sealed class DigitalEquipmentOptions
{
    public string Name { get; set; } = "";
    public string Type { get; set; } = "sensor";
    /// <summary>Retour Marche address e.g. DBX18.2</summary>
    public string RM { get; set; } = "";
    /// <summary>Defaut address e.g. DBX18.3 — INVERTED: false = fault</summary>
    public string DF { get; set; } = "";
}
