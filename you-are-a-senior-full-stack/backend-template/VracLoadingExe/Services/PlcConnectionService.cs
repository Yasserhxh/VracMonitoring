using Microsoft.Extensions.Options;
using S7.Net;
using S7.Net.Types;
using VracLoadingExe.Options;

namespace VracLoadingExe.Services;

public sealed class PlcConnectionService : IAsyncDisposable
{
    private readonly ILogger<PlcConnectionService> _log;
    private readonly PlcOptions _opt;
    private readonly Plc _plc;
    private readonly SemaphoreSlim _sync = new(1, 1);
    private bool _lastConnected;

    public PlcConnectionService(ILogger<PlcConnectionService> log, IOptions<PlcOptions> opt)
    {
        _log = log;
        _opt = opt.Value;
        _plc = new Plc(CpuType.S7400, _opt.Ip, _opt.Rack, _opt.Slot);
    }

    public bool IsConnected => _plc.IsConnected;

    private void EnsureConnected()
    {
        if (_plc.IsConnected) return;
        try { _plc.Close(); } catch { /* ignore close errors */ }

        // Open with a tight timeout so a pulled cable fails fast instead of
        // blocking the poll cycle for 30+ seconds waiting on OS TCP keepalive.
        using var cts = new CancellationTokenSource(TimeSpan.FromSeconds(3));
        var openTask = Task.Run(() => _plc.Open(), cts.Token);
        if (!openTask.Wait(TimeSpan.FromSeconds(3)))
        {
            try { _plc.Close(); } catch { /* ignore */ }
            throw new TimeoutException($"PLC connection timeout ({_opt.Ip})");
        }
        if (openTask.Exception is not null)
            throw openTask.Exception.InnerException ?? openTask.Exception;
    }

    public async Task<bool?> ReadBoolAsync(int db, string address, CancellationToken ct)
    {
        await _sync.WaitAsync(ct);
        try
        {
            EnsureConnected();
            var (byteIndex, bitIndex) = PlcAddressParser.ParseBool(address);
            var bytes = _plc.ReadBytes(DataType.DataBlock, db, byteIndex, 1);
            var result = ((bytes[0] >> bitIndex) & 1) == 1;
            LogConnected();
            return result;
        }
        catch (Exception ex)
        {
            LogDisconnected(ex);
            return null;
        }
        finally
        {
            _sync.Release();
        }
    }

    public async Task<double?> ReadRealAsync(int db, string address, CancellationToken ct)
    {
        await _sync.WaitAsync(ct);
        try
        {
            EnsureConnected();
            var startByte = PlcAddressParser.ParseStartByte(address);
            var bytes = _plc.ReadBytes(DataType.DataBlock, db, startByte, 4);
            var result = (double)Real.FromByteArray(bytes);
            LogConnected();
            return result;
        }
        catch (Exception ex)
        {
            LogDisconnected(ex);
            return null;
        }
        finally
        {
            _sync.Release();
        }
    }

    private void LogConnected()
    {
        if (_lastConnected) return;
        _lastConnected = true;
        _log.LogInformation("PLC connected: {Ip} Rack={Rack} Slot={Slot}", _opt.Ip, _opt.Rack, _opt.Slot);
    }

    private void LogDisconnected(Exception ex)
    {
        if (!_lastConnected) return;
        _lastConnected = false;
        _log.LogWarning("PLC disconnected: {Message}", ex.Message);
    }

    public async ValueTask DisposeAsync()
    {
        await _sync.WaitAsync();
        try
        {
            if (_plc.IsConnected) _plc.Close();
        }
        finally
        {
            _sync.Release();
            _sync.Dispose();
        }
    }
}
