import { Link, useParams, useSearchParams } from 'react-router-dom'
import { AlertTriangle, ChevronDown, ListChecks, Trash2, Upload } from 'lucide-react'
import { useApplications, useDeleteApplications, useJob } from '../api/client'
import { BAND_LABEL, bandOf, displayName, type Band } from '../lib/bands'
import { Reasons } from '../components/Reasons'
import { ScoreBar, Spread } from '../components/Spread'
import { UploadPanel } from '../components/UploadPanel'

const BAND_ORDER: Band[] = ['strong_fit', 'possible_fit', 'low_match', 'must_have_missing', 'attention']

export function JobPage() {
  const jobId = Number(useParams().jobId)
  const [params, setParams] = useSearchParams()
  const { data: job, isError: jobError, error } = useJob(jobId)
  const { data: apps, isLoading } = useApplications(jobId)
  const wipe = useDeleteApplications(jobId)

  const open = params.get('c') ? Number(params.get('c')) : undefined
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
          <Link to={`/jobs/${job.id}/rubric`} className="btn"><ListChecks size={17} aria-hidden="true" /> Checklist</Link>
          <button type="button" className="btn btn-primary" onClick={() => set('panel', uploading ? undefined : 'upload')} aria-expanded={uploading}>
            <Upload size={17} aria-hidden="true" /> Upload resumes
          </button>
        </div>
      </header>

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
            <Spread label="Candidates by band" shares={BAND_ORDER.map((b) => ({
              key: b, label: BAND_LABEL[b].toLowerCase(), count: apps.filter((a) => bandOf(a) === b).length,
            }))} />
          </div>
          <ol className="candidates">
            {apps.map((app, i) => {
              const expanded = app.id === open
              const band = bandOf(app)
              const panelId = `reasons-${app.id}`
              return (
                <li key={app.id} className="candidate" data-open={expanded}>
                  <button type="button" className="candidate-row" aria-expanded={expanded} aria-controls={panelId} onClick={() => set('c', expanded ? undefined : String(app.id))}>
                    <span className="candidate-rank">{i + 1}</span>
                    <span className="candidate-id">
                      <span className="candidate-name">{app.candidate_name ?? displayName(app.filename)}</span>
                      {app.candidate_name && <small title={app.filename}>{app.filename}</small>}
                    </span>
                    <span className="band"><i className={`swatch tone-${band}`} aria-hidden="true" />{BAND_LABEL[band]}</span>
                    <ScoreBar score={app.fit_score} tone={band} />
                    <ChevronDown size={18} className="candidate-chevron" aria-hidden="true" />
                  </button>
                  {expanded && <div id={panelId}><Reasons applicationId={app.id} job={job} /></div>}
                </li>
              )
            })}
          </ol>
        </section>
      )}
    </div>
  )
}
