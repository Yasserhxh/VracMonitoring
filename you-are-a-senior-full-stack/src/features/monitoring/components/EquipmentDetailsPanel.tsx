import {
  EQUIPMENT_STATE_META,
  type EquipmentStatus,
  type SiloMonitoringSnapshot,
} from '../types'
import { StateBadge } from './StateBadge'

interface EquipmentDetailsPanelProps {
  equipment?: EquipmentStatus
  snapshot: SiloMonitoringSnapshot
}

const detailsFormatter = new Intl.DateTimeFormat('fr-MA', {
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  month: '2-digit',
  second: '2-digit',
  year: 'numeric',
})

function formatValue(value?: number | string | boolean, unit?: string): string {
  if (typeof value === 'number') {
    return `${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 }).format(value)}${unit ? ` ${unit}` : ''}`
  }
  if (typeof value === 'boolean') return value ? 'Actif' : 'Inactif'
  if (typeof value === 'string' && value.length > 0) return unit ? `${value} ${unit}` : value
  return '--'
}

export function EquipmentDetailsPanel({ equipment, snapshot }: EquipmentDetailsPanelProps) {
  const relatedAlarms = equipment
    ? snapshot.alarms.filter((alarm) => alarm.equipmentId === equipment.id)
    : snapshot.alarms.slice(0, 3)

  const relatedValve = equipment
    ? snapshot.valves.find((v) => v.id === equipment.id)
    : undefined

  return (
    <aside className="kt-card details-panel">
      <div className="details-panel__header">
        <div>
          <p className="panel-card__eyebrow">
            {equipment ? 'Equipement selectionne' : 'Details ligne'}
          </p>
          <h3 className="panel-card__title">
            {equipment ? equipment.name : `${snapshot.silo} / ${snapshot.line}`}
          </h3>
        </div>
        {equipment ? (
          <StateBadge
            label={EQUIPMENT_STATE_META[equipment.state].label}
            tone={EQUIPMENT_STATE_META[equipment.state].tone}
            pulse={equipment.state === 'running'}
            blink={equipment.state === 'fault'}
          />
        ) : (
          <StateBadge
            label={snapshot.plcConnected ? 'PLC en ligne' : 'PLC HORS LIGNE'}
            tone={snapshot.plcConnected ? 'success' : 'danger'}
            blink={!snapshot.plcConnected}
          />
        )}
      </div>

      <div className="details-stack">
        {equipment ? (
          <>
            {equipment.code ? (
              <div className="details-stat">
                <span className="details-stat__label">Code API</span>
                <strong>{equipment.code}</strong>
              </div>
            ) : null}
            <div className="details-stat">
              <span className="details-stat__label">Type</span>
              <strong>{equipment.type}</strong>
            </div>
            {relatedValve ? (
              <>
                <div className="details-stat">
                  <span className="details-stat__label">Ouverture</span>
                  <strong>
                    {relatedValve.openingPercent !== undefined
                      ? `${relatedValve.openingPercent.toFixed(1)} %`
                      : '--'}
                  </strong>
                </div>
                <div className="details-stat">
                  <span className="details-stat__label">Position</span>
                  <strong>{relatedValve.displayLabel}</strong>
                </div>
              </>
            ) : (
              <>
                <div className="details-stat">
                  <span className="details-stat__label">Retour Marche (RM)</span>
                  <strong>{equipment.rm === undefined ? '--' : equipment.rm ? 'Oui' : 'Non'}</strong>
                </div>
                <div className="details-stat">
                  <span className="details-stat__label">Defaut (DF inv.)</span>
                  <StateBadge
                    label={equipment.fault ? 'DEFAUT' : 'OK'}
                    tone={equipment.fault ? 'danger' : 'success'}
                    blink={equipment.fault === true}
                  />
                </div>
              </>
            )}
            <div className="details-stat">
              <span className="details-stat__label">Dernier changement</span>
              <strong>
                {equipment.lastChangedUtc
                  ? detailsFormatter.format(new Date(equipment.lastChangedUtc))
                  : '--'}
              </strong>
            </div>
          </>
        ) : (
          <>
            <div className="details-stat">
              <span className="details-stat__label">Equipement</span>
              <strong>{snapshot.deviceName || '--'}</strong>
            </div>
            <div className="details-stat">
              <span className="details-stat__label">Site</span>
              <strong>{snapshot.site || '--'}</strong>
            </div>
            <div className="details-stat">
              <span className="details-stat__label">Horodatage</span>
              <strong>{detailsFormatter.format(new Date(snapshot.tsUtc))}</strong>
            </div>
          </>
        )}
      </div>

      <div className="details-panel__section">
        <p className="details-panel__section-title">Alarmes liees</p>
        {relatedAlarms.length === 0 ? (
          <div className="panel-empty">Aucune alarme active pour cette selection.</div>
        ) : (
          <div className="details-alarm-list">
            {relatedAlarms.map((alarm) => (
              <div key={alarm.id} className="details-alarm-list__item">
                <StateBadge
                  label={alarm.severity}
                  tone={
                    alarm.severity === 'critical'
                      ? 'danger'
                      : alarm.severity === 'warning'
                        ? 'warning'
                        : 'info'
                  }
                />
                <p>{alarm.message}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="details-panel__section">
        <p className="details-panel__section-title">Resume ligne</p>
        <div className="details-summary">
          <div>
            <span className="details-summary__label">Mode test</span>
            <strong>{snapshot.testMode ? 'Actif' : 'Normal'}</strong>
          </div>
          <div>
            <span className="details-summary__label">PLC</span>
            <strong>{snapshot.plcConnected ? 'Connecte' : 'Hors ligne'}</strong>
          </div>
          <div>
            <span className="details-summary__label">Alarmes</span>
            <strong>{snapshot.alarms.length}</strong>
          </div>
        </div>
      </div>
    </aside>
  )
}
