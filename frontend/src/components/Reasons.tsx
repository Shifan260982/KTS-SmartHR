import { CheckCircle2, CircleDashed, CircleX } from 'lucide-react'
import type { ReactNode } from 'react'
import { useApplication, type Evidence, type Job, type Verdict } from '../api/client'
import { BAND_LABEL, bandNote, bandOf, displayName, VERDICT_LABEL } from '../lib/bands'
import { Outreach } from './Outreach'
import { ScoreScale, WeightBar } from './Visuals'

const clean = (quote: string | null | undefined) => quote?.replace(/\s+/g, ' ').trim().replace(/^[-–•*]\s+/, '')
// Older scores stored the requirement itself as the reason; repeating it says nothing.
const bare = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '')
const reasonFor = (e: Evidence) => (e.reason && bare(e.reason) !== bare(e.requirement) ? e.reason : null)
const pct = (n: number | null | undefined) => (n == null ? '–' : `${Math.round(n * 100)}%`)

const VERDICT_ICON: Record<Verdict, ReactNode> = {
  met: <CheckCircle2 size={15} aria-hidden="true" />,
  partial: <CircleDashed size={15} aria-hidden="true" />,
  not_found: <CircleX size={15} aria-hidden="true" />,
}

const VerdictTag = ({ verdict }: { verdict: Verdict }) => (
  <span className={`verdict verdict-${verdict}`}>{VERDICT_ICON[verdict]}{VERDICT_LABEL[verdict]}</span>
)

/** Why a candidate scored as they did: each requirement's verdict, the reason, and the exact resume line behind it. */
export function Reasons({ applicationId, job }: { applicationId: number; job: Job }) {
  const { data: app, isLoading, isError, error } = useApplication(applicationId)

  if (isLoading) return <div className="reasons" aria-busy="true"><div className="skeleton" style={{ width: '70%' }} /></div>
  if (isError || !app) return <div className="reasons"><p className="error-box" role="alert">{error?.message ?? 'Reasons could not be loaded.'}</p></div>
  if (app.status === 'NEEDS_ATTENTION') {
    return (
      <div className="reasons">
        <p className="notice">This resume could not be read ({app.quality.replace(/_/g, ' ')}), so it has no score. Scanned PDFs need OCR, which is not available yet. Check the original file by hand.</p>
      </div>
    )
  }

  const band = bandOf(app)
  const mustIds = new Set(job.rubric.filter((r) => r.type === 'must').map((r) => r.id))
  const isMust = (e: Evidence) => mustIds.has(e.requirement_id)
  const evidence = app.evidence ?? []
  const met = evidence.filter((e) => e.verdict === 'met')
  const partial = evidence.filter((e) => e.verdict === 'partial')
  const missing = evidence.filter((e) => e.verdict === 'not_found')
  const gaps = [...partial, ...missing].sort((a, b) => Number(isMust(b)) - Number(isMust(a)))
  const mustMet = evidence.filter((e) => isMust(e) && e.verdict === 'met').length
  const judge = typeof app.models?.judge === 'string' ? app.models.judge : null

  return (
    <div className="reasons">
      <section className="report-head">
        <div className="report-id">
          <h3>{app.candidate_name ?? displayName(app.filename)}</h3>
          <p className="report-meta">
            {[app.candidate_email, app.filename, `checklist v${app.rubric_version}`].filter(Boolean).join(' · ')}
          </p>
          <p className="report-band"><span className="band"><i className={`swatch tone-${band}`} aria-hidden="true" />{BAND_LABEL[band]}.</span> {bandNote(band, job.settings)}</p>
        </div>
        <div className="report-score">
          <p><b>{app.fit_score == null ? '–' : Math.round(app.fit_score)}</b><span>/100</span></p>
          {app.fit_score != null && <ScoreScale score={app.fit_score} band={band} floor={job.settings.floor} strong_fit={job.settings.strong_fit} />}
          <small>Fit score against this job's bands</small>
        </div>
      </section>

      <div className="report-summary">
        <WeightBar evidence={evidence} mustIds={mustIds} />
        <dl className="facts">
          <div><dt>Met</dt><dd>{met.length}</dd></div>
          <div><dt>Partial</dt><dd>{partial.length}</dd></div>
          <div><dt>Not found</dt><dd>{missing.length}</dd></div>
          <div><dt>Must-haves met</dt><dd>{mustMet} of {mustIds.size}</dd></div>
          <div><dt>Coverage</dt><dd>{pct(app.coverage)}</dd></div>
          <div><dt>Semantic match</dt><dd>{pct(app.semantic)}</dd></div>
        </dl>
      </div>

      <div className="table-wrap">
        <table className="req-table">
          <caption className="visually-hidden">Each requirement, its verdict and the evidence from the resume</caption>
          <thead><tr><th scope="col">Requirement</th><th scope="col">Verdict</th><th scope="col">Evidence from the resume</th></tr></thead>
          <tbody>
            {evidence.map((e) => (
              <tr key={e.requirement_id}>
                <td>
                  <strong><span className={`req-tag${isMust(e) ? ' must' : ''}`}>{e.requirement_id}</span>{e.requirement}</strong>
                  <small className={isMust(e) ? 'must' : undefined}>{isMust(e) ? 'Must-have' : 'Nice-to-have'}, weight {e.weight}</small>
                </td>
                <td><VerdictTag verdict={e.verdict} /></td>
                <td>
                  {e.parts.length > 1 ? e.parts.map((p) => (
                    <div key={p.text} className="req-part">
                      <span className="req-part-label">{VERDICT_ICON[p.verdict]}{p.text}</span>
                      {p.quote ? <q>{clean(p.quote)}</q> : <p className="muted">No line in the resume shows this.</p>}
                    </div>
                  )) : e.quote ? <q>{clean(e.quote)}</q> : <p className="muted">No line in the resume shows this.</p>}
                  {reasonFor(e) && <p className="req-reason">{reasonFor(e)}</p>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="report-lists">
        <details className="fold" open={gaps.some(isMust)}>
          <summary>Gaps to probe in interview <span>{gaps.length}</span></summary>
          {gaps.length ? (
            <ul>
              {gaps.map((e) => (
                <li key={e.requirement_id}>
                  <strong>{e.requirement}</strong>{' '}
                  <VerdictTag verdict={e.verdict} />{isMust(e) && <span className="must"> · must-have</span>}
                  {reasonFor(e) && <p className="req-reason">{reasonFor(e)}</p>}
                </li>
              ))}
            </ul>
          ) : <p className="muted">None. Every requirement is met.</p>}
        </details>
        <details className="fold">
          <summary>Strengths <span>{met.length}</span></summary>
          {met.length ? (
            <ul>
              {[...met].sort((a, b) => Number(isMust(b)) - Number(isMust(a)) || b.weight - a.weight).map((e) => (
                <li key={e.requirement_id}>
                  <strong>{e.requirement}</strong>{isMust(e) && <span className="must"> · must-have</span>}
                  {reasonFor(e) && <p className="req-reason">{reasonFor(e)}</p>}
                </li>
              ))}
            </ul>
          ) : <p className="muted">No requirement is fully met.</p>}
        </details>
        {app.form.length > 0 && (
          <details className="fold">
            <summary>Application form <span>{app.form.length}</span></summary>
            <dl className="form-details">
              {app.form.map((f, i) => <div key={i}><dt>{f.label}</dt><dd>{f.value}</dd></div>)}
            </dl>
          </details>
        )}
      </div>

      {judge && <p className="reasons-foot">Verdicts by search and {judge}. Fit weighs coverage and semantic match by this job's settings.</p>}
      <Outreach app={app} job={job} />
    </div>
  )
}
