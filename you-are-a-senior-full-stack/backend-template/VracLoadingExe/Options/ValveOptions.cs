namespace VracLoadingExe.Options;

public sealed class ValveOptions
{
    public string Name { get; set; } = "";
    public string ClosedLimit { get; set; } = "";
    public string OpenLimit { get; set; } = "";
    /// <summary>REAL address e.g. DBD20</summary>
    public string OpeningPercent { get; set; } = "";
}
