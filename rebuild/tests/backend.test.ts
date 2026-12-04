import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AddressInfo } from 'node:net';
import JSZip from 'jszip';
import { createCoreServer } from '../server/app';
import { Store } from '../server/store';
import { can, canGrantAssignment } from '../shared/policy';
import type { Bootstrap, Project } from '../shared/model';

let store: Store;
let server: ReturnType<typeof createCoreServer>['server'];
let base: string;
let tokens: Record<string, string>;
beforeEach(async () => { store = new Store(':memory:'); ({ server } = createCoreServer(store, { staticRoot: process.cwd() })); await new Promise<void>((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); }); base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/core`; tokens = {}; });
afterEach(async () => { vi.useRealTimers(); server.closeAllConnections(); await new Promise<void>(resolve => server.close(() => resolve())); store.close(); });
async function call(account: string | null, path: string, method = 'GET', body?: unknown) { if (account && !tokens[account]) tokens[account] = store.createSession(account).token; return fetch(base + path, { method, headers: { 'Content-Type': 'application/json', ...(account ? { Authorization: `Bearer ${tokens[account]}` } : {}) }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) }); }
async function data<T = any>(account: string, path = '/bootstrap'): Promise<T> { const r = await call(account, path); expect(r.status).toBe(200); return r.json(); }
async function upload(account: string, projectId: string, assetId: string, content: string, extra: Record<string, string> = {}) { if (!tokens[account]) tokens[account] = store.createSession(account).token; return fetch(`${base}/assets/upload`, { method: 'POST', headers: { Authorization: `Bearer ${tokens[account]}`, 'Content-Type': 'text/plain', 'x-project-id': projectId, 'x-asset-id': assetId, 'x-filename': 'field-notes.txt', ...extra }, body: content }); }

describe('session and per-assignment access', () => {
  it('issues account-bound tokens; ignores forged scope headers and rejects foreign origins', async () => {
    expect((await call(null, '/bootstrap')).status).toBe(401);
    const login = await call(null, '/session', 'POST', { accountId: 'grantee', role: 'programme-editor', countryCodes: ['GEO'] }); const session = await login.json();
    const r = await fetch(base + '/projects/GEO-001', { headers: { Authorization: `Bearer ${session.token}`, 'x-role': 'programme-editor', 'x-country': 'GEO' } }); expect(r.status).toBe(404);
    expect((await fetch(base + '/session', { headers: { Origin: 'https://other.example' } })).status).toBe(403);
  });
  it('keeps broad viewer and narrow editor scope separate', async () => {
    const b = await data<Bootstrap>('combined'); expect(b.projects).toHaveLength(6);
    expect(can(b.account, 'content.edit', { agencyId: 'UNDP', countryCode: 'KEN' })).toBe(true);
    expect(can(b.account, 'content.edit', { agencyId: 'UNDP', countryCode: 'GEO' })).toBe(false);
    expect((await call('combined', '/publishing', 'POST', { title: 'Cross-scope', countryCode: 'GEO', kind: 'Story' })).status).toBe(403);
  });
  it('keeps technical and public accounts out of business records', async () => {
    for (const id of ['it', 'public']) { const b = await data<Bootstrap>(id); expect(b.projects).toEqual([]); expect(b.applications).toEqual([]); expect(b.assets).toEqual([]); expect(b.reports).toEqual([]); }
    expect((await data<Bootstrap>('it')).technical?.services.length).toBeGreaterThan(0);
    expect((await call('it', '/projects/KEN-001')).status).toBe(404);
  });
  it('applies revoked and expired assignments on existing sessions', async () => {
    const b = await data<Bootstrap>('grantee'); expect(b.projects).toHaveLength(1);
    const admin = store.read().accounts.find(a => a.id === 'admin')!; const target = store.read().accounts.find(a => a.id === 'grantee')!;
    const assignment = { ...target.assignments[0], active: false };
    expect((await call('admin', '/admin/assignments', 'POST', { accountId: 'grantee', assignment })).status).toBe(200);
    expect((await data<Bootstrap>('grantee')).projects).toEqual([]);
    store.mutate(admin, 'test expiry', 'grantee', s => { s.accounts.find(a => a.id === 'grantee')!.assignments[0] = { ...assignment, active: true, expiresAt: '2020-01-01T00:00:00.000Z' }; });
    expect((await data<Bootstrap>('grantee')).projects).toEqual([]);
  });
  it('denies technical business grants and admin self escalation', async () => {
    const assignment = { id: 'NEW', role: 'programme-editor', active: true, scope: { agencyId: 'UNDP', countryCodes: ['KEN'] }, authorities: [] };
    expect((await call('it', '/admin/assignments', 'POST', { accountId: 'grantee', assignment })).status).toBe(403);
    expect((await call('admin', '/admin/assignments', 'POST', { accountId: 'admin', assignment })).status).toBe(403);
    const state = store.read(); const admin = state.accounts.find(a => a.id === 'admin')!; const it = state.accounts.find(a => a.id === 'it')!; expect(canGrantAssignment({ ...admin, assignments: [...admin.assignments, ...it.assignments] }, { ...assignment, role: 'programme-editor' })).toBe(true);
  });
  it('masks finance and protected locations in every project read/export', async () => {
    const b = await data<Bootstrap>('content'); const p = b.projects.find(p => p.id === 'KEN-003')!;
    expect(p.grantAmount).toBeNull(); expect(p.activities.every(a => a.plannedCost === null)).toBe(true); expect(p.finance.transactions).toEqual([]); expect(p.location.latitude).toBeNull();
    const r = await call('content', '/projects/KEN-001/export'); const zip = await JSZip.loadAsync(await r.arrayBuffer()); const exported = JSON.parse(await zip.file('project.json')!.async('string')); expect(exported.grantAmount).toBeNull();
  });
});

describe('canonical project mutations', () => {
  it('rejects stale writes and imported finance updates atomically', async () => {
    const p = await data<Project>('amina', '/projects/KEN-001'); const first = await call('amina', `/projects/${p.id}`, 'PATCH', { expectedVersion: p.version, title: 'Updated title' }); expect(first.status).toBe(200);
    expect((await call('amina', `/projects/${p.id}`, 'PATCH', { expectedVersion: p.version, title: 'Lost update' })).status).toBe(409);
    const current = await data<Project>('amina', `/projects/${p.id}`); expect(current.title).toBe('Updated title');
    expect((await call('amina', `/projects/${p.id}`, 'PATCH', { expectedVersion: current.version, finance: { payment: 0 } })).status).toBe(422);
    expect((await data<Project>('amina', `/projects/${p.id}`)).finance.payment).toBe(p.finance.payment);
  });
  it('limits grantee updates to agreed activities and preserves submission evidence rationale', async () => {
    const p = await data<Project>('grantee', '/projects/KEN-001'); const a = p.activities[1];
    expect((await call('grantee', `/projects/${p.id}/activities/${a.id}`, 'PATCH', { expectedVersion: p.version, title: 'Unauthorized plan' })).status).toBe(403);
    expect((await call('grantee', `/projects/${p.id}/activities`, 'POST', { expectedVersion: p.version, title: 'New plan' })).status).toBe(403);
    const r = await call('grantee', `/projects/${p.id}/activities/${a.id}/review`, 'POST', { expectedVersion: p.version, action: 'submit', evidenceRationale: 'Verified in meeting; consent excludes photographs.' }); expect(r.status).toBe(200); const next = await r.json();
    expect(next.activities[1].evidenceRationale).toContain('Verified in meeting');
    expect((await upload('grantee', p.id, 'new-submitted', 'bytes', { 'x-activity-id': a.id })).status).toBe(422);
    const accept = await call('reviewer', `/projects/${p.id}/activities/${a.id}/review`, 'POST', { expectedVersion: next.version, action: 'accept' }); expect(accept.status).toBe(200);
  });
  it('records nullable observations with a method and rejects invalid calendar dates', async () => {
    const p = await data<Project>('amina', '/projects/KEN-001'); const r = await call('amina', `/projects/${p.id}/observations`, 'POST', { expectedVersion: p.version, indicatorId: p.indicators[0].id, value: null, date: '2026-10-20', method: 'Estimated', narrative: 'Follow-up due' }); expect(r.status).toBe(200); const next = await r.json(); expect(next.indicators[0].observations.at(-1).value).toBeNull(); expect(next.indicators[0].observations.at(-1).method).toBe('Estimated');
    expect((await call('amina', `/projects/${p.id}/observations`, 'POST', { expectedVersion: next.version, indicatorId: p.indicators[0].id, value: 5, date: '2026-02-31' })).status).toBe(422);
  });
  it('keeps staff feedback private and anonymous contributor attribution explicit', async () => {
    let p = await data<Project>('amina', '/projects/KEN-001'); const r = await call('amina', `/projects/${p.id}/feedback`, 'POST', { expectedVersion: p.version, channel: 'Direct', summary: 'Private community concern', audience: 'Programme staff', consent: 'Anonymous', contributor: 'Sensitive name' }); expect(r.status).toBe(200); p = await r.json(); expect(p.feedback![0].contributor).toBe('Anonymous'); expect((await data<Project>('viewer', `/projects/${p.id}`)).feedback).toEqual([]);
    const update = await call('grantee', `/projects/${p.id}`, 'PATCH', { expectedVersion: p.version, summary: 'Community summary' }); expect(JSON.stringify(await update.json())).not.toContain('Private community concern');
  });
  it('reconciles multiple payments without writing the source ledger', async () => {
    let p = await data<Project>('amina', '/projects/KEN-001'); const ledger = structuredClone(p.finance.transactions); const r = await call('amina', `/projects/${p.id}/requests`, 'POST', { expectedVersion: p.version, amount: p.finance.payment, currency: p.currency, note: 'Combined payments' }); p = await r.json(); const request = p.paymentRequests.at(-1)!;
    const matched = await call('amina', `/projects/${p.id}/requests/${request.id}`, 'PATCH', { expectedVersion: p.version, transactionIds: ledger.filter(t => t.type === 'Payment').map(t => t.id), status: 'Matched' }); expect(matched.status).toBe(200); p = await matched.json(); expect(p.finance.transactions).toEqual(ledger);
  });
  it('revises planned instalments with reasons and keeps closure separate from payment', async () => {
    let p = await data<Project>('nino', '/projects/GEO-002'); expect(p.finance.payment).toBe(p.grantAmount); expect(p.status).toBe('Closing');
    const r = await call('nino', `/projects/${p.id}/instalments/${p.instalments[1].id}`, 'PATCH', { expectedVersion: p.version, amount: 10000, reason: 'Approved plan correction' }); expect(r.status).toBe(200); p = await r.json(); expect(p.instalments[1].revisions).toHaveLength(1);
    expect((await call('nino', `/projects/${p.id}/closure`, 'POST', { expectedVersion: p.version, close: true })).status).toBe(422);
    p = await (await call('nino', `/projects/${p.id}/closure`, 'POST', { expectedVersion: p.version, close: true, technicalReportAccepted: true, financialClearance: true, assetsResolved: true })).json(); expect(p.status).toBe('Closed');
    expect((await call('nino', `/projects/${p.id}`, 'PATCH', { expectedVersion: p.version, status: 'Active' })).status).toBe(409);
    p = await (await call('nino', `/projects/${p.id}/reopen`, 'POST', { expectedVersion: p.version, note: 'Additional verification' })).json(); expect(p.status).toBe('Active'); expect(p.closureHistory).toHaveLength(1); expect(p.closure.closedAt).toBeNull();
  });
});

describe('applications, files and exports', () => {
  it('saves structured grant drafts and rejects incomplete submissions', async () => {
    let a = (await data<Bootstrap>('grantee')).applications.find(a => a.status === 'Draft')!;
    expect((await call('grantee', `/applications/${a.id}/submit`, 'POST', { expectedVersion: a.version })).status).toBe(422);
    const r = await call('grantee', `/applications/${a.id}`, 'PATCH', { expectedVersion: a.version, workplan: [{ id: 'W1', title: 'Restore', startDate: '', endDate: '', cost: null }], results: [{ id: 'R1', indicator: 'Area', unit: 'ha', baseline: null, target: 20 }], budget: [{ id: 'B1', category: 'Materials', amount: 2500, currency: 'USD' }] }); expect(r.status).toBe(200); a = await r.json(); expect(a.workplan![0].cost).toBeNull(); expect(a.budget![0].amount).toBe(2500);
  });
  it('withdraws recused reviewer access and records a separate meeting packet', async () => {
    let a = (await data<Bootstrap>('reviewer')).applications[0]; const r = await call('reviewer', `/applications/${a.id}/recuse`, 'POST', { expectedVersion: a.version, reason: 'Declared affiliation' }); expect(r.status).toBe(200);
    expect((await data<Bootstrap>('reviewer')).applications).toEqual([]); expect((await call('reviewer', `/applications/${a.id}/export`)).status).toBe(404);
    a = (await data<Bootstrap>('amina')).applications.find(x => x.id === a.id)!; const minutes = await call('amina', `/applications/${a.id}/meeting`, 'POST', { expectedVersion: a.version, date: '2026-10-20', attendees: ['Committee chair'], minutes: 'Conflict declared and alternate reviewer requested.', decision: 'Deferred' }); expect(minutes.status).toBe(200);
    const packet = await call('amina', `/applications/${a.id}/export`); expect(packet.headers.get('content-type')).toBe('application/zip'); const zip = await JSZip.loadAsync(await packet.arrayBuffer()); expect(await zip.file('meeting-packet.txt')!.async('string')).toContain('Deferred');
  });
  it('stores real bytes, retries idempotently, preserves old versions and separates download scope', async () => {
    const first = await upload('amina', 'KEN-001', 'stable-upload', 'original bytes'); expect(first.status).toBe(200); const a = (await first.json()).asset;
    const retry = await upload('amina', 'KEN-001', 'stable-upload', 'original bytes'); expect((await retry.json()).asset.versions).toHaveLength(1);
    expect((await upload('amina', 'KEN-001', 'stable-upload', 'new bytes')).status).toBe(409);
    const revised = await upload('amina', 'KEN-001', 'stable-upload', 'new bytes', { 'x-expected-version': String(a.version) }); expect((await revised.json()).asset.versions).toHaveLength(2);
    expect(await (await call('amina', `/assets/${a.id}/download?version=${a.versions[0].id}`)).text()).toBe('original bytes'); expect(await (await call('amina', `/assets/${a.id}/download`)).text()).toBe('new bytes'); expect((await call('nino', `/assets/${a.id}/download`)).status).toBe(404);
  });
  it('downloads only selected portfolio rows and escapes spreadsheet formulas', async () => {
    const p = await data<Project>('amina', '/projects/KEN-001'); await call('amina', `/projects/${p.id}`, 'PATCH', { expectedVersion: p.version, title: '=SUM(A1:A2)' }); const r = await call('viewer', '/projects/export?ids=KEN-001'); const csv = await r.text(); expect(csv).toContain("'=SUM(A1:A2)"); expect(csv).not.toContain('GEO-001'); expect(csv).not.toContain('KEN-002');
  });
  it('exports frozen report workbooks with authorized cells', async () => {
    const r = await call('amina', '/reports', 'POST', { projectIds: ['KEN-001'], cutoff: '2026-10-20', title: 'Interim results', kind: 'Interim' }); expect(r.status).toBe(200); const report = await r.json(); const xlsx = await call('amina', `/reports/${report.id}/export?format=xlsx`); expect(xlsx.status).toBe(200); expect(xlsx.headers.get('content-type')).toContain('spreadsheetml'); expect((await JSZip.loadAsync(await xlsx.arrayBuffer())).file('xl/worksheets/sheet1.xml')).not.toBeNull();
  });
});

describe('complete connected journeys', () => {
  it('submits a versioned structured application and creates one project after authorized decision', async () => {
    const created = await call('grantee', '/applications', 'POST', { callId: 'CALL-KEN-2026', organizationId: 'ORG-KEN-001', title: 'Coastal restoration' }); expect(created.status).toBe(200); let a = await created.json();
    expect(a.callSnapshot.formVersion).toBeTruthy();
    a = await (await call('grantee', `/applications/${a.id}`, 'PATCH', { expectedVersion: a.version, title: 'Coastal restoration', summary: 'Community restoration', rationale: 'Habitat loss', objectives: 'Restore 20 hectares', requestedAmount: 5000, contactName: 'Grace', contactEmail: 'grace@example.test', startDate: '2027-01-01', endDate: '2028-01-01', workplan: [{ id: 'W', title: 'Restore', startDate: '2027-01-01', endDate: '2027-12-01', cost: 5000 }], results: [{ id: 'R', indicator: 'Restored area', unit: 'ha', baseline: 0, target: 20 }], budget: [{ id: 'B', category: 'Nurseries', amount: 5000, currency: 'USD' }] })).json();
    const submit = await call('grantee', `/applications/${a.id}/submit`, 'POST', { expectedVersion: a.version }); expect(submit.status).toBe(200); a = await submit.json(); expect(a.submittedVersions[0].data.workplan).toHaveLength(1);
    expect((await call('grantee', `/applications/${a.id}/decision`, 'POST', { expectedVersion: a.version, decision: 'Approved', note: 'Self award' })).status).toBe(403);
    expect((await call('amina', `/applications/${a.id}/decision`, 'POST', { expectedVersion: a.version, decision: 'Approved', note: 'Screening still incomplete' })).status).toBe(422);
    const screening = a.callSnapshot.criteria.map((rule: string) => ({ rule, outcome: 'Pass', note: 'The submitted organization and proposal meet this saved call rule.' }));
    const screened = await call('amina', `/applications/${a.id}`, 'PATCH', { expectedVersion: a.version, screening }); expect(screened.status).toBe(200); a = await screened.json(); expect(a.screening).toEqual(screening);
    const decision = await call('amina', `/applications/${a.id}/decision`, 'POST', { expectedVersion: a.version, decision: 'Approved', note: 'Approved following programme review' }); expect(decision.status).toBe(200); a = await decision.json();
    const setup = await call('amina', `/applications/${a.id}/project`, 'POST', { expectedVersion: a.version }); expect(setup.status).toBe(200); const p = await setup.json(); expect(p.applicationId).toBe(a.id); expect(p.activities[0].title).toBe('Restore'); expect(p.indicators[0].target).toBe(20); expect(p.finance.payment).toBeNull(); expect(p.sourceIds).toEqual([]);
    a = await data('amina', `/applications/${a.id}`); const again = await call('amina', `/applications/${a.id}/project`, 'POST', { expectedVersion: a.version }); expect((await again.json()).id).toBe(p.id);
  });
  it('requires a geographic exception and forbids grantee overrides', async () => {
    let p = await data<Project>('amina', '/projects/KEN-001'); expect((await call('amina', `/projects/${p.id}`, 'PATCH', { expectedVersion: p.version, location: { latitude: 42.2, longitude: 42.2 } })).status).toBe(422);
    const outside = await call('amina', `/projects/${p.id}`, 'PATCH', { expectedVersion: p.version, location: { latitude: 42.2, longitude: 42.2, countryExceptionReason: 'Regional learning visit location' } }); expect(outside.status).toBe(200); p = await outside.json(); expect(p.location.countryCheck).toBe('outside');
    expect((await call('grantee', `/projects/${p.id}/visits`, 'POST', { expectedVersion: p.version, date: '2026-10-20', title: 'Visit', observations: 'Observed', location: { latitude: 43.2, longitude: 42.2, countryExceptionReason: 'Override' } })).status).toBe(422);
  });
  it('releases an exact asset version and keeps future drafts away from the public projection', async () => {
    const approve = await call('content', '/assets/ASSET-KEN-001', 'PATCH', { expectedVersion: 1, publicationStatus: 'Approved' }); expect(approve.status).toBe(200);
    let p = await (await call('content', '/publishing', 'POST', { title: 'Approved story', summary: 'Public summary', body: 'Consented public content', countryCode: 'KEN', kind: 'Story', assetIds: ['ASSET-KEN-001'] })).json();
    for (const action of ['submit', 'approve', 'publish']) { const r = await call('content', `/publishing/${p.id}/${action}`, 'POST', { expectedVersion: p.version }); expect(r.status).toBe(200); p = await r.json(); }
    const publicRead = await call(null, '/public/publications'); const items = await publicRead.json(); expect(items).toHaveLength(1); expect(items[0].title).toBe('Approved story'); expect(items[0].history).toBeUndefined(); expect(items[0].organizationId).toBeUndefined();
    const file = await call(null, `/public/assets/ASSET-KEN-001/download?version=${items[0].assets[0].versionId}`); expect(file.status).toBe(200); expect(await file.text()).toContain('Synthetic field notes');
    await call('content', `/publishing/${p.id}`, 'PATCH', { expectedVersion: p.version, title: 'Unapproved next version', body: 'Internal next draft' }); const frozen = await (await call(null, '/public/publications')).json(); expect(frozen[0].title).toBe('Approved story'); expect(JSON.stringify(frozen)).not.toContain('Internal next draft'); expect((await data<Bootstrap>('public')).publications).toEqual([]); expect((await call('public', `/publishing/${p.id}`)).status).toBe(404);
    expect((await call(null, '/public/assets/ASSET-MISSING/download?version=unknown')).status).toBe(404);
  });
  it('threads and resolves comments without rewriting their authorship', async () => {
    let a = (await data<Bootstrap>('grantee')).applications.find(a => a.status === 'Draft')!;
    a = await (await call('grantee', `/applications/${a.id}/comment`, 'POST', { expectedVersion: a.version, text: 'Please clarify the budget', section: 'budget' })).json(); const first = a.comments[0];
    a = await (await call('amina', `/applications/${a.id}/comment`, 'POST', { expectedVersion: a.version, text: 'Materials subtotal is included', replyTo: first.id })).json(); expect(a.comments[1].replyTo).toBe(first.id);
    a = await (await call('grantee', `/applications/${a.id}/comments/${first.id}`, 'PATCH', { expectedVersion: a.version, resolved: true })).json(); expect(a.comments[0].resolvedBy).toBe('grantee'); expect(a.comments[0].authorId).toBe('grantee');
  });
});

describe('final workflow consistency', () => {
  it('counts exactly the account directory a programme administrator can manage', async () => {
    let b = await data<Bootstrap>('admin'); let accounts = await data<any[]>('admin', '/admin/accounts'); expect(b.technical!.accounts).toBe(accounts.length); expect(accounts.some(a => a.id === 'reviewer')).toBe(true);
    const admin = store.read().accounts.find(a => a.id === 'admin')!; store.mutate(admin, 'test scope', admin.id, s => { s.accounts.find(a => a.id === 'admin')!.assignments[0].scope.countryCodes = ['KEN']; });
    b = await data<Bootstrap>('admin'); accounts = await data<any[]>('admin', '/admin/accounts'); expect(b.technical!.accounts).toBe(accounts.length); expect(accounts.some(a => a.id === 'nino')).toBe(false); expect(accounts.some(a => a.id === 'reviewer')).toBe(true);
  });
  it('creates lifecycle notices and derives stable deadline reminders with persistent read state', async () => {
    const actor = store.read().accounts.find(a => a.id === 'amina')!;
    store.mutate(actor, 'test due', 'KEN-001', s => { s.projects[0].activities[1].plannedEnd = new Date(Date.now() + 86400000).toISOString().slice(0, 10); });
    const b = await data<Bootstrap>('grantee'); const reminder = b.notifications.find(n => n.id.startsWith('reminder:activity:KEN-001-A2:'))!; expect(reminder).toBeTruthy(); expect(reminder.href).toContain('tab=plan');
    expect((await call('grantee', `/notifications/${encodeURIComponent(reminder.id)}`, 'PATCH', { read: true })).status).toBe(200);
    expect((await data<Bootstrap>('grantee')).notifications.find(n => n.id === reminder.id)?.read).toBe(true);
    const p = await data<Project>('grantee', '/projects/KEN-001'); await call('grantee', `/projects/${p.id}/activities/${p.activities[1].id}/review`, 'POST', { expectedVersion: p.version, action: 'submit', evidenceRationale: 'Meeting verified the update.' });
    const reviewer = await data<Bootstrap>('reviewer'); expect(reviewer.notifications.some(n => n.title === 'Activity submitted' && n.href.endsWith('?tab=plan'))).toBe(true);
    const reviewed = await data<Project>('reviewer', `/projects/${p.id}`); await call('reviewer', `/projects/${p.id}/activities/${p.activities[1].id}/review`, 'POST', { expectedVersion: reviewed.version, action: 'accept' });
    expect((await data<Bootstrap>('grantee')).notifications.some(n => n.id === reminder.id)).toBe(false);
    expect((await data<Bootstrap>('nino')).notifications.some(n => n.detail.includes('Mangroves'))).toBe(false);
  });
  it('resolves own support requests or requests inside programme administrator scope', async () => {
    const own = await (await call('grantee', '/support', 'POST', { subject: 'Upload problem', message: 'Please help' })).json();
    expect((await call('nino', `/support/${own.id}`, 'PATCH', { status: 'Resolved', resolution: 'Outside scope' })).status).toBe(404);
    const resolved = await call('admin', `/support/${own.id}`, 'PATCH', { status: 'Resolved', resolution: 'File format corrected together' }); expect(resolved.status).toBe(200); expect((await resolved.json()).resolvedBy).toBe('admin');
    expect((await data<Bootstrap>('grantee')).support.find(s => s.id === own.id)?.status).toBe('Resolved');
    const second = await (await call('grantee', '/support', 'POST', { subject: 'Answered question', message: 'Resolved by guidance' })).json(); expect((await call('grantee', `/support/${second.id}`, 'PATCH', { status: 'Resolved', resolution: 'Found the maintained guidance' })).status).toBe(200);
  });
  it('keeps approved future plan changes pending until their effective date and preserves cutoff history', async () => {
    vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date('2026-10-21T12:00:00Z'));
    let p = await data<Project>('amina', '/projects/KEN-001'); const baseline = p.grantAmount;
    p = await (await call('amina', `/projects/${p.id}/changes`, 'POST', { expectedVersion: p.version, field: 'grantAmount', proposed: 51000, reason: 'Approved extension', effectiveDate: '2026-11-01' })).json();
    p = await (await call('amina', `/projects/${p.id}/changes/${p.changes.at(-1)!.id}/decision`, 'POST', { expectedVersion: p.version, decision: 'Approved' })).json(); expect(p.grantAmount).toBe(baseline);
    vi.setSystemTime(new Date('2026-11-01T12:00:00Z')); tokens = {}; p = await data<Project>('amina', `/projects/${p.id}`); expect(p.grantAmount).toBe(51000); expect(p.changes[0].before).toBe(baseline);
    const historical = await call('amina', '/reports', 'POST', { projectIds: [p.id], cutoff: '2026-10-25', title: 'Before extension', kind: 'Interim' }); expect(historical.status).toBe(200); expect((await historical.json()).snapshot.projects[0].grantAmount).toBe(baseline);
  });
  it('exports chosen columns and a dated, explicit file availability manifest', async () => {
    const r = await call('amina', '/projects/export?ids=KEN-001&columns=title,currency'); expect(r.status).toBe(200); const text = await r.text(); expect(text.split('\r\n')[0]).toBe('"Project","Currency"'); expect(text).not.toContain('Approved grant');
    expect((await call('amina', '/projects/export?columns=history')).status).toBe(422);
    const p = await call('amina', '/projects/KEN-001/export'); const zip = await JSZip.loadAsync(await p.arrayBuffer()); const info = JSON.parse(await zip.file('export-info.json')!.async('string')); expect(info.exportedAt).toMatch(/^\d{4}-/); expect(info.sourceIds).toHaveLength(1); expect(info.unavailableFiles.some((a: any) => a.id === 'ASSET-MISSING')).toBe(true);
    expect((await call('amina', '/projects/KEN-001/cofinancing', 'POST', { expectedVersion: 1, partner: 'Partner', committed: 1000, actual: null, currency: 'USD', period: '2026', kind: 'Cash', evidenceId: 'ASSET-GEO-001' })).status).toBe(403);
  });
  it('returns JSON404 for old API paths even when an app history fallback is available', async () => {
    const r = await fetch(base.replace('/api/core', '/api/legacy/projects')); expect(r.status).toBe(404); expect(r.headers.get('content-type')).toContain('application/json');
  });
  it('exports only selected project files and rejects outside-scope selections', async () => {
    const selected = await call('amina', '/projects/KEN-001/export?assetIds=ASSET-KEN-001,ASSET-MISSING');
    expect(selected.status).toBe(200);
    const zip=await JSZip.loadAsync(await selected.arrayBuffer());
    expect(JSON.parse(await zip.file('files.json')!.async('string')).map((a:any)=>a.id)).toEqual(['ASSET-KEN-001','ASSET-MISSING']);
    expect(JSON.parse(await zip.file('export-info.json')!.async('string')).selectedFiles).toBe(2);
    const recordOnly=await call('amina','/projects/KEN-001/export?assetIds=');
    const empty=await JSZip.loadAsync(await recordOnly.arrayBuffer());
    expect(JSON.parse(await empty.file('files.json')!.async('string'))).toEqual([]);
    expect(Object.keys(empty.files).some(name=>name.startsWith('files/'))).toBe(false);
    expect((await call('amina','/projects/KEN-001/export?assetIds=ASSET-GEO-001')).status).toBe(404);
    expect((await call('amina','/projects/KEN-001/export?assetIds=NO-SUCH-ASSET')).status).toBe(404);
  });
});
