namespace VracLoadingExe.Options;

public sealed class AppOptions
{
    public int HttpPort { get; set; } = 5005;
    public int PlcPollIntervalMs { get; set; } = 200;
}
