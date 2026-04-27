using Microsoft.AspNetCore.SignalR;
using Microsoft.Extensions.Options;
using VracLoadingExe.Hubs;
using VracLoadingExe.Models;
using VracLoadingExe.Options;
using VracLoadingExe.Services;

namespace VracLoadingExe.Workers;

public sealed class PlcMonitoringWorker : BackgroundService
{
    private readonly ILogger<PlcMonitoringWorker> _log;
    private readonly PlcConnectionService _plc;
    private readonly MonitoringContext _ctx;
    private readonly IHubContext<MonitoringHub> _hub;
    private readonly DeviceOptions _deviceOptions;
    private readonly PlcMonitoringOptions _monitoringOptions;
    private readonly Dictionary<string, string> _lastStates = new(StringComparer.OrdinalIgnoreCase);
    private bool _lastLoggedPlcConnected;

    // WARNING: DBX18.3 appears twice in the default config (H60 DF and H61 RM).
    // Verify the correct addresses with the automation/TIA Portal team before production use.
    private static readonly Dictionary<string, string> IdSlugMap = new(StringComparer.OrdinalIgnoreCase)
    {
        ["H60"]   = "filter-fan-h60",
        ["H61"]   = "filter-sas-h61",
        ["H80"]   = "aeroglide-h80",
        ["H92"]   = "aeroglide-h92",
        ["H16_1"] = "suppressor-h16-1",
        ["H801"]  = "regulating-valve-h801",
    };

    public PlcMonitoringWorker(
        ILogger<PlcMonitoringWorker> log,
        PlcConnectionService plc,
        MonitoringContext ctx,
        IHubContext<MonitoringHub> hub,
        IOptions<DeviceOptions> deviceOptions,
        IOptions<PlcMonitoringOptions> monitoringOptions)
    {
        _log = log;
        _plc = plc;
        _ctx = ctx;
        _hub = hub;
        _deviceOptions = deviceOptions.Value;
        _monitoringOptions = monitoringOptions.Value;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        if (!_monitoringOptions.Enabled)
        {
            _log.LogInformation("PlcMonitoringWorker disabled by configuration.");
            return;
        }

        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                var snapshot = await BuildPlcSnapshotAsync(stoppingToken);
                _ctx.Set(snapshot);
                await _hub.Clients.All.SendAsync("ReceiveSiloMonitoring", snapshot, stoppingToken);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception ex)
            {
                _log.LogError(ex, "PlcMonitoringWorker unexpected error.");
            }

            await Task.Delay(_monitoringOptions.PollIntervalMs, stoppingToken);
        }
    }

    private async Task<SiloMonitoringSnapshotDto> BuildPlcSnapshotAsync(CancellationToken ct)
    {
        var equipments = new List<EquipmentStatusDto>();
        var valves = new List<ValveStatusDto>();
        var plcConnected = false;

        foreach (var (key, opts) in _monitoringOptions.DigitalEquipments)
        {
            var rm = await _plc.ReadBoolAsync(_monitoringOptions.Db, opts.RM, ct);
            var df = await _plc.ReadBoolAsync(_monitoringOptions.Db, opts.DF, ct);

            if (rm.HasValue || df.HasValue) plcConnected = true;

            var fault = df == false; // inverted DF: false means fault
            var state = ResolveDigitalState(rm, df);

            LogStateChange(key, state);

            equipments.Add(new EquipmentStatusDto
            {
                Id = ToSlugId(key),
                Code = key,
                Name = opts.Name,
                Type = opts.Type,
                State = state,
                Rm = rm,
                Df = df,
                Fault = fault,
                LastChangedUtc = DateTime.UtcNow,
            });
        }

        foreach (var (key, opts) in _monitoringOptions.Valves)
        {
            var closed = await _plc.ReadBoolAsync(_monitoringOptions.Db, opts.ClosedLimit, ct);
            var open   = await _plc.ReadBoolAsync(_monitoringOptions.Db, opts.OpenLimit, ct);
            var pct    = await _plc.ReadRealAsync(_monitoringOptions.Db, opts.OpeningPercent, ct);

            if (closed.HasValue || open.HasValue) plcConnected = true;

            var (state, positionState, displayLabel) = ResolveValveState(open, closed, pct);

            valves.Add(new ValveStatusDto
            {
                Id = ToSlugId(key),
                Code = key,
                Name = opts.Name,
                Type = "valve",
                State = state,
                OpenLimit = open,
                ClosedLimit = closed,
                OpeningPercent = pct.HasValue ? Math.Round(pct.Value, 1) : null,
                PositionState = positionState,
                DisplayLabel = displayLabel,
                LastChangedUtc = DateTime.UtcNow,
            });
        }

        LogPlcConnectivity(plcConnected);

        return new SiloMonitoringSnapshotDto
        {
            DeviceId   = DeviceIdentity.GetOrCreateDeviceId(),
            DeviceName = DeviceName(),
            Site       = _deviceOptions.Site ?? "",
            Line       = _monitoringOptions.Line,
            Silo       = _monitoringOptions.Silo,
            PlcConnected = plcConnected,
            Equipments = equipments,
            Valves     = valves,
            Alarms     = BuildAlarms(plcConnected, equipments, valves),
            TsUtc      = DateTime.UtcNow,
        };
    }

    // Inverted DF logic: DF=false → fault, DF=true → OK
    private static string ResolveDigitalState(bool? rm, bool? df)
    {
        if (df == false) return "fault";        // fault takes priority
        if (rm == true)  return "running";
        if (rm == false) return "stopped";
        return "unknown";
    }

    private static (string state, string positionState, string displayLabel) ResolveValveState(bool? open, bool? closed, double? pct)
    {
        // Valve state rules:
        // closedLimit (DBX19.3) = Fin de course fermé
        // openLimit (DBX19.4) = Fin de course ouvert
        // openingPercent (DBD20) = percentage ouverture

        if (closed == true && open == true)
        {
            // Both limits active => inconsistent/unknown
            return ("unknown", "unknown", "Inconnu");
        }
        else if (closed == true && open == false)
        {
            // Closed limit active => fully closed
            return ("stopped", "closed", "Fermée");
        }
        else if (closed == false && open == true)
        {
            // Open limit active => fully open
            return ("running", "open", "Ouverte");
        }
        else if (closed == false && open == false)
        {
            // Neither limit active => check percentage
            if (pct.HasValue && pct.Value > 0)
            {
                var pctStr = Math.Round(pct.Value, 1).ToString("F1");
                return ("running", "partial", $"Partielle {pctStr}%");
            }
            else
            {
                // No percentage or 0% => moving or unknown
                return ("unknown", "moving", "En mouvement");
            }
        }

        return ("unknown", "unknown", "Inconnu");
    }

    private static List<AlarmDto> BuildAlarms(
        bool plcConnected,
        List<EquipmentStatusDto> equipments,
        List<ValveStatusDto> valves)
    {
        var alarms = new List<AlarmDto>();
        var ts = DateTime.UtcNow;

        if (!plcConnected)
        {
            alarms.Add(new AlarmDto
            {
                Id       = $"plc-disconnect-{ts:yyyyMMddHHmmss}",
                Severity = "warning",
                Message  = "PLC deconnecte - donnees indisponibles",
                TimestampUtc = ts,
            });
        }

        foreach (var eq in equipments.Where(e => e.State == "fault"))
        {
            alarms.Add(new AlarmDto
            {
                Id          = $"fault-{eq.Id}-{ts:yyyyMMddHHmmss}",
                Severity    = "critical",
                EquipmentId = eq.Id,
                Message     = $"{eq.Name} en defaut",
                TimestampUtc = ts,
            });
        }

        foreach (var v in valves)
        {
            if (v.OpenLimit == true && v.ClosedLimit == true)
            {
                alarms.Add(new AlarmDto
                {
                    Id          = $"valve-conflict-{v.Id}-{ts:yyyyMMddHHmmss}",
                    Severity    = "warning",
                    EquipmentId = v.Id,
                    Message     = $"{v.Name} - conflit fin de course (ouvert ET ferme)",
                    TimestampUtc = ts,
                });
            }
            else if (v.OpenLimit == false && v.ClosedLimit == false && !v.OpeningPercent.HasValue)
            {
                alarms.Add(new AlarmDto
                {
                    Id          = $"valve-indet-{v.Id}-{ts:yyyyMMddHHmmss}",
                    Severity    = "warning",
                    EquipmentId = v.Id,
                    Message     = $"{v.Name} - position indeterminee",
                    TimestampUtc = ts,
                });
            }
        }

        return alarms;
    }

    private void LogStateChange(string key, string state)
    {
        var prev = _lastStates.GetValueOrDefault(key);
        if (prev == state) return;
        _lastStates[key] = state;
        _log.LogInformation("{Key} state: {Prev} -> {Next}", key, prev ?? "none", state);
    }

    private void LogPlcConnectivity(bool connected)
    {
        if (_lastLoggedPlcConnected == connected) return;
        _lastLoggedPlcConnected = connected;
        if (connected)
            _log.LogInformation("PLC monitoring connexion retablie.");
        else
            _log.LogWarning("PLC monitoring connexion perdue.");
    }

    private string DeviceName() =>
        string.IsNullOrWhiteSpace(_deviceOptions.Name)
            ? DeviceIdentity.GetOrCreateDeviceName()
            : _deviceOptions.Name!.Trim();

    private static string ToSlugId(string key) => IdSlugMap.TryGetValue(key, out var slug)
        ? slug
        : key.ToLowerInvariant().Replace("_", "-");
}
