import { useEffect, useState } from 'react';
import type { Bootstrap, Project } from '../shared/model';
import { can } from '../shared/policy';
import { grantTotalUsd, toUsd } from '../shared/finance';
import { inCountryTeam, isAdministrator, isCoordinator, type AnnualSubmission } from '../shared/structure';
import { Button, date, money } from './ui';
import { ActionDialog, Blank, Due, Figures, Notice, Pill, Split, Steps } from './structure-ui';
import type { StructureView } from './structure-api';

type Act = (path: string, body?: unknown) => Promise<string>;
type Observation = Project['indicators'][number]['observations'][number];
const number = (n: number) => n.toLocaleString('en-US', { maximumFractionDigits: 1 });
const latest = (observations: Observation[]) => [...observations].filter(o => typeof o.value === 'number').sort((a, b) => b.date.localeCompare(a.date))[0];

/** Values reported against indicators across grants. The National Coordinator validates a value before it counts in a report. */
export function ResultsRegister({ data, view, act }: { data: Bootstrap; view: StructureView; act: Act }) {
  const [tab, setTab] = useState<'waiting' | 'validated'>('waiting'), [country, setCountry] = useState(''), [breakdown, setBreakdown] = useState<{ p: Project; o: Observation } | null>(null), [message, setMessage] = useState('');
  const validated = new Set(view.resultChecks.map(c => c.observationId)), parts = new Map(view.disaggregation.map(d => [d.observationId, d]));
  const projects = data.projects.filter(p => !country || p.countryCode === country), countries = [...new Map(data.projects.map(p => [p.countryCode, p.countryName])).entries()].sort((a, b) => a[1].localeCompare(b[1]));
  const definition = (id: string) => data.indicators.find(d => d.id === id);
  const rows = projects.flatMap(p => p.indicators.flatMap(ind => ind.observations.filter(o => o.value != null).map(o => ({ p, ind, o, def: definition(ind.definitionId) })))).sort((a, b) => b.o.date.localeCompare(a.o.date) || a.p.title.localeCompare(b.p.title));
  const waiting = rows.filter(r => !validated.has(r.o.id)), shown = tab === 'waiting' ? waiting : rows.filter(r => validated.has(r.o.id));
  const summary = [...new Set(projects.flatMap(p => p.indicators.map(i => i.definitionId)))].map(id => { const def = definition(id), items = projects.flatMap(p => p.indicators.filter(i => i.definitionId === id)); let reported = 0, checked = 0, target = 0; for (const ind of items) { target += ind.target || 0; const last = latest(ind.observations); if (last) reported += last.value as number; const lastChecked = latest(ind.observations.filter(o => validated.has(o.id))); if (lastChecked) checked += lastChecked.value as number; } return { id, name: def?.name || id, unit: def?.unit || '', reported, checked, target }; }).filter(s => s.target || s.reported).slice(0, 4);
  const people = projects.flatMap(p => p.indicators.filter(i => i.definitionId === 'IND-PEOPLE').map(i => latest(i.observations)).filter(Boolean).map(o => parts.get(o!.id)).filter(Boolean)) as NonNullable<ReturnType<typeof parts.get>>[];
  const sum = (key: 'women' | 'men' | 'youth' | 'indigenous') => people.reduce((n, d) => n + d[key], 0);
  return <div className="sx-page">
    <div className="sx-head"><div><h2>Results</h2><p>Values that grantees and country teams report against indicators. A value counts in country and annual reports once the National Coordinator has validated it.</p></div>{countries.length > 1 && <div className="sx-filter"><select aria-label="Country" value={country} onChange={e => setCountry(e.target.value)}><option value="">All countries</option>{countries.map(([code, name]) => <option key={code} value={code}>{name}</option>)}</select></div>}</div>
    <div className="sx-board" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))' }}>{summary.map(s => { const top = Math.max(s.target, s.reported, 1); return <article className="sx-card" key={s.id}>
      <div className="sx-meta"><span>{s.name}</span></div>
      <h3 style={{ fontSize: 26, letterSpacing: '-.5px' }}>{number(s.checked)} <small style={{ fontSize: 13, fontWeight: 500, color: 'var(--muted)' }}>{s.unit} validated</small></h3>
      <div className="sx-result-track" role="img" aria-label={`${number(s.checked)} validated and ${number(s.reported)} reported, against a target of ${number(s.target)}`}><i className="reported" style={{ width: `${100 * s.reported / top}%` }}/><i className="checked" style={{ width: `${100 * s.checked / top}%` }}/>{s.target > 0 && <b style={{ left: `${100 * s.target / top}%` }}/>}</div>
      <div className="sx-meta"><span>{number(s.reported)} reported</span><span>Target {number(s.target)}</span><span>{s.target ? Math.round(100 * s.checked / s.target) : 0}% of target validated</span></div>
    </article>; })}
      {people.length > 0 && <article className="sx-card"><div className="sx-meta"><span>Who benefits, from the latest values with a breakdown</span></div><Split total={sum('women') + sum('men')} parts={[{ label: 'Women', value: sum('women'), tone: 'a' }, { label: 'Men', value: sum('men'), tone: 'b' }]}/><div className="sx-meta"><span>Young people <b style={{ color: 'var(--ink)' }}>{number(sum('youth'))}</b></span><span>Indigenous Peoples <b style={{ color: 'var(--ink)' }}>{number(sum('indigenous'))}</b></span></div></article>}</div>
    <div className="sx-filter"><button type="button" className="sx-chip" aria-pressed={tab === 'waiting'} onClick={() => setTab('waiting')}>Waiting for validation <b>{waiting.length}</b></button><button type="button" className="sx-chip" aria-pressed={tab === 'validated'} onClick={() => setTab('validated')}>Validated <b>{rows.length - waiting.length}</b></button></div>
    {message && <Notice tone="warn">{message}</Notice>}
    {shown.length ? <div className="sx-panel"><div className="sx-scroll"><table className="sx-table"><thead><tr><th>Grant</th><th>Indicator</th><th>As of</th><th className="num">Value</th><th>Who benefits</th><th/></tr></thead><tbody>{shown.slice(0, 60).map(({ p, ind, o, def }) => { const d = parts.get(o.id), check = view.resultChecks.find(c => c.observationId === o.id), isPeople = ind.definitionId === 'IND-PEOPLE'; return <tr key={o.id}>
      <td><strong><a href={`/core/projects/${encodeURIComponent(p.id)}?tab=progress`}>{p.title}</a></strong><small>{p.countryName}</small></td>
      <td>{def?.name || ind.definitionId}<small>{o.method}{o.method !== 'Measured' ? ', not measured' : ''} · target {number(ind.target || 0)}</small></td>
      <td>{date(o.date)}</td>
      <td className="num"><strong>{number(o.value as number)}</strong><small>{def?.unit}</small></td>
      <td>{!isPeople ? <span className="muted">—</span> : d ? <><Split total={d.women + d.men} parts={[{ label: 'Women', value: d.women, tone: 'a' }, { label: 'Men', value: d.men, tone: 'b' }]}/><small>Young people {d.youth} · Indigenous Peoples {d.indigenous}</small></> : <span className="muted">No breakdown yet</span>}{isPeople && !check && can(data.account, 'project.edit', p) && <button type="button" className="sx-inline-link" onClick={() => setBreakdown({ p, o })}>{d ? 'Change the breakdown' : 'Add the breakdown'}</button>}</td>
      <td className="num">{check ? <><Pill>Validated</Pill><small>{check.validatedByName}, {date(check.validatedAt)}</small></> : isCoordinator(data.account, p.countryCode) ? <Button variant="secondary" onClick={async () => setMessage(await act(`results/${o.id}/validate`))}>Validate</Button> : <Pill tone="amber">Waiting</Pill>}</td></tr>; })}</tbody></table></div>{shown.length > 60 && <p className="muted">Showing the 60 most recent of {shown.length}. Choose a country to narrow the list.</p>}</div> : <Blank title={tab === 'waiting' ? 'Every reported value has been validated.' : 'Nothing validated yet.'}/>}
    {breakdown && <ActionDialog title="Who benefits" submit="Save the breakdown" intro={`${breakdown.p.title}: ${number(breakdown.o.value as number)} people as of ${date(breakdown.o.date)}. Women and men add up to that figure. Young people and Indigenous Peoples are counted within it.`} onClose={() => setBreakdown(null)} onSubmit={form => act(`results/${breakdown.o.id}/disaggregation`, form)}>
      <div className="two"><label>Women<input name="women" type="number" min="0" required defaultValue={parts.get(breakdown.o.id)?.women ?? ''}/></label><label>Men<input name="men" type="number" min="0" required defaultValue={parts.get(breakdown.o.id)?.men ?? ''}/></label></div>
      <div className="two"><label>Young people<input name="youth" type="number" min="0" required defaultValue={parts.get(breakdown.o.id)?.youth ?? 0}/></label><label>Indigenous Peoples<input name="indigenous" type="number" min="0" required defaultValue={parts.get(breakdown.o.id)?.indigenous ?? 0}/></label></div>
    </ActionDialog>}
  </div>;
}

const SUB_STEPS = ['Prepared by the team', 'Endorsed by the coordinator', 'Validated by CPMT'];
const stepOf = (s: AnnualSubmission) => s.status === 'Validated' ? 3 : s.status === 'Endorsed' ? 2 : s.status === 'Not started' ? 0 : 1;

/** The annual report: each country selects its grants and writes its narrative, the National Coordinator endorses, the programme administrator validates, and the report is published. */
export function AnnualReport({ data, view, act }: { data: Bootstrap; view: StructureView; act: Act }) {
  const cycle = view.cycles[0], name = (code: string) => data.projects.find(p => p.countryCode === code)?.countryName || code;
  const first = cycle?.submissions.find(s => s.status === 'Endorsed' && isAdministrator(data.account, s.countryCode)) || cycle?.submissions.find(s => inCountryTeam(data.account, s.countryCode)) || cycle?.submissions[0];
  const [selected, setSelected] = useState(first?.countryCode || ''), [ids, setIds] = useState<string[]>([]), [narrative, setNarrative] = useState(''), [message, setMessage] = useState(''), [returning, setReturning] = useState(false);
  const sub = cycle?.submissions.find(s => s.countryCode === selected) || cycle?.submissions[0];
  useEffect(() => { if (sub) { setIds(sub.projectIds); setNarrative(sub.narrative); setMessage(''); } }, [sub?.countryCode, sub?.status, sub?.projectIds.join(','), sub?.narrative]);
  if (!cycle || !sub) return <Blank title="No annual report is open."/>;
  const team = inCountryTeam(data.account, sub.countryCode), coordinator = isCoordinator(data.account, sub.countryCode), admin = isAdministrator(data.account, sub.countryCode), editable = team && cycle.status === 'Open' && !['Endorsed', 'Validated'].includes(sub.status);
  const grants = data.projects.filter(p => p.countryCode === sub.countryCode), covered = grants.filter(p => (editable ? ids : sub.projectIds).includes(p.id)), validated = new Set(view.resultChecks.map(c => c.observationId));
  const indicator = (id: string) => covered.reduce((n, p) => n + p.indicators.filter(i => i.definitionId === id).reduce((m, i) => m + ((latest(i.observations.filter(o => validated.has(o.id)))?.value as number) || 0), 0), 0);
  const paid = covered.reduce((n, p) => n + (toUsd(p.finance.payment, p.currency) || 0), 0), done = cycle.submissions.filter(s => s.status === 'Validated').length;
  const run = async (path: string, body?: unknown) => setMessage(await act(path, body)), dirty = editable && (ids.join(',') !== sub.projectIds.join(',') || narrative !== sub.narrative);
  const count = (status: AnnualSubmission['status'][]) => cycle.submissions.filter(s => status.includes(s.status)).length;
  return <div className="sx-page">
    <div className="sx-head"><div><h2>{cycle.title}</h2><p>{cycle.status === 'Published' ? `Published by ${cycle.publishedByName}, ${date(cycle.publishedAt)}.` : 'Each country selects the grants its report covers and writes a narrative. Figures are taken from validated results and the finance feed.'}</p></div>{cycle.status === 'Open' && <div style={{ display: 'grid', gap: 6, justifyItems: 'end' }}><span className="sx-meta">Submissions due <Due date={cycle.dueAt}/></span>{isAdministrator(data.account) && <Button disabled={done < cycle.submissions.length} title={done < cycle.submissions.length ? `${cycle.submissions.length - done} still to validate` : undefined} onClick={() => void run(`cycles/${cycle.id}/publish`)}>Publish the report</Button>}</div>}</div>
    {cycle.submissions.length > 1 && <Figures items={[{ id: 'n', label: 'Not started', value: count(['Not started']) }, { id: 'p', label: 'In preparation', value: count(['In preparation', 'Returned']), note: count(['Returned']) ? `${count(['Returned'])} returned` : undefined }, { id: 'e', label: 'Endorsed, to validate', value: count(['Endorsed']), tone: count(['Endorsed']) ? 'amber' : '' }, { id: 'v', label: 'Validated', value: `${done} of ${cycle.submissions.length}`, tone: done === cycle.submissions.length ? 'green' : '' }]}/>}
    <div className={cycle.submissions.length > 1 ? 'sx-split-view' : ''}>
      {cycle.submissions.length > 1 && <div className="sx-picker" role="group" aria-label="Country">{cycle.submissions.map(s => <button type="button" key={s.countryCode} aria-pressed={s.countryCode === sub.countryCode} onClick={() => setSelected(s.countryCode)}><strong>{name(s.countryCode)}</strong><Pill>{s.status}</Pill><small>{s.projectIds.length ? `${s.projectIds.length} grants covered` : 'No grants selected yet'}</small></button>)}</div>}
      <div className="sx-panel">
        <header><div><h3>{name(sub.countryCode)}</h3><p>{sub.preparedByName ? `Prepared by ${sub.preparedByName}` : 'Not started'}{sub.endorsedByName ? ` · endorsed by ${sub.endorsedByName}, ${date(sub.endorsedAt)}` : ''}{sub.validatedByName ? ` · validated by ${sub.validatedByName}, ${date(sub.validatedAt)}` : ''}</p></div><div style={{ minWidth: 340 }}><Steps steps={SUB_STEPS} current={stepOf(sub)} returned={sub.status === 'Returned'}/></div></header>
        {sub.status === 'Returned' && sub.returnNote && <Notice tone="warn"><strong>Returned by the programme administrator.</strong> {sub.returnNote}</Notice>}
        <dl className="sx-kv"><div><dt>Grants covered</dt><dd style={{ fontSize: 22 }}>{covered.length}<small style={{ fontWeight: 400, color: 'var(--muted)' }}> of {grants.length}</small></dd></div><div><dt>Approved</dt><dd style={{ fontSize: 22 }}>{money(grantTotalUsd(covered).usd, 'USD')}</dd></div><div><dt>Paid</dt><dd style={{ fontSize: 22 }}>{money(Math.round(paid), 'USD')}</dd></div><div><dt>People reached, validated</dt><dd style={{ fontSize: 22 }}>{number(indicator('IND-PEOPLE'))}</dd></div><div><dt>Hectares, validated</dt><dd style={{ fontSize: 22 }}>{number(indicator('IND-HA'))}</dd></div></dl>
        <h4>Grants the report covers</h4>
        {editable ? <ul className="sx-check">{grants.map(p => <li key={p.id} style={{ gridTemplateColumns: '22px minmax(0,1fr) auto' }}><input type="checkbox" id={`amr-${p.id}`} checked={ids.includes(p.id)} onChange={e => setIds(e.target.checked ? [...ids, p.id] : ids.filter(x => x !== p.id))} style={{ width: 18, height: 18, marginTop: 2 }}/><label htmlFor={`amr-${p.id}`}><strong>{p.title}</strong><small>{p.sourceIds[0]} · ends {date(p.revisedEnd || p.plannedEnd)}</small></label><Pill tone="neutral">{p.status}</Pill></li>)}</ul>
          : covered.length ? <ul className="sx-check">{covered.map(p => <li key={p.id} className="done"><i>✓</i><div><strong><a href={`/core/projects/${encodeURIComponent(p.id)}`} style={{ color: 'inherit' }}>{p.title}</a></strong><small>{p.sourceIds[0]}</small></div><Pill tone="neutral">{p.status}</Pill></li>)}</ul> : <Blank title="No grants selected yet."/>}
        <h4>Country narrative</h4>
        {editable ? <textarea aria-label="Country narrative" value={narrative} onChange={e => setNarrative(e.target.value)} placeholder="What changed in the year, with the grants and results behind it." style={{ minHeight: 150, padding: 12, border: '1px solid #9fb0bf', borderRadius: 8, font: 'inherit', lineHeight: 1.55, resize: 'vertical' }}/> : sub.narrative ? <p className="sx-quote">{sub.narrative}</p> : <Blank title="No narrative yet."/>}
        {message && <Notice tone="warn">{message}</Notice>}
        {cycle.status === 'Open' && <div className="sx-card-actions">
          {editable && <Button variant={dirty ? 'primary' : 'secondary'} disabled={!dirty} onClick={() => void run(`cycles/${cycle.id}/${sub.countryCode}/save`, { projectIds: ids, narrative })}>Save</Button>}
          {['In preparation', 'Returned'].includes(sub.status) && (coordinator ? <Button disabled={dirty} title={dirty ? 'Save first' : undefined} onClick={() => void run(`cycles/${cycle.id}/${sub.countryCode}/endorse`)}>Endorse and submit</Button> : team && <span className="sx-meta">The National Coordinator endorses the submission.</span>)}
          {sub.status === 'Endorsed' && (admin ? <><Button onClick={() => void run(`cycles/${cycle.id}/${sub.countryCode}/validate`)}>Validate</Button><Button variant="secondary" onClick={() => setReturning(true)}>Return to the country</Button></> : <span className="sx-meta">With the programme administrator for validation.</span>)}
          {sub.status === 'Not started' && !team && <span className="sx-meta">The country team has not started.</span>}
        </div>}
      </div>
    </div>
    {returning && <ActionDialog title="Return the submission" submit="Return" onClose={() => setReturning(false)} onSubmit={form => act(`cycles/${cycle.id}/${sub.countryCode}/return`, form)}><label>What the country needs to change<textarea name="note" required maxLength={1000}/></label></ActionDialog>}
  </div>;
}
