import { Fragment, useState, type FormEvent, type ReactNode } from 'react';
import { ArrowRight, ArrowUpRight, Play, RotateCcw } from 'lucide-react';
import type { Bootstrap } from '../shared/model';
import { can } from '../shared/policy';
import { GMS_STEPS } from '../shared/gms';
import { api, sessionToken } from './api';
import { useIntegration, type IntegrationView } from './integration-api';
import { Badge, Button, Empty, ErrorMessage, Field, Modal, Money, PageTitle, date } from './ui';
import './workplan.css';
import { appLocation } from './base';
import { isPreview, resetPreview } from './preview';

type View = 'overview' | 'external' | 'feed' | 'api' | 'mcp' | 'mail';
const VIEWS: [View, string][] = [['overview', 'Overview'], ['external', 'External systems'], ['feed', 'Finance feed'], ['api', 'Data API'], ['mcp', 'MCP server'], ['mail', 'Email']];
type FeedRow = IntegrationView['feed']['rows'][number];
const href = (view: View, search: string) => { const scope = new URLSearchParams(search).get('scope'); return `/core/integrations?view=${view}${scope ? `&scope=${encodeURIComponent(scope)}` : ''}`; };
const pretty = (value: unknown) => JSON.stringify(value, null, 2);
const Section = ({ title, description, action, children }: { title: string; description?: ReactNode; action?: ReactNode; children: ReactNode }) => <section className="integration-section"><header><div><h2>{title}</h2>{description && <p>{description}</p>}</div>{action}</header>{children}</section>;

/** The Integrations area: the three routes by which information enters the SGP Backend, and the two by which other systems read it. */
export function Integrations({ data, refresh, search, embedded = false }: { data: Bootstrap; refresh: () => Promise<void>; search: string; embedded?: boolean }) {
  const requested = new URLSearchParams(search).get('view') as View; const view: View = VIEWS.some(([id]) => id === requested) ? requested : 'overview';
  const { view: integration, error: loadError, reload } = useIntegration(true, data.account.id);
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  async function run(path: string, body: unknown = {}) {
    setBusy(true); setError('');
    try { const value = await api(path, 'POST', body); await Promise.all([refresh(), reload()]); return value; }
    catch (e) { setError(e instanceof Error ? e.message : 'Unable to complete this.'); return undefined; }
    finally { setBusy(false); }
  }
  if (loadError) return <div className="integrations-area"><PageTitle eyebrow="SGP Backend" title="Integrations"/><Empty title="Integrations are for programme staff" description={loadError}/></div>;
  return <div className="integrations-area area-workspace">
    {!embedded && <PageTitle eyebrow="SGP Backend" title="Integrations" actions={<a className="button ghost" href="/core/guide">Demonstration guide <ArrowUpRight size={16}/></a>}/>}
    <nav className="tabs" aria-label="Integration views" hidden={embedded}>{VIEWS.map(([id, label]) => <a key={id} href={href(id, search)} className={id === view ? 'active' : ''} aria-current={id === view ? 'page' : undefined}>{label}{id === 'feed' && integration && integration.counts.feedExceptions > 0 && <span> {integration.counts.feedExceptions}</span>}</a>)}</nav>
    <ErrorMessage error={error}/>
    {!integration ? <p className="muted" role="status">Loading…</p> : <>
      {view === 'overview' && <Overview integration={integration} search={search}/>}
      {view === 'external' && <External integration={integration} busy={busy} onReceive={() => void run('/integrations/external/receive')}/>}
      {view === 'feed' && <Feed integration={integration} data={data} busy={busy} onRun={() => void run('/integrations/feed/run')} onResolve={(id, body) => run(`/integrations/exceptions/${id}`, body)} error={error} clearError={() => setError('')}/>}
      {view === 'api' && <DataApi integration={integration} onCalled={reload}/>}
      {view === 'mcp' && <Mcp integration={integration} data={data} onCalled={reload}/>}
      {view === 'mail' && <Mail integration={integration} busy={busy} onRun={() => void run('/integrations/reminders/run')}/>}
    </>}
  </div>;
}

function Overview({ integration, search }: { integration: IntegrationView; search: string }) {
  const { counts } = integration; const system = integration.external[0];
  return <>
    <p className="lede">Grant information reaches the SGP Backend from the SGP frontend, external country systems and the finance feed. The frontend, the data API and the MCP server read it back out.</p>
    <div className="flow" role="group" aria-label="Information flow">
      <div className="flow-column"><h2>Comes in</h2>
        <a className="flow-card" style={{ ['--accent' as string]: '#158C8A' }} href="/core/grants"><strong>SGP frontend</strong><span>Applications, grant records and reports entered by people.</span><em>{counts.frontendApplications} applications · {counts.grants} grants</em></a>
        <a className="flow-card" style={{ ['--accent' as string]: '#B4423A' }} href={href('external', search)}><strong>External country system</strong><span>Applications and decisions from {system.system.name}.</span><em>{counts.externalRecords} records received · {system.remaining} sample batch{system.remaining === 1 ? '' : 'es'} left</em></a>
        <a className="flow-card" style={{ ['--accent' as string]: '#B7791F' }} href={href('feed', search)}><strong>Finance feed</strong><span>Daily Quantum transactions through PIMS+.</span><em>{integration.feed.runs.length} of {integration.feed.days.length} days run · {counts.feedMatched} matched · {counts.feedExceptions} to resolve</em></a>
      </div>
      <div className="flow-arrow" aria-hidden="true"><ArrowRight size={22}/></div>
      <div className="flow-core"><strong>UNDP SGP Backend</strong><p>Each grant is held once and follows seven steps.</p><ol>{GMS_STEPS.map(step => <li key={step.n}>{step.title}</li>)}</ol><p>Access is checked on the server for every request.</p></div>
      <div className="flow-arrow" aria-hidden="true"><ArrowRight size={22}/></div>
      <div className="flow-column"><h2>Goes out</h2>
        <a className="flow-card" style={{ ['--accent' as string]: '#158C8A' }} href="/core/work"><strong>SGP frontend</strong><span>Workspaces by role and the public updates page.</span></a>
        <a className="flow-card" style={{ ['--accent' as string]: '#B4423A' }} href={href('api', search)}><strong>Data API</strong><span>Read access for country systems and the Knowledge and Learning Platform.</span><em>{integration.dataApi.calls.length} recent call{integration.dataApi.calls.length === 1 ? '' : 's'}</em></a>
        <a className="flow-card" style={{ ['--accent' as string]: '#0B4F81' }} href={href('mcp', search)}><strong>MCP server</strong><span>Read-only tools for an assistant such as Microsoft 365 Copilot.</span><em>{integration.mcp.tools.length} tools · {integration.mcp.calls.length} recent call{integration.mcp.calls.length === 1 ? '' : 's'}</em></a>
      </div>
    </div>
    <Section title="Demonstration stand-ins" description="Synthetic data. Each connection runs against a stand-in for the system it will connect to.">
      <div className="table-wrap"><table className="table placeholder-table"><thead><tr><th>Part</th><th>In this demonstration</th><th>In the SGP Backend</th></tr></thead><tbody>{integration.placeholders.map(row => <tr key={row.part}><td>{row.part}</td><td>{row.here}</td><td>{row.real}</td></tr>)}</tbody></table></div>
    </Section>
  </>;
}

function External({ integration, busy, onReceive }: { integration: IntegrationView; busy: boolean; onReceive: () => void }) {
  return <>{integration.external.map(({ system, visible, batches, remaining, records, fieldMap }) => <div key={system.id}>
    <Section title={system.name} description="A country that keeps its own grant management system sends its records in batches. The adapter maps each record to the programme data model. Received records are read-only here."
      action={integration.canOperate && <Button disabled={busy || remaining === 0} onClick={onReceive}><Play size={16}/>{remaining ? 'Receive the next sample batch' : 'All batches received'}</Button>}>
      <dl className="system-card"><div><dt>Operated by</dt><dd>{system.operator}</dd></div><div><dt>Country programme</dt><dd>{system.countryCode}</dd></div><div><dt>Steps it covers</dt><dd>{system.steps.map(n => `${n}. ${GMS_STEPS[n - 1].short}`).join(', ')}</dd></div><div><dt>Connection</dt><dd>{system.connection}</dd></div><div><dt>Sample batches left</dt><dd>{remaining}</dd></div></dl>
      {!visible && <p className="muted">Records of this country programme are outside your assignment, so batches are shown as counts only. {integration.canOperate ? 'You can still receive a batch.' : ''}</p>}
      {visible && !batches.length && <Empty title="No batch received yet" description={integration.canOperate ? 'Receive the first sample batch to begin.' : 'A programme administrator receives the sample batches.'}/>}
      {batches.map(batch => <article className="batch" key={batch.id}>
        <header><strong>Batch {batch.id}</strong><span>Received {new Date(batch.receivedAt).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })} by {batch.receivedBy}</span><span>{batch.results.filter(r => r.outcome !== 'Rejected').length} taken in · {batch.results.filter(r => r.outcome === 'Rejected').length} returned</span></header>
        <div className="table-wrap"><table className="table"><thead><tr><th>Source ID</th><th>Record</th><th>Outcome</th><th>In the platform</th></tr></thead><tbody>{batch.results.map(r => <tr key={r.sourceId}><td>{r.sourceId}</td><td><strong>{r.title}</strong>{r.reasons.length > 0 && <ul className="reason-list">{r.reasons.map(reason => <li key={reason}>{reason}</li>)}</ul>}</td><td><Badge tone={r.outcome === 'Rejected' ? 'red' : 'green'}>{r.outcome === 'Rejected' ? 'Returned' : r.outcome}</Badge></td><td>{r.recordId ? <a className="text-link" href={`/core/applications/${encodeURIComponent(r.recordId)}`}>{r.decision} <ArrowUpRight size={14}/></a> : <span className="muted">Returned through the data API</span>}</td></tr>)}</tbody></table></div>
        <details><summary>Payload as sent by the system</summary><pre className="code-block" tabIndex={0}>{pretty(batch.payload)}</pre></details>
      </article>)}
    </Section>
    {visible && records.length > 0 && <Section title="Records held from this system" description="Each record keeps its source ID and batch.">
      <div className="table-wrap"><table className="table"><thead><tr><th>Record</th><th>Organization</th><th>Status</th><th>Source ID</th><th>Batch</th><th className="number">Requested</th></tr></thead><tbody>{records.map(r => <tr key={r.id}><td><a href={`/core/applications/${encodeURIComponent(r.id)}`}><strong>{r.title}</strong></a></td><td>{r.organization}</td><td><Badge>{r.status}</Badge></td><td>{r.sourceId}</td><td>{r.batchId}</td><td className="number"><Money value={r.requestedAmount} currency={r.currency}/></td></tr>)}</tbody></table></div>
    </Section>}
    <Section title="How the adapter maps a record" description="Sample mapping. The real one is agreed with each country team.">
      <div className="table-wrap"><table className="table"><thead><tr><th>Field in the external system</th><th>Programme data model</th><th>Rule</th></tr></thead><tbody>{fieldMap.map(([from, to, rule]) => <tr key={from}><td><span className="key">{from}</span></td><td>{to}</td><td>{rule}</td></tr>)}</tbody></table></div>
    </Section>
  </div>)}</>;
}

function Feed({ integration, data, busy, onRun, onResolve, error, clearError }: { integration: IntegrationView; data: Bootstrap; busy: boolean; onRun: () => void; onResolve: (id: string, body: unknown) => Promise<unknown>; error: string; clearError: () => void }) {
  const { feed } = integration; const [resolving, setResolving] = useState<FeedRow | null>(null), [action, setAction] = useState<'assign' | 'source' | 'dismiss'>('assign'), [projectId, setProjectId] = useState('');
  const exceptions = feed.rows.filter(r => r.match.status === 'Exception'); const settled = feed.rows.filter(r => r.match.status !== 'Exception');
  const candidates = resolving ? data.projects.filter(p => p.countryCode === resolving.countryCode && can(data.account, 'project.edit', p) && can(data.account, 'finance.read', p)) : [];
  const chosen = candidates.find(p => p.id === projectId); const openRequests = chosen && resolving?.type === 'Payment' ? chosen.paymentRequests.filter(r => ['Requested', 'Follow-up'].includes(r.status) && r.currency === resolving.currency) : [];
  function open(row: FeedRow) { clearError(); setResolving(row); setAction(row.match.projectId ? 'assign' : 'source'); setProjectId(row.match.projectId || ''); }
  async function submit(event: FormEvent<HTMLFormElement>) { event.preventDefault(); if (!resolving) return; const f = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>; const done = await onResolve(resolving.id, { action, note: f.note, ...(action === 'assign' ? { projectId, requestId: f.requestId || undefined } : {}) }); if (done) setResolving(null); }
  return <>
    <Section title="Daily finance feed" description="Quantum transactions arrive as a daily read-only copy. Each one is matched to a grant by project number and vendor ID. A payment is also matched to an open payment request of the same amount."
      action={integration.canOperate && <Button disabled={busy || !feed.nextDay} onClick={onRun}><Play size={16}/>{feed.nextDay ? `Run the feed for ${date(feed.nextDay)}` : 'All sample days run'}</Button>}>
      <div className="run-strip">{feed.days.map(day => { const run = feed.runs.find(r => r.businessDate === day); return run ? <div key={day}><strong>{date(day)}</strong><span>{run.rows} transactions · {run.matched} matched · {run.exceptions} exception{run.exceptions === 1 ? '' : 's'}</span><span>Run by {run.ranBy}</span></div> : <div key={day} data-pending><strong>{date(day)}</strong><span>Not run yet</span></div>; })}</div>
      {!integration.canOperate && feed.nextDay && <p className="muted">A programme administrator or technical operations runs the sample days.</p>}
    </Section>
    <Section title={`To resolve · ${exceptions.length}`} description="Transactions that could not be matched. The country team assigns each one or refers it back to Quantum.">
      {exceptions.length ? <ul className="exception-list">{exceptions.map(row => <li className="exception-card" key={row.id}><div><strong>{row.match.projectId ? row.projectTitle : `Project number ${row.projectNumber}`}</strong><p>{row.match.reason}</p><small>{row.sourceId} · {date(row.date)} · {row.type} · {row.poReference} · vendor {row.vendorId}</small></div><div className="exception-amount"><Money value={row.amount} currency={row.currency}/></div>{row.match.resolution && <div className="referred">{row.match.resolution} · {row.match.resolvedByName}, {date(row.match.resolvedAt)}{row.match.note ? ` · ${row.match.note}` : ''}</div>}{row.canResolve && <Button variant="secondary" onClick={() => open(row)}>Resolve</Button>}</li>)}</ul> : <p className="muted">{feed.runs.length ? 'Nothing to resolve in your assignment.' : integration.canOperate ? 'Run a sample day to begin.' : 'Nothing has arrived yet. Unmatched transactions appear here after the next feed day.'}</p>}
    </Section>
    {settled.length > 0 && <Section title="Matched and settled" description="Matched transactions appear on their grant and settle the matching payment request.">
      <div className="table-wrap"><table className="table"><thead><tr><th>Reference</th><th>Date</th><th>Grant</th><th>Type</th><th>Outcome</th><th>Rule or resolution</th><th className="number">Amount</th></tr></thead><tbody>{settled.map(row => <tr key={row.id}><td>{row.sourceId}</td><td>{date(row.date)}</td><td>{row.match.projectId ? <a href={`/core/projects/${encodeURIComponent(row.match.projectId)}?step=6`}>{row.projectTitle}</a> : row.projectNumber}</td><td>{row.type}</td><td><Badge tone={row.match.status === 'Dismissed' ? 'neutral' : 'green'}>{row.match.status === 'Dismissed' ? 'Set aside' : row.match.status}</Badge></td><td>{row.match.resolution ? `${row.match.resolution}: ${row.match.note}` : row.match.rule}</td><td className="number"><Money value={row.amount} currency={row.currency}/></td></tr>)}</tbody></table></div>
    </Section>}
    {resolving && <Modal className="record-modal" title="Resolve a transaction" onClose={() => setResolving(null)}><form className="stack" onSubmit={submit}>
      <div className="step-note"><strong>{resolving.sourceId} · {resolving.type} · {resolving.currency} {resolving.amount.toLocaleString('en-US')}</strong><p>{resolving.match.reason}</p></div>
      <Field label="Decision"><select value={action} onChange={e => setAction(e.target.value as typeof action)}><option value="assign">Assign it to a grant</option><option value="source">Leave it for correction at source</option><option value="dismiss">Set it aside: not a grant transaction</option></select></Field>
      {action === 'assign' && <><Field label="Grant"><select value={projectId} onChange={e => setProjectId(e.target.value)} required><option value="">Choose a grant</option>{candidates.map(p => <option key={p.id} value={p.id}>{p.sourceIds[0] || p.id} · {p.title}</option>)}</select></Field>
        {openRequests.length > 0 && <Field label="Settles this payment request" hint="Leave empty if the payment answers no request"><select name="requestId" defaultValue={openRequests[0].id}><option value="">None</option>{openRequests.map(r => <option key={r.id} value={r.id}>{r.currency} {r.amount.toLocaleString('en-US')} requested {date(r.requestedAt)}</option>)}</select></Field>}</>}
      <Field label="Note" hint={action === 'source' ? 'What needs correcting in Quantum' : 'Why; kept with the transaction'}><textarea name="note" rows={3} required/></Field>
      <ErrorMessage error={error}/><Button disabled={busy}>Save decision</Button></form></Modal>}
  </>;
}

function DataApi({ integration, onCalled }: { integration: IntegrationView; onCalled: () => Promise<void> }) {
  const { clients, endpoints, calls } = integration.dataApi; const [clientId, setClientId] = useState(clients[0].id), [path, setPath] = useState(endpoints[0].path), [id, setId] = useState('PER-001'), [response, setResponse] = useState<{ status: number; body: string; url: string } | null>(null), [busy, setBusy] = useState(false);
  const client = clients.find(c => c.id === clientId)!;
  async function call(event: FormEvent) { event.preventDefault(); setBusy(true); const url = path.replace('{id}', encodeURIComponent(id)); try { const r = await fetch(url, { headers: { 'X-API-Key': client.key } }); setResponse({ status: r.status, body: pretty(await r.json().catch(() => ({}))), url }); } catch { setResponse({ status: 0, body: 'The request did not reach the service.', url }); } finally { setBusy(false); void onCalled(); } }
  return <>
    <Section title="Read-only data API" description={<>Read access for other systems. Each key has its own scope. <a className="text-link" href="/api/data/v1/openapi.json" target="_blank" rel="noreferrer">OpenAPI description <ArrowUpRight size={14}/></a></>}>
      <div className="table-wrap"><table className="table"><thead><tr><th>System</th><th>Scope</th><th>What it reads</th><th>Demonstration key</th></tr></thead><tbody>{clients.map(c => <tr key={c.id}><td><strong>{c.name}</strong></td><td>{c.countries ? c.countries.join(', ') : 'All countries'} · {c.tier === 'published' ? 'published data only' : 'its own country in full'}</td><td>{c.purpose}</td><td><span className="key">{c.key}</span></td></tr>)}</tbody></table></div>
    </Section>
    <Section title="Try a call" description={isPreview() ? 'Sends a real request to the service, which in this preview runs inside the page. Other systems reach the API on the local or hosted build.' : 'Sends a real request to the running service.'}>
      <div className="try-it"><form onSubmit={call}>
        <Field label="Call as"><select value={clientId} onChange={e => setClientId(e.target.value)}>{clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
        <Field label="Endpoint"><select value={path} onChange={e => setPath(e.target.value)}>{endpoints.map(e => <option key={e.path} value={e.path}>{e.path.replace('/api/data/v1', '')}{e.tiers.includes(client.tier) ? '' : '  (outside this key\'s scope)'}</option>)}</select></Field>
        {path.includes('{id}') && <Field label="Grant ID" hint="For example KEN-001"><input value={id} onChange={e => setId(e.target.value)} required/></Field>}
        <p className="muted">{endpoints.find(e => e.path === path)?.summary}</p>
        <Button disabled={busy}>Send request</Button></form>
        <div>{response ? <><p className="response-status">GET {response.url} · <Badge tone={response.status === 200 ? 'green' : 'red'}>{response.status || 'no response'}</Badge></p><pre className="code-block" tabIndex={0}>{response.body}</pre></> : <Empty title="No request sent yet" description="Choose a system and an endpoint."/>}</div></div>
    </Section>
    <Section title="Recent calls">{calls.length ? <div className="table-wrap"><table className="table"><thead><tr><th>When</th><th>System</th><th>Request</th><th>Status</th><th className="number">Rows</th></tr></thead><tbody>{calls.slice(0, 12).map((c, i) => <tr key={i}><td>{new Date(c.at).toLocaleTimeString('en-GB')}</td><td>{clients.find(x => x.id === c.clientId)?.name || 'Unknown key'}</td><td><span className="key">{c.method} {c.path.replace('/api/data/v1', '') || '/'}</span></td><td><Badge tone={c.status === 200 ? 'green' : 'red'}>{c.status}</Badge></td><td className="number">{c.rows ?? '—'}</td></tr>)}</tbody></table></div> : <p className="muted">No calls since the service started.</p>}</Section>
  </>;
}

function Mcp({ integration, data, onCalled }: { integration: IntegrationView; data: Bootstrap; onCalled: () => Promise<void> }) {
  const { tools, calls, endpoint } = integration.mcp; const [name, setName] = useState(tools[0].name), [result, setResult] = useState<{ ok: boolean; body: string } | null>(null), [busy, setBusy] = useState(false);
  const tool = tools.find(t => t.name === name)!; const properties = Object.entries((tool.inputSchema.properties || {}) as Record<string, { type: string; description?: string; enum?: string[] }>);
  async function call(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); const raw = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>;
    const args = Object.fromEntries(properties.filter(([key]) => raw[key]).map(([key, schema]) => [key, schema.type === 'integer' ? Number(raw[key]) : raw[key]]));
    try { const r = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${sessionToken()}` }, body: JSON.stringify({ jsonrpc: '2.0', id: Date.now(), method: 'tools/call', params: { name, arguments: args } }) }); const message = await r.json(); const out = message.result; setResult({ ok: Boolean(out) && !out.isError, body: out ? (out.structuredContent ? pretty(out.structuredContent) : out.content?.[0]?.text || '') : message.error?.message || 'No answer.' }); }
    catch { setResult({ ok: false, body: 'The request did not reach the service.' }); } finally { setBusy(false); void onCalled(); }
  }
  return <>
    <Section title="MCP server" description={<>Model Context Protocol endpoint at <span className="key">{endpoint}</span>. An assistant such as Microsoft 365 Copilot connects to it and answers from the grant record with the access of the signed-in person. In this demonstration the tools are called from this page.{isPreview() && ' In this browser preview the endpoint answers inside the page only.'}</>}>
      <ul className="tool-list">{tools.map(t => <li key={t.name}><strong>{t.name}</strong><p>{t.description}</p></li>)}</ul>
    </Section>
    <Section title={`Ask as ${data.account.name}`} description="Results follow the access of the account in use.">
      <div className="try-it"><form onSubmit={call} key={name}>
        <Field label="Tool"><select value={name} onChange={e => { setName(e.target.value); setResult(null); }}>{tools.map(t => <option key={t.name} value={t.name}>{t.title}</option>)}</select></Field>
        {properties.map(([key, schema]) => <Field key={key} label={key} hint={schema.description}>{schema.enum ? <select name={key} defaultValue=""><option value="">Any</option>{schema.enum.map(v => <option key={v}>{v}</option>)}</select> : <input name={key} type={schema.type === 'integer' ? 'number' : 'text'} defaultValue={key === 'id' && name === 'get_grant' ? data.projects[0]?.id || '' : ''} required={((tool.inputSchema.required || []) as string[]).includes(key)}/>}</Field>)}
        <Button disabled={busy}>Call the tool</Button></form>
        <div>{result ? <><p className="response-status">tools/call · {name} · <Badge tone={result.ok ? 'green' : 'red'}>{result.ok ? 'answered' : 'refused'}</Badge></p><pre className="code-block" tabIndex={0}>{result.body}</pre></> : <Empty title="No tool called yet" description="Choose a tool and call it."/>}</div></div>
    </Section>
    <Section title="Recent tool calls">{calls.length ? <div className="table-wrap"><table className="table"><thead><tr><th>When</th><th>As</th><th>Tool</th><th>Arguments and result</th></tr></thead><tbody>{calls.slice(0, 12).map((c, i) => <tr key={i}><td>{new Date(c.at).toLocaleTimeString('en-GB')}</td><td>{c.accountName}</td><td><span className="key">{c.tool}</span></td><td>{c.summary}</td></tr>)}</tbody></table></div> : <p className="muted">No tool calls since the service started.</p>}</Section>
  </>;
}

/** Reset control for the demonstration data, shown to those who run the integrations. */
export function ResetDemo({ data }: { data: Bootstrap }) {
  const [open, setOpen] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState('');
  // In the browser preview the data belongs to the visitor, so anyone may return their own copy to the start.
  const preview = isPreview(); if (!preview && !can(data.account, 'account.manage') && !can(data.account, 'system.read')) return null;
  async function reset() { setBusy(true); setError(''); try { if (preview) await resetPreview(); else await api('/demo/reset', 'POST', {}); localStorage.removeItem('sgp-core-session'); appLocation.assign('/core/guide'); } catch (e) { setError(e instanceof Error ? e.message : 'Unable to reset.'); setBusy(false); } }
  return <><Button variant="secondary" onClick={() => setOpen(true)}><RotateCcw size={16}/>Reset the demonstration data</Button>
    {open && <Modal className="record-modal" title="Reset the demonstration data" onClose={() => setOpen(false)}><div className="stack"><p>{preview ? 'Returns the sample data in this browser to its starting point and signs you out. No one else is affected.' : 'Returns the demonstration to its starting data for every visitor and signs everyone out.'}</p><ErrorMessage error={error}/><div className="row"><Button variant="danger" disabled={busy} onClick={() => void reset()}>Reset now</Button><Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button></div></div></Modal>}</>;
}

/** The email outbox. Messages are composed and addressed for real, then held here in place of a mail service. */
function Mail({ integration, busy, onRun }: { integration: IntegrationView; busy: boolean; onRun: () => void }) {
  const [open, setOpen] = useState<string | null>(null); const { mail } = integration; const last = mail.runs.at(-1);
  return <>
    <p className="integration-lede">Notifications and deadline reminders are written from templates and addressed to the right people. This build holds them in an outbox in place of a mail service.</p>
    <Section title="Outbox" description={`${mail.messages.length} message${mail.messages.length === 1 ? '' : 's'} · ${mail.transport}`} action={integration.canOperate ? <Button disabled={busy} onClick={onRun}>Run today's reminders</Button> : undefined}>
      {last && <p className="muted">Reminders last run {date(last.at)} by {last.by}: {last.due} obligations due or overdue, {last.queued} new messages.</p>}
      {mail.messages.length ? <div className="table-wrap"><table className="table"><thead><tr><th>To</th><th>Subject</th><th>Language</th><th>Written</th><th>Status</th></tr></thead><tbody>{mail.messages.map(m => <Fragment key={m.id}><tr><td><strong>{m.to.name}</strong><small className="muted"> {m.to.email}</small></td><td><button className="table-title" aria-expanded={open === m.id} onClick={() => setOpen(open === m.id ? null : m.id)}>{m.subject}</button></td><td>{m.locale === 'es' ? 'Spanish' : 'English'}</td><td>{date(m.at)}</td><td><Badge tone="neutral">{m.status}</Badge></td></tr>{open === m.id && <tr className="expanded-row"><td colSpan={5}><pre className="mail-body">{m.body}</pre>{m.action && <a className="text-link" href={m.href}>{m.action}</a>}</td></tr>}</Fragment>)}</tbody></table></div> : <p className="muted">No messages yet. They are written when a report is filed or reviewed, an agreement is signed, a decision is confirmed, or reminders are run.</p>}
    </Section>
    <Section title="Templates" description="The first seven carry SGP Mexico's wording in Spanish, with English alongside.">
      <div className="table-wrap"><table className="table"><thead><tr><th>Template</th><th>Subject</th><th>From</th></tr></thead><tbody>{mail.templates.map(t => <tr key={t.key}><td><code>{t.key}</code></td><td>{t.subject.replace(/\{\{(\w+)\}\}/g, '[$1]')}</td><td>{t.source}</td></tr>)}</tbody></table></div>
    </Section>
  </>;
}
