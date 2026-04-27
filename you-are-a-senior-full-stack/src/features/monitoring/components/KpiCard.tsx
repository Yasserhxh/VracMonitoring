import type { BadgeTone } from '../types'
import { StateBadge } from './StateBadge'

interface KpiCardProps {
  title: string
  value: string
  unit?: string
  subtitle?: string
  badgeLabel?: string
  badgeTone?: BadgeTone
  pulseBadge?: boolean
  blinkBadge?: boolean
  progress?: number
}

export function KpiCard({
  title,
  value,
  unit,
  subtitle,
  badgeLabel,
  badgeTone,
  pulseBadge,
  blinkBadge,
  progress,
}: KpiCardProps) {
  return (
    <article className="kt-card kpi-card">
      <div className="kpi-card__header">
        <p className="kpi-card__title">{title}</p>
        {badgeLabel ? (
          <StateBadge
            label={badgeLabel}
            tone={badgeTone}
            pulse={pulseBadge}
            blink={blinkBadge}
          />
        ) : null}
      </div>

      <div className="kpi-card__value-row">
        <span className="kpi-card__value">{value}</span>
        {unit ? <span className="kpi-card__unit">{unit}</span> : null}
      </div>

      {subtitle ? <p className="kpi-card__subtitle">{subtitle}</p> : null}

      {typeof progress === 'number' ? (
        <div className="progress-meter" aria-hidden="true">
          <div className="progress-meter__bar" style={{ width: `${progress}%` }} />
        </div>
      ) : null}
    </article>
  )
}
