namespace VracLoadingExe.Models;

public sealed class SiloMonitoringSnapshotDto
{
    public string DeviceId { get; set; } = "";
    public string DeviceName { get; set; } = "";
    public string Site { get; set; } = "";
    public string Line { get; set; } = "";
    public string Silo { get; set; } = "";
    public bool PlcConnected { get; set; }
    public List<EquipmentStatusDto> Equipments { get; set; } = [];
    public List<ValveStatusDto> Valves { get; set; } = [];
    public List<AlarmDto> Alarms { get; set; } = [];
    public DateTime TsUtc { get; set; }
}
