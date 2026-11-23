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
