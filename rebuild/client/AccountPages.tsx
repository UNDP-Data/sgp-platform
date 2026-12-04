import { useEffect, useState } from 'react';
import { api } from './api';
import { ArrowUpRight, Plus } from 'lucide-react';
import { ROLE_LABELS, type Bootstrap } from '../shared/model';
import { userTypeLabel } from '../shared/demo';
import { LANGUAGES, currentLanguage, languagesOffered, setLanguage, type LanguageCode } from '../shared/i18n';
import { DECLARATION_OUTCOMES, inCountryTeam, isCommittee } from '../shared/structure';
import { Button, PageTitle, date } from './ui';
import { ActionDialog, Blank, Figures, Notice, Pill } from './structure-ui';
import { TASK_GROUPS, structureTasks, taskGroup, type Task } from './tasks';
import { taskTiming, workQueue } from './Dashboard';
import { useStructure, type StructureView } from './structure-api';
import { appLocation } from './base';

const AUTHORITY_TEXT: Record<string, string> = { award: 'decide on applications', 'plan-approve': 'approve plans and changes', 'report-approve': 'approve reports', publish: 'publish', 'payment-approve': 'approve payment requests' };

/** Everything that waits for the signed-in person, late items first. */
export function Tasks({ data }: { data: Bootstrap }) {
  const today = new Date().toISOString().slice(0, 10), structure = useStructure(data.account.id, data.revision), tasks = workQueue(data, today, structureTasks(data, structure.view, today)), [group, setGroup] = useState('');
  const late = (t: Task) => Boolean(taskTiming(t, today)?.late), soon = (t: Task) => !late(t) && t.dateKind === 'due' && Boolean(t.date) && t.date! <= new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10);
  const shown = tasks.filter(t => !group || taskGroup(t) === group), sections: [string, Task[]][] = [['Late', shown.filter(late)], ['Due in the next two weeks', shown.filter(soon)], ['Waiting for you', shown.filter(t => !late(t) && !soon(t))]];
  const groups = [...TASK_GROUPS.map(([id, label]) => [id, label] as const), ['other', 'Other'] as const].map(([id, label]) => ({ id, label, n: tasks.filter(t => taskGroup(t) === id).length })).filter(g => g.n);
  return <div className="sx-page">
    <PageTitle eyebrow="Home" title="Tasks"/>
    <Figures items={[{ id: 'all', label: 'Waiting for you', value: tasks.length }, { id: 'late', label: 'Late', value: tasks.filter(late).length, tone: tasks.some(late) ? 'red' : '' }, { id: 'soon', label: 'Due in the next two weeks', value: tasks.filter(soon).length, tone: tasks.some(soon) ? 'amber' : '' }]}/>
    {groups.length > 1 && <div className="sx-filter" role="group" aria-label="Kind of task"><button type="button" className="sx-chip" aria-pressed={!group} onClick={() => setGroup('')}>All <b>{tasks.length}</b></button>{groups.map(g => <button type="button" key={g.id} className="sx-chip" aria-pressed={group === g.id} onClick={() => setGroup(g.id)}>{g.label} <b>{g.n}</b></button>)}</div>}
    {sections.filter(([, list]) => list.length).map(([title, list]) => <section className="sx-list" key={title} aria-label={title}><h2 className="sx-group-title">{title}<span>{list.length}</span></h2>
      {list.map(t => { const timing = taskTiming(t, today); return <a className={`sx-task ${timing?.late ? 'late' : ''}`} key={t.id} href={t.href}><span><strong>{t.title}</strong><small>{t.parent}{timing && <> · <em>{timing.text}</em></>}</small></span><Pill tone={timing?.late ? 'red' : 'blue'}>{t.action}</Pill><ArrowUpRight size={16}/></a>; })}</section>)}
    {!tasks.length && <Blank title="Nothing is waiting for you.">New work appears here when a record reaches you.</Blank>}
  </div>;
}

/** The signed-in person's role, what they can see and decide, and how they are notified. */
export function Profile({ data, refresh }: { data: Bootstrap; refresh: () => Promise<void> }) {
  const structure = useStructure(data.account.id, data.revision), view = structure.view, [saved, setSaved] = useState(''), [declare, setDeclare] = useState(false);
  const countryName = (code: string) => data.projects.find(p => p.countryCode === code)?.countryName || code, reviews = data.account.assignments.some(a => a.active && ['project-reviewer', 'programme-editor'].includes(a.role));
  const mine = view?.declarations.filter(d => d.accountId === data.account.id) || [];
  return <div className="sx-page sx-narrow">
    <PageTitle eyebrow="Account" title="Profile"/>
    <div className="sx-panel"><header><div><h3>{userTypeLabel(data.account.id, data.account.name)}</h3><p>{data.account.name} · {data.account.email}</p></div></header>
      <h4>What you can see and do</h4>
      <ul className="sx-check">{data.account.assignments.filter(a => a.active).map(a => { const scope = a.scope, where = scope.projectIds?.length ? `${scope.projectIds.length} assigned ${scope.projectIds.length === 1 ? 'grant' : 'grants'}` : scope.organizationIds?.length ? 'Your organisation’s records' : scope.countryCodes?.length ? scope.countryCodes.length > 3 ? `${scope.countryCodes.length} countries` : scope.countryCodes.map(countryName).join(', ') : scope.systemId ? 'The system itself' : 'All records of the agency';
        return <li key={a.id} style={{ gridTemplateColumns: 'minmax(0,1fr) auto' }}><div><strong>{data.account.title && /^(NSC|Programme assistant)/.test(data.account.title) && a.role !== 'applicant-grantee' ? data.account.title : ROLE_LABELS[a.role]}</strong><small>{where}{a.authorities.length ? ` · can ${a.authorities.map(x => AUTHORITY_TEXT[x] || x).join(', ')}` : a.role === 'programme-editor' ? ' · prepares records for the National Coordinator to approve' : ''}{a.expiresAt ? ` · until ${date(a.expiresAt)}` : ''}</small></div><Pill tone="green">Active</Pill></li>; })}</ul>
      <p className="muted">A role is changed by the programme administrator, under Access. You cannot change your own.</p></div>
    <div className="sx-board" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))' }}>
      {languagesOffered(data.account) && <div className="sx-panel"><header><div><h3>Language</h3><p>Spanish and French are draft translations of the pages you use.</p></div></header><div className="sx-filter" role="group" aria-label="Interface language">{LANGUAGES.map(l => <button type="button" key={l.code} className="sx-chip" aria-pressed={currentLanguage() === l.code} onClick={() => { setLanguage(l.code as LanguageCode); appLocation.reload(); }}>{l.name}</button>)}</div></div>}
      {view && <form className="sx-panel sx-form" onSubmit={async e => { e.preventDefault(); const f = new FormData(e.currentTarget); const error = await structure.act('prefs', { email: f.get('email') === 'on', digest: f.get('digest') }); setSaved(error || 'Saved.'); }}><header><div><h3>Notifications</h3><p>Tasks and decisions always appear under the bell. This sets what also reaches you by email.</p></div></header>
        <label className="check"><input type="checkbox" name="email" defaultChecked={view.prefs.email}/>Send me email as well</label>
        <label>How often<select name="digest" defaultValue={view.prefs.digest}><option value="As it happens">As it happens</option><option value="Daily">Once a day</option><option value="Weekly">Once a week</option></select></label>
        <div className="sx-card-actions"><Button type="submit">Save</Button>{saved && <span className="sx-meta" role="status">{saved}</span>}<a className="button ghost" href="/core/help">Newsletter preferences <ArrowUpRight size={14}/></a></div></form>}
    </div>
    {reviews && view && <div className="sx-panel"><header><div><h3>Declarations of interest</h3><p>Declare any interest in an applicant before you review or decide. The country team sees your declarations.</p></div><Button variant="secondary" onClick={() => setDeclare(true)}><Plus size={16}/>Make a declaration</Button></header>
      {mine.length ? <DeclarationList items={mine}/> : <Blank title="You have not made a declaration."/>}</div>}
    {declare && <DeclarationDialog data={data} onClose={() => setDeclare(false)} act={structure.act}/>}
  </div>;
}

function DeclarationList({ items, named }: { items: StructureView['declarations']; named?: boolean }) {
  return <div className="sx-scroll"><table className="sx-table"><thead><tr>{named && <th>Person</th>}<th>Covers</th><th>Interest declared</th><th>What follows</th><th>Date</th></tr></thead><tbody>{items.map(d => <tr key={d.id}>{named && <td><strong>{d.name}</strong></td>}<td>{d.subject}</td><td style={{ maxWidth: 420 }}>{d.nature}</td><td><Pill tone={d.outcome === 'Recused' ? 'red' : d.outcome === 'No conflict' ? 'green' : 'amber'}>{d.outcome}</Pill></td><td>{date(d.declaredAt)}</td></tr>)}</tbody></table></div>;
}
function DeclarationDialog({ data, onClose, act }: { data: Bootstrap; onClose: () => void; act: (path: string, body?: unknown) => Promise<string> }) {
  const assigned = data.applications.filter(a => a.reviewerIds.includes(data.account.id) && ['Submitted', 'In review'].includes(a.status));
  return <ActionDialog title="Declaration of interest" submit="Declare" onClose={onClose} onSubmit={form => act('declarations', form)}>
    {assigned.length > 0 && <label>Application <small>Leave empty for a declaration that covers a whole call</small><select name="applicationId" defaultValue=""><option value="">A whole call or period</option>{assigned.map(a => <option key={a.id} value={a.id}>{a.title}</option>)}</select></label>}
    <label>What it covers <small>Used when no application is chosen</small><input name="subject" maxLength={200} placeholder="For example, the 2026 community grants call"/></label>
    <label>The interest, or a statement that you have none<textarea name="nature" required maxLength={1000}/></label>
    <label>What follows<select name="outcome">{DECLARATION_OUTCOMES.map(o => <option key={o}>{o}</option>)}</select></label>
  </ActionDialog>;
}
/** The committee's declarations, for the country team and the members themselves. */
export function CommitteeDeclarations({ data, view, act }: { data: Bootstrap; view: StructureView; act: (path: string, body?: unknown) => Promise<string> }) {
  const [declare, setDeclare] = useState(false), may = isCommittee(data.account) || data.account.assignments.some(a => a.active && a.role === 'project-reviewer') || [...new Set(data.projects.map(p => p.countryCode))].some(code => inCountryTeam(data.account, code));
  const members = data.accounts.filter(a => /^NSC/.test(a.roleLabel)), missing = members.filter(m => !view.declarations.some(d => d.accountId === m.id));
  return <section className="sx-panel" aria-label="Declarations of interest"><header><div><h3>Declarations of interest</h3><p>Committee members and reviewers declare any interest in an applicant before they score or decide.</p></div>{may && <Button variant="secondary" onClick={() => setDeclare(true)}><Plus size={16}/>Make a declaration</Button>}</header>
    {missing.length > 0 && <Notice tone="warn">No declaration on record from {missing.map(m => m.name).join(', ')}.</Notice>}
    {view.declarations.length ? <DeclarationList items={view.declarations} named/> : <Blank title="No declarations on record."/>}
    {declare && <DeclarationDialog data={data} onClose={() => setDeclare(false)} act={act}/>}</section>;
}

type AuditRow = { id: string; at: string; actorName: string; action: string; summary: string; target: string };
const ACTION_WORDS: [RegExp, string][] = [[/^project\.create/, 'Registered a grant'], [/^project\.close/, 'Closed a grant'], [/^project\./, 'Changed a grant'], [/^application\.submit/, 'Submitted an application'], [/^application\.decide/, 'Recorded a decision'], [/^application\./, 'Changed an application'], [/^activity\./, 'Updated an activity'], [/^report\.approve/, 'Approved a report'], [/^report\./, 'Worked on a report'], [/^setup\./, 'Changed programme setup'], [/^file\./, 'Changed a file'], [/structure/, 'Updated programme records'], [/session|account|assignment|admin/, 'Changed access'], [/publishing|content/, 'Worked on a publication'], [/integrations/, 'Ran an integration']];
/** Who did what, most recent first. Programme administrators see what changed; IT administrators see who and when. */
export function AuditTrail({ data }: { data: Bootstrap }) {
  const [rows, setRows] = useState<AuditRow[] | null>(null), [q, setQ] = useState('');
  useEffect(() => { api<AuditRow[]>('/admin/audit').then(setRows).catch(() => setRows([])); }, [data.revision]);
  if (!rows) return null; const words = (action: string) => ACTION_WORDS.find(([m]) => m.test(action))?.[1] || 'Changed a record';
  const shown = rows.filter(r => !q || `${r.actorName} ${r.summary} ${words(r.action)} ${r.target}`.toLowerCase().includes(q.toLowerCase())).slice(0, 60);
  return <section className="sx-panel" aria-label="Audit trail"><header><div><h3>Audit trail</h3><p>The most recent changes, by person. Each record also keeps its own history.</p></div><div className="sx-filter"><input aria-label="Filter the audit trail" placeholder="Person or record" value={q} onChange={e => setQ(e.target.value)}/></div></header>
    {shown.length ? <div className="sx-scroll"><table className="sx-table"><thead><tr><th>When</th><th>Who</th><th>What</th><th>Record</th></tr></thead><tbody>{shown.map(r => <tr key={r.id}><td style={{ whiteSpace: 'nowrap' }}>{new Date(r.at).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</td><td><strong>{r.actorName}</strong></td><td>{words(r.action)}{r.summary && r.summary !== r.action && <small>{r.summary}</small>}</td><td>{r.target || '—'}</td></tr>)}</tbody></table></div> : <Blank title="No changes match."/>}</section>;
}
