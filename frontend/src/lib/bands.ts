import type { ApplicationSummary, Verdict } from '../api/client'

export type Band = 'strong_fit' | 'possible_fit' | 'low_match' | 'must_have_missing' | 'attention'

export const BAND_LABEL: Record<Band, string> = {
  strong_fit: 'Strong fit',
  possible_fit: 'Possible fit',
  low_match: 'Low match',
  must_have_missing: 'Must-have missing',
  attention: 'Needs attention',
}

/** Why a candidate sits in a band, using this job's own thresholds. */
export function bandNote(band: Band, { strong_fit, floor }: { strong_fit: number; floor: number }): string {
  return {
    strong_fit: `Every must-have is met and the fit score is ${strong_fit} or more.`,
    possible_fit: `Every must-have is met, with a fit score from ${floor} to below ${strong_fit}.`,
    low_match: `Every must-have is met, but the fit score is below ${floor}.`,
    must_have_missing: 'At least one must-have is not fully shown in the resume.',
    attention: 'The resume could not be read, so it has no score.',
  }[band]
}

export const VERDICT_LABEL: Record<Verdict, string> = { met: 'Met', partial: 'Partial', not_found: 'Not found' }

export function bandOf(app: ApplicationSummary): Band {
  return app.status === 'NEEDS_ATTENTION' ? 'attention' : (app.band as Band)
}

export const displayName = (filename: string) => filename.replace(/\.(pdf|docx|txt)$/i, '')
