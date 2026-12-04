import type { Application, Project } from './model';
import { currentScorecards, nscMembers, openNscSession } from './gms';

/** Where an application stands between the call and the decision, and who it is waiting on. */
export const APPLICATION_STAGES = [['draft', 'With the applicant'], ['screening', 'Screening'], ['review', 'Review'], ['decision', 'Committee decision'], ['approved', 'Approved'], ['closed', 'Not funded']] as const;
export type ApplicationStageId = typeof APPLICATION_STAGES[number][0];
export type WaitingOn = 'Applicant' | 'Country team' | 'Committee' | 'NSC chair' | '';
export type ApplicationStanding = { stage: ApplicationStageId; next: string; waitingOn: WaitingOn; filed: number; panel: number };

const screeningOpen = (a: Application) => !a.screening.length || a.screening.some(s => s.outcome === 'Pending' || !s.note.trim());

/** `labelOf` gives an account's title, so committee members can be told from the technical reviewer. */
export function applicationStanding(a: Application, labelOf: (id: string) => string | undefined): ApplicationStanding {
  const panel = a.reviewerIds.length ? nscMembers(a.reviewerIds, labelOf) : [], cards = currentScorecards(a), filed = panel.filter(id => cards.some(c => c.reviewerId === id)).length, base = { filed, panel: panel.length };
  if (a.status === 'Draft') return { ...base, stage: 'draft', next: 'Being written', waitingOn: 'Applicant' };
  if (a.status === 'Changes requested') return { ...base, stage: 'draft', next: 'Changes requested', waitingOn: 'Applicant' };
  if (a.status === 'Withdrawn') return { ...base, stage: 'closed', next: 'Withdrawn by the applicant', waitingOn: '' };
  if (a.status === 'Unsuccessful') return { ...base, stage: 'closed', next: 'Not funded in this round', waitingOn: '' };
  if (a.status === 'Approved') return a.projectId ? { ...base, stage: 'approved', next: 'Grant registered', waitingOn: '' } : { ...base, stage: 'approved', next: 'Register the grant', waitingOn: 'Country team' };
  if (openNscSession(a)) return { ...base, stage: 'decision', next: 'Confirm the minuted decision', waitingOn: 'NSC chair' };
  if (screeningOpen(a)) return { ...base, stage: 'screening', next: 'Complete the eligibility screening', waitingOn: 'Country team' };
  if (!panel.length) return { ...base, stage: 'review', next: 'Assign the reviewer and the panel', waitingOn: 'Country team' };
  if (filed < panel.length) return { ...base, stage: 'review', next: `${filed} of ${panel.length} scorecards filed`, waitingOn: 'Committee' };
  return { ...base, stage: 'decision', next: 'Record the committee session', waitingOn: 'Country team' };
}

/** Grant statuses in the order a country team works through them. */
export const GRANT_STATUS_ORDER: Project['status'][] = ['Active', 'Starting', 'Closing', 'On hold', 'Closed'];
export const GRANT_STATUS_LABEL: Record<Project['status'], string> = { Active: 'Under way', Starting: 'Starting', Closing: 'Closing', 'On hold': 'On hold', Closed: 'Closed' };
/** Share of the grant paid so far, from the finance figures held on the grant. */
export const paidShare = (p: Project) => p.grantAmount && p.finance.payment != null ? Math.max(0, Math.min(1, p.finance.payment / p.grantAmount)) : null;
