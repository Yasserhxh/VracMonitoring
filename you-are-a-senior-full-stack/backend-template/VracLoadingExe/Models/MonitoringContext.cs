namespace VracLoadingExe.Models;

public sealed class MonitoringContext
{
    private readonly object _sync = new();
    private SiloMonitoringSnapshotDto _latest = new() { PlcConnected = false, TsUtc = DateTime.UtcNow };

    public void Set(SiloMonitoringSnapshotDto snapshot)
    {
        lock (_sync)
        {
            _latest = snapshot;
        }
    }

    public SiloMonitoringSnapshotDto GetLatest()
    {
        lock (_sync)
        {
            return _latest;
        }
    }
}
