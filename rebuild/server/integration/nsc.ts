import type { Account, Application, CoreState, NscMode, NscOutcome, NscSession, NscVote, NscVoteValue } from '../../shared/model';
import { NSC_CRITERIA, NSC_OUTCOMES, NSC_VOTES, currentScorecards, isReadOnlyAtSource, nscMembers, nscQuorum, openNscSession, submissionVersion } from '../../shared/gms';
import { can } from '../../shared/policy';
import { CoreError } from '../store';
import { applicationReadable, expectVersion, now, requirePermission, touch, uid } from '../domain';
import { queueMail } from './mail';

type Body = Record<string, unknown>;
const text = (value: unknown) => typeof value === 'string' ? value.trim() : '';
const isDate = (value: unknown): value is string => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));
const awaitingDecision = (a: Application) => ['Submitted', 'In review'].includes(a.status);
const screeningOpen = (a: Application) => !a.screening.length || a.screening.some(s => s.outcome === 'Pending' || !s.note.trim());
const notify = (state: CoreState, accountIds: string[], a: Application, title: string) => { for (const accountId of new Set(accountIds.filter(Boolean))) state.notifications.push({ id: uid('NTF'), accountId, title, detail: a.title, href: `/core/applications/${a.id}`, read: false, dueDate: null, delivery: 'In app', createdAt: now() }); };
const managers = (state: CoreState, a: Application) => state.accounts.filter(x => can(x, 'application.manage', a)).map(x => x.id);

/** How this application's committee records its review. Set on the call by the country team; scored unless they say otherwise. */
export function nscModeOf(state: CoreState, a: Application): NscMode { return state.calls.find(c => c.id === a.callId)?.nscMode || 'scored'; }

function setMode(state: CoreState, account: Account, a: Application, body: Body) {
  requirePermission(account, 'application.manage', a);
  if (body.mode !== 'scored' && body.mode !== 'minutes') throw new CoreError(422, 'Choose how the committee records its review.');
  const call = state.calls.find(c => c.id === a.callId); if (!call) throw new CoreError(404, 'Call not found.');
  if (openNscSession(a)) throw new CoreError(409, 'A session is awaiting confirmation. Confirm or set it aside first.');
  call.nscMode = body.mode;
  touch(a, account, 'application.manage', body.mode === 'scored' ? 'NSC review set to scored review for this call' : 'NSC review set to minutes only for this call');
}

/** An NSC member scores the current submission against the five criteria. Filing again replaces their earlier card for the same submission. */
function fileScorecard(state: CoreState, account: Account, a: Application, body: Body) {
  requirePermission(account, 'application.review', a);
  if (!a.reviewerIds.includes(account.id)) throw new CoreError(403, 'This review is not assigned to you.', 'FORBIDDEN');
  if (!awaitingDecision(a)) throw new CoreError(409, 'The application is not ready for review.');
  if (screeningOpen(a)) throw new CoreError(422, 'Eligibility screening is completed before members score the application.');
  if (openNscSession(a)) throw new CoreError(409, 'The committee has met on this submission. Scorecards are closed until its decision is confirmed.');
  if (!['Support', 'Revise', 'Do not support'].includes(String(body.recommendation))) throw new CoreError(422, 'Choose a recommendation.');
  const given = (body.criteria && typeof body.criteria === 'object' ? body.criteria : {}) as Record<string, unknown>;
  const criteria = NSC_CRITERIA.map(c => { const score = Number(given[c.key]); if (!Number.isInteger(score) || score < 1 || score > 5) throw new CoreError(422, `Score “${c.label}” from 1 to 5.`); return { key: c.key, score }; });
  const comment = text(body.comment); if (comment.length < 10) throw new CoreError(422, 'Add a comment for the committee.');
  const version = submissionVersion(a); const replaced = a.reviews.some(r => r.reviewerId === account.id && r.applicationVersion === version);
  a.reviews = a.reviews.filter(r => !(r.reviewerId === account.id && r.applicationVersion === version));
  a.reviews.push({ id: uid('REVIEW'), reviewerId: account.id, recommendation: body.recommendation as 'Support' | 'Revise' | 'Do not support', comment, score: Math.round(criteria.reduce((n, c) => n + c.score, 0) / (NSC_CRITERIA.length * 5) * 100), criteria, applicationVersion: version, at: now() });
  a.status = 'In review';
  notify(state, managers(state, a), a, replaced ? 'NSC scorecard revised' : 'NSC scorecard filed');
  touch(a, account, 'application.review', replaced ? 'NSC scorecard revised' : 'NSC scorecard filed');
}

/** The country team records the committee's session: who was present, how each member voted, the minutes and the outcome. */
function recordSession(state: CoreState, account: Account, a: Application, body: Body) {
  requirePermission(account, 'application.manage', a);
  if (!awaitingDecision(a)) throw new CoreError(409, 'This application is not awaiting a decision.');
  if (openNscSession(a)) throw new CoreError(409, 'A session is already awaiting the chair\'s confirmation.');
  if (!isDate(body.date)) throw new CoreError(422, 'Enter the date of the session.');
  if (body.date > now().slice(0, 10)) throw new CoreError(422, 'A session is recorded once it has been held.');
  const mode = nscModeOf(state, a); const panel = nscMembers(a.reviewerIds, id => state.accounts.find(x => x.id === id)?.title);
  if (!panel.length) throw new CoreError(422, 'Assign the committee members before recording a session.');
  const present = [...new Set(Array.isArray(body.present) ? body.present.map(String) : [])];
  if (present.some(id => !panel.includes(id))) throw new CoreError(422, 'Only members assigned to this application are counted as present.');
  const name = (id: string) => state.accounts.find(x => x.id === id)?.name || id;
  const quorumRequired = nscQuorum(panel.length), quorumMet = present.length >= quorumRequired;
  const outcome = body.outcome as NscOutcome; if (!NSC_OUTCOMES.includes(outcome)) throw new CoreError(422, 'Choose the outcome the committee reached.');
  if (!quorumMet && outcome !== 'Deferred') throw new CoreError(422, `Without a quorum (${quorumRequired} of ${panel.length} members) the application can only be deferred.`);
  const minutes = text(body.minutes); if (minutes.length < 20) throw new CoreError(422, 'Record the minutes of the discussion.');
  const given = (body.votes && typeof body.votes === 'object' ? body.votes : {}) as Record<string, unknown>;
  const votes: NscVote[] = outcome === 'Deferred' ? [] : present.map(id => { const vote = given[id] as NscVoteValue; if (!NSC_VOTES.includes(vote)) throw new CoreError(422, `Record how ${name(id)} voted.`); return { accountId: id, name: name(id), vote }; });
  const approve = votes.filter(v => v.vote === 'Approve').length, against = votes.filter(v => v.vote === 'Do not approve').length;
  if (outcome === 'Approved' && approve <= against) throw new CoreError(422, 'An approval needs more members voting to approve than not to.');
  if (outcome === 'Unsuccessful' && approve > against) throw new CoreError(422, 'The votes recorded are in favour of approval.');
  const cards = currentScorecards(a);
  if (mode === 'scored' && outcome !== 'Deferred') { const missing = votes.filter(v => v.vote !== 'Abstain' && !cards.some(c => c.reviewerId === v.accountId)); if (missing.length) throw new CoreError(422, `In a scored review, each member voting files a scorecard first. Missing: ${missing.map(v => v.name).join(', ')}.`); }
  const chairId = outcome === 'Deferred' ? text(body.chairId) || present[0] || '' : text(body.chairId);
  if (outcome !== 'Deferred') { const chair = state.accounts.find(x => x.id === chairId); if (!chair || !present.includes(chairId)) throw new CoreError(422, 'Name the member who chaired the session.'); if (outcome !== 'Changes requested' && !can(chair, 'application.decide', a)) throw new CoreError(422, `${chair.name} does not hold the authority to confirm an award decision.`); }
  if (outcome === 'Approved' && screeningOpen(a)) throw new CoreError(422, 'Complete eligibility screening before an approval.');
  const scored = cards.filter(c => panel.includes(c.reviewerId)).map(c => c.score).filter((s): s is number => s != null);
  const session: NscSession = { id: uid('NSC'), date: body.date, mode, chairId, chairName: chairId ? name(chairId) : '', present, presentNames: present.map(name), others: Array.isArray(body.others) ? body.others.map(text).filter(Boolean).slice(0, 20) : text(body.others).split(',').map(x => x.trim()).filter(Boolean), panelSize: panel.length, quorumRequired, quorumMet, votes, scorecards: cards.filter(c => panel.includes(c.reviewerId)).length, averageScore: scored.length ? Math.round(scored.reduce((n, s) => n + s, 0) / scored.length) : null, minutes, outcome, conditions: text(body.conditions), status: outcome === 'Deferred' ? 'Deferred' : 'Awaiting confirmation', applicationVersion: submissionVersion(a), recordedBy: account.id, recordedByName: account.name, recordedAt: now() };
  (a.nscSessions ||= []).push(session);
  (a.meetings ||= []).push({ id: session.id, date: session.date, attendees: [...session.presentNames, ...session.others], minutes, decision: outcome === 'Deferred' ? 'Deferred to a later session' : `${outcome} (awaiting the chair's confirmation)`, enteredBy: account.id, at: session.recordedAt });
  if (session.status === 'Awaiting confirmation') notify(state, [chairId], a, 'NSC decision to confirm');
  touch(a, account, 'application.manage', outcome === 'Deferred' ? `NSC session of ${session.date} recorded: deferred` : `NSC session of ${session.date} recorded: ${outcome.toLowerCase()}, awaiting confirmation`);
}

/** The member who chaired confirms the minuted outcome; only then does it become the decision on the application. */
function confirmSession(state: CoreState, account: Account, a: Application, sessionId: string | undefined, body: Body) {
  const session = a.nscSessions?.find(s => s.id === sessionId); if (!session) throw new CoreError(404, 'Session not found.');
  if (session.status !== 'Awaiting confirmation') throw new CoreError(409, 'This session is not awaiting confirmation.');
  if (session.chairId !== account.id) throw new CoreError(403, 'The decision is confirmed by the member who chaired the session.', 'FORBIDDEN');
  requirePermission(account, session.outcome === 'Changes requested' ? 'application.review' : 'application.decide', a);
  const meeting = a.meetings?.find(m => m.id === session.id);
  if (body.confirm === false) {
    const reason = text(body.note); if (!reason) throw new CoreError(422, 'Say what needs correcting in the record.');
    session.status = 'Deferred'; session.conditions = `Set aside by the chair: ${reason}`; if (meeting) meeting.decision = 'Record set aside by the chair';
    notify(state, [session.recordedBy], a, 'NSC session record returned'); touch(a, account, 'application.review', 'NSC session record set aside by the chair'); return;
  }
  if (!awaitingDecision(a)) throw new CoreError(409, 'This application is not awaiting a decision.');
  session.status = 'Confirmed'; session.confirmedBy = account.id; session.confirmedByName = account.name; session.confirmedAt = now();
  if (meeting) meeting.decision = session.outcome;
  a.status = session.outcome as Application['status'];
  a.decisionNote = `NSC session of ${session.date}: ${session.outcome.toLowerCase()}${session.votes.length ? ` (${session.votes.filter(v => v.vote === 'Approve').length} to approve, ${session.votes.filter(v => v.vote === 'Do not approve').length} not to, ${session.votes.filter(v => v.vote === 'Abstain').length} abstaining)` : ''}.${session.conditions ? ` ${session.conditions}` : ''}`;
  notify(state, [a.ownerId || '', a.enteredBy, session.recordedBy], a, `Application ${a.status.toLowerCase()}`);
  queueMail(state, 'decision', state.accounts.filter(x => [a.ownerId, a.enteredBy].includes(x.id)), { project: a.title, decision: session.outcome }, { href: `/core/applications/${a.id}`, countryCode: a.countryCode, dedupe: `decision:${session.id}` });
  touch(a, account, session.outcome === 'Changes requested' ? 'application.review' : 'application.decide', `NSC decision confirmed: ${session.outcome.toLowerCase()}`);
}

export function nscAction(state: CoreState, account: Account, applicationId: string, action: string | undefined, itemId: string | undefined, body: Body): Application {
  const a = state.applications.find(x => x.id === applicationId && applicationReadable(account, x)); if (!a) throw new CoreError(404, 'Application not found in your assignment.');
  if (isReadOnlyAtSource(a)) throw new CoreError(409, 'This application is held in an external system and is corrected there.', 'SOURCE_READ_ONLY');
  expectVersion(a, body);
  if (action === 'mode') setMode(state, account, a, body);
  else if (action === 'scorecard') fileScorecard(state, account, a, body);
  else if (action === 'sessions' && !itemId) recordSession(state, account, a, body);
  else if (action === 'sessions' && itemId) confirmSession(state, account, a, itemId, body);
  else throw new CoreError(404, 'Endpoint not found.');
  return a;
}
