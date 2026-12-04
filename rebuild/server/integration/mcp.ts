import type { Account, Bootstrap, McpCall } from '../../shared/model';
import { can } from '../../shared/policy';
import { grantSteps, currentStep, recordOrigin, originLabel, agreementOf } from '../../shared/gms';
import type { Store } from '../store';
import { bootstrap } from '../domain';
import { visibleFeedRows } from './feed';

/**
 * MCP server (placeholder connection). A small, working Model Context Protocol endpoint with read-only
 * tools over grants, documents and reports. Every tool answers from the same scoped projection the
 * application gives the signed-in person, so an assistant can never see more than its user can.
 * Nothing is connected to it yet: the Microsoft 365 Copilot connection is set up with UNDP IT later.
 */
export const MCP_SERVER = { name: 'sgp-backend', title: 'UNDP SGP Backend (demonstration)', version: '0.1.0' };
const PROTOCOL = '2025-06-18';
type Tool = { name: string; title: string; description: string; inputSchema: Record<string, unknown>; run: (data: Bootstrap, args: Record<string, unknown>, context: { store: Store; account: Account }) => unknown };
const text = (value: unknown) => typeof value === 'string' ? value.trim() : '';
const limitOf = (value: unknown) => Math.min(50, Math.max(1, Number(value) || 10));

function grantRow(data: Bootstrap, project: Bootstrap['projects'][number]) {
  const application = data.applications.find(a => a.id === project.applicationId);
  const steps = grantSteps({ application, project, reports: data.reports });
  return { id: project.id, projectNumber: project.sourceIds[0] || project.id, title: project.title, country: project.countryName, organization: data.organizations.find(o => o.id === project.organizationId)?.name || null, focus: project.theme, status: project.status, currentStep: `${currentStep(steps)}. ${steps[currentStep(steps) - 1].title}`, grantAmount: project.grantAmount, currency: project.currency, end: project.revisedEnd || project.plannedEnd };
}
export const MCP_TOOLS: Tool[] = [
  { name: 'search_grants', title: 'Search grants', description: 'Find grants the signed-in person can see, by words in the title, project number or organization, and optionally by country code or status.',
    inputSchema: { type: 'object', properties: { query: { type: 'string', description: 'Words to look for' }, country: { type: 'string', description: 'ISO3 country code, for example KEN' }, status: { type: 'string', enum: ['Starting', 'Active', 'On hold', 'Closing', 'Closed'] }, limit: { type: 'integer', minimum: 1, maximum: 50 } } },
    run: (data, args) => { const q = text(args.query).toLowerCase(), country = text(args.country).toUpperCase(), status = text(args.status); const rows = data.projects.filter(p => (!country || p.countryCode === country) && (!status || p.status === status) && (!q || `${p.title} ${p.sourceIds.join(' ')} ${p.id} ${data.organizations.find(o => o.id === p.organizationId)?.name || ''} ${p.theme}`.toLowerCase().includes(q))); return { total: rows.length, grants: rows.slice(0, limitOf(args.limit)).map(p => grantRow(data, p)) }; } },
  { name: 'get_grant', title: 'Get a grant', description: 'One grant in full: where it stands on the seven steps, its activities, results, agreement and, where the person holds a financial view, its payment requests.',
    inputSchema: { type: 'object', properties: { id: { type: 'string', description: 'Grant ID or project number' } }, required: ['id'] },
    run: (data, args, { store, account }) => { const id = text(args.id); const project = data.projects.find(p => p.id === id || p.sourceIds.includes(id)); if (!project) throw new Error('No grant with that ID is available to this person.'); const application = data.applications.find(a => a.id === project.applicationId); const feedRows = visibleFeedRows(store.read(), account); const steps = grantSteps({ application, project, reports: data.reports, feedRows }); const agreement = agreementOf(project); const finance = can(account, 'finance.read', project);
      return { ...grantRow(data, project), summary: project.summary, source: originLabel(recordOrigin(application, project)), agreement: { reference: agreement.reference, status: agreement.status, signedAt: agreement.signedAt }, steps: steps.map(s => ({ step: s.n, title: s.title, state: s.state, headline: s.headline, attention: s.attention || null })), activities: project.activities.map(a => ({ title: a.title, status: a.status, progress: a.progress, end: a.plannedEnd })), results: project.indicators.map(i => { const d = data.indicators.find(x => x.id === i.definitionId); const latest = [...i.observations].sort((a, b) => a.date.localeCompare(b.date)).at(-1); return { indicator: d?.name || i.definitionId, unit: d?.unit, baseline: i.baseline, target: i.target, latest: latest?.value ?? null, asOf: latest?.date ?? null }; }), ...(finance ? { paymentRequests: project.paymentRequests.map(r => ({ amount: r.amount, currency: r.currency, status: r.status, requested: r.requestedAt })), financeAsOf: project.finance.asOf } : { paymentRequests: 'Not available with this person\'s access.' }) }; } },
  { name: 'list_documents', title: 'List documents', description: 'Documents and media the signed-in person can open, optionally for one grant or matching some words. Returns names, types and sharing status.',
    inputSchema: { type: 'object', properties: { grantId: { type: 'string' }, query: { type: 'string' }, limit: { type: 'integer', minimum: 1, maximum: 50 } } },
    run: (data, args) => { const q = text(args.query).toLowerCase(), grantId = text(args.grantId); const rows = data.assets.filter(a => (!grantId || a.projectId === grantId) && (!q || `${a.name} ${a.description} ${a.tags.join(' ')}`.toLowerCase().includes(q))); return { total: rows.length, documents: rows.slice(0, limitOf(args.limit)).map(a => ({ id: a.id, name: a.name, kind: a.kind, grantId: a.projectId, classification: a.classification, availability: a.availability, versions: a.versions.length, link: `/core/documents?asset=${encodeURIComponent(a.id)}` })) }; } },
  { name: 'list_reports', title: 'List reports', description: 'Reports the signed-in person can read, optionally of one kind (Interim, Final, AMR, Donor, Factsheet) or status.',
    inputSchema: { type: 'object', properties: { kind: { type: 'string' }, status: { type: 'string' }, limit: { type: 'integer', minimum: 1, maximum: 50 } } },
    run: (data, args) => { const kind = text(args.kind), status = text(args.status); const rows = data.reports.filter(r => (!kind || r.kind === kind) && (!status || r.status === status)); return { total: rows.length, reports: rows.slice(0, limitOf(args.limit)).map(r => ({ id: r.id, title: r.title, kind: r.kind, status: r.status, cutoff: r.cutoff, grants: r.projectIds.length, missingValues: r.missing.length })) }; } },
  { name: 'get_report', title: 'Get a report', description: 'One report with its narrative and the cutoff date its figures were frozen at.',
    inputSchema: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] },
    run: (data, args) => { const report = data.reports.find(r => r.id === text(args.id)); if (!report) throw new Error('No report with that ID is available to this person.'); return { id: report.id, title: report.title, kind: report.kind, status: report.status, cutoff: report.cutoff, narrative: report.narrative, grants: report.projectIds, missingValues: report.missing, snapshotChecksum: report.snapshot?.checksum || null }; } },
  { name: 'portfolio_summary', title: 'Portfolio summary', description: 'Counts of grants by status and country, and grant totals by currency, for everything the signed-in person can see. Totals are given per currency.',
    inputSchema: { type: 'object', properties: { country: { type: 'string', description: 'ISO3 country code' } } },
    run: (data, args, { store, account }) => { const country = text(args.country).toUpperCase(); const projects = data.projects.filter(p => !country || p.countryCode === country); const tally = (key: (p: typeof projects[number]) => string) => projects.reduce<Record<string, number>>((out, p) => { out[key(p)] = (out[key(p)] || 0) + 1; return out; }, {}); const totals = projects.reduce<Record<string, number>>((out, p) => { if (p.grantAmount != null) out[p.currency] = (out[p.currency] || 0) + p.grantAmount; return out; }, {}); const exceptions = visibleFeedRows(store.read(), account).filter(r => r.match.status === 'Exception' && (!country || r.countryCode === country)).length;
      return { grants: projects.length, byStatus: tally(p => p.status), byCountry: tally(p => p.countryName), grantTotalsByCurrency: totals, applicationsInReview: data.applications.filter(a => (!country || a.countryCode === country) && ['Submitted', 'In review', 'Changes requested'].includes(a.status)).length, openFinanceExceptions: exceptions }; } }
];
const calls: McpCall[] = [];
export const mcpCalls = (accountId?: string) => calls.filter(c => !accountId || c.accountId === accountId).slice(-30).reverse();

type Rpc = { jsonrpc?: string; id?: string | number | null; method?: string; params?: Record<string, unknown> };
/** Answer one JSON-RPC message. Returns null for notifications, which take no reply. */
export function mcpMessage(store: Store, account: Account, message: Rpc): Record<string, unknown> | null {
  const reply = (result: unknown) => ({ jsonrpc: '2.0', id: message.id ?? null, result });
  const fail = (code: number, text: string) => ({ jsonrpc: '2.0', id: message.id ?? null, error: { code, message: text } });
  if (message.jsonrpc !== '2.0' || typeof message.method !== 'string') return fail(-32600, 'Invalid request.');
  if (message.method.startsWith('notifications/')) return null;
  if (message.method === 'initialize') return reply({ protocolVersion: typeof message.params?.protocolVersion === 'string' ? message.params.protocolVersion : PROTOCOL, capabilities: { tools: { listChanged: false } }, serverInfo: MCP_SERVER, instructions: 'Read-only access to the SGP Backend demonstration data, limited to what the signed-in person can see. All data is synthetic.' });
  if (message.method === 'ping') return reply({});
  if (message.method === 'tools/list') return reply({ tools: MCP_TOOLS.map(({ run: _run, ...tool }) => ({ ...tool, annotations: { readOnlyHint: true } })) });
  if (message.method === 'tools/call') {
    const tool = MCP_TOOLS.find(t => t.name === message.params?.name); if (!tool) return fail(-32602, `Unknown tool: ${String(message.params?.name)}`);
    const args = (message.params?.arguments && typeof message.params.arguments === 'object' ? message.params.arguments : {}) as Record<string, unknown>;
    try {
      const result = tool.run(bootstrap(store, account), args, { store, account });
      const size = result && typeof result === 'object' && 'total' in result ? `${(result as { total: number }).total} found` : 'answered';
      calls.push({ at: new Date().toISOString(), accountId: account.id, accountName: account.name, tool: tool.name, summary: `${JSON.stringify(args)} · ${size}` }); if (calls.length > 200) calls.splice(0, calls.length - 200);
      return reply({ content: [{ type: 'text', text: JSON.stringify(result, null, 2) }], structuredContent: result, isError: false });
    } catch (error) { return reply({ content: [{ type: 'text', text: (error as Error).message }], isError: true }); }
  }
  return fail(-32601, `Method not found: ${message.method}`);
}
