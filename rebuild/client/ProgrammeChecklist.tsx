import { Check, ArrowUpRight } from 'lucide-react';
import type { Bootstrap } from '../shared/model';
import { date } from './ui';
import { today, type StructureView } from './structure-api';

type State = 'done' | 'progress' | 'todo';
type Item = { key: string; label: string; state: State; text: string; detail: string; href: string };
const STATE_WORD: Record<State, string> = { done: 'In place', progress: 'Under way', todo: 'To do' };

/** What a country programme needs in place to run a grant cycle, read from the records already held. */
export function programmeChecks(data: Bootstrap, view: StructureView, code: string): Item[] {
  const now = today(), year = Number(now.slice(0, 4)), scope = `scope=${encodeURIComponent(`country:${code}`)}`;
  const strategies = data.strategies.filter(s => s.countryCode === code), strategy = strategies.filter(s => !strategies.some(o => o.supersedesId === s.id)).sort((a, b) => b.version - a.version)[0];
  const ends = strategy ? Number((strategy.period.match(/(\d{4})\s*$/) || [])[1] || 0) : 0;
  const committee = data.people.filter(p => p.countryCode === code && /steering|committee/i.test(p.committee)), sitting = committee.filter(p => !p.termEnd || p.termEnd >= now), ended = committee.length - sitting.length;
  const calls = data.calls.filter(c => c.countryCode === code), open = calls.filter(c => c.status === 'Open').sort((a, b) => a.closesAt.localeCompare(b.closesAt))[0], draft = calls.find(c => c.status === 'Draft');
  const organisations = data.organizations.filter(o => o.countryCode === code && !o.mergedInto);
  const plan = view.workPlans.filter(p => p.countryCode === code).sort((a, b) => b.year - a.year)[0];
  const cycle = [...view.cycles].sort((a, b) => b.year - a.year)[0], submission = cycle?.submissions.find(s => s.countryCode === code);
  return [
    { key: 'strategy', label: 'Country strategy', state: !strategy ? 'todo' : ends >= year ? 'done' : 'progress', text: !strategy ? 'None on record' : ends >= year ? `In force, ${strategy.period}` : `Ended ${ends}`, detail: strategy ? `Version ${strategy.version}, ${strategy.priorities.length} priorities` : 'Add the strategy the committee works to', href: `/core/programme?view=strategies&${scope}` },
    { key: 'committee', label: 'Steering committee', state: sitting.length ? 'done' : 'todo', text: sitting.length ? `${sitting.length} sitting ${sitting.length === 1 ? 'member' : 'members'}` : 'No sitting member', detail: ended ? `${ended} ${ended === 1 ? 'term has' : 'terms have'} ended` : 'Terms and declarations under People', href: `/core/programme?view=people&${scope}` },
    { key: 'call', label: 'Funding call', state: open ? 'done' : draft ? 'progress' : 'todo', text: open ? `Open until ${date(open.closesAt)}` : draft ? 'Next call in draft' : 'No call open', detail: open ? open.title : draft ? draft.title : 'Publish a call to receive applications', href: `/core/applications?view=calls&${scope}` },
    { key: 'organisations', label: 'Organisations', state: organisations.length ? 'done' : 'todo', text: organisations.length ? `${organisations.length} on record` : 'None on record', detail: 'Grantees and applicants', href: `/core/programme?view=organizations&${scope}` },
    { key: 'work-plan', label: plan ? `Work plan ${plan.year}` : 'Annual work plan', state: !plan ? 'todo' : plan.status === 'Approved' ? 'done' : 'progress', text: !plan ? 'Not started' : plan.status === 'Approved' ? 'Approved' : plan.status === 'Submitted' ? 'With CPMT for approval' : 'Draft', detail: plan?.status === 'Approved' && plan.approvedByName ? `Approved by ${plan.approvedByName}` : plan ? `Prepared by ${plan.preparedByName}` : 'The operating budget for the year', href: `/core/finance?view=work-plan&${scope}` },
    { key: 'annual', label: cycle ? `Annual report ${cycle.year}` : 'Annual report', state: !submission || submission.status === 'Not started' ? 'todo' : submission.status === 'Validated' ? 'done' : 'progress', text: !submission || submission.status === 'Not started' ? 'Not started' : submission.status === 'Validated' ? 'Validated' : submission.status === 'Endorsed' ? 'With CPMT for validation' : submission.status === 'Returned' ? 'Returned for changes' : 'In preparation', detail: cycle ? `Due ${date(cycle.dueAt)}` : 'No reporting round is open', href: `/core/reporting?view=annual&${scope}` }
  ];
}

const Mark = ({ state }: { state: State }) => <i className={`pc-mark is-${state}`} aria-hidden="true">{state === 'done' && <Check size={13} strokeWidth={3}/>}</i>;

/** One country: six tiles. Several countries: a grid of countries against the same six checks. */
export function ProgrammeChecklist({ data, view, codes }: { data: Bootstrap; view: StructureView; codes: string[] }) {
  const names = new Map(data.projects.map(p => [p.countryCode, p.countryName])), rows = codes.filter(code => names.has(code) || data.strategies.some(s => s.countryCode === code)).map(code => ({ code, name: names.get(code) || code, items: programmeChecks(data, view, code) })).sort((a, b) => a.name.localeCompare(b.name));
  if (!rows.length) return null;
  if (rows.length === 1) { const { items, name } = rows[0], done = items.filter(i => i.state === 'done').length;
    return <section className="pc" aria-label="Programme set-up">
      <header><div><h2>Programme set-up</h2><p>What {name} needs in place to run a grant cycle. {done === items.length ? 'Everything is in place.' : `${done} of ${items.length} in place.`}</p></div><div className="pc-meter" role="img" aria-label={`${done} of ${items.length} in place`}>{items.map(i => <i key={i.key} className={`is-${i.state}`}/>)}</div></header>
      <ul className="pc-tiles">{items.map(i => <li key={i.key}><a href={i.href} className={`pc-tile is-${i.state}`}><Mark state={i.state}/><span className="pc-label">{i.label}</span><strong>{i.text}</strong><small>{i.detail}</small><ArrowUpRight size={15} className="pc-go"/></a></li>)}</ul>
    </section>; }
  const heads = rows[0].items;
  return <section className="pc" aria-label="Programme set-up by country">
    <header><div><h2>Programme set-up by country</h2><p>What each country has in place to run a grant cycle. Open a country to see the detail.</p></div><ul className="pc-legend">{(['done', 'progress', 'todo'] as State[]).map(s => <li key={s}><Mark state={s}/>{STATE_WORD[s]}</li>)}</ul></header>
    <div className="table-wrap" role="region" aria-label="Programme set-up table" tabIndex={0}><table className="pc-matrix"><thead><tr><th scope="col">Country</th>{heads.map(h => <th scope="col" key={h.key}>{h.label.replace(/ \d{4}$/, '')}</th>)}</tr></thead>
      <tbody>{rows.map(r => <tr key={r.code}><th scope="row"><a href={`/core/programme?scope=${encodeURIComponent(`country:${r.code}`)}`}>{r.name}</a></th>{r.items.map(i => <td key={i.key}><a href={i.href} className={`pc-cell is-${i.state}`} title={`${i.label}: ${i.text}`}><Mark state={i.state}/><span>{i.text}</span></a></td>)}</tr>)}</tbody></table></div>
  </section>;
}
