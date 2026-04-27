import type { BadgeTone } from '../types'

interface StateBadgeProps {
  label: string
  tone?: BadgeTone
  pulse?: boolean
  blink?: boolean
  className?: string
}

export function StateBadge({
  label,
  tone = 'muted',
  pulse = false,
  blink = false,
  className = '',
}: StateBadgeProps) {
  return (
    <span
      className={`state-badge state-badge--${tone} ${pulse ? 'is-pulsing' : ''} ${blink ? 'is-blinking' : ''} ${className}`.trim()}
    >
      <span className="state-badge__dot" />
      <span>{label}</span>
    </span>
  )
}
