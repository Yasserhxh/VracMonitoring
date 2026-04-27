using Microsoft.Extensions.Options;
using VracLoadingExe.Hubs;
using VracLoadingExe.Models;
using VracLoadingExe.Options;
using VracLoadingExe.Services;
using VracLoadingExe.Workers;

namespace VracLoadingExe;

public class Program
{
    public static async Task Main(string[] args)
    {
        var builder = WebApplication.CreateBuilder(args);

        builder.Logging.ClearProviders();
        builder.Logging.AddSimpleConsole(options =>
        {
            options.TimestampFormat = "HH:mm:ss ";
            options.SingleLine = true;
        });

        builder.Services.Configure<AppOptions>(builder.Configuration.GetSection("App"));
        builder.Services.Configure<PlcOptions>(builder.Configuration.GetSection("Plc"));
        builder.Services.Configure<DeviceOptions>(builder.Configuration.GetSection("Device"));
        builder.Services.Configure<PlcMonitoringOptions>(builder.Configuration.GetSection("PlcMonitoring"));

        builder.Services.AddSignalR();

        builder.Services.AddSingleton<PlcConnectionService>();
        builder.Services.AddSingleton<MonitoringContext>();
        builder.Services.AddHostedService<PlcMonitoringWorker>();

        var app = builder.Build();

        app.UseDefaultFiles();

        // Serve static assets; force index.html to revalidate on every request
        // so a normal browser refresh always gets the latest bundle references after a redeploy.
        app.UseStaticFiles(new StaticFileOptions
        {
            OnPrepareResponse = ctx =>
            {
                if (ctx.File.Name.Equals("index.html", StringComparison.OrdinalIgnoreCase))
                {
                    ctx.Context.Response.Headers["Cache-Control"] = "no-cache, no-store, must-revalidate";
                    ctx.Context.Response.Headers["Pragma"] = "no-cache";
                }
            }
        });

        app.MapHub<MonitoringHub>("/hubs/monitoring");

        app.MapGet("/api/monitoring/silo-3", (MonitoringContext ctx) =>
            Results.Json(ctx.GetLatest()));

        app.MapGet("/api/health", (PlcConnectionService plc) =>
            Results.Json(new
            {
                status = "ok",
                plcConnected = plc.IsConnected,
                tsUtc = DateTime.UtcNow,
            }));

        app.MapGet("/api/version", () =>
            Results.Json(new
            {
                version = "v1",
                buildDate = System.IO.File.GetLastWriteTimeUtc(
                    typeof(Program).Assembly.Location).ToString("O"),
                timestamp = DateTime.UtcNow,
            }));

        app.MapGet("/device-id", () =>
            Results.Json(new
            {
                deviceId = DeviceIdentity.GetOrCreateDeviceId(),
                filePath = DeviceIdentity.GetDeviceIdPath(),
                timestampUtc = DateTimeOffset.UtcNow,
            }));

        app.MapFallbackToFile("index.html");

        var appOptions = app.Services.GetRequiredService<IOptions<AppOptions>>().Value;
        app.Urls.Clear();
        app.Urls.Add($"http://localhost:{appOptions.HttpPort}");

        await app.RunAsync();
    }
}
