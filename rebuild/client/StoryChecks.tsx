import { useState } from 'react';
import { ArrowUpRight, BadgeCheck, MessageSquareWarning } from 'lucide-react';
import type { Bootstrap } from '../shared/model';
import { isCoordinator } from '../shared/structure';
import { can } from '../shared/policy';
import { Button, date } from './ui';
import { ActionDialog, Blank, Notice, Pill } from './structure-ui';
import type { StructureView } from './structure-api';

type Act = (path: string, body?: unknown) => Promise<string>;
type Check = StructureView['storyChecks'][number];
const TONE: Record<Check['status'], string> = { Requested: 'Waiting for the country', Confirmed: 'Confirmed by the country', 'Correction requested': 'Correction asked' };

/** The country team's side: stories about its grants that the content editor has asked it to check before release. */
export function CountryStoryChecks({ data, view, act }: { data: Bootstrap; view: StructureView; act: Act }) {
  const [dialog, setDialog] = useState<{ kind: 'confirm' | 'correct'; check: Check } | null>(null), [tab, setTab] = useState<'waiting' | 'answered'>('waiting');
  const waiting = view.storyChecks.filter(c => c.status === 'Requested'), answered = view.storyChecks.filter(c => c.status !== 'Requested'), list = tab === 'waiting' ? waiting : answered;
  return <div className="sx-page">
    <div className="sx-head"><div><h2>Stories to check</h2><p>Before a story about one of the country’s grants is released, the content editor asks the country team to check names, figures and quotations. The National Coordinator confirms them or says what to correct.</p></div></div>
    <div className="sx-filter" role="group" aria-label="Stories shown"><button type="button" className="sx-chip" aria-pressed={tab === 'waiting'} onClick={() => setTab('waiting')}>Waiting for you <b>{waiting.length}</b></button><button type="button" className="sx-chip" aria-pressed={tab === 'answered'} onClick={() => setTab('answered')}>Answered <b>{answered.length}</b></button></div>
    {list.map(c => <article className="sx-card story-check" key={c.publicationId}>
      <div className="sx-meta"><Pill>{TONE[c.status]}</Pill>{c.projectTitle && <span>{c.projectTitle}</span>}<span>Asked by {c.requestedByName}, {date(c.requestedAt)}</span></div>
      <h3>{c.title}</h3>
      <p className="story-check-question"><strong>What to check.</strong> {c.question}</p>
      <details open={c.status === 'Requested'}><summary>Read the story</summary><div className="story-check-text">{c.body.split('\n').filter(Boolean).map((line, i) => <p key={i}>{line}</p>)}</div></details>
      {c.status !== 'Requested' && <p className="sx-quote">{c.status === 'Confirmed' ? 'Facts confirmed.' : 'Correction asked.'} {c.note} {c.decidedByName}, {date(c.decidedAt)}.</p>}
      {c.status === 'Requested' && (isCoordinator(data.account, c.countryCode) ? <div className="sx-card-actions"><Button onClick={() => setDialog({ kind: 'confirm', check: c })}><BadgeCheck size={16}/>The facts are right</Button><Button variant="secondary" onClick={() => setDialog({ kind: 'correct', check: c })}><MessageSquareWarning size={16}/>Ask for a correction</Button></div> : <Notice>The National Coordinator answers this check.</Notice>)}
    </article>)}
    {!list.length && <Blank title={tab === 'waiting' ? 'No story is waiting for a check.' : 'No check has been answered yet.'}/>}
    {dialog?.kind === 'confirm' && <ActionDialog title="Confirm the facts" submit="Confirm" intro={`“${dialog.check.title}” goes back to the content editor as checked by the country.`} onClose={() => setDialog(null)} onSubmit={form => act(`stories/${dialog.check.publicationId}/confirm`, form)}><label>What you checked it against <small>Optional</small><textarea name="note" maxLength={1000}/></label></ActionDialog>}
    {dialog?.kind === 'correct' && <ActionDialog title="Ask for a correction" submit="Send to the content editor" intro={dialog.check.title} onClose={() => setDialog(null)} onSubmit={form => act(`stories/${dialog.check.publicationId}/correct`, form)}><label>What needs correcting<textarea name="note" required maxLength={1000}/></label></ActionDialog>}
  </div>;
}

/** The content editor's side, above the publishing list: which stories have been checked by their country, and a way to ask. */
export function StoryCheckPanel({ data, view, act }: { data: Bootstrap; view: StructureView; act: Act }) {
  const [ask, setAsk] = useState<string | null>(null);
  const stories = data.publications.filter(p => p.kind === 'Story' && p.status !== 'Published' && can(data.account, 'content.edit', p)), check = (id: string) => view.storyChecks.find(c => c.publicationId === id);
  if (!stories.length) return null;
  const asked = stories.find(p => p.id === ask);
  const count = (status: Check['status']) => stories.filter(p => check(p.id)?.status === status).length, corrections = count('Correction requested'), waitingCount = count('Requested');
  return <details className="sx-panel story-check-panel" open={corrections > 0}>
    <summary><span><strong>Country checks</strong><small>Ask the country team to check names, figures and quotations before a story is released.</small></span><span className="story-check-counts">{corrections > 0 && <Pill tone="red">{`${corrections} to correct`}</Pill>}{waitingCount > 0 && <Pill tone="amber">{`${waitingCount} with the country`}</Pill>}{!corrections && !waitingCount && <Pill tone="neutral">None waiting</Pill>}</span></summary>
    <ul className="story-check-list">{stories.map(p => { const c = check(p.id); return <li key={p.id} className={c ? `is-${c.status === 'Confirmed' ? 'done' : c.status === 'Requested' ? 'waiting' : 'correct'}` : ''}>
      <div><a href={`/core/library?view=publishing&item=${encodeURIComponent(p.id)}`}><strong>{p.title || 'Untitled draft'}</strong><ArrowUpRight size={14}/></a><small>{p.status}{c ? ` · asked ${date(c.requestedAt)}` : ''}</small>{c?.note && c.status !== 'Requested' && <p className="sx-quote">{c.note} {c.decidedByName}, {date(c.decidedAt)}.</p>}</div>
      <div className="story-check-side">{c ? <Pill>{TONE[c.status]}</Pill> : <Pill>Not asked</Pill>}{(!c || c.status === 'Correction requested') && <Button variant="secondary" onClick={() => setAsk(p.id)}>{c ? 'Ask again' : 'Ask the country'}</Button>}</div>
    </li>; })}</ul>
    {asked && <ActionDialog title="Ask the country to check" submit="Send" intro={asked.title} onClose={() => setAsk(null)} onSubmit={form => act(`stories/${asked.id}/request`, form)}><label>What should they check<textarea name="question" required maxLength={1000} defaultValue="Please confirm the names, figures and quotations in this story."/></label></ActionDialog>}
  </details>;
}
