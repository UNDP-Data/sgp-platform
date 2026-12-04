import { Fragment, useMemo, useState } from 'react';
import { ArrowRight, ChevronDown, ChevronRight, Plus, Search } from 'lucide-react';
import type { Application, Bootstrap, Call, Project } from '../shared/model';
import { can } from '../shared/policy';
import { currentScorecards, currentStep, grantSteps, openNscSession } from '../shared/gms';
import { APPLICATION_STAGES, GRANT_STATUS_LABEL, GRANT_STATUS_ORDER, applicationStanding, paidShare, type ApplicationStageId, type ApplicationStanding } from '../shared/pipeline';
import { projectDeadlines } from '../shared/project-follow-up';
import { toUsd } from '../shared/finance';
import { openActions } from '../shared/structure';
import { Grants } from './Grants';
import { Badge, date, money } from './ui';
import { Blank, Pill } from './structure-ui';
import { today, type StructureView } from './structure-api';
import type { Who } from './Areas';

type Props = { data: Bootstrap; w: Who; view: StructureView | null; codes?: string[]; search: string; refresh: () => Promise<void> };
type Row = { a: Application; s: ApplicationStanding };
const STAGE_LABEL = Object.fromEntries(APPLICATION_STAGES) as Record<ApplicationStageId, string>;
const usd = (n: number) => `$${Math.round(n).toLocaleString('en-US')}`;
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const scopeHref = (path: string, code: string) => `${path}${path.includes('?') ? '&' : '?'}scope=${encodeURIComponent(`country:${code}`)}`;

function useNames(data: Bootstrap) {
  return useMemo(() => { const countries = new Map(data.projects.map(p => [p.countryCode, p.countryName])), orgs = new Map(data.organizations.map(o => [o.id, o.name])), titles = new Map(data.accounts.map(a => [a.id, a.roleLabel.split(' · ')[0]]));
    return { country: (code: string) => countries.get(code) || code, org: (id: string) => orgs.get(id) || '', label: (id: string) => titles.get(id) }; }, [data]);
}
const StageBar = ({ counts, total, label }: { counts: Record<ApplicationStageId, number>; total: number; label: string }) => <div className="sx-stack pl-stack" role="img" aria-label={`${label}: ${APPLICATION_STAGES.map(([id, name]) => `${name} ${counts[id]}`).join(', ')}`}>{total ? APPLICATION_STAGES.filter(([id]) => counts[id] > 0).map(([id, name]) => <i key={id} className={`st-${id}`} style={{ flexGrow: counts[id] }} title={`${name}: ${counts[id]}`}/>) : <i className="st-none" style={{ flexGrow: 1 }}/>}</div>;
const countStages = (rows: Row[]) => Object.fromEntries(APPLICATION_STAGES.map(([id]) => [id, rows.filter(r => r.s.stage === id).length])) as Record<ApplicationStageId, number>;

/* ---------------------------------------------------------------- Applications ---------------------------------------------------------------- */

/** Applications as each user type works with them: the applicant's own list, a reviewer's queue, the committee's docket, a country's calls, or countries side by side. */
export function ApplicationsHome({ data, w, codes, search, refresh }: Props) {
  const names = useNames(data), me = data.account.id;
  const rows: Row[] = useMemo(() => data.applications.filter(a => !codes?.length || codes.includes(a.countryCode)).map(a => ({ a, s: applicationStanding(a, names.label) })), [data.applications, codes?.join(), names]);
  if (w.grantee) return <Grants data={data} refresh={refresh} search={search} mode="applications" embedded/>;
  if (w.reviewer && !w.country) return <ReviewQueue rows={rows.filter(r => r.a.reviewerIds.includes(me))} data={data} names={names}/>;
  if (w.committee && !w.programme) return <CommitteeDocket rows={rows} data={data} names={names}/>;
  const countries = [...new Set([...rows.map(r => r.a.countryCode), ...data.calls.filter(c => !codes?.length || codes.includes(c.countryCode)).map(c => c.countryCode)])].sort((x, y) => names.country(x).localeCompare(names.country(y)));
  const canApply = can(data.account, 'application.edit');
  const actions = canApply && <a className="button primary" href="/core/applications?new=1"><Plus size={16}/>New application</a>;
  if (countries.length <= 1) return <CountryCalls data={data} rows={rows} code={countries[0]} names={names} actions={actions} heading/>;
  return <CountryRollup data={data} rows={rows} countries={countries} names={names} actions={actions}/>;
}

function StageStrip({ counts, stage, onStage }: { counts: Record<ApplicationStageId, number>; stage: ApplicationStageId | ''; onStage: (s: ApplicationStageId | '') => void }) {
  return <ol className="pl-strip" aria-label="Applications by stage">{APPLICATION_STAGES.map(([id, label]) => <li key={id} className={id === 'closed' ? 'is-aside' : ''}><button type="button" className={`pl-stage st-${id}`} aria-pressed={stage === id} disabled={!counts[id]} onClick={() => onStage(stage === id ? '' : id)}><strong>{counts[id]}</strong><span>{label}</span></button></li>)}</ol>;
}

function ApplicationTable({ rows, names, mine, showCountry }: { rows: Row[]; names: ReturnType<typeof useNames>; mine: (r: Row) => boolean; showCountry?: boolean }) {
  const order = APPLICATION_STAGES.map(s => s[0]), sorted = [...rows].sort((x, y) => order.indexOf(x.s.stage) - order.indexOf(y.s.stage) || Number(mine(y)) - Number(mine(x)) || x.a.updatedAt.localeCompare(y.a.updatedAt));
  return <div className="table-wrap pl-table-wrap"><table className="pl-table is-fixed"><colgroup><col style={{ width: '36%' }}/><col style={{ width: '18%' }}/><col style={{ width: '24%' }}/><col style={{ width: '11%' }}/><col style={{ width: '11%' }}/></colgroup><thead><tr><th scope="col">Application</th><th scope="col">Stage</th><th scope="col">Next step</th><th scope="col" className="num">Requested</th><th scope="col">Received</th></tr></thead>
    <tbody>{sorted.map(r => <tr key={r.a.id} data-grant-case={`application:${r.a.id}`} className={mine(r) ? 'is-mine' : ''}>
      <th scope="row"><a href={`/core/applications/${encodeURIComponent(r.a.id)}`}>{r.a.title}</a><small>{names.org(r.a.organizationId)}{showCountry ? ` · ${names.country(r.a.countryCode)}` : ''}</small></th>
      <td><span className={`pl-dot st-${r.s.stage}`}/>{STAGE_LABEL[r.s.stage]}</td>
      <td>{r.s.next}{r.s.waitingOn && <small>{mine(r) ? <b className="pl-yours">Waiting on you</b> : `Waiting on the ${r.s.waitingOn === 'NSC chair' ? 'NSC chair' : r.s.waitingOn.toLowerCase()}`}</small>}</td>
      <td className="num">{money(r.a.requestedAmount, r.a.currency)}</td><td className="pl-when">{received(r.a) ? date(received(r.a)) : <span className="muted">Not yet</span>}</td></tr>)}</tbody></table></div>;
}

/** A call with its applications. A closed call with nothing left to do folds away so the open round leads the page. */
function CallSection({ label, head, settled, children }: { label: string; head: React.ReactNode; settled: boolean; children: React.ReactNode }) {
  return settled ? <details className="pl-call is-settled" aria-label={label}><summary>{head}</summary>{children}</details> : <section className="pl-call" aria-label={label}><header>{head}</header>{children}</section>;
}
const isSettled = (call: { status: string } | undefined, rows: Row[]) => (!call || call.status === 'Closed') && rows.every(r => r.s.stage === 'closed' || (r.s.stage === 'approved' && !r.s.waitingOn));
const received = (a: Application) => a.submittedVersions.at(-1)?.at;

/** One country: its calls, each with a pipeline of the applications it received. */
function CountryCalls({ data, rows, code, names, actions, heading, nested }: { data: Bootstrap; rows: Row[]; code?: string; names: ReturnType<typeof useNames>; actions?: React.ReactNode; heading?: boolean; nested?: boolean }) {
  const [stage, setStage] = useState<ApplicationStageId | ''>(''), [q, setQ] = useState('');
  const team = !!code && (data.account.assignments.some(a => a.active && a.role === 'programme-editor' && (a.scope.countryCodes || []).includes(code)));
  const mine = (r: Row) => team && r.s.waitingOn === 'Country team';
  const calls = data.calls.filter(c => c.countryCode === code).sort((x, y) => Number(y.status === 'Open') - Number(x.status === 'Open') || y.closesAt.localeCompare(x.closesAt));
  const groups: { call?: Call; rows: Row[] }[] = [...calls.map(call => ({ call, rows: rows.filter(r => r.a.callId === call.id) })), { call: undefined, rows: rows.filter(r => !calls.some(c => c.id === r.a.callId)) }].filter(g => g.call || g.rows.length);
  const match = (r: Row) => (!stage || r.s.stage === stage) && (!q.trim() || `${r.a.title} ${names.org(r.a.organizationId)} ${r.a.id}`.toLowerCase().includes(q.trim().toLowerCase()));
  const waiting = rows.filter(mine).length;
  return <div className={`pl${nested ? ' is-nested' : ''}`}>
    {heading && <div className="sx-head"><div><h2>Applications by call</h2><p>{team ? waiting ? `${plural(waiting, 'application')} ${waiting === 1 ? 'is' : 'are'} waiting on the country team.` : 'Nothing is waiting on the country team.' : `${plural(rows.length, 'application')} in ${code ? names.country(code) : 'this country'}.`} Choose a stage to see only its applications.</p></div>{actions}</div>}
    <div className="pl-tools"><StageStrip counts={countStages(rows)} stage={stage} onStage={setStage}/>{rows.length > 6 && <div className="search-box pl-find"><Search size={16}/><input aria-label="Find an application" placeholder="Find an application" value={q} onChange={e => setQ(e.target.value)}/></div>}</div>
    {groups.map(({ call, rows: all }) => { const shown = all.filter(match), settled = isSettled(call, all) && all.length > 0 && !stage && !q.trim(); return <CallSection key={call?.id || 'earlier'} label={call?.title || 'Earlier calls'} settled={settled}
      head={<><div><h3>{call?.title || 'Earlier calls'}</h3>{call && <p><Pill tone={call.status === 'Open' ? 'green' : call.status === 'Draft' ? 'amber' : 'neutral'}>{call.status === 'Open' ? `Open until ${date(call.closesAt)}` : call.status === 'Draft' ? 'Draft, not yet open' : `Closed ${date(call.closesAt)}`}</Pill><span>Up to {money(call.maximumAmount, call.currency)}</span><span>{settled ? `${plural(all.filter(r => r.s.stage === 'approved').length, 'grant')} awarded from ${plural(all.length, 'application')}` : plural(all.length, 'application')}</span></p>}</div><StageBar counts={countStages(all)} total={all.length} label={call?.title || 'Earlier calls'}/></>}>
      {shown.length ? <ApplicationTable rows={shown} names={names} mine={mine}/> : <p className="pl-empty">{all.length ? 'No application at this stage.' : call?.status === 'Draft' ? 'The call has not opened.' : 'No application yet.'}</p>}
    </CallSection>; })}
    {!groups.length && <Blank title="No call or application yet.">Publish a funding call to receive applications.</Blank>}
  </div>;
}

/** Several countries: one row each, opening to that country's calls. */
function CountryRollup({ data, rows, countries, names, actions }: { data: Bootstrap; rows: Row[]; countries: string[]; names: ReturnType<typeof useNames>; actions?: React.ReactNode }) {
  const [open, setOpen] = useState<string>(''), [q, setQ] = useState(''), totals = countStages(rows), max = Math.max(1, ...countries.map(c => rows.filter(r => r.a.countryCode === c).length)), found = q.trim() ? rows.filter(r => `${r.a.title} ${names.org(r.a.organizationId)} ${r.a.id}`.toLowerCase().includes(q.trim().toLowerCase())) : [];
  return <div className="pl">
    <div className="sx-head"><div><h2>Applications by country</h2><p>{plural(rows.length, 'application')} across {countries.length} countries. Open a country to see its calls and the applications in each.</p></div>{actions}</div>
    <ol className="pl-strip is-static" aria-label="All applications by stage">{APPLICATION_STAGES.map(([id, label]) => <li key={id} className={id === 'closed' ? 'is-aside' : ''}><div className={`pl-stage st-${id}`}><strong>{totals[id]}</strong><span>{label}</span></div></li>)}</ol>
    <div className="pl-tools"><ul className="sx-stack-legend pl-legend">{APPLICATION_STAGES.map(([id, label]) => <li key={id}><i className={`st-${id}`}/>{label}</li>)}</ul><div className="search-box pl-find"><Search size={16}/><input aria-label="Find an application" placeholder="Title, organisation or reference" value={q} onChange={e => setQ(e.target.value)}/></div></div>
    {q.trim() ? found.length ? <div className="pl-found"><ApplicationTable rows={found} names={names} mine={() => false} showCountry/></div> : <p className="pl-empty">No application matches.</p> : <div className="table-wrap pl-table-wrap"><table className="pl-table pl-countries"><thead><tr><th scope="col">Country</th><th scope="col">Open call</th><th scope="col">Applications by stage</th><th scope="col" className="num">In review</th><th scope="col" className="num">Approved</th><th scope="col" className="num">All</th></tr></thead>
      {countries.map(code => { const mineRows = rows.filter(r => r.a.countryCode === code), counts = countStages(mineRows), call = data.calls.filter(c => c.countryCode === code && c.status === 'Open').sort((x, y) => x.closesAt.localeCompare(y.closesAt))[0], isOpen = open === code;
        return <tbody key={code}><tr className={`pl-country${isOpen ? ' is-open' : ''}`}>
          <th scope="row"><button type="button" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? '' : code)}>{isOpen ? <ChevronDown size={17}/> : <ChevronRight size={17}/>}{names.country(code)}</button></th>
          <td>{call ? <>{call.title}<small>Closes {date(call.closesAt)}</small></> : <span className="muted">No call open</span>}</td>
          <td><div className="pl-track"><div style={{ width: `${100 * mineRows.length / max}%` }}><StageBar counts={counts} total={mineRows.length} label={names.country(code)}/></div></div></td>
          <td className="num">{counts.screening + counts.review + counts.decision}</td><td className="num">{counts.approved}</td><td className="num">{mineRows.length}</td></tr>
          {isOpen && <tr className="pl-inner"><td colSpan={6}><CountryCalls data={data} rows={mineRows} code={code} names={names} nested/></td></tr>}</tbody>; })}</table></div>}
  </div>;
}

/** The technical reviewer: what is assigned, and whether the assessment is filed. */
function ReviewQueue({ rows, data, names }: { rows: Row[]; data: Bootstrap; names: ReturnType<typeof useNames> }) {
  const me = data.account.id, card = (a: Application) => currentScorecards(a).find(c => c.reviewerId === me), open = (r: Row) => ['Submitted', 'In review'].includes(r.a.status) && !card(r.a);
  const waiting = rows.filter(open), done = rows.filter(r => !open(r));
  const list = (items: Row[]) => <div className="table-wrap pl-table-wrap"><table className="pl-table"><thead><tr><th scope="col">Application</th><th scope="col">Call</th><th scope="col" className="num">Requested</th><th scope="col">Your assessment</th><th scope="col"><span className="sr-only">Open</span></th></tr></thead>
    <tbody>{items.map(r => { const mine = card(r.a), call = data.calls.find(c => c.id === r.a.callId); return <tr key={r.a.id} data-grant-case={`application:${r.a.id}`} className={open(r) ? 'is-mine' : ''}>
      <th scope="row"><a href={`/core/applications/${encodeURIComponent(r.a.id)}`}>{r.a.title}</a><small>{names.org(r.a.organizationId)}</small></th><td>{call?.title || r.a.callSnapshot?.title || '—'}</td><td className="num">{money(r.a.requestedAmount, r.a.currency)}</td>
      <td>{mine ? <>{mine.recommendation}{mine.score != null && `, ${mine.score} of 100`}<small>Filed {date(mine.at)}</small></> : open(r) ? <b className="pl-yours">To file</b> : <span className="muted">{STAGE_LABEL[r.s.stage]}</span>}</td>
      <td className="pl-go"><a className="button secondary" href={`/core/applications/${encodeURIComponent(r.a.id)}`}>{open(r) ? 'Review' : 'Open'}<ArrowRight size={15}/></a></td></tr>; })}</tbody></table></div>;
  return <div className="pl">
    <div className="sx-head"><div><h2>Assigned to you</h2><p>{waiting.length ? `${plural(waiting.length, 'application')} ${waiting.length === 1 ? 'is' : 'are'} waiting for your assessment.` : 'No assessment is waiting.'} Your assessment advises the committee.</p></div></div>
    <section className="pl-call" aria-label="Waiting for your assessment"><header><div><h3>Waiting for your assessment</h3></div><span className="pl-count">{waiting.length}</span></header>{waiting.length ? list(waiting) : <p className="pl-empty">Nothing is waiting.</p>}</section>
    {done.length > 0 && <section className="pl-call" aria-label="Assessed or decided"><header><div><h3>Assessed or decided</h3></div><span className="pl-count">{done.length}</span></header>{list(done)}</section>}
  </div>;
}

/** The committee: what is before it, grouped by call and by what each application needs from the member. */
function CommitteeDocket({ rows, data, names }: { rows: Row[]; data: Bootstrap; names: ReturnType<typeof useNames> }) {
  const me = data.account.id, chair = /chair/i.test(data.account.title || '');
  const before = rows.filter(r => !['draft', 'screening'].includes(r.s.stage) && r.a.status !== 'Withdrawn'), early = rows.filter(r => ['draft', 'screening'].includes(r.s.stage)).length;
  const card = (a: Application) => currentScorecards(a).find(c => c.reviewerId === me);
  const bucket = (r: Row) => openNscSession(r.a) ? (openNscSession(r.a)!.chairId === me ? 'confirm' : 'chair') : r.s.stage === 'review' && r.a.reviewerIds.includes(me) && !card(r.a) ? 'score' : r.s.stage === 'review' || r.s.stage === 'decision' ? 'session' : 'decided';
  const BUCKETS = [['confirm', 'Decisions for you to confirm'], ['score', 'For you to score'], ['session', 'Scored, waiting for the session'], ['chair', 'Minuted, waiting for the chair'], ['decided', 'Decided']] as const;
  const calls = [...new Set(before.map(r => r.a.callId))].map(id => data.calls.find(c => c.id === id) || { id, title: before.find(r => r.a.callId === id)?.a.callSnapshot?.title || 'Earlier call', status: 'Closed' as const, closesAt: '' }).sort((x, y) => Number(y.status === 'Open') - Number(x.status === 'Open'));
  const todo = before.filter(r => ['confirm', 'score'].includes(bucket(r))).length;
  return <div className="pl">
    <div className="sx-head"><div><h2>Before the committee</h2><p>{todo ? `${plural(todo, 'application')} ${todo === 1 ? 'needs' : 'need'} something from you.` : 'Nothing needs your attention.'}{early ? ` ${plural(early, 'more application')} ${early === 1 ? 'is' : 'are'} still being written or screened.` : ''}</p></div></div>
    {calls.map(call => { const mineRows = before.filter(r => r.a.callId === call.id), settled = mineRows.every(r => bucket(r) === 'decided') && call.status !== 'Open'; return <CallSection key={call.id} label={call.title} settled={settled}
      head={<div><h3>{call.title}</h3><p>{call.status === 'Open' && call.closesAt ? <Pill tone="green">{`Open until ${date(call.closesAt)}`}</Pill> : <Pill tone="neutral">{call.closesAt ? `Closed ${date(call.closesAt)}` : 'Closed'}</Pill>}<span>{settled ? `${plural(mineRows.length, 'application')} decided` : `${plural(mineRows.length, 'application')} before the committee`}</span></p></div>}>
      <div className="table-wrap pl-table-wrap"><table className="pl-table is-fixed"><colgroup><col style={{ width: '38%' }}/><col style={{ width: '12%' }}/><col style={{ width: '16%' }}/><col style={{ width: '18%' }}/><col style={{ width: '16%' }}/></colgroup><thead><tr><th scope="col">Application</th><th scope="col" className="num">Requested</th><th scope="col">Your scorecard</th><th scope="col">Committee</th><th scope="col">Outcome</th></tr></thead>
        {BUCKETS.map(([id, label]) => { const items = mineRows.filter(r => bucket(r) === id); return items.length ? <tbody key={id}><tr className="pl-group"><th colSpan={5} scope="rowgroup">{label}<span>{items.length}</span></th></tr>
          {items.map(r => { const mine = card(r.a), session = openNscSession(r.a) || r.a.nscSessions?.at(-1); return <tr key={r.a.id} data-grant-case={`application:${r.a.id}`} className={id === 'confirm' || id === 'score' ? 'is-mine' : ''}>
            <th scope="row"><a href={`/core/applications/${encodeURIComponent(r.a.id)}`}>{r.a.title}</a><small>{names.org(r.a.organizationId)}</small></th><td className="num">{money(r.a.requestedAmount, r.a.currency)}</td>
            <td>{mine ? <>{mine.score != null ? `${mine.score} of 100` : mine.recommendation}<small>{mine.recommendation}</small></> : r.a.reviewerIds.includes(me) && id === 'score' ? <b className="pl-yours">To file</b> : <span className="muted">—</span>}</td>
            <td>{id === 'decided' ? session ? <>{`Session of ${date(session.date)}`}{session.averageScore != null && <small>Average {session.averageScore}</small>}</> : <span className="muted">—</span> : <>{r.s.panel ? `${r.s.filed} of ${r.s.panel} filed` : '—'}{session?.averageScore != null && <small>Average {session.averageScore}</small>}</>}</td>
            <td>{id === 'confirm' ? <b className="pl-yours">{chair ? 'Confirm the decision' : 'To confirm'}</b> : id === 'chair' ? `${session?.outcome}, to be confirmed` : id === 'decided' ? <Badge>{r.a.status === 'Unsuccessful' ? 'Not funded' : r.a.status}</Badge> : <span className="muted">Not yet decided</span>}</td></tr>; })}</tbody> : null; })}</table></div>
    </CallSection>; })}
    {!calls.length && <Blank title="No application is before the committee.">Applications appear here once screening is complete.</Blank>}
  </div>;
}

/* ---------------------------------------------------------------- Grants ---------------------------------------------------------------- */

type Signals = { late: number; risks: number; serious: boolean; followUp: number };
function useSignals(data: Bootstrap, view: StructureView | null) {
  return useMemo(() => { const now = today(), late = new Map<string, number>(); for (const d of projectDeadlines(data.projects, data.accounts, now)) if (d.date < now && d.label !== 'Reconciliation') late.set(d.project.id, (late.get(d.project.id) || 0) + 1);
    return (p: Project): Signals => { const risks = view?.risks.filter(r => r.projectId === p.id && r.status === 'Open') || []; return { late: late.get(p.id) || 0, risks: risks.length, serious: risks.some(r => r.severity === 'High'), followUp: (view?.visits || []).filter(v => v.projectId === p.id).reduce((n, v) => n + openActions(v).length, 0) }; }; }, [data.projects, data.accounts, view]);
}
const StatusBar = ({ projects, label }: { projects: Project[]; label: string }) => <div className="sx-stack pl-stack" role="img" aria-label={`${label}: ${GRANT_STATUS_ORDER.map(s => `${GRANT_STATUS_LABEL[s]} ${projects.filter(p => p.status === s).length}`).join(', ')}`}>{GRANT_STATUS_ORDER.filter(s => projects.some(p => p.status === s)).map(s => <i key={s} className={`gs-${s.replace(' ', '-').toLowerCase()}`} style={{ flexGrow: projects.filter(p => p.status === s).length }} title={`${GRANT_STATUS_LABEL[s]}: ${projects.filter(p => p.status === s).length}`}/>)}</div>;
const Meter = ({ share }: { share: number | null }) => share == null ? <span className="muted">—</span> : <span className="pl-meter"><i><b style={{ width: `${Math.round(share * 100)}%` }}/></i>{Math.round(share * 100)}%</span>;
const paidOf = (projects: Project[]) => { let grant = 0, paid = 0; for (const p of projects) { const g = toUsd(p.grantAmount, p.currency), d = toUsd(p.finance.payment, p.currency); if (g) { grant += g; paid += Math.min(g, d || 0); } } return { grant, share: grant ? paid / grant : null }; };

/** Grants as each user type works with them: the grantee's own, a reviewer's assignments, a country's grants by status, or countries side by side. */
export function GrantsHome({ data, w, view, codes, search, refresh }: Props) {
  const names = useNames(data), signals = useSignals(data, view), projects = data.projects.filter(p => !codes?.length || codes.includes(p.countryCode));
  // The grantee and the content editor browse grants as cards: one has a handful of their own, the other is looking for material and has no finance figures.
  if (w.grantee || (w.content && !w.programme)) return <Grants data={data} refresh={refresh} search={search} mode="grants" embedded/>;
  const canRegister = data.organizations.some(o => !o.mergedInto && can(data.account, 'project.create', o)), actions = canRegister && <a className="button secondary" href="/core/projects?create=1"><Plus size={16}/>Register grant</a>;
  if (w.reviewer && !w.country) return <div className="pl"><div className="sx-head"><div><h2>Grants you review</h2><p>Activity reports on these grants come to you to accept or return.</p></div></div><GrantTable data={data} projects={projects} names={names} signals={signals} reviewer/></div>;
  const countries = [...new Set(projects.map(p => p.countryCode))].sort((x, y) => names.country(x).localeCompare(names.country(y)));
  if (countries.length <= 1) { const attention = projects.filter(p => { const s = signals(p); return s.late || s.risks || s.followUp; }).length;
    return <div className="pl"><div className="sx-head"><div><h2>Grants by status</h2><p>{plural(projects.length, 'grant')}{countries[0] ? ` in ${names.country(countries[0])}` : ''}. {attention ? `${attention} ${attention === 1 ? 'needs' : 'need'} attention.` : 'None needs attention.'}</p></div>{actions}</div><GrantTable data={data} projects={projects} names={names} signals={signals}/></div>; }
  return <GrantRollup data={data} projects={projects} countries={countries} names={names} signals={signals} actions={actions}/>;
}

function GrantTable({ data, projects, names, signals, reviewer, nested, query }: { data: Bootstrap; projects: Project[]; names: ReturnType<typeof useNames>; signals: (p: Project) => Signals; reviewer?: boolean; nested?: boolean; query?: string }) {
  const [status, setStatus] = useState<Project['status'] | ''>(''), [own, setQ] = useState(''), q = query ?? own;
  const match = (p: Project) => (!status || p.status === status) && (!q.trim() || `${p.title} ${names.org(p.organizationId)} ${p.sourceIds.join(' ')} ${p.id}`.toLowerCase().includes(q.trim().toLowerCase()));
  const shown = projects.filter(match);
  return <div className={`pl-grants${nested ? ' is-nested' : ''}`}>
    <div className="pl-tools"><div className="sx-filter" role="group" aria-label="Grant status"><button type="button" className="sx-chip" aria-pressed={!status} onClick={() => setStatus('')}>All <b>{projects.length}</b></button>{GRANT_STATUS_ORDER.filter(s => projects.some(p => p.status === s)).map(s => <button type="button" key={s} className="sx-chip" aria-pressed={status === s} onClick={() => setStatus(status === s ? '' : s)}><i className={`pl-dot gs-${s.replace(' ', '-').toLowerCase()}`}/>{GRANT_STATUS_LABEL[s]} <b>{projects.filter(p => p.status === s).length}</b></button>)}</div>
      {query === undefined && !nested && <div className="search-box pl-find"><Search size={16}/><input aria-label="Search grants" placeholder="Title, grantee or grant number" value={q} onChange={e => setQ(e.target.value)}/></div>}</div>
    {shown.length ? <div className="table-wrap pl-table-wrap"><table className="pl-table"><thead><tr><th scope="col">Grant</th><th scope="col">Step</th><th scope="col" className="num">Amount</th><th scope="col">Paid</th><th scope="col">Ends</th><th scope="col">{reviewer ? 'Waiting for you' : 'Needs attention'}</th></tr></thead>
      {GRANT_STATUS_ORDER.map(group => { const items = shown.filter(p => p.status === group).sort((x, y) => (x.revisedEnd || x.plannedEnd).localeCompare(y.revisedEnd || y.plannedEnd)); return items.length ? <tbody key={group}><tr className="pl-group"><th colSpan={6} scope="rowgroup"><i className={`pl-dot gs-${group.replace(' ', '-').toLowerCase()}`}/>{GRANT_STATUS_LABEL[group]}<span>{items.length}</span></th></tr>
        {items.map(p => { const application = data.applications.find(a => a.id === p.applicationId), steps = grantSteps({ application, project: p, reports: data.reports }), now = currentStep(steps), s = signals(p), submitted = p.activities.filter(a => a.status === 'Submitted').length;
          return <tr key={p.id} data-grant-case={`project:${p.id}`}>
            <th scope="row"><a className="grant-title" href={`/core/projects/${encodeURIComponent(p.id)}`}>{p.title}</a><small>{p.sourceIds[0] || p.id} · {names.org(p.organizationId)}{query !== undefined ? ` · ${names.country(p.countryCode)}` : ''}</small></th>
            <td><span className="pl-rail" aria-hidden="true">{steps.map(step => <b key={step.n} data-on={step.state}/>)}</span><small>{now} of 7 · {steps[now - 1].short}</small></td>
            <td className="num">{money(p.grantAmount, p.currency)}</td><td><Meter share={paidShare(p)}/></td><td className="pl-when">{date(p.revisedEnd || p.plannedEnd)}</td>
            <td className="pl-signals">{reviewer ? submitted ? <b className="pl-yours">{plural(submitted, 'activity report')}</b> : <span className="muted">Nothing</span> : <>{s.late > 0 && <Pill tone="red">{`${s.late} late`}</Pill>}{s.risks > 0 && <Pill tone={s.serious ? 'red' : 'amber'}>{`${plural(s.risks, 'risk')} open`}</Pill>}{s.followUp > 0 && <Pill tone="blue">{`${s.followUp} follow-up`}</Pill>}{!s.late && !s.risks && !s.followUp && <span className="muted">—</span>}</>}</td></tr>; })}</tbody> : null; })}</table></div> : <p className="pl-empty">No grant matches.</p>}
  </div>;
}

function GrantRollup({ data, projects, countries, names, signals, actions }: { data: Bootstrap; projects: Project[]; countries: string[]; names: ReturnType<typeof useNames>; signals: (p: Project) => Signals; actions?: React.ReactNode }) {
  const [open, setOpen] = useState(''), [q, setQ] = useState(''), max = Math.max(1, ...countries.map(c => projects.filter(p => p.countryCode === c).length)), all = paidOf(projects);
  return <div className="pl">
    <div className="sx-head"><div><h2>Grants by country</h2><p>{plural(projects.length, 'grant')} across {countries.length} countries, {usd(all.grant)} approved. Open a country to see its grants.</p></div>{actions}</div>
    <div className="pl-tools"><ul className="sx-stack-legend pl-legend">{GRANT_STATUS_ORDER.map(s => <li key={s}><i className={`gs-${s.replace(' ', '-').toLowerCase()}`}/>{GRANT_STATUS_LABEL[s]}</li>)}</ul><div className="search-box pl-find"><Search size={16}/><input aria-label="Search grants" placeholder="Title, grantee or grant number" value={q} onChange={e => setQ(e.target.value)}/></div></div>
    {q.trim() ? <GrantTable data={data} projects={projects} names={names} signals={signals} query={q}/> : <div className="table-wrap pl-table-wrap"><table className="pl-table pl-countries"><thead><tr><th scope="col">Country</th><th scope="col">Grants by status</th><th scope="col" className="num">Approved</th><th scope="col">Paid</th><th scope="col" className="num">Late items</th><th scope="col" className="num">Open risks</th><th scope="col" className="num">Grants</th></tr></thead>
      {countries.map(code => { const mine = projects.filter(p => p.countryCode === code), totals = paidOf(mine), sig = mine.map(signals), isOpen = open === code, late = sig.reduce((n, s) => n + s.late, 0), risks = sig.reduce((n, s) => n + s.risks, 0);
        return <tbody key={code}><tr className={`pl-country${isOpen ? ' is-open' : ''}`}>
          <th scope="row"><button type="button" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? '' : code)}>{isOpen ? <ChevronDown size={17}/> : <ChevronRight size={17}/>}{names.country(code)}</button></th>
          <td><div className="pl-track"><div style={{ width: `${100 * mine.length / max}%` }}><StatusBar projects={mine} label={names.country(code)}/></div></div></td>
          <td className="num">{usd(totals.grant)}</td><td><Meter share={totals.share}/></td><td className="num">{late ? <b className="pl-late">{late}</b> : '0'}</td><td className="num">{risks ? <b className={sig.some(s => s.serious) ? 'pl-late' : ''}>{risks}</b> : '0'}</td><td className="num">{mine.length}</td></tr>
          {isOpen && <tr className="pl-inner"><td colSpan={7}><GrantTable data={data} projects={mine} names={names} signals={signals} nested/></td></tr>}</tbody>; })}</table></div>}
  </div>;
}
