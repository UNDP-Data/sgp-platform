import type { Account, CoreState, Project, SupportRequest } from '../shared/model';
import { can, isOnlyApplicant } from '../shared/policy';
import { CoreError } from './store';
import { assetReadable } from './domain';

type Body = Record<string, unknown>; const text = (value: unknown) => typeof value === 'string' ? value.trim() : '';
const stamp = () => new Date().toISOString(); const uid = (prefix: string) => `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

/**
 * Support queues and who answers each. The ownership and the five-working-day target are a sample
 * until the service owner for each queue is agreed.
 */
export const SUPPORT_QUEUES = [
  { key: 'grants', label: 'Applications and grants', owner: 'Country programme team', match: /applic|grant|report|activity|matrix|agreement|deadline/i },
  { key: 'finance', label: 'Payments and finance', owner: 'Country programme team', match: /pay|instal|bank|vendor|invoice|budget|finance/i },
  { key: 'technical', label: 'Technical problem', owner: 'Technical operations', match: /error|login|sign in|password|upload|slow|bug|cannot open|broken/i },
  { key: 'accountability', label: 'Concern or complaint', owner: 'Programme administration', match: /complain|concern|misconduct|harass|fraud|grievance/i }
] as const;
export const SUPPORT_TARGET_WORKING_DAYS = 5;
function dueAfter(days: number) { const d = new Date(); let left = days; while (left > 0) { d.setUTCDate(d.getUTCDate() + 1); if (d.getUTCDay() !== 0 && d.getUTCDay() !== 6) left--; } return d.toISOString().slice(0, 10); }
const country = (account: Account) => account.assignments.find(a => a.active && a.scope.countryCodes?.length)?.scope.countryCodes?.[0];
/** The people who answer a queue for a requester, least loaded first. */
function owners(state: CoreState, queue: string, requester: Account): Account[] {
  const code = country(requester) || state.organizations.find(o => requester.assignments.some(a => a.scope.organizationIds?.includes(o.id)))?.countryCode;
  const role = (a: Account, r: string) => a.assignments.some(x => x.active && x.role === r && (!code || !x.scope.countryCodes || x.scope.countryCodes.includes(code)));
  const pool = state.accounts.filter(a => a.id !== requester.id && (queue === 'technical' ? a.assignments.some(x => x.active && x.role === 'it-administrator') : queue === 'accountability' ? role(a, 'programme-administrator') : role(a, 'programme-editor') || role(a, 'programme-administrator')));
  const load = (a: Account) => state.support.filter(s => s.status === 'Open' && s.assigneeId === a.id).length;
  return pool.sort((a, b) => Number(b.assignments.some(x => x.role === 'programme-editor')) - Number(a.assignments.some(x => x.role === 'programme-editor')) || load(a) - load(b) || a.name.localeCompare(b.name));
}
export const seesSupport = (account: Account, s: SupportRequest, manages: boolean) => s.accountId === account.id || s.assigneeId === account.id || manages || s.queue === 'technical' && account.assignments.some(a => a.active && a.role === 'it-administrator');

export function createSupportRequest(state: CoreState, account: Account, body: Body): SupportRequest {
  const subject = text(body.subject), message = text(body.message); if (!subject || !message) throw new CoreError(422, 'Add a subject and message.');
  const chosen = SUPPORT_QUEUES.find(q => q.key === body.queue); const queue = chosen || SUPPORT_QUEUES.find(q => q.match.test(`${subject} ${message}`)) || SUPPORT_QUEUES[0];
  const assignee = owners(state, queue.key, account)[0];
  const item: SupportRequest = { id: uid('HELP'), accountId: account.id, subject: subject.slice(0, 200), message: message.slice(0, 6000), context: text(body.context).slice(0, 300), status: 'Open', createdAt: stamp(), queue: queue.key, assigneeId: assignee?.id, assigneeName: assignee?.name, dueDate: dueAfter(SUPPORT_TARGET_WORKING_DAYS), notes: [] };
  state.support.push(item);
  if (assignee) state.notifications.push({ id: uid('NTF'), accountId: assignee.id, title: 'Support request assigned to you', detail: item.subject, href: '/core/help', read: false, dueDate: item.dueDate || null, delivery: 'In app', createdAt: item.createdAt });
  return item;
}
export function updateSupportRequest(state: CoreState, account: Account, id: string, body: Body, manages: (requesterId: string) => boolean): SupportRequest {
  const item = state.support.find(s => s.id === id && seesSupport(account, s, manages(s.accountId))); if (!item) throw new CoreError(404, 'Request not found in your assignment.');
  if (item.status === 'Resolved') throw new CoreError(409, 'This request is already resolved.');
  const handler = item.assigneeId === account.id || manages(item.accountId) && item.accountId !== account.id || item.queue === 'technical' && account.assignments.some(a => a.active && a.role === 'it-administrator');
  if (body.assigneeId !== undefined || body.queue !== undefined) {
    if (!handler) throw new CoreError(403, 'A request is reassigned by the people who handle it.', 'FORBIDDEN');
    if (body.queue !== undefined) { const queue = SUPPORT_QUEUES.find(q => q.key === body.queue); if (!queue) throw new CoreError(422, 'Choose a queue.'); item.queue = queue.key; }
    const requester = state.accounts.find(a => a.id === item.accountId)!; const pool = owners(state, item.queue || 'grants', requester);
    const next = body.assigneeId ? pool.find(a => a.id === body.assigneeId) : pool[0]; if (body.assigneeId && !next) throw new CoreError(422, 'Choose someone who answers this queue.');
    item.assigneeId = next?.id; item.assigneeName = next?.name; (item.notes ||= []).push({ at: stamp(), by: account.id, byName: account.name, text: `Assigned to ${next?.name || 'no one'} (${SUPPORT_QUEUES.find(q => q.key === item.queue)?.label}).` });
    if (next && next.id !== account.id) state.notifications.push({ id: uid('NTF'), accountId: next.id, title: 'Support request assigned to you', detail: item.subject, href: '/core/help', read: false, dueDate: item.dueDate || null, delivery: 'In app', createdAt: stamp() });
    return item;
  }
  if (body.note !== undefined) { const note = text(body.note); if (!note) throw new CoreError(422, 'Write the note.'); (item.notes ||= []).push({ at: stamp(), by: account.id, byName: account.name, text: note.slice(0, 2000) }); return item; }
  if (body.status !== 'Resolved' || !text(body.resolution)) throw new CoreError(422, 'Add a resolution before closing the request.');
  item.status = 'Resolved'; item.resolution = text(body.resolution); item.resolvedAt = stamp(); item.resolvedBy = account.id; return item;
}

/** Use of the system, counted without identifying anyone: requests by area and role for each day, kept while the server runs. */
const counters = new Map<string, number>(); const events = new Map<string, number>();
export function countUse(area: string, account: Account) { const role = account.assignments.find(a => a.active)?.role || 'none'; const key = `${stamp().slice(0, 10)}|${area}|${role}`; counters.set(key, (counters.get(key) || 0) + 1); if (counters.size > 5000) counters.delete(counters.keys().next().value!); }
export function recordUsageEvent(state: CoreState, account: Account, body: Body) {
  const kind = text(body.kind);
  if (kind === 'feedback') { const rating = Number(body.rating); if (!Number.isInteger(rating) || rating < 1 || rating > 5) throw new CoreError(422, 'Choose a rating from 1 to 5.'); (state.userFeedback ||= []).push({ id: uid('FB'), at: stamp(), role: account.assignments.find(a => a.active)?.role || 'none', page: text(body.page).slice(0, 120), rating, comment: text(body.comment).slice(0, 1000) }); if (state.userFeedback.length > 2000) state.userFeedback.splice(0, state.userFeedback.length - 2000); return { recorded: true }; }
  if (!['search-empty', 'form-left', 'upload-failed'].includes(kind)) throw new CoreError(422, 'Unknown event.');
  const key = `${stamp().slice(0, 10)}|${kind}`; events.set(key, (events.get(key) || 0) + 1); return { recorded: true };
}
export function usageOverview(state: CoreState, account: Account) {
  if (!account.assignments.some(a => a.active && ['programme-administrator', 'it-administrator'].includes(a.role))) throw new CoreError(403, 'Usage is shown to administrators.', 'FORBIDDEN');
  const areas = new Map<string, { area: string; requests: number; byRole: Record<string, number> }>(); const days = new Map<string, number>();
  for (const [key, count] of counters) { const [day, area, role] = key.split('|'); const row = areas.get(area) || { area, requests: 0, byRole: {} }; row.requests += count; row.byRole[role] = (row.byRole[role] || 0) + count; areas.set(area, row); days.set(day, (days.get(day) || 0) + count); }
  const resolved = state.support.filter(s => s.status === 'Resolved' && s.resolvedAt); const waits = resolved.map(s => (Date.parse(s.resolvedAt!) - Date.parse(s.createdAt)) / 86400000).sort((a, b) => a - b);
  const today = stamp().slice(0, 10); const feedback = state.userFeedback || [];
  return {
    since: [...days.keys()].sort()[0] || today, note: 'Request counts are kept while the server runs and restart with it. The live build writes them to Application Insights.',
    areas: [...areas.values()].sort((a, b) => b.requests - a.requests), days: [...days.entries()].sort().map(([day, requests]) => ({ day, requests })),
    events: ['search-empty', 'form-left', 'upload-failed'].map(kind => ({ kind, count: [...events.entries()].filter(([k]) => k.endsWith(`|${kind}`)).reduce((s, [, n]) => s + n, 0) })),
    support: { open: state.support.filter(s => s.status === 'Open').length, overdue: state.support.filter(s => s.status === 'Open' && s.dueDate && s.dueDate < today).length, unassigned: state.support.filter(s => s.status === 'Open' && !s.assigneeId).length, medianDaysToResolve: waits.length ? Math.round(waits[Math.floor(waits.length / 2)] * 10) / 10 : null },
    feedback: { count: feedback.length, average: feedback.length ? Math.round(feedback.reduce((s, f) => s + f.rating, 0) / feedback.length * 10) / 10 : null, recent: feedback.slice(-10).reverse() }
  };
}

/** After closure: what became of the results. The one thing recorded on a closed grant. */
export const POST_PROJECT_KINDS = ['Sustained', 'Replicated', 'Scaled up', 'Influenced policy', 'Discontinued'] as const;
export function recordPostProject(state: CoreState, account: Account, project: Project, body: Body): Project {
  if (!can(account, 'project.edit', project) || isOnlyApplicant(account, project)) throw new CoreError(403, 'Follow-up after closure is recorded by the country team.', 'FORBIDDEN');
  if (project.status !== 'Closed' || project.termination) throw new CoreError(409, 'Follow-up is recorded once a grant has closed.');
  const kind = text(body.kind); if (!(POST_PROJECT_KINDS as readonly string[]).includes(kind)) throw new CoreError(422, 'Choose what happened to the results.');
  const date = text(body.date); if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date < (project.closure.closedAt || '').slice(0, 10)) throw new CoreError(422, 'Enter a date after the grant closed.');
  const summary = text(body.summary); if (summary.length < 30) throw new CoreError(422, 'Describe what was found.');
  const evidenceIds = Array.isArray(body.evidenceIds) ? (body.evidenceIds as unknown[]).map(String) : []; for (const id of evidenceIds) { const asset = state.assets.find(a => a.id === id); if (!asset || asset.projectId !== project.id || !assetReadable(state, account, asset)) throw new CoreError(422, 'Choose evidence from this grant.'); }
  (project.postProject ||= []).push({ id: uid('PP'), date, kind: kind as typeof POST_PROJECT_KINDS[number], summary: summary.slice(0, 4000), source: text(body.source).slice(0, 200), evidenceIds, by: account.id, byName: account.name, at: stamp() });
  project.history.push({ id: uid('EV'), at: stamp(), actorId: account.id, actorName: account.name, assignmentId: account.assignments.find(a => a.active)?.id || '', action: 'project.edit', summary: `Follow-up after closure recorded: ${kind.toLowerCase()}` });
  return project;
}

/**
 * Offline review. A packet holds what a reviewer may change away from a connection, with the values as they stood.
 * On return, each change is set beside the record as it now stands; a value changed by someone else in the meantime is a conflict to decide.
 */
export function offlinePacket(account: Account, project: Project) {
  if (!can(account, 'activity.edit', project) && !can(account, 'activity.review', project) && !can(account, 'project.edit', project)) throw new CoreError(403, 'This grant is outside your assignment.', 'FORBIDDEN');
  return { kind: 'sgp-offline-review', formatVersion: 1, projectId: project.id, projectTitle: project.title, baseVersion: project.version, exportedAt: stamp(), exportedBy: account.name,
    instructions: 'Change "progress" and "note" under activities, and add observations with indicatorId, date, value and narrative. Leave "seen" as it is.',
    activities: project.activities.filter(a => a.status === 'Draft' || a.status === 'Returned').map(a => ({ id: a.id, title: a.title, seen: { progress: a.progress, note: a.evidenceRationale, version: a.version }, progress: a.progress, note: a.evidenceRationale })),
    indicators: project.indicators.map(i => ({ indicatorId: i.id, definitionId: i.definitionId, latest: [...i.observations].sort((x, y) => x.date.localeCompare(y.date)).at(-1)?.value ?? null })), observations: [] as { indicatorId: string; date: string; value: number | null; narrative: string }[] };
}
export function importOfflinePacket(state: CoreState, account: Account, project: Project, body: Body) {
  const packet = body.packet as ReturnType<typeof offlinePacket> | undefined; if (!packet || packet.kind !== 'sgp-offline-review' || packet.formatVersion !== 1) throw new CoreError(422, 'This file is not an offline review packet.');
  if (packet.projectId !== project.id) throw new CoreError(422, `The packet belongs to ${packet.projectTitle || 'another grant'}.`);
  if (!can(account, 'activity.edit', project) && !can(account, 'project.edit', project)) throw new CoreError(403, 'Returning a packet needs editing access to the grant.', 'FORBIDDEN'); if (project.status === 'Closed') throw new CoreError(409, 'The grant has closed since the packet was taken.');
  const accept = Array.isArray(body.accept) ? new Set((body.accept as unknown[]).map(String)) : null; const apply = body.mode === 'apply'; if (!apply && body.mode !== 'preview') throw new CoreError(422, 'Preview the packet before applying it.');
  const items: { key: string; label: string; field: string; from: unknown; to: unknown; current: unknown; state: 'Change' | 'Conflict' | 'Unchanged' | 'Cannot apply'; reason?: string; applied?: boolean }[] = [];
  for (const row of Array.isArray(packet.activities) ? packet.activities : []) {
    const activity = project.activities.find(a => a.id === row.id); if (!activity) { items.push({ key: `activity:${row.id}`, label: row.title, field: 'Activity', from: null, to: null, current: null, state: 'Cannot apply', reason: 'The activity is no longer in the plan.' }); continue; }
    for (const [field, label, current, pick] of [['progress', 'Progress', activity.progress, 'progress'], ['note', 'Note', activity.evidenceRationale, 'note']] as const) {
      const to = row[pick], seen = row.seen?.[pick]; if (to === seen) continue; const key = `activity:${activity.id}:${field}`;
      if (field === 'progress' && (!Number.isFinite(Number(to)) || Number(to) < 0 || Number(to) > 100)) { items.push({ key, label: activity.title, field: label, from: seen, to, current, state: 'Cannot apply', reason: 'Progress runs from 0 to 100.' }); continue; }
      if (!['Draft', 'Returned'].includes(activity.status)) { items.push({ key, label: activity.title, field: label, from: seen, to, current, state: 'Cannot apply', reason: `The activity is now ${activity.status.toLowerCase()}.` }); continue; }
      items.push({ key, label: activity.title, field: label, from: seen, to, current, state: current === to ? 'Unchanged' : current !== seen ? 'Conflict' : 'Change', reason: current !== seen && current !== to ? 'Changed online since the packet was taken.' : undefined });
    }
  }
  for (const [n, row] of (Array.isArray(packet.observations) ? packet.observations : []).entries()) {
    const indicator = project.indicators.find(i => i.id === row.indicatorId); const key = `observation:${n}`; const label = state.indicators.find(d => d.id === indicator?.definitionId)?.name || 'Indicator';
    if (!indicator || !/^\d{4}-\d{2}-\d{2}$/.test(String(row.date)) || row.value !== null && !Number.isFinite(Number(row.value))) { items.push({ key, label, field: 'Observation', from: null, to: row.value, current: null, state: 'Cannot apply', reason: 'The observation needs an indicator of this grant, a date and a number.' }); continue; }
    const twin = indicator.observations.some(o => o.date === row.date && o.value === row.value);
    items.push({ key, label, field: `Observation of ${row.date}`, from: null, to: row.value, current: twin ? row.value : null, state: twin ? 'Unchanged' : 'Change' });
  }
  if (apply) {
    for (const item of items) { const wanted = item.state === 'Change' && (!accept || accept.has(item.key)) || item.state === 'Conflict' && Boolean(accept?.has(item.key)); if (!wanted) continue;
      const [type, id, field] = item.key.split(':');
      if (type === 'activity') { const activity = project.activities.find(a => a.id === id)!; if (field === 'progress') activity.progress = Number(item.to); else activity.evidenceRationale = String(item.to ?? ''); activity.version++; }
      else { const row = packet.observations[Number(id)]; project.indicators.find(i => i.id === row.indicatorId)!.observations.push({ id: uid('OBS'), value: row.value === null ? null : Number(row.value), date: row.date, narrative: String(row.narrative || '').slice(0, 2000), evidenceIds: [], enteredBy: account.id, contributor: `Offline review by ${packet.exportedBy}`, method: 'Measured', at: stamp() }); }
      item.applied = true; }
    if (items.some(i => i.applied)) { project.version++; project.updatedAt = stamp(); project.history.push({ id: uid('EV'), at: stamp(), actorId: account.id, actorName: account.name, assignmentId: account.assignments.find(a => a.active)?.id || '', action: 'activity.edit', summary: `Offline review returned: ${items.filter(i => i.applied).length} change${items.filter(i => i.applied).length === 1 ? '' : 's'} applied, taken at version ${packet.baseVersion}` }); }
  }
  return { mode: apply ? 'apply' : 'preview', baseVersion: packet.baseVersion, currentVersion: project.version, items, conflicts: items.filter(i => i.state === 'Conflict').length, applied: items.filter(i => i.applied).length };
}
