import { BriefcaseBusiness, Plus } from 'lucide-react'
import { NavLink, Link } from 'react-router-dom'
import { useJobs } from '../api/client'

export function Rail() {
  const { data: jobs, isError } = useJobs()

  return (
    <nav className="rail" aria-label="Jobs">
      <Link to="/" className="rail-brand">
        <svg width="30" height="30" viewBox="0 0 32 32" aria-hidden="true">
          <rect width="32" height="32" rx="8" fill="var(--brand)" />
          <path d="M8 17l5 5 11-12" fill="none" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <span>Smart<b>HR</b></span>
      </Link>
      <h2>Open jobs</h2>
      {isError && <p className="muted" role="alert" style={{ padding: '0 10px' }}>Jobs could not be loaded.</p>}
      <div className="rail-jobs">
        {jobs?.map((job) => (
          <NavLink key={job.id} to={`/jobs/${job.id}`} className="rail-job" end={false}>
            <BriefcaseBusiness size={17} aria-hidden="true" />
            <span>
              <strong>{job.title}</strong>
              <small>{job.code}</small>
            </span>
            <em aria-label={`${job.application_count} resumes`}>{job.application_count}</em>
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
