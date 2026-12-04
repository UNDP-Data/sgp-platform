import { createHash, randomUUID } from 'node:crypto';
import JSZip from 'jszip';
import type { Account, CoreState, HistoryEvent, IndicatorDefinition, Project, Report } from '../shared/model';
import { assignmentFor, can, type Action } from '../shared/policy';
import { effectiveProjectPlan } from '../shared/plan';

type Body = Record<string, unknown>;
export class ReportError extends Error { constructor(message: string, readonly status = 422) { super(message); } }
const clone = <T>(value: T): T => structuredClone(value);
const now = () => new Date().toISOString();
const text = (value: unknown, fallback = '') => typeof value === 'string' ? value.trim().slice(0, 30000) : fallback;
const id = (prefix: string) => `${prefix}-${randomUUID()}`;
const finite = (value: number | null | undefined): value is number => typeof value === 'number' && Number.isFinite(value);
function cutoffDate(value: unknown): string {
  const date = text(value);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(`${date}T23:59:59.999Z`)) || new Date(`${date}T00:00:00Z`).toISOString().slice(0, 10) !== date) throw new ReportError('Choose a valid reporting date.');
  return date;
}
function selectedProjects(state: CoreState, ids: unknown): Project[] {
  if (!Array.isArray(ids) || !ids.length || ids.some(value => typeof value !== 'string')) throw new ReportError('Select at least one project.');
  const unique = [...new Set(ids as string[])];
  return unique.map(value => {
    const project = state.projects.find(item => item.id === value);
    if (!project) throw new ReportError('A selected project is unavailable.', 404);
    return project;
  });
}
function authorizedProjects(account: Account, action: Action, projects: Project[]) {
  if (!projects.length || projects.some(project => !can(account, action, project) || !can(account, 'project.read', project))) throw new ReportError('This report is unavailable for your assignment.', 403);
}
function getReport(state: CoreState, account: Account, reportId: string, action: Action): Report {
  const report = state.reports.find(item => item.id === reportId);
  if (!report) throw new ReportError('Report unavailable.', 404);
  const projects = selectedProjects(state, report.projectIds);
  authorizedProjects(account, action, projects);
  return report;
}
function checkVersion(report: Report, body: Body) {
  if (!Number.isInteger(body.expectedVersion) || body.expectedVersion !== report.version) throw new ReportError('This report changed. Reload before saving.', 409);
}
function history(state: CoreState, report: Report, account: Account, action: Action, summary: string, previous?: unknown) {
  const at = now();
  const project = state.projects.find(item => item.id === report.projectIds[0]);
  const event: HistoryEvent = { id: id('event'), at, actorId: account.id, actorName: account.name, assignmentId: assignmentFor(account, action, project)?.id || '', action, summary, before: previous, after: { status: report.status, version: report.version, snapshotChecksum: report.snapshot?.checksum } };
  report.updatedAt = at; report.history.push(event); state.audit.push(clone(event));
}
function reviewNotifications(state: CoreState, report: Report) {
  const prefix = `report-review:${report.id}:`; const projects = selectedProjects(state, report.projectIds);
  for (const notice of state.notifications.filter(notice => notice.id.startsWith(prefix))) notice.read = true;
  const recipients = report.status === 'Submitted' ? state.accounts.filter(account => projects.every(project => can(account, 'report.approve', project))) : report.status === 'Returned' ? state.accounts.filter(account => account.id === report.ownerId && projects.every(project => can(account, 'report.edit', project))) : [];
  for (const recipient of recipients) {
    const notification = { id: `${prefix}${recipient.id}`, accountId: recipient.id, title: report.status === 'Returned' ? 'Report returned' : 'Report ready for review', detail: report.title, href: `/core/portfolio?view=reports&report=${encodeURIComponent(report.id)}`, read: false, dueDate: null, delivery: 'In app' as const, createdAt: now() };
    const existing = state.notifications.find(notice => notice.id === notification.id); if (existing) Object.assign(existing, notification); else state.notifications.push(notification);
  }
}

/** A report snapshot is deliberately not a copy of private comments, visits or documents. */
type FrozenSnapshot = NonNullable<Report['snapshot']> & { indicatorDefinitions?: IndicatorDefinition[]; cutoff?: string };
const REPORT_PROJECT_FIELDS: readonly (keyof Project)[] = ['id', 'agencyId', 'countryCode', 'organizationId', 'version', 'createdAt', 'updatedAt', 'history', 'sourceIds', 'title', 'summary', 'countryName', 'programmeId', 'programme', 'donors', 'phases', 'theme', 'lead', 'status', 'applicationId', 'plannedStart', 'plannedEnd', 'revisedEnd', 'grantAmount', 'currency', 'location', 'activities', 'indicators', 'cofinancing', 'instalments', 'paymentRequests', 'finance', 'visits', 'issues', 'changes', 'closure', 'strategyId'];
export function buildReportSnapshot(projects: Project[], cutoff: string, generatedAt = now(), definitions: IndicatorDefinition[] = []): FrozenSnapshot {
  cutoffDate(cutoff);
  const end = `${cutoff}T23:59:59.999Z`;
  const captured = projects.map(source => {
    // An explicit record allowlist prevents newly introduced private domain fields
    // (such as community feedback and reopening reasons) entering saved reports.
    const project = effectiveProjectPlan(clone(Object.fromEntries(REPORT_PROJECT_FIELDS.map(field => [field, source[field]])) as Project), cutoff);
    project.indicators = project.indicators.map(indicator => ({ ...indicator, observations: indicator.observations.filter(observation => observation.date <= cutoff && observation.at <= generatedAt).map(observation => ({ ...observation, evidenceIds: [], contributor: '', enteredBy: '' })) }));
    const transactions = project.finance.transactions.filter(transaction => transaction.date <= cutoff);
    const sum = (type: string, original: number | null) => { const events = transactions.filter(transaction => transaction.type === type && transaction.currency === project.currency); return events.length ? events.reduce((total, transaction) => total + transaction.amount, 0) : original === 0 && project.finance.asOf && project.finance.asOf.slice(0, 10) <= cutoff ? 0 : null; };
    const hasOtherCurrency = transactions.some(transaction => transaction.currency !== project.currency);
    project.finance = { source: project.finance.source, asOf: project.finance.asOf, status: project.finance.status, error: project.finance.error, allocation: null, commitment: project.finance.status === 'Unavailable' || hasOtherCurrency ? null : sum('Commitment', project.finance.commitment), obligation: project.finance.status === 'Unavailable' || hasOtherCurrency ? null : sum('Obligation', project.finance.obligation), expenditure: project.finance.status === 'Unavailable' || hasOtherCurrency ? null : sum('Expenditure', project.finance.expenditure), payment: project.finance.status === 'Unavailable' || hasOtherCurrency ? null : sum('Payment', project.finance.payment), transactions: [], discrepancies: [] };
    project.activities = project.activities.map(activity => ({ ...activity, comments: [], evidenceIds: [], evidenceRationale: '', owner: '', reviewerId: null }));
    project.location = { name: project.location.sensitive ? 'Restricted location' : project.location.name, latitude: project.location.sensitive ? null : project.location.latitude, longitude: project.location.sensitive ? null : project.location.longitude, sensitive: project.location.sensitive };
    project.visits = []; project.issues = []; project.history = []; project.changes = [];
    project.paymentRequests = []; project.instalments = [];
    project.cofinancing = project.cofinancing.filter(contribution => !/^\d{4}-\d{2}-\d{2}$/.test(contribution.period) || contribution.period <= cutoff).map(contribution => ({ ...contribution, evidenceId: undefined }));
    project.lead = ''; project.closure.note = '';
    if (project.closure.closedAt && project.closure.closedAt > end) project.closure.closedAt = null;
    return project;
  });
  const indicatorDefinitions = clone(definitions.filter(definition => captured.some(project => project.indicators.some(indicator => indicator.definitionId === definition.id))));
  return { projects: captured, generatedAt, cutoff, indicatorDefinitions, checksum: `sha256:${createHash('sha256').update(JSON.stringify({ cutoff, projects: captured, indicatorDefinitions })).digest('hex')}` };
}

export type ReportMeasures = { projectCount: number; currencies: Record<string, { approved: number | null; knownAmounts: number; missingAmounts: number }>; indicators: { id: string; name: string; unit: string; aggregation: string; value: number | null; known: number; missing: number; reason: string | null }[]; missing: string[] };
export function reportMeasures(snapshot: NonNullable<Report['snapshot']>, definitions: IndicatorDefinition[]): ReportMeasures {
  const currencies: ReportMeasures['currencies'] = {}; const missing: string[] = [];
  for (const project of snapshot.projects) {
    const currency = currencies[project.currency] ||= { approved: null, knownAmounts: 0, missingAmounts: 0 };
    if (finite(project.grantAmount)) { currency.approved = (currency.approved ?? 0) + project.grantAmount; currency.knownAmounts += 1; }
    else { currency.missingAmounts += 1; missing.push(`${project.title}: grant amount`); }
    for (const metric of ['commitment', 'obligation', 'expenditure', 'payment'] as const) if (!finite(project.finance[metric])) missing.push(`${project.title}: ${metric}`);
  }
  const definitionIds = [...new Set(snapshot.projects.flatMap(project => project.indicators.map(indicator => indicator.definitionId)))];
  const indicators = definitionIds.map(definitionId => {
    const definition = definitions.find(item => item.id === definitionId);
    const records = snapshot.projects.flatMap(project => project.indicators.filter(indicator => indicator.definitionId === definitionId).map(indicator => {
      const latest = [...indicator.observations].sort((a, b) => b.date.localeCompare(a.date) || b.at.localeCompare(a.at))[0];
      if (!latest || !finite(latest.value)) missing.push(`${project.title}: ${definition?.name || definitionId}`);
      return { projectId: project.id, observation: latest };
    }));
    const known = records.filter(record => finite(record.observation?.value));
    const groups = known.map(record => record.observation.group).filter(Boolean);
    const overlap = new Set(groups).size !== groups.length;
    let value: number | null = null; let reason: string | null = null;
    if (!definition) reason = 'Indicator definition unavailable';
    else if (overlap) reason = 'Overlapping populations require review';
    else if (definition.aggregation === 'sum') value = known.length ? known.reduce((total, record) => total + (record.observation.value || 0), 0) : null;
    else if (known.length === 1) value = known[0].observation.value;
    else if (known.length > 1) reason = definition.aggregation === 'distinct' ? 'Distinct populations are not additive' : 'Latest values are shown by project';
    return { id: definitionId, name: definition?.name || definitionId, unit: definition?.unit || '', aggregation: definition?.aggregation || 'unknown', value, known: known.length, missing: records.length - known.length, reason };
  });
  return { projectCount: snapshot.projects.length, currencies, indicators, missing };
}

/** Layout versions. Each is a sample until the official template for that report is supplied. */
export const TEMPLATE_VERSIONS: Partial<Record<Report['kind'], string>> = { AMR: 'sample-amr-v1', Donor: 'sample-donor-v1', Factsheet: 'sample-factsheet-v1' };
export function createReport(state: CoreState, account: Account, body: Body): Report {
  const projects = selectedProjects(state, body.projectIds); authorizedProjects(account, 'report.edit', projects);
  const kinds: Report['kind'][] = ['Interim', 'Final', 'AMR', 'Donor', 'Factsheet'];
  const kind = kinds.includes(body.kind as Report['kind']) ? body.kind as Report['kind'] : 'Interim';
  const cutoff = cutoffDate(body.cutoff); const at = now();
  const periodStart = body.periodStart ? cutoffDate(body.periodStart) : undefined; if (periodStart && periodStart > cutoff) throw new ReportError('The reporting period starts before it ends.');
  // A correction starts from an approved report and names it, so the lineage stays readable.
  const corrected = body.supersedesId ? state.reports.find(r => r.id === body.supersedesId) : undefined;
  if (body.supersedesId) { if (!corrected || !can(account, 'report.read', corrected)) throw new ReportError('The report to correct was not found.', 404); if (corrected.status !== 'Approved') throw new ReportError('Only an approved report is corrected this way. A draft or returned report is edited directly.', 409); if (state.reports.some(r => r.supersedesId === corrected.id && r.status !== 'Approved')) throw new ReportError('A correction of this report is already in progress.', 409); if (text(body.correctionReason).length < 10) throw new ReportError('Say what the correction is for.'); }
  const snapshot = buildReportSnapshot(projects, cutoff, at, state.indicators);
  const report: Report = { id: id('report'), agencyId: projects[0].agencyId, countryCode: projects[0].countryCode, projectId: projects.length === 1 ? projects[0].id : undefined, organizationId: projects.every(project => project.organizationId === projects[0].organizationId) ? projects[0].organizationId : undefined, ownerId: account.id, title: text(body.title, `${kind} · ${cutoff}`), kind, projectIds: projects.map(project => project.id), cutoff, status: 'Draft', narrative: text(body.narrative), periodStart, supersedesId: corrected?.id, correctionReason: corrected ? text(body.correctionReason) : undefined, examples: Array.isArray(body.examples) ? (body.examples as unknown[]).map(String).filter(x => projects.some(p => p.id === x)).slice(0, 6) : undefined, templateVersion: TEMPLATE_VERSIONS[kind] || 'illustrative-local-v1', indicatorVersion: 'captured-definitions-v1', missing: reportMeasures(snapshot, state.indicators).missing, snapshot, comments: [], submittedVersions: [], approvedBy: null, version: 1, createdAt: at, updatedAt: at, history: [] };
  state.reports.push(report); history(state, report, account, 'report.edit', 'Created report draft'); return readReport(state, account, report.id);
}
export function updateReport(state: CoreState, account: Account, reportId: string, body: Body): Report {
  const report = getReport(state, account, reportId, 'report.edit'); checkVersion(report, body);
  if (!['Draft', 'Returned'].includes(report.status)) throw new ReportError('Only a draft or returned report can be edited.', 409);
  const previous = { title: report.title, narrative: report.narrative, cutoff: report.cutoff, version: report.version };
  const candidate = clone(report);
  if ('title' in body) candidate.title = text(body.title);
  if ('narrative' in body) candidate.narrative = text(body.narrative);
  if ('cutoff' in body) candidate.cutoff = cutoffDate(body.cutoff);
  if ('periodStart' in body) { candidate.periodStart = body.periodStart ? cutoffDate(body.periodStart) : undefined; if (candidate.periodStart && candidate.periodStart > candidate.cutoff) throw new ReportError('The reporting period starts before it ends.'); }
  if ('examples' in body) candidate.examples = Array.isArray(body.examples) ? (body.examples as unknown[]).map(String).filter(x => candidate.projectIds.includes(x)).slice(0, 6) : undefined;
  if ('projectIds' in body) {
    const projects = selectedProjects(state, body.projectIds); authorizedProjects(account, 'report.edit', projects);
    candidate.projectIds = projects.map(project => project.id); candidate.agencyId = projects[0].agencyId; candidate.countryCode = projects[0].countryCode; candidate.projectId = projects.length === 1 ? projects[0].id : undefined;
    candidate.organizationId = projects.every(project => project.organizationId === projects[0].organizationId) ? projects[0].organizationId : undefined;
  }
  candidate.snapshot = buildReportSnapshot(selectedProjects(state, candidate.projectIds), candidate.cutoff, now(), state.indicators);
  candidate.missing = reportMeasures(candidate.snapshot, state.indicators).missing;
  Object.assign(report, candidate, { status: 'Draft', version: report.version + 1 });
  history(state, report, account, 'report.edit', 'Updated report draft', previous); return readReport(state, account, reportId);
}
export function transitionReport(state: CoreState, account: Account, reportId: string, action: 'submit' | 'return' | 'approve', body: Body): Report {
  const permission = action === 'submit' ? 'report.submit' : 'report.approve';
  const report = getReport(state, account, reportId, permission); checkVersion(report, body);
  const previous = { status: report.status, version: report.version }; const at = now();
  if (action === 'submit') {
    if (!['Draft', 'Returned'].includes(report.status)) throw new ReportError('This report cannot be submitted from its current state.', 409);
    if (!report.title || !report.narrative.trim()) throw new ReportError('Add a title and report summary before submitting.');
    report.snapshot = buildReportSnapshot(selectedProjects(state, report.projectIds), report.cutoff, at, state.indicators);
    report.missing = reportMeasures(report.snapshot, state.indicators).missing;
    if (report.returned) { const changeNote = text(body.changeNote); if (changeNote.length < 10) throw new ReportError('Say what changed since the report was returned.'); report.comments.push({ id: id('comment'), authorId: account.id, authorName: account.name, text: `Changes made: ${changeNote}`, at }); report.returned = undefined; }
    report.status = 'Submitted'; report.approvedBy = null;
    report.submittedVersions.push({ version: report.version, at, snapshot: clone(report.snapshot), narrative: report.narrative });
  } else {
    if (report.status !== 'Submitted') throw new ReportError('Only a submitted report can be reviewed.', 409);
    const note = text(body.note || body.comment || body.reason);
    if (action === 'return' && !note) throw new ReportError('Explain what needs to change.');
    if (action === 'approve' && report.missing.length && (body.acceptMissing !== true || !note)) throw new ReportError('Resolve missing values or record why approval accepts them.');
    if (note) report.comments.push({ id: id('comment'), authorId: account.id, authorName: account.name, text: note, at });
    report.status = action === 'return' ? 'Returned' : 'Approved';
    if (action === 'return') report.returned = { at, byName: account.name };
    if (action === 'approve' && report.supersedesId) { const earlier = state.reports.find(r => r.id === report.supersedesId); if (earlier) earlier.supersededBy = report.id; }
    report.approvedBy = action === 'approve' ? account.id : null;
  }
  report.version += 1; history(state, report, account, permission, action === 'submit' ? 'Submitted report version' : action === 'return' ? 'Returned report with feedback' : 'Approved report snapshot', previous);
  reviewNotifications(state, report);
  return readReport(state, account, reportId);
}

/** Enforce current record scopes on immutable snapshots as well as on live records. */
export function readReport(state: CoreState, account: Account, reportId: string): Report {
  const report = clone(getReport(state, account, reportId, 'report.read'));
  const redact = (snapshot: Report['snapshot']) => {
    if (!snapshot) return;
    for (const project of snapshot.projects) {
      const current = state.projects.find(item => item.id === project.id);
      if (!current || !can(account, 'project.read', current)) throw new ReportError('Report unavailable.', 403);
      delete project.finance.imports;
      delete project.feedback; delete project.closureHistory; delete project.location.countryExceptionReason;
      if (!can(account, 'finance.read', current)) {
        project.grantAmount = null; project.cofinancing = [];
        project.activities = project.activities.map(activity => ({ ...activity, plannedCost: null }));
        project.finance = { source: '', asOf: null, status: 'Unavailable', error: null, allocation: null, commitment: null, obligation: null, expenditure: null, payment: null, transactions: [], discrepancies: [] };
      }
    }
  };
  redact(report.snapshot);
  if (report.structure && report.projectIds.some(id => { const current = state.projects.find(item => item.id === id); return !current || !can(account, 'finance.read', current); })) report.structure.sections = report.structure.sections.filter(section => !section.finance);
  for (const version of report.submittedVersions) redact(version.snapshot as Report['snapshot']);
  return report;
}

/** String cells are protected against spreadsheet formula interpretation; numeric values remain numeric. */
export function csvCell(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'number') return Number.isFinite(value) ? String(value) : '';
  let cell = String(value);
  if (/^[\s\u0000-\u001f]*[=+\-@]/.test(cell) || /^[\t\r\n]/.test(cell)) cell = `'${cell}`;
  return `"${cell.replaceAll('"', '""')}"`;
}
export function reportContent(state: CoreState, account: Account, reportId: string) {
  const report = readReport(state, account, reportId);
  authorizedProjects(account, 'export', selectedProjects(state, report.projectIds));
  if (!report.snapshot) throw new ReportError('Generate a report snapshot first.');
  const definitions = (report.snapshot as FrozenSnapshot).indicatorDefinitions || state.indicators;
  const rows: unknown[][] = [['Project ID', 'Project', 'Country', 'Status', 'Grant amount', 'Currency', 'Commitment', 'Obligation', 'Expenditure', 'Payment', 'Indicator', 'Unit', 'Baseline', 'Target', 'Observed', 'Observation date']];
  for (const project of report.snapshot.projects) {
    const projectCells = [project.id, project.title, project.countryCode, project.status, project.grantAmount, project.currency, project.finance.commitment, project.finance.obligation, project.finance.expenditure, project.finance.payment];
    if (!project.indicators.length) rows.push(projectCells);
    for (const indicator of project.indicators) {
      const definition = definitions.find(item => item.id === indicator.definitionId);
      const latest = [...indicator.observations].sort((a, b) => b.date.localeCompare(a.date) || b.at.localeCompare(a.at))[0];
      rows.push([...projectCells, definition?.name || indicator.definitionId, definition?.unit || '', indicator.baseline, indicator.target, latest?.value ?? null, latest?.date || '']);
    }
  }
  return { id: report.id, title: report.title, kind: report.kind, cutoff: report.cutoff, status: report.status, narrative: report.narrative, templateVersion: report.templateVersion, indicatorVersion: report.indicatorVersion, capturedAt: report.snapshot.generatedAt, sourceChecksum: report.snapshot.checksum, measures: reportMeasures(report.snapshot, definitions), rows };
}
function metadataRows(content: ReturnType<typeof reportContent>): unknown[][] {
  return [['Report', content.title], ['Kind', content.kind], ['Template', content.templateVersion], ['Indicator definitions', content.indicatorVersion], ['Cutoff', content.cutoff], ['Status', content.status], ['Captured', content.capturedAt], ['Snapshot checksum', content.sourceChecksum], ['Summary', content.narrative]];
}
export function reportCsv(state: CoreState, account: Account, reportId: string): string {
  const content = reportContent(state, account, reportId);
  return [...metadataRows(content), [], ...content.rows].map(row => row.map(csvCell).join(',')).join('\r\n');
}

const xml = (value: unknown): string => String(value).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/[<>&"']/g, character => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' }[character]!));
function columnName(index: number): string { let result = ''; for (let value = index + 1; value > 0; value = Math.floor((value - 1) / 26)) result = String.fromCharCode(65 + (value - 1) % 26) + result; return result; }
function worksheet(rows: unknown[][]): string {
  const body = rows.map((row, rowIndex) => `<row r="${rowIndex + 1}">${row.map((value, columnIndex) => {
    if (value === null || value === undefined) return '';
    const reference = `${columnName(columnIndex)}${rowIndex + 1}`;
    if (typeof value === 'number') return Number.isFinite(value) ? `<c r="${reference}"><v>${value}</v></c>` : '';
    // Inline strings never become formulas, including values beginning with =, +, -, or @.
    return `<c r="${reference}" t="inlineStr"><is><t xml:space="preserve">${xml(value)}</t></is></c>`;
  }).join('')}</row>`).join('');
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="18"/><cols><col min="1" max="16" width="24" customWidth="1"/></cols><sheetData>${body}</sheetData></worksheet>`;
}

/** Local sample workbook; a future approved donor template can replace only this adapter. */
export async function reportWorkbook(state: CoreState, account: Account, reportId: string): Promise<Buffer> {
  const content = reportContent(state, account, reportId); const zip = new JSZip();
  const measures: unknown[][] = [['Indicator', 'Unit', 'Aggregation', 'Value', 'Known', 'Missing', 'Reason'], ...content.measures.indicators.map(indicator => [indicator.name, indicator.unit, indicator.aggregation, indicator.value, indicator.known, indicator.missing, indicator.reason]), [], ['Currency', 'Approved amount', 'Known amounts', 'Missing amounts'], ...Object.entries(content.measures.currencies).map(([currency, total]) => [currency, total.approved, total.knownAmounts, total.missingAmounts])];
  const sheets = [{ name: 'Report', rows: metadataRows(content) }, { name: 'Project data', rows: content.rows }, { name: 'Measures', rows: measures }];
  zip.file('[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${sheets.map((_, index) => `<Override PartName="/xl/worksheets/sheet${index + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`);
  zip.file('_rels/.rels', '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>');
  zip.file('xl/workbook.xml', `<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${sheets.map((sheet, index) => `<sheet name="${xml(sheet.name)}" sheetId="${index + 1}" r:id="rId${index + 1}"/>`).join('')}</sheets></workbook>`);
  zip.file('xl/_rels/workbook.xml.rels', `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_, index) => `<Relationship Id="rId${index + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${index + 1}.xml"/>`).join('')}</Relationships>`);
  for (const [index, sheet] of sheets.entries()) zip.file(`xl/worksheets/sheet${index + 1}.xml`, worksheet(sheet.rows));
  return zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
}
