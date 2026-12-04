import { useState } from 'react';
import { ArrowUpRight, CalendarClock, Plus, ShieldAlert, UserRound } from 'lucide-react';
import type { Bootstrap, Project } from '../shared/model';
import { can } from '../shared/policy';
import { RISK_KINDS, SEVERITIES, closesRisk, inCountryTeam, isCoordinator, openActions, ownsGrant, type MonitoringVisit, type RiskCase, type VisitAction } from '../shared/structure';
import { Button, date } from './ui';
import { ActionDialog, Blank, Due, Figures, Notice, Pill } from './structure-ui';
import { dueText, today, useStructure, type StructureView } from './structure-api';

type Act = (path: string, body?: unknown) => Promise<string>;
type Props = { data: Bootstrap; view: StructureView; act: Act; projectId?: string };
const grantLink = (p: Project) => <a href={`/core/projects/${encodeURIComponent(p.id)}?step=5`}>{p.title}</a>;
const month = (value: string) => new Date(`${value}T00:00:00Z`).toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' });

/** Monitoring visits: planned, written up with follow-up actions, signed off by the National Coordinator, and closed action by action. */
export function MonitoringVisits({ data, view, act, projectId }: Props) {
  const [dialog, setDialog] = useState<{ kind: 'plan' } | { kind: 'record' | 'move'; visit: MonitoringVisit } | { kind: 'close'; visit: MonitoringVisit; action: VisitAction } | null>(null), [filter, setFilter] = useState(''), [rows, setRows] = useState(2);
  const project = (id: string) => data.projects.find(p => p.id === id), visits = view.visits.filter(v => project(v.projectId) && (!projectId || v.projectId === projectId));
  const plannable = data.projects.filter(p => p.status !== 'Closed' && inCountryTeam(data.account, p.countryCode) && (!projectId || p.id === projectId)), grantee = projectId ? Boolean(project(projectId) && ownsGrant(data.account, project(projectId)!)) : false;
  const toSign = visits.filter(v => v.status === 'Recorded'), open = visits.flatMap(v => v.status === 'Planned' ? [] : openActions(v)), late = open.filter(a => a.dueDate < today());
  const groups: [string, string, MonitoringVisit[]][] = [['sign', 'Written up, waiting for sign-off', toSign], ['planned', 'Planned', visits.filter(v => v.status === 'Planned').sort((a, b) => a.plannedDate.localeCompare(b.plannedDate))], ['done', 'Signed off', visits.filter(v => v.status === 'Signed off').sort((a, b) => (b.visitDate || '').localeCompare(a.visitDate || ''))]];
  const shown = groups.filter(([id, , list]) => list.length && (!filter || filter === id || filter === 'actions' && list.some(v => openActions(v).length && v.status !== 'Planned')));
  const assignees = data.accounts.filter(a => a.id === data.account.id || /programme editor|coordinator|assistant|reviewer/i.test(a.roleLabel));
  return <div className="sx-page">
    <div className="sx-head"><div><h2>{projectId ? 'Monitoring visits' : 'Monitoring'}</h2>{!projectId && <p>Visits to grants across the country: what is planned, what was found, and the follow-up each visit left behind.</p>}{grantee && <p>Visits the country team has shared with you, and the actions that came out of them.</p>}</div>{plannable.length > 0 && <Button variant={projectId ? 'secondary' : 'primary'} onClick={() => setDialog({ kind: 'plan' })}><Plus size={16}/>Plan a visit</Button>}</div>
    {!projectId && <Figures selected={filter} onSelect={setFilter} items={[{ id: 'planned', label: 'Planned', value: groups[1][2].length, note: groups[1][2][0] ? `Next on ${date(groups[1][2][0].plannedDate)}` : 'None planned' }, { id: 'sign', label: 'Waiting for sign-off', value: toSign.length, tone: toSign.length ? 'amber' : '' }, { id: 'actions', label: 'Follow-up actions open', value: open.length, note: late.length ? `${late.length} past their date` : 'None late', tone: late.length ? 'red' : '' }, { id: 'done', label: 'Signed off', value: groups[2][2].length }]}/>}
    {shown.map(([id, title, list]) => <section className="sx-list" key={id} aria-label={title}><h3 className="sx-group-title">{title}<span>{list.length}</span></h3>
      {list.filter(v => filter !== 'actions' || openActions(v).length).map(v => { const p = project(v.projectId)!, team = inCountryTeam(data.account, p.countryCode), mine = v.assignedTo === data.account.id, shownDate = v.visitDate || v.plannedDate, done = v.actions.filter(a => a.closedAt).length;
        return <article className="sx-card" key={v.id}><div className="sx-visit">
          <div className="sx-date"><strong>{shownDate.slice(8)}</strong><small>{month(shownDate)} {shownDate.slice(0, 4)}</small></div>
          <div style={{ display: 'grid', gap: 8, minWidth: 0 }}>{!projectId && <h3>{grantLink(p)}</h3>}<p>{v.purpose}</p><div className="sx-meta"><span><UserRound size={14}/>{v.assignedName}</span>{!projectId && <span>{p.countryName}</span>}{v.status === 'Planned' && <span className={v.plannedDate < today() ? 'task-late' : ''}><CalendarClock size={14}/>{dueText(v.plannedDate)}</span>}{!v.shared && <span className="sx-tag">Not shared with the grantee</span>}{v.signedOffByName && <span>Signed off by {v.signedOffByName}, {date(v.signedOffAt)}</span>}</div></div>
          <Pill>{v.status}</Pill></div>
          {v.findings && <p className="sx-quote">{v.findings}</p>}
          {v.status === 'Recorded' && grantee && <Notice>The visit has been written up. You will see what was found once the National Coordinator signs it off.</Notice>}
          {v.actions.length > 0 && <><div className="sx-progress"><span className="sx-ring" style={{ ['--p' as string]: Math.round(100 * done / v.actions.length) }}/>{done} of {v.actions.length} follow-up {v.actions.length === 1 ? 'action' : 'actions'} done</div>
            <ul className="sx-check">{v.actions.map(a => <li key={a.id} className={a.closedAt ? 'done' : ''}><i>{a.closedAt ? '✓' : ''}</i><div><strong>{a.text}</strong><small>{a.owner}{a.closedAt ? ` · ${a.note} ${a.closedByName}, ${date(a.closedAt)}.` : ''}</small></div>{a.closedAt ? null : <div className="sx-check-side"><Due date={a.dueDate}/>{team && v.status !== 'Planned' && <Button variant="secondary" onClick={() => setDialog({ kind: 'close', visit: v, action: a })}>Mark done</Button>}</div>}</li>)}</ul></>}
          {(team || mine) && v.status !== 'Signed off' && <div className="sx-card-actions">
            {(team || mine) && <Button variant={v.status === 'Planned' ? 'primary' : 'secondary'} onClick={() => { setRows(Math.max(2, v.actions.length + 1)); setDialog({ kind: 'record', visit: v }); }}>{v.status === 'Planned' ? 'Write up the visit' : 'Edit the write-up'}</Button>}
            {team && v.status === 'Planned' && <Button variant="secondary" onClick={() => setDialog({ kind: 'move', visit: v })}>Change the date</Button>}
            {v.status === 'Recorded' && (isCoordinator(data.account, p.countryCode) ? <Button onClick={() => void act(`visits/${v.id}/sign-off`)}>Sign off</Button> : <span className="sx-meta">The National Coordinator signs off.</span>)}
          </div>}
        </article>; })}</section>)}
    {!visits.length && <Blank title={grantee ? 'No visits have been shared with you yet.' : 'No visits planned or recorded.'}>{plannable.length > 0 && 'Plan the first one with the button above.'}</Blank>}
    {dialog?.kind === 'plan' && <ActionDialog title="Plan a visit" submit="Plan the visit" onClose={() => setDialog(null)} onSubmit={form => act('visits', { ...form, shared: form.shared === 'on' })}>
      {projectId ? <input type="hidden" name="projectId" value={projectId}/> : <label>Grant<select name="projectId" required>{plannable.map(p => <option key={p.id} value={p.id}>{p.title}</option>)}</select></label>}
      <div className="two"><label>Planned date<input type="date" name="plannedDate" required min={today()}/></label><label>Who will go<select name="assignedTo" required defaultValue={data.account.id}>{assignees.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label></div>
      <label>What the visit is for<textarea name="purpose" required maxLength={500}/></label>
      <label className="check"><input type="checkbox" name="shared" defaultChecked/>Share the visit and its follow-up with the grantee</label>
    </ActionDialog>}
    {dialog?.kind === 'record' && <ActionDialog title="Write up the visit" submit="Save the write-up" intro="The National Coordinator signs off the write-up. Follow-up actions stay open until each is marked done." onClose={() => setDialog(null)} onSubmit={form => act(`visits/${dialog.visit.id}/record`, { visitDate: form.visitDate, findings: form.findings, actions: Array.from({ length: rows }, (_, i) => ({ id: dialog.visit.actions[i]?.id, text: form[`text${i}`], owner: form[`owner${i}`], dueDate: form[`due${i}`] })).filter(a => a.text) })}>
      <label>Date of the visit<input type="date" name="visitDate" required max={today()} defaultValue={dialog.visit.visitDate || (dialog.visit.plannedDate <= today() ? dialog.visit.plannedDate : today())}/></label>
      <label>What was found<textarea name="findings" required maxLength={4000} defaultValue={dialog.visit.findings || ''} style={{ minHeight: 140 }}/></label>
      <fieldset style={{ border: 0, padding: 0, margin: 0, display: 'grid', gap: 10 }}><legend style={{ fontWeight: 600, fontSize: 13.5, padding: 0, marginBottom: 6 }}>Follow-up actions</legend>
        {Array.from({ length: rows }, (_, i) => <div key={i} style={{ display: 'grid', gridTemplateColumns: 'minmax(0,2fr) minmax(0,1.2fr) 150px', gap: 8 }}><input name={`text${i}`} aria-label={`Action ${i + 1}`} placeholder="What needs to happen" defaultValue={dialog.visit.actions[i]?.text || ''}/><input name={`owner${i}`} aria-label={`Owner of action ${i + 1}`} placeholder="Who" defaultValue={dialog.visit.actions[i]?.owner || ''}/><input type="date" name={`due${i}`} aria-label={`Due date of action ${i + 1}`} defaultValue={dialog.visit.actions[i]?.dueDate || ''}/></div>)}
        <Button type="button" variant="ghost" onClick={() => setRows(rows + 1)}><Plus size={15}/>Add an action</Button></fieldset>
    </ActionDialog>}
    {dialog?.kind === 'move' && <ActionDialog title="Change the date" submit="Save" onClose={() => setDialog(null)} onSubmit={form => act(`visits/${dialog.visit.id}/reschedule`, form)}><label>New date<input type="date" name="plannedDate" required defaultValue={dialog.visit.plannedDate}/></label></ActionDialog>}
    {dialog?.kind === 'close' && <ActionDialog title="Mark the action done" submit="Mark done" intro={dialog.action.text} onClose={() => setDialog(null)} onSubmit={form => act(`visits/${dialog.visit.id}/actions`, { ...form, actionId: dialog.action.id })}><label>How it was completed<textarea name="note" required maxLength={500}/></label></ActionDialog>}
  </div>;
}

/** Risks and safeguard conditions on grants. Each has an owner and a date, and is closed by the person with authority for its severity. */
export function RisksAndSafeguards({ data, view, act, projectId }: Props) {
  const [dialog, setDialog] = useState<{ kind: 'new' } | { kind: 'evidence' | 'close'; risk: RiskCase } | null>(null), [filter, setFilter] = useState(''), [showClosed, setShowClosed] = useState(false);
  const project = (id: string) => data.projects.find(p => p.id === id), risks = view.risks.filter(r => project(r.projectId) && (!projectId || r.projectId === projectId));
  const raisable = data.projects.filter(p => p.status !== 'Closed' && inCountryTeam(data.account, p.countryCode) && (!projectId || p.id === projectId));
  const issues = data.projects.filter(p => (!projectId || p.id === projectId) && can(data.account, 'programme.read', p)).flatMap(p => p.issues.filter(i => i.status !== 'Resolved').map(i => ({ p, i })));
  const open = risks.filter(r => r.status === 'Open'), rank = { High: 0, Medium: 1, Low: 2 } as const;
  const list = (showClosed ? risks.filter(r => r.status === 'Closed') : open).filter(r => !filter || r.severity === filter).sort((a, b) => rank[a.severity] - rank[b.severity] || a.dueDate.localeCompare(b.dueDate));
  return <div className="sx-page">
    <div className="sx-head"><div><h2>Risks and safeguards</h2>{!projectId && <p>Conditions that protect people and the environment, and risks to delivery. Each has an owner and a date. A serious case is closed by the programme administrator.</p>}</div>{raisable.length > 0 && <Button variant={projectId ? 'secondary' : 'primary'} onClick={() => setDialog({ kind: 'new' })}><Plus size={16}/>Record a risk or safeguard</Button>}</div>
    {!projectId && <Figures selected={filter} onSelect={id => { setShowClosed(false); setFilter(id); }} items={SEVERITIES.slice().reverse().map(s => { const n = open.filter(r => r.severity === s), late = n.filter(r => r.dueDate < today()).length; return { id: s, label: `${s === 'High' ? 'Serious' : s} · open`, value: n.length, note: late ? `${late} past ${late === 1 ? 'its' : 'their'} date` : n.length ? 'On time' : 'None', tone: s === 'High' && n.length ? 'red' : late ? 'amber' : '' }; })}/>}
    {(!projectId || risks.length > open.length) && <div className="sx-filter"><button type="button" className="sx-chip" aria-pressed={!showClosed} onClick={() => setShowClosed(false)}>Open <b>{open.length}</b></button><button type="button" className="sx-chip" aria-pressed={showClosed} onClick={() => { setShowClosed(true); setFilter(''); }}>Closed <b>{risks.length - open.length}</b></button></div>}
    <div className="sx-list">{list.map(r => { const p = project(r.projectId)!, team = inCountryTeam(data.account, p.countryCode), owner = ownsGrant(data.account, p), mayClose = closesRisk(data.account, p.countryCode, r.severity);
      return <article className={`sx-row ${r.status === 'Closed' ? 'done' : r.severity}`} key={r.id}><i aria-hidden="true"/><div className="sx-row-body">
        <div className="sx-meta"><span className="sx-tag">{r.kind}</span><Pill>{r.severity === 'High' ? 'Serious' : r.severity}</Pill>{!projectId && <span>{grantLink(p)} · {p.countryName}</span>}</div>
        <h3>{r.title}</h3><p><strong>What has to happen.</strong> {r.condition}</p>
        {r.evidence && r.status === 'Open' && <p className="sx-quote">{r.evidence}</p>}
        {r.status === 'Closed' && <p className="sx-quote">{r.closureNote} Closed by {r.closedByName}, {date(r.closedAt)}.</p>}
        <div className="sx-meta"><span><UserRound size={14}/>{r.owner}</span><span>Raised by {r.raisedByName}, {date(r.raisedAt)}</span></div>
        {r.status === 'Open' && <div className="sx-card-actions">{(team || owner) && <Button variant="secondary" onClick={() => setDialog({ kind: 'evidence', risk: r })}>{r.evidence ? 'Update the evidence' : 'Add evidence'}</Button>}{mayClose ? <Button onClick={() => setDialog({ kind: 'close', risk: r })}>Close the case</Button> : team && <span className="sx-meta"><ShieldAlert size={14}/>{r.severity === 'High' ? 'The programme administrator closes a serious case.' : 'Closed by the National Coordinator.'}</span>}</div>}
      </div><div className="sx-row-side">{r.status === 'Open' ? <Due date={r.dueDate}/> : <Pill>Closed</Pill>}</div></article>; })}
      {!list.length && <Blank title={showClosed ? 'No closed cases.' : filter ? 'No open case at this level.' : 'No open risks or safeguards.'}/>}</div>
    {!showClosed && issues.length > 0 && <section className="sx-list" aria-label="Issues on grants"><h3 className="sx-group-title">{projectId ? 'Issues on this grant' : 'Issues being followed on grants'}<span>{issues.length}</span></h3>{issues.map(({ p, i }) => <article className={`sx-row ${i.severity}`} key={i.id}><i aria-hidden="true"/><div className="sx-row-body"><div className="sx-meta"><span className="sx-tag">Issue</span>{!projectId && <span>{grantLink(p)}</span>}</div><h3>{i.title}</h3>{i.note && <p>{i.note}</p>}<div className="sx-meta"><span><UserRound size={14}/>{i.owner}</span></div></div><div className="sx-row-side">{i.dueDate && <Due date={i.dueDate}/>}{!projectId && <a className="button ghost" href={`/core/projects/${encodeURIComponent(p.id)}?tab=progress`}>Open <ArrowUpRight size={14}/></a>}</div></article>)}</section>}
    {dialog?.kind === 'new' && <ActionDialog title="Record a risk or safeguard" submit="Record" onClose={() => setDialog(null)} onSubmit={form => act('risks', form)}>
      {projectId ? <input type="hidden" name="projectId" value={projectId}/> : <label>Grant<select name="projectId" required>{raisable.map(p => <option key={p.id} value={p.id}>{p.title}</option>)}</select></label>}
      <div className="two"><label>Kind<select name="kind">{RISK_KINDS.map(k => <option key={k}>{k}</option>)}</select></label><label>Severity <small>Serious cases are closed by the programme administrator</small><select name="severity" defaultValue="Medium">{SEVERITIES.map(s => <option key={s} value={s}>{s === 'High' ? 'Serious' : s}</option>)}</select></label></div>
      <label>The risk, in a sentence<input name="title" required maxLength={200}/></label>
      <label>What has to happen<textarea name="condition" required maxLength={1000}/></label>
      <div className="two"><label>Who owns it<input name="owner" required maxLength={120}/></label><label>By when<input type="date" name="dueDate" required/></label></div>
    </ActionDialog>}
    {dialog?.kind === 'evidence' && <ActionDialog title="Evidence that the condition is being met" submit="Save" intro={dialog.risk.condition} onClose={() => setDialog(null)} onSubmit={form => act(`risks/${dialog.risk.id}/evidence`, form)}><label>What has been done, and where the proof is<textarea name="evidence" required maxLength={2000} defaultValue={dialog.risk.evidence}/></label></ActionDialog>}
    {dialog?.kind === 'close' && <ActionDialog title="Close the case" submit="Close the case" intro={dialog.risk.title} onClose={() => setDialog(null)} onSubmit={form => act(`risks/${dialog.risk.id}/close`, form)}><label>How the condition was met<textarea name="note" required maxLength={1000} defaultValue={dialog.risk.evidence}/></label></ActionDialog>}
  </div>;
}

/** Visits and risks for one grant, shown with its activity reports. A grantee sees what was shared with them. */
export function GrantMonitoringBlock({ data, project, refresh }: { data: Bootstrap; project: Project; refresh: () => Promise<void> }) {
  const structure = useStructure(data.account.id, data.revision), view = structure.view; if (!view) return null;
  const act = async (path: string, body?: unknown) => { const error = await structure.act(path, body); if (!error) await refresh(); return error; };
  const team = inCountryTeam(data.account, project.countryCode), visits = view.visits.some(v => v.projectId === project.id), risks = view.risks.some(r => r.projectId === project.id);
  if (!team && !visits && !risks) return null;
  return <div className="grant-cases">{(team || visits) && <MonitoringVisits data={data} view={view} act={act} projectId={project.id}/>}{(team || risks) && <RisksAndSafeguards data={data} view={view} act={act} projectId={project.id}/>}</div>;
}
