import type { Account, ActivityReport, Agreement, BudgetLine, ClosureFactKey, CoreState, MatrixContent, Project, Report, ReportSection, ResultsMatrix } from '../../shared/model';
import { BUDGET_CATEGORIES, FUNDING_SOURCES, budgetCategory, projectNumber } from '../../shared/gms-catalogs';
import { CLOSURE_FACT_KEYS } from '../../shared/model';
import { CLOSURE_FACT_LABELS, agreementOf, closureFactsOf, budgetOfLines, isReadOnlyAtSource, matrixByCategory, matrixGaps, matrixOf, matrixTotals } from '../../shared/gms';
import { can, isOnlyApplicant } from '../../shared/policy';
import { CoreError } from '../store';
import { findProject, now, requirePermission, touch, uid } from '../domain';
import { createReport, readReport } from '../reporting';
import { countryTeam, granteeAccounts, queueMail, reviewersOf } from './mail';
import { integrationOf } from './state';
import { reconcile } from '../../shared/finance';
import { assignIndicator } from '../report-layouts';
import { importOfflinePacket, recordPostProject } from '../support';

type Body = Record<string, unknown>;
const text = (value: unknown) => typeof value === 'string' ? value.trim() : '';
const isDate = (value: unknown): value is string => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));
const programmeStaff = (account: Account, project: Project) => can(account, 'project.edit', project) && !isOnlyApplicant(account, project);

/** Step 3. The signed agreement and its funding coding are recorded by the country team, never by the grantee. */
function recordAgreement(state: CoreState, account: Account, project: Project, body: Body): Project {
  requirePermission(account, 'project.edit', project);
  if (!programmeStaff(account, project)) throw new CoreError(403, 'The agreement is recorded by the country team.', 'FORBIDDEN');
  if (project.status === 'Closed') throw new CoreError(409, 'A closed grant keeps the agreement it was closed with.');
  const current = agreementOf(project); if (current.status === 'Signed' && !current.derived && !body.amend) throw new CoreError(409, 'The signed agreement is already on record. Changes go through a plan change.');
  const reference = text(body.reference) || current.reference; const signedAt = body.signedAt === null || body.signedAt === '' ? null : body.signedAt;
  if (signedAt !== null && !isDate(signedAt)) throw new CoreError(422, 'Enter the signature date.');
  if (!isDate(body.nscApprovalDate)) throw new CoreError(422, 'Enter the date of the NSC approval.');
  if (signedAt && signedAt < body.nscApprovalDate) throw new CoreError(422, 'The agreement cannot be signed before the NSC approval.');
  if (signedAt && !text(body.signedBy)) throw new CoreError(422, 'Record who signed for the grantee.');
  if (signedAt && !project.instalments.length) throw new CoreError(422, 'Plan the instalments before recording the signed agreement.');
  const before = structuredClone(project.agreement || null);
  const agreement: Agreement = { reference, nscApprovalDate: body.nscApprovalDate, signedAt, signedBy: text(body.signedBy), fundingCode: text(body.fundingCode), status: signedAt ? 'Signed' : 'Draft', recordedBy: account.name, recordedAt: now() };
  project.agreement = agreement;
  if (body.grantType === 'planning' || body.grantType === 'implementation') project.grantType = body.grantType;
  if (body.funding === 'CORE' || body.funding === 'STAR') project.funding = body.funding;
  // The project number is generated from the record at NSC approval (technical note, section 4.5). A grant that arrived with a number keeps it.
  if (!project.sourceIds.some(id => /^[A-Z]{3}\//.test(id))) {
    const year = (body.nscApprovalDate as string).slice(0, 4); const taken = state.projects.filter(p => p.countryCode === project.countryCode).flatMap(p => p.sourceIds).filter(id => id.startsWith(`${project.countryCode}/`) && id.includes(`/${year}/`)).map(id => Number(id.split('/').at(-1)) || 0);
    project.sourceIds.unshift(projectNumber({ countryCode: project.countryCode, approval: body.nscApprovalDate as string, theme: project.theme, funding: project.funding, phase: project.phases[0], sequence: Math.max(0, ...taken) + 1 }));
  }
  if (agreement.status === 'Signed' && project.status === 'Starting') project.status = 'Active';
  if (agreement.status === 'Signed') queueMail(state, 'project-created', granteeAccounts(state, project), { project: project.title }, { href: `/core/projects/${project.id}`, countryCode: project.countryCode, projectId: project.id, dedupe: `created:${project.id}` });
  integrationOf(state);
  touch(project, account, 'project.edit', agreement.status === 'Signed' ? `Signed agreement ${reference} recorded` : `Agreement ${reference} drafted`, before); return project;
}

/** Step 4. The results matrix is drafted, submitted, approved as the baseline, and afterwards changed only through a numbered revision. */
const matrixContent = (m: MatrixContent): MatrixContent => structuredClone({ results: m.results, activities: m.activities });
function workingMatrix(state: CoreState, project: Project): ResultsMatrix {
  const { derived: _derived, ...matrix } = matrixOf(project, id => state.indicators.find(d => d.id === id)?.name);
  if (!project.matrix && matrix.status === 'Approved') matrix.baseline = { ...matrixContent(matrix), revision: 1, approvedAt: project.plannedStart, approvedByName: '' };
  return matrix;
}
function requireMatrixEditor(account: Account, project: Project) {
  if (!can(account, 'activity.edit', project) && !can(account, 'project.edit', project)) throw new CoreError(403, 'This action is outside your assignment.', 'FORBIDDEN');
  if (project.status === 'Closed') throw new CoreError(409, 'A closed grant keeps the matrix it was closed with.');
}
function saveMatrix(state: CoreState, account: Account, project: Project, body: Body): Project {
  requireMatrixEditor(account, project);
  const matrix = workingMatrix(state, project); if (matrix.status !== 'Draft') throw new CoreError(409, matrix.status === 'Submitted' ? 'The matrix is with the approver and cannot be changed until it is approved or returned.' : 'The approved baseline is changed through a revision.');
  const before = structuredClone(project.matrix || null); const amount = (value: unknown, label: string) => { const n = value === '' || value == null ? 0 : Number(value); if (!Number.isFinite(n) || n < 0) throw new CoreError(422, `Enter ${label} as a number.`); return Math.round(n * 100) / 100; };
  const rows = Array.isArray(body.results) ? body.results as Body[] : []; if (rows.length > 12) throw new CoreError(422, 'A matrix holds up to twelve results.');
  const used = new Set<string>();
  const results = rows.map((row, index) => {
    const indicatorIds = [...new Set(Array.isArray(row.indicatorIds) ? row.indicatorIds.map(String) : [])];
    for (const id of indicatorIds) { if (!project.indicators.some(i => i.id === id)) throw new CoreError(422, 'A result can only use indicators of this grant.'); if (used.has(id)) throw new CoreError(422, 'Each indicator belongs to one result.'); used.add(id); }
    return { id: text(row.id) && /^[A-Za-z0-9-]{1,40}$/.test(text(row.id)) ? text(row.id) : uid('RES'), statement: text(row.statement).slice(0, 300), indicatorIds, order: index };
  }).map(({ order: _order, ...result }) => result);
  if (new Set(results.map(r => r.id)).size !== results.length) throw new CoreError(422, 'Each result needs its own identifier.');
  const given = (body.activities && typeof body.activities === 'object' ? body.activities : {}) as Record<string, Body>;
  const activities = Object.fromEntries(project.activities.map(a => {
    const row = given[a.id] || {}, budget = (row.budget && typeof row.budget === 'object' ? row.budget : {}) as Body, current = matrix.activities[a.id];
    const resultId = text(row.resultId); if (resultId && !results.some(r => r.id === resultId)) throw new CoreError(422, `“${a.title}” is linked to a result that is not in the matrix.`);
    const lines = Array.isArray(row.lines) ? (row.lines as Body[]).slice(0, 40).map(line => { const category = text(line.category); if (!BUDGET_CATEGORIES.some(c => c.key === category)) throw new CoreError(422, `Choose a budget category for each line of “${a.title}”.`); const source = text(line.source) as BudgetLine['source']; if (!FUNDING_SOURCES.some(f => f.key === source)) throw new CoreError(422, `Choose who funds each budget line of “${a.title}”.`); return { id: text(line.id) && /^[A-Za-z0-9-]{1,60}$/.test(text(line.id)) ? text(line.id) : uid('BL'), category, description: text(line.description).slice(0, 200), source, amount: amount(line.amount, `each budget line of “${a.title}”`) }; }).filter(line => line.amount > 0 || line.description) : undefined;
    const totals = lines ? budgetOfLines(lines) : { grant: amount(budget.grant, `the grant budget of “${a.title}”`), applicant: amount(budget.applicant, `the applicant contribution to “${a.title}”`), counterpart: amount(budget.counterpart, `the counterpart contribution to “${a.title}”`) };
    if (matrix.baseline && Math.abs(totals.grant - (matrix.baseline.activities[a.id]?.budget.grant ?? a.plannedCost ?? 0)) > 0.005) throw new CoreError(422, 'Grant amounts in an approved baseline change through a plan change, not in the matrix.');
    return [a.id, { resultId, meansOfVerification: text(row.meansOfVerification ?? current?.meansOfVerification).slice(0, 300), budget: totals, ...(lines ? { lines } : current?.lines && !row.budget ? { lines: current.lines } : {}) }];
  }));
  project.matrix = { ...matrix, results, activities, returnNote: matrix.returnNote };
  if (project.matrixDrafts) delete project.matrixDrafts[account.id];
  touch(project, account, can(account, 'project.edit', project) ? 'project.edit' : 'activity.edit', `Results matrix draft saved (revision ${matrix.revision})`, before); return project;
}
function submitMatrix(state: CoreState, account: Account, project: Project): Project {
  requireMatrixEditor(account, project);
  const matrix = workingMatrix(state, project); if (matrix.status !== 'Draft') throw new CoreError(409, 'The matrix is not in draft.');
  const gaps = matrixGaps(project, matrix); if (gaps.length) throw new CoreError(422, 'The matrix is not complete.', 'INCOMPLETE', gaps);
  project.matrix = { ...matrix, status: 'Submitted', returnNote: undefined, submittedBy: account.id, submittedByName: account.name, submittedAt: now() };
  for (const approver of state.accounts.filter(a => can(a, 'project.approve', project) && a.id !== account.id)) state.notifications.push({ id: uid('NTF'), accountId: approver.id, title: 'Results matrix to approve', detail: project.title, href: `/core/projects/${project.id}?step=4`, read: false, dueDate: null, delivery: 'In app', createdAt: now() });
  touch(project, account, can(account, 'project.edit', project) ? 'project.edit' : 'activity.edit', `Results matrix submitted for approval (revision ${matrix.revision})`); return project;
}
function decideMatrix(state: CoreState, account: Account, project: Project, body: Body): Project {
  requirePermission(account, 'project.approve', project);
  const matrix = project.matrix; if (!matrix || matrix.status !== 'Submitted') throw new CoreError(409, 'No matrix is awaiting approval.');
  if (matrix.submittedBy === account.id) throw new CoreError(403, 'The matrix is approved by someone other than the person who submitted it.', 'FORBIDDEN');
  if (body.decision !== 'Approved' && body.decision !== 'Returned') throw new CoreError(422, 'Approve the matrix or return it.');
  const before = structuredClone(matrix);
  if (body.decision === 'Returned') { const note = text(body.comment); if (!note) throw new CoreError(422, 'Say what needs to change before returning the matrix.'); matrix.status = 'Draft'; matrix.returnNote = `${account.name}: ${note}`; }
  else {
    matrix.status = 'Approved'; matrix.returnNote = undefined; matrix.revisionReason = matrix.revisionReason; matrix.approvedBy = account.id; matrix.approvedByName = account.name; matrix.approvedAt = now();
    matrix.baseline = { ...matrixContent(matrix), revision: matrix.revision, approvedAt: matrix.approvedAt, approvedByName: account.name };
    for (const a of project.activities) { const row = matrix.activities[a.id]; if (!row) continue; a.resultId = row.resultId; a.meansOfVerification = row.meansOfVerification; a.plannedCost = row.budget.grant; a.budgetLines = row.lines ? structuredClone(row.lines) : undefined; }
  }
  if (matrix.submittedBy) state.notifications.push({ id: uid('NTF'), accountId: matrix.submittedBy, title: body.decision === 'Approved' ? 'Results matrix approved' : 'Results matrix returned', detail: project.title, href: `/core/projects/${project.id}?step=4`, read: false, dueDate: null, delivery: 'In app', createdAt: now() });
  touch(project, account, 'project.approve', body.decision === 'Approved' ? `Results matrix approved as baseline (revision ${matrix.revision})` : 'Results matrix returned for changes', before); return project;
}
function reviseMatrix(state: CoreState, account: Account, project: Project, body: Body): Project {
  requireMatrixEditor(account, project);
  const matrix = workingMatrix(state, project); if (matrix.status !== 'Approved') throw new CoreError(409, 'Only an approved baseline can be revised.');
  const reason = text(body.reason); if (reason.length < 10) throw new CoreError(422, 'Say why the baseline needs revising.');
  project.matrix = { ...matrix, status: 'Draft', revision: matrix.revision + 1, revisionReason: reason, returnNote: undefined, submittedBy: undefined, submittedByName: undefined, submittedAt: undefined };
  touch(project, account, can(account, 'project.edit', project) ? 'project.edit' : 'activity.edit', `Results matrix revision ${matrix.revision + 1} opened`); return project;
}
function withdrawMatrixRevision(state: CoreState, account: Account, project: Project): Project {
  requireMatrixEditor(account, project);
  const matrix = project.matrix; if (!matrix || matrix.status !== 'Draft' || !matrix.baseline) throw new CoreError(409, 'There is no revision in draft.');
  project.matrix = { ...matrix, ...matrixContent(matrix.baseline), status: 'Approved', revision: matrix.baseline.revision, revisionReason: undefined, returnNote: undefined };
  touch(project, account, can(account, 'project.edit', project) ? 'project.edit' : 'activity.edit', 'Results matrix revision withdrawn; the approved baseline stands'); return project;
}

/** Step 5. One progress report per activity, with the amount claimed and the reviewer's observations. */
function submitActivityReport(state: CoreState, account: Account, project: Project, body: Body): Project {
  requirePermission(account, 'activity.submit', project);
  if (project.status === 'Closed') throw new CoreError(409, 'This grant is closed.');
  const activity = project.activities.find(a => a.id === body.activityId); if (!activity) throw new CoreError(404, 'Activity not found on this grant.');
  const narrative = text(body.narrative); if (narrative.length < 20) throw new CoreError(422, 'Describe what was done in a few sentences.');
  const claimed = body.claimedAmount === '' || body.claimedAmount == null ? null : Number(body.claimedAmount);
  if (claimed !== null && (!Number.isFinite(claimed) || claimed < 0)) throw new CoreError(422, 'Enter the amount claimed as a number.');
  const already = (activity.reports || []).filter(r => r.status !== 'Returned').reduce((n, r) => n + (r.claimedAmount || 0), 0);
  if (claimed !== null && activity.plannedCost != null && already + claimed > activity.plannedCost) throw new CoreError(422, `The amount claimed would take this activity above its budget of ${project.currency} ${activity.plannedCost.toLocaleString('en-US')}.`);
  if ((activity.reports || []).some(r => r.status === 'Submitted')) throw new CoreError(409, 'A report on this activity is already awaiting review.');
  const evidenceIds = Array.isArray(body.evidenceIds) ? [...new Set(body.evidenceIds.map(String))].filter(id => state.assets.some(a => a.id === id && a.projectId === project.id)) : [];
  if (!evidenceIds.length && !text(body.evidenceNote)) throw new CoreError(422, 'Attach evidence, or say why none is available.');
  const report: ActivityReport = { id: uid('ACR'), period: text(body.period) || now().slice(0, 7), narrative: text(body.evidenceNote) ? `${narrative}\n\nEvidence: ${text(body.evidenceNote)}` : narrative, claimedAmount: claimed, currency: project.currency, evidenceIds, observations: { general: '', gender: '', risks: '', lessons: '' }, status: 'Submitted', submittedBy: account.id, submittedByName: account.name, submittedAt: now() };
  (activity.reports ||= []).push(report);
  for (const reviewer of state.accounts.filter(a => can(a, 'activity.review', project) && a.id !== account.id))
    state.notifications.push({ id: uid('NTF'), accountId: reviewer.id, title: 'Activity report to review', detail: `${project.title}: ${activity.title}`, href: `/core/projects/${project.id}?step=5`, read: false, dueDate: null, delivery: 'In app', createdAt: report.submittedAt });
  queueMail(state, 'activity-report', state.accounts.filter(a => can(a, 'activity.review', project) && a.id !== account.id && (!activity.reviewerId || activity.reviewerId === a.id)), { project: project.title, activity: activity.title, period: report.period }, { href: `/core/projects/${project.id}?step=5`, countryCode: project.countryCode, projectId: project.id });
  touch(project, account, 'activity.submit', `Activity report submitted: ${activity.title}`); return project;
}
function reviewActivityReport(state: CoreState, account: Account, project: Project, reportId: string, body: Body): Project {
  requirePermission(account, 'activity.review', project);
  const activity = project.activities.find(a => a.reports?.some(r => r.id === reportId)); const report = activity?.reports?.find(r => r.id === reportId);
  if (!activity || !report) throw new CoreError(404, 'Activity report not found.');
  if (report.status !== 'Submitted') throw new CoreError(409, 'This report has already been reviewed.');
  if (report.submittedBy === account.id) throw new CoreError(403, 'A report is reviewed by someone other than the person who submitted it.', 'FORBIDDEN');
  if (body.decision !== 'Accepted' && body.decision !== 'Returned') throw new CoreError(422, 'Accept the report or return it.');
  const comment = text(body.comment); if (body.decision === 'Returned' && !comment) throw new CoreError(422, 'Say what needs to change before returning the report.');
  const observations = (body.observations && typeof body.observations === 'object' ? body.observations : {}) as Record<string, unknown>;
  // As in Mexico's system, validating the last report completes the activity.
  if (body.decision === 'Accepted' && body.completes === true) { activity.status = 'Accepted'; activity.progress = 100; activity.acceptedVersion = activity.version; }
  report.status = body.decision; report.reviewedBy = account.id; report.reviewedByName = account.name; report.reviewedAt = now(); report.reviewComment = comment;
  report.observations = { general: text(observations.general), gender: text(observations.gender), risks: text(observations.risks), lessons: text(observations.lessons) };
  state.notifications.push({ id: uid('NTF'), accountId: report.submittedBy, title: body.decision === 'Accepted' ? 'Activity report accepted' : 'Activity report returned', detail: `${project.title}: ${activity.title}`, href: `/core/projects/${project.id}?step=5`, read: false, dueDate: null, delivery: 'In app', createdAt: report.reviewedAt });
  const submitter = state.accounts.filter(a => a.id === report.submittedBy);
  queueMail(state, body.decision === 'Accepted' ? 'activity-validated' : 'activity-comments', submitter, { project: project.title, activity: activity.title, comment }, { href: `/core/projects/${project.id}?step=5`, countryCode: project.countryCode, projectId: project.id });
  touch(project, account, 'activity.review', `Activity report ${body.decision.toLowerCase()}: ${activity.title}`); return project;
}

/** Step 6. Draft the interim or final report in sections: the record supplies the tables, the accepted activity reports supply first drafts of the prose. */
export const REPORT_TEMPLATE = 'grant-report-illustrative-v1';
function reportSections(state: CoreState, project: Project, kind: 'Interim' | 'Final', cutoff: string): ReportSection[] {
  const money = (n: number | null | undefined) => n == null ? '—' : `${project.currency} ${Math.round(n).toLocaleString('en-US')}`;
  const organization = state.organizations.find(o => o.id === project.organizationId), agreement = agreementOf(project);
  const matrix = matrixOf(project, id => state.indicators.find(d => d.id === id)?.name), totals = matrixTotals(matrix);
  const accepted = project.activities.flatMap(a => (a.reports || []).filter(r => r.status === 'Accepted').map(r => ({ activity: a, report: r })));
  const bullets = (items: string[]) => [...new Set(items.filter(Boolean))].map(item => `• ${item}`).join('\n');
  const resultOf = (activityId: string) => { const index = matrix.results.findIndex(r => r.id === matrix.activities[activityId]?.resultId); return index < 0 ? '—' : `Result ${index + 1}`; };
  const claimedBy = (activityId: string) => accepted.filter(x => x.activity.id === activityId).reduce((n, x) => n + (x.report.claimedAmount || 0), 0);
  const claimed = accepted.reduce((n, x) => n + (x.report.claimedAmount || 0), 0), paid = project.paymentRequests.filter(r => r.status === 'Matched').reduce((n, r) => n + r.amount, 0);
  const indicatorRows = matrix.results.flatMap((result, index) => result.indicatorIds.map(id => { const i = project.indicators.find(x => x.id === id); if (!i) return null; const d = state.indicators.find(x => x.id === i.definitionId); const latest = [...i.observations].filter(o => o.date <= cutoff).sort((a, b) => a.date.localeCompare(b.date)).at(-1); const share = latest?.value != null && i.target ? `${Math.round(latest.value / i.target * 100)}%` : '—'; return [`Result ${index + 1}`, `${d?.name || i.definitionId}${d?.unit ? ` (${d.unit})` : ''}`, String(i.baseline ?? '—'), String(i.target ?? '—'), latest?.value != null ? String(latest.value) : 'No reading', share]; }).filter((row): row is string[] => Boolean(row)));
  return [
    { key: 'details', title: 'Grant details', facts: [{ label: 'Grant', value: project.title }, { label: 'Grantee', value: organization?.name || '—' }, { label: 'Project number', value: project.sourceIds[0] || project.id }, { label: 'Agreement', value: `${agreement.reference}${agreement.signedAt ? `, signed ${agreement.signedAt}` : ''}` }, { label: 'Grant period', value: `${project.plannedStart} to ${project.revisedEnd || project.plannedEnd}` }, { label: 'Reporting cutoff', value: cutoff }, { label: 'Results matrix', value: `Revision ${matrix.baseline?.revision || matrix.revision}${matrix.derived ? ' (to be confirmed)' : ''}` }] },
    { key: 'summary', title: 'Summary of progress', editable: true, prompt: 'What changed in this period, in a few sentences.', body: accepted.length ? accepted.map(x => `${x.activity.title} (${x.report.period}): ${x.report.narrative.split('\n')[0]}`).join('\n\n') : '' },
    { key: 'activities', title: 'Progress by activity', table: { columns: ['Activity', 'Result', 'Status', 'Progress', 'Means of verification'], rows: project.activities.map(a => [a.title, resultOf(a.id), a.status, `${a.progress}%`, matrix.activities[a.id]?.meansOfVerification || '—']) } },
    { key: 'results', title: 'Results against targets', table: { columns: ['Result', 'Indicator', 'Baseline', 'Target', 'At cutoff', 'Of target'], numeric: [2, 3, 4, 5], rows: indicatorRows } },
    { key: 'inclusion', title: 'Gender equality and inclusion', editable: true, prompt: 'Who took part and who benefited, including women, youth and marginalized groups.', body: bullets(accepted.map(x => x.report.observations.gender)) },
    { key: 'risks', title: 'Challenges and risks', editable: true, prompt: 'What held the work back and the risks ahead.', body: bullets([...accepted.map(x => x.report.observations.risks), ...project.issues.filter(issue => issue.status !== 'Resolved').map(issue => issue.title)]) },
    { key: 'lessons', title: 'Lessons learned', editable: true, prompt: 'What others could use from this experience.', body: bullets(accepted.map(x => x.report.observations.lessons)) },
    { key: 'finance', title: 'Financial summary', finance: true, facts: [{ label: 'Grant amount', value: money(project.grantAmount) }, { label: 'Paid to date (matched to the finance feed)', value: money(paid) }, { label: 'Claimed in accepted activity reports', value: money(claimed) }, { label: 'Co-financing planned', value: money(totals.applicant + totals.counterpart) }], table: { columns: ['Activity', 'Grant budget', 'Applicant', 'Counterpart', 'Claimed to date'], numeric: [1, 2, 3, 4], rows: project.activities.map(a => { const b = matrix.activities[a.id]?.budget || { grant: a.plannedCost || 0, applicant: 0, counterpart: 0 }; return [a.title, money(b.grant), money(b.applicant), money(b.counterpart), money(claimedBy(a.id))]; }) } },
    { key: 'budget', title: 'Budget by category', finance: true, table: { columns: ['Category', 'Grant', 'Co-financing', 'Total'], numeric: [1, 2, 3], rows: matrixByCategory(matrix).map(c => [budgetCategory(c.category).en, money(c.grant), money(c.cofinancing), money(c.total)]) } },
    kind === 'Final' ? { key: 'sustainability', title: 'Sustainability and handover', editable: true, prompt: 'Who maintains the results after the grant, and with what resources.', body: project.closingSummary?.sustainability || '' } : { key: 'next', title: 'Plan for the next period', editable: true, prompt: 'The activities planned before the next report.', body: bullets(project.activities.filter(a => a.status !== 'Accepted').map(a => `${a.title}: due ${a.plannedEnd}`)) },
    { key: 'certification', title: 'Certification', facts: [{ label: 'Prepared from the grant record on', value: now().slice(0, 10) }] }
  ];
}
function generateReport(state: CoreState, account: Account, project: Project, body: Body): { report: Report; project: Project } {
  const kind = body.kind === 'Final' ? 'Final' : 'Interim';
  if (kind === 'Final' && project.activities.some(a => a.status !== 'Accepted')) throw new CoreError(422, 'A final report needs every activity accepted.');
  // One working draft of each kind: asking again reopens it.
  const draft = state.reports.find(r => r.kind === kind && r.structure && ['Draft', 'Returned'].includes(r.status) && r.projectIds.length === 1 && r.projectIds[0] === project.id && can(account, 'report.read', r));
  if (draft) return { report: readReport(state, account, draft.id), project };
  const cutoff = now().slice(0, 10); const sections = reportSections(state, project, kind, cutoff);
  const report = createReport(state, account, { title: `${project.title}: ${kind.toLowerCase()} report`, kind, projectIds: [project.id], countryCode: project.countryCode, cutoff, narrative: sections.find(s => s.key === 'summary')?.body || '' });
  const stored = state.reports.find(r => r.id === report.id)!; stored.templateVersion = REPORT_TEMPLATE;
  stored.structure = { template: REPORT_TEMPLATE, note: 'Sample section list, pending the official SGP report form.', sections };
  return { report: { ...report, templateVersion: stored.templateVersion, structure: structuredClone(stored.structure) }, project };
}
/** The author's sections of a structured report, edited before it is submitted. */
function editReportSections(state: CoreState, account: Account, project: Project, reportId: string | undefined, body: Body): Report {
  const report = state.reports.find(r => r.id === reportId && r.projectIds.includes(project.id)); if (!report || !can(account, 'report.read', report)) throw new CoreError(404, 'Report not found.');
  requirePermission(account, 'report.edit', report);
  if (!report.structure) throw new CoreError(409, 'This report has no sections to edit.');
  if (!['Draft', 'Returned'].includes(report.status)) throw new CoreError(409, 'Only a draft or returned report can be edited.');
  if (body.expectedVersion !== report.version) throw new CoreError(409, 'This record changed. Reload before saving.', 'VERSION_CONFLICT');
  const given = (body.sections && typeof body.sections === 'object' ? body.sections : {}) as Record<string, unknown>;
  for (const section of report.structure.sections) if (section.editable && typeof given[section.key] === 'string') section.body = (given[section.key] as string).trim().slice(0, 6000);
  report.narrative = report.structure.sections.find(s => s.key === 'summary')?.body || report.narrative;
  report.version++; report.updatedAt = now(); report.status = 'Draft';
  report.history.push({ id: uid('EVT'), at: now(), actorId: account.id, actorName: account.name, assignmentId: '', action: 'report.edit', summary: 'Report sections edited' });
  return readReport(state, account, report.id);
}

/** Step 4. An unsaved matrix is kept per person while they edit, as in Mexico's `results_matrix_drafts`, so an interrupted session resumes. */
function keepMatrixDraft(account: Account, project: Project, body: Body): { saved: string | null } {
  requireMatrixEditor(account, project);
  if (body.discard === true) { if (project.matrixDrafts) delete project.matrixDrafts[account.id]; return { saved: null }; }
  const content = body.content as MatrixContent | undefined; if (!content || !Array.isArray(content.results) || typeof content.activities !== 'object' || JSON.stringify(content).length > 200000) throw new CoreError(422, 'Nothing to keep.');
  const at = now(); (project.matrixDrafts ||= {})[account.id] = { content: structuredClone({ results: content.results, activities: content.activities }), at }; return { saved: at };
}
/** Step 4. A baseline or target is revised with its reason; earlier values stay on the indicator. */
function reviseIndicator(account: Account, project: Project, indicatorId: string | undefined, body: Body): Project {
  requirePermission(account, 'project.approve', project);
  if (project.status === 'Closed') throw new CoreError(409, 'A closed grant keeps its targets.');
  const indicator = project.indicators.find(i => i.id === indicatorId); if (!indicator) throw new CoreError(404, 'Indicator not found.');
  const value = (v: unknown, label: string) => { if (v === '' || v == null) return null; const n = Number(v); if (!Number.isFinite(n) || n < 0) throw new CoreError(422, `Enter the ${label} as a number.`); return n; };
  const baseline = value(body.baseline, 'baseline'), target = value(body.target, 'target'), reason = text(body.reason);
  if (target == null) throw new CoreError(422, 'Enter the target.');
  if (baseline === indicator.baseline && target === indicator.target) throw new CoreError(422, 'Nothing has changed.');
  if (reason.length < 10) throw new CoreError(422, 'Say why the baseline or target is revised.');
  const before = structuredClone(indicator);
  (indicator.revisions ||= []).push({ at: now(), by: account.id, byName: account.name, reason, baseline: { from: indicator.baseline, to: baseline }, target: { from: indicator.target, to: target } });
  indicator.baseline = baseline; indicator.target = target;
  touch(project, account, 'project.approve', 'Indicator baseline or target revised', before); return project;
}
/** Step 7. The grantee's closing summary, from the organization's side, once every activity is completed (Mexico's project summary). */
function submitClosingSummary(state: CoreState, account: Account, project: Project, body: Body): Project {
  if (!can(account, 'activity.submit', project) && !can(account, 'project.edit', project)) throw new CoreError(403, 'This action is outside your assignment.', 'FORBIDDEN');
  if (project.status === 'Closed') throw new CoreError(409, 'This grant is closed.');
  if (!project.activities.length || project.activities.some(a => a.status !== 'Accepted')) throw new CoreError(422, 'The closing summary is written once every activity is completed.');
  const summary = text(body.summary), sustainability = text(body.sustainability);
  if (summary.length < 40) throw new CoreError(422, 'Summarize what the grant achieved.'); if (sustainability.length < 20) throw new CoreError(422, 'Say how the results will be sustained.');
  const before = structuredClone(project.closingSummary || null);
  project.closingSummary = { summary: summary.slice(0, 6000), sustainability: sustainability.slice(0, 4000), by: account.id, byName: account.name, at: now() };
  for (const staff of state.accounts.filter(a => can(a, 'project.close', project) && a.id !== account.id)) state.notifications.push({ id: uid('NTF'), accountId: staff.id, title: 'Closing summary received', detail: project.title, href: `/core/projects/${project.id}?step=7`, read: false, dueDate: null, delivery: 'In app', createdAt: now() });
  queueMail(state, 'project-summary-submitted', [...countryTeam(state, project), ...reviewersOf(state, project)].filter(a => a.id !== account.id), { project: project.title }, { href: `/core/projects/${project.id}?step=7`, countryCode: project.countryCode, projectId: project.id });
  touch(project, account, can(account, 'project.edit', project) ? 'project.edit' : 'activity.submit', 'Closing summary submitted', before); return project;
}
/** Step 7. Each closure requirement is recorded on its own; administrative closure needs the other five. */
function recordClosureFact(state: CoreState, account: Account, project: Project, body: Body): Project {
  requirePermission(account, 'project.close', project);
  if (project.status === 'Closed') throw new CoreError(409, 'This grant is closed. Reopen it to change the closure record.');
  const key = body.fact as ClosureFactKey; if (!CLOSURE_FACT_KEYS.includes(key)) throw new CoreError(422, 'Choose a closure requirement.');
  const done = body.done !== false; const date = done ? body.date : null;
  if (done && !isDate(date)) throw new CoreError(422, 'Enter the date this was confirmed.');
  const { derived: _derived, ...facts } = closureFactsOf(project); const before = structuredClone(facts);
  const required = CLOSURE_FACT_KEYS.filter(k => k !== 'administrativeClosure');
  if (key === 'resultsVerified' && done && project.activities.some(a => a.status !== 'Accepted')) throw new CoreError(422, 'Results are verified once every activity is accepted.');
  if (key === 'sustainability' && done && !project.closingSummary) throw new CoreError(422, 'The grantee\'s closing summary has not been received.');
  if (key === 'administrativeClosure' && done && required.some(k => !facts[k].done)) throw new CoreError(422, `Still open: ${required.filter(k => !facts[k].done).map(k => CLOSURE_FACT_LABELS[k].toLowerCase()).join(', ')}.`);
  if (key !== 'administrativeClosure' && !done && facts.administrativeClosure.done) throw new CoreError(409, 'Withdraw administrative closure before changing this requirement.');
  facts[key] = { done, date: done ? date as string : null, note: text(body.note), by: account.name };
  project.closureFacts = facts;
  project.closure.technicalReportAccepted = facts.finalReportAccepted.done; project.closure.financialClearance = facts.financialAcquittal.done; project.closure.assetsResolved = facts.assetsResolved.done;
  if (key === 'administrativeClosure' && done) { project.closure.closedAt = `${date}T12:00:00.000Z`; project.closure.note = text(body.note) || project.closure.note; project.status = 'Closed'; }
  else if (project.status === 'Active' && facts.resultsVerified.done) project.status = 'Closing';
  touch(project, account, 'project.close', key === 'administrativeClosure' && done ? 'Project closed' : done ? `Closure requirement recorded: ${CLOSURE_FACT_LABELS[key].toLowerCase()}` : `Closure requirement withdrawn: ${CLOSURE_FACT_LABELS[key].toLowerCase()}`, before); return project;
}

/** Step 6. A reconciliation check is worked out from the record; the country team adds the explanation, and the source figures stay as they are. */
function explainReconciliation(state: CoreState, account: Account, project: Project, body: Body): Project {
  requirePermission(account, 'finance.request', project); if (!programmeStaff(account, project)) throw new CoreError(403, 'Reconciliation is explained by the country team.', 'FORBIDDEN');
  const key = text(body.key); const check = reconcile(project, state.reports, now().slice(0, 10)).find(c => c.key === key);
  if (!check) throw new CoreError(404, 'This check is no longer raised for the grant.');
  const note = text(body.note); if (note.length < 10) throw new CoreError(422, 'Explain the difference.');
  const before = structuredClone(project.finance.discrepancies); const stored = project.finance.discrepancies.find(d => d.id === key);
  if (stored) Object.assign(stored, { status: 'Explained', note, recordedBy: account.id, description: check.title }); else project.finance.discrepancies.push({ id: key, description: check.title, status: 'Explained', note, recordedBy: account.id });
  touch(project, account, 'finance.request', `Reconciliation explained: ${check.title.toLowerCase()}`, before); return project;
}
/** A grant ended before completion. It closes without the closure requirements, and reconciliation then shows what is to be recovered or still owed. */
function terminateGrant(state: CoreState, account: Account, project: Project, body: Body): Project {
  requirePermission(account, 'project.close', project); if (!programmeStaff(account, project)) throw new CoreError(403, 'A grant is terminated by the country team.', 'FORBIDDEN');
  if (project.status === 'Closed') throw new CoreError(409, 'This grant is already closed.');
  if (!isDate(body.date)) throw new CoreError(422, 'Enter the termination date.'); const reason = text(body.reason); if (reason.length < 20) throw new CoreError(422, 'Record the reason for termination.');
  const before = structuredClone({ status: project.status, termination: project.termination || null });
  project.termination = { date: body.date, reason: reason.slice(0, 2000), by: account.id, byName: account.name, at: now() };
  project.status = 'Closed'; project.closure.closedAt = `${body.date}T12:00:00.000Z`; project.closure.note = `Terminated: ${reason.slice(0, 300)}`;
  for (const request of project.paymentRequests.filter(r => r.status === 'Draft' || r.status === 'Requested')) { request.status = 'Follow-up'; request.note = `${request.note ? `${request.note} ` : ''}Held: the grant was terminated on ${body.date}.`; }
  queueMail(state, 'grant-terminated', granteeAccounts(state, project), { project: project.title, detail: reason.slice(0, 300) }, { href: `/core/projects/${project.id}`, countryCode: project.countryCode, projectId: project.id });
  touch(project, account, 'project.close', 'Grant terminated', before); return project;
}

export function gmsAction(state: CoreState, account: Account, projectId: string, action: string | undefined, itemId: string | undefined, body: Body) {
  const project = findProject(state, account, projectId, 'project.read');
  if (action === 'post-project') return recordPostProject(state, account, project, body);
  if (action === 'offline-import') return importOfflinePacket(state, account, project, body);
  if (isReadOnlyAtSource(project)) throw new CoreError(409, 'This grant is held in an external system and is corrected there.', 'SOURCE_READ_ONLY');
  if (action === 'agreement') return recordAgreement(state, account, project, body);
  if (action === 'matrix' && itemId === 'draft') return keepMatrixDraft(account, project, body);
  if (action === 'indicators' && itemId) return reviseIndicator(account, project, itemId, body);
  if (action === 'indicators' && !itemId) { requirePermission(account, 'project.approve', project); const before = project.indicators.length; assignIndicator(state, account, project, body, programmeStaff(account, project)); touch(project, account, 'project.edit', 'Indicator added to the grant', { indicators: before }); return project; }
  if (action === 'closing-summary') return submitClosingSummary(state, account, project, body);
  if (action === 'matrix' && !itemId) return saveMatrix(state, account, project, body);
  if (action === 'matrix' && itemId === 'submit') return submitMatrix(state, account, project);
  if (action === 'matrix' && itemId === 'decision') return decideMatrix(state, account, project, body);
  if (action === 'matrix' && itemId === 'revise') return reviseMatrix(state, account, project, body);
  if (action === 'matrix' && itemId === 'withdraw') return withdrawMatrixRevision(state, account, project);
  if (action === 'activity-reports' && !itemId) return submitActivityReport(state, account, project, body);
  if (action === 'activity-reports' && itemId) return reviewActivityReport(state, account, project, itemId, body);
  if (action === 'reports' && itemId) return editReportSections(state, account, project, itemId, body);
  if (action === 'reports') return generateReport(state, account, project, body);
  if (action === 'closure-facts') return recordClosureFact(state, account, project, body);
  if (action === 'reconciliation') return explainReconciliation(state, account, project, body);
  if (action === 'terminate') return terminateGrant(state, account, project, body);
  throw new CoreError(404, 'Endpoint not found.');
}
