import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { batchProjects, createProject, manageAssignment, mutateProjectSection, projectView, updateProject, uploadAsset } from '../server/domain';
import { applyFinancialBatch, retryFinanceSource } from '../server/financial-source';
import { Store } from '../server/store';
import { createFixtures } from '../shared/fixtures';
import { CORE_ROLES, type Account, type CoreState, type Project } from '../shared/model';
import { effectiveProjectPlan } from '../shared/plan';
import { effectiveActions } from '../shared/policy';

let state: CoreState;
beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date('2026-10-21T12:00:00Z')); state = createFixtures(); });
afterEach(() => vi.useRealTimers());
const actor = (id = 'amina') => state.accounts.find(account => account.id === id)!;
const project = () => state.projects.find(project => project.id === 'KEN-001')!;
const authority = (system: 'Quantum' | 'PIMS+' = 'PIMS+') => ({ system, sourceId: `${system}-SOURCE-001`, asOf: '2026-10-20T07:00:00.000Z' });
const section = (name: string, body: Record<string, unknown>, itemId?: string, action?: string, account = actor()) => mutateProjectSection(state, account, project().id, name, itemId, action, { expectedVersion: project().version, ...body });
const administratorWithEditorRole = (): Account => ({ ...actor('admin'), assignments: [...actor('admin').assignments, ...actor().assignments, ...actor('it').assignments] });

describe('F036 corporate financial records remain one-way and read-only', () => {
  it.each(CORE_ROLES)('does not grant %s a corporate transaction write path', role => {
    const account = state.accounts.find(account => account.assignments.some(assignment => assignment.role === role))!;
    project().sourceAuthority = { summary: authority() };
    const before = structuredClone(project());
    expect(() => updateProject(state, account, before.id, { expectedVersion: before.version, finance: { ...before.finance, payment: 1, transactions: [] } })).toThrow();
    expect(() => updateProject(state, account, before.id, { expectedVersion: before.version, summary: 'Overwrite imported PIMS+ value' })).toThrow();
    expect(() => mutateProjectSection(state, account, before.id, 'transactions', before.finance.transactions[0].id, undefined, { expectedVersion: before.version, amount: 1 })).toThrow();
    expect(project()).toEqual(before);
    expect(effectiveActions(account).some(action => /quantum|pims|transaction.*write/i.test(action))).toBe(false);
  });

  it('does not give combined programme, editor and IT administration an override', () => {
    const account = administratorWithEditorRole(), before = structuredClone(project());
    for (const key of ['finance', 'transactions', 'imports', 'allocation', 'commitment', 'obligation', 'expenditure', 'payment']) {
      expect(() => updateProject(state, account, before.id, { expectedVersion: before.version, [key]: 1 })).toThrow(/read-only/);
      expect(() => section('discrepancies', { note: 'Must not persist', [key]: 1 }, 'DIS-KEN-001', undefined, account)).toThrow(/read-only/);
    }
    expect(project()).toEqual(before);
  });

  it('keeps local discrepancy explanations and instalment revisions separate from corporate amounts and identifiers', () => {
    const p = project(), source = structuredClone(p.finance), instalment = p.instalments[1], beforeInstalment = structuredClone(instalment);
    section('discrepancies', { note: 'Operations asked to check the source invoice; no amount changed locally.' }, 'DIS-KEN-001');
    expect(p.finance.transactions).toEqual(source.transactions);
    expect(p.finance.discrepancies[0]).toMatchObject({ status: 'Explained', recordedBy: 'amina', note: 'Operations asked to check the source invoice; no amount changed locally.' });
    const financeWithExplanation = structuredClone(p.finance);
    section('instalments', { amount: instalment.amount + 25, reason: 'Correct the locally maintained schedule transcription.' }, instalment.id);
    expect(p.finance).toEqual(financeWithExplanation);
    expect(instalment.revisions?.at(-1)).toMatchObject({ actorId: 'amina', before: beforeInstalment, reason: 'Correct the locally maintained schedule transcription.' });
    expect(p.history.at(-1)).toMatchObject({ actorId: 'amina', assignmentId: 'AS-AMINA-KEN', action: 'finance.request' });
    expect((p.history.at(-1)?.before as Project).instalments.find(row => row.id === instalment.id)?.amount).toBe(beforeInstalment.amount);
    expect((p.history.at(-1)?.after as Project).instalments.find(row => row.id === instalment.id)?.amount).toBe(beforeInstalment.amount + 25);
  });

  it('applies a corrected source version without rewriting prior imports or local correction history', () => {
    const p = project(); updateProject(state, actor(), p.id, { expectedVersion: p.version, title: 'Corrected local project title' });
    const localEvent = structuredClone(p.history.at(-1));
    applyFinancialBatch(p, state.financeSourceFixtures![0]); const originalImport = structuredClone(p.finance.imports![0]);
    const corrected = structuredClone(state.financeSourceFixtures![0]); corrected.id = 'CORRECTED-SOURCE-V2'; corrected.asOf = '2026-10-21T11:00:00.000Z'; corrected.rows.find(row => row.type === 'Payment')!.amount += 100;
    const previousPayment = p.finance.payment!; applyFinancialBatch(p, corrected);
    expect(p.finance.payment).toBe(previousPayment + 100);
    expect(p.finance.imports![0]).toEqual(originalImport);
    expect(p.finance.imports!.at(-1)).toMatchObject({ batchId: corrected.id, asOf: corrected.asOf, status: 'Imported' });
    expect(p.title).toBe('Corrected local project title'); expect(p.history).toContainEqual(localEvent);
    expect(p.history.at(-1)).toMatchObject({ actorId: 'financial-source', action: 'financial-source.import' });
  });

  it('limits IT refresh to configured source reads, with no corporate access or transaction authority', () => {
    const fixtures = structuredClone(state.financeSourceFixtures);
    const result = retryFinanceSource(state, actor('it'), 'JOB-IMPORT');
    expect(result.externalRequests).toBe(0); expect(result.source).toBe('Quantum fixture');
    expect(JSON.stringify(result)).not.toContain('transactions'); expect(state.financeSourceFixtures).toEqual(fixtures);
    expect(() => manageAssignment(state, actor('admin'), { accountId: 'grantee', assignment: { id: 'NO-QUANTUM', role: 'programme-editor', scope: { agencyId: 'UNDP', countryCodes: ['KEN'] }, authorities: ['quantum-write'], active: true } })).toThrow(/authorities/);
    expect(actor('grantee').assignments.some(assignment => assignment.id === 'NO-QUANTUM')).toBe(false);
  });
});

describe('F071 imported project values and local correction provenance', () => {
  it.each(['Quantum', 'PIMS+'] as const)('protects %s project fields before any local fields are mutated, including combined administration', system => {
    const p = project(); p.sourceAuthority = { title: authority(system), 'location.latitude': authority(system) }; const before = structuredClone(p);
    expect(() => updateProject(state, administratorWithEditorRole(), p.id, { expectedVersion: p.version, summary: 'Must not persist', title: 'Corporate overwrite' })).toThrow(/maintained in/);
    expect(() => updateProject(state, actor(), p.id, { expectedVersion: p.version, location: { latitude: -3, longitude: 39 } })).toThrow(/maintained in/);
    expect(p).toEqual(before);
    updateProject(state, actor(), p.id, { expectedVersion: p.version, summary: 'Corrected locally maintained explanation' });
    expect(p.title).toBe(before.title); expect(p.sourceAuthority).toEqual(before.sourceAuthority);
    expect(p.history.at(-1)).toMatchObject({ actorId: 'amina', assignmentId: 'AS-AMINA-KEN', before: { summary: before.summary }, after: { summary: 'Corrected locally maintained explanation' } });
  });

  it('rejects creating, removing or relabelling source-authority metadata through Core writes', () => {
    const p = project(); p.sourceAuthority = { title: authority() }; const before = structuredClone(state.projects);
    for (const sourceAuthority of [{}, null, { title: { system: 'Local', sourceId: '', asOf: '' } }, { inventedField: authority() }]) {
      expect(() => updateProject(state, actor(), p.id, { expectedVersion: p.version, sourceAuthority })).toThrow(/read-only/);
      expect(() => createProject(state, actor(), { organizationId: p.organizationId, title: 'Forged source record', sourceAuthority })).toThrow(/read-only/);
      expect(() => section('requests', { amount: 100, currency: 'USD', sourceAuthority })).toThrow(/read-only/);
    }
    expect(state.projects).toEqual(before);
  });

  it('allows local fields in a normal form save when the submitted corporate fields are unchanged', () => {
    const p = project(); p.sourceAuthority = { title: authority(), 'location.latitude': authority() }; const title = p.title, latitude = p.location.latitude;
    updateProject(state, actor(), p.id, { expectedVersion: p.version, title, summary: 'Corrected local context', location: { ...p.location, name: 'Updated local place description' } });
    expect(p).toMatchObject({ title, summary: 'Corrected local context', location: { latitude, name: 'Updated local place description' } });
    expect(p.sourceAuthority).toEqual({ title: authority(), 'location.latitude': authority() });
  });

  it.each(['preview', 'apply'] as const)('rejects a batch %s that includes a source-owned field before changing any row', mode => {
    const projects = state.projects.filter(p => ['KEN-001', 'KEN-002'].includes(p.id)); projects[1].sourceAuthority = { theme: authority() }; const before = structuredClone(projects);
    expect(() => batchProjects(state, actor(), { mode, ids: projects.map(p => p.id), versions: Object.fromEntries(projects.map(p => [p.id, p.version])), patch: { theme: 'Corporate overwrite' } })).toThrow(/maintained in PIMS/);
    expect(projects).toEqual(before);
    expect(() => batchProjects(state, actor(), { mode, ids: [project().id], patch: { sourceAuthority: {} } })).toThrow(/theme, lead and strategy only/);
  });

  it('blocks proposals and approval of source-owned plan values while permitting rejection with history', () => {
    const p = project(); p.sourceAuthority = { grantAmount: authority('Quantum') }; const before = structuredClone(p);
    expect(() => section('changes', { field: 'grantAmount', proposed: 1, reason: 'Local override', effectiveDate: '2026-10-21' })).toThrow(/maintained in Quantum/);
    expect(p).toEqual(before);
    p.changes.push({ id: 'PRIOR-PROPOSAL', field: 'grantAmount', before: p.grantAmount, proposed: 1, reason: 'Submitted before source ownership was established', effectiveDate: '2026-10-21', status: 'Proposed', proposedBy: 'amina' });
    const pending = structuredClone(p);
    expect(() => section('changes', { decision: 'Approved' }, 'PRIOR-PROPOSAL', 'decision')).toThrow(/maintained in Quantum/);
    expect(p).toEqual(pending);
    section('changes', { decision: 'Rejected' }, 'PRIOR-PROPOSAL', 'decision');
    expect(p.grantAmount).toBe(before.grantAmount); expect(p.changes[0].status).toBe('Rejected'); expect(p.history.at(-1)?.actorId).toBe('amina');
  });

  it.each(['grantAmount', 'plannedStart', 'revisedEnd'] as const)('does not overlay an older approved local %s change on a newer imported value', field => {
    const p = project(), sourceValue = field === 'grantAmount' ? 35000 : '2026-08-01', prior = field === 'grantAmount' ? 10000 : '2025-08-01', proposed = field === 'grantAmount' ? 15000 : '2025-09-01';
    Object.assign(p, { [field]: sourceValue, sourceAuthority: { [field]: authority('Quantum') } });
    p.changes = [{ id: 'OLD-APPROVED', field, before: prior, proposed, reason: 'Historic local plan decision', effectiveDate: '2026-01-01', status: 'Approved', proposedBy: 'amina', decidedBy: 'amina', decidedAt: '2025-12-01T00:00:00Z' }];
    const before = structuredClone(p), resolved = effectiveProjectPlan(p, '2026-10-21');
    expect(resolved[field]).toBe(sourceValue); expect(resolved.changes).toEqual(before.changes); expect(p).toEqual(before);
    delete p.sourceAuthority; expect(effectiveProjectPlan(p, '2026-10-21')[field]).toBe(proposed);
  });

  it.each([
    { section: 'issues', field: 'issues', body: { title: 'Overwrite source risk', severity: 'Low', dueDate: '2026-10-21' } },
    { section: 'instalments', field: 'instalments', body: { label: 'Override', amount: 1, currency: 'USD', dueDate: '2026-10-21' } },
    { section: 'closure', field: 'status', body: { technicalReportAccepted: true, financialClearance: true, assetsResolved: true, close: true } },
    { section: 'observations', field: 'indicators', body: { indicatorId: 'KEN-001-I1', value: 1, date: '2026-10-21' } }
  ])('guards source-owned $field through the $section action', scenario => {
    const p = project(); p.sourceAuthority = { [scenario.field]: authority() }; const before = structuredClone(p);
    expect(() => section(scenario.section, scenario.body)).toThrow(/maintained in PIMS/); expect(p).toEqual(before);
  });

  it('does not attach uploaded evidence to an imported activity collection', () => {
    const p = project(); p.sourceAuthority = { activities: authority() }; const before = structuredClone(state), store = new Store(':memory:');
    try { expect(() => uploadAsset(store, state, actor(), p.id, 'project', Buffer.from('Local evidence'), { name: 'note.txt', mime: 'text/plain', activityId: 'KEN-001-A2' })).toThrow(/maintained in PIMS/); expect(state).toEqual(before); }
    finally { store.close(); }
  });

  it('does not expose financial source identifiers through a role that cannot read finance', () => {
    const p = project(); p.sourceAuthority = { title: authority(), grantAmount: authority('Quantum'), 'finance.payment': authority('Quantum') };
    const copy = projectView(state, actor('content'), p); expect(copy.sourceAuthority).toEqual({ title: authority() }); expect(p.sourceAuthority.grantAmount).toBeDefined();
  });
});

describe('programme roles for personnel hosted outside UNDP offices', () => {
  it('grants the same scoped role independently of the person’s email or host organization', () => {
    const external: Account = { id: 'hosted-coordinator', name: 'Partner-hosted coordinator', initials: 'PC', email: 'coordinator@host-institution.example.test', assignments: [] }; state.accounts.push(external);
    manageAssignment(state, actor('admin'), { accountId: external.id, assignment: { id: 'HOSTED-KEN', role: 'programme-editor', scope: { agencyId: 'UNDP', countryCodes: ['KEN'] }, authorities: [], active: true } });
    const p = project(), source = structuredClone(p.finance); updateProject(state, external, p.id, { expectedVersion: p.version, title: 'Locally corrected by the assigned coordinator' });
    expect(p.history.at(-1)).toMatchObject({ actorId: external.id, assignmentId: 'HOSTED-KEN' }); expect(p.finance).toEqual(source);
    const foreign = state.projects.find(p => p.id === 'GEO-001')!;
    expect(() => updateProject(state, external, foreign.id, { expectedVersion: foreign.version, title: 'Outside assignment' })).toThrow(/not found in your assignment/);
    expect(() => section('changes', { decision: 'Approved' }, 'missing', 'decision', external)).toThrow(/outside your assignment/);
    expect(effectiveActions(external)).not.toContain('system.retry');
  });
});
