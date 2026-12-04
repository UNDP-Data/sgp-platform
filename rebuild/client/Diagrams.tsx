import type { ReactNode } from 'react';
import type { Project, Report } from '../shared/model';
import { activityStage } from '../shared/gms';
import { grantCalendar } from '../shared/calendar';
import { reconcile } from '../shared/finance';
import { date, money } from './ui';
import './diagrams.css';

/**
 * The two diagrams kept in the interface: the grant timeline and the plan, request and payment lanes.
 * Each is drawn from figures the screens already hold, and each mark opens the step behind it.
 * Colours: blue, orange, aqua and yellow carry identity; green, amber and red are kept for state and always come with a word.
 */
const C = { blue: '#257de0', orange: '#f47230', aqua: '#00b894', yellow: '#f2a600', good: '#0aac23', warn: '#fbb315', bad: '#dc3c3d', ink: '#17252f', muted: '#526171', line: '#c2c9d1', grid: '#e7eaee', soft: '#eef2f6' };
const todayIso = () => new Date().toISOString().slice(0, 10);
const day = (iso: string) => Date.parse(`${iso.slice(0, 10)}T00:00:00Z`) / 86400000;
const short = (text: string, n: number) => text.length > n ? `${text.slice(0, n - 1).trimEnd()}…` : text;
function Figure({ title, note, children, className = '' }: { title: string; note?: ReactNode; children: ReactNode; className?: string }) {
  return <figure className={`diagram ${className}`}><figcaption><strong>{title}</strong>{note && <span>{note}</span>}</figcaption>{children}</figure>;
}
const Legend = ({ items }: { items: [string, string, ('dot' | 'bar' | 'dash')?][] }) => <ul className="diagram-legend">{items.map(([label, colour, shape = 'dot']) => <li key={label}><i data-shape={shape} style={{ background: shape === 'dash' ? 'none' : colour, borderColor: colour }}/>{label}</li>)}</ul>;

/* Grant timeline: agreement to closure, with activities, instalments and reports where they fall. */
export function GrantTimeline({ project: p, reports }: { project: Project; reports: Report[] }) {
  const today = todayIso(); const items = grantCalendar(p, reports, today); const end = p.revisedEnd || p.plannedEnd;
  const first = Math.min(day(p.plannedStart), ...items.map(i => day(i.date))), last = Math.max(day(end), day(p.plannedEnd), ...items.map(i => day(i.date))) + 20, span = Math.max(1, last - first);
  const frac = (iso: string) => (day(iso) - first) / span; const x = (iso: string) => `${Math.max(0, Math.min(100, 100 * frac(iso)))}%`; const href = (step: number) => `/core/projects/${p.id}?step=${step}`;
  const years: string[] = []; for (let y = new Date(first * 86400000).getUTCFullYear() + 1; y <= new Date(last * 86400000).getUTCFullYear(); y++) years.push(`${y}-01-01`);
  const marks = items.filter(i => i.kind !== 'activity').sort((a, b) => a.date.localeCompare(b.date)); const stateColour = { done: C.good, due: C.warn, overdue: C.bad, upcoming: C.line } as const;
  // Labels take about a fifth of the width; a mark goes on the first row where its label is clear of the others.
  const lanes: [number, number][][] = []; const lane = marks.map(m => { const at = 100 * (day(m.date) - first) / span; const box: [number, number] = at > 80 ? [at - 21, at + 1] : [at - 1, at + 21]; let n = lanes.findIndex(row => row.every(([a, b]) => box[1] < a || box[0] > b)); if (n < 0) { n = lanes.length; lanes.push([]); } lanes[n].push(box); return n; });
  return <Figure title="Timeline" note={`${date(p.plannedStart)} to ${date(end)}${p.revisedEnd && p.revisedEnd !== p.plannedEnd ? `, extended from ${date(p.plannedEnd)}` : ''}`} className="grant-timeline">
    <div className="tl" style={{ ['--lanes' as string]: Math.max(1, lanes.length) }}>
      {years.map(y => <span className="tl-year" key={y} style={{ left: x(y) }}>{y.slice(0, 4)}</span>)}
      {today >= p.plannedStart && day(today) <= last && <span className="tl-today" style={{ left: x(today) }}><em>Today</em></span>}
      {p.revisedEnd && p.revisedEnd !== p.plannedEnd && <span className="tl-old-end" style={{ left: x(p.plannedEnd) }} title={`Original end ${date(p.plannedEnd)}`}/>}
      <div className="tl-rows">{p.activities.map(a => { const stage = activityStage(a); const late = stage !== 'completed' && a.plannedEnd < today;
        return <a className="tl-row" key={a.id} href={`/core/projects/${p.id}?activity=${a.id}`} title={`${a.title}: ${date(a.plannedStart)} to ${date(a.plannedEnd)}, ${a.progress}%${late ? ', past its end date' : ''}`}>
          <span className="tl-bar" data-late={late || undefined} style={{ left: x(a.plannedStart), width: `${Math.max(1.5, 100 * (day(a.plannedEnd) - day(a.plannedStart)) / span)}%` }}><i style={{ width: `${stage === 'completed' ? 100 : a.progress}%` }}/></span>
          <span className="tl-name" style={frac(a.plannedStart) > 0.55 ? { right: `${100 - 100 * Math.min(1, frac(a.plannedEnd))}%` } : { left: x(a.plannedStart) }}>{short(a.title, 46)}{late ? ' · late' : stage === 'completed' ? ' · completed' : ''}</span></a>; })}</div>
      <div className="tl-marks">{marks.map((m, i) => <a className="tl-mark" key={m.key} data-kind={m.kind} href={href(m.step)} data-flip={frac(m.date) > 0.8 || undefined} style={{ left: x(m.date), top: `${lane[i] * 34}px`, ['--state' as string]: stateColour[m.state], ['--drop' as string]: `${lane[i] * 34}px` }} title={`${m.label}, ${date(m.date)}. ${m.detail}`}><i/><span>{short(m.label, 26)}<small>{date(m.date)}{m.state === 'overdue' ? ' · overdue' : m.state === 'due' ? ' · due' : m.state === 'done' ? ' · done' : ''}</small></span></a>)}</div>
    </div>
    <Legend items={[['Activity, with progress', C.blue, 'bar'], ['Done', C.good], ['Due', C.warn], ['Overdue', C.bad], ['To come', C.line]]}/>
  </Figure>;
}

/* Reconciliation lanes: plan, payment request and feed side by side for each instalment. */
export function ReconciliationLanes({ project: p, reports }: { project: Project; reports: Report[] }) {
  if (!p.instalments.length) return null; const checks = reconcile(p, reports, todayIso());
  let planned = 0; const today = todayIso();
  const rows = [...p.instalments].sort((a, b) => a.dueDate.localeCompare(b.dueDate)).map(instalment => { planned += instalment.amount; const covered = (p.finance.payment || 0) + 0.005 >= planned; const requests = p.paymentRequests.filter(r => r.instalmentId === instalment.id); const request = requests.find(r => r.status === 'Matched') || requests.at(-1);
    const paid = request ? p.finance.transactions.filter(t => request.transactionIds.includes(t.id)) : []; const check = checks.find(c => c.key.endsWith(`:${instalment.id}`)); return { instalment, request, paid, total: paid.reduce((s, t) => s + t.amount, 0), check, covered }; });
  const unlinked = p.paymentRequests.filter(r => !r.instalmentId);
  return <Figure title="Plan, request and payment" note="Each row is an instalment. A broken link is a difference to explain." className="lanes">
    <div className="lane-grid" role="table" aria-label="Instalments against requests and payments"><div className="lane-head" role="row"><span role="columnheader">Planned</span><span/><span role="columnheader">Payment request</span><span/><span role="columnheader">Finance feed</span></div>
      {rows.map(r => <div className="lane-row" role="row" key={r.instalment.id} data-open={r.check?.status === 'Open' || undefined}>
        <div className="lane-box" role="cell" style={{ ['--edge' as string]: C.blue }}><strong>{r.instalment.label}</strong><span>{money(r.instalment.amount, r.instalment.currency)} · due {date(r.instalment.dueDate)}</span></div>
        <i className="lane-link" data-state={r.request ? 'ok' : 'gap'}/>
        {r.request ? <div className="lane-box" role="cell" style={{ ['--edge' as string]: C.orange }}><strong>{r.request.status}</strong><span>{money(r.request.amount, r.request.currency)}{r.request.evidenceIds.length ? ` · ${r.request.evidenceIds.length} document${r.request.evidenceIds.length === 1 ? '' : 's'}` : ' · no documents'}</span></div> : <div className="lane-box none" role="cell">{r.covered ? 'No request on record' : r.instalment.dueDate > today ? 'Not yet due' : 'No request yet'}</div>}
        <i className="lane-link" data-state={r.paid.length ? (Math.abs(r.total - r.instalment.amount) > 0.005 ? 'warn' : 'ok') : r.covered && !r.check ? 'ok' : 'gap'}/>
        {r.paid.length ? <div className="lane-box" role="cell" style={{ ['--edge' as string]: C.aqua }}><strong>{money(r.total, r.instalment.currency)} paid</strong><span>{r.paid.map(t => t.sourceId || t.id).join(', ')}</span></div> : <div className="lane-box none" role="cell">{r.check ? r.check.title.replace(/^.*: /, '').replace(/^./, c => c.toUpperCase()) : r.covered ? 'Paid within the feed total' : r.instalment.dueDate > today ? 'Not yet due' : 'No payment yet'}</div>}
        {r.check && <p className="lane-note" data-status={r.check.status}>{r.check.detail}{r.check.note ? ` Explained: ${r.check.note}` : ''}</p>}
      </div>)}
      {unlinked.map(r => <div className="lane-row" role="row" key={r.id}><div className="lane-box none" role="cell">Not linked to an instalment</div><i className="lane-link" data-state="gap"/><div className="lane-box" role="cell" style={{ ['--edge' as string]: C.orange }}><strong>{r.status}</strong><span>{money(r.amount, r.currency)}</span></div><i className="lane-link" data-state={r.transactionIds.length ? 'ok' : 'gap'}/>{r.transactionIds.length ? <div className="lane-box" role="cell" style={{ ['--edge' as string]: C.aqua }}><strong>{r.transactionIds.length} transaction{r.transactionIds.length === 1 ? '' : 's'}</strong></div> : <div className="lane-box none" role="cell">No payment yet</div>}</div>)}
    </div></Figure>;
}
