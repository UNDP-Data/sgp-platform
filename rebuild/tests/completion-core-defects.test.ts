import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { applicationAction, batchProjects, mutateProjectSection, projectView, type Body } from '../server/domain';
import { Store } from '../server/store';
import type { Application, CoreState } from '../shared/model';
import { createReviewState } from '../testing/dataset';

let state: CoreState;
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-10-21T12:00:00Z'));
  state = createReviewState();
});
afterEach(() => vi.useRealTimers());
const actor = (id: string) => state.accounts.find(account => account.id === id)!;
const application = (id = 'APP-KEN-001') => state.applications.find(record => record.id === id)!;
const completed = (a: Application): Application['screening'] => a.callSnapshot!.criteria.map(rule => ({ rule, outcome: 'Pass', note: 'Reviewed against the submitted evidence.' }));
const screen = (a: Application, screening: unknown) => applicationAction(state, actor('amina'), a.id, 'update', { expectedVersion: a.version, screening });
const review = (a: Application) => applicationAction(state, actor('reviewer'), a.id, 'review', { expectedVersion: a.version, recommendation: 'Support', comment: 'Evidence supports technical consideration.' });
const decide = (a: Application, decision: string) => applicationAction(state, actor('amina'), a.id, 'decision', { expectedVersion: a.version, decision, note: 'Reasoned programme decision.' });

describe('F017 call-bound administrative screening', () => {
  it.each(['Pass', 'Concern'] as const)('rejects %s without rationale before changing any application fields', outcome => {
    const a = application('APP-KEN-002'), rows = completed(a);
    rows[0] = { ...rows[0], outcome, note: '  ' };
    const before = structuredClone(a);
    expect(() => applicationAction(state, actor('amina'), a.id, 'update', { expectedVersion: a.version, title: 'Must not persist', screening: rows }))
      .toThrow(/Explain each completed screening check/);
    expect(a).toEqual(before);
  });

  it.each(['removed', 'extra', 'duplicated', 'renamed'] as const)('rejects a %s call rule without replacing the saved screening', kind => {
    const a = application(), rows = completed(a);
    if (kind === 'removed') rows.pop();
    if (kind === 'extra') rows.push({ rule: 'Invented eligibility condition', outcome: 'Pass', note: 'Not a saved call rule.' });
    if (kind === 'duplicated') rows[1] = { ...rows[0] };
    if (kind === 'renamed') rows[0] = { ...rows[0], rule: 'Prior awards reviewed' };
    const before = structuredClone(a);
    expect(() => screen(a, rows)).toThrow(/every saved call rule exactly once/);
    expect(a).toEqual(before);
  });

  it('rejects malformed screening rows with a validation error and no mutation', () => {
    const a = application(), before = structuredClone(a);
    expect(() => screen(a, [null])).toThrow(/Each screening check/);
    expect(() => screen(a, { outcome: 'Pass' })).toThrow(/Screening must be a list/);
    expect(a).toEqual(before);
  });

  it('permits pending work and stores completed checks in saved call order with attribution', () => {
    const a = application(), rows = completed(a);
    rows[0] = { ...rows[0], outcome: 'Pending', note: '' };
    screen(a, [...rows].reverse());
    expect(a.screening.map(row => row.rule)).toEqual(a.callSnapshot!.criteria);
    expect(a.screening[0]).toMatchObject({ outcome: 'Pending', note: '' });
    expect(a.history.at(-1)).toMatchObject({ actorId: 'amina', action: 'application.manage' });
    expect(a.history.at(-1)?.assignmentId).toBeTruthy();
  });

  it('uses frozen call rules after the live call has changed', () => {
    const a = application(), savedRules = [...a.callSnapshot!.criteria], submittedVersion = a.submittedVersions.at(-1)!.version;
    const call = state.calls.find(call => call.id === a.callId)!;
    call.formVersion = 'replacement-form';
    call.criteria = ['A later call rule'];
    screen(a, completed(a));
    review(a);
    expect(a.screening.map(row => row.rule)).toEqual(savedRules);
    expect(a.reviews.at(-1)?.applicationVersion).toBe(submittedVersion);
    expect(a.status).toBe('In review');
  });

  it.each(['application version', 'submitted version', 'submitted rules'] as const)('rejects screening inconsistent with the %s', mismatch => {
    const a = application();
    if (mismatch === 'application version') a.callVersion = 'different-form';
    if (mismatch === 'submitted version') a.submittedVersions.at(-1)!.data.callVersion = 'different-form';
    if (mismatch === 'submitted rules') (a.submittedVersions.at(-1)!.data.callSnapshot as NonNullable<Application['callSnapshot']>).criteria = ['Changed after submission'];
    const before = structuredClone(a);
    expect(() => screen(a, completed(a))).toThrow(/call rules saved with this submission/);
    expect(a).toEqual(before);
  });

  it('does not substitute current call rules when a saved call snapshot is missing', () => {
    const a = application(); delete a.callSnapshot;
    const before = structuredClone(a);
    expect(() => screen(a, a.screening)).toThrow(/saved call rules are unavailable/);
    expect(a).toEqual(before);
  });

  it('prevents applicants from recording their own screening dispositions', () => {
    const a = application(), before = structuredClone(a);
    expect(() => applicationAction(state, actor('grantee'), a.id, 'update', { expectedVersion: a.version, screening: completed(a) })).toThrow(/outside your assignment/);
    expect(a).toEqual(before);
  });

  it('blocks technical review and award approval while a required check is pending', () => {
    const a = application(), rows = completed(a); rows[0].outcome = 'Pending'; rows[0].note = '';
    screen(a, rows);
    const before = structuredClone(a);
    expect(() => review(a)).toThrow(/Complete administrative screening/);
    expect(() => decide(a, 'Approved')).toThrow(/Complete administrative screening/);
    expect(a).toEqual(before);
  });

  it('validates persisted rule coverage and rationale again at review and award', () => {
    const a = application(); a.screening = completed(a).slice(1);
    expect(() => review(a)).toThrow(/every saved call rule exactly once/);
    expect(() => decide(a, 'Approved')).toThrow(/every saved call rule exactly once/);
    a.screening = completed(a); a.screening[0].note = '';
    expect(() => review(a)).toThrow(/Explain each completed screening check/);
    expect(() => decide(a, 'Approved')).toThrow(/Explain each completed screening check/);
  });

  it('keeps a reasoned concern visible without automatically rejecting or awarding', () => {
    const a = application(), rows = completed(a);
    rows[0] = { ...rows[0], outcome: 'Concern', note: 'A previous award exists; the proposed activity and period are distinct.' };
    screen(a, rows);
    expect(a.status).toBe('Submitted'); expect(a.decisionNote).toBe('');
    review(a);
    expect(a.status).toBe('In review'); expect(a.screening[0].outcome).toBe('Concern');
    decide(a, 'Approved');
    expect(a.status).toBe('Approved'); expect(a.decisionNote).toBe('Reasoned programme decision.');
  });

  it.each(['Changes requested', 'Unsuccessful', 'Withdrawn'] as const)('preserves the %s path while screening is incomplete', outcome => {
    const a = application(); a.screening = completed(a).map(row => ({ ...row, outcome: 'Pending', note: '' }));
    if (outcome === 'Withdrawn') applicationAction(state, actor('grantee'), a.id, 'withdraw', { expectedVersion: a.version });
    else decide(a, outcome);
    expect(a.status).toBe(outcome);
  });

  it('reopens all screening checks on resubmission and preserves prior dispositions and submissions', () => {
    const a = application(), priorSubmission = structuredClone(a.submittedVersions), priorScreening = structuredClone(a.screening);
    decide(a, 'Changes requested');
    applicationAction(state, actor('grantee'), a.id, 'update', { expectedVersion: a.version, objectives: 'Revised restoration scope and technical evidence.' });
    applicationAction(state, actor('grantee'), a.id, 'submit', { expectedVersion: a.version });
    expect(a.status).toBe('Submitted');
    expect(a.screening).toEqual(a.callSnapshot!.criteria.map(rule => ({ rule, outcome: 'Pending', note: '' })));
    expect(a.submittedVersions.slice(0, -1)).toEqual(priorSubmission);
    expect(a.history.find(event => event.summary === 'Screening reopened for a new submission')?.before).toEqual({ screening: priorScreening });
    expect(state.notifications.some(notice => notice.accountId === 'amina' && notice.href.endsWith(a.id) && notice.title === 'Application needs screening' && !notice.read)).toBe(true);
    expect(state.notifications.some(notice => notice.accountId === 'reviewer' && notice.href.endsWith(a.id) && notice.title === 'Application ready for review' && !notice.read)).toBe(false);
    expect(() => review(a)).toThrow(/Complete administrative screening/);
    screen(a, completed(a));
    expect(state.notifications.some(notice => notice.accountId === 'reviewer' && notice.href.endsWith(a.id) && notice.title === 'Application ready for review' && !notice.read)).toBe(true);
    review(a);
    expect(a.reviews.at(-1)?.applicationVersion).toBe(a.submittedVersions.at(-1)?.version);
  });

  it.each(['Approved', 'Unsuccessful', 'Withdrawn'] as const)('preserves screening after the final %s outcome', status => {
    const a = application(); a.status = status;
    const before = structuredClone(a);
    expect(() => screen(a, completed(a))).toThrow(/preserved with the final application outcome/);
    expect(a).toEqual(before);
  });

  it('rejects a stale screening edit without replacing the current disposition', () => {
    const a = application(), staleVersion = a.version;
    screen(a, completed(a));
    const before = structuredClone(a);
    expect(() => applicationAction(state, actor('amina'), a.id, 'update', { expectedVersion: staleVersion, screening: completed(a) })).toThrow(/Reload before saving/);
    expect(a).toEqual(before);
  });
});

describe('F067 agency-safe batch strategy changes', () => {
  it.each(['preview', 'apply'] as const)('rejects another agency’s strategy during %s without changing any selected project', mode => {
    const projects = state.projects.filter(project => ['FJI-001', 'FJI-002'].includes(project.id));
    const otherAgency = state.strategies.find(strategy => strategy.countryCode === 'FJI' && strategy.agencyId === 'UNOPS')!;
    const before = structuredClone(state.projects);
    expect(() => batchProjects(state, actor('fji-editor'), { mode, ids: projects.map(project => project.id), versions: Object.fromEntries(projects.map(project => [project.id, project.version])), patch: { strategyId: otherAgency.id } })).toThrow(/country and agency/);
    expect(state.projects).toEqual(before);
  });

  it('previews and applies a same-country same-agency strategy with before/after history', () => {
    const p = state.projects.find(project => project.id === 'FJI-001')!;
    const strategy = state.strategies.find(strategy => strategy.countryCode === 'FJI' && strategy.agencyId === 'UNDP' && strategy.id !== p.strategyId)!;
    const before = structuredClone(p), patch = { strategyId: strategy.id };
    const preview = batchProjects(state, actor('fji-editor'), { mode: 'preview', ids: [p.id], patch });
    expect(preview.changes[0]).toMatchObject({ before: { strategyId: before.strategyId }, after: patch });
    expect(p).toEqual(before);
    batchProjects(state, actor('fji-editor'), { mode: 'apply', ids: [p.id], versions: { [p.id]: p.version }, patch });
    expect(p.strategyId).toBe(strategy.id);
    expect(p.history.at(-1)).toMatchObject({ actorId: 'fji-editor', before: { strategyId: before.strategyId } });
    expect((p.history.at(-1)?.after as { strategyId: string }).strategyId).toBe(strategy.id);
  });

  it('rejects a strategy from another country even when its agency matches', () => {
    const p = state.projects.find(project => project.id === 'FJI-001')!, before = structuredClone(p);
    const strategy = state.strategies.find(strategy => strategy.countryCode === 'KEN' && strategy.agencyId === 'UNDP')!;
    expect(() => batchProjects(state, actor('fji-editor'), { mode: 'apply', ids: [p.id], versions: { [p.id]: p.version }, patch: { strategyId: strategy.id } })).toThrow(/country and agency/);
    expect(p).toEqual(before);
  });

  it('validates every selected project before applying any strategy change', () => {
    const ids = ['KEN-001', 'GEO-001'], before = structuredClone(state.projects);
    const editor = structuredClone(actor('amina'));
    editor.assignments = [...editor.assignments, ...structuredClone(actor('nino').assignments)];
    const strategy = state.strategies.find(strategy => strategy.countryCode === 'KEN' && strategy.agencyId === 'UNDP')!;
    expect(() => batchProjects(state, editor, { mode: 'apply', ids, versions: Object.fromEntries(state.projects.map(project => [project.id, project.version])), patch: { strategyId: strategy.id } })).toThrow(/country and agency/);
    expect(state.projects).toEqual(before);
  });
});

describe('F042 durable field visit submission', () => {
  const project = () => state.projects.find(project => project.id === 'KEN-001')!;
  const payload = (): Body => ({ expectedVersion: project().version, requestId: 'visit-client-draft-001', date: '2026-10-20', title: 'Community nursery follow-up', observations: 'The community confirmed 160 surviving seedlings.', followUp: 'Recheck the northern plot in November.', contributor: 'Community field team', evidenceIds: ['ASSET-KEN-001'], consent: 'Granted', captions: { 'ASSET-KEN-001': 'Nursery monitoring notes shared with consent.' }, location: { ...project().location, sensitive: true } });
  const save = (body: Body, account = actor('amina')) => mutateProjectSection(state, account, 'KEN-001', 'visits', undefined, undefined, body);

  it('acknowledges an identical retry with a stale version without duplicating the visit or project history', () => {
    const body = payload(), originalCount = project().visits.length;
    const first = save(body), persisted = structuredClone(first);
    const retried = save(body);
    expect(retried).toEqual(projectView(state, actor('amina'), persisted));
    expect(project()).toEqual(persisted);
    expect(project().visits).toHaveLength(originalCount + 1);
    expect(project().visits.at(-1)).toMatchObject({ requestId: body.requestId, enteredBy: 'amina', consent: 'Granted', captions: body.captions, location: { sensitive: true } });
    expect(project().history.at(-1)).toMatchObject({ action: 'activity.edit', actorId: 'amina' });
  });

  it('deduplicates a response-loss retry after closing and reopening the local database', () => {
    const directory = mkdtempSync(path.join(tmpdir(), 'sgp-visit-retry-')), dbPath = path.join(directory, 'core.sqlite');
    let store: Store | undefined;
    try {
      const body = payload();
      store = new Store(dbPath, () => ({ state, files: [] }));
      const first = store.mutate(actor('amina'), 'project.visits', 'KEN-001', current => mutateProjectSection(current, actor('amina'), 'KEN-001', 'visits', undefined, undefined, body));
      store.close(); store = new Store(dbPath);
      const retried = store.mutate(actor('amina'), 'project.visits', 'KEN-001', current => mutateProjectSection(current, actor('amina'), 'KEN-001', 'visits', undefined, undefined, body));
      expect(retried.visits.at(-1)?.id).toBe(first.visits.at(-1)?.id);
      expect(retried.version).toBe(first.version);
      expect(retried.history).toEqual(first.history);
      const persisted = store.read().projects.find(project => project.id === 'KEN-001')!;
      expect(persisted.visits.filter(visit => visit.requestId === body.requestId)).toHaveLength(1);
      expect(persisted.visits.at(-1)).toMatchObject({ consent: 'Granted', captions: body.captions, location: { latitude: project().location.latitude, longitude: project().location.longitude, sensitive: true } });
    } finally { store?.close(); rmSync(directory, { recursive: true, force: true }); }
  });

  it.each(['title', 'observations', 'consent', 'captions', 'location', 'evidenceIds'] as const)('rejects a request ID reused with changed %s and preserves the saved visit', field => {
    const body = payload(); save(body); const persisted = structuredClone(project());
    const changed: Body = { ...body, [field]: field === 'consent' ? 'Not required' : field === 'captions' ? { 'ASSET-KEN-001': 'Different caption' } : field === 'location' ? { ...project().location, sensitive: false } : field === 'evidenceIds' ? [] : 'Changed content' };
    if (field === 'evidenceIds') changed.captions = {};
    expect(() => save(changed)).toThrow(/already used for different content/);
    expect(project()).toEqual(persisted);
  });

  it('rejects another authorized author reusing the same request ID', () => {
    const body = payload(); save(body); const persisted = structuredClone(project());
    const otherEditor = { ...structuredClone(actor('amina')), id: 'another-editor', name: 'Another scoped editor' };
    expect(() => save(body, otherEditor)).toThrow(/already used for different content/);
    expect(project()).toEqual(persisted);
  });

  it('checks current author permissions before acknowledging an earlier successful submission', () => {
    const body = payload(); save(body); const persisted = structuredClone(project());
    const formerEditor = structuredClone(actor('amina'));
    formerEditor.assignments = formerEditor.assignments.map(assignment => ({ ...assignment, role: 'portfolio-viewer', authorities: [] }));
    expect(() => save(body, formerEditor)).toThrow(/outside your assignment/);
    expect(project()).toEqual(persisted);
  });

  it.each([
    { consent: ['Granted'] }, { consent: 'Unknown' }, { captions: [] }, { captions: { 'NOT-SELECTED': 'Unrelated evidence' } }, { captions: { 'ASSET-KEN-001': 42 } }, { requestId: '' }, { requestId: 42 }
  ])('rejects invalid visit metadata before recording any project mutation: %j', invalid => {
    const before = structuredClone(project());
    expect(() => save({ ...payload(), ...invalid })).toThrow();
    expect(project()).toEqual(before);
  });

  it('rejects evidence from a different project without recording the visit', () => {
    const before = structuredClone(project()), foreign = state.assets.find(asset => asset.projectId === 'GEO-001')!;
    expect(() => save({ ...payload(), evidenceIds: [foreign.id], captions: { [foreign.id]: 'Unrelated evidence' } })).toThrow(/Evidence must belong to this project/);
    expect(project()).toEqual(before);
  });

  it('keeps existing clients without request IDs working with ordinary version checks', () => {
    const body = payload(); delete body.requestId; delete body.consent; delete body.captions;
    const count = project().visits.length; save(body);
    expect(project().visits.at(-1)).toMatchObject({ consent: 'Not recorded', captions: {} });
    expect(project().visits.at(-1)?.requestId).toBeUndefined();
    expect(() => save(body)).toThrow(/Reload before saving/);
    expect(project().visits).toHaveLength(count + 1);
  });

  it('keeps omitted location and author defaults stable when project context changes before retry', () => {
    const body = payload(); delete body.location; delete body.contributor; save(body);
    project().location = { ...project().location, latitude: null, longitude: null, sensitive: false }; project().version++;
    actor('amina').name = 'Updated account display name'; const persisted = structuredClone(project());
    save(body);
    expect(project()).toEqual(persisted);
  });

  it('preserves private visit data internally while hiding restricted evidence captions and coordinates from a viewer', () => {
    const asset = state.assets.find(asset => asset.id === 'ASSET-KEN-001')!; asset.classification = 'Restricted';
    save(payload()); const before = structuredClone(project());
    const viewer = structuredClone(actor('amina'));
    viewer.assignments = viewer.assignments.map(assignment => ({ ...assignment, role: 'portfolio-viewer', authorities: [] }));
    const visible = projectView(state, viewer, project()).visits.at(-1)!;
    expect(visible).toMatchObject({ evidenceIds: [], captions: {}, location: { sensitive: true, latitude: null, longitude: null }, consent: 'Granted' });
    expect(project()).toEqual(before);
    expect(project().visits.at(-1)?.captions?.[asset.id]).toBe('Nursery monitoring notes shared with consent.');
    expect(project().visits.at(-1)?.location.latitude).not.toBeNull();
  });
});
