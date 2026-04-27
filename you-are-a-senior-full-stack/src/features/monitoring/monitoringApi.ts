import type { SiloMonitoringSnapshot } from './types'

export async function fetchMonitoringSnapshot(signal?: AbortSignal): Promise<SiloMonitoringSnapshot> {
  const response = await fetch('/api/monitoring/silo-3', {
    headers: { Accept: 'application/json' },
    signal,
  })

  if (!response.ok) {
    throw new Error(`Monitoring endpoint returned ${response.status}`)
  }

  return response.json() as Promise<SiloMonitoringSnapshot>
}

export async function setMonitoringMode(testMode: boolean): Promise<void> {
  const res = await fetch('/api/monitoring/mode', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ testMode }),
  })
  if (!res.ok) throw new Error(`mode switch failed: ${res.status}`)
}
