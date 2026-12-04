import type { IncomingMessage } from 'node:http';
import type { ApiCall, CoreState, Project } from '../../shared/model';
import { agreementOf, closureFactsOf, grantSteps, currentStep, recordOrigin, originLabel } from '../../shared/gms';
import { effectiveProjectPlan } from '../../shared/plan';
import { CoreError } from '../store';
import { readIntegration, SAMPLE_EXTERNAL_SYSTEM } from './state';

/**
 * Read-only data API (placeholder keys). It is the return route of the GMS interface: reference data,
 * approved plans, payment status and exceptions go back to an external system, and published
 * programme data is available to other authorized systems such as the Knowledge and Learning Platform.
 * Every response is filtered by the calling system's scope; nothing here writes to the record.
 */
export type ApiClient = { id: string; name: string; key: string; tier: 'country-system' | 'published'; countryCodes: string[] | null; systemId?: string; purpose: string };
export const API_CLIENTS: ApiClient[] = [
  { id: 'external-gms-per', name: 'Sample external GMS', key: 'sgp-demo-external-gms', tier: 'country-system', countryCodes: [SAMPLE_EXTERNAL_SYSTEM.countryCode], systemId: SAMPLE_EXTERNAL_SYSTEM.id, purpose: 'Reads back reference data, approved plans, payment status and exceptions for its own country.' },
  { id: 'klp', name: 'Knowledge and Learning Platform', key: 'sgp-demo-klp', tier: 'published', countryCodes: null, purpose: 'Reads published grant information across countries.' }
];
export const API_ENDPOINTS: { path: string; summary: string; tiers: ApiClient['tier'][] }[] = [
  { path: '/api/data/v1/reference', summary: 'Reference data: countries, indicators, strategic priorities, calls and organization types', tiers: ['country-system', 'published'] },
  { path: '/api/data/v1/grants', summary: 'Grants in scope, with their current step. Filters: country, status', tiers: ['country-system', 'published'] },
  { path: '/api/data/v1/grants/{id}', summary: 'One grant with its seven steps', tiers: ['country-system', 'published'] },
  { path: '/api/data/v1/grants/{id}/plan', summary: 'The approved plan in force: activities, results with baselines and targets, instalments', tiers: ['country-system'] },
  { path: '/api/data/v1/grants/{id}/payments', summary: 'Payment requests with their status and the finance-feed transactions that settled them', tiers: ['country-system'] },
  { path: '/api/data/v1/applications', summary: 'Records this system sent, with their platform IDs and status', tiers: ['country-system'] },
  { path: '/api/data/v1/exceptions', summary: 'Records returned to this system, and open finance exceptions in its country', tiers: ['country-system'] }
];
const calls: ApiCall[] = [];
export const apiCalls = () => calls.slice(-40).reverse();
function log(clientId: string, method: string, path: string, status: number, rows: number | null) { calls.push({ at: new Date().toISOString(), clientId, method, path, status, rows }); if (calls.length > 200) calls.splice(0, calls.length - 200); }

export function openApiDocument() {
  const paths = Object.fromEntries(API_ENDPOINTS.map(e => [e.path.replace('/api/data/v1', ''), { get: { summary: e.summary, security: [{ apiKey: [] }], ...(e.path.includes('{id}') ? { parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }] } : {}), responses: { '200': { description: 'OK' }, '401': { description: 'Missing or unknown API key' }, '403': { description: 'Outside the calling system\'s scope' }, '404': { description: 'Not found in scope' } } } }]));
  return { openapi: '3.1.0', info: { title: 'UNDP SGP Backend data API (demonstration)', version: '0.1.0', description: 'Read-only access for external country systems and other authorized systems. Demonstration build with synthetic data and placeholder keys.' }, servers: [{ url: '/api/data/v1' }], components: { securitySchemes: { apiKey: { type: 'apiKey', in: 'header', name: 'X-API-Key' } } }, paths };
}

function grantSummary(state: CoreState, client: ApiClient, raw: Project) {
  const project = effectiveProjectPlan(raw, new Date().toISOString().slice(0, 10));
  const application = state.applications.find(a => a.id === project.applicationId); const organization = state.organizations.find(o => o.id === project.organizationId);
  const steps = grantSteps({ application, project, reports: state.reports, feedRows: readIntegration(state).feedRows });
  const base = { id: project.id, projectNumber: project.sourceIds[0] || project.id, title: project.title, country: project.countryCode, countryName: project.countryName, organization: organization?.name || null, focus: project.theme, status: project.status, start: project.plannedStart, end: project.revisedEnd || project.plannedEnd, currentStep: currentStep(steps), source: originLabel(recordOrigin(application, project)) };
  if (client.tier === 'published') return base;
  return { ...base, grantAmount: project.grantAmount, currency: project.currency, updatedAt: project.updatedAt, version: project.version };
}
const inScope = (client: ApiClient, project: Project) => project.agencyId === 'UNDP' && (!client.countryCodes || client.countryCodes.includes(project.countryCode)) && (client.tier !== 'published' || project.status !== 'Starting');

function respond(state: CoreState, client: ApiClient, segments: string[], params: URLSearchParams): unknown {
  const [resource, id, sub] = segments; const integration = readIntegration(state);
  const need = (tier: ApiClient['tier']) => { if (client.tier !== tier) throw new CoreError(403, 'This endpoint is outside the calling system\'s scope.', 'FORBIDDEN'); };
  if (!resource) return { name: 'UNDP SGP Backend data API', version: 'v1', demonstration: true, client: { id: client.id, name: client.name, tier: client.tier, countries: client.countryCodes || 'all' }, endpoints: API_ENDPOINTS.filter(e => e.tiers.includes(client.tier)).map(e => ({ path: e.path, summary: e.summary })) };
  if (resource === 'reference') {
    const countries = [...new Map(state.projects.filter(p => inScope(client, p)).map(p => [p.countryCode, p.countryName])).entries()].map(([code, name]) => ({ code, name }));
    return { countries, indicators: state.indicators.filter(i => i.active && (!i.countryCode || !client.countryCodes || client.countryCodes.includes(i.countryCode))).map(i => ({ code: i.code, name: i.name, unit: i.unit, framework: i.framework, aggregation: i.aggregation })), strategicPriorities: state.strategies.filter(s => !client.countryCodes || client.countryCodes.includes(s.countryCode)).map(s => ({ country: s.countryCode, title: s.title, period: s.period, priorities: s.priorities })), calls: state.calls.filter(c => c.status !== 'Draft' && (!client.countryCodes || client.countryCodes.includes(c.countryCode))).map(c => ({ id: c.id, country: c.countryCode, title: c.title, opens: c.opensAt, closes: c.closesAt, status: c.status, ...(client.tier === 'country-system' ? { maximumAmount: c.maximumAmount, currency: c.currency, criteria: c.criteria } : {}) })), organizationTypes: [...new Set(state.organizations.map(o => o.type))].sort() };
  }
  if (resource === 'grants' && !id) {
    const country = params.get('country'), status = params.get('status');
    return { grants: state.projects.filter(p => inScope(client, p) && (!country || p.countryCode === country) && (!status || p.status === status)).map(p => grantSummary(state, client, p)) };
  }
  if (resource === 'grants' && id) {
    const raw = state.projects.find(p => p.id === id && inScope(client, p)); if (!raw) throw new CoreError(404, 'Grant not found in this system\'s scope.', 'NOT_FOUND');
    const project = effectiveProjectPlan(raw, new Date().toISOString().slice(0, 10)); const application = state.applications.find(a => a.id === project.applicationId);
    if (!sub) return { ...grantSummary(state, client, raw), steps: grantSteps({ application, project, reports: state.reports, feedRows: integration.feedRows }).map(s => ({ step: s.n, title: s.title, state: s.state, headline: s.headline })) };
    need('country-system');
    if (sub === 'plan') { const agreement = agreementOf(project); return { grantId: project.id, planVersion: project.version, agreement: { reference: agreement.reference, signedAt: agreement.signedAt, status: agreement.status }, approvedEnd: project.revisedEnd || project.plannedEnd, grantAmount: project.grantAmount, currency: project.currency, activities: project.activities.map(a => ({ id: a.id, title: a.title, start: a.plannedStart, end: a.plannedEnd, budget: a.plannedCost, status: a.status })), results: project.indicators.map(i => { const d = state.indicators.find(x => x.id === i.definitionId); return { indicator: d?.code || i.definitionId, name: d?.name, unit: d?.unit, baseline: i.baseline, target: i.target }; }), instalments: project.instalments.map(i => ({ id: i.id, label: i.label, amount: i.amount, currency: i.currency, due: i.dueDate, condition: i.condition })), approvedChanges: project.changes.filter(c => c.status === 'Approved').map(c => ({ field: c.field, value: c.proposed, effective: c.effectiveDate })) }; }
    if (sub === 'payments') { const closure = closureFactsOf(project); return { grantId: project.id, financeAsOf: project.finance.asOf, requests: project.paymentRequests.filter(r => r.status !== 'Draft').map(r => ({ id: r.id, instalment: r.instalmentId, amount: r.amount, currency: r.currency, requested: r.requestedAt, status: r.status, transactions: r.transactionIds.map(tid => { const t = project.finance.transactions.find(x => x.id === tid); return t ? { reference: t.sourceId, date: t.date, amount: t.amount, currency: t.currency } : { reference: tid }; }) })), financialAcquittal: closure.financialAcquittal.done }; }
    throw new CoreError(404, 'Endpoint not found.', 'NOT_FOUND');
  }
  if (resource === 'applications') { need('country-system'); return { applications: state.applications.filter(a => a.origin?.systemId === client.systemId).map(a => ({ sourceId: a.origin!.sourceId, platformId: a.id, title: a.title, status: a.status, receivedAt: a.origin!.receivedAt, batch: a.origin!.batchId, grantId: a.projectId })) }; }
  if (resource === 'exceptions') {
    need('country-system');
    const latest = new Map<string, { batch: string; outcome: string; reasons: string[]; title: string; at: string }>();
    for (const batch of integration.batches.filter(b => b.systemId === client.systemId)) for (const r of batch.results) latest.set(r.sourceId, { batch: batch.id, outcome: r.outcome, reasons: r.reasons, title: r.title, at: batch.receivedAt });
    return { returnedRecords: [...latest.entries()].filter(([, r]) => r.outcome === 'Rejected').map(([sourceId, r]) => ({ sourceId, title: r.title, batch: r.batch, returnedAt: r.at, reasons: r.reasons })), financeExceptions: integration.feedRows.filter(r => r.match.status === 'Exception' && (!client.countryCodes || client.countryCodes.includes(r.countryCode))).map(r => ({ reference: r.sourceId, date: r.date, projectNumber: r.projectNumber, grantId: r.match.projectId || null, type: r.type, amount: r.amount, currency: r.currency, reason: r.match.reason, status: r.match.resolution || 'Open' })) };
  }
  throw new CoreError(404, 'Endpoint not found.', 'NOT_FOUND');
}

/** Handle a data API request. Returns the status and body to send; the caller owns the HTTP response. */
export function dataApi(state: CoreState, request: IncomingMessage, pathname: string, params: URLSearchParams): { status: number; body: unknown } {
  const segments = pathname.slice('/api/data/v1'.length).split('/').filter(Boolean);
  if (segments[0] === 'openapi.json') return { status: 200, body: openApiDocument() };
  const key = String(request.headers['x-api-key'] || /^Bearer (.+)$/.exec(String(request.headers.authorization || ''))?.[1] || '');
  const client = API_CLIENTS.find(c => c.key === key);
  if (!client) { log('unknown', request.method || 'GET', pathname, 401, null); return { status: 401, body: { error: 'Send a valid X-API-Key header.', code: 'API_KEY_REQUIRED' } }; }
  if (request.method !== 'GET') { log(client.id, request.method || '', pathname, 405, null); return { status: 405, body: { error: 'The data API is read-only.', code: 'READ_ONLY' } }; }
  try {
    const body = respond(state, client, segments, params); const first = body && typeof body === 'object' ? Object.values(body).find(Array.isArray) as unknown[] | undefined : undefined;
    log(client.id, 'GET', pathname, 200, first ? first.length : null); return { status: 200, body };
  } catch (error) { const e = error as CoreError; const status = Number.isInteger(e.status) ? e.status : 500; log(client.id, 'GET', pathname, status, null); return { status, body: { error: status === 500 ? 'Unable to complete this request.' : e.message, code: e.code || 'INVALID_REQUEST' } }; }
}
