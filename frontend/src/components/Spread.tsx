/** One horizontal bar split into labelled shares (bands, verdicts). The legend carries the words and counts,
 *  so the colour is never the only signal. */
export type Share = { key: string; label: string; count: number }

export function Spread({ shares, label }: { shares: Share[]; label: string }) {
  const total = shares.reduce((n, s) => n + s.count, 0)
  return (
    <figure className="spread" aria-label={label}>
      <div className="spread-bar" aria-hidden="true">
        {shares.filter((s) => s.count > 0).map((s) => (
          <i key={s.key} className={`tone-${s.key}`} style={{ flexGrow: s.count }} />
        ))}
        {total === 0 && <i className="tone-empty" style={{ flexGrow: 1 }} />}
      </div>
      <figcaption className="spread-legend">
        {shares.map((s) => (
          <span key={s.key} data-zero={s.count === 0}>
            <i className={`swatch tone-${s.key}`} aria-hidden="true" />
            <b>{s.count}</b> {s.label}
          </span>
        ))}
      </figcaption>
    </figure>
  )
}

/** Fit score as a number with a thin bar beside it, so a column of scores reads at a glance. */
export function ScoreBar({ score, tone }: { score: number | null; tone: string }) {
  if (score == null) return <span className="score score-none">No score</span>
  const value = Math.max(0, Math.min(100, Math.round(score)))
  return (
    <span className="score" aria-label={`Fit score ${value} out of 100`}>
      <b>{value}</b>
      <span className="score-track" aria-hidden="true"><i className={`tone-${tone}`} style={{ width: `${value}%` }} /></span>
    </span>
  )
}
