import type { Activity, Agreement, Application, BudgetLine, ClosureFacts, FeedRow, MatrixActivity, MatrixBudget, MatrixContent, Project, RecordOrigin, Report, ResultsMatrix } from './model';
import type { ActivityStageKey } from './gms-catalogs';

/** The seven steps of the grant management module, as set out in the joint workplan (Table 1). */
export const GMS_STEPS = [
  { n: 1, key: 'intake', title: 'Call and intake', short: 'Call and intake', doneBy: 'National Coordinator, applicant' },
  { n: 2, key: 'review', title: 'Screening and NSC review', short: 'Screening and NSC review', doneBy: 'National Coordinator, programme assistant, NSC members' },
  { n: 3, key: 'agreement', title: 'Agreement and setup', short: 'Agreement and setup', doneBy: 'National Coordinator, country office' },
  { n: 4, key: 'results', title: 'Results matrix and activities', short: 'Results matrix and activities', doneBy: 'Grantee, National Coordinator' },
  { n: 5, key: 'activity-reports', title: 'Activity reports', short: 'Activity reports', doneBy: 'Grantee, field reviewer, National Coordinator' },
  { n: 6, key: 'reports-payments', title: 'Reports, changes and payments', short: 'Reports, changes and payments', doneBy: 'Grantee, National Coordinator' },
  { n: 7, key: 'closure', title: 'Closure', short: 'Closure', doneBy: 'National Coordinator, country office' }
] as const;
export type StepNumber = 1 | 2 | 3 | 4 | 5 | 6 | 7;
export type StepState = 'done' | 'current' | 'upcoming' | 'not-applicable';
export type StepFact = { label: string; value: string };
export type StepSummary = { n: StepNumber; key: string; title: string; short: string; doneBy: string; state: StepState; headline: string; attention?: string; facts: StepFact[] };

const day = (value?: string | null) => value ? new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : '—';
const amount = (value: number | null | undefined, currency: string) => value == null ? '—' : `${currency} ${Math.round(value).toLocaleString('en-US')}`;
const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** Where a grant's records came from. Explicit origin wins; otherwise it follows from how the record was created. */
export function recordOrigin(application?: Application | null, project?: Project | null): RecordOrigin {
  if (application?.origin) return application.origin;
  if (project?.origin) return project.origin;
  if (application) return { route: 'frontend' };
  return { route: 'registered' };
}
export function originLabel(origin: RecordOrigin) {
  return origin.route === 'external' ? origin.systemName || 'External system' : origin.route === 'registered' ? 'Registered directly' : 'SGP frontend';
}
/** Records received from an external system are corrected at source, never in the SGP Backend. */
export function isReadOnlyAtSource(record?: { origin?: RecordOrigin } | null) { return record?.origin?.route === 'external'; }

/** The agreement on record, or the one implied by a grant that was already under way when agreements began to be recorded. */
export function agreementOf(project: Project): Agreement & { derived: boolean } {
  if (project.agreement) return { ...project.agreement, derived: false };
  const started = project.status !== 'Starting';
  return { reference: `AGR/${project.sourceIds[0] || project.id}`, nscApprovalDate: '', signedAt: started ? project.plannedStart : null, signedBy: '', fundingCode: '', status: started ? 'Signed' : 'Draft', recordedBy: '', recordedAt: '', derived: true };
}
/** Closure is four separate facts. Where they have not been recorded one by one, they follow from the earlier closure checklist. */
export function closureFactsOf(project: Project): ClosureFacts & { derived: boolean } {
  const closed = project.status === 'Closed', at = project.closure.closedAt;
  const fact = (done: boolean) => ({ done, date: done ? at : null, note: '', by: '' });
  const derived: ClosureFacts = { resultsVerified: fact(closed || project.activities.length > 0 && project.activities.every(a => a.status === 'Accepted')), finalReportAccepted: fact(closed || project.closure.technicalReportAccepted), financialAcquittal: fact(closed || project.closure.financialClearance), assetsResolved: fact(closed || project.closure.assetsResolved), sustainability: fact(closed || Boolean(project.closingSummary)), administrativeClosure: fact(closed) };
  if (!project.closureFacts) return { ...derived, derived: true };
  // Records written before the register's five requirements were adopted carry `technicalCompletion`.
  const stored = project.closureFacts as ClosureFacts & { technicalCompletion?: ClosureFacts['resultsVerified'] };
  return { ...derived, ...stored, resultsVerified: stored.resultsVerified || stored.technicalCompletion || derived.resultsVerified, derived: false };
}
export const CLOSURE_FACT_LABELS = { resultsVerified: 'Results verified', finalReportAccepted: 'Final technical report accepted', financialAcquittal: 'Financial acquittal', assetsResolved: 'Assets and obligations resolved', sustainability: 'Sustainability and closing summary', administrativeClosure: 'Administrative closure' } as const;
export const CLOSURE_FACT_HINTS = { resultsVerified: 'All activities accepted', finalReportAccepted: 'Final report approved', financialAcquittal: 'Final payments matched in the finance feed', assetsResolved: 'Equipment and open obligations handed over or settled', sustainability: 'Grantee\'s closing summary received', administrativeClosure: 'Closes the grant' } as const;

export type GrantStepInput = { application?: Application | null; project?: Project | null; reports?: Report[]; feedRows?: FeedRow[] };

export function grantSteps({ application, project, reports = [], feedRows = [] }: GrantStepInput): StepSummary[] {
  const origin = recordOrigin(application, project);
  const notAwarded = !project && application && ['Unsuccessful', 'Withdrawn'].includes(application.status);
  const complete: boolean[] = []; const body: Omit<StepSummary, 'n' | 'key' | 'title' | 'short' | 'doneBy' | 'state'>[] = [];

  // 1. Call and intake
  if (application) {
    const channel = origin.route === 'external' ? `Received from ${originLabel(origin)}` : application.onBehalfOf ? `Staff-assisted entry for ${application.onBehalfOf}` : 'Online application';
    complete.push(application.status !== 'Draft');
    body.push({ headline: application.status === 'Draft' ? 'Draft application' : `Submitted, ${application.id}`, facts: [{ label: 'Call', value: application.callSnapshot?.title || application.callId }, { label: 'Entry', value: channel }, { label: 'Requested', value: amount(application.requestedAmount, application.currency) }] });
  } else {
    complete.push(true);
    body.push({ headline: 'Registered from the agreement', facts: [{ label: 'Entry', value: 'Registered from the agreement' }] });
  }

  // 2. Screening and NSC review
  if (application) {
    const passed = application.screening.filter(s => s.outcome === 'Pass').length, concerns = application.screening.filter(s => s.outcome === 'Concern').length;
    const scores = application.reviews.map(r => r.score).filter((s): s is number => s != null);
    const decided = ['Approved', 'Unsuccessful', 'Withdrawn'].includes(application.status);
    complete.push(decided);
    body.push({ headline: decided ? `${application.status === 'Approved' ? 'Approved' : application.status}` : application.status === 'Draft' ? 'Not started' : application.status === 'Submitted' ? (!application.screening.length || application.screening.some(x => x.outcome === 'Pending') ? 'Awaiting screening' : 'Awaiting NSC review') : application.status, attention: application.nscSessions?.some(x => x.status === 'Awaiting confirmation') ? 'Chair to confirm the NSC decision' : application.status === 'Changes requested' ? 'Changes requested from the applicant' : concerns ? count(concerns, 'screening concern') : undefined,
      facts: [{ label: 'Screening', value: application.screening.length ? `${passed} of ${application.screening.length} checks passed` : 'Not started' }, { label: 'Reviews', value: application.reviews.length ? `${count(application.reviews.length, 'scorecard')}${scores.length ? `, average ${Math.round(scores.reduce((a, b) => a + b, 0) / scores.length)}` : ''}` : 'None yet' }, { label: 'NSC', value: application.meetings?.length ? `${count(application.meetings.length, 'meeting')} minuted` : 'No meeting recorded' }, ...(application.recusals?.length ? [{ label: 'Recusals', value: String(application.recusals.length) }] : [])] });
  } else {
    complete.push(true);
    body.push({ headline: 'No review on record', facts: [{ label: 'Review', value: 'None on record' }] });
  }

  // 3. Agreement and setup
  if (project) {
    const agreement = agreementOf(project); const planned = project.instalments.reduce((n, i) => n + i.amount, 0);
    complete.push(agreement.status === 'Signed');
    body.push({ headline: agreement.status === 'Signed' ? `Signed ${day(agreement.signedAt)}` : 'Agreement not signed', attention: agreement.status !== 'Signed' ? 'Agreement to sign' : undefined,
      facts: [{ label: 'Agreement', value: agreement.reference }, { label: 'Project number', value: project.sourceIds[0] || project.id }, { label: 'Instalments', value: project.instalments.length ? `${project.instalments.length} planned, ${amount(planned, project.currency)}` : 'None planned' }, ...(agreement.fundingCode ? [{ label: 'Funding code', value: agreement.fundingCode }] : [])] });
  } else {
    complete.push(false);
    body.push({ headline: application?.status === 'Approved' ? 'Grant to register' : 'Not started', facts: [] });
  }

  // 4. Results matrix and activities
  if (project) {
    const defined = project.indicators.filter(i => i.baseline != null && i.target != null).length;
    const matrix = matrixOf(project), totals = matrixTotals(matrix);
    const ready = project.indicators.length > 0 && project.activities.length > 0 && defined === project.indicators.length && (matrix.derived ? project.status !== 'Starting' : Boolean(matrix.baseline));
    complete.push(ready);
    body.push({ headline: matrix.status === 'Submitted' ? 'Matrix awaiting approval' : matrix.baseline && matrix.status === 'Draft' ? `Revision ${matrix.revision} in draft` : ready ? 'Baseline approved' : 'Matrix in draft', attention: matrix.status === 'Submitted' ? 'Results matrix to approve' : matrix.returnNote && matrix.status === 'Draft' ? 'Matrix returned for changes' : undefined,
      facts: [{ label: 'Results', value: `${count(matrix.results.length, 'result')}, ${count(project.indicators.length, 'indicator')}` }, { label: 'Activities', value: count(project.activities.length, 'activity', 'activities') }, { label: 'Budget', value: `${amount(totals.grant, project.currency)} grant, ${amount(totals.applicant + totals.counterpart, project.currency)} co-financing` }] });
  } else { complete.push(false); body.push({ headline: 'Not started', facts: [] }); }

  // 5. Activity reports and review
  if (project) {
    const by = (status: string) => project.activities.filter(a => a.status === status).length;
    const reportsFiled = project.activities.reduce((n, a) => n + (a.reports?.length || 0), 0);
    const all = project.activities.length > 0 && by('Accepted') === project.activities.length;
    complete.push(all);
    body.push({ headline: project.activities.length ? `${by('Accepted')} of ${project.activities.length} activities accepted` : 'No activities yet', attention: by('Returned') ? `${count(by('Returned'), 'activity', 'activities')} returned to the grantee` : by('Submitted') ? `${count(by('Submitted'), 'activity', 'activities')} awaiting review` : undefined,
      facts: [{ label: 'In review', value: String(by('Submitted')) }, { label: 'Returned', value: String(by('Returned')) }, { label: 'Activity reports', value: reportsFiled ? String(reportsFiled) : 'None' }] });
  } else { complete.push(false); body.push({ headline: 'Not started', facts: [] }); }

  // 6. Reports, changes, payments
  if (project) {
    const own = reports.filter(r => r.projectIds.includes(project.id) && ['Interim', 'Final'].includes(r.kind));
    const matched = project.paymentRequests.filter(r => r.status === 'Matched').length, open = project.paymentRequests.filter(r => ['Requested', 'Follow-up'].includes(r.status)).length;
    const exceptions = feedRows.filter(r => r.match.projectId === project.id && r.match.status === 'Exception').length;
    const finalAccepted = own.some(r => r.kind === 'Final' && r.status === 'Approved') || project.closure.technicalReportAccepted;
    complete.push(finalAccepted && open === 0);
    body.push({ headline: project.paymentRequests.length ? `${matched} of ${project.paymentRequests.length} payment requests matched` : 'No payment requests yet', attention: exceptions ? `${count(exceptions, 'finance exception')} to resolve` : project.paymentRequests.some(r => r.status === 'Follow-up') ? 'Payment follow-up open' : undefined,
      facts: [{ label: 'Reports', value: own.length ? `${count(own.length, 'report')}, ${own.filter(r => r.status === 'Approved').length} approved` : 'None prepared' }, { label: 'Plan changes', value: project.changes.length ? `${project.changes.length}, ${project.changes.filter(c => c.status === 'Proposed').length} proposed` : 'None' }, { label: 'Finance feed', value: project.finance.asOf ? `As of ${day(project.finance.asOf)}` : 'No snapshot' }] });
  } else { complete.push(false); body.push({ headline: 'Not started', facts: [] }); }

  // 7. Closure
  if (project) {
    const facts = closureFactsOf(project); const done = Object.entries(CLOSURE_FACT_LABELS).filter(([key]) => key !== 'administrativeClosure' && facts[key as keyof typeof CLOSURE_FACT_LABELS].done).length;
    complete.push(project.status === 'Closed');
    body.push({ headline: project.status === 'Closed' ? `Closed ${day(project.closure.closedAt)}` : `${done} of 5 closure requirements met`, facts: Object.entries(CLOSURE_FACT_LABELS).map(([key, label]) => ({ label, value: facts[key as keyof typeof CLOSURE_FACT_LABELS].done ? 'Met' : 'Open' })) });
  } else { complete.push(false); body.push({ headline: 'Not started', facts: [] }); }

  const current = complete.findIndex(done => !done);
  // Steps 5 and 6 run side by side through implementation.
  const underWay = (index: number) => index === current || (index === 5 && current === 4 && Boolean(project));
  return GMS_STEPS.map((step, index) => ({ ...step, n: step.n as StepNumber, ...body[index], state: notAwarded && index > 1 ? 'not-applicable' : complete[index] ? 'done' : underWay(index) ? 'current' : 'upcoming' }));
}
/** The step a grant is working on now: the first one not yet complete, or closure once everything is done. */
export function currentStep(steps: StepSummary[]): StepNumber { return (steps.find(s => s.state === 'current')?.n || (steps.every(s => s.state === 'done') ? 7 : steps.filter(s => s.state === 'done').length || 1)) as StepNumber; }
/** Which existing record section holds the working detail for a step. */
export const STEP_SECTION: Record<StepNumber, 'overview' | 'plan' | 'progress' | 'finance' | null> = { 1: null, 2: null, 3: 'overview', 4: 'plan', 5: 'progress', 6: 'finance', 7: null };

/** The criteria NSC members score, each from 1 to 5. An illustrative set: each country confirms its own with the call. */
export const NSC_CRITERIA = [
  { key: 'relevance', label: 'Fit with the country programme strategy' },
  { key: 'community', label: 'Community ownership and participation' },
  { key: 'feasibility', label: 'Feasibility of the plan and budget' },
  { key: 'inclusion', label: 'Gender equality and social inclusion' },
  { key: 'sustainability', label: 'Sustainability beyond the grant' }
] as const;
export const NSC_VOTES = ['Approve', 'Do not approve', 'Abstain'] as const;
export const NSC_OUTCOMES = ['Approved', 'Changes requested', 'Unsuccessful', 'Deferred'] as const;
/** More than half of the members assigned to the application. */
export const nscQuorum = (panelSize: number) => Math.floor(panelSize / 2) + 1;
/** The committee members among the people assigned to an application. A technical reviewer advises the committee and does not count toward its quorum. Where nobody assigned carries a committee title, everyone assigned is taken as the panel. */
export function nscMembers(reviewerIds: readonly string[], labelOf: (id: string) => string | undefined): string[] { const members = reviewerIds.filter(id => /^NSC\b/i.test(labelOf(id) || '')); return members.length ? members : [...reviewerIds]; }
/** The submission the committee is looking at now. */
export const submissionVersion = (application: Application) => application.submittedVersions.at(-1)?.version || application.version;
/** One current scorecard per member: the latest each has filed on the current submission. */
export function currentScorecards(application: Application) {
  const version = submissionVersion(application); const latest = new Map<string, Application['reviews'][number]>();
  for (const review of application.reviews) if (review.applicationVersion === version) latest.set(review.reviewerId, review);
  return [...latest.values()];
}
export const openNscSession = (application: Application) => application.nscSessions?.find(s => s.status === 'Awaiting confirmation') || null;

/** The results matrix on record, or the one implied by a grant whose plan predates the matrix: one result per indicator, activities still to be linked. */
export function matrixOf(project: Project, indicatorName?: (definitionId: string) => string | undefined): ResultsMatrix & { derived: boolean } {
  if (project.matrix) return { ...project.matrix, derived: false };
  const results = project.indicators.map((indicator, index) => ({ id: `R${index + 1}`, statement: indicatorName?.(indicator.definitionId) || `Result ${index + 1}`, indicatorIds: [indicator.id] }));
  const activities = Object.fromEntries(project.activities.map(a => [a.id, { resultId: a.resultId || '', meansOfVerification: a.meansOfVerification || '', budget: { grant: a.plannedCost || 0, applicant: 0, counterpart: 0 } }]));
  return { results, activities, status: project.status === 'Starting' ? 'Draft' : 'Approved', revision: 1, baseline: null, derived: true };
}
export function matrixTotals(matrix: MatrixContent): MatrixBudget & { total: number } {
  const sum = (key: keyof MatrixBudget) => Object.values(matrix.activities).reduce((n, a) => n + (a.budget[key] || 0), 0);
  const grant = sum('grant'), applicant = sum('applicant'), counterpart = sum('counterpart'); return { grant, applicant, counterpart, total: grant + applicant + counterpart };
}
/** What still stops a matrix from being submitted for approval. */
export function matrixGaps(project: Project, matrix: MatrixContent): string[] {
  const gaps: string[] = []; const ids = new Set(matrix.results.map(r => r.id));
  if (!matrix.results.length) gaps.push('Add at least one result.');
  for (const [index, result] of matrix.results.entries()) {
    if (!result.statement.trim()) gaps.push(`Result ${index + 1} needs a statement.`);
    if (!result.indicatorIds.length) gaps.push(`Result ${index + 1} needs an indicator.`);
    if (!project.activities.some(a => matrix.activities[a.id]?.resultId === result.id)) gaps.push(`Result ${index + 1} has no activity.`);
  }
  const unlinked = project.indicators.filter(i => !matrix.results.some(r => r.indicatorIds.includes(i.id))).length; if (unlinked) gaps.push(`${count(unlinked, 'indicator')} not linked to a result.`);
  for (const a of project.activities) { const row = matrix.activities[a.id]; if (!row || !ids.has(row.resultId)) gaps.push(`“${a.title}” is not linked to a result.`); else if (!row.meansOfVerification.trim()) gaps.push(`“${a.title}” needs a means of verification.`); }
  const grant = matrixTotals(matrix).grant; if (project.grantAmount != null && Math.abs(grant - project.grantAmount) > 0.005) gaps.push(`The grant budget of the activities (${amount(grant, project.currency)}) must add up to the grant amount (${amount(project.grantAmount, project.currency)}).`);
  return gaps;
}

/** The budget lines of an activity. One written before lines were recorded shows a single line per funding source. */
export function linesOf(activityId: string, row: MatrixActivity | undefined): BudgetLine[] {
  if (!row) return [];
  if (row.lines?.length) return row.lines;
  return (['grant', 'applicant', 'counterpart'] as const).filter(source => row.budget[source] > 0).map(source => ({ id: `${activityId}-${source}`, category: 'other', description: '', source, amount: row.budget[source] }));
}
export function budgetOfLines(lines: BudgetLine[]): MatrixBudget {
  const sum = (source: BudgetLine['source']) => Math.round(lines.filter(l => l.source === source).reduce((n, l) => n + (l.amount || 0), 0) * 100) / 100;
  return { grant: sum('grant'), applicant: sum('applicant'), counterpart: sum('counterpart') };
}
/** Budget of the whole matrix by category, largest first. */
export function matrixByCategory(matrix: MatrixContent): { category: string; grant: number; cofinancing: number; total: number }[] {
  const by = new Map<string, { category: string; grant: number; cofinancing: number; total: number }>();
  for (const [id, row] of Object.entries(matrix.activities)) for (const line of linesOf(id, row)) { const entry = by.get(line.category) || { category: line.category, grant: 0, cofinancing: 0, total: 0 }; if (line.source === 'grant') entry.grant += line.amount; else entry.cofinancing += line.amount; entry.total += line.amount; by.set(line.category, entry); }
  return [...by.values()].sort((a, b) => b.total - a.total);
}
/** Mexico's three activity states, read from the review record: pending until a first report, completed once validated. */
export function activityStage(activity: Activity): ActivityStageKey {
  if (activity.status === 'Accepted') return 'completed';
  return activity.reports?.length || activity.status !== 'Draft' || activity.progress > 0 ? 'in_progress' : 'pending';
}
