import { HubConnectionBuilder, LogLevel, type HubConnection } from '@microsoft/signalr'
import type { SiloMonitoringSnapshot } from './types'

export type SignalRConnectionState =
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'disconnected'

interface MonitoringSignalRClientOptions {
  onSnapshot: (snapshot: SiloMonitoringSnapshot) => void
  onStatusChange?: (status: SignalRConnectionState) => void
  onError?: (message: string) => void
}

export function createMonitoringSignalRClient({
  onSnapshot,
  onStatusChange,
  onError,
}: MonitoringSignalRClientOptions) {
  let connection: HubConnection | null = null

  return {
    async start(): Promise<boolean> {
      onStatusChange?.('connecting')

      connection = new HubConnectionBuilder()
        .withUrl('/hubs/monitoring')
        .withAutomaticReconnect()
        .configureLogging(LogLevel.Warning)
        .build()

      connection.on('ReceiveSiloMonitoring', (snapshot: SiloMonitoringSnapshot) => {
        onSnapshot(snapshot)
      })

      connection.onreconnecting(() => onStatusChange?.('reconnecting'))
      connection.onreconnected(() => onStatusChange?.('connected'))
      connection.onclose((error) => {
        onStatusChange?.('disconnected')
        if (error) onError?.(`SignalR closed: ${error.message}`)
      })

      try {
        await connection.start()
        onStatusChange?.('connected')
        return true
      } catch (error) {
        onStatusChange?.('disconnected')
        onError?.(error instanceof Error ? error.message : 'SignalR connection failed')
        return false
      }
    },

    async stop(): Promise<void> {
      const c = connection
      connection = null
      await c?.stop()
    },
  }
}
