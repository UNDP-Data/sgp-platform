import { createHash, timingSafeEqual } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Account, CoreState } from '../../shared/model';
import { can } from '../../shared/policy';
import { isReadOnlyAtSource } from '../../shared/gms';
import { PLACEHOLDERS } from '../../shared/demo';
import { MAIL_TEMPLATES, localOutbox, runReminders, visibleOutbox } from './mail';
import { CoreError, type Store } from '../store';
import { applicationReadable } from '../domain';
import { API_CLIENTS, API_ENDPOINTS, apiCalls, dataApi } from './data-api';
import { canOperateIntegrations, receiveExternalBatch } from './external';
import { FEED_DAYS, resolveFeedException, runFeed, visibleFeedRows } from './feed';
import { MCP_SERVER, MCP_TOOLS, mcpCalls, mcpMessage } from './mcp';
import { EXTERNAL_FIELD_MAP, EXTERNAL_SAMPLE_BATCHES, readIntegration } from './state';

const send = (response: ServerResponse, status: number, value: unknown, headers: Record<string, string> = {}) => { response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...headers }); response.end(JSON.stringify(value)); };
async function body(request: IncomingMessage, limit = 256 * 1024) { const parts: Buffer[] = []; let size = 0; for await (const chunk of request) { size += chunk.length; if (size > limit) throw new CoreError(413, 'The request is too large.'); parts.push(chunk as Buffer); } const raw = Buffer.concat(parts).toString('utf8'); try { return raw ? JSON.parse(raw) : {}; } catch { throw new CoreError(400, 'Send valid JSON.'); } }

// ---- Demonstration passcode -------------------------------------------------------------------------------
// A hosted demonstration is kept behind one shared passcode (SGP_DEMO_PASSCODE). It stands in front of the
// stand-in sign-in; the data API and MCP endpoint keep their own keys so non-browser clients can call them.
const passcode = () => process.env.SGP_DEMO_PASSCODE || '';
const cookieValue = () => createHash('sha256').update(`sgp-demo:${passcode()}`).digest('hex');
const safeEqual = (a: string, b: string) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && timingSafeEqual(x, y); };
function unlocked(request: IncomingMessage) { if (!passcode()) return true; const cookie = /(?:^|;\s*)sgp_demo=([a-f0-9]{64})/.exec(String(request.headers.cookie || ''))?.[1] || ''; return safeEqual(cookie, cookieValue()); }
const GATE_PAGE = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>UNDP SGP Backend · demonstration</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#142330;color:#17252F;font:16px/1.5 "Avenir Next",system-ui,sans-serif}main{background:#fff;border-radius:8px;padding:40px;width:min(420px,calc(100vw - 48px));box-sizing:border-box}img{width:132px;height:auto;display:block;margin-bottom:28px}h1{font-size:26px;line-height:1.15;margin:0 0 8px}p{margin:0 0 22px;color:#526171;font-size:15px}label{display:block;font-size:13px;font-weight:650;margin-bottom:6px}input{width:100%;box-sizing:border-box;min-height:44px;border:1px solid #c5ced8;border-radius:6px;padding:0 12px;font:inherit}button{margin-top:14px;width:100%;min-height:44px;border:0;border-radius:6px;background:#3454D1;color:#fff;font:inherit;font-weight:650;cursor:pointer}button:hover{background:#253DA6}[role=alert]{color:#A13930;font-size:14px;min-height:21px;margin-top:10px}</style></head><body><main><img src="/brand/sgp-logo-transparent.png" alt="GEF Small Grants Programme"><h1>SGP Backend demonstration</h1><p>A demonstration build with synthetic data. Enter the passcode you were sent.</p><form id="f"><label for="p">Passcode</label><input id="p" type="password" autocomplete="off" autofocus required><button>Open the demonstration</button><div role="alert" id="e"></div></form></main><script>document.getElementById('f').addEventListener('submit',async e=>{e.preventDefault();const r=await fetch('/demo/unlock',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({passcode:document.getElementById('p').value})});if(r.ok)location.reload();else document.getElementById('e').textContent='That passcode is not right.';});</script></body></html>`;

/** Same-host requests are allowed when the service is hosted; the original local-only rule still covers local use. */
export function trustedOrigin(request: IncomingMessage) { const origin = request.headers.origin; if (!origin) return true; try { const u = new URL(origin); return u.host === request.headers.host || (process.env.SGP_PUBLIC_ORIGIN || '').split(',').map(x => x.trim()).filter(Boolean).includes(u.origin); } catch { return false; } }

/**
 * Requests outside /api/core: the passcode gate, the data API and the MCP endpoint.
 * Returns true when the request has been answered.
 */
export async function handleOutsideCore(store: Store, request: IncomingMessage, response: ServerResponse, url: URL, pathname: string): Promise<boolean> {
  const method = request.method || 'GET';
  if (pathname === '/demo/unlock' && method === 'POST') {
    const input = await body(request, 4096); if (!passcode() || !safeEqual(String(input.passcode || ''), passcode())) { await new Promise(resolve => setTimeout(resolve, 400)); send(response, 401, { error: 'That passcode is not right.', code: 'DEMO_LOCKED' }); return true; }
    send(response, 200, { unlocked: true }, { 'Set-Cookie': `sgp_demo=${cookieValue()}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${14 * 86400}${request.headers['x-forwarded-proto'] === 'https' ? '; Secure' : ''}` }); return true;
  }
  if (pathname === '/api/data/v1' || pathname.startsWith('/api/data/v1/')) { const result = dataApi(store.read(), request, pathname, url.searchParams); send(response, result.status, result.body, { 'Access-Control-Allow-Origin': '*' }); return true; }
  if (pathname === '/mcp') {
    if (method !== 'POST') { send(response, 405, { jsonrpc: '2.0', id: null, error: { code: -32000, message: 'Send JSON-RPC messages with POST.' } }, { Allow: 'POST' }); return true; }
    let account: Account; try { account = store.account(/^Bearer (.+)$/.exec(String(request.headers.authorization || ''))?.[1] || ''); } catch { send(response, 401, { jsonrpc: '2.0', id: null, error: { code: -32001, message: 'Sign in: send the person\'s session token as a Bearer token.' } }, { 'WWW-Authenticate': 'Bearer' }); return true; }
    const input = await body(request); const messages = Array.isArray(input) ? input : [input];
    const replies = messages.map(message => mcpMessage(store, account, message)).filter(Boolean);
    if (!replies.length) { response.writeHead(202); response.end(); return true; }
    send(response, 200, Array.isArray(input) ? replies : replies[0]); return true;
  }
  if (!unlocked(request) && pathname !== '/api/core/health') {
    if (pathname.startsWith('/api/')) { send(response, 401, { error: 'Enter the demonstration passcode first.', code: 'DEMO_LOCKED' }); return true; }
    if (method === 'GET' && !/^\/brand\//.test(pathname)) { response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' }); response.end(GATE_PAGE); return true; }
  }
  return false;
}

/** What the Integrations area shows, already narrowed to what this person may see. */
export function integrationView(store: Store, state: CoreState, account: Account) {
  const integration = readIntegration(state); const operate = canOperateIntegrations(account);
  const staff = operate || can(account, 'programme.read') || state.projects.some(p => can(account, 'project.edit', p) && can(account, 'finance.read', p) && can(account, 'programme.read', p));
  if (!staff) throw new CoreError(403, 'The Integrations area is for programme staff.', 'FORBIDDEN');
  const sees = (countryCode: string) => can(account, 'application.read', { agencyId: 'UNDP', countryCode }) && can(account, 'programme.read', { agencyId: 'UNDP', countryCode });
  const feedRows = visibleFeedRows(state, account);
  return {
    canOperate: operate,
    external: integration.systems.map(system => { const visible = sees(system.countryCode); const batches = visible ? integration.batches.filter(b => b.systemId === system.id) : []; return { system, visible, batches, remaining: EXTERNAL_SAMPLE_BATCHES.length - integration.batches.filter(b => b.systemId === system.id).length, records: state.applications.filter(a => a.origin?.systemId === system.id && applicationReadable(account, a)).map(a => ({ id: a.id, sourceId: a.origin!.sourceId, title: a.title, status: a.status, organization: state.organizations.find(o => o.id === a.organizationId)?.name || '', requestedAmount: a.requestedAmount, currency: a.currency, receivedAt: a.origin!.receivedAt, batchId: a.origin!.batchId })), fieldMap: EXTERNAL_FIELD_MAP }; }),
    feed: { days: FEED_DAYS, runs: integration.feedRuns, nextDay: FEED_DAYS[integration.feedRuns.length] || null, rows: feedRows.map(r => { const project = state.projects.find(p => p.id === r.match.projectId); return { ...r, projectTitle: project?.title || null, canResolve: r.match.status === 'Exception' && can(account, 'project.edit', project || { agencyId: 'UNDP', countryCode: r.countryCode }) && can(account, 'finance.read', project || { agencyId: 'UNDP', countryCode: r.countryCode }) }; }), vendorIds: Object.fromEntries(Object.entries(integration.vendorIds).filter(([id]) => { const o = state.organizations.find(x => x.id === id); return o && (operate || can(account, 'finance.read', o)); })) },
    dataApi: { clients: API_CLIENTS.map(c => ({ id: c.id, name: c.name, key: c.key, tier: c.tier, countries: c.countryCodes, purpose: c.purpose })), endpoints: API_ENDPOINTS, calls: apiCalls() },
    mcp: { server: MCP_SERVER, endpoint: '/mcp', tools: MCP_TOOLS.map(({ run: _run, ...tool }) => tool), calls: mcpCalls(operate ? undefined : account.id) },
    counts: { frontendApplications: state.applications.filter(a => !a.origin && applicationReadable(account, a)).length, externalRecords: state.applications.filter(a => a.origin?.route === 'external' && applicationReadable(account, a)).length, feedRows: feedRows.length, feedMatched: feedRows.filter(r => r.match.status === 'Matched' || r.match.status === 'Resolved').length, feedExceptions: feedRows.filter(r => r.match.status === 'Exception').length, grants: state.projects.filter(p => can(account, 'project.read', p)).length },
    mail: { transport: localOutbox.name, messages: visibleOutbox(state, account), templates: Object.entries(MAIL_TEMPLATES).map(([key, t]) => ({ key, source: t.source, subject: t.en.subject })), runs: integration.reminderRuns || [] },
    placeholders: PLACEHOLDERS
  };
}

/** Writes under /api/core/integrations and /api/core/demo, run inside the store transaction. */
export function integrationMutation(store: Store, state: CoreState, account: Account, route: string[], input: Record<string, unknown>) {
  const [, area, id] = route;
  if (area === 'external' && id === 'receive') return receiveExternalBatch(state, account);
  if (area === 'feed' && id === 'run') return runFeed(state, account);
  if (area === 'exceptions' && id) return resolveFeedException(state, account, id, input);
  if (area === 'reminders' && id === 'run') return runReminders(state, account);
  throw new CoreError(404, 'Endpoint not found.');
}
/** Applications received from an external system are read-only here, whatever the person's role. */
export function guardExternalApplication(state: CoreState, id: string) { const application = state.applications.find(a => a.id === id); if (isReadOnlyAtSource(application)) throw new CoreError(409, `This record is held in ${application!.origin!.systemName || 'an external system'} and is corrected there. Changes arrive with its next batch.`, 'SOURCE_READ_ONLY'); }

export type IntegrationView = ReturnType<typeof integrationView>;
/** Integration facts for one grant, for the people who work on it: its vendor ID and its finance-feed transactions. */
export function grantIntegration(state: CoreState, account: Account, projectId: string) {
  const project = state.projects.find(p => p.id === projectId && can(account, 'project.read', p)); if (!project) throw new CoreError(404, 'Project not found in your assignment.');
  const integration = readIntegration(state); const finance = can(account, 'finance.read', project);
  return { vendorId: finance ? integration.vendorIds[project.organizationId] || null : null, feedRows: finance ? integration.feedRows.filter(r => r.match.projectId === project.id) : [], feedRuns: integration.feedRuns.length };
}
export type GrantIntegration = ReturnType<typeof grantIntegration>;
