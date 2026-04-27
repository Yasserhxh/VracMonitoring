using System.Text.RegularExpressions;

namespace VracLoadingExe.Services;

internal static partial class PlcAddressParser
{
    [GeneratedRegex(@"^DBX(?<byte>\d+)\.(?<bit>[0-7])$", RegexOptions.IgnoreCase)]
    private static partial Regex BoolRegex();

    [GeneratedRegex(@"^DB[DW](?<byte>\d+)$", RegexOptions.IgnoreCase)]
    private static partial Regex NumericRegex();

    public static (int byteIndex, int bitIndex) ParseBool(string address)
    {
        var match = BoolRegex().Match(address);
        if (!match.Success)
        {
            throw new FormatException($"Invalid bool PLC address '{address}'. Expected DBX<byte>.<bit>.");
        }

        return (
            int.Parse(match.Groups["byte"].Value),
            int.Parse(match.Groups["bit"].Value));
    }

    public static int ParseStartByte(string address)
    {
        var match = NumericRegex().Match(address);
        if (!match.Success)
        {
            throw new FormatException($"Invalid numeric PLC address '{address}'. Expected DBW<byte> or DBD<byte>.");
        }

        return int.Parse(match.Groups["byte"].Value);
    }
}
