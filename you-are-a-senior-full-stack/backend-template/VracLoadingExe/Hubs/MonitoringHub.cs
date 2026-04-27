using Microsoft.AspNetCore.SignalR;
using VracLoadingExe.Models;

namespace VracLoadingExe.Hubs;

public sealed class MonitoringHub : Hub
{
    private readonly MonitoringContext _ctx;

    public MonitoringHub(MonitoringContext ctx)
    {
        _ctx = ctx;
    }

    public override async Task OnConnectedAsync()
    {
        await Clients.Caller.SendAsync("ReceiveSiloMonitoring", _ctx.GetLatest());
        await base.OnConnectedAsync();
    }
}
