import { Plus } from 'lucide-react'
import { NavLink, Link } from 'react-router-dom'
import { useJobs } from '../api/client'

export function Rail() {
  const { data: jobs, isError } = useJobs()

  return (
    <nav className="rail" aria-label="Jobs">
      <Link to="/" className="rail-brand">
        <svg width="24" height="24" viewBox="0 0 32 32" aria-hidden="true">
          <rect width="32" height="32" rx="7" fill="var(--brand)" />
          <path d="M8 17l5 5 11-12" fill="none" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        SmartHR
      </Link>
      <h2>Jobs</h2>
      {isError && <p className="muted" role="alert" style={{ padding: '0 10px' }}>Jobs could not be loaded.</p>}
      <div className="rail-jobs">
        {jobs?.map((job) => (
          <NavLink key={job.id} to={`/jobs/${job.id}`} className="rail-job" end={false}>
            <strong>{job.title}</strong>
            <small>{job.code} · {job.application_count} {job.application_count === 1 ? 'resume' : 'resumes'}</small>
          </NavLink>
        ))}
        <Link to="/jobs/new" className="rail-new">
          <Plus size={16} aria-hidden="true" /> New job
        </Link>
      </div>
      <p className="rail-foot">Scores rank resumes against each job's approved checklist. HR makes every decision.</p>
    </nav>
  )
}
