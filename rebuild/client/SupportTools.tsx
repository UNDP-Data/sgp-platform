import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { Bootstrap, Project, SupportRequest } from '../shared/model';
import { can, isOnlyApplicant } from '../shared/policy';
import { LANGUAGES, coverage, currentLanguage } from '../shared/i18n';
import { api, download, useAction } from './api';
import { Badge, Button, ErrorMessage, Field, Modal, SectionTitle, date } from './ui';

export const QUEUES: [string, string][] = [['grants', 'Applications and grants'], ['finance', 'Payments and finance'], ['technical', 'Technical problem'], ['accountability', 'Concern or complaint']];
const today = () => new Date().toISOString().slice(0, 10);
/** Queue, owner, due date and working notes of a support request, with reassignment for the people who handle it. */
export function SupportHandling({ request: s, data, refresh }: { request: SupportRequest; data: Bootstrap; refresh: () => Promise<void> }) {
  const { run, busy, error } = useAction(refresh); const handler = s.assigneeId === data.account.id || data.account.assignments.some(a => a.active && ['programme-administrator', 'it-administrator'].includes(a.role));
  return <div className="support-handling">
    <dl className="step-facts"><div><dt>Queue</dt><dd>{QUEUES.find(q => q[0] === s.queue)?.[1] || 'Not set'}</dd></div><div><dt>With</dt><dd>{s.assigneeName || 'Not assigned'}</dd></div>{s.dueDate && <div><dt>Answer due</dt><dd>{date(s.dueDate)}{s.status === 'Open' && s.dueDate < today() ? <> <Badge tone="red">Overdue</Badge></> : null}</dd></div>}</dl>
    {!!s.notes?.length && <ul className="plain-list">{s.notes.map((n, i) => <li key={i}><strong>{n.byName}</strong>, {date(n.at)}: {n.text}</li>)}</ul>}
    {handler && s.status === 'Open' && <div className="row support-actions">
      <form className="row" onSubmit={e => { e.preventDefault(); void run(`/support/${s.id}`, 'PATCH', { queue: new FormData(e.currentTarget).get('queue') }); }}><select name="queue" aria-label={`Queue for ${s.subject}`} defaultValue={s.queue || 'grants'}>{QUEUES.map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select><Button variant="ghost" disabled={busy}>Move and reassign</Button></form>
      <form className="row" onSubmit={e => { e.preventDefault(); const form = e.currentTarget; void run(`/support/${s.id}`, 'PATCH', { note: new FormData(form).get('note') }).then(ok => { if (ok) form.reset(); }); }}><input name="note" aria-label={`Working note for ${s.subject}`} placeholder="Working note" required/><Button variant="ghost" disabled={busy}>Add note</Button></form></div>}
    <ErrorMessage error={error}/></div>;
}

type Usage = { since: string; note: string; areas: { area: string; requests: number; byRole: Record<string, number> }[]; days: { day: string; requests: number }[]; events: { kind: string; count: number }[]; support: { open: number; overdue: number; unassigned: number; medianDaysToResolve: number | null }; feedback: { count: number; average: number | null; recent: { id: string; at: string; role: string; page: string; rating: number; comment: string }[] } };
const EVENT_LABELS: Record<string, string> = { 'search-empty': 'Searches with no result', 'form-left': 'Forms left unfinished', 'upload-failed': 'Uploads that failed' };
/** Use of the system and what people say about it, for administrators. */
export function UsagePanel({ data }: { data: Bootstrap }) {
  const [usage, setUsage] = useState<Usage | null>(null);
  const admin = data.account.assignments.some(a => a.active && ['programme-administrator', 'it-administrator'].includes(a.role));
  useEffect(() => { if (admin) api<Usage>('/usage').then(setUsage).catch(() => setUsage(null)); }, [admin, data.revision]);
  if (!admin || !usage) return null; const peak = Math.max(1, ...usage.areas.map(a => a.requests)); const stats = coverage();
  return <section className="panel help-usage"><SectionTitle title="Use and feedback"/>
    <div className="metric-strip"><div><span>Open support requests</span><strong>{usage.support.open}</strong><small className="muted">{usage.support.overdue} overdue, {usage.support.unassigned} unassigned</small></div><div><span>Median days to resolve</span><strong>{usage.support.medianDaysToResolve ?? '—'}</strong></div><div><span>Rating</span><strong>{usage.feedback.average ?? '—'}</strong><small className="muted">{usage.feedback.count} response{usage.feedback.count === 1 ? '' : 's'}</small></div></div>
    <h3>Requests by area since {date(usage.since)}</h3><div className="bar-chart">{usage.areas.slice(0, 8).map(a => <div className="bar-row" key={a.area}><span>{a.area}</span><div><i style={{ width: `${Math.round(100 * a.requests / peak)}%` }}/></div><strong>{a.requests}</strong></div>)}</div>
    <ul className="plain-list">{usage.events.map(e => <li key={e.kind}>{EVENT_LABELS[e.kind]}: {e.count}</li>)}</ul>
    {usage.feedback.recent.length > 0 && <><h3>Recent comments</h3><ul className="plain-list">{usage.feedback.recent.filter(f => f.comment).map(f => <li key={f.id}><strong>{f.rating}/5</strong> {f.comment} <small className="muted">{f.page || 'No page given'}, {date(f.at)}</small></li>)}</ul></>}
    <h3>Languages</h3><ul className="plain-list">{LANGUAGES.map(l => <li key={l.code}><strong>{l.name}</strong>: {l.state}{l.code === 'es' ? `. ${stats.total} interface texts, ${stats.fromMexico} from SGP Mexico's system and ${stats.draft} draft translations awaiting review` : ''}{l.code === currentLanguage() ? ' (in use)' : ''}</li>)}</ul>
    <p className="muted step-hint">{usage.note}</p></section>;
}
/** A short rating of the page a person is on. */
export function FeedbackForm({ refresh }: { refresh: () => Promise<void> }) {
  const [sent, setSent] = useState(false); const { run, busy, error } = useAction(refresh);
  if (sent) return <p className="muted" role="status">Thank you. Your rating was recorded without your name.</p>;
  return <form className="stack" onSubmit={async e => { e.preventDefault(); const f = Object.fromEntries(new FormData(e.currentTarget)); if (await run('/usage', 'POST', { kind: 'feedback', rating: Number(f.rating), comment: f.comment, page: f.page })) setSent(true); }}>
    <Field label="How well does the system work for you?"><select name="rating" defaultValue="4"><option value="5">5, very well</option><option value="4">4</option><option value="3">3</option><option value="2">2</option><option value="1">1, poorly</option></select></Field>
    <Field label="What should change?"><textarea name="comment" rows={3}/></Field><Field label="Page or task it concerns"><input name="page"/></Field>
    <ErrorMessage error={error}/><Button variant="secondary" disabled={busy}>Send rating</Button></form>;
}

/** After closure: what became of the results, recorded by the country team on later visits. */
export function PostProject({ project: p, data, refresh }: { project: Project; data: Bootstrap; refresh: () => Promise<void> }) {
  const [open, setOpen] = useState(false); const { run, busy, error, setError } = useAction(refresh);
  if (p.status !== 'Closed' || p.termination) return null; const may = can(data.account, 'project.edit', p) && !isOnlyApplicant(data.account, p); const entries = p.postProject || []; const assets = data.assets.filter(a => a.projectId === p.id);
  async function submit(e: FormEvent<HTMLFormElement>) { e.preventDefault(); const form = new FormData(e.currentTarget); if (await run(`/gms/${p.id}/post-project`, 'POST', { ...Object.fromEntries(form), evidenceIds: form.getAll('evidenceIds').map(String) })) setOpen(false); }
  return <div className="step-block post-project"><h3>After closure</h3>
    {entries.length ? entries.map(e => <article className="list-item" key={e.id}><div className="row between"><strong>{e.kind}</strong><span className="muted">{date(e.date)}</span></div><p>{e.summary}</p><small className="muted">{e.source ? `${e.source} · ` : ''}{e.byName}{e.evidenceIds.length ? ` · ${e.evidenceIds.length} document${e.evidenceIds.length === 1 ? '' : 's'}` : ''}</small></article>) : <p className="muted">Nothing recorded since the grant closed.</p>}
    {may && <div className="row step-actions"><Button variant="secondary" onClick={() => { setError(''); setOpen(true); }}>Record a follow-up</Button></div>}
    {open && <Modal className="record-modal" title="Follow-up after closure" onClose={() => setOpen(false)}><form className="stack" onSubmit={submit}>
      <div className="field-grid"><Field label="What happened to the results"><select name="kind">{['Sustained', 'Replicated', 'Scaled up', 'Influenced policy', 'Discontinued'].map(k => <option key={k}>{k}</option>)}</select></Field><Field label="Date observed"><input type="date" name="date" required defaultValue={today()}/></Field></div>
      <Field label="What was found"><textarea name="summary" rows={4} required minLength={30}/></Field><Field label="How it is known" hint="A visit, a call with the organization, a partner's report."><input name="source"/></Field>
      {assets.length > 0 && <fieldset className="choice-list album-media"><legend>Evidence</legend>{assets.map(a => <label key={a.id}><input type="checkbox" name="evidenceIds" value={a.id}/>{a.name}</label>)}</fieldset>}
      <ErrorMessage error={error}/><Button disabled={busy}>Save</Button></form></Modal>}</div>;
}

type Preview = { mode: string; baseVersion: number; currentVersion: number; conflicts: number; applied: number; items: { key: string; label: string; field: string; from: unknown; to: unknown; current: unknown; state: string; reason?: string; applied?: boolean }[] };
/** Take a grant's activities away to work on without a connection, and bring the changes back. */
export function OfflineReview({ project: p, refresh }: { project: Project; refresh: () => Promise<void> }) {
  const input = useRef<HTMLInputElement>(null); const [packet, setPacket] = useState<unknown>(null), [preview, setPreview] = useState<Preview | null>(null), [accept, setAccept] = useState<string[]>([]), [failed, setFailed] = useState(''); const { run, busy, error } = useAction(refresh);
  async function read(file: File | undefined) { if (!file) return; setFailed(''); try { const parsed = JSON.parse(await file.text()); const result = await run<Preview>(`/gms/${p.id}/offline-import`, 'POST', { mode: 'preview', packet: parsed }); if (result) { setPacket(parsed); setPreview(result); setAccept(result.items.filter(i => i.state === 'Change').map(i => i.key)); } } catch { setFailed('That file could not be read as an offline review packet.'); } if (input.current) input.current.value = ''; }
  const show = (v: unknown) => v === null || v === undefined || v === '' ? '—' : String(v);
  return <details className="step-block offline-review"><summary>Work offline</summary>
    <p className="muted">Download the open activities, change progress and notes or add observations without a connection, then bring the file back. Anything changed online in the meantime is shown for you to decide.</p>
    <div className="row"><Button variant="secondary" onClick={() => void download(`/gms/${p.id}/offline-packet`, `${p.id}-offline-review.json`).catch(e => setFailed(e.message))}>Download the packet</Button><Button variant="ghost" disabled={busy} onClick={() => input.current?.click()}>Bring a packet back</Button><input ref={input} type="file" accept="application/json,.json" hidden aria-label="Offline review packet" onChange={e => void read(e.target.files?.[0])}/></div>
    <ErrorMessage error={failed || (preview ? '' : error)}/>
    {preview && <Modal className="record-modal" wide title="Changes in the packet" onClose={() => setPreview(null)}>
      <p className="muted">Taken at version {preview.baseVersion}; the grant is now at version {preview.currentVersion}. {preview.conflicts ? `${preview.conflicts} value${preview.conflicts === 1 ? ' was' : 's were'} changed online since.` : ''}</p>
      {preview.items.length ? <div className="table-wrap"><table className="table"><thead><tr><th/><th>Item</th><th>When taken</th><th>In the packet</th><th>Now online</th><th>Result</th></tr></thead><tbody>{preview.items.map(i => <tr key={i.key}><td>{['Change', 'Conflict'].includes(i.state) && <input type="checkbox" aria-label={`Apply ${i.field} of ${i.label}`} checked={accept.includes(i.key)} onChange={e => setAccept(e.target.checked ? [...accept, i.key] : accept.filter(k => k !== i.key))}/>}</td><td>{i.label}<small className="block muted">{i.field}</small></td><td>{show(i.from)}</td><td>{show(i.to)}</td><td>{show(i.current)}</td><td><Badge tone={i.state === 'Conflict' ? 'amber' : i.state === 'Cannot apply' ? 'red' : i.state === 'Change' ? 'green' : 'neutral'}>{i.state}</Badge>{i.reason && <small className="block muted">{i.reason}</small>}</td></tr>)}</tbody></table></div> : <p>The packet holds no changes.</p>}
      <ErrorMessage error={error}/><div className="modal-actions"><Button variant="secondary" onClick={() => setPreview(null)}>Cancel</Button><Button disabled={busy || !accept.length} onClick={async () => { const done = await run<Preview>(`/gms/${p.id}/offline-import`, 'POST', { mode: 'apply', packet, accept }); if (done) setPreview(null); }}>Apply {accept.length} change{accept.length === 1 ? '' : 's'}</Button></div></Modal>}
  </details>;
}
