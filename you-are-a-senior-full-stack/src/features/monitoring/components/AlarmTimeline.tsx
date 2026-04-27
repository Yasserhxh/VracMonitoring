import {
  ALARM_SEVERITY_META,
  type EquipmentStatus,
  type MonitoringAlarm,
} from '../types'
import { StateBadge } from './StateBadge'

interface AlarmTimelineProps {
  alarms: MonitoringAlarm[]
  equipments: EquipmentStatus[]
  onSelectEquipment?: (equipmentId: string) => void
}

const timestampFormatter = new Intl.DateTimeFormat('fr-MA', {
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  month: '2-digit',
  second: '2-digit',
  year: 'numeric',
})

function formatTimestamp(timestampUtc: string): string {
  return timestampFormatter.format(new Date(timestampUtc))
}

function dedupeTimeline(alarms: MonitoringAlarm[]): MonitoringAlarm[] {
  const seen = new Set<string>()

  return alarms.filter((alarm) => {
    const key = `${alarm.severity}:${alarm.equipmentId ?? 'global'}:${alarm.message}`
    if (seen.has(key)) {
      return false
    }

    seen.add(key)
    return true
  })
}

export function AlarmTimeline({
  alarms,
  equipments,
  onSelectEquipment,
}: AlarmTimelineProps) {
  const equipmentNameLookup = new Map(
    equipments.map((equipment) => [equipment.id, equipment.name]),
  )
  const visibleAlarms = dedupeTimeline(alarms).slice(0, 5)
  const hiddenCount = Math.max(alarms.length - visibleAlarms.length, 0)

  return (
    <section className="kt-card panel-card">
      <div className="panel-card__header">
        <div>
          <p className="panel-card__eyebrow">Panneau alarmes et evenements</p>
          <h3 className="panel-card__title">Chronologie</h3>
        </div>
        <StateBadge
          label={`${alarms.length} events`}
          tone={alarms.some((alarm) => alarm.severity === 'critical') ? 'danger' : 'info'}
          blink={alarms.some((alarm) => alarm.severity === 'critical')}
        />
      </div>

      {visibleAlarms.length === 0 ? (
        <div className="panel-empty">Aucune alarme detectee sur la ligne.</div>
      ) : (
        <div className="alarm-list" role="list">
          {visibleAlarms.map((alarm) => {
            const severityMeta = ALARM_SEVERITY_META[alarm.severity]
            const equipmentName = alarm.equipmentId
              ? equipmentNameLookup.get(alarm.equipmentId) ?? alarm.equipmentId
              : 'Global'

            return (
              <article key={alarm.id} className="alarm-list__item" role="listitem">
                <div className="alarm-list__meta">
                  <StateBadge label={severityMeta.label} tone={severityMeta.tone} />
                  <span className="alarm-list__timestamp">
                    {formatTimestamp(alarm.timestampUtc)}
                  </span>
                </div>

                <div className="alarm-list__content">
                  <div>
                    <p className="alarm-list__equipment">{equipmentName}</p>
                    <p className="alarm-list__message">{alarm.message}</p>
                  </div>

                  {alarm.equipmentId ? (
                    <button
                      type="button"
                      className="alarm-list__action"
                      onClick={() => onSelectEquipment?.(alarm.equipmentId!)}
                    >
                      Voir
                    </button>
                  ) : null}
                </div>
              </article>
            )
          })}

          {hiddenCount > 0 ? (
            <div className="alarm-list__more">
              {hiddenCount} evenements supplementaires masques.
            </div>
          ) : null}
        </div>
      )}
    </section>
  )
}
