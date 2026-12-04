import { beforeEach, describe, expect, it } from 'vitest';
import type { CoreState } from '../shared/model';
import { createReviewState } from '../testing/dataset';
import { structureMutation, structureView } from '../server/structure';
import { areaTabs } from '../client/Areas';
import { bootstrap } from '../server/domain';
import { Store } from '../server/store';

let state: CoreState; const who = (id: string) => state.accounts.find(a => a.id === id)!;
const run = (id: string, path: string, body: Record<string, unknown> = {}) => structureMutation(state, who(id), ['structure', ...path.split('/')], body) as any;
const refused = (id: string, path: string, body: Record<string, unknown> = {}) => { try { run(id, path, body); return ''; } catch (error) { return (error as Error).message; } };
beforeEach(() => { state = createReviewState(); });

describe('seven areas: records added with the structure', () => {
  it('shows each person only what their assignment covers', () => {
    const view = (id: string) => structureView(state, who(id));
    expect(view('amina').enquiries.every(e => e.countryCode === 'KEN')).toBe(true); expect(view('admin').enquiries.length).toBeGreaterThan(view('amina').enquiries.length);
    expect(view('grantee').enquiries).toEqual([]); expect(view('grantee').visits.every(v => v.projectId === 'KEN-001' && v.shared)).toBe(true); expect(view('grantee').workPlans).toEqual([]);
    expect(view('viewer').risks).toEqual([]); expect(view('content').visits).toEqual([]); expect(view('it').cycles).toEqual([]);
    expect(view('reviewer').visits.every(v => v.projectId === 'KEN-001')).toBe(true); expect(view('nsc-member').workPlans.map(w => w.countryCode)).toEqual(['KEN']);
  });
  it('lets the assistant record an enquiry and the coordinator accept it into a draft application', () => {
    const enquiry = run('editor-no-approval', 'enquiries', { countryCode: 'KEN', channel: 'Phone', organizationName: 'Lamu Beach Wardens', summary: 'Asked about turtle nesting patrols.' });
    expect(enquiry.status).toBe('Received'); expect(refused('editor-no-approval', `enquiries/${enquiry.id}/close`, { note: 'No.' })).toMatch(/National Coordinator/);
    expect(refused('grantee', 'enquiries', { countryCode: 'KEN', channel: 'Phone', organizationName: 'x', summary: 'y' })).toMatch(/country team/);
    const before = state.applications.length, accepted = run('amina', `enquiries/${enquiry.id}/accept`, { organizationId: 'ORG-KEN-003', callId: 'CALL-KEN-2026', title: 'Turtle patrols' });
    expect(accepted.status).toBe('Accepted'); expect(state.applications).toHaveLength(before + 1); const application = state.applications.find(a => a.id === accepted.applicationId)!;
    expect(application).toMatchObject({ status: 'Draft', title: 'Turtle patrols', organizationId: 'ORG-KEN-003' }); expect(application.onBehalfOf).toMatch(/phone/);
    expect(refused('amina', `enquiries/${enquiry.id}/close`, { note: 'Again.' })).toMatch(/already been decided/);
  });
  it('plans, writes up, signs off and closes the follow-up of a monitoring visit', () => {
    const visit = run('editor-no-approval', 'visits', { projectId: 'KEN-001', plannedDate: '2027-01-20', purpose: 'Check plots.', assignedTo: 'reviewer' });
    expect(refused('amina', `visits/${visit.id}/sign-off`)).toMatch(/written up/);
    expect(refused('reviewer', `visits/${visit.id}/record`, { visitDate: '2099-01-01', findings: 'x' })).toMatch(/future/);
    run('reviewer', `visits/${visit.id}/record`, { visitDate: new Date().toISOString().slice(0, 10), findings: 'Plots replanted.', actions: [{ text: 'Replace tags', owner: 'Collective', dueDate: '2027-02-01' }] });
    expect(refused('editor-no-approval', `visits/${visit.id}/sign-off`)).toMatch(/National Coordinator/);
    expect(run('amina', `visits/${visit.id}/sign-off`).status).toBe('Signed off');
    const action = state.structure!.visits.find(v => v.id === visit.id)!.actions[0]; expect(refused('grantee', `visits/${visit.id}/actions`, { actionId: action.id, note: 'Done' })).toMatch(/country team/);
    run('editor-no-approval', `visits/${visit.id}/actions`, { actionId: action.id, note: 'Tags replaced.' }); expect(state.structure!.visits.find(v => v.id === visit.id)!.actions[0].closedByName).toBe('Lena Otieno');
    expect(structureView(state, who('grantee')).visits.find(v => v.id === visit.id)?.findings).toBe('Plots replanted.');
  });
  it('closes an ordinary risk in the country and a serious one only with the programme administrator', () => {
    const risk = run('amina', 'risks', { projectId: 'KEN-001', kind: 'Safeguard', severity: 'High', title: 'Access dispute', condition: 'Sign an agreement.', owner: 'Collective', dueDate: '2027-01-31' });
    run('grantee', `risks/${risk.id}/evidence`, { evidence: 'Agreement signed, copy uploaded.' });
    expect(refused('amina', `risks/${risk.id}/close`, { note: 'Done' })).toMatch(/programme administrator/); expect(run('admin', `risks/${risk.id}/close`, { note: 'Agreement checked.' }).status).toBe('Closed');
    const low = run('amina', 'risks', { projectId: 'KEN-001', kind: 'Risk', severity: 'Low', title: 'Late seedlings', condition: 'Order early.', owner: 'Collective', dueDate: '2027-01-31' });
    expect(refused('editor-no-approval', `risks/${low.id}/close`, { note: 'x' })).toMatch(/National Coordinator/); expect(run('amina', `risks/${low.id}/close`, { note: 'Ordered.' }).closedByName).toBe('Amina Hassan');
  });
  it('moves a work plan from draft to locked, with a return on the way', () => {
    const plan = state.structure || (structureView(state, who('admin')), null); void plan; const id = structureView(state, who('amina')).workPlans[0].id;
    run('editor-no-approval', `work-plans/${id}/lines`, { lines: [{ category: 'Grants to communities', description: 'New grants', amount: 150000 }, { category: 'Other', description: 'Audit', amount: 5000 }], note: '' });
    expect(refused('editor-no-approval', `work-plans/${id}/submit`)).toMatch(/National Coordinator/); run('amina', `work-plans/${id}/submit`);
    expect(refused('amina', `work-plans/${id}/approve`)).toMatch(/programme administrator/); expect(refused('editor-no-approval', `work-plans/${id}/lines`, { lines: [{ category: 'Other', description: 'x', amount: 1 }] })).toMatch(/submitted/);
    run('admin', `work-plans/${id}/return`, { note: 'Explain the audit line.' }); expect(state.structure!.workPlans.find(w => w.id === id)).toMatchObject({ status: 'Draft', returnNote: 'Explain the audit line.' });
    run('amina', `work-plans/${id}/submit`); expect(run('admin', `work-plans/${id}/approve`).status).toBe('Approved');
  });
  it('needs a second administrator for an allocation change', () => {
    const own = run('admin', 'allocations', { countryCode: 'KEN', kind: 'Increase', amount: 25000, phase: 'OP8', funding: 'CORE', reason: 'Mid-year release.' });
    expect(refused('admin', `allocations/${own.id}/approve`)).toMatch(/second administrator/); expect(refused('amina', 'allocations', { countryCode: 'KEN', kind: 'Increase', amount: 1, phase: 'OP8', funding: 'CORE', reason: 'x' })).toMatch(/programme administrator/);
    const other = structureView(state, who('admin')).allocationChanges.find(c => c.status === 'Proposed' && c.proposedBy !== 'admin')!; expect(run('admin', `allocations/${other.id}/approve`).status).toBe('Approved');
  });
  it('takes a country through the annual report and publishes only when every country is validated', () => {
    const cycle = structureView(state, who('admin')).cycles[0];
    run('editor-no-approval', `cycles/${cycle.id}/KEN/save`, { projectIds: ['KEN-001', 'KEN-002', 'GEO-001'], narrative: 'Two grants delivered restoration and energy results this year, with validated figures.' });
    expect(state.structure!.cycles[0].submissions.find(s => s.countryCode === 'KEN')!.projectIds).toEqual(['KEN-001', 'KEN-002']);
    expect(refused('editor-no-approval', `cycles/${cycle.id}/KEN/endorse`)).toMatch(/National Coordinator/); run('amina', `cycles/${cycle.id}/KEN/endorse`);
    expect(refused('admin', `cycles/${cycle.id}/publish`)).toMatch(/not yet validated/); expect(run('admin', `cycles/${cycle.id}/KEN/validate`).status).toBe('Validated');
    expect(refused('editor-no-approval', `cycles/${cycle.id}/KEN/save`, { projectIds: [], narrative: '' })).toMatch(/endorsed/);
  });
  it('validates a reported value once, and checks that a breakdown adds up', () => {
    const p = state.projects.find(x => x.id === 'KEN-001')!, people = p.indicators.find(i => i.definitionId === 'IND-PEOPLE')!, latest = people.observations.at(-1)!;
    expect(refused('grantee', `results/${latest.id}/disaggregation`, { women: 1, men: 1, youth: 0, indigenous: 0 })).toMatch(/add up/);
    const value = latest.value as number; run('grantee', `results/${latest.id}/disaggregation`, { women: value - 10, men: 10, youth: 5, indigenous: 0 });
    expect(refused('editor-no-approval', `results/${latest.id}/validate`)).toMatch(/National Coordinator/); run('amina', `results/${latest.id}/validate`);
    expect(refused('amina', `results/${latest.id}/validate`)).toMatch(/already validated/); expect(refused('grantee', `results/${latest.id}/disaggregation`, { women: value, men: 0, youth: 0, indigenous: 0 })).toMatch(/validated/);
  });
  it('keeps the two added parts of an application with the application', () => {
    expect(run('grantee', 'extras/APP-KEN-002', { affected: 'Fishers using the creek.', consent: 'Held and recorded' })).toMatchObject({ affected: 'Fishers using the creek.', consent: 'Held and recorded' });
    expect(refused('grantee', 'extras/APP-KEN-001', { affected: 'x' })).toMatch(/submitted/); expect(refused('npl-grantee', 'extras/APP-KEN-002', { affected: 'x' })).toMatch(/not found/);
    expect(structureView(state, who('nsc-chair')).extras['APP-KEN-001'].consent).toBe('Held and recorded');
  });
  it('gives each user type the areas and pages of the structure', () => {
    const store = new Store(':memory:', () => ({ state: createReviewState(), files: [] }));
    const tabs = (id: string) => { const data = bootstrap(store, store.read().accounts.find(a => a.id === id)!); return Object.fromEntries((['applications', 'grants', 'finance', 'reporting', 'programme', 'library'] as const).map(area => [area, areaTabs(area, data).map(t => t[0])])); };
    expect(tabs('grantee')).toEqual({ applications: ['applications', 'calls'], grants: ['grants'], finance: [], reporting: [], programme: [], library: [] });
    expect(tabs('amina')).toEqual({ applications: ['applications', 'enquiries', 'calls'], grants: ['grants', 'monitoring', 'risks'], finance: ['requests', 'budget', 'feed', 'work-plan'], reporting: ['portfolio', 'results', 'reports', 'annual', 'dates', 'quality'], programme: ['overview', 'strategies', 'organizations', 'people', 'indicators'], library: ['documents', 'story-checks'] });
    expect(tabs('editor-no-approval')).toEqual(tabs('amina'));
    expect(tabs('nsc-chair')).toMatchObject({ applications: ['applications', 'calls'], grants: ['grants', 'monitoring', 'risks'], finance: ['requests', 'work-plan'], library: [] });
    expect(tabs('reviewer')).toEqual({ applications: ['applications'], grants: ['grants', 'monitoring', 'risks'], finance: [], reporting: ['results'], programme: [], library: [] });
    expect(tabs('viewer')).toMatchObject({ applications: ['applications', 'calls'], grants: ['grants', 'monitoring'], finance: ['requests', 'budget', 'work-plan'], reporting: ['portfolio', 'results', 'reports', 'annual', 'dates'], library: ['documents'] });
    expect(tabs('content')).toEqual({ applications: [], grants: ['grants'], finance: [], reporting: [], programme: [], library: ['documents', 'publishing', 'newsletters'] });
    expect(tabs('it')).toEqual({ applications: [], grants: [], finance: [], reporting: [], programme: [], library: [] }); store.close();
  });
});

describe('country check of stories', () => {
  it('is asked by the content editor and answered by the National Coordinator, who reads the story without a publishing role', () => {
    const view = (id: string) => structureView(state, who(id)).storyChecks;
    expect(view('amina').map(c => c.status).sort()).toEqual(['Confirmed', 'Correction requested', 'Requested']); expect(view('amina').find(c => c.publicationId === 'PUB-KEN-STORY-REVIEW')!.body).toMatch(/restoration/);
    expect(view('grantee')).toEqual([]); expect(view('nino')).toEqual([]); expect(view('content').length).toBe(3);
    expect(refused('amina', 'stories/PUB-KEN-STORY-DRAFT/request', { question: 'Check it.' })).toMatch(/content editor/);
    expect(refused('content', 'stories/PUB-KEN-STORY-REVIEW/confirm')).toMatch(/National Coordinator/); expect(refused('editor-no-approval', 'stories/PUB-KEN-STORY-REVIEW/confirm')).toMatch(/National Coordinator/);
    expect(refused('amina', 'stories/PUB-KEN-STORY-REVIEW/correct', {})).toMatch(/what needs correcting/);
    expect(run('amina', 'stories/PUB-KEN-STORY-REVIEW/confirm', { note: 'Checked with the group.' })).toMatchObject({ status: 'Confirmed', decidedByName: 'Amina Hassan' });
    expect(refused('amina', 'stories/PUB-KEN-STORY-REVIEW/confirm')).toMatch(/answered/);
    expect(run('content', 'stories/PUB-KEN-STORY-DRAFT/request', { question: 'Is the nursery named correctly?' })).toMatchObject({ status: 'Requested', countryCode: 'KEN' });
    expect(run('content', 'stories/PUB-KEN-STORY-RETURNED/request', { question: 'Corrected: 8 enterprises.' })).toMatchObject({ status: 'Requested' }); expect(view('amina').filter(c => c.status === 'Requested')).toHaveLength(2);
    expect(refused('content', 'stories/PUB-KEN-STORY-PUBLISHED/request', { question: 'x' })).toMatch(/already published/);
  });
});

describe('demonstration preparation', () => {
  it('leaves one committee decision waiting for the chair without touching the dataset the tests use', async () => {
    const { createReviewState } = await import('../testing/dataset'); const { prepareDemonstration } = await import('../testing/demonstration'); const { openNscSession } = await import('../shared/gms');
    const plain = createReviewState(), prepared = prepareDemonstration(createReviewState()), find = (s: typeof plain) => s.applications.find(a => a.id === 'APP-KEN-003')!;
    expect(openNscSession(find(plain))).toBeNull();
    const session = openNscSession(find(prepared))!; expect(session.outcome).toBe('Approved'); expect(session.chairId).toBe('nsc-chair'); expect(session.quorumMet).toBe(true); expect(find(prepared).status).toBe('In review');
    expect(prepareDemonstration(prepared).applications.find(a => a.id === 'APP-KEN-003')!.nscSessions).toHaveLength(1);
  });
});

describe('page map', () => {
  it('shows each user type the area tabs the build really gives them, and nothing else', async () => {
    const { MAP_PAGES, MAP_TABS, MAP_USERS, mapHref, mapLevel, mapNote, mapOnRecord } = await import('../shared/page-map'); const store = new Store(':memory:', () => ({ state: createReviewState(), files: [] }));
    const differences: string[] = [];
    for (const user of MAP_USERS) { if (!user.account) continue; const data = bootstrap(store, store.read().accounts.find(a => a.id === user.account)!);
      for (const [page, [area, tab]] of Object.entries(MAP_TABS)) { if (mapOnRecord(page, user.id)) continue; const built = areaTabs(area as never, data).some(t => t[0] === tab), mapped = !!mapLevel(page, user.id); if (built !== mapped) differences.push(`${user.name}: ${page} ${built ? 'is in the build but not on the map' : 'is on the map but not in the build'}`); }
      const listed = user.nav.flatMap(group => group[1]), shown = MAP_PAGES.filter(p => mapLevel(p.id, user.id)).map(p => p.id); expect([...listed].sort(), user.name).toEqual([...shown].sort());
      for (const page of shown) { expect(mapNote(page, user.id), `${user.name} ${page}`).not.toBe(''); if (!['search', 'notifications'].includes(page)) expect(mapHref(page, user.id), `${user.name} ${page}`).toMatch(/^\//); } }
    expect(differences).toEqual([]);
  });
});

describe('where an application stands', () => {
  it('names the stage, the next step and who it is waiting on', async () => {
    const { applicationStanding } = await import('../shared/pipeline'); const { prepareDemonstration } = await import('../testing/demonstration');
    const prepared = prepareDemonstration(createReviewState()), label = (id: string) => prepared.accounts.find(a => a.id === id)?.title, of = (id: string) => applicationStanding(prepared.applications.find(a => a.id === id)!, label);
    expect(of('APP-KEN-002')).toMatchObject({ stage: 'draft', waitingOn: 'Applicant' });
    expect(of('APP-KEN-003')).toMatchObject({ stage: 'decision', next: 'Confirm the minuted decision', waitingOn: 'NSC chair', filed: 2, panel: 2 });
    expect(of('APP-KEN-001')).toMatchObject({ stage: 'review', next: '0 of 2 scorecards filed', waitingOn: 'Committee' });
    expect(of('APP-KEN-AWARD-001')).toMatchObject({ stage: 'approved', next: 'Grant registered', waitingOn: '' });
    const stages = prepared.applications.filter(a => a.countryCode === 'KEN').map(a => applicationStanding(a, label).stage); expect(new Set(stages)).toEqual(new Set(['draft', 'review', 'decision', 'approved', 'closed']));
    const open = { ...prepared.applications.find(a => a.id === 'APP-KEN-001')!, screening: [{ rule: 'Registered organisation', outcome: 'Pending' as const, note: '' }] }; expect(applicationStanding(open as never, label)).toMatchObject({ stage: 'screening', waitingOn: 'Country team' });
  });
});
