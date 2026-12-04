import { createHash, randomUUID } from 'node:crypto';
import { grantCalendar, propagateEndDate } from '../shared/calendar';
import type { Account, Application, Asset, Bootstrap, CoreState, Notification, Organization, Project, ScopedRecord, Versioned, RoleAssignment, Visit } from '../shared/model';
import { CORE_ROLES, ROLE_LABELS } from '../shared/model';
import { activeAssignment, assignmentFor, can, canGrantAssignment, effectiveActions, isOnlyApplicant, type Action } from '../shared/policy';
import { DOCUMENT_FIELDS, applyDocumentFields, markDuplicate, scanUpload } from './integration/storage';
import { applicationDocumentGaps, documentType } from '../shared/documents';
import { regionOf } from '../shared/portfolio';
import { visibleAlbums } from './media';
import { seesSupport } from './support';
import { appointmentPatch, organizationIdentityPatch, organizationView, serverWorklist } from './records';
import { CoreError, Store } from './store';
import { availableHelpResources } from '../shared/help';
import { countryLocationCheck } from './geography';
import { canonicalOrganization } from './governance';
import { readReport } from './reporting';

export type Body = Record<string, unknown>;
export const uid = (prefix: string) => `${prefix}-${randomUUID().slice(0, 8).toUpperCase()}`;
export const now = () => new Date().toISOString();
const string = (value: unknown, fallback = '') => typeof value === 'string' ? value.trim() : fallback;
function text(value: unknown, label: string) { const s = string(value); if (!s) throw new CoreError(422, `${label} is required.`); return s; }
function amount(value: unknown, label: string, nullable = false): number | null { if (value === null || value === '' || value === undefined) { if (nullable) return null; throw new CoreError(422, `${label} is required.`); } if (typeof value !== 'number' && typeof value !== 'string') throw new CoreError(422, `${label} must be numeric.`); const n = Number(value); if (!Number.isFinite(n) || n < 0) throw new CoreError(422, `${label} must be a non-negative number.`); return n; }
function date(value: unknown, label: string, optional = false) { const s = string(value); if (!s && optional) return ''; if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || !Number.isFinite(Date.parse(s)) || new Date(s).toISOString().slice(0, 10) !== s) throw new CoreError(422, `${label} must be a valid date.`); return s; }
const strings = (value: unknown): string[] => Array.isArray(value) ? [...new Set(value.map(x => string(x)).filter(Boolean))] : [];
export function requirePermission(account: Account, action: Action, record?: Partial<ScopedRecord>) { if (!can(account, action, record)) throw new CoreError(403, 'This action is outside your assignment.', 'FORBIDDEN'); }
export function expectVersion(record: Versioned, body: Body) { if (body.expectedVersion !== record.version) throw new CoreError(409, 'This record changed. Reload before saving.', 'VERSION_CONFLICT'); }
const CORPORATE_PAYLOAD_FIELDS = new Set(['sourceAuthority', 'finance', 'transactions', 'imports', 'allocation', 'commitment', 'obligation', 'expenditure', 'payment']);
function rejectCorporatePayload(body: Body) {
  if (Object.keys(body).some(key => CORPORATE_PAYLOAD_FIELDS.has(key))) throw new CoreError(422, 'Corporate source values and their provenance are read-only. Correct the source record and refresh.', 'SOURCE_READ_ONLY');
}
function requireLocalProjectFields(project: Project, fields: string[], proposed?: Project) {
  const valueAt = (record: Project, key: string) => key.split('.').reduce<unknown>((value, part) => value && typeof value === 'object' ? (value as Record<string, unknown>)[part] : undefined, record);
  const source = Object.entries(project.sourceAuthority || {}).find(([key]) => fields.some(field => key === field || key.startsWith(`${field}.`) || field.startsWith(`${key}.`)) && (!proposed || JSON.stringify(valueAt(project, key)) !== JSON.stringify(valueAt(proposed, key))));
  if (source) throw new CoreError(422, `${source[0]} is maintained in ${source[1].system}. Correct the source record and refresh.`, 'SOURCE_READ_ONLY');
}
export function touch(record: Versioned, account: Account, action: Action, summary: string, before?: unknown) {
  record.version++; record.updatedAt = now();
  const assignment = assignmentFor(account, action, record as Partial<ScopedRecord>);
  record.history.push({ id: uid('EVT'), at: now(), actorId: account.id, actorName: account.name, assignmentId: assignment?.id || '', action, summary, before, after: structuredClone({ ...record, history: [] }) });
}
function notifyTask(state: CoreState, sourceId: string, account: Account, record: ScopedRecord, permission: Action, title: string, href: string, recipients?: string[]) {
  const prefix = `task:${sourceId}:`; for (const n of state.notifications.filter(n => n.id.startsWith(prefix))) n.read = true;
  for (const person of state.accounts.filter(person => person.id !== account.id && can(person, permission, record) && (!recipients || recipients.includes(person.id)))) {
    const notice = { id: `${prefix}${person.id}`, accountId: person.id, title, detail: 'title' in record ? String(record.title) : '', href, read: false, dueDate: null, delivery: 'In app' as const, createdAt: now() }; const existing = state.notifications.find(n => n.id === notice.id); if (existing) Object.assign(existing, notice); else state.notifications.push(notice);
  }
}
export function visibleNotice(state: CoreState, account: Account, href: string) {
  const url = new URL(href, 'http://localhost'); const id = url.pathname.split('/')[3];
  if (url.pathname.startsWith('/core/projects/') && id) return state.projects.some(p => p.id === id && can(account, 'project.read', p));
  if (url.pathname.startsWith('/core/applications/') && id) return state.applications.some(a => a.id === id && applicationReadable(account, a));
  const reportId = url.searchParams.get('report'); if (reportId) { try { readReport(state, account, reportId); return true; } catch { return false; } }
  const item = url.searchParams.get('item'); if (item && url.pathname.includes('publishing')) return state.publications.some(p => p.id === item && can(account, 'content.read', p));
  return true;
}
export function assignmentWithinAdmin(state: CoreState, account: Account, assignment: RoleAssignment) {
  if (canGrantAssignment(account, assignment)) return true;
  if (assignment.scope.countryCodes?.length || !assignment.scope.agencyId) return false;
  const ids = [...(assignment.scope.projectIds || []), ...(assignment.scope.contentIds || []), ...(assignment.scope.organizationIds || [])];
  if (!ids.length) return false;
  const resources = ids.map(id => [...state.projects, ...state.applications, ...state.publications, ...state.assets, ...state.organizations].find(r => r.id === id));
  if (resources.some(r => !r)) return false;
  return canGrantAssignment(account, { ...assignment, scope: { ...assignment.scope, countryCodes: [...new Set(resources.map(r => r!.countryCode))] } });
}
export function scopedAccounts(state: CoreState, account: Account) {
  requirePermission(account, 'account.manage');
  if (can(account, 'system.read')) return state.accounts.map(a => ({ ...a, assignments: a.assignments.filter(x => x.role === 'it-administrator' || assignmentWithinAdmin(state, account, x)) }));
  return state.accounts.filter(a => a.id === account.id || a.assignments.some(x => assignmentWithinAdmin(state, account, x))).map(a => ({ ...a, assignments: a.assignments.filter(x => a.id === account.id || assignmentWithinAdmin(state, account, x)) }));
}
export function canManageSupport(state: CoreState, account: Account, requesterId: string) {
  if (requesterId === account.id) return true;
  const businessAdministrator = { ...account, assignments: account.assignments.filter(a => a.role === 'programme-administrator') };
  const requester = state.accounts.find(a => a.id === requesterId);
  return Boolean(requester?.assignments.some(a => assignmentWithinAdmin(state, businessAdministrator, a)));
}
export function notificationsFor(state: CoreState, account: Account): Notification[] {
  const today = now().slice(0, 10); const dueBefore = new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10); const reminders: Notification[] = [];
  const add = (type: string, id: string, dueDate: string, title: string, detail: string, href: string) => {
    if (!dueDate || dueDate > dueBefore) return;
    const noticeId = `reminder:${type}:${id}:${dueDate}:${account.id}`; const prior = state.notifications.find(n => n.id === noticeId && n.accountId === account.id);
    reminders.push({ id: noticeId, accountId: account.id, title: dueDate < today ? `${title} overdue` : `${title} due soon`, detail, href, dueDate, read: prior?.read || false, delivery: 'In app', createdAt: prior?.createdAt || `${today}T00:00:00.000Z` });
  };
  for (const p of state.projects.filter(p => p.status !== 'Closed' && can(account, 'project.read', p))) {
    for (const a of p.activities.filter(a => a.status !== 'Accepted')) if (can(account, 'activity.edit', p) || can(account, 'activity.review', p) && (!a.reviewerId || a.reviewerId === account.id)) add('activity', a.id, a.plannedEnd, 'Activity update', `${p.title} · ${a.title}`, `/core/projects/${p.id}?tab=plan`);
    if (can(account, 'project.close', p)) { add('completion', p.id, p.revisedEnd || p.plannedEnd, 'Project completion', p.title, `/core/projects/${p.id}?tab=overview`); for (const i of p.issues.filter(i => i.status === 'Open')) add('issue', i.id, i.dueDate, 'Follow-up', `${p.title} · ${i.title}`, `/core/projects/${p.id}?tab=overview`); }
    if (can(account, 'report.edit', p) || can(account, 'activity.submit', p)) for (const item of grantCalendar(p, state.reports, today).filter(i => ['interim-report', 'final-report', 'closure'].includes(i.kind) && i.state !== 'done' && (i.kind !== 'closure' || can(account, 'project.close', p)))) add(item.kind, item.key, item.date, item.label.replace(/ due$/, ''), p.title, `/core/projects/${p.id}?step=${item.step}`);
    if (can(account, 'finance.request', p)) for (const i of p.instalments) if (!p.paymentRequests.some(r => r.instalmentId === i.id && r.status === 'Matched')) add('instalment', i.id, i.dueDate, 'Instalment review', `${p.title} · ${i.label}`, `/core/projects/${p.id}?tab=finance`);
  }
  for (const call of state.calls.filter(c => c.status === 'Open' && c.closesAt >= today)) {
    const organizations = state.organizations.filter(o => o.countryCode === call.countryCode && o.agencyId === call.agencyId);
    if (organizations.some(o => can(account, 'application.edit', o))) add('call', call.id, call.closesAt, 'Application deadline', call.title, '/core/applications');
  }
  const authored = state.notifications.filter(n => n.accountId === account.id && !n.id.startsWith('reminder:') && visibleNotice(state, account, n.href));
  return [...authored, ...reminders].sort((a, b) => Number(a.read) - Number(b.read) || (a.dueDate || '9999').localeCompare(b.dueDate || '9999') || b.createdAt.localeCompare(a.createdAt));
}
export function applicationReadable(account: Account, application: Application) { return can(account, 'application.read', application) && (!application.recusals?.some(r => r.accountId === account.id) || can(account, 'application.manage', application)); }
export function assetReadable(state: CoreState, account: Account, asset: Asset) {
  const application = state.applications.find(a => a.id === asset.projectId); if (application && !applicationReadable(account, application)) return false;
  if (asset.classification === 'Restricted') return account.assignments.some(a => activeAssignment(a) && ['programme-editor', 'programme-administrator', 'project-reviewer'].includes(a.role) && can({ ...account, assignments: [a] }, 'file.read', asset));
  return account.assignments.some(a => activeAssignment(a) && can({ ...account, assignments: [a] }, 'file.read', asset) && (a.role !== 'content-editor' || asset.publicationStatus !== 'Internal'));
}
function assetIds(state: CoreState, account: Account, project: Project, value: unknown) {
  const ids = strings(value); if (ids.some(id => !state.assets.some(a => a.id === id && a.projectId === project.id && assetReadable(state, account, a)))) throw new CoreError(403, 'Evidence must belong to this project and your assignment.'); return ids;
}
export function projectView(state: CoreState, account: Account, project: Project): Project {
  const copy = structuredClone(project);
  if (copy.matrixDrafts) copy.matrixDrafts = copy.matrixDrafts[account.id] ? { [account.id]: copy.matrixDrafts[account.id] } : undefined;
  if (!can(account, 'finance.read', project)) { copy.grantAmount = null; copy.cofinancing = []; copy.instalments = []; copy.paymentRequests = []; copy.activities.forEach(a => { a.plannedCost = null; }); if (copy.matrix) { const blank = (m: { activities: Record<string, { budget: { grant: number; applicant: number; counterpart: number } }> }) => Object.values(m.activities).forEach(row => { row.budget = { grant: 0, applicant: 0, counterpart: 0 }; delete (row as { lines?: unknown }).lines; }); copy.activities.forEach(a => { delete a.budgetLines; }); delete copy.matrixDrafts; blank(copy.matrix); if (copy.matrix.baseline) blank(copy.matrix.baseline); } copy.changes = copy.changes.filter(c => c.field !== 'grantAmount'); copy.finance = { ...copy.finance, allocation: null, commitment: null, obligation: null, expenditure: null, payment: null, transactions: [], discrepancies: [], imports: [] }; }
  if (copy.sourceAuthority && !can(account, 'finance.read', project)) copy.sourceAuthority = Object.fromEntries(Object.entries(copy.sourceAuthority).filter(([field]) => !['finance', 'grantAmount', 'cofinancing', 'instalments', 'paymentRequests'].some(key => field === key || field.startsWith(`${key}.`))));
  if (copy.location.sensitive && !can(account, 'project.edit', project)) copy.location = { ...copy.location, latitude: null, longitude: null, name: 'Protected location' };
  const visibleAssetIds = new Set(state.assets.filter(a => assetReadable(state, account, a)).map(a => a.id));
  copy.feedback = (copy.feedback || []).filter(f => f.audience === 'Project team' || f.enteredBy === account.id || can(account, 'project.close', project));
  copy.activities.forEach(a => { a.evidenceIds = a.evidenceIds.filter(id => visibleAssetIds.has(id)); });
  copy.visits.forEach(v => { v.evidenceIds = v.evidenceIds.filter(id => visibleAssetIds.has(id)); if (v.captions) v.captions = Object.fromEntries(Object.entries(v.captions).filter(([id]) => v.evidenceIds.includes(id))); if (v.location.sensitive && !can(account, 'project.edit', project)) v.location = { ...v.location, latitude: null, longitude: null }; });
  // Audit before-images can contain protected amounts/coordinates. Narrow roles see event metadata only.
  if (!can(account, 'project.close', project)) copy.history = copy.history.map(({ before: _before, after: _after, ...event }) => event);
  return copy;
}

export function bootstrap(store: Store, account: Account): Bootstrap {
  const state = store.read();
  const projects = state.projects.filter(p => can(account, 'project.read', p)).map(p => projectView(state, account, p));
  const applications = state.applications.filter(a => applicationReadable(account, a));
  const sameScope = (a: ScopedRecord, b: ScopedRecord) => a.agencyId === b.agencyId && a.countryCode === b.countryCode;
  const contextApplications = state.applications.filter(a => applications.some(visible => visible.id === a.id) || projects.some(p => p.applicationId === a.id && sameScope(p, a)));
  const linkedOrganization = (o: Organization) => [...projects, ...applications].some(record => record.organizationId === o.id && sameScope(record, o));
  const readableProjects = new Set(projects.map(p => p.id));
  const scoped = (record: ScopedRecord) => can(account, 'programme.read', record) || can(account, 'project.read', record);
  const reports = state.reports.filter(r => can(account, 'report.read', r) && r.projectIds.every(id => readableProjects.has(id))).map(r => readReport(state, account, r.id));
  const it = can(account, 'system.read'); const admin = can(account, 'account.manage');
  const technical = it ? { ...state.technical, accounts: state.accounts.length, sessions: store.sessionCount(), storageBytes: store.storageBytes() } : admin ? { services: [], jobs: [], accounts: scopedAccounts(state, account).length, sessions: 0, storageBytes: 0 } : null;
  return {
    helpResources: availableHelpResources(account, '', { includePrevious: true }), account, accounts: state.accounts.map(a => ({ id: a.id, name: a.name, initials: a.initials, roleLabel: `${a.title ? `${a.title} · ` : ''}${a.assignments.map(x => ROLE_LABELS[x.role]).join(' + ')}` })),
    projects, applications,
    calls: state.calls.filter(c => scoped(c) || contextApplications.some(a => a.callId === c.id && sameScope(a, c)) || can(account, 'application.edit', { ...c, organizationId: account.assignments.find(a => a.role === 'applicant-grantee')?.scope.organizationIds?.[0] })),
    albums: visibleAlbums(state, account), worklist: serverWorklist(state, account), organizations: state.organizations.filter(o => scoped(o) || linkedOrganization(o)).map(o => organizationView(account, o)), assets: state.assets.filter(a => assetReadable(state, account, a)).map(a => ({ ...a, versions: a.versions.map(v => ({ ...v, fileKey: null })) })), reports,
    publications: state.publications.filter(p => can(account, 'content.read', p) || can(account, 'content.edit', p)), indicators: projects.length || can(account, 'programme.edit') ? state.indicators : [],
    people: state.people.filter(scoped), strategies: state.strategies.filter(s => scoped(s) || projects.some(p => p.strategyId === s.id && sameScope(p, s))), notifications: notificationsFor(state, account), technical,
    support: state.support.filter(s => seesSupport(account, s, canManageSupport(state, account, s.accountId))), subscriptions: state.subscriptions.find(s => s.accountId === account.id) || { subscribed: false, themes: [] },
    permissions: effectiveActions(account), environment: 'Local prototype', revision: store.revision()
  };
}

export function createProject(state: CoreState, account: Account, body: Body, application?: Application): Project {
  rejectCorporatePayload(body);
  const organizationId = text(body.organizationId ?? application?.organizationId, 'Organization');
  const organization = state.organizations.find(o => o.id === organizationId); if (!organization) throw new CoreError(422, 'Choose an existing organization.');
  if (body.countryCode !== undefined && string(body.countryCode) !== organization.countryCode) throw new CoreError(422, 'Choose an organization in the selected country.');
  requirePermission(account, 'project.create', organization);
  const timestamp = now(); const id = uid('PRJ'); const countryName = state.projects.find(project => project.countryCode === organization.countryCode && project.countryName)?.countryName || organization.countryCode;
  const p: Project = { id, agencyId: organization.agencyId, countryCode: organization.countryCode, countryName, organizationId, version: 1, createdAt: timestamp, updatedAt: timestamp, history: [],
    title: text(body.title ?? application?.title, 'Project title'), summary: string(body.summary ?? application?.summary), sourceIds: strings([...strings(body.sourceIds), body.sourceId]), programmeId: `PRG-${organization.countryCode}`, programme: `${countryName} · OP8`, donors: strings(body.donors).length ? strings(body.donors) : ['GEF'], phases: strings(body.phases).length ? strings(body.phases) : ['OP8'], theme: string(body.theme, 'Biodiversity'), lead: account.name, status: 'Starting', applicationId: application?.id || null,
    plannedStart: date(body.plannedStart ?? application?.startDate, 'Start date', true), plannedEnd: date(body.plannedEnd ?? application?.endDate, 'End date', true), revisedEnd: null, grantAmount: amount(body.grantAmount ?? application?.requestedAmount, 'Grant amount', true), currency: string(body.currency ?? application?.currency, 'USD'),
    location: { name: '', latitude: null, longitude: null, sensitive: false }, activities: [], indicators: state.indicators.filter(i => i.active && (!i.countryCode || i.countryCode === organization.countryCode)).map(i => ({ id: uid('PI'), definitionId: i.id, baseline: null, target: null, observations: [] })), cofinancing: [], instalments: [], paymentRequests: [],
    finance: { source: 'Quantum · synthetic adapter', asOf: null, status: 'Unavailable', error: 'No source snapshot linked.', allocation: null, commitment: null, obligation: null, expenditure: null, payment: null, transactions: [], discrepancies: [] }, visits: [], issues: [], changes: [], closure: { technicalReportAccepted: false, financialClearance: false, assetsResolved: false, closedAt: null, note: '' }, strategyId: state.strategies.filter(s => s.countryCode === organization.countryCode && s.agencyId === organization.agencyId).sort((a, b) => b.version - a.version)[0]?.id || null };
  if (p.plannedStart && p.plannedEnd && p.plannedStart > p.plannedEnd) throw new CoreError(422, 'End date must follow start date.');
  if (application?.workplan) p.activities = application.workplan.map(row => ({ id: uid('ACT'), title: row.title, description: '', owner: '', plannedStart: row.startDate, plannedEnd: row.endDate, plannedCost: row.cost, progress: 0, status: 'Draft', reviewerId: null, evidenceIds: [], evidenceRationale: '', comments: [], version: 1 }));
  if (application?.results?.length) p.indicators = application.results.map(row => { let definition = state.indicators.find(i => i.name === row.indicator && i.unit === row.unit && (!i.countryCode || i.countryCode === p.countryCode)); if (!definition) { definition = { id: uid('IND'), code: row.id, name: row.indicator, unit: row.unit, framework: 'Application results', aggregation: 'latest', description: '', active: true, countryCode: p.countryCode, version: 1 }; state.indicators.push(definition); } return { id: uid('PI'), definitionId: definition.id, baseline: row.baseline, target: row.target, observations: [] }; });
  state.projects.push(p); return p;
}

export function createApplication(state: CoreState, account: Account, body: Body): Application {
  const call = state.calls.find(c => c.id === body.callId); const organization = state.organizations.find(o => o.id === body.organizationId);
  if (!call || !organization || organization.countryCode !== call.countryCode || organization.agencyId !== call.agencyId) throw new CoreError(422, 'Choose a call and organization in the same country and agency.');
  requirePermission(account, 'application.edit', organization); if (call.status !== 'Open') throw new CoreError(422, 'This call is not open.');
  const timestamp = now(); const a: Application = { id: uid('APP'), agencyId: call.agencyId, countryCode: call.countryCode, organizationId: organization.id, ownerId: account.id, version: 1, createdAt: timestamp, updatedAt: timestamp, history: [], callId: call.id, callVersion: call.formVersion, callSnapshot: { title: call.title, formVersion: call.formVersion, criteria: [...call.criteria], closesAt: call.closesAt, maximumAmount: call.maximumAmount, currency: call.currency }, title: string(body.title, 'Untitled application'), summary: '', rationale: '', objectives: '', requestedAmount: null, currency: call.currency, startDate: '', endDate: '', contactName: account.name, contactEmail: account.email, status: 'Draft', enteredBy: account.id, onBehalfOf: string(body.onBehalfOf), reviewerIds: [], comments: [], evidenceIds: [], screening: call.criteria.map(rule => ({ rule, outcome: 'Pending', note: '' })), reviews: [], submittedVersions: [], projectId: null, decisionNote: '', workplan: [], results: [], budget: [] }; state.applications.push(a); return a;
}

function screeningRules(application: Application): string[] {
  const snapshot = application.callSnapshot;
  if (!snapshot?.formVersion || !Array.isArray(snapshot.criteria) || snapshot.criteria.some(rule => typeof rule !== 'string' || !rule.trim()) || new Set(snapshot.criteria).size !== snapshot.criteria.length) {
    throw new CoreError(409, 'The saved call rules are unavailable. Restore the application call version before screening.', 'SCREENING_RULES_UNAVAILABLE');
  }
  const submitted = application.submittedVersions.at(-1)?.data;
  const submittedSnapshot = submitted?.callSnapshot as Application['callSnapshot'];
  if ((application.callVersion && application.callVersion !== snapshot.formVersion)
    || (submitted?.callId && submitted.callId !== application.callId)
    || (submitted?.callVersion && submitted.callVersion !== snapshot.formVersion)
    || (submittedSnapshot && (submittedSnapshot.formVersion !== snapshot.formVersion || JSON.stringify(submittedSnapshot.criteria) !== JSON.stringify(snapshot.criteria)))) {
    throw new CoreError(409, 'Screening must use the call rules saved with this submission.', 'SCREENING_VERSION_CONFLICT');
  }
  return snapshot.criteria;
}

function validatedScreening(application: Application, value: unknown, requireComplete = false): Application['screening'] {
  const rules = screeningRules(application);
  if (!Array.isArray(value)) throw new CoreError(422, 'Screening must be a list.');
  const rows = value.map(item => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) throw new CoreError(422, 'Each screening check needs its call rule, outcome and note.');
    const row = item as Body;
    if (!['Pending', 'Pass', 'Concern'].includes(String(row.outcome))) throw new CoreError(422, 'Choose a screening outcome.');
    const rule = text(row.rule, 'Rule'); const note = string(row.note);
    if (row.outcome !== 'Pending' && !note) throw new CoreError(422, 'Explain each completed screening check.', 'SCREENING_REASON_REQUIRED', [rule]);
    return { rule, outcome: row.outcome as 'Pending' | 'Pass' | 'Concern', note };
  });
  if (rows.length !== rules.length || new Set(rows.map(row => row.rule)).size !== rows.length || rows.some(row => !rules.includes(row.rule))) {
    throw new CoreError(422, 'Include every saved call rule exactly once; screening rules cannot be added or removed.', 'SCREENING_RULES_MISMATCH');
  }
  const pending = rows.filter(row => row.outcome === 'Pending').map(row => row.rule);
  if (requireComplete && pending.length) throw new CoreError(422, 'Complete administrative screening before technical review or award approval.', 'SCREENING_INCOMPLETE', pending);
  return rules.map(rule => rows.find(row => row.rule === rule)!);
}

export function applicationAction(state: CoreState, account: Account, id: string, action: string, body: Body): Application | Project {
  const a = state.applications.find(a => a.id === id); if (!a || !applicationReadable(account, a)) throw new CoreError(404, 'Application not found in your assignment.'); expectVersion(a, body);
  let permission: Action = 'application.edit';
  if (action === 'update') {
    const management = Object.keys(body).some(key => ['reviewerIds', 'screening'].includes(key));
    if (management) requirePermission(account, 'application.manage', a);
    const contentFields = Object.keys(body).filter(key => !['expectedVersion', 'reviewerIds', 'screening'].includes(key));
    if (contentFields.length) { requirePermission(account, 'application.edit', a); if (!['Draft', 'Changes requested'].includes(a.status)) throw new CoreError(409, 'Request a revision before changing submitted content.'); }
    else permission = 'application.manage';
    const allowed = ['title', 'summary', 'rationale', 'objectives', 'requestedAmount', 'startDate', 'endDate', 'contactName', 'contactEmail', 'onBehalfOf', 'reviewerIds', 'screening', 'evidenceIds', 'workplan', 'results', 'budget'];
    if (Object.keys(body).some(k => k !== 'expectedVersion' && !allowed.includes(k))) throw new CoreError(422, 'Unsupported application field.');
    if (body.screening !== undefined && ['Approved', 'Unsuccessful', 'Withdrawn'].includes(a.status)) throw new CoreError(409, 'Screening is preserved with the final application outcome.');
    const screening = body.screening === undefined ? undefined : validatedScreening(a, body.screening);
    for (const key of ['title', 'summary', 'rationale', 'objectives', 'contactName', 'contactEmail', 'onBehalfOf'] as const) if (body[key] !== undefined) a[key] = string(body[key]);
    for (const key of ['startDate', 'endDate'] as const) if (body[key] !== undefined) a[key] = date(body[key], key, true);
    if (a.startDate && a.endDate && a.startDate > a.endDate) throw new CoreError(422, 'End date must follow start date.');
    if (body.requestedAmount !== undefined) a.requestedAmount = amount(body.requestedAmount, 'Requested amount', true);
    if (body.reviewerIds !== undefined) { const ids = strings(body.reviewerIds); if (ids.some(id => !state.accounts.some(person => person.id === id && can(person, 'application.review', a)))) throw new CoreError(422, 'Reviewers need an assignment to this application.'); a.reviewerIds = ids; }
    if (screening !== undefined) a.screening = screening;
    if (body.evidenceIds !== undefined) { const ids = strings(body.evidenceIds); if (ids.some(id => !state.assets.some(asset => asset.id === id && asset.organizationId === a.organizationId && assetReadable(state, account, asset)))) throw new CoreError(403, 'Evidence must be in your organization assignment.'); a.evidenceIds = ids; }
    for (const key of ['workplan', 'results', 'budget'] as const) if (body[key] !== undefined) {
      if (!Array.isArray(body[key])) throw new CoreError(422, `${key} must be a list.`);
      const rows = body[key] as Body[]; if (rows.length > 200) throw new CoreError(422, 'Too many rows.');
      if (key === 'workplan') a.workplan = rows.map(r => ({ id: string(r.id) || uid('WP'), title: string(r.title), startDate: date(r.startDate, 'Start date', true), endDate: date(r.endDate, 'End date', true), cost: amount(r.cost, 'Cost', true) }));
      if (key === 'results') a.results = rows.map(r => ({ id: string(r.id) || uid('RESULT'), indicator: string(r.indicator), unit: string(r.unit), baseline: amount(r.baseline, 'Baseline', true), target: amount(r.target, 'Target', true) }));
      if (key === 'budget') a.budget = rows.map(r => ({ id: string(r.id) || uid('BUDGET'), category: string(r.category), amount: amount(r.amount, 'Amount', true), currency: string(r.currency, a.currency).toUpperCase() }));
    }
  } else if (action === 'submit') {
    permission = 'application.submit'; requirePermission(account, permission, a); if (!['Draft', 'Changes requested'].includes(a.status)) throw new CoreError(409, 'This application cannot be submitted again.');
    const missing = ['title', 'summary', 'rationale', 'objectives', 'contactName', 'contactEmail', 'startDate', 'endDate'].filter(key => !a[key as keyof Application]); if (a.requestedAmount === null) missing.push('requestedAmount');
    if (!a.workplan?.length || a.workplan.some(row => !row.title || !row.startDate || !row.endDate || row.startDate > row.endDate)) missing.push('workplan');
    if (!a.results?.length || a.results.some(row => !row.indicator || !row.unit || row.target === null)) missing.push('results');
    if (!a.budget?.length || a.budget.some(row => !row.category || row.amount === null || !/^[A-Z]{3}$/.test(row.currency))) missing.push('budget');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(a.contactEmail)) missing.push('contactEmail');
    if (missing.length) throw new CoreError(422, 'Complete the required submission fields.', 'INCOMPLETE', missing);
    const currencyTotal = (a.budget || []).filter(row => row.currency === a.currency).reduce((sum, row) => sum + (row.amount || 0), 0); if (Math.abs(currencyTotal - (a.requestedAmount || 0)) > 0.005) throw new CoreError(422, `The ${a.currency} budget must match the requested grant amount.`);
    const call = state.calls.find(c => c.id === a.callId)!; if (call.status !== 'Open' || call.opensAt > now().slice(0, 10) || call.closesAt < now().slice(0, 10)) throw new CoreError(422, 'This call is closed.'); if (a.requestedAmount! > call.maximumAmount) throw new CoreError(422, 'Requested amount exceeds this call limit.');
    const gaps = applicationDocumentGaps(call.requiredDocuments, a, state.assets); if (gaps.length) throw new CoreError(422, `Attach the documents this call asks for: ${gaps.map(k => documentType(k)!.label.toLowerCase()).join(', ')}.`, 'DOCUMENTS_MISSING', gaps);
    a.documentCheck = { at: now(), callVersion: `${call.id} v${call.version || 1}`, required: call.requiredDocuments || [], missing: [] };
    const rules = screeningRules(a);
    const before = structuredClone(a.screening);
    a.screening = rules.map(rule => ({ rule, outcome: 'Pending', note: '' }));
    a.submittedVersions.push({ version: a.version, at: now(), data: JSON.parse(JSON.stringify({ ...a, evidenceVersions: a.evidenceIds.map(id => ({ assetId: id, versionId: state.assets.find(asset => asset.id === id)?.versions.at(-1)?.id || null })), submittedVersions: [], history: [] })) }); a.status = 'Submitted';
    if (before.some(row => row.outcome !== 'Pending' || row.note)) a.history.push({ id: uid('EVT'), at: now(), actorId: account.id, actorName: account.name, assignmentId: assignmentFor(account, permission, a)?.id || '', action: permission, summary: 'Screening reopened for a new submission', before: { screening: before }, after: { screening: structuredClone(a.screening) } });
  } else if (action === 'recuse') {
    permission = 'application.review'; requirePermission(account, permission, a); if (!a.reviewerIds.includes(account.id)) throw new CoreError(403, 'Only an assigned reviewer can recuse.'); (a.recusals ||= []).push({ accountId: account.id, reason: text(body.reason, 'Reason'), at: now() }); a.reviewerIds = a.reviewerIds.filter(id => id !== account.id);
  } else if (action === 'meeting') {
    permission = 'application.manage'; requirePermission(account, permission, a); (a.meetings ||= []).push({ id: uid('MEETING'), date: date(body.date, 'Meeting date'), attendees: strings(body.attendees), minutes: text(body.minutes, 'Minutes'), decision: string(body.decision), enteredBy: account.id, at: now() });
  } else if (action === 'review') {
    permission = 'application.review'; requirePermission(account, permission, a); if (!a.reviewerIds.includes(account.id)) throw new CoreError(403, 'This review is not assigned to you.'); if (!['Submitted', 'In review'].includes(a.status)) throw new CoreError(409, 'The application is not ready for review.'); if (!['Support', 'Revise', 'Do not support'].includes(String(body.recommendation))) throw new CoreError(422, 'Choose a recommendation.');
    validatedScreening(a, a.screening, true);
    const score = amount(body.score, 'Score', true); if (score !== null && score > 100) throw new CoreError(422, 'Score must be 0 to 100.'); a.reviews.push({ id: uid('REVIEW'), reviewerId: account.id, recommendation: body.recommendation as 'Support' | 'Revise' | 'Do not support', comment: text(body.comment, 'Review comment'), score, applicationVersion: a.submittedVersions.at(-1)?.version || a.version, at: now() }); a.status = 'In review';
  } else if (action === 'comment' || action === 'comments') {
    permission = can(account, 'application.review', a) ? 'application.review' : 'application.edit'; requirePermission(account, permission, a);
    if (body.commentId) { const comment = a.comments.find(c => c.id === body.commentId); if (!comment) throw new CoreError(404, 'Comment not found.'); if (comment.authorId !== account.id && !can(account, 'application.manage', a)) throw new CoreError(403, 'Only the author or programme team can resolve this comment.'); comment.resolvedAt = body.resolved === false ? null : now(); comment.resolvedBy = body.resolved === false ? null : account.id; }
    else { if (body.replyTo && !a.comments.some(c => c.id === body.replyTo)) throw new CoreError(422, 'Reply to a comment in this application.'); a.comments.push({ id: uid('COMMENT'), authorId: account.id, authorName: account.name, text: text(body.text, 'Comment'), at: now(), section: string(body.section), replyTo: string(body.replyTo) || undefined }); }
  } else if (action === 'decision') {
    permission = body.decision === 'Changes requested' ? 'application.manage' : 'application.decide'; requirePermission(account, permission, a); if (!['Submitted', 'In review'].includes(a.status)) throw new CoreError(409, 'This application is not awaiting a decision.'); if (!['Approved', 'Unsuccessful', 'Changes requested'].includes(String(body.decision))) throw new CoreError(422, 'Choose a decision.');
    if (body.decision === 'Approved') validatedScreening(a, a.screening, true);
    a.decisionNote = text(body.note, 'Decision note'); a.status = body.decision as Application['status'];
  } else if (action === 'withdraw') {
    permission = 'application.submit'; requirePermission(account, permission, a); if (['Approved', 'Unsuccessful', 'Withdrawn'].includes(a.status)) throw new CoreError(409, 'This application has a final outcome.'); a.status = 'Withdrawn';
  } else if (action === 'project') {
    requirePermission(account, 'project.create', a); if (a.status !== 'Approved') throw new CoreError(422, 'Record an approved decision before project setup.'); if (a.projectId) return findProject(state, account, a.projectId); const p = createProject(state, account, {}, a); a.projectId = p.id; touch(a, account, 'application.manage', 'Project created from approved application'); return p;
  } else throw new CoreError(404, 'Application action not found.');
  touch(a, account, permission, `Application ${action}`);
  if (action === 'submit' || (action === 'update' && (body.screening !== undefined || body.reviewerIds !== undefined) && ['Submitted', 'In review'].includes(a.status))) {
    let ready = false;
    try { validatedScreening(a, a.screening, true); ready = true; } catch (error) { if (!(error instanceof CoreError)) throw error; }
    const assigned = ready && a.reviewerIds.length > 0;
    if (!ready) for (const notice of state.notifications.filter(notice => notice.href === `/core/applications/${a.id}` && ['Application ready for review', 'Application assigned for review'].includes(notice.title))) notice.read = true;
    notifyTask(state, a.id, account, a, assigned ? 'application.review' : 'application.manage', !ready ? 'Application needs screening' : assigned ? 'Application ready for review' : 'Application needs a reviewer', `/core/applications/${a.id}`, assigned ? a.reviewerIds : undefined);
  }
  if (action === 'recuse' || action === 'review') notifyTask(state, a.id, account, a, 'application.manage', action === 'recuse' ? 'Application needs a replacement reviewer' : 'Application review completed', `/core/applications/${a.id}`);
  if (action === 'decision') notifyTask(state, a.id, account, a, 'application.edit', `Application ${a.status.toLowerCase()}`, `/core/applications/${a.id}`, [a.ownerId || '', a.enteredBy]);
  return a;
}

export function uploadAsset(store: Store, state: CoreState, account: Account, hostId: string, hostKind: 'project' | 'application', bytes: Buffer, meta: { name: string; mime: string; assetId?: string; activityId?: string; expectedVersion?: number }) {
  const project = hostKind === 'project' ? findProject(state, account, hostId, 'file.upload') : undefined;
  const application = hostKind === 'application' ? state.applications.find(a => a.id === hostId && can(account, 'application.edit', a)) : undefined;
  if (!project && !application) throw new CoreError(404, 'Upload destination not found.');
  if (application && !['Draft', 'Changes requested'].includes(application.status)) throw new CoreError(409, 'Request a revision before changing submitted evidence.');
  if (meta.activityId && !project?.activities.some(a => a.id === meta.activityId && ['Draft', 'Returned'].includes(a.status))) throw new CoreError(422, 'Choose an editable activity in this project.');
  if (project && meta.activityId) requireLocalProjectFields(project, ['activities']);
  const host = project || application!; const checksum = createHash('sha256').update(bytes).digest('hex');
  let asset = meta.assetId ? state.assets.find(a => a.id === meta.assetId) : undefined;
  if (asset && asset.projectId !== hostId) throw new CoreError(403, 'This upload identifier belongs to another record.');
  if (asset?.activityId && project?.activities.some(a => a.id === asset!.activityId && ['Submitted', 'Accepted'].includes(a.status))) throw new CoreError(409, 'Request a revision before changing reviewed evidence.');
  if (asset?.versions.at(-1)?.checksum === checksum) return { asset: { ...asset, versions: asset.versions.map(v => ({ ...v, fileKey: null })) }, application, project };
  if (asset && asset.version !== meta.expectedVersion) throw new CoreError(409, 'Reload before adding a different file version.');
  if (!asset) {
    const timestamp = now(); asset = { id: meta.assetId || uid('ASSET'), agencyId: host.agencyId, countryCode: host.countryCode, organizationId: host.organizationId, projectId: hostId, activityId: meta.activityId || null, ownerId: account.id, name: meta.name, description: '', kind: meta.mime.startsWith('image/') ? 'Image' : meta.mime.startsWith('video/') ? 'Video' : meta.mime.startsWith('audio/') ? 'Audio' : 'Document', tags: [], credit: account.name, rights: 'Pending', consent: 'Pending', classification: 'Internal', sourceUrl: '', sourceChannel: 'Upload', availability: 'Available', versions: [], publicationStatus: 'Internal', version: 1, createdAt: timestamp, updatedAt: timestamp, history: [] }; state.assets.push(asset);
  } else { asset.version++; asset.updatedAt = now(); asset.publicationStatus = asset.publicationStatus === 'Internal' ? 'Internal' : 'Nominated'; }
  asset.scan = scanUpload(bytes, meta.name); markDuplicate(state, asset, checksum);
  const fileKey = uid('FILE'); store.putFile(fileKey, bytes, meta.mime, meta.name); asset.versions.push({ id: uid('AV'), version: asset.versions.length + 1, name: meta.name, mime: meta.mime, bytes: bytes.length, checksum, at: now(), uploadedBy: account.id, fileKey }); asset.name = meta.name; asset.kind = meta.mime.startsWith('image/') ? 'Image' : meta.mime.startsWith('video/') ? 'Video' : meta.mime.startsWith('audio/') ? 'Audio' : 'Document'; asset.availability = 'Available';
  if (project) { const activity = project.activities.find(a => a.id === meta.activityId); if (activity && !activity.evidenceIds.includes(asset.id)) activity.evidenceIds.push(asset.id); touch(project, account, 'file.upload', 'Evidence uploaded'); }
  if (application) { if (!application.evidenceIds.includes(asset.id)) application.evidenceIds.push(asset.id); touch(application, account, 'application.edit', 'Evidence uploaded'); }
  return { asset: { ...asset, versions: asset.versions.map(v => ({ ...v, fileKey: null })) }, application, project };
}

export function updateAsset(state: CoreState, account: Account, id: string, body: Body) {
  const asset = state.assets.find(a => a.id === id); if (!asset || !assetReadable(state, account, asset)) throw new CoreError(404, 'File not found.'); requirePermission(account, 'file.edit', asset); expectVersion(asset, body);
  const allowed = ['description', 'tags', 'credit', 'rights', 'consent', 'classification', 'publicationStatus', 'sourceUrl', ...DOCUMENT_FIELDS]; applyDocumentFields(state, account, asset, body); if (Object.keys(body).some(key => key !== 'expectedVersion' && !allowed.includes(key))) throw new CoreError(422, 'Unsupported file metadata field.');
  for (const key of ['description', 'credit', 'sourceUrl'] as const) if (body[key] !== undefined) asset[key] = string(body[key]); if (body.tags !== undefined) asset.tags = strings(body.tags);
  if (body.rights !== undefined) { if (!['Pending', 'Cleared'].includes(String(body.rights))) throw new CoreError(422, 'Choose rights status.'); asset.rights = body.rights as Asset['rights']; }
  if (body.consent !== undefined) { if (!['Pending', 'Granted', 'Not required'].includes(String(body.consent))) throw new CoreError(422, 'Choose consent status.'); asset.consent = body.consent as Asset['consent']; }
  if (body.classification !== undefined) { if (!['Internal', 'Restricted', 'Public'].includes(String(body.classification))) throw new CoreError(422, 'Choose classification.'); if (asset.classification === 'Restricted' && body.classification !== 'Restricted') requirePermission(account, 'content.release', asset); asset.classification = body.classification as Asset['classification']; }
  if (body.publicationStatus !== undefined) { if (!['Internal', 'Nominated', 'Approved'].includes(String(body.publicationStatus))) throw new CoreError(422, 'Publish through the content release workflow.'); if (body.publicationStatus === 'Approved') { requirePermission(account, 'content.release', asset); if (asset.rights !== 'Cleared' || asset.consent === 'Pending' || asset.classification === 'Restricted') throw new CoreError(422, 'Clear rights, consent and classification before approval.'); } asset.publicationStatus = body.publicationStatus as Asset['publicationStatus']; }
  touch(asset, account, 'file.edit', 'File details updated'); return { ...asset, versions: asset.versions.map(v => ({ ...v, fileKey: null })) };
}

export function filteredProjects(state: CoreState, account: Account, params: URLSearchParams) {
  let filters: Body = {}; if (params.has('filters')) { try { filters = JSON.parse(params.get('filters')!); } catch { throw new CoreError(400, 'Invalid filters.'); } }
  const ids = params.get('ids')?.split(',');
  const q = (params.get('q') || String(filters.q || filters.search || '')).toLowerCase(); const countries = (params.get('countries') || params.get('country') || String(filters.country || '')).split(',').filter(Boolean); const status = params.get('status') || String(filters.status || ''); const theme = params.get('theme') || String(filters.theme || ''); const from = params.get('from') || String(filters.from || ''); const to = params.get('to') || String(filters.to || '');
  return state.projects.filter(p => can(account, 'project.read', p) && (!ids || ids.includes(p.id)) && (!q || `${p.title} ${p.id} ${p.sourceIds.join(' ')} ${p.summary} ${canonicalOrganization(state, p.organizationId)?.name || ''} ${canonicalOrganization(state, p.organizationId)?.aliases.join(' ') || ''}`.toLowerCase().includes(q)) && (!countries.length || countries.includes(p.countryCode)) && (!status || status === 'All' || p.status === status) && (!theme || theme === 'All' || p.theme === theme) && (!from || p.plannedStart >= from) && (!to || p.plannedStart <= to) && (!params.get('region') || regionOf(p.countryCode) === params.get('region')) && (!params.get('phase') || p.phases.includes(params.get('phase')!)) && (!params.get('donor') || p.donors.includes(params.get('donor')!)) && (!params.get('funding') || (p.funding || 'CORE') === params.get('funding')));
}

export function batchProjects(state: CoreState, account: Account, body: Body) {
  rejectCorporatePayload(body);
  const ids = strings(body.ids); if (!ids.length || ids.length > 200) throw new CoreError(422, 'Select 1 to 200 projects.');
  const patch = body.patch && typeof body.patch === 'object' ? body.patch as Body : {}; const allowed = ['theme', 'lead', 'strategyId']; if (!Object.keys(patch).length || Object.keys(patch).some(k => !allowed.includes(k))) throw new CoreError(422, 'Batch editing supports theme, lead and strategy only.');
  const versions = body.versions && typeof body.versions === 'object' ? body.versions as Record<string, number> : {};
  const projects = ids.map(id => findProject(state, account, id, 'project.edit')); if (projects.some(p => isOnlyApplicant(account, p))) throw new CoreError(403, 'Programme editing is required for batch changes.');
  if (body.mode !== 'apply' && body.mode !== 'preview') throw new CoreError(422, 'Preview changes before applying them.');
  // Each row is checked on its own, so one record that cannot take the change does not hide the state of the others.
  const check = (p: Project): string | null => {
    try {
      if (patch.strategyId && !state.strategies.some(s => s.id === patch.strategyId && s.countryCode === p.countryCode && s.agencyId === p.agencyId)) return 'Strategy must match each project country and agency.';
      if (patch.theme !== undefined && !string(patch.theme).trim()) return 'Enter a theme.';
      return null;
    } catch (error) { return error instanceof Error ? error.message : 'This record cannot take the change.'; }
  };
  const errors = new Map<string, CoreError | Error>();
  const checked = projects.map(p => { let reason: string | null = null; try { if (body.mode === 'apply') expectVersion(p, { expectedVersion: versions[p.id] }); requireLocalProjectFields(p, Object.keys(patch)); reason = check(p); if (reason) errors.set(p.id, new CoreError(422, reason)); } catch (error) { errors.set(p.id, error as Error); reason = (error as Error).message; } return { p, reason }; });
  // Without a row report the first failure stops the whole batch, before any row changes.
  if (!body.report && !body.skipInvalid && errors.size) throw [...errors.values()][0];
  const changes = checked.map(({ p, reason }) => { const before = Object.fromEntries(Object.keys(patch).map(k => [k, p[k as keyof Project]])); return { id: p.id, title: p.title, version: p.version, before, after: patch, valid: !reason, reason, unchanged: Object.keys(patch).every(k => String(before[k] ?? '') === String(patch[k] ?? '')) }; });
  if (body.mode === 'apply') {
    if (errors.size && !body.skipInvalid) throw [...errors.values()][0];
    for (const p of projects) { const row = changes.find(c => c.id === p.id)!; if (!row.valid || row.unchanged) continue; if (patch.theme !== undefined) p.theme = text(patch.theme, 'Theme'); if (patch.lead !== undefined) p.lead = string(patch.lead); if (patch.strategyId !== undefined) p.strategyId = string(patch.strategyId) || null; touch(p, account, 'project.edit', string(body.note) ? `Batch metadata correction: ${string(body.note).slice(0, 160)}` : 'Batch metadata correction', row.before); }
  }
  return { mode: body.mode, changes, applied: body.mode === 'apply' ? changes.filter(c => c.valid && !c.unchanged).length : 0 };
}

export function setupRecord(state: CoreState, account: Account, collection: string, id: string | undefined, body: Body) {
  const timestamp = now(); const countryCode = string(body.countryCode); const scope = { id: id || uid('REF'), agencyId: 'UNDP', countryCode };
  if (collection === 'indicators') {
    const existing = state.indicators.find(i => i.id === id); const effectiveCountry = existing?.countryCode || countryCode; requirePermission(account, 'programme.edit', { ...scope, countryCode: effectiveCountry });
    const row = { id: existing?.id || scope.id, code: text(body.code ?? existing?.code, 'Indicator code'), name: text(body.name ?? existing?.name, 'Indicator name'), unit: text(body.unit ?? existing?.unit, 'Unit'), framework: string(body.framework, existing?.framework || 'Programme'), aggregation: String(body.aggregation || existing?.aggregation || 'latest') as 'sum' | 'latest' | 'distinct', description: string(body.description, existing?.description || ''), active: typeof body.active === 'boolean' ? body.active : existing?.active ?? true, countryCode: effectiveCountry, mappings: body.mappings !== undefined ? strings(body.mappings).map(line => { const [framework, ...rest] = line.split(':'); return { framework: framework.trim().slice(0, 60), code: rest.join(':').trim().slice(0, 40) }; }).filter(m => m.framework && m.code).slice(0, 8) : existing?.mappings };
    if (!['sum', 'latest', 'distinct'].includes(row.aggregation)) throw new CoreError(422, 'Choose an aggregation rule.'); if (id && !existing) throw new CoreError(404, 'Indicator not found.'); if (existing) Object.assign(existing, row); else state.indicators.push(row); return row;
  }
  if (collection === 'organizations') {
    const current = state.organizations.find(o => o.id === id); requirePermission(account, 'programme.edit', current || scope); if (id && !current) throw new CoreError(404, 'Organization not found.');
    const record = { ...(current || scope), name: text(body.name ?? current?.name, 'Organization name'), aliases: body.aliases !== undefined ? strings(body.aliases) : current?.aliases || [], ...organizationIdentityPatch(body, current), type: string(body.type, current?.type || 'Community organization'), registrationId: string(body.registrationId, current?.registrationId || ''), contact: string(body.contact, current?.contact || ''), email: string(body.email, current?.email || ''), description: string(body.description, current?.description || '') };
    if (current) Object.assign(current, record); else state.organizations.push(record); return record;
  }
  if (collection === 'people') {
    const current = state.people.find(p => p.id === id); requirePermission(account, 'programme.edit', current || scope); if (id && !current) throw new CoreError(404, 'Person not found.');
    const record = { ...(current || scope), name: text(body.name ?? current?.name, 'Name'), title: text(body.title ?? current?.title, 'Role title'), organization: string(body.organization, current?.organization || ''), email: string(body.email, current?.email || ''), termStart: date(body.termStart ?? current?.termStart, 'Term start', true), termEnd: date(body.termEnd ?? current?.termEnd, 'Term end', true), committee: string(body.committee, current?.committee || '') };
    if (record.termStart && record.termEnd && record.termStart > record.termEnd) throw new CoreError(422, 'Term end must follow start.'); Object.assign(record, appointmentPatch(account, body, current, record)); if (current) Object.assign(current, record); else state.people.push(record); return record;
  }
  if (collection === 'strategies') {
    const current = state.strategies.find(s => s.id === id); requirePermission(account, 'programme.edit', current || scope); if (id && !current) throw new CoreError(404, 'Strategy not found.');
    const record = { ...(current || scope), title: text(body.title ?? current?.title, 'Strategy title'), period: text(body.period ?? current?.period, 'Period'), version: (current?.version || 0) + 1, priorities: body.priorities !== undefined ? strings(body.priorities) : current?.priorities || [], sourceUrl: string(body.sourceUrl, current?.sourceUrl || '') }; if (current) Object.assign(current, record); else state.strategies.push(record); return record;
  }
  if (collection === 'calls') {
    const current = state.calls.find(c => c.id === id); requirePermission(account, 'programme.edit', current || scope); if (id && !current) throw new CoreError(404, 'Call not found.');
    if (current && body.expectedVersion !== (current.version || 1)) throw new CoreError(409, 'The call changed. Reload before saving.');
    const before = current ? structuredClone({ ...current, history: [] }) : null;
    const record = { ...(current || scope), version: (current?.version || 0) + 1, history: [...(current?.history || [])], title: text(body.title ?? current?.title, 'Call title'), opensAt: date(body.opensAt ?? current?.opensAt, 'Opening date'), closesAt: date(body.closesAt ?? current?.closesAt, 'Closing date'), status: String(body.status || current?.status || 'Draft') as 'Open' | 'Draft' | 'Closed', maximumAmount: amount(body.maximumAmount ?? current?.maximumAmount, 'Call limit')!, currency: string(body.currency, current?.currency || 'USD'), criteria: body.criteria !== undefined ? strings(body.criteria) : current?.criteria || [], formVersion: string(body.formVersion, current?.formVersion || timestamp.slice(0, 10)), contact: string(body.contact, current?.contact || ''), requiredDocuments: body.requiredDocuments !== undefined ? strings(body.requiredDocuments).filter(k => documentType(k)) : current?.requiredDocuments, languages: body.languages !== undefined ? strings(body.languages).slice(0, 6) : current?.languages };
    if (!['Open', 'Draft', 'Closed'].includes(record.status) || record.opensAt > record.closesAt) throw new CoreError(422, 'Check call dates and status.'); record.history.push({ id: uid('EVENT'), at: now(), actorId: account.id, actorName: account.name, assignmentId: assignmentFor(account, 'programme.edit', record)?.id || '', action: 'programme.edit', summary: current ? 'Call version updated' : 'Call created', before, after: { ...record, history: [] } }); if (current) Object.assign(current, record); else state.calls.push(record); return record;
  }
  throw new CoreError(404, 'Setup collection not found.');
}

export function manageAssignment(state: CoreState, actor: Account, body: Body) {
  const target = state.accounts.find(a => a.id === body.accountId); if (!target || target.id === actor.id) throw new CoreError(403, 'Manage another assigned account.');
  const input = body.assignment as Partial<RoleAssignment> | undefined;
  if (!input || !CORE_ROLES.includes(input.role as never) || !input.scope || typeof input.scope !== 'object' || !Array.isArray(input.authorities)) throw new CoreError(422, 'Role, scope and authorities are required.');
  const assignment: RoleAssignment = { id: string(input.id) || uid('ASSIGN'), role: input.role!, scope: { agencyId: string(input.scope.agencyId) || undefined, countryCodes: strings(input.scope.countryCodes), projectIds: strings(input.scope.projectIds), contentIds: strings(input.scope.contentIds), organizationIds: strings(input.scope.organizationIds), systemId: string(input.scope.systemId) || undefined }, authorities: input.authorities, active: input.active !== false, expiresAt: input.expiresAt };
  if (assignment.authorities.some(a => !['award', 'report-approve', 'publish', 'plan-approve', 'payment-approve'].includes(a)) || assignment.expiresAt && !Number.isFinite(Date.parse(assignment.expiresAt))) throw new CoreError(422, 'Check authorities and expiry date.');
  if (assignment.expiresAt) assignment.expiresAt = new Date(assignment.expiresAt).toISOString();
  if (!assignmentWithinAdmin(state, actor, assignment)) throw new CoreError(403, 'This assignment exceeds your delegated authority.');
  // Every supplied record must independently fit the declared country and agency scope.
  for (const id of assignment.scope.projectIds || []) { const resource = state.projects.find(p => p.id === id) || state.applications.find(a => a.id === id); if (!resource || !can(actor, 'account.manage', resource) || assignment.scope.countryCodes?.length && !assignment.scope.countryCodes.includes(resource.countryCode)) throw new CoreError(403, 'A record is outside your assignment scope.'); }
  for (const id of [...(assignment.scope.contentIds || []), ...(assignment.scope.organizationIds || [])]) { const resource = state.publications.find(p => p.id === id) || state.assets.find(a => a.id === id) || state.organizations.find(o => o.id === id); if (!resource || !can(actor, 'account.manage', resource) || assignment.scope.countryCodes?.length && !assignment.scope.countryCodes.includes(resource.countryCode)) throw new CoreError(403, 'A record is outside your assignment scope.'); }
  const current = target.assignments.find(a => a.id === assignment.id); if (current && !assignmentWithinAdmin(state, actor, current)) throw new CoreError(403, 'You cannot replace this existing assignment.'); if (current) Object.assign(current, assignment); else target.assignments.push(assignment); return target;
}

export function findProject(state: CoreState, account: Account, id: string, action: Action = 'project.read') { const p = state.projects.find(p => p.id === id); if (!p || !can(account, action, p)) throw new CoreError(404, 'Project not found in your assignment.', 'NOT_FOUND'); return p; }

function location(value: unknown, current: Project['location'], project: Project, account: Account): Project['location'] {
  if (!value || typeof value !== 'object') throw new CoreError(422, 'Location is invalid.'); const v = value as Body;
  const rawLat = v.latitude === undefined ? current.latitude : v.latitude; const rawLng = v.longitude === undefined ? current.longitude : v.longitude; const lat = rawLat === null || rawLat === '' ? null : Number(rawLat); const lng = rawLng === null || rawLng === '' ? null : Number(rawLng);
  if (lat !== null && (!Number.isFinite(lat) || lat < -90 || lat > 90) || lng !== null && (!Number.isFinite(lng) || lng < -180 || lng > 180)) throw new CoreError(422, 'Check latitude and longitude.');
  const check = countryLocationCheck(project.countryCode, lat, lng); const countryExceptionReason = string(v.countryExceptionReason, current.countryExceptionReason || ''); const unchanged = lat === current.latitude && lng === current.longitude;
  if (check.status === 'outside' && !unchanged && (!countryExceptionReason || !can(account, 'project.close', project))) throw new CoreError(422, 'Choose a location within the project country or ask programme staff to record an exception.');
  return { name: string(v.name, current.name), latitude: lat, longitude: lng, sensitive: typeof v.sensitive === 'boolean' ? v.sensitive : current.sensitive, countryExceptionReason, countryCheck: check.status };
}

function visitRequestId(value: unknown) {
  if (value === undefined) return undefined;
  if (typeof value !== 'string' || !value.trim() || value.trim().length > 200) throw new CoreError(422, 'Visit request ID must be a non-empty string of up to 200 characters.');
  return value.trim();
}

function visitFields(state: CoreState, account: Account, project: Project, body: Body, previous?: Visit): Omit<Visit, 'id' | 'enteredBy' | 'requestId'> {
  const evidenceIds = assetIds(state, account, project, body.evidenceIds);
  const consent = body.consent === undefined ? 'Not recorded' : body.consent;
  if (typeof consent !== 'string' || !['Granted', 'Not required', 'Not recorded'].includes(consent)) throw new CoreError(422, 'Choose a valid visit consent status.');
  const captions: Record<string, string> = {};
  if (body.captions !== undefined) {
    if (!body.captions || typeof body.captions !== 'object' || Array.isArray(body.captions)) throw new CoreError(422, 'Visit captions must identify selected evidence.');
    for (const [id, caption] of Object.entries(body.captions)) {
      if (!evidenceIds.includes(id) || typeof caption !== 'string') throw new CoreError(422, 'Each visit caption must belong to selected evidence and contain text.');
      captions[id] = caption.trim();
    }
  }
  // Persisted defaults make a retry stable if the project location or author's name changes meanwhile.
  const loc = location(body.location || {}, { ...project.location, ...(previous?.location || {}), name: '' }, project, account);
  return { date: date(body.date, 'Visit date'), title: text(body.title, 'Visit title'), observations: text(body.observations, 'Observations'), followUp: string(body.followUp), evidenceIds,
    location: { latitude: loc.latitude, longitude: loc.longitude, sensitive: loc.sensitive, countryExceptionReason: loc.countryExceptionReason, countryCheck: loc.countryCheck },
    contributor: string(body.contributor, previous?.contributor || account.name), consent: consent as Visit['consent'], captions };
}

function visitContent(visit: Omit<Visit, 'id' | 'enteredBy' | 'requestId'>) {
  return JSON.stringify({ date: visit.date, title: visit.title, observations: visit.observations, followUp: visit.followUp, evidenceIds: [...visit.evidenceIds].sort(),
    location: { latitude: visit.location.latitude, longitude: visit.location.longitude, sensitive: visit.location.sensitive, countryExceptionReason: visit.location.countryExceptionReason || '' },
    contributor: visit.contributor, consent: visit.consent || 'Not recorded', captions: Object.entries(visit.captions || {}).sort(([a], [b]) => a.localeCompare(b)) });
}

export function updateProject(state: CoreState, account: Account, id: string, body: Body) {
  const p = findProject(state, account, id, 'project.edit'); expectVersion(p, body);
  rejectCorporatePayload(body);
  if (p.status === 'Closed') throw new CoreError(409, 'Reopen this project before making changes.');
  const allowed = isOnlyApplicant(account, p) ? ['summary'] : ['title', 'summary', 'lead', 'location', 'strategyId', 'strategyPriority', 'status'];
  for (const key of Object.keys(body)) if (key !== 'expectedVersion' && !allowed.includes(key)) throw new CoreError(422, `Use the appropriate project action to change ${key}.`);
  const before = { title: p.title, summary: p.summary, lead: p.lead, location: p.location, status: p.status, strategyId: p.strategyId }, proposed = { ...p };
  if (body.title !== undefined) proposed.title = text(body.title, 'Title'); if (body.summary !== undefined) proposed.summary = string(body.summary); if (body.lead !== undefined) proposed.lead = string(body.lead);
  if (body.location !== undefined) proposed.location = location(body.location, p.location, p, account);
  if (body.strategyId !== undefined) { const strategy = state.strategies.find(s => s.id === body.strategyId && s.countryCode === p.countryCode && s.agencyId === p.agencyId); if (!strategy && body.strategyId !== null) throw new CoreError(422, 'Select a strategy for this country and agency.'); proposed.strategyId = strategy?.id || null; }
  if (body.strategyPriority !== undefined) { const priority = string(body.strategyPriority); const strategy = state.strategies.find(s => s.id === proposed.strategyId); if (priority && !strategy?.priorities.includes(priority)) throw new CoreError(422, 'Choose a priority of the linked country strategy.'); proposed.strategyPriority = priority || undefined; }
  if (proposed.strategyPriority && !state.strategies.find(s => s.id === proposed.strategyId)?.priorities.includes(proposed.strategyPriority)) proposed.strategyPriority = undefined;
  if (body.status !== undefined) { if (!['Active', 'Starting', 'On hold', 'Closing'].includes(String(body.status))) throw new CoreError(422, 'Use the closure action to close a project.'); proposed.status = body.status as Project['status']; }
  requireLocalProjectFields(p, Object.keys(body).filter(key => key !== 'expectedVersion'), proposed);
  Object.assign(p, proposed);
  touch(p, account, 'project.edit', 'Project updated', before); return p;
}

export function mutateProjectSection(state: CoreState, account: Account, id: string, section: string, itemId: string | undefined, action: string | undefined, body: Body) {
  const p = findProject(state, account, id);
  rejectCorporatePayload(body);
  if (section === 'visits') {
    requirePermission(account, 'activity.edit', p);
    const requestId = visitRequestId(body.requestId), previous = requestId && p.visits.find(visit => visit.requestId === requestId);
    if (previous) {
      if (previous.enteredBy !== account.id || visitContent(previous) !== visitContent(visitFields(state, account, p, body, previous))) throw new CoreError(409, 'This visit request ID was already used for different content. Start a new visit.', 'VISIT_REQUEST_CONFLICT');
      return projectView(state, account, p);
    }
  }
  expectVersion(p, body); const before = structuredClone({ ...p, history: [] }); let permission: Action = 'project.edit'; let summary = 'Project updated';
  if (p.status === 'Closed' && section !== 'reopen') throw new CoreError(409, 'Reopen this project before making changes.');
  const sectionFields: Record<string, string[]> = { activities: ['activities'], observations: ['indicators'], visits: ['visits'], issues: ['issues'], changes: ['changes'], cofinancing: ['cofinancing'], instalments: ['instalments'], requests: ['paymentRequests'], discrepancies: ['finance.discrepancies'], feedback: ['feedback'], closure: ['closure', ...(body.close ? ['status'] : [])], reopen: ['closure', 'closureHistory', 'status'] };
  requireLocalProjectFields(p, sectionFields[section] || []);
  if (section === 'activities') {
    if (action === 'comment') {
      const activity = p.activities.find(a => a.id === itemId); if (!activity) throw new CoreError(404, 'Activity not found.'); permission = can(account, 'activity.edit', p) ? 'activity.edit' : 'activity.review'; requirePermission(account, permission, p); if (permission === 'activity.review' && activity.reviewerId && activity.reviewerId !== account.id) throw new CoreError(403, 'This activity is assigned to another reviewer.');
      if (body.commentId) { const comment = activity.comments.find(c => c.id === body.commentId); if (!comment) throw new CoreError(404, 'Comment not found.'); if (comment.authorId !== account.id && !can(account, 'project.close', p)) throw new CoreError(403, 'Only the author or programme team can resolve this comment.'); comment.resolvedAt = body.resolved === false ? null : now(); comment.resolvedBy = body.resolved === false ? null : account.id; }
      else { if (body.replyTo && !activity.comments.some(c => c.id === body.replyTo)) throw new CoreError(422, 'Reply to a comment in this activity.'); activity.comments.push({ id: uid('COMMENT'), authorId: account.id, authorName: account.name, text: text(body.text, 'Comment'), at: now(), replyTo: string(body.replyTo) || undefined }); } summary = 'Activity discussion updated';
    } else if (action === 'review') {
      const activity = p.activities.find(a => a.id === itemId); if (!activity) throw new CoreError(404, 'Activity not found.');
      if (body.action === 'submit') { permission = 'activity.submit'; requirePermission(account, permission, p); if (!['Draft', 'Returned'].includes(activity.status)) throw new CoreError(409, 'Only draft or returned activities can be submitted.'); if (activity.reviewerId && !state.accounts.some(person => person.id === activity.reviewerId && can(person, 'activity.review', p))) throw new CoreError(422, 'The assigned reviewer no longer has access. Programme staff must reassign this activity.'); if (body.evidenceRationale !== undefined) activity.evidenceRationale = string(body.evidenceRationale); activity.status = 'Submitted'; }
      else { permission = 'activity.review'; requirePermission(account, permission, p); if (activity.reviewerId && activity.reviewerId !== account.id) throw new CoreError(403, 'This review belongs to another reviewer.'); if (activity.status !== 'Submitted') throw new CoreError(409, 'Submit the activity before reviewing it.'); if (body.action === 'return') { text(body.comment, 'Return comment'); activity.status = 'Returned'; } else if (body.action === 'accept') { const rationale = string(body.evidenceRationale, activity.evidenceRationale); if (!activity.evidenceIds.length && !rationale) throw new CoreError(422, 'Add evidence or a review rationale.'); activity.evidenceRationale = rationale; activity.status = 'Accepted'; activity.acceptedVersion = activity.version; } else throw new CoreError(422, 'Choose a review outcome.'); }
      if (string(body.comment)) activity.comments.push({ id: uid('COMMENT'), authorId: account.id, authorName: account.name, text: string(body.comment), at: now() }); activity.version++; summary = `Activity ${activity.status.toLowerCase()}`;
      notifyTask(state, activity.id, account, p, activity.status === 'Submitted' ? 'activity.review' : 'activity.edit', summary, `/core/projects/${p.id}?tab=plan`, activity.status === 'Submitted' && activity.reviewerId ? [activity.reviewerId] : undefined);
    } else {
      permission = 'activity.edit'; requirePermission(account, permission, p);
      let activity = p.activities.find(a => a.id === itemId);
      if (isOnlyApplicant(account, p) && (!itemId || Object.keys(body).some(key => !['expectedVersion', 'description', 'progress', 'evidenceIds', 'evidenceRationale'].includes(key)))) throw new CoreError(403, 'Grantees update progress and evidence within the agreed plan.');
      if (itemId && !activity) throw new CoreError(404, 'Activity not found.');
      if (!activity) { activity = { id: uid('ACT'), title: text(body.title, 'Activity title'), description: '', owner: '', plannedStart: '', plannedEnd: '', plannedCost: null, progress: 0, status: 'Draft', reviewerId: null, evidenceIds: [], evidenceRationale: '', comments: [], version: 1 }; p.activities.push(activity); }
      else { if (['Submitted', 'Accepted'].includes(activity.status)) throw new CoreError(409, 'This activity version is under review or accepted.'); activity.version++; }
      for (const key of ['title', 'description', 'owner', 'evidenceRationale'] as const) if (body[key] !== undefined) activity[key] = string(body[key]);
      if (!activity.title) throw new CoreError(422, 'Activity title is required.');
      for (const key of ['plannedStart', 'plannedEnd'] as const) if (body[key] !== undefined) activity[key] = date(body[key], key, true);
      if (activity.plannedStart && activity.plannedEnd && activity.plannedStart > activity.plannedEnd) throw new CoreError(422, 'End date must follow start date.');
      if (body.plannedCost !== undefined) activity.plannedCost = amount(body.plannedCost, 'Planned cost', true);
      if (body.progress !== undefined) { const n = amount(body.progress, 'Progress')!; if (n > 100) throw new CoreError(422, 'Progress must be between 0 and 100.'); activity.progress = n; }
      if (body.evidenceIds !== undefined) activity.evidenceIds = assetIds(state, account, p, body.evidenceIds);
      if (body.reviewerId !== undefined) { if (isOnlyApplicant(account, p)) throw new CoreError(403, 'Programme staff assign reviewers.'); const reviewer = state.accounts.find(a => a.id === body.reviewerId); if (body.reviewerId !== null && (!reviewer || !can(reviewer, 'activity.review', p))) throw new CoreError(422, 'Choose a reviewer with this project assignment.'); activity.reviewerId = reviewer?.id || null; }
      summary = 'Activity saved';
    }
  } else if (section === 'observations') {
    requirePermission(account, 'activity.edit', p); const indicator = p.indicators.find(i => i.id === body.indicatorId); if (!indicator) throw new CoreError(404, 'Indicator not found.');
    if (body.method !== undefined && !['Measured', 'Estimated', 'Modelled'].includes(String(body.method))) throw new CoreError(422, 'Choose an observation method.');
    indicator.observations.push({ method: body.method as 'Measured' | 'Estimated' | 'Modelled' | undefined, id: uid('OBS'), value: amount(body.value, 'Observation', true), date: date(body.date, 'Observation date'), narrative: string(body.narrative), evidenceIds: assetIds(state, account, p, body.evidenceIds), enteredBy: account.id, contributor: string(body.contributor, account.name), group: string(body.group), at: now() }); summary = 'Result observation recorded';
  } else if (section === 'visits') {
    permission = 'activity.edit'; requirePermission(account, permission, p);
    const fields = visitFields(state, account, p, body);
    p.visits.push({ id: uid('VISIT'), ...fields, enteredBy: account.id, ...(body.requestId === undefined ? {} : { requestId: visitRequestId(body.requestId) }) }); summary = 'Field visit recorded';
  } else if (section === 'issues') {
    requirePermission(account, 'project.edit', p); let issue = p.issues.find(i => i.id === itemId);
    if (itemId && !issue) throw new CoreError(404, 'Issue not found.');
    if (!issue) { if (!['Low', 'Medium', 'High'].includes(String(body.severity))) throw new CoreError(422, 'Choose a severity.'); issue = { id: uid('ISSUE'), title: text(body.title, 'Issue title'), severity: body.severity as 'Low' | 'Medium' | 'High', owner: string(body.owner) || p.lead, dueDate: date(body.dueDate, 'Due date', true) || new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10), status: 'Open', note: string(body.note), sourceUrl: string(body.sourceUrl) }; p.issues.push(issue); }
    else { if (body.status !== undefined) { if (!['Open', 'Resolved'].includes(String(body.status))) throw new CoreError(422, 'Choose a valid issue status.'); issue.status = body.status as 'Open' | 'Resolved'; } if (body.note !== undefined) issue.note = string(body.note); } summary = 'Follow-up updated';
  } else if (section === 'changes') {
    if (action === 'decision') { permission = 'project.approve'; requirePermission(account, permission, p); const change = p.changes.find(c => c.id === itemId); if (!change) throw new CoreError(404, 'Change not found.'); if (change.status !== 'Proposed') throw new CoreError(409, 'This change already has a decision.'); if (!['Approved', 'Rejected'].includes(String(body.decision))) throw new CoreError(422, 'Choose a decision.'); if (body.decision === 'Approved') requireLocalProjectFields(p, [change.field]); change.status = body.decision as 'Approved' | 'Rejected'; change.decidedBy = account.id; change.decidedAt = now(); if (change.status === 'Approved' && change.effectiveDate <= now().slice(0, 10)) { if (change.field === 'grantAmount') p.grantAmount = Number(change.proposed); else { const previousEnd = p.revisedEnd || p.plannedEnd; p[change.field] = String(change.proposed); if (change.field === 'revisedEnd') { const moved = propagateEndDate(p, previousEnd, String(change.proposed)); if (moved.length) change.reason = `${change.reason} (Also moved: ${moved.join(', ')}.)`; } } } summary = `Plan change ${change.status.toLowerCase()}`; }
    else { permission = 'project.change'; requirePermission(account, permission, p); if (!['revisedEnd', 'grantAmount', 'plannedStart'].includes(String(body.field))) throw new CoreError(422, 'Choose a supported plan field.'); const field = body.field as 'revisedEnd' | 'grantAmount' | 'plannedStart'; requireLocalProjectFields(p, [field]); const proposed = field === 'grantAmount' ? amount(body.proposed, 'Amount')! : date(body.proposed, 'Proposed date'); p.changes.push({ id: uid('CHANGE'), field, before: p[field], proposed, reason: text(body.reason, 'Change reason'), effectiveDate: date(body.effectiveDate, 'Effective date'), status: 'Proposed', proposedBy: account.id }); summary = 'Plan change proposed'; }
  } else if (section === 'cofinancing') {
    permission = 'finance.request'; requirePermission(account, permission, p); if (!['Cash', 'In-kind'].includes(String(body.kind))) throw new CoreError(422, 'Choose contribution kind.');
    const evidenceId = body.evidenceId ? assetIds(state, account, p, [body.evidenceId])[0] : undefined;
    const currency = text(body.currency, 'Currency').toUpperCase(); if (!/^[A-Z]{3}$/.test(currency)) throw new CoreError(422, 'Enter the currency as a three-letter code.');
    const existing = p.cofinancing.find(c => c.id === itemId); if (itemId && !existing) throw new CoreError(404, 'Contribution not found.');
    const record = { evidenceId: evidenceId || existing?.evidenceId, id: existing?.id || uid('COFIN'), partner: text(body.partner, 'Partner'), committed: amount(body.committed, 'Committed amount', true), actual: amount(body.actual, 'Actual amount', true), currency, period: text(body.period, 'Period'), kind: body.kind as 'Cash' | 'In-kind' };
    if (record.actual && !record.evidenceId) throw new CoreError(422, 'Attach the document that confirms the amount received.');
    if (existing) Object.assign(existing, record); else p.cofinancing.push(record); summary = existing ? 'Cofinancing updated' : 'Cofinancing recorded';
  } else if (section === 'instalments') {
    permission = 'finance.request'; requirePermission(account, permission, p);
    const existing = p.instalments.find(i => i.id === itemId); if (itemId && !existing) throw new CoreError(404, 'Instalment not found.');
    if (existing && p.paymentRequests.some(r => r.instalmentId === existing.id && r.status === 'Matched')) throw new CoreError(409, 'A reconciled instalment cannot be revised.');
    const record = { id: existing?.id || uid('INST'), label: text(body.label ?? existing?.label, 'Instalment label'), amount: amount(body.amount ?? existing?.amount, 'Amount')!, currency: text(body.currency ?? existing?.currency, 'Currency').toUpperCase(), dueDate: date(body.dueDate ?? existing?.dueDate, 'Due date'), condition: string(body.condition, existing?.condition || '') };
    if (existing) { const prior = { ...existing, revisions: undefined }; (existing.revisions ||= []).push({ at: now(), actorId: account.id, reason: text(body.reason, 'Revision reason'), before: prior }); Object.assign(existing, record); } else p.instalments.push(record); summary = existing ? 'Instalment revised' : 'Instalment planned';
  } else if (section === 'requests') {
    permission = 'finance.request'; requirePermission(account, permission, p); const request = p.paymentRequests.find(r => r.id === itemId);
    if (itemId && !request) throw new CoreError(404, 'Request not found.');
    if (!request) { const instalmentId = string(body.instalmentId) || null; if (instalmentId && !p.instalments.some(i => i.id === instalmentId)) throw new CoreError(422, 'Choose an instalment from this project.'); p.paymentRequests.push({ id: uid('REQ'), instalmentId, amount: amount(body.amount, 'Amount')!, currency: text(body.currency, 'Currency').toUpperCase(), requestedAt: now().slice(0, 10), status: 'Requested', note: string(body.note), evidenceIds: assetIds(state, account, p, body.evidenceIds), transactionIds: [], preparedBy: account.id }); }
    else { if (body.transactionIds !== undefined) { const ids = strings(body.transactionIds); if (ids.some(id => !p.finance.transactions.some(tx => tx.id === id && tx.type === 'Payment' && tx.currency === request.currency))) throw new CoreError(422, 'Match payment transactions in the same currency.'); if (ids.some(id => p.paymentRequests.some(r => r.id !== request.id && r.transactionIds.includes(id)))) throw new CoreError(409, 'A payment is already matched to another request.'); request.transactionIds = ids; } if (body.status !== undefined) { if (!['Draft', 'Requested', 'Follow-up', 'Matched'].includes(String(body.status))) throw new CoreError(422, 'Choose a valid request status.'); if (body.status === 'Matched') { const total = p.finance.transactions.filter(t => request.transactionIds.includes(t.id)).reduce((s, t) => s + t.amount, 0); if (Math.abs(total - request.amount) > 0.005) throw new CoreError(422, 'Matched payments must reconcile with the request amount.'); } request.status = body.status as typeof request.status; } if (body.note !== undefined) request.note = string(body.note); if (body.evidenceIds !== undefined) request.evidenceIds = assetIds(state, account, p, body.evidenceIds); } summary = 'Payment request updated';
  } else if (section === 'discrepancies') {
    permission = 'finance.request'; requirePermission(account, permission, p); const discrepancy = p.finance.discrepancies.find(d => d.id === itemId); if (!discrepancy) throw new CoreError(404, 'Discrepancy not found.'); discrepancy.note = text(body.note, 'Explanation'); discrepancy.status = 'Explained'; discrepancy.recordedBy = account.id; summary = 'Difference explained; source transaction unchanged';
  } else if (section === 'feedback') {
    requirePermission(account, 'activity.edit', p); if (!['Meeting', 'Survey', 'Direct', 'Other'].includes(String(body.channel)) || !['Project team', 'Programme staff'].includes(String(body.audience)) || !['Granted', 'Anonymous'].includes(String(body.consent))) throw new CoreError(422, 'Choose feedback channel, audience and consent.');
    (p.feedback ||= []).push({ id: uid('FEEDBACK'), channel: body.channel as 'Meeting' | 'Survey' | 'Direct' | 'Other', summary: text(body.summary, 'Feedback'), followUp: string(body.followUp), audience: body.audience as 'Project team' | 'Programme staff', consent: body.consent as 'Granted' | 'Anonymous', contributor: body.consent === 'Anonymous' ? 'Anonymous' : string(body.contributor), enteredBy: account.id, at: now(), evidenceIds: body.evidenceIds !== undefined ? assetIds(state, account, p, body.evidenceIds) : undefined, place: string(body.place).slice(0, 160) || undefined }); summary = 'Community feedback recorded';
    if (body.refer) { const entry = p.feedback!.at(-1)!; const issue = { id: uid('ISSUE'), title: `Community feedback: ${entry.summary.slice(0, 80)}`, severity: 'Medium' as const, owner: p.lead, dueDate: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10), status: 'Open' as const, note: entry.followUp || 'Raised from community feedback.', sourceUrl: '' }; p.issues.push(issue); entry.referredIssueId = issue.id; summary = 'Community feedback recorded and referred for follow-up'; }
  } else if (section === 'reopen') {
    permission = 'project.close'; requirePermission(account, permission, p); if (p.status !== 'Closed') throw new CoreError(409, 'Only a closed project can be reopened.'); const reason = text(body.note, 'Reopening reason'); (p.closureHistory ||= []).push({ at: now(), actorId: account.id, reason, closure: { ...p.closure } }); p.closure = { technicalReportAccepted: false, financialClearance: false, assetsResolved: false, closedAt: null, note: reason }; delete p.termination; p.status = 'Active'; summary = 'Project reopened';
  } else if (section === 'closure') {
    permission = 'project.close'; requirePermission(account, permission, p); for (const key of ['technicalReportAccepted', 'financialClearance', 'assetsResolved'] as const) if (typeof body[key] === 'boolean') p.closure[key] = body[key] as boolean;
    if (body.note !== undefined) p.closure.note = string(body.note); if (body.close) { if (!p.closure.technicalReportAccepted || !p.closure.financialClearance || !p.closure.assetsResolved) throw new CoreError(422, 'Complete technical, financial and asset requirements before closure.'); p.status = 'Closed'; p.closure.closedAt = now(); } summary = body.close ? 'Project closed' : 'Closure requirements updated';
  } else throw new CoreError(404, 'Project action not found.');
  touch(p, account, permission, summary, before); return p;
}
