namespace VracLoadingExe;

public static class DeviceIdentity
{
    private static readonly string DeviceIdFile;
    private static readonly string DeviceNameFile;
    private static string? _cachedDeviceId;
    private static string? _cachedDeviceName;

    static DeviceIdentity()
    {
        var baseDirectory = AppContext.BaseDirectory;
        DeviceIdFile = Path.Combine(baseDirectory, "device.id.txt");
        DeviceNameFile = Path.Combine(baseDirectory, "device.name.txt");
    }

    public static string GetOrCreateDeviceId()
    {
        if (_cachedDeviceId is not null)
        {
            return _cachedDeviceId;
        }

        if (File.Exists(DeviceIdFile))
        {
            var existing = File.ReadAllText(DeviceIdFile).Trim();
            if (!string.IsNullOrWhiteSpace(existing))
            {
                _cachedDeviceId = existing;
                return existing;
            }
        }

        var newId = Guid.NewGuid().ToString();
        File.WriteAllText(DeviceIdFile, newId);
        _cachedDeviceId = newId;
        return newId;
    }

    public static string GetOrCreateDeviceName()
    {
        if (_cachedDeviceName is not null)
        {
            return _cachedDeviceName;
        }

        if (File.Exists(DeviceNameFile))
        {
            var existing = File.ReadAllText(DeviceNameFile).Trim();
            if (!string.IsNullOrWhiteSpace(existing))
            {
                _cachedDeviceName = existing;
                return existing;
            }
        }

        const string defaultName = "LIGNE-VRAC-03";
        File.WriteAllText(DeviceNameFile, defaultName);
        _cachedDeviceName = defaultName;
        return defaultName;
    }

    public static string GetDeviceIdPath() => DeviceIdFile;
    public static string GetDeviceNamePath() => DeviceNameFile;
}
