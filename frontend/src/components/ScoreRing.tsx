import type { Band } from '../lib/bands'

/** Fit score as a ring; the band colour is repeated in text next to it, so colour is never the only signal. */
export function ScoreRing({ score, band, size = 44 }: { score: number | null; band: Band; size?: number }) {
  const stroke = size > 80 ? 10 : 5
  const r = (size - stroke) / 2
  const length = 2 * Math.PI * r
  const value = score == null ? 0 : Math.max(0, Math.min(100, score))
  return (
    <span className={`ring ring-${band}`} style={{ width: size, height: size }}
      role="img" aria-label={score == null ? 'No score' : `Fit score ${Math.round(value)} out of 100`}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} strokeWidth={stroke} className="ring-track" />
        <circle cx={size / 2} cy={size / 2} r={r} strokeWidth={stroke} className="ring-value"
          strokeDasharray={length} strokeDashoffset={length * (1 - value / 100)} />
      </svg>
      <span className="ring-label" style={{ fontSize: size > 80 ? size * 0.26 : size * 0.32 }}>
        {score == null ? '–' : Math.round(value)}
        {size > 80 && score != null && <small>%</small>}
      </span>
    </span>
  )
}
