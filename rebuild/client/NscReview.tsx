import { useState, type FormEvent } from 'react';
import { Check, Gavel, Users } from 'lucide-react';
import type { Application, Bootstrap, NscSession } from '../shared/model';
import { can } from '../shared/policy';
import { NSC_CRITERIA, NSC_OUTCOMES, NSC_VOTES, currentScorecards, isReadOnlyAtSource, nscMembers, nscQuorum, openNscSession } from '../shared/gms';
import { api } from './api';
import { Badge, Button, ErrorMessage, Field, Modal, date } from './ui';
import './workplan.css';

const tone = (value: string) => /^(Approve|Approved|Support|Confirmed)$/.test(value) ? 'green' : /Do not|Unsuccessful/.test(value) ? 'red' : /Revise|Changes|Awaiting|Deferred/.test(value) ? 'amber' : 'neutral';

/** The committee's part of step 2: scorecards, the minuted session and the chair's confirmation. */
export function NscReview({ application: a, data, refresh, embedded }: { application: Application; data: Bootstrap; refresh?: () => Promise<void>; embedded?: boolean }) {
  const [dialog, setDialog] = useState<null | 'scorecard' | 'session' | { confirm: NscSession; accept: boolean }>(null), [busy, setBusy] = useState(false), [error, setError] = useState('');
  const [present, setPresent] = useState<string[]>([]), [outcome, setOutcome] = useState<string>('Approved');
  if (a.status === 'Draft' || (isReadOnlyAtSource(a) && !embedded)) return null;
  const call = data.calls.find(c => c.id === a.callId), mode = call?.nscMode || 'scored';
  const source = isReadOnlyAtSource(a), manage = !source && can(data.account, 'application.manage', a), assigned = !source && a.reviewerIds.includes(data.account.id) && can(data.account, 'application.review', a);
  const awaiting = ['Submitted', 'In review'].includes(a.status), open = openNscSession(a), current = currentScorecards(a), mine = current.find(c => c.reviewerId === data.account.id);
  // A decided application shows the scorecards its decision rested on, whichever submission they were filed against.
  const cards = current.length || awaiting ? current : [...new Map(a.reviews.map(r => [r.reviewerId, r])).values()];
  const label = (id: string) => data.accounts.find(x => x.id === id)?.roleLabel.split(' · ')[0], members = nscMembers(a.reviewerIds, label);
  const everyone = [...new Set([...a.reviewerIds, ...cards.map(c => c.reviewerId)])], advisers = everyone.filter(id => a.reviewerIds.includes(id) && !members.includes(id)), panel = everyone.filter(id => !advisers.includes(id));
  const screeningOpen = !a.screening.length || a.screening.some(s => s.outcome === 'Pending' || !s.note.trim());
  const member = (id: string) => data.accounts.find(x => x.id === id), quorum = nscQuorum(members.length);
  const sessions = [...(a.nscSessions || [])].reverse(), latest = sessions[0];
  const averages = NSC_CRITERIA.map(c => { const scores = cards.filter(card => panel.includes(card.reviewerId)).map(card => card.criteria?.find(x => x.key === c.key)?.score).filter((s): s is number => s != null); return { ...c, average: scores.length ? scores.reduce((n, s) => n + s, 0) / scores.length : null }; });
  const overall = cards.filter(c => panel.includes(c.reviewerId)).map(c => c.score).filter((s): s is number => s != null);
  async function run(path: string, body: Record<string, unknown>) {
    setBusy(true); setError('');
    try { await api(`/nsc/${encodeURIComponent(a.id)}/${path}`, 'POST', { expectedVersion: a.version, ...body }); await refresh?.(); setDialog(null); }
    catch (e) { setError(e instanceof Error ? e.message : 'Unable to save. Please try again.'); }
    finally { setBusy(false); }
  }
  const values = (event: FormEvent<HTMLFormElement>) => { event.preventDefault(); return new FormData(event.currentTarget); };
  const openSession = () => { setPresent(members); setOutcome('Approved'); setError(''); setDialog('session'); };
  const meetings = (a.meetings || []).filter(m => !a.nscSessions?.some(x => x.id === m.id));
  const quorumMet = present.length >= quorum;

  return <section className={`nsc-review ${embedded ? 'is-embedded' : ''}`} aria-label="NSC review">
    <header className="nsc-head"><div>{!embedded && <span className="eyebrow">Step 2 of 7</span>}<h2>National Steering Committee</h2></div>
      <div className="nsc-mode"><Badge tone="neutral">{mode === 'scored' ? 'Scored review' : 'Minutes only'}</Badge>{manage && awaiting && !open && <Button variant="ghost" disabled={busy} onClick={() => void run('mode', { mode: mode === 'scored' ? 'minutes' : 'scored' })}>{mode === 'scored' ? 'Switch to minutes only' : 'Switch to scored review'}</Button>}</div></header>
    {!dialog && <ErrorMessage error={error}/>}
    <div className="nsc-grid">
      <div className="step-block"><h3><Users size={15}/> Members {awaiting && members.length > 0 && <small>quorum {quorum} of {members.length}</small>}</h3>
        {panel.length ? <div className="table-wrap"><table className="table step-table nsc-members"><thead><tr><th>Member</th><th>Scorecard</th><th>Recommendation</th>{latest && latest.votes.length > 0 && <th>Vote</th>}</tr></thead><tbody>{panel.map(id => { const card = cards.find(c => c.reviewerId === id), vote = latest?.votes.find(v => v.accountId === id); return <tr key={id}><td><strong>{member(id)?.name || a.origin?.systemName || id}</strong><small>{member(id)?.roleLabel.split(' · ')[0]}{latest?.chairId === id ? ' · chaired' : ''}</small></td><td className="number">{card ? <>{card.score}<small> / 100</small></> : <span className="muted">Not filed</span>}</td><td>{card ? <Badge tone={tone(card.recommendation)}>{card.recommendation}</Badge> : '—'}</td>{latest && latest.votes.length > 0 && <td>{vote ? <Badge tone={tone(vote.vote)}>{vote.vote}</Badge> : <span className="muted">Absent</span>}</td>}</tr>; })}</tbody></table></div> : <p className="muted">No members assigned.</p>}
        {advisers.length > 0 && <div className="nsc-advisers"><h4>Technical review</h4>{advisers.map(id => { const card = cards.find(c => c.reviewerId === id); return <p key={id}><strong>{member(id)?.name || id}</strong> {card ? <>scored {card.score} / 100 and recommends <Badge tone={tone(card.recommendation)}>{card.recommendation}</Badge></> : <span className="muted">has not filed an assessment</span>}</p>; })}<p className="field-hint">Advises the committee. Not counted toward the quorum.</p></div>}
        {!!a.recusals?.length && <p className="muted step-hint">{a.recusals.length} member{a.recusals.length === 1 ? '' : 's'} stepped aside for a conflict of interest.</p>}
        <div className="row step-actions">
          {assigned && awaiting && !open && <Button disabled={screeningOpen} onClick={() => { setError(''); setDialog('scorecard'); }}>{mine ? 'Revise your scorecard' : 'Score this application'}</Button>}
          {manage && awaiting && !open && <Button variant={assigned ? 'secondary' : 'primary'} disabled={!a.reviewerIds.length} onClick={openSession}><Gavel size={16}/>Record the NSC session</Button>}
        </div>
        {assigned && awaiting && screeningOpen && <p className="muted step-hint">Scoring opens once eligibility screening is complete.</p>}
      </div>
      <div className="step-block"><h3>Scores <small>{cards.filter(c => panel.includes(c.reviewerId)).length} of {panel.length} filed{overall.length ? ` · average ${Math.round(overall.reduce((n, s) => n + s, 0) / overall.length)}` : ''}</small></h3>
        {cards.some(c => c.criteria) && <ul className="nsc-criteria">{averages.map(c => <li key={c.key}><span>{c.label}</span><span className="nsc-bar" aria-hidden="true"><i style={{ width: `${(c.average || 0) * 20}%` }}/></span><strong>{c.average == null ? '—' : c.average.toFixed(1)}</strong></li>)}</ul>}
        {cards.some(c => c.criteria) ? <p className="muted step-hint">Scored 1 to 5. Sample criteria.</p> : cards.length > 0 && <p className="muted step-hint">These scorecards carry an overall score only.</p>}
      </div>
    </div>
    {sessions.map(s => <article className={`nsc-session ${s.status === 'Awaiting confirmation' ? 'is-open' : ''}`} key={s.id}>
      <div className="nsc-session-head"><div><strong>Session of {date(s.date)}</strong><span>{s.presentNames.length} of {s.panelSize} members present · quorum {s.quorumMet ? 'met' : 'not met'}{s.chairName ? ` · chaired by ${s.chairName}` : ''}{s.averageScore != null ? ` · average score ${s.averageScore}` : ''}</span></div><div className="row"><Badge tone={tone(s.outcome)}>{s.outcome}</Badge><Badge tone={tone(s.status)}>{s.status}</Badge></div></div>
      <p className="nsc-minutes">{s.minutes}</p>{s.conditions && <p className="nsc-minutes"><strong>Conditions:</strong> {s.conditions}</p>}
      <small className="muted">Recorded by {s.recordedByName}, {date(s.recordedAt)}{s.others.length ? ` · also present: ${s.others.join(', ')}` : ''}{s.confirmedByName ? ` · confirmed by ${s.confirmedByName}, ${date(s.confirmedAt)}` : ''}</small>
      {s.status === 'Awaiting confirmation' && (s.chairId === data.account.id ? <div className="row step-actions"><Button onClick={() => { setError(''); setDialog({ confirm: s, accept: true }); }}><Check size={16}/>Confirm the decision</Button><Button variant="ghost" onClick={() => { setError(''); setDialog({ confirm: s, accept: false }); }}>Set the record aside</Button></div> : <p className="muted step-hint">Waiting for {s.chairName} to confirm.</p>)}
    </article>)}
    {meetings.map(m => <article className="nsc-session" key={m.id}><div className="nsc-session-head"><div><strong>Meeting of {date(m.date)}</strong><span>{m.attendees.join(', ')}</span></div><Badge tone={tone(m.decision)}>{m.decision.length > 28 ? 'Decision recorded' : m.decision}</Badge></div><p className="nsc-minutes">{m.minutes}</p>{m.decision.length > 28 && <p className="nsc-minutes"><strong>Decision:</strong> {m.decision}</p>}</article>)}
    {!sessions.length && !meetings.length && <p className="muted step-hint">No session recorded.</p>}

    {dialog === 'scorecard' && <Modal className="record-modal" title={mine ? 'Revise your scorecard' : 'Score this application'} onClose={() => setDialog(null)}><form className="stack" onSubmit={e => { const f = values(e); void run('scorecard', { criteria: Object.fromEntries(NSC_CRITERIA.map(c => [c.key, Number(f.get(c.key))])), recommendation: f.get('recommendation'), comment: f.get('comment') }); }}>
      <p className="muted">Score each criterion from 1 (weak) to 5 (strong).</p>
      {NSC_CRITERIA.map(c => <fieldset className="nsc-score" key={c.key}><legend>{c.label}</legend><div>{[1, 2, 3, 4, 5].map(n => <label key={n}><input type="radio" name={c.key} value={n} required defaultChecked={mine?.criteria?.find(x => x.key === c.key)?.score === n}/><span>{n}</span></label>)}</div></fieldset>)}
      <Field label="Recommendation"><select name="recommendation" defaultValue={mine?.recommendation || 'Support'}><option>Support</option><option>Revise</option><option>Do not support</option></select></Field>
      <Field label="Comment for the committee"><textarea name="comment" rows={4} required minLength={10} defaultValue={mine?.comment || ''}/></Field>
      <ErrorMessage error={error}/><div className="modal-actions"><Button type="button" variant="ghost" onClick={() => setDialog(null)}>Cancel</Button><Button disabled={busy}>{busy ? 'Saving…' : 'File scorecard'}</Button></div>
    </form></Modal>}

    {dialog === 'session' && <Modal className="record-modal" wide title="Record the NSC session" onClose={() => setDialog(null)}><form className="stack" onSubmit={e => { const f = values(e); void run('sessions', { date: f.get('date'), present, votes: Object.fromEntries(present.map(id => [id, f.get(`vote-${id}`)])), chairId: f.get('chairId'), others: f.get('others'), minutes: f.get('minutes'), outcome, conditions: f.get('conditions') }); }}>
      <div className="field-grid"><Field label="Date of the session"><input name="date" type="date" required max={new Date().toISOString().slice(0, 10)} defaultValue={new Date().toISOString().slice(0, 10)}/></Field><Field label="Outcome reached"><select name="outcome" value={outcome} onChange={e => setOutcome(e.target.value)}>{NSC_OUTCOMES.map(o => <option key={o}>{o}</option>)}</select></Field></div>
      <fieldset className="nsc-attendance"><legend>Members present and how each voted</legend>{members.map(id => { const here = present.includes(id), card = cards.find(c => c.reviewerId === id); return <div className="nsc-attendee" key={id}><label className="check-field"><input type="checkbox" checked={here} onChange={e => setPresent(list => e.target.checked ? [...list, id] : list.filter(x => x !== id))}/><span>{member(id)?.name || id}<small>{card ? `Scorecard ${card.score}, ${card.recommendation.toLowerCase()}` : 'No scorecard'}</small></span></label>{here && outcome !== 'Deferred' && <select name={`vote-${id}`} aria-label={`Vote of ${member(id)?.name || id}`} defaultValue="" required><option value="" disabled>Vote</option>{NSC_VOTES.map(v => <option key={v}>{v}</option>)}</select>}</div>; })}
        <p className={`nsc-quorum ${quorumMet ? 'met' : ''}`} role="status">{present.length} of {members.length} present. Quorum of {quorum} {quorumMet ? 'met' : 'not met. The application can only be deferred'}.</p></fieldset>
      {outcome !== 'Deferred' && <Field label="Chaired by" hint="The chair confirms the decision."><select name="chairId" required defaultValue=""><option value="">Choose a member</option>{present.map(id => <option key={id} value={id}>{member(id)?.name || id}</option>)}</select></Field>}
      <Field label="Others present" hint="Separate names with commas"><input name="others"/></Field>
      <Field label="Minutes"><textarea name="minutes" rows={5} required minLength={20}/></Field>
      <Field label="Conditions or follow-up"><textarea name="conditions" rows={2}/></Field>
      <ErrorMessage error={error}/><div className="modal-actions"><Button type="button" variant="ghost" onClick={() => setDialog(null)}>Cancel</Button><Button disabled={busy}>{busy ? 'Saving…' : 'Save the session record'}</Button></div>
    </form></Modal>}

    {dialog && typeof dialog === 'object' && <Modal className="record-modal" title={dialog.accept ? 'Confirm the decision' : 'Set the record aside'} onClose={() => setDialog(null)}><form className="stack" onSubmit={e => { const f = values(e); void run(`sessions/${dialog.confirm.id}`, dialog.accept ? { confirm: true } : { confirm: false, note: f.get('note') }); }}>
      {dialog.accept ? <p>Confirm “{dialog.confirm.outcome}” as the committee's decision of {date(dialog.confirm.date)}? The applicant will be notified.</p> : <Field label="What needs correcting"><textarea name="note" rows={3} required/></Field>}
      <ErrorMessage error={error}/><div className="modal-actions"><Button type="button" variant="ghost" onClick={() => setDialog(null)}>Cancel</Button><Button disabled={busy}>{busy ? 'Saving…' : dialog.accept ? 'Confirm' : 'Set aside'}</Button></div>
    </form></Modal>}
  </section>;
}
