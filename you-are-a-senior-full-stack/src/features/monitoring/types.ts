export type EquipmentState = 'running' | 'fault' | 'stopped' | 'unknown'
export type EquipmentType = 'valve' | 'fan' | 'filter' | 'sensor' | 'silo' | 'conveyor' | 'scale'
export type AlarmSeverity = 'info' | 'warning' | 'critical'
export type BadgeTone = 'success' | 'danger' | 'warning' | 'muted' | 'info'

export interface EquipmentStatus {
  id: string
  code: string
  name: string
  type: EquipmentType
  state: EquipmentState
  rm?: boolean
  df?: boolean
  fault?: boolean
  value?: number | string | boolean
  unit?: string
  lastChangedUtc?: string
}

export interface ValveStatus extends EquipmentStatus {
  openLimit?: boolean
  closedLimit?: boolean
  openingPercent?: number
  positionState?: string
  displayLabel?: string
}

export interface MonitoringAlarm {
  id: string
  severity: AlarmSeverity
  message: string
  equipmentId?: string
  timestampUtc: string
}

export interface SiloMonitoringSnapshot {
  deviceId: string
  deviceName: string
  site: string
  line: string
  silo: string
  plcConnected: boolean
  testMode: boolean
  equipments: EquipmentStatus[]
  valves: ValveStatus[]
  alarms: MonitoringAlarm[]
  tsUtc: string
}

export const EQUIPMENT_STATE_META: Record<EquipmentState, { label: string; tone: BadgeTone }> = {
  running: { label: 'Marche', tone: 'success' },
  fault:   { label: 'Defaut', tone: 'danger' },
  stopped: { label: 'Arret', tone: 'muted' },
  unknown: { label: 'Inconnu', tone: 'warning' },
}

export const ALARM_SEVERITY_META: Record<AlarmSeverity, { label: string; tone: BadgeTone }> = {
  info:     { label: 'Info', tone: 'info' },
  warning:  { label: 'Alerte', tone: 'warning' },
  critical: { label: 'Critique', tone: 'danger' },
}
