import { createHash, randomUUID } from 'node:crypto';
import type { Account, CoreState, HistoryEvent, IndicatorDefinition, Organization, Strategy } from '../shared/model';
import { assignmentFor, can } from '../shared/policy';

type Body = Record<string, unknown>;
export class GovernanceError extends Error { constructor(message: string, readonly status = 422) { super(message); } }
const clone = <T>(value: T): T => structuredClone(value);
const text = (value: unknown, fallback = '') => typeof value === 'string' ? value.trim() : fallback;
const key = (value: string) => value.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
const checksum = (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex');
function organization(state: CoreState, account: Account, id: string): Organization {
  const record = state.organizations.find(item => item.id === id);
  if (!record || !can(account, 'programme.edit', record)) throw new GovernanceError('Organization unavailable for your assignment.', 403);
  return record;
}
function event(state: CoreState, account: Account, record: { id: string; countryCode?: string; agencyId?: string }, summary: string, before: unknown, after: unknown): HistoryEvent {
  const entry: HistoryEvent = { id: `event-${randomUUID()}`, at: new Date().toISOString(), actorId: account.id, actorName: account.name, assignmentId: assignmentFor(account, 'programme.edit', record)?.id || '', action: 'programme.edit', summary, before: clone(before), after: clone(after) };
  state.audit.push(entry); return entry;
}

/** Candidate evidence suggests review; a score never merges records automatically. */
export function organizationCandidates(state: CoreState, account: Account, organizationId: string) {
  const source = organization(state, account, organizationId); const sourceNames = [source.name, ...source.aliases].map(key);
  return state.organizations.filter(target => target.id !== source.id && !target.mergedInto && target.agencyId === source.agencyId && target.countryCode === source.countryCode && can(account, 'programme.edit', target)).map(target => {
    const reasons: string[] = [];
    if (source.registrationId && target.registrationId && key(source.registrationId) === key(target.registrationId)) reasons.push('Same registration identifier');
    if ([target.name, ...target.aliases].some(name => sourceNames.includes(key(name)))) reasons.push('Name or confirmed alias matches');
    if (source.email && target.email && source.email.toLowerCase() === target.email.toLowerCase()) reasons.push('Same contact email');
    return { id: target.id, name: target.name, countryCode: target.countryCode, reasons, score: reasons.reduce((sum, reason) => sum + (reason.startsWith('Same registration') ? 3 : 1), 0) };
  }).filter(candidate => candidate.score > 0).sort((left, right) => right.score - left.score || left.name.localeCompare(right.name));
}

/** A canonical identity mapping retains source links and never widens an account's scope. */
export function mergeOrganizations(state: CoreState, account: Account, body: Body) {
  const source = organization(state, account, text(body.sourceId)); const target = organization(state, account, text(body.targetId));
  if (source.id === target.id || source.mergedInto || target.mergedInto) throw new GovernanceError('Select two different, current organization records.');
  if (source.agencyId !== target.agencyId || source.countryCode !== target.countryCode) throw new GovernanceError('Review identities within the same agency and country.');
  const reason = text(body.reason); if (!reason) throw new GovernanceError('Record why these identities match.');
  const references = {
    projects: state.projects.filter(record => record.organizationId === source.id).map(record => ({ id: record.id, version: record.version })),
    applications: state.applications.filter(record => record.organizationId === source.id).map(record => ({ id: record.id, version: record.version })),
    assets: state.assets.filter(record => record.organizationId === source.id).map(record => ({ id: record.id, version: record.version }))
  };
  const previewChecksum = checksum({ source, target, references });
  const preview = { source: { id: source.id, name: source.name }, target: { id: target.id, name: target.name }, mapping: { sourceId: source.id, canonicalId: target.id }, affected: { projects: references.projects.length, applications: references.applications.length, assets: references.assets.length }, preservedReferenceIds: references, previewChecksum };
  if (body.mode === 'preview') return { mode: 'preview' as const, ...preview };
  if (body.mode !== 'apply' || body.previewChecksum !== previewChecksum) throw new GovernanceError('The records changed. Review a fresh merge preview.', 409);
  const before = { source: clone(source), target: clone(target) };
  target.aliases = [...new Set([...target.aliases, source.name, ...source.aliases])].filter(alias => key(alias) !== key(target.name));
  target.sourceIds = [...new Set([...(target.sourceIds || []), target.id, source.id, ...(source.sourceIds || []), ...[source.registrationId, target.registrationId].filter(Boolean)])];
  source.mergedInto = target.id; source.mergeReason = reason; source.mergedAt = new Date().toISOString(); source.mergedBy = account.id;
  event(state, account, target, 'Confirmed organization identity mapping', before, { source, target, preservedReferenceIds: references, reason });
  return { mode: 'apply' as const, ...preview };
}

export function canonicalOrganization(state: CoreState, organizationId: string): Organization | undefined {
  const visited = new Set<string>(); let record = state.organizations.find(item => item.id === organizationId);
  while (record?.mergedInto && !visited.has(record.id)) { visited.add(record.id); record = state.organizations.find(item => item.id === record!.mergedInto); }
  return record;
}

export function reviseIndicator(state: CoreState, account: Account, indicatorId: string, body: Body): IndicatorDefinition {
  const current = state.indicators.find(item => item.id === indicatorId); if (!current) throw new GovernanceError('Indicator unavailable.', 404);
  const countryCode = current.countryCode || text(body.countryCode); const scope = { id: current.id, agencyId: 'UNDP', countryCode };
  if (!countryCode || !can(account, 'programme.edit', scope)) throw new GovernanceError('Choose a country within your programme assignment.', 403);
  if (body.expectedVersion !== (current.version || 1)) throw new GovernanceError('The indicator changed. Reload before saving.', 409);
  if (current.countryCode && state.indicators.some(item => item.supersedesId === current.id && item.countryCode === countryCode)) throw new GovernanceError('Revise the latest indicator definition.', 409);
  const next: IndicatorDefinition = { ...clone(current), id: `indicator-${randomUUID()}`, countryCode, version: current.countryCode ? (current.version || 1) + 1 : 1, sourceDefinitionId: current.sourceDefinitionId || current.id, supersedesId: current.id, history: clone(current.history || []) };
  for (const field of ['code', 'name', 'unit', 'framework', 'description'] as const) if (field in body) next[field] = text(body[field]);
  if (!next.code || !next.name || !next.unit) throw new GovernanceError('Add an indicator code, name and unit.');
  if (Array.isArray(body.mappings)) next.mappings = (body.mappings as unknown[]).map(String).map(line => { const [framework, ...rest] = line.split(':'); return { framework: framework.trim().slice(0, 60), code: rest.join(':').trim().slice(0, 40) }; }).filter(m => m.framework && m.code).slice(0, 8);
  if ('aggregation' in body) { if (!['sum', 'latest', 'distinct'].includes(String(body.aggregation))) throw new GovernanceError('Choose an aggregation rule.'); next.aggregation = body.aggregation as IndicatorDefinition['aggregation']; }
  next.active = typeof body.active === 'boolean' ? body.active : true;
  const before = { ...clone(current), history: [] };
  // A country revision cannot retire the shared common framework.
  if (current.countryCode) current.active = false;
  const history = event(state, account, scope, current.countryCode ? 'Versioned programme indicator' : 'Created country indicator from common framework', before, { ...next, history: [] });
  next.history!.push(history); state.indicators.push(next); return clone(next);
}

export function reviseStrategy(state: CoreState, account: Account, strategyId: string, body: Body): Strategy {
  const current = state.strategies.find(item => item.id === strategyId);
  if (!current || !can(account, 'programme.edit', current)) throw new GovernanceError('Strategy unavailable for your assignment.', 403);
  if (body.expectedVersion !== current.version) throw new GovernanceError('The strategy changed. Reload before saving.', 409);
  if (state.strategies.some(item => item.supersedesId === current.id)) throw new GovernanceError('Revise the latest strategy version.', 409);
  const next: Strategy = { ...clone(current), id: `strategy-${randomUUID()}`, supersedesId: current.id, version: current.version + 1 };
  for (const field of ['title', 'period', 'sourceUrl'] as const) if (field in body) next[field] = text(body[field]);
  if ('priorities' in body) { if (!Array.isArray(body.priorities) || body.priorities.some(item => typeof item !== 'string')) throw new GovernanceError('Priorities must be a list of text.'); next.priorities = [...new Set((body.priorities as string[]).map(item => item.trim()).filter(Boolean))]; }
  if (!next.title || !next.period) throw new GovernanceError('Add a strategy title and period.');
  state.strategies.push(next); event(state, account, current, 'Created strategy version; existing project alignment preserved', current, next); return clone(next);
}
