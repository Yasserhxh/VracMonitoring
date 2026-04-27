namespace VracLoadingExe.Options;

public sealed class PlcMonitoringOptions
{
    public bool Enabled { get; set; } = true;
    public int PollIntervalMs { get; set; } = 500;
    public int Db { get; set; } = 616;
    public string Line { get; set; } = "LIGNE-VRAC-03";
    public string Silo { get; set; } = "SILO-3";
    public Dictionary<string, DigitalEquipmentOptions> DigitalEquipments { get; set; } =
        new(StringComparer.OrdinalIgnoreCase);
    public Dictionary<string, ValveOptions> Valves { get; set; } =
        new(StringComparer.OrdinalIgnoreCase);
}
