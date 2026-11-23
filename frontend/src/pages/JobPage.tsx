import { Link, useParams, useSearchParams } from 'react-router-dom'
import { AlertTriangle, ChevronDown, CircleAlert, ListChecks, Star, ThumbsUp, Trash2, Upload, Users } from 'lucide-react'
import { useApplications, useDeleteApplications, useJob } from '../api/client'
import { BAND_LABEL, bandOf, displayName, type Band } from '../lib/bands'
import { Reasons } from '../components/Reasons'
import { ScoreRing } from '../components/ScoreRing'
import { UploadPanel } from '../components/UploadPanel'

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

  const count = (...bands: Band[]) => apps?.filter((a) => bands.includes(bandOf(a))).length ?? 0
  const musts = job.rubric.filter((r) => r.type === 'must').length

  return (
    <div className="shortlist">
      <header className="page-head">
        <div>
          <h1>{job.title}</h1>
          <div className="page-meta">
            <span className="chip">{job.code}</span>
            <span>Checklist v{job.rubric_version} · {job.rubric.length} requirements, {musts} must-have</span>
          </div>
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

      {!!apps?.length && (
        <section className="stats" aria-label="Shortlist summary">
          <div className="stat stat-info"><span><Users size={16} aria-hidden="true" /> Candidates</span><b>{apps.length}</b><small>Resumes analysed</small></div>
          <div className="stat stat-ok"><span><Star size={16} aria-hidden="true" /> Strong fit</span><b>{count('strong_fit')}</b><small>Review these first</small></div>
          <div className="stat stat-brand"><span><ThumbsUp size={16} aria-hidden="true" /> Possible fit</span><b>{count('possible_fit', 'low_match')}</b><small>All must-haves met</small></div>
          <div className="stat stat-warn"><span><CircleAlert size={16} aria-hidden="true" /> Must-have missing</span><b>{count('must_have_missing', 'attention')}</b><small>Includes unreadable files</small></div>
        </section>
      )}

      {uploading && <UploadPanel job={job} onClose={() => set('panel', undefined)} />}

      {isLoading ? (
        <div className="section-body">{[90, 75, 82].map((w) => <div key={w} className="skeleton" style={{ width: `${w}%` }} />)}</div>
      ) : !apps?.length ? (
        <div className="sheet empty">
          <Upload size={30} aria-hidden="true" />
          <h2>No candidates yet</h2>
          <p>{job.rubric_approved ? 'Upload resumes and each one is scored against the checklist as it arrives.' : 'Approve the checklist first, then upload resumes.'}</p>
        </div>
      ) : (
        <>
          <h2 className="list-title">Ranked candidates <small>best first</small></h2>
          <ol className="candidates">
            {apps.map((app, i) => {
              const expanded = app.id === open
              const band = bandOf(app)
              const name = app.candidate_name ?? displayName(app.filename)
              const panelId = `reasons-${app.id}`
              return (
                <li key={app.id} className="candidate" data-open={expanded}>
                  <button type="button" className="candidate-row" aria-expanded={expanded} aria-controls={panelId} onClick={() => set('c', expanded ? undefined : String(app.id))}>
                    <span className="candidate-rank">{i + 1}</span>
                    <span className="avatar" aria-hidden="true">{name.trim().charAt(0).toUpperCase()}</span>
                    <span className="candidate-id">
                      <span className="candidate-name">{name}</span>
                      {app.candidate_name && <small title={app.filename}>{app.filename}</small>}
                    </span>
                    <span className={`pill band-${band}`}>{BAND_LABEL[band]}</span>
                    <ScoreRing score={app.fit_score} band={band} />
                    <ChevronDown size={18} className="candidate-chevron" aria-hidden="true" />
                  </button>
                  {expanded && <div id={panelId}><Reasons applicationId={app.id} job={job} /></div>}
                </li>
              )
            })}
          </ol>
        </>
      )}
    </div>
  )
}
