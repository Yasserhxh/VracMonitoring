import { useCallback, useEffect, useRef, useState } from 'react'
import scadaBackground from '../../../assets/monitoring/scada-silo-1-background.png'
import { EQUIPMENT_STATE_META, type EquipmentStatus, type SiloMonitoringSnapshot, type ValveStatus } from '../types'
import { StateBadge } from './StateBadge'

interface SiloProcessDiagramProps {
  snapshot: SiloMonitoringSnapshot
}

interface TooltipState {
  equipment: EquipmentStatus | ValveStatus
  x: number
  y: number
}

interface HotspotLayout {
  height: number
  left: number
  top: number
  width: number
}

interface OverlayRect {
  left: number
  top: number
  width: number
  height: number
}

const timeFormatter = new Intl.DateTimeFormat('fr-MA', {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
})

// Positions are % of image dimensions.
const hotspotLayout: Record<string, HotspotLayout> = {
  'silo-3':                { left: 34.1, top: 11.6, width: 19.1, height: 31.8 },
  'suppressor-h16-1':      { left: 13.0, top: 17.2, width: 12.0, height: 16.8 },
  'regulating-valve-h801': { left: 32.8, top: 39.4, width: 20.2, height: 15.2 },
  'aeroglide-h80':         { left: 20.1, top: 53.4, width: 29.4, height: 12.4 },
  'aeroglide-h92':         { left: 47.1, top: 59.0, width: 27.8, height: 12.8 },
  'filter-fan-h60':        { left: 66.0, top: 16.2, width: 15.9, height: 14.4 },
  'filter-sas-h61':        { left: 66.9, top: 30.1, width: 14.2, height: 16.8 },
}

function fmtBool(v?: boolean): string {
  if (v === undefined || v === null) return '--'
  return v ? 'Oui' : 'Non'
}

function fmtValue(value?: number | string | boolean, unit?: string): string {
  if (typeof value === 'number')
    return `${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 }).format(value)}${unit ? ` ${unit}` : ''}`
  if (typeof value === 'boolean') return value ? 'Actif' : 'Inactif'
  if (typeof value === 'string' && value.length > 0) return unit ? `${value} ${unit}` : value
  return '--'
}

function isValve(item: EquipmentStatus | ValveStatus): item is ValveStatus {
  return 'openingPercent' in item || 'openLimit' in item
}

function getDisplayValue(item: EquipmentStatus | ValveStatus): string {
  if (isValve(item)) {
    if (item.openingPercent !== undefined) return `${item.openingPercent.toFixed(1)} %`
    if (item.openLimit) return 'Ouvert'
    if (item.closedLimit) return 'Ferme'
    return '--'
  }
  return fmtValue(item.value, item.unit)
}

export function SiloProcessDiagram({ snapshot }: SiloProcessDiagramProps) {
  const [tooltip, setTooltip]       = useState<TooltipState | null>(null)
  const [pinned, setPinned]         = useState<EquipmentStatus | ValveStatus | null>(null)
  const [overlayRect, setOverlayRect] = useState<OverlayRect | null>(null)
  const containerRef                = useRef<HTMLDivElement | null>(null)
  const imgRef                      = useRef<HTMLImageElement | null>(null)

  // Compute the exact pixel bounds of the image as rendered by object-fit:contain,
  // so the hotspot overlay covers exactly the image — not the whole container.
  const syncOverlay = useCallback(() => {
    const img = imgRef.current
    const ctr = containerRef.current
    if (!img || !ctr) return

    const cw = ctr.clientWidth
    const ch = ctr.clientHeight
    const iw = img.naturalWidth  || cw
    const ih = img.naturalHeight || ch

    const scale = Math.min(cw / iw, ch / ih)
    const rw    = iw * scale
    const rh    = ih * scale
    const left  = (cw - rw) / 2
    const top   = (ch - rh) / 2

    setOverlayRect({ left, top, width: rw, height: rh })
  }, [])

  useEffect(() => {
    syncOverlay()
    window.addEventListener('resize', syncOverlay)
    return () => window.removeEventListener('resize', syncOverlay)
  }, [syncOverlay])

  const allItems: (EquipmentStatus | ValveStatus)[] = [
    ...snapshot.equipments,
    ...snapshot.valves,
  ].filter((item) => hotspotLayout[item.id])

  function handleHover(e: React.MouseEvent<HTMLButtonElement>, item: EquipmentStatus | ValveStatus | null) {
    if (!item || !containerRef.current) { setTooltip(null); return }
    const b = containerRef.current.getBoundingClientRect()
    setTooltip({ equipment: item, x: e.clientX - b.left + 14, y: e.clientY - b.top + 14 })
  }

  function handleClick(item: EquipmentStatus | ValveStatus) {
    setPinned((prev) => (prev?.id === item.id ? null : item))
  }

  // Keep pinned card in sync with latest snapshot data
  const pinnedLive = pinned
    ? (allItems.find((i) => i.id === pinned.id) ?? null)
    : null

  const overlayStyle: React.CSSProperties = overlayRect
    ? { position: 'absolute', left: overlayRect.left, top: overlayRect.top, width: overlayRect.width, height: overlayRect.height }
    : { position: 'absolute', inset: 0 }

  return (
    <div className="process-diagram process-diagram--image process-diagram--fullscreen" ref={containerRef}>
      <img
        ref={imgRef}
        alt="Synoptique SCADA silo 3 ligne vrac"
        className="process-diagram__image"
        src={scadaBackground}
        onLoad={syncOverlay}
      />

      {/* Overlay sized to the actual rendered image bounds — fixes hotspot alignment on non-16:9 screens */}
      <div className="process-diagram__overlay" style={overlayStyle}>
        {allItems.map((item) => {
          const layout     = hotspotLayout[item.id]
          const isSelected = pinnedLive?.id === item.id
          return (
            <button
              key={item.id}
              type="button"
              className={`scada-hotspot is-${item.state}${isSelected ? ' is-selected' : ''}`}
              style={{
                left:   `${layout.left}%`,
                top:    `${layout.top}%`,
                width:  `${layout.width}%`,
                height: `${layout.height}%`,
              }}
              onClick={() => handleClick(item)}
              onMouseEnter={(e) => handleHover(e, item)}
              onMouseLeave={() => setTooltip(null)}
              onMouseMove={(e) => handleHover(e, item)}
              title={`${item.name} — ${EQUIPMENT_STATE_META[item.state]?.label ?? item.state}`}
            >
              <span className="scada-hotspot__frame" />
              <span className={`scada-hotspot__lamp state-${item.state}`} />
            </button>
          )
        })}
      </div>

      {/* Hover tooltip — follows cursor, suppressed when a card is pinned */}
      {tooltip && !pinnedLive ? (
        <div
          className="process-tooltip kt-card"
          style={{
            left: `${Math.min(tooltip.x, 720)}px`,
            top:  `${Math.max(tooltip.y - 10, 10)}px`,
          }}
        >
          <div className="process-tooltip__header">
            <strong>{tooltip.equipment.name}</strong>
            <StateBadge
              label={EQUIPMENT_STATE_META[tooltip.equipment.state]?.label ?? tooltip.equipment.state}
              tone={EQUIPMENT_STATE_META[tooltip.equipment.state]?.tone ?? 'muted'}
            />
          </div>
          <p>Valeur : {getDisplayValue(tooltip.equipment)}</p>
        </div>
      ) : null}

      {/* Pinned detail card — shown on click, auto-updated with live data */}
      {pinnedLive ? (
        <div className="equipment-detail-card kt-card">
          <div className="equipment-detail-card__header">
            <div>
              <span className="equipment-detail-card__code">{pinnedLive.code}</span>
              <strong className="equipment-detail-card__name">{pinnedLive.name}</strong>
            </div>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <StateBadge
                label={EQUIPMENT_STATE_META[pinnedLive.state]?.label ?? pinnedLive.state}
                tone={EQUIPMENT_STATE_META[pinnedLive.state]?.tone ?? 'muted'}
                blink={pinnedLive.state === 'fault'}
                pulse={pinnedLive.state === 'running'}
              />
              <button
                type="button"
                className="equipment-detail-card__close"
                onClick={() => setPinned(null)}
                aria-label="Fermer"
              >
                ✕
              </button>
            </div>
          </div>

          <div className="equipment-detail-card__rows">
            {isValve(pinnedLive) ? (
              <>
                <div className="equipment-detail-row">
                  <span>Ouverture</span>
                  <strong>{getDisplayValue(pinnedLive)}</strong>
                </div>
                <div className="equipment-detail-row">
                  <span>Fin de course ouvert</span>
                  <strong>{fmtBool(pinnedLive.openLimit)}</strong>
                </div>
                <div className="equipment-detail-row">
                  <span>Fin de course ferme</span>
                  <strong>{fmtBool(pinnedLive.closedLimit)}</strong>
                </div>
              </>
            ) : (
              <>
                <div className="equipment-detail-row">
                  <span>Retour Marche (RM)</span>
                  <strong>{fmtBool(pinnedLive.rm)}</strong>
                </div>
                <div className="equipment-detail-row">
                  <span>Defaut (DF inv.)</span>
                  <strong style={{ color: pinnedLive.fault ? 'var(--danger)' : 'var(--success)' }}>
                    {pinnedLive.fault ? 'DEFAUT' : 'OK'}
                  </strong>
                </div>
              </>
            )}
            <div className="equipment-detail-row">
              <span>Derniere mise a jour</span>
              <strong>
                {pinnedLive.lastChangedUtc
                  ? timeFormatter.format(new Date(pinnedLive.lastChangedUtc))
                  : '--'}
              </strong>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}
