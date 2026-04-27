import { startTransition, useEffect, useEffectEvent, useRef, useState } from 'react'
import '../monitoring.css'
import { fetchMonitoringSnapshot } from '../monitoringApi'
import { createMonitoringSignalRClient, type SignalRConnectionState } from '../signalRClient'
import { EQUIPMENT_STATE_META, type EquipmentStatus, type SiloMonitoringSnapshot } from '../types'
import { AlarmTimeline } from '../components/AlarmTimeline'
import { EquipmentDetailsPanel } from '../components/EquipmentDetailsPanel'
import { KpiCard } from '../components/KpiCard'
import { SiloProcessDiagram } from '../components/SiloProcessDiagram'
import { StateBadge } from '../components/StateBadge'

const emptySnapshot = (): SiloMonitoringSnapshot => ({
  deviceId: '',
  deviceName: '',
  site: '',
  line: '',
  silo: '',
  plcConnected: false,
  testMode: false,
  equipments: [],
  valves: [],
  alarms: [],
  tsUtc: new Date().toISOString(),
})

type TransportMode = 'polling' | SignalRConnectionState

function formatTransport(mode: TransportMode): { label: string; tone: 'success' | 'warning' | 'danger' | 'info' | 'muted' } {
  switch (mode) {
    case 'connected':    return { label: 'SignalR', tone: 'success' }
    case 'connecting':   return { label: 'Connexion...', tone: 'info' }
    case 'reconnecting': return { label: 'Reconnexion', tone: 'warning' }
    case 'disconnected': return { label: 'Deconnecte', tone: 'danger' }
    default:             return { label: 'Polling', tone: 'info' }
  }
}

function findEquipment(snapshot: SiloMonitoringSnapshot, id: string): EquipmentStatus | undefined {
  return snapshot.equipments.find((e) => e.id === id)
}

export function SiloMonitoringPage() {
  const [snapshot, setSnapshot]         = useState<SiloMonitoringSnapshot>(emptySnapshot)
  const [selectedEquipmentId, setSelectedEquipmentId] = useState<string | null>(null)
  const [transportMode, setTransportMode] = useState<TransportMode>('polling')
  const [bootstrapping, setBootstrapping] = useState(true)
  // Dismiss timestamp — popup suppressed until this time passes
  const [dismissedUntil, setDismissedUntil] = useState(0)

  const handleSnapshot = useEffectEvent((next: SiloMonitoringSnapshot) => {
    startTransition(() => {
      setSnapshot(next)
      setBootstrapping(false)
    })
  })

  useEffect(() => {
    let active = true
    const controller = new AbortController()

    const poll = async () => {
      try {
        const next = await fetchMonitoringSnapshot(controller.signal)
        if (active) handleSnapshot(next)
      } catch {
        // ignore — SignalR or next poll will recover
      }
    }

    void poll()
    const pollTimer = window.setInterval(() => void poll(), 5000)

    const client = createMonitoringSignalRClient({
      onSnapshot: handleSnapshot,
      onStatusChange: (s) => { if (active) setTransportMode(s) },
    })
    void client.start()

    return () => {
      active = false
      controller.abort()
      window.clearInterval(pollTimer)
      void client.stop()
    }
  }, [])

  // Reset popup dismissal when PLC reconnects so it can fire again on next disconnect
  const prevPlcRef = useRef(false)
  useEffect(() => {
    if (!prevPlcRef.current && snapshot.plcConnected) {
      setDismissedUntil(0)
    }
    prevPlcRef.current = snapshot.plcConnected
  }, [snapshot.plcConnected])

  const hasData = snapshot.deviceId !== ''
  const showPlcPopup = hasData && !snapshot.plcConnected && Date.now() > dismissedUntil

  const liveMode = formatTransport(transportMode)
  const hasCriticalAlarm = snapshot.alarms.some((a) => a.severity === 'critical')

  const suppressor  = findEquipment(snapshot, 'suppressor-h16-1')
  const aeroglide1  = findEquipment(snapshot, 'aeroglide-h80')
  const aeroglide2  = findEquipment(snapshot, 'aeroglide-h92')
  const filterFan   = findEquipment(snapshot, 'filter-fan-h60')
  const filterSas   = findEquipment(snapshot, 'filter-sas-h61')
  const valve       = snapshot.valves.find((v) => v.id === 'regulating-valve-h801')

  const selectedEquipment =
    snapshot.equipments.find((e) => e.id === selectedEquipmentId) ??
    snapshot.valves.find((v) => v.id === selectedEquipmentId) ??
    undefined

  return (
    <div className="monitoring-page">

      {/* ── PLC offline popup ─────────────────────────────── */}
      {showPlcPopup && (
        <div className="plc-offline-backdrop" role="presentation">
          <div
            className="plc-offline-popup"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="plc-popup-title"
          >
            <div className="plc-offline-popup__icon" aria-hidden="true">⚠</div>
            <h2 id="plc-popup-title" className="plc-offline-popup__title">
              PLC Hors Ligne
            </h2>
            <p className="plc-offline-popup__message">
              La connexion avec l'automate Siemens S7 a été perdue.
              <br />
              Les données affichées ne sont plus en temps réel.
            </p>
            <div className="plc-offline-popup__meta">
              <StateBadge label="PLC déconnecté" tone="danger" blink />
            </div>
            <button
              type="button"
              className="plc-offline-popup__close"
              onClick={() => setDismissedUntil(Date.now() + 60_000)}
            >
              Fermer
            </button>
          </div>
        </div>
      )}

      {/* ── Header ───────────────────────────────────────── */}
      <section className="kt-card hero-panel">
        <div>
          <p className="hero-panel__eyebrow">Tableau de bord SCADA — Temps réel</p>
          <h2 className="hero-panel__title">
            {snapshot.deviceName || 'Silo / Ligne Vrac'}
          </h2>
          <p className="hero-panel__description">
            Vue synoptique de la ligne : suppresseur, vanne régulatrice,
            aéroglissières, filtre, manche télescopique.
          </p>
        </div>
        <div className="hero-panel__meta">
          <StateBadge
            label={liveMode.label}
            tone={liveMode.tone}
            pulse={transportMode === 'connected'}
            blink={transportMode === 'disconnected'}
          />
          <StateBadge
            label={bootstrapping ? 'Initialisation' : 'Temps réel'}
            tone={bootstrapping ? 'warning' : 'success'}
            pulse={!bootstrapping}
          />
        </div>
      </section>

      {/* ── Toolbar ──────────────────────────────────────── */}
      <section className="kt-card toolbar-panel">
        <div className="toolbar-panel__group">
          <div className="toolbar-pill">
            <span className="toolbar-pill__label">Equipement</span>
            <strong>{snapshot.deviceName || '--'}</strong>
          </div>
          <div className="toolbar-pill">
            <span className="toolbar-pill__label">Site</span>
            <strong>{snapshot.site || '--'}</strong>
          </div>
          <div className="toolbar-pill">
            <span className="toolbar-pill__label">Snapshot</span>
            <strong>{new Date(snapshot.tsUtc).toLocaleTimeString('fr-MA')}</strong>
          </div>
        </div>
        <div className="toolbar-panel__group">
          <StateBadge
            label={snapshot.plcConnected ? 'PLC connecté' : 'PLC HORS LIGNE'}
            tone={snapshot.plcConnected ? 'success' : 'danger'}
            pulse={snapshot.plcConnected}
            blink={!snapshot.plcConnected}
          />
        </div>
      </section>

      {/* ── KPI grid ─────────────────────────────────────── */}
      <section className="kpi-grid">
        <KpiCard
          title="Suppresseur H16-1"
          value={suppressor ? EQUIPMENT_STATE_META[suppressor.state].label : '--'}
          badgeLabel={EQUIPMENT_STATE_META[suppressor?.state ?? 'unknown'].label}
          badgeTone={EQUIPMENT_STATE_META[suppressor?.state ?? 'unknown'].tone}
          pulseBadge={suppressor?.state === 'running'}
          blinkBadge={suppressor?.state === 'fault'}
          subtitle="Aération base silo"
        />
        <KpiCard
          title="Vanne H801"
          value={valve?.openingPercent !== undefined ? `${valve.openingPercent.toFixed(1)} %` : '--'}
          badgeLabel={EQUIPMENT_STATE_META[valve?.state ?? 'unknown'].label}
          badgeTone={EQUIPMENT_STATE_META[valve?.state ?? 'unknown'].tone}
          pulseBadge={valve?.state === 'running'}
          blinkBadge={valve?.state === 'fault'}
          subtitle={valve?.displayLabel ?? 'Ouverture vanne'}
        />
        <KpiCard
          title="Aéroglissière H80"
          value={aeroglide1 ? EQUIPMENT_STATE_META[aeroglide1.state].label : '--'}
          badgeLabel={EQUIPMENT_STATE_META[aeroglide1?.state ?? 'unknown'].label}
          badgeTone={EQUIPMENT_STATE_META[aeroglide1?.state ?? 'unknown'].tone}
          pulseBadge={aeroglide1?.state === 'running'}
          blinkBadge={aeroglide1?.state === 'fault'}
          subtitle="Première aéroglissière"
        />
        <KpiCard
          title="Aéroglissière H92"
          value={aeroglide2 ? EQUIPMENT_STATE_META[aeroglide2.state].label : '--'}
          badgeLabel={EQUIPMENT_STATE_META[aeroglide2?.state ?? 'unknown'].label}
          badgeTone={EQUIPMENT_STATE_META[aeroglide2?.state ?? 'unknown'].tone}
          pulseBadge={aeroglide2?.state === 'running'}
          blinkBadge={aeroglide2?.state === 'fault'}
          subtitle="Deuxième aéroglissière"
        />
        <KpiCard
          title="Ventilateur H60"
          value={filterFan ? EQUIPMENT_STATE_META[filterFan.state].label : '--'}
          badgeLabel={EQUIPMENT_STATE_META[filterFan?.state ?? 'unknown'].label}
          badgeTone={EQUIPMENT_STATE_META[filterFan?.state ?? 'unknown'].tone}
          pulseBadge={filterFan?.state === 'running'}
          blinkBadge={filterFan?.state === 'fault'}
          subtitle="Aspiration filtre"
        />
        <KpiCard
          title="Sas filtre H61"
          value={filterSas ? EQUIPMENT_STATE_META[filterSas.state].label : '--'}
          badgeLabel={EQUIPMENT_STATE_META[filterSas?.state ?? 'unknown'].label}
          badgeTone={EQUIPMENT_STATE_META[filterSas?.state ?? 'unknown'].tone}
          pulseBadge={filterSas?.state === 'running'}
          blinkBadge={filterSas?.state === 'fault'}
          subtitle="Évacuation poussière"
        />
        <KpiCard
          title="Etat alarmes"
          value={hasCriticalAlarm ? 'Critique' : snapshot.alarms.length > 0 ? 'Alerte' : 'Normal'}
          badgeLabel={`${snapshot.alarms.length} évènement${snapshot.alarms.length !== 1 ? 's' : ''}`}
          badgeTone={hasCriticalAlarm ? 'danger' : snapshot.alarms.length > 0 ? 'warning' : 'success'}
          blinkBadge={hasCriticalAlarm}
          subtitle="Sévérité globale"
        />
        <KpiCard
          title="Connexion PLC"
          value={snapshot.plcConnected ? 'En ligne' : 'Hors ligne'}
          badgeLabel={snapshot.plcConnected ? 'Connecté' : 'Déconnecté'}
          badgeTone={snapshot.plcConnected ? 'success' : 'danger'}
          pulseBadge={snapshot.plcConnected}
          blinkBadge={!snapshot.plcConnected && hasData}
          subtitle="Automate Siemens S7"
        />
      </section>

      {/* ── Main: diagram + details panel ────────────────── */}
      <div className="monitoring-layout">
        <div className="monitoring-main">
          <section
            className="kt-card panel-card"
            style={{ padding: 0, height: 520, overflow: 'hidden' }}
          >
            <SiloProcessDiagram
              snapshot={snapshot}
            />
          </section>

          <AlarmTimeline
            alarms={snapshot.alarms}
            equipments={snapshot.equipments}
            onSelectEquipment={(id) => setSelectedEquipmentId(id)}
          />
        </div>

        <EquipmentDetailsPanel
          equipment={selectedEquipment as EquipmentStatus | undefined}
          snapshot={snapshot}
        />
      </div>
    </div>
  )
}
