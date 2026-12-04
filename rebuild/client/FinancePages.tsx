import { useEffect, useState } from 'react';
import { ArrowRight, ArrowUpRight, Plus, Trash2 } from 'lucide-react';
import type { Bootstrap } from '../shared/model';
import { toUsd } from '../shared/finance';
import { WORKPLAN_CATEGORIES, inCountryTeam, isAdministrator, isCoordinator, workPlanLastYear, workPlanTotal, type AllocationChange, type WorkPlan, type WorkPlanLine } from '../shared/structure';
import { Button, date, money } from './ui';
import { ActionDialog, Bars, Blank, Figures, Notice, Pill, Steps } from './structure-ui';
import { days, today, type StructureView } from './structure-api';
import { api } from './api';

type Act = (path: string, body?: unknown) => Promise<string>;
const usd = (n: number) => money(Math.round(n), 'USD');

/** Every payment request in scope, as a pipeline from draft to paid. */
export function PaymentRequests({ data }: { data: Bootstrap }) {
  const [stage, setStage] = useState(''), [country, setCountry] = useState('');
  const rows = data.projects.flatMap(p => p.paymentRequests.map(r => ({ p, r, instalment: p.instalments.find(i => i.id === r.instalmentId) }))).filter(x => !country || x.p.countryCode === country);
  const stages: [string, string, string][] = [['Draft', 'Being prepared', 'Not yet sent by the grantee'], ['Requested', 'Requested', 'Waiting for payment'], ['Follow-up', 'Needs follow-up', 'Held for a reason'], ['Matched', 'Paid', 'Matched in the finance feed']];
  const countries = [...new Map(data.projects.map(p => [p.countryCode, p.countryName])).entries()].sort((a, b) => a[1].localeCompare(b[1]));
  const total = (list: typeof rows) => list.reduce((sum, x) => sum + (toUsd(x.r.amount, x.r.currency) || 0), 0);
  const shown = rows.filter(x => !stage || x.r.status === stage).sort((a, b) => stages.findIndex(s => s[0] === a.r.status) - stages.findIndex(s => s[0] === b.r.status) || a.r.requestedAt.localeCompare(b.r.requestedAt));
  return <div className="sx-page">
    <div className="sx-head"><div><h2>Payment requests</h2><p>Requests against instalments across grants. A request is paid when the finance feed brings a payment that matches it.</p></div>{countries.length > 1 && <div className="sx-filter"><select aria-label="Country" value={country} onChange={e => setCountry(e.target.value)}><option value="">All countries</option>{countries.map(([code, name]) => <option key={code} value={code}>{name}</option>)}</select></div>}</div>
    <div className="sx-pipeline" role="group" aria-label="Payment requests by stage">{stages.map(([id, label, note]) => { const list = rows.filter(x => x.r.status === id); return <button type="button" key={id} aria-pressed={stage === id} onClick={() => setStage(stage === id ? '' : id)} title={note}><span>{label}</span><strong>{list.length}</strong><small>{usd(total(list))}</small></button>; })}</div>
    {shown.length ? <div className="sx-panel"><div className="sx-scroll"><table className="sx-table"><thead><tr><th>Grant</th><th>Instalment</th><th className="num">Amount</th><th>Requested</th><th>Stage</th><th/></tr></thead><tbody>{shown.map(({ p, r, instalment }) => { const waiting = ['Requested', 'Follow-up'].includes(r.status) ? days(r.requestedAt, today()) : 0; return <tr key={r.id}>
      <td><strong><a href={`/core/projects/${encodeURIComponent(p.id)}?step=6`}>{p.title}</a></strong><small>{p.countryName} · {data.organizations.find(o => o.id === p.organizationId)?.name}</small></td>
      <td>{instalment?.label || 'Instalment'}<small>{instalment?.condition}</small></td>
      <td className="num">{money(r.amount, r.currency)}</td>
      <td>{date(r.requestedAt)}{waiting > 0 && <small style={waiting > 30 ? { color: '#a13930', fontWeight: 600 } : undefined}>{waiting} {waiting === 1 ? 'day' : 'days'} waiting</small>}</td>
      <td><Pill>{r.status === 'Matched' ? 'Paid' : r.status}</Pill>{r.note && <small style={{ maxWidth: 260 }}>{r.note}</small>}</td>
      <td className="num"><a className="button ghost" href={`/core/projects/${encodeURIComponent(p.id)}?step=6`}>Open <ArrowUpRight size={14}/></a></td></tr>; })}</tbody></table></div></div> : <Blank title="No payment requests at this stage."/>}
  </div>;
}

/** Changes to country allocations. One administrator records a change and a second decides it. */
type FinanceOverview = import('../server/integration/allocations').FinanceOverview;
const BUDGET_PARTS = [['paid', 'Paid', 'From the finance feed'], ['committed', 'Committed, not yet paid', 'From the finance feed'], ['approved', 'Approved, not yet committed', 'NSC decisions on record'], ['open', 'Not yet programmed', 'Allocation left for new grants']] as const;
/** Where each country's allocation stands: one bar per country, split into what is paid, committed, approved and still open. */
export function AllocationPicture({ data, countryCodes }: { data: Bootstrap; countryCodes?: string[] }) {
  const [view, setView] = useState<FinanceOverview | null>(null);
  useEffect(() => { let live = true; api<FinanceOverview>('/finance/overview').then(v => { if (live) setView(v); }).catch(() => undefined); return () => { live = false; }; }, [data.revision]);
  if (!view) return null;
  const rows = view.countries.filter(c => c.allocated != null && (!countryCodes?.length || countryCodes.includes(c.countryCode))).map(c => { const allocated = c.allocated || 0, paid = Math.max(0, c.paid), committed = Math.max(0, c.committed - c.paid), approved = Math.max(0, c.approved - Math.max(c.committed, c.paid)), open = Math.max(0, allocated - c.approved); return { ...c, allocated, parts: { paid, committed, approved, open }, scale: Math.max(allocated, paid + committed + approved) }; }).sort((a, b) => b.allocated - a.allocated);
  if (!rows.length) return null;
  const max = Math.max(...rows.map(r => r.scale)), share = (n: number, of: number) => of ? `${Math.round(100 * n / of)}%` : '0%';
  const bar = (r: typeof rows[number], width: number) => <div className="sx-stack" style={{ width: `${width}%` }} role="img" aria-label={`${r.countryName}: ${BUDGET_PARTS.map(([key, label]) => `${label} ${usd(r.parts[key])}`).join(', ')}`}>{BUDGET_PARTS.filter(([key]) => r.parts[key] > 0).map(([key, label]) => <i key={key} className={`is-${key}`} style={{ flexGrow: r.parts[key] }} title={`${label}: ${usd(r.parts[key])} (${share(r.parts[key], r.scale)})`}/>)}</div>;
  const legend = <ul className="sx-stack-legend">{BUDGET_PARTS.map(([key, label]) => <li key={key}><i className={`is-${key}`}/>{label}</li>)}</ul>;
  const one = rows.length === 1 ? rows[0] : null;
  return <section className="sx-budget" aria-label="Where the allocation stands">
    <div className="sx-head"><div><h2>Where the allocation stands</h2><p>{one ? `${one.countryName}’s allocation, split into what has been paid, committed and approved, and what is still open for new grants.` : 'Each country’s allocation, split into what has been paid, committed and approved, and what is still open for new grants. Bars share one scale.'}</p></div></div>
    {one ? <div className="sx-budget-one">
      <div className="sx-budget-total"><small>Allocation{one.allocations.length ? ` · ${one.allocations.map(a => `${a.phase} ${a.funding}`).join(', ')}` : ''}</small><strong>{usd(one.allocated)}</strong><span>{share(one.allocated - one.parts.open, one.allocated)} programmed across {one.grants} grants</span></div>
      {bar(one, 100)}
      <dl className="sx-budget-parts">{BUDGET_PARTS.map(([key, label, source]) => <div key={key}><dt><i className={`is-${key}`}/>{label}</dt><dd>{usd(one.parts[key])}<small>{share(one.parts[key], one.scale)} · {source}</small></dd></div>)}</dl>
    </div> : <div className="sx-budget-many">{legend}
      <div className="sx-budget-rows">{rows.map(r => <div className="sx-budget-row" key={r.countryCode}><div><strong>{r.countryName}</strong><small>{r.grants} grants</small></div><div className="sx-budget-track">{bar(r, 100 * r.scale / max)}</div><div className="num"><strong>{usd(r.allocated)}</strong><small>{share(r.parts.open, r.allocated)} open</small></div></div>)}</div>
    </div>}
    <p className="sx-foot">Amounts in US dollars at the rates of {date(view.rates.asOf)}. Allocations are sample figures until PIMS+ supplies them.</p>
  </section>;
}

export function AllocationChanges({ data, view, act }: { data: Bootstrap; view: StructureView; act: Act }) {
  const [dialog, setDialog] = useState<{ kind: 'new' } | { kind: 'reject'; change: AllocationChange } | null>(null), [error, setError] = useState('');
  const countries = [...new Map(data.projects.map(p => [p.countryCode, p.countryName])).entries()].sort((a, b) => a[1].localeCompare(b[1])), name = (code?: string) => countries.find(c => c[0] === code)?.[1] || code || '';
  const admin = isAdministrator(data.account), proposed = view.allocationChanges.filter(c => c.status === 'Proposed'), decided = view.allocationChanges.filter(c => c.status !== 'Proposed');
  if (!view.allocationChanges.length && !admin) return null;
  const card = (c: AllocationChange) => <article className="sx-card" key={c.id}>
    <div className="sx-meta"><Pill>{c.status}</Pill><span className="sx-tag">{c.phase} · {c.funding}</span><span>{date(c.proposedAt)}</span></div>
    <h3>{c.kind === 'Transfer' ? <>{usd(c.amount)} from {name(c.countryCode)} <ArrowRight size={15} style={{ verticalAlign: -2 }}/> {name(c.toCountryCode)}</> : <>{c.kind === 'Increase' ? '+' : '−'}{usd(c.amount)} · {name(c.countryCode)}</>}</h3>
    <p>{c.reason}</p>
    <div className="sx-meta"><span>Recorded by {c.proposedByName}</span>{c.decidedByName && <span>{c.status} by {c.decidedByName}, {date(c.decidedAt)}{c.decisionNote ? `: ${c.decisionNote}` : ''}</span>}</div>
    {c.status === 'Proposed' && isAdministrator(data.account, c.countryCode) && (c.proposedBy === data.account.id ? <Notice>You recorded this change. A second administrator decides it.</Notice> : <div className="sx-card-actions"><Button onClick={async () => setError(await act(`allocations/${c.id}/approve`))}>Approve</Button><Button variant="secondary" onClick={() => setDialog({ kind: 'reject', change: c })}>Reject</Button></div>)}
  </article>;
  return <section className="sx-page" aria-label="Allocation changes">
    <div className="sx-head"><div><h2>Allocation changes</h2><p>Increases, decreases and transfers between countries. The figures in the table below come from PIMS+; a change recorded here is the decision behind them.</p></div>{admin && <Button onClick={() => setDialog({ kind: 'new' })}><Plus size={16}/>Record a change</Button>}</div>
    {error && <Notice tone="warn">{error}</Notice>}
    {proposed.length > 0 && <div className="sx-board" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))' }}>{proposed.map(card)}</div>}
    {!proposed.length && <Blank title="No change is waiting for a decision."/>}
    {decided.length > 0 && <details><summary style={{ cursor: 'pointer', fontWeight: 600, padding: '4px 0' }}>Decided changes ({decided.length})</summary><div className="sx-board" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', marginTop: 12 }}>{decided.map(card)}</div></details>}
    {dialog?.kind === 'new' && <ActionDialog title="Record an allocation change" submit="Record for a second administrator" onClose={() => setDialog(null)} onSubmit={form => act('allocations', form)}>
      <div className="two"><label>Country<select name="countryCode" required>{countries.map(([code, n]) => <option key={code} value={code}>{n}</option>)}</select></label><label>Kind<select name="kind"><option>Increase</option><option>Decrease</option><option>Transfer</option></select></label></div>
      <div className="two"><label>Operational phase<select name="phase" defaultValue="OP8">{['OP6', 'OP7', 'OP8'].map(p => <option key={p}>{p}</option>)}</select></label><label>Funding window<select name="funding"><option>CORE</option><option>STAR</option></select></label></div>
      <div className="two"><label>Amount, US dollars<input name="amount" type="number" min="1" step="1" required/></label><label>Moves to <small>For a transfer</small><select name="toCountryCode" defaultValue=""><option value="">Not a transfer</option>{countries.map(([code, n]) => <option key={code} value={code}>{n}</option>)}</select></label></div>
      <label>Reason and authority<textarea name="reason" required maxLength={1000}/></label>
    </ActionDialog>}
    {dialog?.kind === 'reject' && <ActionDialog title="Reject the change" submit="Reject" danger onClose={() => setDialog(null)} onSubmit={form => act(`allocations/${dialog.change.id}/reject`, form)}><label>Why<textarea name="note" required maxLength={1000}/></label></ActionDialog>}
  </section>;
}

/** The country's budget for the coming year: drafted by the team, submitted by the National Coordinator, approved and locked by the programme administrator. */
export function WorkPlans({ data, view, act }: { data: Bootstrap; view: StructureView; act: Act }) {
  const plans = [...view.workPlans].sort((a, b) => a.countryCode.localeCompare(b.countryCode)), name = (code: string) => data.projects.find(p => p.countryCode === code)?.countryName || code;
  const [selected, setSelected] = useState(plans.find(p => p.status === 'Submitted' && isAdministrator(data.account, p.countryCode))?.id || plans[0]?.id || ''), [draft, setDraft] = useState<{ id: string; lines: WorkPlanLine[]; note: string } | null>(null), [message, setMessage] = useState(''), [returning, setReturning] = useState(false);
  const plan = plans.find(p => p.id === selected) || plans[0]; if (!plan) return <Blank title="No work plan is open for your country."/>;
  const team = inCountryTeam(data.account, plan.countryCode), coordinator = isCoordinator(data.account, plan.countryCode), admin = isAdministrator(data.account, plan.countryCode), editing = draft?.id === plan.id ? draft : null;
  const lines = editing?.lines || plan.lines, total = workPlanTotal({ lines }), last = workPlanLastYear(plan), delta = last ? Math.round(100 * (total - last) / last) : 0;
  const byCategory = WORKPLAN_CATEGORIES.map(category => ({ label: category, value: lines.filter(l => l.category === category).reduce((s, l) => s + (l.amount || 0), 0), compare: plan.lines.filter(l => l.category === category).reduce((s, l) => s + l.lastYear, 0) })).filter(r => r.value || r.compare);
  const edit = (patch: (lines: WorkPlanLine[]) => WorkPlanLine[]) => setDraft({ id: plan.id, lines: patch(lines.map(l => ({ ...l }))), note: editing?.note ?? plan.note });
  const run = async (path: string, body?: unknown) => { const error = await act(path, body); setMessage(error); if (!error) setDraft(null); };
  return <div className="sx-page">
    <div className="sx-head"><div><h2>Annual work plan</h2><p>The country operating budget for {plan.year}, line by line, set against {plan.year - 1}.</p></div></div>
    <div className={plans.length > 1 ? 'sx-split-view' : ''}>
      {plans.length > 1 && <div className="sx-picker" role="group" aria-label="Country">{plans.map(p => <button type="button" key={p.id} aria-pressed={p.id === plan.id} onClick={() => { setSelected(p.id); setDraft(null); setMessage(''); }}><strong>{name(p.countryCode)}</strong><Pill>{p.status}</Pill><small>{usd(workPlanTotal(p))}</small></button>)}</div>}
      <div className="sx-panel">
        <header><div><h3>{name(plan.countryCode)} · {plan.year}</h3><p>Prepared by {plan.preparedByName}{plan.submittedByName ? ` · submitted by ${plan.submittedByName}, ${date(plan.submittedAt)}` : ''}{plan.approvedByName ? ` · approved by ${plan.approvedByName}, ${date(plan.approvedAt)}` : ''}</p></div><div style={{ minWidth: 300 }}><Steps steps={['Draft', 'Submitted', 'Approved and locked']} current={plan.status === 'Draft' ? 0 : plan.status === 'Submitted' ? 1 : 3} returned={plan.status === 'Draft' && Boolean(plan.returnNote)}/></div></header>
        {plan.returnNote && plan.status === 'Draft' && <Notice tone="warn"><strong>Returned by the programme administrator.</strong> {plan.returnNote}</Notice>}
        <dl className="sx-kv"><div><dt>{plan.year} plan</dt><dd style={{ fontSize: 24 }}>{usd(total)}</dd></div><div><dt>{plan.year - 1} plan</dt><dd style={{ fontSize: 24 }}>{usd(last)}</dd></div><div><dt>Change</dt><dd style={{ fontSize: 24 }} className={`sx-delta ${delta >= 0 ? 'up' : 'down'}`}>{delta >= 0 ? '+' : ''}{delta}%</dd></div></dl>
        <h4>By category</h4><div className="sx-legend"><span><i/>{plan.year}</span><span><i className="compare"/>{plan.year - 1}</span></div>
        <Bars rows={byCategory} format={usd}/>
        <h4>Lines</h4>
        <div className="sx-scroll"><table className="sx-table"><thead><tr><th style={{ width: '26%' }}>Category</th><th>What it pays for</th><th className="num">{plan.year - 1}</th><th className="num" style={{ width: 140 }}>{plan.year}</th>{editing && <th/>}</tr></thead>
          <tbody>{lines.map((line, i) => <tr key={line.id}>{editing ? <>
            <td><select aria-label={`Category of line ${i + 1}`} value={line.category} onChange={e => edit(ls => { ls[i].category = e.target.value as WorkPlanLine['category']; return ls; })}>{WORKPLAN_CATEGORIES.map(c => <option key={c}>{c}</option>)}</select></td>
            <td><input aria-label={`Description of line ${i + 1}`} value={line.description} onChange={e => edit(ls => { ls[i].description = e.target.value; return ls; })}/></td>
            <td className="num">{usd(line.lastYear)}</td>
            <td className="num"><input aria-label={`Amount of line ${i + 1}`} type="number" min="0" step="500" value={line.amount} onChange={e => edit(ls => { ls[i].amount = Number(e.target.value); return ls; })} style={{ textAlign: 'right' }}/></td>
            <td className="num"><button type="button" className="icon-button" aria-label={`Remove line ${i + 1}`} onClick={() => edit(ls => ls.filter((_, n) => n !== i))}><Trash2 size={16}/></button></td></> : <>
            <td>{line.category}</td><td>{line.description}</td><td className="num">{usd(line.lastYear)}</td><td className="num"><strong>{usd(line.amount)}</strong></td></>}</tr>)}</tbody>
          <tfoot><tr><td colSpan={2}>Total</td><td className="num">{usd(last)}</td><td className="num">{usd(total)}</td>{editing && <td/>}</tr></tfoot></table></div>
        {editing && <><Button type="button" variant="ghost" onClick={() => edit(ls => [...ls, { id: `new-${ls.length}-${Date.now()}`, category: 'Other', description: '', amount: 0, lastYear: 0 }])}><Plus size={15}/>Add a line</Button><label className="sx-form" style={{ gap: 6, fontWeight: 600 }}>Note for the reader<textarea className="sx-note" value={editing.note} onChange={e => setDraft({ ...editing, note: e.target.value })} style={{ minHeight: 70, padding: 10, border: '1px solid #9fb0bf', borderRadius: 7, font: 'inherit', fontWeight: 400 }}/></label></>}
        {!editing && plan.note && <p className="sx-quote">{plan.note}</p>}
        {message && <Notice tone="warn">{message}</Notice>}
        <div className="sx-card-actions">
          {plan.status === 'Draft' && team && !editing && <Button variant="secondary" onClick={() => setDraft({ id: plan.id, lines: plan.lines.map(l => ({ ...l })), note: plan.note })}>Edit the lines</Button>}
          {editing && <><Button onClick={() => void run(`work-plans/${plan.id}/lines`, { lines: editing.lines, note: editing.note })}>Save the lines</Button><Button variant="ghost" onClick={() => { setDraft(null); setMessage(''); }}>Cancel</Button></>}
          {plan.status === 'Draft' && !editing && (coordinator ? <Button onClick={() => void run(`work-plans/${plan.id}/submit`)}>Submit for approval</Button> : team && <span className="sx-meta">The National Coordinator submits the plan.</span>)}
          {plan.status === 'Submitted' && (admin ? <><Button onClick={() => void run(`work-plans/${plan.id}/approve`)}>Approve and lock</Button><Button variant="secondary" onClick={() => setReturning(true)}>Return to the country</Button></> : <span className="sx-meta">With the programme administrator for approval.</span>)}
          {plan.status === 'Approved' && <span className="sx-meta">Locked. A change needs a new plan from the programme administrator.</span>}
        </div>
      </div>
    </div>
    {returning && <ActionDialog title="Return the plan" submit="Return" onClose={() => setReturning(false)} onSubmit={form => act(`work-plans/${plan.id}/return`, form)}><label>What needs to change<textarea name="note" required maxLength={1000}/></label></ActionDialog>}
  </div>;
}
