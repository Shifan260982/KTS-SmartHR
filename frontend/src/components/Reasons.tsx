import { AlertTriangle, CheckCircle2, CircleDashed, CircleX, FileText, ListChecks, Mail, ThumbsUp } from 'lucide-react'
import type { ReactNode } from 'react'
import { useApplication, type Evidence, type Job, type Verdict } from '../api/client'
import { BAND_LABEL, bandNote, bandOf, displayName, VERDICT_LABEL } from '../lib/bands'
import { Outreach } from './Outreach'
import { ScoreRing } from './ScoreRing'

const clean = (quote: string | null | undefined) => quote?.replace(/\s+/g, ' ').trim().replace(/^[-–•*]\s+/, '')
// Older scores stored the requirement itself as the reason; repeating it says nothing.
const bare = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '')
const reasonFor = (e: Evidence) => (e.reason && bare(e.reason) !== bare(e.requirement) ? e.reason : null)
const pct =(n: number | null | undefined) => (n == null ? '–' : `${Math.round(n * 100)}%`)

const VERDICT_ICON: Record<Verdict, ReactNode> = {
  met: <CheckCircle2 size={14} aria-hidden="true" />,
  partial: <CircleDashed size={14} aria-hidden="true" />,
  not_found: <CircleX size={14} aria-hidden="true" />,
}

function VerdictPill({ verdict }: { verdict: Verdict }) {
  return <span className={`pill verdict-${verdict}`}>{VERDICT_ICON[verdict]}{VERDICT_LABEL[verdict]}</span>
}

function Section({ icon, title, count, open, children }: { icon: ReactNode; title: string; count: number; open?: boolean; children: ReactNode }) {
  return (
    <details className="fold" open={open}>
      <summary>{icon}<span>{title}</span><em>{count}</em></summary>
      <div className="fold-body">{children}</div>
    </details>
  )
}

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
          <ul className="report-meta">
            {app.candidate_email && <li><Mail size={14} aria-hidden="true" />{app.candidate_email}</li>}
            <li><FileText size={14} aria-hidden="true" />{app.filename}</li>
            <li><ListChecks size={14} aria-hidden="true" />Checklist v{app.rubric_version}</li>
          </ul>
          <p className="report-band"><span className={`pill band-${band}`}>{BAND_LABEL[band]}</span> {bandNote(band, job.settings)}</p>
        </div>
        <div className="report-score">
          <ScoreRing score={app.fit_score} band={band} size={128} />
          <small>Fit score</small>
        </div>
      </section>

      <section className="stats stats-tight" aria-label="Requirement summary">
        <div className="stat stat-info"><span><ListChecks size={15} aria-hidden="true" /> Requirements</span><b>{evidence.length}</b><small>Must-haves met {mustMet}/{mustIds.size}</small></div>
        <div className="stat stat-ok"><span><CheckCircle2 size={15} aria-hidden="true" /> Met</span><b>{met.length}</b><small>Coverage {pct(app.coverage)}</small></div>
        <div className="stat stat-warn"><span><CircleDashed size={15} aria-hidden="true" /> Partial</span><b>{partial.length}</b><small>Related, weaker than asked</small></div>
        <div className="stat stat-bad"><span><CircleX size={15} aria-hidden="true" /> Not found</span><b>{missing.length}</b><small>No line shows it</small></div>
      </section>

      <div className="table-wrap">
        <table className="req-table">
          <caption className="visually-hidden">Each requirement, its verdict and the evidence from the resume</caption>
          <thead><tr><th scope="col">Requirement</th><th scope="col">Status</th><th scope="col">Evidence and comment</th></tr></thead>
          <tbody>
            {evidence.map((e) => (
              <tr key={e.requirement_id} className={`row-${e.verdict}`}>
                <td>
                  <strong>{e.requirement}</strong>
                  <small className={isMust(e) ? 'must' : undefined}>{isMust(e) ? 'Must-have' : 'Nice-to-have'} · weight {e.weight}</small>
                </td>
                <td><VerdictPill verdict={e.verdict} /></td>
                <td>
                  {e.parts.length > 1 ? e.parts.map((p) => (
                    <div key={p.text} className="req-part">
                      <span className="req-part-label">{VERDICT_ICON[p.verdict]}{p.text}</span>
                      {p.quote ? <blockquote>{clean(p.quote)}</blockquote> : <p className="muted">No line in the resume shows this.</p>}
                    </div>
                  )) : e.quote ? <blockquote>{clean(e.quote)}</blockquote> : <p className="muted">No line in the resume shows this.</p>}
                  {reasonFor(e) && <p className="req-reason">{reasonFor(e)}</p>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Section icon={<ThumbsUp size={17} aria-hidden="true" />} title="Top strengths" count={met.length}>
        {met.length ? (
          <ul className="fold-list">
            {[...met].sort((a, b) => Number(isMust(b)) - Number(isMust(a)) || b.weight - a.weight).map((e) => (
              <li key={e.requirement_id}>
                <strong>{e.requirement}</strong>{isMust(e) && <span className="pill band-strong_fit">Must-have</span>}
                {reasonFor(e) && <p className="req-reason">{reasonFor(e)}</p>}
              </li>
            ))}
          </ul>
        ) : <p className="muted">No requirement is fully met.</p>}
      </Section>

      <Section icon={<AlertTriangle size={17} aria-hidden="true" />} title="Gaps to probe in interview" count={gaps.length} open={gaps.some(isMust)}>
        {gaps.length ? (
          <ul className="fold-list">
            {gaps.map((e) => (
              <li key={e.requirement_id}>
                <strong>{e.requirement}</strong> <VerdictPill verdict={e.verdict} />{isMust(e) && <span className="pill band-must_have_missing">Must-have</span>}
                {reasonFor(e) && <p className="req-reason">{reasonFor(e)}</p>}
              </li>
            ))}
          </ul>
        ) : <p className="muted">No gaps: every requirement is met.</p>}
      </Section>

      {app.form.length > 0 && (
        <Section icon={<FileText size={17} aria-hidden="true" />} title="Application form" count={app.form.length}>
          <dl className="form-details">
            {app.form.map((f, i) => <div key={i}><dt>{f.label}</dt><dd>{f.value}</dd></div>)}
          </dl>
        </Section>
      )}

      <p className="reasons-foot">Fit = coverage {pct(app.coverage)} and semantic match {pct(app.semantic)}, weighted by the job's settings.{judge && ` Judged by ${judge}.`}</p>
      <Outreach app={app} job={job} />
    </div>
  )
}
