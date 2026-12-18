import { Link, useParams, useSearchParams } from 'react-router-dom'
import { AlertTriangle, CalendarClock, ChevronDown, Inbox, ListChecks, Trash2, Upload } from 'lucide-react'
import { useApplications, useCheckMailbox, useDeleteApplications, useJob, useOutreachSettings } from '../api/client'
import { BAND_LABEL, bandOf, displayName, type Band } from '../lib/bands'
import { Reasons } from '../components/Reasons'
import { ScoreBar } from '../components/Spread'
import { Marks, MarksHead, ScorePlot } from '../components/Visuals'
import { UploadPanel } from '../components/UploadPanel'
import { ContactPanel } from '../components/Outreach'

const BAND_ORDER: Band[] = ['strong_fit', 'possible_fit', 'low_match', 'must_have_missing', 'attention']

export function JobPage() {
  const jobId = Number(useParams().jobId)
  const [params, setParams] = useSearchParams()
  const { data: job, isError: jobError, error } = useJob(jobId)
  const { data: apps, isLoading } = useApplications(jobId)
  const wipe = useDeleteApplications(jobId)
  const inbox = useCheckMailbox()
  const shortlistScore = useOutreachSettings().data?.shortlist_score ?? 65

  const open = params.get('c') ? Number(params.get('c')) : undefined
  // one dropdown per candidate at a time: the details (row and chevron) or Contact candidate (Schedule round)
  const contact = params.get('view') === 'contact'
  const toggle = (id: number, view: 'details' | 'contact') => {
    const next = new URLSearchParams(params)
    const isOpen = open === id && contact === (view === 'contact')
    next.delete('view')
    if (isOpen) next.delete('c')
    else {
      next.set('c', String(id))
      if (view === 'contact') next.set('view', 'contact')
    }
    setParams(next, { replace: true })
  }
  const uploading = params.get('panel') === 'upload'

  const set = (key: string, value: string | undefined) => {
    const next = new URLSearchParams(params)
    if (value === undefined) next.delete(key)
    else next.set(key, value)
    setParams(next, { replace: true })
  }

  if (jobError) return <div className="error-box" role="alert">{error.message}</div>
  if (!job) return <div className="skeleton" style={{ width: 320, height: 28 }} />

  const musts = job.rubric.filter((r) => r.type === 'must').length

  return (
    <div className="shortlist">
      <header className="page-head">
        <div>
          <h1>{job.title}</h1>
          <p className="page-meta">
            <span className="code">{job.code}</span>
            <span>Checklist v{job.rubric_version}: {job.rubric.length} requirements, {musts} must-have</span>
          </p>
        </div>
        <div className="actions">
          {/* TEMPORARY: remove with DELETE /jobs/{id}/applications */}
          {!!apps?.length && (
            <button type="button" className="btn btn-quiet" disabled={wipe.isPending}
              onClick={() => window.confirm(`Delete all ${apps.length} analysed resumes for this job? This cannot be undone.`) && wipe.mutate()}>
              <Trash2 size={17} aria-hidden="true" /> {wipe.isPending ? 'Deleting…' : 'Delete all resumes'}
            </button>
          )}
          <button type="button" className="btn" disabled={inbox.isPending} onClick={() => inbox.mutate()}
            title="New emails are also read on their own every 2 minutes">
            <Inbox size={17} aria-hidden="true" /> {inbox.isPending ? 'Checking inbox…' : 'Check inbox now'}
          </button>
          <Link to={`/jobs/${job.id}/rubric`} className="btn"><ListChecks size={17} aria-hidden="true" /> Checklist</Link>
          <button type="button" className="btn btn-primary" onClick={() => set('panel', uploading ? undefined : 'upload')} aria-expanded={uploading}>
            <Upload size={17} aria-hidden="true" /> Upload resumes
          </button>
        </div>
      </header>
      {inbox.data && (
        <p className="hint" role="status">
          Inbox checked: {inbox.data.emails} email{inbox.data.emails === 1 ? '' : 's'}, {inbox.data.applications} new resume{inbox.data.applications === 1 ? '' : 's'}
          {inbox.data.needs_attention > 0 && `, ${inbox.data.needs_attention} without a usable job code or resume`}
          {inbox.data.retry_later > 0 && `, ${inbox.data.retry_later} to retry`}.
        </p>
      )}
      {inbox.error && <p className="error-box" role="alert">{inbox.error.message}</p>}

      {!job.rubric_approved && (
        <div className="notice" role="status">
          <AlertTriangle size={16} aria-hidden="true" />
          <span>
            {job.rubric.length === 0 ? 'This job has no checklist yet. ' : `Checklist v${job.rubric_version} is a draft. `}
            <Link to={`/jobs/${job.id}/rubric`}>{job.rubric.length === 0 ? 'Write the checklist' : 'Review and approve it'}</Link> to score resumes.
          </span>
        </div>
      )}

      {uploading && <UploadPanel job={job} onClose={() => set('panel', undefined)} />}

      {isLoading ? (
        <div className="section-body">{[90, 75, 82].map((w) => <div key={w} className="skeleton" style={{ width: `${w}%` }} />)}</div>
      ) : !apps?.length ? (
        <div className="sheet empty">
          <h2>No candidates yet</h2>
          <p>{job.rubric_approved ? 'Upload resumes and each one is scored against the checklist as it arrives.' : 'Approve the checklist first, then upload resumes.'}</p>
        </div>
      ) : (
        <section className="sheet">
          <div className="list-head">
            <h2>{apps.length} {apps.length === 1 ? 'candidate' : 'candidates'}, best first</h2>
            <ScorePlot floor={job.settings.floor} strong_fit={job.settings.strong_fit}
              points={apps.flatMap((a, i) => a.fit_score == null ? [] : [{
                id: a.id, rank: i + 1, name: a.candidate_name ?? displayName(a.filename), score: a.fit_score, band: bandOf(a),
              }])} />
            <p className="spread-legend">
              {BAND_ORDER.map((b) => {
                const n = apps.filter((a) => bandOf(a) === b).length
                return <span key={b} data-zero={n === 0}><i className={`swatch tone-${b}`} aria-hidden="true" /><b>{n}</b> {BAND_LABEL[b].toLowerCase()}</span>
              })}
            </p>
          </div>
          <div className="candidate-row candidate-cols" aria-hidden="true">
            <span /><span>Candidate</span><MarksHead rubric={job.rubric} /><span>Band</span><span>Fit</span><span />
          </div>
          <ol className="candidates">
            {apps.map((app, i) => {
              const expanded = app.id === open && !contact
              const contacting = app.id === open && contact
              const band = bandOf(app)
              const panelId = `reasons-${app.id}`
              const contactId = `contact-${app.id}`
              return (
                <li key={app.id} className="candidate" data-open={expanded || contacting}>
                  <button type="button" className="candidate-row" aria-expanded={expanded} aria-controls={panelId} onClick={() => toggle(app.id, 'details')}>
                    <span className="candidate-rank">{i + 1}</span>
                    <span className="candidate-id">
                      <span className="candidate-name">{app.candidate_name ?? displayName(app.filename)}</span>
                      {app.candidate_name && <small title={app.filename}>{app.filename}</small>}
                    </span>
                    <Marks rubric={job.rubric} marks={app.marks} />
                    <span className="band"><i className={`swatch tone-${band}`} aria-hidden="true" />{BAND_LABEL[band]}</span>
                    <ScoreBar score={app.fit_score} tone={band} />
                    <ChevronDown size={18} className="candidate-chevron" aria-hidden="true" />
                  </button>
                  <span className="candidate-action">
                    {(app.fit_score ?? 0) >= shortlistScore && (
                      // Opens Contact candidate with the first-round times already loaded from HR's calendar.
                      <button type="button" className="btn btn-quiet" aria-expanded={contacting} aria-controls={contactId}
                        onClick={() => toggle(app.id, 'contact')}>
                        <CalendarClock size={15} aria-hidden="true" /> Schedule round
                      </button>
                    )}
                  </span>
                  {expanded && <div id={panelId}><Reasons applicationId={app.id} job={job} /></div>}
                  {contacting && <div id={contactId}><ContactPanel applicationId={app.id} job={job} /></div>}
                </li>
              )
            })}
          </ol>
        </section>
      )}
    </div>
  )
}
