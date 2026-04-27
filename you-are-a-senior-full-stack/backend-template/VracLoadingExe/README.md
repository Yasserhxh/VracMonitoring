# VracLoadingExe Monitoring Template

This folder is a drop-in backend template that extends your current local bridge with:

- `PlcMonitoring` config section
- strongly typed monitoring options
- monitoring DTOs compatible with the React dashboard
- `MonitoringContext` singleton
- `PlcMonitoringWorker` polling every configured interval
- `GET /api/monitoring/silo-3`
- Azure SignalR publish method `ReceiveSiloMonitoring`
- safe PLC reconnect behavior
- test-mode simulation for equipment states and silo values

Notes:

- `SignalR:ConnectionString` is intentionally left blank in `appsettings.json`. Put it in environment variables, user-secrets, or your secure deployment config.
- The project keeps the existing `ReceiveVrac1Loading` path and adds `SignalR:MonitoringMethodName`.
- `PlcService` includes `ReadBoolAsync`, `ReadIntAsync`, and `ReadRealAsync`.
- The worker returns clean JSON shaped for the React dashboard.

Recommended next step:

1. Copy these files into your actual EXE project.
2. Merge the new service registrations and endpoint into your existing `Program.cs`.
3. Move the real SignalR connection string to secure config instead of `appsettings.json`.
