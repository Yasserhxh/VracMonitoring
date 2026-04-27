namespace VracLoadingExe.Options;

public sealed class PlcOptions
{
    public string Ip { get; set; } = "";
    public short Rack { get; set; }
    public short Slot { get; set; } = 3;
}
