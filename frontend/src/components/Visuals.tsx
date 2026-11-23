import type { Evidence, Requirement, Verdict } from '../api/client'
import { VERDICT_LABEL, type Band } from '../lib/bands'

type Thresholds = { floor: number; strong_fit: number }

/** The job's band zones on a 0–100 scale; children draw on top in percent units. */
function Scale({ floor, strong_fit, children, ticks = true }: Thresholds & { children?: React.ReactNode; ticks?: boolean }) {
  return (
    <div className="scale">
      <div className="scale-zones" aria-hidden="true">
        <i className="zone-low" style={{ width: `${floor}%` }} />
        <i className="zone-possible" style={{ width: `${strong_fit - floor}%` }} />
        <i className="zone-strong" style={{ width: `${100 - strong_fit}%` }} />
      </div>
      {children}
      {ticks && (
        <div className="scale-ticks" aria-hidden="true">
          <span style={{ left: 0 }}>0</span>
          <span style={{ left: `${floor}%` }}>{floor}</span>
          <span style={{ left: `${strong_fit}%` }}>{strong_fit}</span>
          <span style={{ left: '100%' }}>100</span>
        </div>
      )}
    </div>
  )
}

/** Every candidate as a dot at their fit score; dots that would overlap stack upwards. */
export function ScorePlot({ points, ...t }: Thresholds & { points: { id: number; rank: number; name: string; score: number; band: Band }[] }) {
  const lanes: number[][] = []
  const placed = [...points].sort((a, b) => a.score - b.score).map((p) => {
    let lane = lanes.findIndex((l) => l.every((s) => Math.abs(s - p.score) >= 4))
    if (lane === -1) lane = lanes.push([]) - 1
    lanes[lane].push(p.score)
    return { ...p, lane }
  })
  const height = Math.max(1, lanes.length) * 22 + 10
  return (
    <figure className="plot" aria-label={`Fit scores: ${points.map((p) => `${p.name} ${Math.round(p.score)}`).join(', ')}`}>
      <Scale {...t}>
        <div className="plot-dots" style={{ height }}>
          {placed.map((p) => (
            <span key={p.id} className={`dot tone-${p.band}`} title={`#${p.rank} ${p.name}: ${Math.round(p.score)}`}
              style={{ left: `${Math.max(0, Math.min(100, p.score))}%`, bottom: 5 + p.lane * 22 }}>{p.rank}</span>
          ))}
        </div>
      </Scale>
    </figure>
  )
}

/** The candidate's fit marked on the same band scale. */
export function ScoreScale({ score, band, ...t }: Thresholds & { score: number; band: Band }) {
  return (
    <div className="score-scale" aria-hidden="true">
      <Scale {...t}>
        <div className="score-scale-track"><i className={`tone-${band}`} style={{ width: `${score}%` }} /></div>
      </Scale>
    </div>
  )
}

const markTitle = (r: Requirement, v: Verdict | undefined) => `${r.id} ${r.text}${r.type === 'must' ? ' (must-have)' : ''}: ${v ? VERDICT_LABEL[v] : 'not scored'}`

/** Column headings for the marks grid: requirement ids, must-haves marked. */
export function MarksHead({ rubric }: { rubric: Requirement[] }) {
  return (
    <span className="marks marks-head" aria-hidden="true">
      {rubric.map((r) => <span key={r.id} className={r.type === 'must' ? 'must' : undefined} title={`${r.id} ${r.text}`}>{r.id}</span>)}
    </span>
  )
}

/** One cell per requirement: filled = met, half = partial, empty = not found. Must-have cells have a dark outline. */
export function Marks({ rubric, marks }: { rubric: Requirement[]; marks: { requirement_id: string; verdict: Verdict }[] | null | undefined }) {
  if (!marks) return <span className="marks" />
  const by = new Map(marks.map((m) => [m.requirement_id, m.verdict]))
  const met = marks.filter((m) => m.verdict === 'met').length
  return (
    <span className="marks" role="img" aria-label={`${met} of ${rubric.length} requirements met`}>
      {rubric.map((r) => {
        const v = by.get(r.id)
        return <i key={r.id} className={`mark mark-${v ?? 'none'}${r.type === 'must' ? ' mark-must' : ''}`} title={markTitle(r, v)} />
      })}
    </span>
  )
}

/** Where the score comes from: each requirement's width is its weight, its fill is the verdict. */
export function WeightBar({ evidence, mustIds }: { evidence: Evidence[]; mustIds: Set<string> }) {
  const total = evidence.reduce((n, e) => n + e.weight, 0) || 1
  const earned = evidence.reduce((n, e) => n + e.weight * (e.verdict === 'met' ? 1 : e.verdict === 'partial' ? 0.5 : 0), 0)
  return (
    <figure className="weights" aria-label={`Weighted requirements: ${Math.round((earned / total) * 100)}% of the weight is shown in the resume`}>
      <div className="weights-bar">
        {evidence.map((e) => (
          <span key={e.requirement_id} style={{ flexGrow: e.weight }} title={`${e.requirement_id} ${e.requirement}: ${VERDICT_LABEL[e.verdict]}, weight ${e.weight}`}>
            <i className={`seg seg-${e.verdict}${mustIds.has(e.requirement_id) ? ' seg-must' : ''}`} />
            <small className={mustIds.has(e.requirement_id) ? 'must' : undefined}>{e.requirement_id}</small>
          </span>
        ))}
      </div>
      <figcaption className="weights-legend">
        <span><i className="seg seg-met" />met</span>
        <span><i className="seg seg-partial" />partial</span>
        <span><i className="seg seg-not_found" />not found</span>
        <span>Width = weight. Dark outline = must-have.</span>
      </figcaption>
    </figure>
  )
}
