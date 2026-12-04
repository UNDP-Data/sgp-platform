import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AddressInfo } from 'node:net';
import { createCoreServer } from '../server/app';
import { Store } from '../server/store';
import { createReviewDataset } from '../testing/review';
import { grantSteps, currentStep, closureFactsOf, agreementOf, matrixGaps, matrixOf, matrixTotals, budgetOfLines, matrixByCategory, activityStage } from '../shared/gms';
import { opYear, projectNumber } from '../shared/gms-catalogs';
import { grantCalendar, daysBetween, propagateEndDate } from '../shared/calendar';
import { MAIL_TEMPLATES, mailLocale } from '../server/integration/mail';
import type { Bootstrap, Project, Report } from '../shared/model';

let store: Store; let server: ReturnType<typeof createCoreServer>['server']; let root: string; let tokens: Record<string, string>;
beforeEach(async () => { delete process.env.SGP_DEMO_PASSCODE; store = new Store(':memory:', createReviewDataset); ({ server } = createCoreServer(store, { staticRoot: process.cwd() })); await new Promise<void>((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); }); root = `http://127.0.0.1:${(server.address() as AddressInfo).port}`; tokens = {}; });
afterEach(async () => { delete process.env.SGP_DEMO_PASSCODE; server.closeAllConnections(); await new Promise<void>(resolve => server.close(() => resolve())); store.close(); });
const token = (account: string) => tokens[account] ||= store.createSession(account).token;
async function call(account: string, path: string, method = 'GET', body?: unknown) { return fetch(`${root}/api/core${path}`, { method, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token(account)}` }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) }); }
async function ok<T = any>(account: string, path: string, method = 'GET', body?: unknown): Promise<T> { const r = await call(account, path, method, body); const value = await r.json(); expect(r.status, JSON.stringify(value)).toBe(200); return value; }
const dataApi = (path: string, key?: string, method = 'GET') => fetch(`${root}/api/data/v1${path}`, { method, headers: key ? { 'X-API-Key': key } : {} });
async function mcp(account: string | null, message: unknown) { return fetch(`${root}/mcp`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(account ? { Authorization: `Bearer ${token(account)}` } : {}) }, body: JSON.stringify(message) }); }
const tool = async (account: string, name: string, args: Record<string, unknown> = {}) => (await (await mcp(account, { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } })).json()).result;

describe('the seven steps of a grant', () => {
  it('places every review grant on a step that follows from its record', () => {
    const state = store.read(); const steps = (id: string) => { const project = state.projects.find(p => p.id === id)!; return grantSteps({ project, application: state.applications.find(a => a.id === project.applicationId), reports: state.reports }); };
    expect(currentStep(steps('KEN-004'))).toBe(3); // starting: agreement still to record
    expect(currentStep(steps('KEN-001'))).toBe(5); // active: activities under review
    expect(steps('KEN-005').every(s => s.state === 'done')).toBe(true); expect(currentStep(steps('KEN-005'))).toBe(7);
    expect(steps('KEN-001').map(s => s.n)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    for (const project of state.projects) { const current = steps(project.id).filter(s => s.state === 'current').map(s => s.n); expect(current.length <= 1 || current.join() === '5,6').toBe(true); } // steps 5 and 6 run side by side
  });
  it('marks later steps as not applicable for an application that was not awarded, and keeps a draft on step one', () => {
    const state = store.read(); const unsuccessful = grantSteps({ application: state.applications.find(a => a.id === 'APP-KEN-006') }); expect(unsuccessful.slice(2).every(s => s.state === 'not-applicable')).toBe(true);
    const draft = grantSteps({ application: state.applications.find(a => a.id === 'APP-KEN-002') }); expect(currentStep(draft)).toBe(1);
  });
  it('derives the agreement and closure facts of grants that predate them without changing the stored record', () => {
    const state = store.read(); const closed = state.projects.find(p => p.id === 'KEN-005')!, starting = state.projects.find(p => p.id === 'KEN-004')!;
    expect(agreementOf(closed)).toMatchObject({ status: 'Signed', derived: true }); expect(agreementOf(starting)).toMatchObject({ status: 'Draft', signedAt: null });
    expect(Object.values(closureFactsOf(closed)).filter(f => typeof f === 'object' && f.done)).toHaveLength(6); expect(closed.agreement).toBeUndefined(); expect(closed.closureFacts).toBeUndefined();
  });
});

describe('step 3: agreement and setup', () => {
  const agreement = { reference: 'AGR/KEN/2026/004', nscApprovalDate: '2026-10-02', signedAt: '2026-11-20', signedBy: 'Chair, Lake Reuse Network', fundingCode: '62000-10003' };
  it('lets the country team record the signed agreement, which starts the grant', async () => {
    const project = await ok<Project>('amina', '/gms/KEN-004/agreement', 'POST', agreement);
    expect(project.agreement).toMatchObject({ status: 'Signed', reference: 'AGR/KEN/2026/004', recordedBy: 'Amina Hassan' }); expect(project.status).toBe('Active');
    expect(project.history.at(-1)!.summary).toContain('Signed agreement'); expect((await call('amina', '/gms/KEN-004/agreement', 'POST', agreement)).status).toBe(409);
  });
  it('refuses a grantee, a signature before the NSC approval, and a missing signatory', async () => {
    expect((await call('grantee', '/gms/KEN-001/agreement', 'POST', agreement)).status).toBe(403);
    expect((await call('amina', '/gms/KEN-004/agreement', 'POST', { ...agreement, signedAt: '2026-09-01' })).status).toBe(422);
    expect((await call('amina', '/gms/KEN-004/agreement', 'POST', { ...agreement, signedBy: '' })).status).toBe(422);
    expect((await call('nino', '/gms/KEN-004/agreement', 'POST', agreement)).status).toBe(404); // another country's editor cannot see the grant
  });
});

describe('step 5: activity reports and review (built-in route)', () => {
  const report = { activityId: 'KEN-001-A2', period: '2026-11', narrative: 'Planted 4,200 mangrove seedlings across the two northern plots with the women\'s group.', claimedAmount: 3200, evidenceNote: 'Photo log held by the monitoring group.' };
  it('takes a report from the grantee, returns it once, accepts the resubmission and feeds the interim report', async () => {
    let project = await ok<Project>('grantee', '/gms/KEN-001/activity-reports', 'POST', report); let filed = project.activities.find(a => a.id === 'KEN-001-A2')!.reports!;
    expect(filed).toHaveLength(1); expect(filed[0]).toMatchObject({ status: 'Submitted', claimedAmount: 3200, submittedByName: 'Grace Wanjiku' });
    expect((await call('grantee', '/gms/KEN-001/activity-reports', 'POST', report)).status).toBe(409); // one in review at a time
    expect((await call('grantee', `/gms/KEN-001/activity-reports/${filed[0].id}`, 'PATCH', { decision: 'Accepted' })).status).toBe(403); // a grantee cannot review
    expect((await call('reviewer', `/gms/KEN-001/activity-reports/${filed[0].id}`, 'PATCH', { decision: 'Returned' })).status).toBe(422); // a return needs a reason
    await ok('reviewer', `/gms/KEN-001/activity-reports/${filed[0].id}`, 'PATCH', { decision: 'Returned', comment: 'Add the count per plot.' });
    project = await ok<Project>('grantee', '/gms/KEN-001/activity-reports', 'POST', { ...report, narrative: `${report.narrative} North plot 2,300; creek plot 1,900.` });
    filed = project.activities.find(a => a.id === 'KEN-001-A2')!.reports!; expect(filed.map(r => r.status)).toEqual(['Returned', 'Submitted']);
    project = await ok<Project>('reviewer', `/gms/KEN-001/activity-reports/${filed[1].id}`, 'PATCH', { decision: 'Accepted', comment: 'Counts verified on site.', observations: { general: 'Good survival rate.', gender: 'Women lead both plots.', risks: 'Grazing pressure on the creek plot.', lessons: 'Plant before the short rains.' } });
    expect(project.activities.find(a => a.id === 'KEN-001-A2')!.reports![1]).toMatchObject({ status: 'Accepted', reviewedByName: 'Sofia Martins', observations: { lessons: 'Plant before the short rains.' } });
    const generated = await ok<{ report: Report }>('amina', '/gms/KEN-001/reports', 'POST', { kind: 'Interim' });
    expect(generated.report).toMatchObject({ kind: 'Interim', status: 'Draft', templateVersion: 'grant-report-illustrative-v1' }); expect(generated.report.narrative).toContain('creek plot 1,900');
    const section = (report: Report, key: string) => report.structure!.sections.find(s => s.key === key)!;
    expect(generated.report.structure!.sections.map(s => s.key)).toEqual(['details', 'summary', 'activities', 'results', 'inclusion', 'risks', 'lessons', 'finance', 'budget', 'next', 'certification']);
    expect(section(generated.report, 'lessons').body).toContain('Plant before the short rains.'); expect(section(generated.report, 'inclusion').body).toContain('Women lead both plots.');
    expect(section(generated.report, 'results').table!.rows[0]).toEqual(['Result 1', 'Land under improved management (hectares)', '0', '80', '52', '65%']);
    expect(section(generated.report, 'finance').table!.rows.find(r => r[0].startsWith('Restore'))).toEqual(['Restore priority sites and strengthen local livelihoods', 'USD 26,400', 'USD 6,600', '—'.replace('—', 'USD 0'), 'USD 3,200']);
    expect(section(generated.report, 'activities').table!.rows[1].slice(1, 3)).toEqual(['Result 1', 'Draft']);
    const edited = await ok<Report>('amina', `/gms/KEN-001/reports/${generated.report.id}`, 'POST', { expectedVersion: generated.report.version, sections: { summary: 'Planting is complete on both plots.', next: 'Verify survival after the rains.', finance: 'ignored' } });
    expect(edited.narrative).toBe('Planting is complete on both plots.'); expect(section(edited, 'next').body).toBe('Verify survival after the rains.'); expect(section(edited, 'finance').body).toBeUndefined();
    expect((await call('amina', `/gms/KEN-001/reports/${generated.report.id}`, 'POST', { expectedVersion: 1, sections: {} })).status).toBe(409);
    expect((await ok<Bootstrap>('content', '/bootstrap')).reports.find(r => r.id === generated.report.id)!.structure!.sections.some(s => s.key === 'finance')).toBe(false);
    expect((await call('viewer', `/gms/KEN-001/reports/${generated.report.id}`, 'POST', { expectedVersion: edited.version, sections: {} })).status).toBe(403);
    const submitted = await ok<Report>('amina', `/reports/${generated.report.id}/submit`, 'POST', { expectedVersion: edited.version }); expect(submitted.status).toBe('Submitted'); expect(submitted.structure!.sections).toHaveLength(11);
    expect((await call('amina', `/gms/KEN-001/reports/${generated.report.id}`, 'POST', { expectedVersion: submitted.version, sections: {} })).status).toBe(409);
    expect((await ok<Bootstrap>('reviewer', '/bootstrap')).notifications.some(n => n.title === 'Activity report to review')).toBe(true);
  });
  it('keeps claims within the activity budget and needs evidence or a reason', async () => {
    expect((await call('grantee', '/gms/KEN-001/activity-reports', 'POST', { ...report, claimedAmount: 999999 })).status).toBe(422);
    expect((await call('grantee', '/gms/KEN-001/activity-reports', 'POST', { ...report, evidenceNote: '' })).status).toBe(422);
    expect((await call('amina', '/gms/KEN-001/reports', 'POST', { kind: 'Final' })).status).toBe(422); // not every activity is accepted
  });
});

describe('external route: records from a country system', () => {
  it('maps a sample batch, returns the record it cannot take, and updates it when it is sent again', async () => {
    expect((await call('per-editor', '/integrations/external/receive', 'POST', {})).status).toBe(403);
    const first = await ok('admin', '/integrations/external/receive', 'POST', {});
    expect(first.results.map((r: any) => r.outcome)).toEqual(['Accepted', 'Accepted', 'Rejected']); expect(first.results[2].reasons.join(' ')).toContain('registration ID');
    const state = store.read(); const approved = state.applications.find(a => a.origin?.sourceId === 'EXT-2026-0141')!;
    expect(approved).toMatchObject({ status: 'Approved', countryCode: 'PER', organizationId: 'ORG-PER-005', requestedAmount: 38000, origin: { route: 'external', systemName: 'Sample external GMS', batchId: 'EXB-001' } });
    expect(approved.meetings![0].minutes).toContain('land-use agreements'); expect(approved.reviews[0].score).toBe(86); expect(state.applications.find(a => a.origin?.sourceId === 'EXT-2026-0142')!.status).toBe('Unsuccessful');
    const second = await ok('admin', '/integrations/external/receive', 'POST', {}); expect(second.results[0]).toMatchObject({ outcome: 'Accepted', decision: 'In review' });
    expect(store.read().organizations.some(o => o.name === 'Mujeres Recicladoras del Valle' && o.registrationId === 'EXT-REG-PER-0143')).toBe(true);
    expect((await call('admin', '/integrations/external/receive', 'POST', {})).status).toBe(409);
  });
  it('keeps received records read-only, while the country team can still register the approved grant', async () => {
    await ok('admin', '/integrations/external/receive', 'POST', {}); const id = store.read().applications.find(a => a.origin?.sourceId === 'EXT-2026-0141')!.id;
    const edit = await call('per-editor', `/applications/${id}`, 'PATCH', { title: 'Changed here', expectedVersion: 1 }); expect(edit.status).toBe(409); expect((await edit.json()).code).toBe('SOURCE_READ_ONLY');
    expect((await call('per-editor', `/applications/${id}/decision`, 'POST', { decision: 'Unsuccessful', note: 'x', expectedVersion: 1 })).status).toBe(409);
    const project = await ok<Project>('per-editor', `/applications/${id}/project`, 'POST', { expectedVersion: 1 }); expect(project.applicationId).toBe(id); expect(project.status).toBe('Starting');
    expect((await ok<Bootstrap>('per-editor', '/bootstrap')).notifications.some(n => n.title.includes('received from Sample external GMS'))).toBe(true);
    expect((await ok<Bootstrap>('amina', '/bootstrap')).applications.some(a => a.id === id)).toBe(false); // Kenya's editor does not see Peru's records
  });
});

describe('finance route: the daily feed and reconciliation', () => {
  it('matches a payment to its open request, raises the transactions it cannot place and ignores a repeated row', async () => {
    expect((await call('amina', '/integrations/feed/run', 'POST', {})).status).toBe(403);
    const day1 = await ok('it', '/integrations/feed/run', 'POST', {}); expect(day1).toMatchObject({ businessDate: '2026-11-26', rows: 5, matched: 3, exceptions: 2 });
    const ken = store.read().projects.find(p => p.id === 'KEN-001')!; const request = ken.paymentRequests.find(r => r.id === 'KEN-001-REQ1')!;
    expect(request.status).toBe('Matched'); expect(request.transactionIds).toHaveLength(1); expect(ken.finance.transactions.some(t => t.id === request.transactionIds[0] && t.amount === 14400 && t.type === 'Payment')).toBe(true);
    const view = await ok('amina', '/integrations'); const kenExceptions = view.feed.rows.filter((r: any) => r.match.status === 'Exception');
    expect(kenExceptions).toHaveLength(1); expect(kenExceptions[0]).toMatchObject({ projectNumber: 'KEN/SGP/OP8/2025/099', canResolve: true }); expect(view.feed.rows.every((r: any) => r.countryCode === 'KEN')).toBe(true);
    expect(store.read().projects.find(p => p.id === 'GEO-001')!.paymentRequests[0].status).toBe('Requested'); // the short payment did not settle it
    const day2 = await ok('it', '/integrations/feed/run', 'POST', {}); expect(day2.exceptions).toBe(1); // vendor ID mismatch
    const day3 = await ok('it', '/integrations/feed/run', 'POST', {}); expect(store.read().integration!.feedRows.filter(r => r.sourceId === 'QT-20261126-0001')).toHaveLength(1); expect(day3.rows).toBe(3);
    expect((await call('it', '/integrations/feed/run', 'POST', {})).status).toBe(409);
  });
  it('lets only the country team resolve an exception, with a note, and settles the request when a payment is assigned', async () => {
    await ok('it', '/integrations/feed/run', 'POST', {}); const rows = store.read().integration!.feedRows; const short = rows.find(r => r.match.projectId === 'GEO-001' && r.match.status === 'Exception')!, unknown = rows.find(r => r.projectNumber.endsWith('/099'))!;
    expect((await call('amina', `/integrations/exceptions/${short.id}`, 'POST', { action: 'assign', projectId: 'GEO-001', requestId: 'GEO-001-REQ1', note: 'Bank fee withheld.' })).status).toBe(403);
    expect((await call('nino', `/integrations/exceptions/${short.id}`, 'POST', { action: 'assign', projectId: 'GEO-001', requestId: 'GEO-001-REQ1' })).status).toBe(422);
    const resolved = await ok('nino', `/integrations/exceptions/${short.id}`, 'POST', { action: 'assign', projectId: 'GEO-001', requestId: 'GEO-001-REQ1', note: 'Bank fee withheld; balance follows.' });
    expect(resolved.match).toMatchObject({ status: 'Resolved', resolution: 'Assigned to grant', resolvedByName: 'Nino Beridze' }); expect(store.read().projects.find(p => p.id === 'GEO-001')!.paymentRequests[0]).toMatchObject({ status: 'Matched' });
    expect((await call('nino', `/integrations/exceptions/${short.id}`, 'POST', { action: 'dismiss', note: 'again' })).status).toBe(409);
    expect((await ok('amina', `/integrations/exceptions/${unknown.id}`, 'POST', { action: 'source', note: 'Project number mistyped on the purchase order.' })).match).toMatchObject({ status: 'Exception', resolution: 'Awaiting correction at source' });
    expect((await ok('amina', `/integrations/exceptions/${unknown.id}`, 'POST', { action: 'dismiss', note: 'Confirmed as a country office purchase.' })).match.status).toBe('Dismissed');
  });
});

describe('data API', () => {
  it('needs a key, is read-only, and narrows each system to its own scope', async () => {
    expect((await dataApi('/grants')).status).toBe(401); expect((await dataApi('/openapi.json')).status).toBe(200);
    expect((await dataApi('/grants', 'sgp-demo-external-gms', 'POST')).status).toBe(405);
    const own = await (await dataApi('/grants', 'sgp-demo-external-gms')).json(); expect(own.grants).toHaveLength(7); expect(own.grants.every((g: any) => g.country === 'PER' && typeof g.currentStep === 'number')).toBe(true);
    expect((await dataApi('/grants/KEN-001', 'sgp-demo-external-gms')).status).toBe(404);
    const plan = await (await dataApi('/grants/PER-001/plan', 'sgp-demo-external-gms')).json(); expect(plan.activities).toHaveLength(4); expect(plan.instalments[0]).toHaveProperty('amount');
    const published = await (await dataApi('/grants', 'sgp-demo-klp')).json(); expect(published.grants.length).toBeGreaterThan(20); expect(published.grants[0]).not.toHaveProperty('grantAmount'); expect(published.grants.some((g: any) => g.status === 'Starting')).toBe(false);
    expect((await dataApi('/grants/PER-001/payments', 'sgp-demo-klp')).status).toBe(403); expect((await dataApi('/exceptions', 'sgp-demo-klp')).status).toBe(403);
  });
  it('returns payment status and exceptions to the external system after the adapter and the feed have run', async () => {
    await ok('admin', '/integrations/external/receive', 'POST', {}); await ok('it', '/integrations/feed/run', 'POST', {});
    const payments = await (await dataApi('/grants/PER-001/payments', 'sgp-demo-external-gms')).json(); expect(payments.requests[0]).toMatchObject({ status: 'Matched' }); expect(payments.requests[0].transactions[0].reference).toMatch(/^QT-/);
    const exceptions = await (await dataApi('/exceptions', 'sgp-demo-external-gms')).json(); expect(exceptions.returnedRecords).toHaveLength(1); expect(exceptions.returnedRecords[0].sourceId).toBe('EXT-2026-0143'); expect(exceptions.financeExceptions).toHaveLength(0);
    const sent = await (await dataApi('/applications', 'sgp-demo-external-gms')).json(); expect(sent.applications.map((a: any) => a.status).sort()).toEqual(['Approved', 'Unsuccessful']);
    expect((await ok('admin', '/integrations')).dataApi.calls.length).toBeGreaterThan(2);
  });
});

describe('MCP server', () => {
  it('speaks the protocol and needs the person\'s session', async () => {
    expect((await mcp(null, { jsonrpc: '2.0', id: 1, method: 'tools/list' })).status).toBe(401);
    const init = await (await mcp('viewer', { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'test', version: '1' } } })).json();
    expect(init.result).toMatchObject({ protocolVersion: '2025-06-18', serverInfo: { name: 'sgp-backend' }, capabilities: { tools: {} } });
    expect((await mcp('viewer', { jsonrpc: '2.0', method: 'notifications/initialized' })).status).toBe(202);
    const list = await (await mcp('viewer', { jsonrpc: '2.0', id: 2, method: 'tools/list' })).json(); expect(list.result.tools.map((t: any) => t.name)).toEqual(['search_grants', 'get_grant', 'list_documents', 'list_reports', 'get_report', 'portfolio_summary']); expect(list.result.tools.every((t: any) => t.annotations.readOnlyHint && t.inputSchema.type === 'object')).toBe(true);
    expect((await (await mcp('viewer', { jsonrpc: '2.0', id: 3, method: 'nope' })).json()).error.code).toBe(-32601);
    expect((await fetch(`${root}/mcp`)).status).toBe(405);
  });
  it('answers as the signed-in person and never beyond their access', async () => {
    const viewer = await tool('viewer', 'search_grants', { country: 'KEN' }); expect(viewer.structuredContent.total).toBe(5); expect(viewer.structuredContent.grants[0].currentStep).toMatch(/^\d\. /);
    const grantee = await tool('grantee', 'search_grants', {}); expect(grantee.structuredContent.grants.every((g: any) => g.country === 'Kenya')).toBe(true); expect(grantee.structuredContent.total).toBeLessThan(5);
    expect((await tool('grantee', 'get_grant', { id: 'GEO-001' })).isError).toBe(true);
    const one = await tool('viewer', 'get_grant', { id: 'KEN/SGP/OP8/2025/001' }); expect(one.structuredContent.steps).toHaveLength(7); expect(one.structuredContent.paymentRequests[0]).toHaveProperty('status');
    expect((await tool('content', 'get_grant', { id: 'KEN-001' })).structuredContent.paymentRequests).toContain('Not available');
    const summary = await tool('viewer', 'portfolio_summary', {}); expect(summary.structuredContent.grants).toBe(33); expect(Object.keys(summary.structuredContent.grantTotalsByCurrency).sort()).toEqual(['EUR', 'USD']);
    expect((await tool('it', 'search_grants', {})).structuredContent.total).toBe(0); // technical operations hold no business records
  });
});

describe('step 7: closure by requirement', () => {
  it('records each fact on its own and closes only when the other three are in place', async () => {
    const fact = (name: string, extra: Record<string, unknown> = {}) => call('amina', '/gms/KEN-002/closure-facts', 'PATCH', { fact: name, date: '2026-11-28', ...extra });
    expect((await fact('administrativeClosure')).status).toBe(422); expect((await fact('resultsVerified')).status).toBe(422); // one activity is still in review
    expect((await fact('financialAcquittal', { note: 'Final instalment acquitted.' })).status).toBe(200); expect((await fact('finalReportAccepted')).status).toBe(200);
    const project = store.read().projects.find(p => p.id === 'KEN-002')!; expect(project.closureFacts).toMatchObject({ financialAcquittal: { done: true, by: 'Amina Hassan' }, resultsVerified: { done: false } }); expect(project.status).toBe('Closing'); expect(project.closure).toMatchObject({ technicalReportAccepted: true, financialClearance: true });
    expect((await call('grantee', '/gms/KEN-001/closure-facts', 'PATCH', { fact: 'financialAcquittal', date: '2026-11-28' })).status).toBe(403);
    expect((await call('amina', '/gms/KEN-005/closure-facts', 'PATCH', { fact: 'financialAcquittal', date: '2026-11-28' })).status).toBe(409); // already closed
  });
});

describe('hosting the demonstration', () => {
  it('keeps the site and the application API behind the passcode, while the data API and MCP keep their own keys', async () => {
    process.env.SGP_DEMO_PASSCODE = 'open-sesame';
    const page = await fetch(`${root}/core/work`); expect(page.status).toBe(200); expect(await page.text()).toContain('SGP Backend demonstration');
    expect((await call('amina', '/bootstrap')).status).toBe(401); expect((await fetch(`${root}/api/core/health`)).status).toBe(200);
    expect((await fetch(`${root}/demo/unlock`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ passcode: 'wrong' }) })).status).toBe(401);
    const unlock = await fetch(`${root}/demo/unlock`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ passcode: 'open-sesame' }) }); expect(unlock.status).toBe(200);
    const cookie = unlock.headers.get('set-cookie')!.split(';')[0]; expect(cookie).toMatch(/^sgp_demo=[a-f0-9]{64}$/);
    expect((await fetch(`${root}/api/core/bootstrap`, { headers: { Authorization: `Bearer ${token('amina')}`, Cookie: cookie } })).status).toBe(200);
    expect((await dataApi('/grants', 'sgp-demo-klp')).status).toBe(200); expect((await mcp('viewer', { jsonrpc: '2.0', id: 1, method: 'ping' })).status).toBe(200);
  });
  it('accepts requests from its own host and resets to the starting data on request', async () => {
    const host = root.slice('http://'.length); expect((await fetch(`${root}/api/core/session`, { headers: { Origin: `http://${host}` } })).status).toBe(200); expect((await fetch(`${root}/api/core/session`, { headers: { Origin: 'https://other.example' } })).status).toBe(403);
    await ok('it', '/integrations/feed/run', 'POST', {}); expect(store.read().integration!.feedRuns).toHaveLength(1);
    expect((await call('amina', '/demo/reset', 'POST', {})).status).toBe(403); await ok('it', '/demo/reset', 'POST', {});
    expect(store.read().integration).toBeUndefined(); expect(store.read().projects.find(p => p.id === 'KEN-001')!.paymentRequests[0].status).toBe('Requested'); expect((await call('it', '/bootstrap')).status).toBe(401); // sessions are cleared with the data
  });
});

describe('step 2: NSC scoring and the recorded decision', () => {
  const app = async (account = 'amina') => (await ok<Bootstrap>(account, '/bootstrap')).applications.find(a => a.id === 'APP-KEN-001')!;
  const scores = (n: number) => ({ relevance: n, community: n, feasibility: n, inclusion: n, sustainability: n });
  const card = async (account: string, n: number, recommendation = 'Support') => ok(account, '/nsc/APP-KEN-001/scorecard', 'POST', { expectedVersion: (await app()).version, criteria: scores(n), recommendation, comment: 'Reviewed against the five criteria.' });
  const session = async (extra: Record<string, unknown> = {}) => call('amina', '/nsc/APP-KEN-001/sessions', 'POST', { expectedVersion: (await app()).version, date: '2026-11-20', present: ['nsc-chair', 'nsc-member'], votes: { 'nsc-chair': 'Approve', 'nsc-member': 'Approve' }, chairId: 'nsc-chair', minutes: 'The committee discussed the proposal and its budget in full.', outcome: 'Approved', ...extra });

  it('lets an assigned member score each criterion, keeps one current card per member, and refuses anyone else', async () => {
    const first = await card('nsc-member', 4); expect(first.status).toBe('In review'); expect(first.reviews.at(-1)).toMatchObject({ reviewerId: 'nsc-member', score: 80 }); expect(first.reviews.at(-1).criteria).toHaveLength(5);
    const revised = await card('nsc-member', 5); expect(revised.reviews.filter((r: any) => r.reviewerId === 'nsc-member')).toHaveLength(1); expect(revised.reviews.at(-1).score).toBe(100);
    const bad = await call('nsc-member', '/nsc/APP-KEN-001/scorecard', 'POST', { expectedVersion: revised.version, criteria: { ...scores(3), inclusion: 6 }, recommendation: 'Support', comment: 'Reviewed against the five criteria.' }); expect(bad.status).toBe(422);
    expect((await call('regional-reviewer', '/nsc/APP-KEN-001/scorecard', 'POST', { expectedVersion: revised.version, criteria: scores(3), recommendation: 'Support', comment: 'Reviewed against the five criteria.' })).status).toBeGreaterThanOrEqual(403);
    expect((await call('grantee', '/nsc/APP-KEN-001/scorecard', 'POST', { expectedVersion: revised.version, criteria: scores(3), recommendation: 'Support', comment: 'Reviewed against the five criteria.' })).status).toBeGreaterThanOrEqual(403);
  });
  it('holds a scored review to its rules: scorecards before votes, a quorum, and votes that carry the outcome', async () => {
    const early = await session(); expect(early.status).toBe(422); expect((await early.json()).error).toMatch(/scorecard/);
    await card('nsc-chair', 4); await card('nsc-member', 3);
    const noQuorum = await session({ present: ['nsc-chair'], votes: { 'nsc-chair': 'Approve' } }); expect(noQuorum.status).toBe(422); expect((await noQuorum.json()).error).toMatch(/quorum/);
    const split = await session({ votes: { 'nsc-chair': 'Approve', 'nsc-member': 'Do not approve' } }); expect(split.status).toBe(422);
    const wrongChair = await session({ chairId: 'nsc-member' }); expect(wrongChair.status).toBe(422);
    expect((await call('nsc-chair', '/nsc/APP-KEN-001/sessions', 'POST', { expectedVersion: (await app()).version, date: '2026-11-20', present: ['nsc-chair', 'nsc-member'], votes: {}, chairId: 'nsc-chair', minutes: 'The committee discussed the proposal.', outcome: 'Approved' })).status).toBe(403);
    const deferred = await session({ present: ['nsc-chair'], outcome: 'Deferred' }); expect(deferred.status).toBe(200); expect((await deferred.json()).nscSessions.at(-1)).toMatchObject({ status: 'Deferred', quorumMet: false }); expect((await app()).status).toBe('In review');
  });
  it('changes the application only when the member who chaired confirms the minuted outcome', async () => {
    await card('nsc-chair', 4); await card('nsc-member', 4);
    const recorded = await (await session({ conditions: 'First instalment after the site agreement is signed.' })).json(); const open = recorded.nscSessions.at(-1);
    expect(open).toMatchObject({ status: 'Awaiting confirmation', quorumRequired: 2, quorumMet: true, scorecards: 2, averageScore: 80, chairName: 'Nadia Otieno' }); expect(recorded.status).toBe('In review');
    expect((await call('nsc-member', '/nsc/APP-KEN-001/scorecard', 'POST', { expectedVersion: recorded.version, criteria: scores(1), recommendation: 'Revise', comment: 'A late change of mind.' })).status).toBe(409);
    expect((await call('nsc-member', `/nsc/APP-KEN-001/sessions/${open.id}`, 'POST', { expectedVersion: recorded.version, confirm: true })).status).toBe(403);
    expect((await call('amina', `/nsc/APP-KEN-001/sessions/${open.id}`, 'POST', { expectedVersion: recorded.version, confirm: true })).status).toBe(403);
    const decided = await ok('nsc-chair', `/nsc/APP-KEN-001/sessions/${open.id}`, 'POST', { expectedVersion: recorded.version, confirm: true });
    expect(decided.status).toBe('Approved'); expect(decided.decisionNote).toMatch(/2 to approve, 0 not to/); expect(decided.nscSessions.at(-1)).toMatchObject({ status: 'Confirmed', confirmedByName: 'Nadia Otieno' });
    expect(decided.meetings.at(-1)).toMatchObject({ id: open.id, decision: 'Approved' });
    expect(grantSteps({ application: decided })[1].state).toBe('done');
    expect((await call('amina', '/nsc/APP-KEN-001/sessions', 'POST', { expectedVersion: decided.version, date: '2026-11-21', present: ['nsc-chair', 'nsc-member'], votes: {}, chairId: 'nsc-chair', minutes: 'A second session on a decided application.', outcome: 'Deferred' })).status).toBe(409);
  });
  it('lets a call record the decision by minutes alone, and lets the chair set a record aside', async () => {
    const switched = await ok('amina', '/nsc/APP-KEN-001/mode', 'POST', { expectedVersion: (await app()).version, mode: 'minutes' }); expect((await ok<Bootstrap>('amina', '/bootstrap')).calls.find(c => c.id === switched.callId)!.nscMode).toBe('minutes');
    expect((await call('nsc-member', '/nsc/APP-KEN-001/mode', 'POST', { expectedVersion: switched.version, mode: 'scored' })).status).toBe(403);
    const recorded = await (await session({ outcome: 'Changes requested', votes: { 'nsc-chair': 'Abstain', 'nsc-member': 'Abstain' } })).json(); expect(recorded.nscSessions.at(-1)).toMatchObject({ mode: 'minutes', scorecards: 0, status: 'Awaiting confirmation' });
    const aside = await ok('nsc-chair', `/nsc/APP-KEN-001/sessions/${recorded.nscSessions.at(-1).id}`, 'POST', { expectedVersion: recorded.version, confirm: false, note: 'The vote of one member is recorded wrongly.' });
    expect(aside.status).toBe('Submitted'); expect(aside.nscSessions.at(-1).status).toBe('Deferred');
    expect((await session()).status).toBe(200);
  });
  it('refuses a stale version and an external application', async () => {
    expect((await call('nsc-member', '/nsc/APP-KEN-001/scorecard', 'POST', { expectedVersion: 1, criteria: scores(3), recommendation: 'Support', comment: 'Reviewed against the five criteria.' })).status).toBe(409);
    await ok('admin', '/integrations/external/receive', 'POST', {}); const external = store.read().applications.find(a => a.origin?.route === 'external')!;
    expect((await call('admin', `/nsc/${external.id}/mode`, 'POST', { expectedVersion: external.version, mode: 'minutes' })).status).toBeGreaterThanOrEqual(403);
  });
});

describe('step 4: the results matrix', () => {
  const project = async (id: string, account = 'amina') => (await ok<Bootstrap>(account, '/bootstrap')).projects.find(p => p.id === id)!;
  const filled = (p: Project) => ({ results: [{ id: 'R1', statement: 'Shared collection services are running and used', indicatorIds: [p.indicators[0].id] }, { id: 'R2', statement: 'Community enterprises earn from recovered materials', indicatorIds: p.indicators.slice(1).map(i => i.id) }], activities: Object.fromEntries(p.activities.map((a, i) => [a.id, { resultId: i < 2 ? 'R1' : 'R2', meansOfVerification: 'Signed register checked at a field visit', budget: { grant: (a.plannedCost || 0) + (i === 1 ? (p.grantAmount || 0) - p.activities.reduce((n, x) => n + (x.plannedCost || 0), 0) : 0), applicant: 500, counterpart: i === 1 ? 2000 : 0 } }])) });

  it('shows an approved baseline on grants under way and a starting draft on a new grant', async () => {
    const active = await project('KEN-001'); expect(active.matrix).toMatchObject({ status: 'Approved', revision: 1 }); expect(active.matrix!.baseline!.results).toHaveLength(2);
    expect(matrixTotals(active.matrix!)).toMatchObject({ grant: 48000, applicant: 12000, counterpart: 0 }); expect(active.activities.every(a => a.resultId && a.meansOfVerification)).toBe(true);
    const starting = await project('KEN-004'); expect(starting.matrix).toBeUndefined(); const derived = matrixOf(starting); expect(derived).toMatchObject({ status: 'Draft', derived: true }); expect(derived.results).toHaveLength(3); expect(matrixGaps(starting, derived).length).toBeGreaterThan(0);
  });
  it('takes a draft through submission and approval, and only then writes the baseline to the activities', async () => {
    const start = await project('KEN-004', 'editor-no-approval');
    expect((await call('editor-no-approval', '/gms/KEN-004/matrix/submit', 'POST', {})).status).toBe(422);
    const saved = await ok<Project>('editor-no-approval', '/gms/KEN-004/matrix', 'POST', filled(start)); expect(saved.matrix).toMatchObject({ status: 'Draft', revision: 1, baseline: null }); expect(saved.activities[0].resultId).toBeUndefined();
    const over = filled(start); over.activities[start.activities[0].id].budget.grant += 1; await ok('editor-no-approval', '/gms/KEN-004/matrix', 'POST', over);
    const unbalanced = await call('editor-no-approval', '/gms/KEN-004/matrix/submit', 'POST', {}); expect(unbalanced.status).toBe(422); expect((await unbalanced.json()).details.join(' ')).toMatch(/add up to the grant amount/);
    await ok('editor-no-approval', '/gms/KEN-004/matrix', 'POST', filled(start));
    const submitted = await ok<Project>('editor-no-approval', '/gms/KEN-004/matrix/submit', 'POST', {}); expect(submitted.matrix!.status).toBe('Submitted');
    expect((await call('editor-no-approval', '/gms/KEN-004/matrix', 'POST', filled(start))).status).toBe(409);
    expect((await call('editor-no-approval', '/gms/KEN-004/matrix/decision', 'POST', { decision: 'Approved' })).status).toBe(403);
    expect((await call('amina', '/gms/KEN-004/matrix/decision', 'POST', { decision: 'Returned' })).status).toBe(422);
    const approved = await ok<Project>('amina', '/gms/KEN-004/matrix/decision', 'POST', { decision: 'Approved' });
    expect(approved.matrix).toMatchObject({ status: 'Approved', approvedByName: 'Amina Hassan' }); expect(approved.matrix!.baseline!.revision).toBe(1); expect(approved.activities[2]).toMatchObject({ resultId: 'R2', meansOfVerification: 'Signed register checked at a field visit' });
    expect(grantSteps({ project: approved })[3]).toMatchObject({ state: 'done', headline: 'Baseline approved' });
  });
  it('changes an approved baseline only through a numbered revision, with grant amounts fixed', async () => {
    const before = await project('KEN-001', 'grantee'); const content = () => structuredClone({ results: before.matrix!.results, activities: before.matrix!.activities });
    expect((await call('grantee', '/gms/KEN-001/matrix', 'POST', content())).status).toBe(409);
    expect((await call('viewer', '/gms/KEN-001/matrix/revise', 'POST', { reason: 'A reason that is long enough.' })).status).toBe(403);
    const opened = await ok<Project>('grantee', '/gms/KEN-001/matrix/revise', 'POST', { reason: 'The county government has confirmed a contribution to the monitoring work.' }); expect(opened.matrix).toMatchObject({ status: 'Draft', revision: 2 }); expect(opened.matrix!.baseline!.revision).toBe(1);
    expect(grantSteps({ project: opened })[3]).toMatchObject({ state: 'done', headline: 'Revision 2 in draft' });
    const grantChange = content(); grantChange.activities['KEN-001-A3'].lines![0].amount += 100; expect((await call('grantee', '/gms/KEN-001/matrix', 'POST', grantChange)).status).toBe(422);
    const revised = content(); revised.activities['KEN-001-A3'].lines!.push({ id: 'county', category: 'transportation', description: 'County vehicle days', source: 'counterpart', amount: 3000 }); revised.activities['KEN-001-A3'].meansOfVerification = 'County monitoring report, countersigned';
    await ok('grantee', '/gms/KEN-001/matrix', 'POST', revised); await ok('grantee', '/gms/KEN-001/matrix/submit', 'POST', {});
    const returned = await ok<Project>('amina', '/gms/KEN-001/matrix/decision', 'POST', { decision: 'Returned', comment: 'Attach the county letter.' }); expect(returned.matrix).toMatchObject({ status: 'Draft', returnNote: 'Amina Hassan: Attach the county letter.' }); expect(returned.activities.find(a => a.id === 'KEN-001-A3')!.meansOfVerification).not.toMatch(/County/);
    await ok('grantee', '/gms/KEN-001/matrix/submit', 'POST', {}); const approved = await ok<Project>('amina', '/gms/KEN-001/matrix/decision', 'POST', { decision: 'Approved' });
    expect(approved.matrix!.baseline).toMatchObject({ revision: 2 }); expect(matrixTotals(approved.matrix!).counterpart).toBe(3000); expect(approved.activities.find(a => a.id === 'KEN-001-A3')!.meansOfVerification).toMatch(/County/);
    await ok('grantee', '/gms/KEN-001/matrix/revise', 'POST', { reason: 'Opened by mistake, to be withdrawn.' }); const withdrawn = await ok<Project>('grantee', '/gms/KEN-001/matrix/withdraw', 'POST', {}); expect(withdrawn.matrix).toMatchObject({ status: 'Approved', revision: 2 });
  });
  it('keeps the budget by funding source from accounts without finance access', async () => {
    const seen = await project('KEN-001', 'content'); expect(Object.values(seen.matrix!.activities).every(row => row.budget.grant === 0 && row.budget.applicant === 0)).toBe(true); expect(seen.matrix!.results).toHaveLength(2);
  });
});

describe('second pass: parallel steps and one working draft', () => {
  it('shows activity reports and reporting as under way together once the baseline is approved', () => {
    const { state } = createReviewDataset(); const p = state.projects.find(x => x.id === 'KEN-001')!; const application = state.applications.find(a => a.projectId === p.id);
    const states = grantSteps({ application, project: p, reports: state.reports }).map(s => s.state); expect(states.slice(3)).toEqual(['done', 'current', 'current', 'upcoming']);
  });
  it('reopens the working draft when the interim report is asked for again', async () => {
    const first = await ok<{ report: Report }>('amina', '/gms/KEN-001/reports', 'POST', { kind: 'Interim' }), again = await ok<{ report: Report }>('amina', '/gms/KEN-001/reports', 'POST', { kind: 'Interim' });
    expect(again.report.id).toBe(first.report.id); expect(first.report.title).toBe('Mangroves for tomorrow: interim report');
    const edited = await ok<Report>('amina', `/gms/KEN-001/reports/${first.report.id}`, 'POST', { expectedVersion: first.report.version, sections: { summary: 'Planting is complete.' } });
    await ok('amina', `/reports/${first.report.id}/submit`, 'POST', { expectedVersion: edited.version });
    expect((await ok<{ report: Report }>('amina', '/gms/KEN-001/reports', 'POST', { kind: 'Interim' })).report.id).not.toBe(first.report.id);
  });
});


describe('tranche A: the GMS steps on SGP Mexico\'s base', () => {
  const project = async (id: string, account = 'amina') => (await ok<Bootstrap>(account, '/bootstrap')).projects.find(p => p.id === id)!;
  it('carries budget lines by category and funding source, and derives the totals from them', async () => {
    const p = await project('KEN-001'); const row = p.matrix!.activities['KEN-001-A2'];
    expect(row.lines!.map(l => [l.category, l.source])).toEqual([['supplies', 'grant'], ['equipment', 'grant'], ['personnel', 'grant'], ['labor', 'applicant']]);
    expect(budgetOfLines(row.lines!)).toEqual(row.budget); expect(matrixByCategory(p.matrix!)[0]).toMatchObject({ category: 'labor', total: 12000 });
    await ok('grantee', '/gms/KEN-001/matrix/revise', 'POST', { reason: 'The county has confirmed a contribution to monitoring.' });
    const content = structuredClone({ results: p.matrix!.results, activities: p.matrix!.activities });
    content.activities['KEN-001-A3'].lines!.push({ id: 'new', category: 'transportation', description: 'County vehicle days', source: 'counterpart', amount: 3000 });
    const saved = await ok<Project>('grantee', '/gms/KEN-001/matrix', 'POST', content); expect(saved.matrix!.activities['KEN-001-A3'].budget.counterpart).toBe(3000);
    content.activities['KEN-001-A3'].lines![0].amount += 50; expect((await call('grantee', '/gms/KEN-001/matrix', 'POST', content)).status).toBe(422); // grant lines must still add up to the baseline
    content.activities['KEN-001-A3'].lines![0].amount -= 50; content.activities['KEN-001-A3'].lines![0].category = 'nonsense'; expect((await call('grantee', '/gms/KEN-001/matrix', 'POST', content)).status).toBe(422);
    expect((await project('KEN-001', 'content')).matrix!.activities['KEN-001-A3'].lines).toBeUndefined(); // no budget detail without finance access
  });
  it('keeps an unsaved matrix per person and clears it on save', async () => {
    const p = await project('KEN-004', 'editor-no-approval'); const content = { results: [{ id: 'R1', statement: 'Kept while editing', indicatorIds: [] }], activities: {} };
    expect((await ok<{ saved: string }>('editor-no-approval', '/gms/KEN-004/matrix/draft', 'POST', { content })).saved).toBeTruthy();
    expect((await project('KEN-004', 'editor-no-approval')).matrixDrafts!['editor-no-approval'].content.results[0].statement).toBe('Kept while editing'); expect((await project('KEN-004', 'editor-no-approval')).version).toBe(p.version);
    expect((await project('KEN-004', 'amina')).matrixDrafts).toBeUndefined(); expect((await call('viewer', '/gms/KEN-004/matrix/draft', 'POST', { content })).status).toBe(403);
    await ok('editor-no-approval', '/gms/KEN-004/matrix', 'POST', matrixOf(p)); expect((await project('KEN-004', 'editor-no-approval')).matrixDrafts?.['editor-no-approval']).toBeUndefined();
  });
  it('revises a target with its reason and keeps the earlier value', async () => {
    const p = await project('KEN-001'); const indicator = p.indicators[0];
    expect((await call('grantee', `/gms/KEN-001/indicators/${indicator.id}`, 'POST', { baseline: 0, target: 90, reason: 'A second plot has been added.' })).status).toBe(403);
    expect((await call('amina', `/gms/KEN-001/indicators/${indicator.id}`, 'POST', { baseline: indicator.baseline, target: 90, reason: 'short' })).status).toBe(422);
    const revised = await ok<Project>('amina', `/gms/KEN-001/indicators/${indicator.id}`, 'POST', { baseline: indicator.baseline, target: 90, reason: 'A second plot has been added to the site.' });
    expect(revised.indicators[0]).toMatchObject({ target: 90 }); expect(revised.indicators[0].revisions![0]).toMatchObject({ byName: 'Amina Hassan', target: { from: indicator.target, to: 90 } });
  });
  it('generates the project number at NSC approval and reads activity states as Mexico\'s system does', async () => {
    expect(opYear('2025-06-30')).toBe(1); expect(opYear('2025-07-01')).toBe(2); expect(opYear('2026-07-01')).toBe(3);
    expect(projectNumber({ countryCode: 'NEP', approval: '2026-03-01', theme: 'Climate change mitigation', sequence: 1 })).toBe('NEP/SGP/OP8/Y2/CORE/CC/2026/01');
    expect(projectNumber({ countryCode: 'NEP', approval: '2026-03-01', theme: 'x', partnership: 'ICCA-GSI', sequence: 1 })).toBe('NEP/ICCA-GSI/2026/01');
    const { state } = createReviewDataset(); const p = state.projects.find(x => x.id === 'KEN-001')!; expect(p.activities.map(activityStage)).toEqual(['completed', 'in_progress', 'in_progress', 'in_progress']); expect(activityStage({ ...p.activities[1], progress: 0, status: 'Draft', reports: [] })).toBe('pending');
  });
  it('closes a grant on the register\'s five requirements, with the grantee\'s closing summary', async () => {
    const fact = (name: string, account = 'nino') => call(account, '/gms/GEO-002/closure-facts', 'PATCH', { fact: name, date: '2026-11-28' });
    const p = await project('GEO-002', 'nino'); const open = p.activities.find(a => a.status !== 'Accepted')!;
    expect((await call('nino', '/gms/GEO-002/closing-summary', 'POST', { summary: 'The cooperative now runs the collection service on its own income.', sustainability: 'Fees cover the running costs.' })).status).toBe(422); // an activity is still open
    await ok(open.reviewerId!, `/projects/GEO-002/activities/${open.id}/review`, 'POST', { expectedVersion: p.version, action: 'accept', comment: 'Verified at the closing visit.', evidenceRationale: 'Verified at the closing visit.' });
    for (const name of ['resultsVerified', 'finalReportAccepted', 'financialAcquittal', 'assetsResolved']) expect((await fact(name)).status).toBe(200);
    expect((await fact('sustainability')).status).toBe(422); const blocked = await fact('administrativeClosure'); expect(blocked.status).toBe(422); expect((await blocked.json()).error).toMatch(/sustainability and closing summary/);
    const summarized = await ok<Project>('nino', '/gms/GEO-002/closing-summary', 'POST', { summary: 'The cooperative now runs the collection service on its own income.', sustainability: 'Fees cover the running costs.' }); expect(summarized.closingSummary!.byName).toBeTruthy();
    expect((await fact('sustainability')).status).toBe(200); const closed = await (await fact('administrativeClosure')).json(); expect(closed.status).toBe('Closed'); expect(grantSteps({ project: closed })[6].state).toBe('done');
  });
});

describe('tranche B: email outbox and the grant calendar', () => {
  const view = async (account = 'admin') => ok<any>(account, '/integrations');
  it('writes Mexico\'s messages when a report is filed and reviewed, addressed to the right people', async () => {
    await ok('grantee', '/gms/KEN-001/activity-reports', 'POST', { activityId: 'KEN-001-A2', period: 'Nov 2026', narrative: 'Planted the second plot and trained the monitors.', claimedAmount: 1200, evidenceNote: 'Receipts held at the cooperative office.' });
    let mail = (await view()).mail.messages; expect(mail[0]).toMatchObject({ template: 'activity-report', source: 'SGP Mexico', locale: 'en', status: 'Held in the local outbox' }); expect(mail[0].subject).toBe('New activity report - Mangroves for tomorrow'); expect(mail[0].body).toContain('Activity: Restore priority sites');
    const report = store.read().projects.find(p => p.id === 'KEN-001')!.activities[1].reports!.at(-1)!;
    const reviewed = await ok<Project>('reviewer', `/gms/KEN-001/activity-reports/${report.id}`, 'PATCH', { decision: 'Accepted', completes: true, observations: { general: 'On track.' } });
    expect(reviewed.activities[1]).toMatchObject({ status: 'Accepted', progress: 100 }); // validating the last report completes the activity
    mail = (await view()).mail.messages; expect(mail[0]).toMatchObject({ template: 'activity-validated', to: { name: 'Grace Wanjiku' } });
    expect((await view('grantee').catch(() => null))).toBeNull(); // the outbox is for programme staff
    expect((await view('nino')).mail.messages.some((m: any) => m.projectId === 'KEN-001')).toBe(false); // another country's messages stay out
  });
  it('writes in Spanish where the country programme works in it', async () => {
    expect(mailLocale({ id: 'x', name: 'x', initials: 'x', email: 'x@example.org', assignments: [] }, 'PER')).toBe('es'); expect(MAIL_TEMPLATES['activity-validated'].es.subject).toBe('Actualización de actividades - {{project}}');
  });
  it('derives report, agreement and closure dates from the record and marks what is overdue', () => {
    const { state } = createReviewDataset(); const p = state.projects.find(x => x.id === 'KEN-001')!; const items = grantCalendar(p, state.reports, '2026-11-30');
    expect(items.map(i => i.kind)).toEqual(expect.arrayContaining(['instalment', 'interim-report', 'activity', 'agreement', 'final-report', 'closure']));
    const final = items.find(i => i.kind === 'final-report')!, end = p.revisedEnd || p.plannedEnd; expect(daysBetween(end, final.date)).toBe(30); expect(final.state).toBe('upcoming');
    expect(grantCalendar(p, state.reports, '2030-01-01').find(i => i.kind === 'final-report')!.state).toBe('overdue');
    expect(grantCalendar({ ...p, status: 'Closed' }, state.reports, '2030-01-01').every(i => i.state === 'done')).toBe(true);
  });
  it('moves the dates tied to the old end when an extension is approved', () => {
    const { state } = createReviewDataset(); const p = state.projects.find(x => x.id === 'KEN-001')!; const end = p.plannedEnd; p.activities[3].plannedEnd = end; const last = [...p.instalments].sort((a, b) => a.dueDate.localeCompare(b.dueDate)).at(-1)!; last.dueDate = end;
    const moved = propagateEndDate(p, end, '2027-09-30'); expect(moved).toHaveLength(2); expect(p.activities[3].plannedEnd).toBe('2027-09-30'); expect(last.dueDate).toBe('2027-09-30'); expect(p.activities[0].plannedEnd).not.toBe('2027-09-30'); // an accepted activity keeps its date
  });
  it('runs the reminder job once per obligation and keeps it to administrators', async () => {
    expect((await call('amina', '/integrations/reminders/run', 'POST', {})).status).toBe(403);
    const first = await ok<{ due: number; queued: number }>('admin', '/integrations/reminders/run', 'POST', {}); expect(first.due).toBeGreaterThan(0); expect(first.queued).toBeGreaterThan(0);
    const again = await ok<{ due: number; queued: number }>('admin', '/integrations/reminders/run', 'POST', {}); expect(again.queued).toBe(0);
    const messages = (await view()).mail.messages.filter((m: any) => m.template === 'deadline'); expect(messages.length).toBe(first.queued); expect(messages.every((m: any) => /\d{4}-\d{2}-\d{2}/.test(m.subject))).toBe(true);
  });
});

describe('tranche C: finance', () => {
  const grant = (id = 'KEN-001') => store.read().projects.find(p => p.id === id)!;
  it('works reconciliation out from the record and keeps the explanation beside the check', async () => {
    const { reconcile } = await import('../shared/finance');
    const checks = reconcile(grant(), store.read().reports, '2026-12-02');
    expect(checks.map(c => c.key)).toEqual(['instalment-unpaid:KEN-001-INS2']); expect(checks[0]).toMatchObject({ status: 'Open', amount: 14400 });
    expect((await call('grantee', '/gms/KEN-001/reconciliation', 'POST', { key: checks[0].key, note: 'Payment is with the finance unit.' })).status).toBe(403);
    expect((await call('amina', '/gms/KEN-001/reconciliation', 'POST', { key: 'overpaid', note: 'Not a check raised on this grant.' })).status).toBe(404);
    const before = structuredClone(grant().finance.transactions);
    await ok('amina', '/gms/KEN-001/reconciliation', 'POST', { key: checks[0].key, note: 'Payment is with the finance unit; expected this week.' });
    expect(reconcile(grant(), store.read().reports, '2026-12-02')[0]).toMatchObject({ status: 'Explained', note: 'Payment is with the finance unit; expected this week.' });
    expect(grant().finance.transactions).toEqual(before);
    // The check goes once the feed settles the request.
    await ok('admin', '/integrations/feed/run', 'POST', {});
    expect(reconcile(grant(), store.read().reports, '2026-12-02').some(c => c.rule === 'instalment-unpaid')).toBe(false);
  });
  it('raises the feed-against-record checks: overpayment, payment before start, another currency, final payment without a report', async () => {
    const { reconcile } = await import('../shared/finance'); const state = structuredClone(store.read()); const keys = (id: string) => reconcile(state.projects.find(p => p.id === id)!, state.reports, '2026-12-02').map(c => c.rule);
    const active = state.projects.find(p => p.id === 'KEN-001')!; active.finance.payment = 50000; expect(keys('KEN-001')).toContain('overpaid');
    active.finance.transactions.push({ ...active.finance.transactions[0], id: 'TX-EUR', currency: 'EUR' }); expect(keys('KEN-001')).toContain('other-currency');
    const starting = state.projects.find(p => p.id === 'KEN-004')!; starting.finance.payment = 500; expect(keys('KEN-004')).toContain('paid-before-start');
    expect(keys('KEN-002')).toContain('final-paid-no-report'); expect(keys('KEN-005')).toEqual([]);
    const closed = state.projects.find(p => p.id === 'KEN-005')!; closed.finance.payment = 40000; expect(keys('KEN-005')).toEqual(['closed-balance']);
    active.finance.payment = 24000; active.finance.commitment = null; active.finance.transactions = active.finance.transactions.filter(t => t.type === 'Payment' && t.currency === 'USD');
    active.agreement = { reference: 'KEN/A/1', nscApprovalDate: '2025-06-01', signedAt: '2025-06-20', signedBy: 'Grace Wanjiku', fundingCode: '', status: 'Signed', recordedBy: 'Amina', recordedAt: '2025-06-20T10:00:00.000Z' };
    expect(keys('KEN-001')).toContain('no-commitment');
  });
  it('terminates a grant, holds its open requests and shows what is to be recovered', async () => {
    const { reconcile } = await import('../shared/finance');
    expect((await call('grantee', '/gms/KEN-001/terminate', 'POST', { date: '2026-12-01', reason: 'The organization dissolved in November.' })).status).toBe(403);
    expect((await call('amina', '/gms/KEN-001/terminate', 'POST', { date: '2026-12-01', reason: 'Too short' })).status).toBe(422);
    const ended = await ok<Project>('amina', '/gms/KEN-001/terminate', 'POST', { date: '2026-12-01', reason: 'The organization dissolved in November and cannot complete the work.' });
    expect(ended).toMatchObject({ status: 'Closed', termination: { date: '2026-12-01', byName: 'Amina Hassan' } }); expect(ended.paymentRequests[0]).toMatchObject({ status: 'Follow-up' }); expect(ended.paymentRequests[0].note).toContain('terminated');
    const checks = reconcile(grant(), store.read().reports, '2026-12-02'); expect(checks.map(c => c.rule)).toEqual(['terminated-balance']); expect(checks[0].amount).toBe(24000 - (await import('../shared/finance')).acceptedSpending(grant()));
    expect((await ok<any>('admin', '/integrations')).mail.messages[0]).toMatchObject({ template: 'grant-terminated' });
    const reopened = await ok<Project>('amina', '/projects/KEN-001/reopen', 'POST', { expectedVersion: ended.version, note: 'Terminated in error.' }); expect(reopened.termination).toBeUndefined();
  });
  it('keeps co-financing with its confirming document and converts it at the table rate', async () => {
    const { cofinancingSummary, toUsd } = await import('../shared/finance'); const version = () => grant().version;
    expect((await call('amina', '/projects/KEN-001/cofinancing', 'POST', { expectedVersion: version(), partner: 'County government', kind: 'Cash', committed: 1295000, actual: 647500, currency: 'KES', period: '2026' })).status).toBe(422); // received with no document
    const saved = await ok<Project>('amina', '/projects/KEN-001/cofinancing', 'POST', { expectedVersion: version(), partner: 'County government', kind: 'Cash', committed: 1295000, actual: 647500, currency: 'KES', period: '2026', evidenceId: 'REVIEW-ASSET-KEN-001-AGREEMENT' });
    const row = saved.cofinancing.at(-1)!; expect(row).toMatchObject({ evidenceId: 'REVIEW-ASSET-KEN-001-AGREEMENT', currency: 'KES' });
    let summary = cofinancingSummary(grant()); expect(summary.rows.at(-1)).toMatchObject({ committedUsd: 10000, receivedUsd: 5000 }); expect(summary.missingRates).toEqual([]);
    const updated = await ok<Project>('amina', `/projects/KEN-001/cofinancing/${row.id}`, 'PATCH', { expectedVersion: version(), partner: 'County government', kind: 'Cash', committed: 1295000, actual: 1295000, currency: 'KES', period: '2026' });
    expect(updated.cofinancing.at(-1)).toMatchObject({ actual: 1295000, evidenceId: 'REVIEW-ASSET-KEN-001-AGREEMENT' }); expect(updated.cofinancing.length).toBe(saved.cofinancing.length);
    await ok('amina', '/projects/KEN-001/cofinancing', 'POST', { expectedVersion: version(), partner: 'Village fund', kind: 'In-kind', committed: 900, actual: null, currency: 'ZZZ', period: '2026' });
    summary = cofinancingSummary(grant()); expect(summary.missingRates).toEqual(['ZZZ']); expect(toUsd(900, 'ZZZ')).toBeNull();
    expect((await call('amina', '/projects/KEN-001/cofinancing', 'POST', { expectedVersion: version(), partner: 'X', kind: 'Cash', committed: 1, actual: null, currency: 'KSH1', period: '2026' })).status).toBe(422);
  });
  it('lists what a payment request needs, and refuses a payment matched twice or in another currency', async () => {
    const { requestChecklist } = await import('../shared/finance'); const version = () => grant().version;
    const request = grant().paymentRequests[0]; let list = requestChecklist(grant(), request, store.read().reports, 'V-1');
    expect(list.map(i => i.key)).toEqual(['agreement', 'instalment', 'documents', 'report', 'vendor']); expect(list.find(i => i.key === 'documents')!.met).toBe(false);
    const withDocs = await ok<Project>('amina', `/projects/KEN-001/requests/${request.id}`, 'PATCH', { expectedVersion: version(), evidenceIds: ['REVIEW-ASSET-KEN-001-REPORT'] });
    list = requestChecklist(withDocs, withDocs.paymentRequests[0], store.read().reports, null); expect(list.find(i => i.key === 'documents')!.met).toBe(true); expect(list.find(i => i.key === 'vendor')!.met).toBe(false);
    expect((await call('amina', `/projects/KEN-001/requests/${request.id}`, 'PATCH', { expectedVersion: version(), evidenceIds: ['ASSET-GEO-001'] })).status).not.toBe(200); // another country's document
    const payments = grant().finance.transactions.filter(t => t.type === 'Payment'); const total = payments.reduce((s, t) => s + t.amount, 0);
    const second = await ok<Project>('amina', '/projects/KEN-001/requests', 'POST', { expectedVersion: version(), instalmentId: 'KEN-001-INS1', amount: total, currency: 'USD', note: 'First instalment.' }); const made = second.paymentRequests.at(-1)!;
    await ok('amina', `/projects/KEN-001/requests/${made.id}`, 'PATCH', { expectedVersion: version(), transactionIds: payments.map(t => t.id), status: 'Matched' });
    const duplicate = await call('amina', `/projects/KEN-001/requests/${request.id}`, 'PATCH', { expectedVersion: version(), transactionIds: [payments[0].id] }); expect(duplicate.status).toBe(409); expect((await duplicate.json()).error).toMatch(/already matched/);
    const euro = await ok<Project>('amina', '/projects/KEN-001/requests', 'POST', { expectedVersion: version(), instalmentId: null, amount: 100, currency: 'EUR', note: 'Euro request.' });
    const wrong = await call('amina', `/projects/KEN-001/requests/${euro.paymentRequests.at(-1)!.id}`, 'PATCH', { expectedVersion: version(), transactionIds: [payments[0].id] }); expect(wrong.status).toBe(422); expect((await wrong.json()).error).toMatch(/same currency/);
  });
  it('reconciles every figure on the country finance dashboard with the grants behind it', async () => {
    const { toUsd, round2 } = await import('../shared/finance'); const view = await ok<any>('admin', '/finance/overview'); const state = store.read();
    expect(view.countries.length).toBeGreaterThan(3);
    for (const row of view.countries) {
      const grants = state.projects.filter(p => p.countryCode === row.countryCode && p.agencyId === 'UNDP'); const sum = (pick: (p: Project) => number | null) => round2(grants.reduce((s, p) => s + (toUsd(pick(p), p.currency) || 0), 0));
      expect(row.grants).toBe(grants.length); expect(row.approved).toBe(sum(p => p.grantAmount)); expect(row.committed).toBe(sum(p => p.finance.commitment)); expect(row.paid).toBe(sum(p => p.finance.payment)); expect(row.spent).toBe(sum(p => p.finance.expenditure));
      expect(row.allocated).toBe(row.allocations.reduce((s: number, a: any) => s + a.amount, 0)); expect(row.unprogrammed).toBe(round2(row.allocated - row.approved)); expect(row.unprogrammed).toBeGreaterThanOrEqual(0);
      expect(row.allocations.every((a: any) => a.source === 'PIMS+ allocations (sample)')).toBe(true); expect(row.openChecks).toBe(row.checks.filter((c: any) => c.status === 'Open').length);
    }
    const kenya = await ok<any>('amina', '/finance/overview'); expect(kenya.countries.map((c: any) => c.countryCode)).toEqual(['KEN']);
    const grantee = await ok<any>('grantee', '/finance/overview'); expect(grantee.countries.every((c: any) => c.allocated === null && c.unprogrammed === null)).toBe(true); // a grantee sees its own grants and no country allocation
  });
});

describe('tranche D: records', () => {
  it('keeps organization identity fields for the country team and the organization, and records the identity check', async () => {
    const saved = await ok<any>('admin', '/organizations/ORG-KEN-001', 'PATCH', { expectedVersion: 1, countryCode: 'KEN', acronym: 'CWC', taxId: 'P051234567X', phone: '+254 700 000 000', address: 'Kilifi', website: 'https://example.org', bankRecord: 'On file in Quantum', type: 'Cooperative' });
    expect(saved).toMatchObject({ acronym: 'CWC', taxId: 'P051234567X', bankRecord: 'On file in Quantum', type: 'Cooperative' });
    expect((await call('admin', '/organizations/ORG-KEN-001', 'PATCH', { expectedVersion: 1, countryCode: 'KEN', bankRecord: 'IBAN 1234' })).status).toBe(422); // a status, never the details
    expect((await call('admin', '/organizations/ORG-KEN-001', 'PATCH', { expectedVersion: 1, countryCode: 'KEN', website: 'example.org' })).status).toBe(422);
    const seen = async (account: string) => (await ok<any>(account, '/bootstrap')).organizations.find((o: any) => o.id === 'ORG-KEN-001');
    expect(await seen('amina')).toMatchObject({ taxId: 'P051234567X', bankRecord: 'On file in Quantum' }); expect(await seen('grantee')).toMatchObject({ taxId: 'P051234567X' });
    const reviewer = await seen('reviewer'); expect(reviewer.name).toBeTruthy(); expect(reviewer.taxId).toBeUndefined(); expect(reviewer.bankRecord).toBeUndefined(); expect(reviewer.phone).toBeUndefined();
    expect((await call('grantee', '/organizations/ORG-KEN-001/identity', 'POST', { status: 'Verified', source: 'Certificate' })).status).toBe(403);
    expect((await call('amina', '/organizations/ORG-KEN-001/identity', 'POST', { status: 'Mismatch', source: 'Vendor record' })).status).toBe(422);
    const checked = await ok<any>('amina', '/organizations/ORG-KEN-001/identity', 'POST', { status: 'Verified', source: 'Registration certificate' }); expect(checked.identity).toMatchObject({ status: 'Verified', byName: 'Amina Hassan' });
    const changed = await ok<any>('admin', '/organizations/ORG-KEN-001', 'PATCH', { expectedVersion: 1, countryCode: 'KEN', taxId: 'P059999999Z' }); expect(changed.identity.status).toBe('Not checked'); // a changed tax ID is checked again
  });
  it('keeps earlier appointments, applies the sample term rule and lists terms that are ending', async () => {
    expect((await call('admin', '/people/PERSON-KEN-CHAIR', 'PATCH', { expectedVersion: 1, countryCode: 'KEN', termStart: '2028-01-01', termEnd: '2032-12-31' })).status).toBe(422); // five years
    const renewed = await ok<any>('admin', '/people/PERSON-KEN-CHAIR', 'PATCH', { expectedVersion: 1, countryCode: 'KEN', termStart: '2028-01-01', termEnd: '2030-12-31' });
    expect(renewed.appointments).toHaveLength(1); expect(renewed.appointments[0]).toMatchObject({ termStart: '2025-01-01', termEnd: '2027-12-31' });
    const third = await call('admin', '/people/PERSON-KEN-CHAIR', 'PATCH', { expectedVersion: 1, countryCode: 'KEN', termStart: '2031-01-01', termEnd: '2033-12-31' }); expect(third.status).toBe(422); expect((await third.json()).error).toMatch(/consecutive terms/);
    const excepted = await ok<any>('admin', '/people/PERSON-KEN-CHAIR', 'PATCH', { expectedVersion: 1, countryCode: 'KEN', termStart: '2031-01-01', termEnd: '2033-12-31', termException: 'NSC resolution of 4 November: no successor nominated.' }); expect(excepted.appointments).toHaveLength(2); expect(excepted.termException).toMatch(/successor/);
    const soon = new Date(Date.now() + 20 * 86400000).toISOString().slice(0, 10);
    await ok('admin', '/people/PERSON-KEN-COORDINATOR', 'PATCH', { expectedVersion: 1, countryCode: 'KEN', termEnd: soon });
    const list = (await ok<any>('admin', '/bootstrap')).worklist; expect(list.find((i: any) => i.id === 'appointment:PERSON-KEN-COORDINATOR')).toMatchObject({ action: 'Renew or replace', date: soon });
    expect((await ok<any>('grantee', '/bootstrap')).worklist.some((i: any) => i.id.startsWith('appointment:'))).toBe(false);
    const run = await ok<any>('admin', '/integrations/reminders/run', 'POST', {}); expect(run.queued).toBeGreaterThan(0);
    expect((await ok<any>('admin', '/integrations')).mail.messages.some((m: any) => /Amina Hassan/.test(m.subject + m.body) && /Term ends/.test(m.subject + m.body))).toBe(true);
  });
  it('raises stage rules with a rule and a place to correct them, and puts an assigned follow-up on that person\'s work list', async () => {
    const findings = await ok<any[]>('amina', '/quality'); const ready = findings.find(f => f.id === 'KEN-004:stage:first-payment')!;
    expect(ready).toMatchObject({ rule: 'R11', ruleLabel: 'Ready for the first payment', target: '/core/projects/KEN-004?step=3' }); expect(ready.issue).toMatch(/signed agreement/);
    expect(findings.every(f => f.rule && f.target)).toBe(true);
    expect((await call('amina', '/quality', 'POST', { id: ready.id, expectedVersion: ready.version, fingerprint: ready.fingerprint, decision: 'Follow-up', note: 'Agreement goes for signature this week.', assigneeId: 'nino' })).status).toBe(422); // someone who cannot read the grant
    const assigned = await ok<any>('amina', '/quality', 'POST', { id: ready.id, expectedVersion: ready.version, fingerprint: ready.fingerprint, decision: 'Follow-up', note: 'Agreement goes for signature this week.', assigneeId: 'editor-no-approval', dueDate: '2026-12-10' });
    expect(assigned.assignee).toMatchObject({ id: 'editor-no-approval' });
    const list = (await ok<any>('editor-no-approval', '/bootstrap')).worklist; expect(list).toEqual([expect.objectContaining({ id: `quality:${ready.id}`, action: 'Check the record', href: '/core/projects/KEN-004?step=3', date: '2026-12-10' })]);
    expect((await ok<any>('amina', '/bootstrap')).worklist.some((i: any) => i.id.startsWith('quality:'))).toBe(false);
    const state = structuredClone(store.read()); const { qualityFindings } = await import('../server/quality'); const amina = state.accounts.find(a => a.id === 'amina')!;
    const active = state.projects.find(p => p.id === 'KEN-001')!; active.grantAmount = 75000; active.summary = 'Short'; state.projects.push({ ...structuredClone(active), id: 'KEN-001-COPY', sourceIds: ['COPY'] });
    const rules = qualityFindings(state, amina).filter(f => f.recordId === 'KEN-001').map(f => f.rule); expect(rules).toEqual(expect.arrayContaining(['R10', 'R20', 'R22']));
  });
  it('previews a batch correction row by row and keeps a dismissed suggestion from coming back', async () => {
    const versions = () => Object.fromEntries(store.read().projects.filter(p => p.countryCode === 'KEN').map(p => [p.id, p.version]));
    const preview = await ok<any>('amina', '/projects/batch', 'POST', { mode: 'preview', report: true, ids: ['KEN-001', 'KEN-002'], patch: { strategyId: 'STR-GEO' }, versions: versions() });
    expect(preview.changes.every((c: any) => !c.valid && /country and agency/.test(c.reason))).toBe(true);
    const leads = await ok<any>('amina', '/projects/batch', 'POST', { mode: 'apply', skipInvalid: true, note: 'New programme assistant.', ids: ['KEN-001', 'KEN-002'], patch: { lead: 'Wanjiru Kamau' }, versions: versions() }); expect(leads.applied).toBe(2);
    expect(store.read().projects.find(p => p.id === 'KEN-001')!.history.at(-1)!.summary).toBe('Batch metadata correction: New programme assistant.');
    await ok('amina', '/projects/batch', 'POST', { mode: 'apply', ids: ['KEN-001'], patch: { theme: 'bio-diversity' }, versions: versions() });
    let suggestions = await ok<any[]>('amina', '/quality/suggestions'); expect(suggestions).toEqual([expect.objectContaining({ id: 'KEN-001:theme', current: 'bio-diversity', suggested: 'Biodiversity' })]);
    expect((await ok<any[]>('nino', '/quality/suggestions'))).toEqual([]);
    await ok('amina', '/quality/suggestions', 'POST', { id: 'KEN-001:theme', note: 'The grantee uses this spelling in its own title.' });
    suggestions = await ok<any[]>('amina', '/quality/suggestions'); expect(suggestions).toEqual([]); expect(store.read().projects.find(p => p.id === 'KEN-001')!.theme).toBe('bio-diversity');
  });
});

describe('tranche E: documents', () => {
  const upload = (account: string, projectId: string, assetId: string, content: string, name = 'note.txt') => fetch(`${root}/api/core/assets/upload`, { method: 'POST', headers: { Authorization: `Bearer ${token(account)}`, 'Content-Type': 'text/plain', 'x-project-id': projectId, 'x-asset-id': assetId, 'x-filename': encodeURIComponent(name) }, body: content });
  const asset = (id: string) => store.read().assets.find(a => a.id === id)!;
  it('scans an upload, types the document and keeps a replaced document on record', async () => {
    const blocked = await upload('amina', 'KEN-001', 'e-virus', 'X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*'); expect(blocked.status).toBe(422); expect((await blocked.json()).code).toBe('SCAN_BLOCKED'); expect(asset('e-virus')).toBeUndefined();
    expect((await upload('amina', 'KEN-001', 'e-exe', 'bytes', 'setup.exe')).status).toBe(422);
    expect((await upload('amina', 'KEN-001', 'e-amend', 'amendment one', 'Amendment 1 to the agreement.txt')).status).toBe(200); expect(asset('e-amend').scan).toMatchObject({ status: 'Clean', engine: 'Local scan stand-in' });
    const { typeOf } = await import('../shared/documents'); expect(typeOf(asset('e-amend'))).toEqual({ key: 'agreement-amendment', inferred: true });
    expect((await call('amina', '/assets/e-amend', 'PATCH', { expectedVersion: asset('e-amend').version, docType: 'made-up' })).status).toBe(422);
    await ok('amina', '/assets/e-amend', 'PATCH', { expectedVersion: asset('e-amend').version, docType: 'agreement-amendment', documentDate: '2026-11-20', supersedesId: 'REVIEW-ASSET-KEN-001-AGREEMENT' });
    expect(typeOf(asset('e-amend')).inferred).toBe(false); expect(asset('e-amend').supersedesId).toBe('REVIEW-ASSET-KEN-001-AGREEMENT');
    expect((await call('amina', '/assets/REVIEW-ASSET-KEN-001-AGREEMENT', 'PATCH', { expectedVersion: asset('REVIEW-ASSET-KEN-001-AGREEMENT').version, supersedesId: 'e-amend' })).status).toBe(422); // no loops
    expect((await call('amina', '/assets/e-amend', 'PATCH', { expectedVersion: asset('e-amend').version, supersedesId: 'ASSET-GEO-001' })).status).toBe(422); // another record
    expect(asset('REVIEW-ASSET-KEN-001-AGREEMENT').versions.length).toBeGreaterThan(0); // the replaced document is kept
  });
  it('lists the documents each stage requires and what meets them', async () => {
    const { requiredDocuments } = await import('../shared/documents'); const state = store.read(); const project = state.projects.find(p => p.id === 'KEN-001')!;
    const list = requiredDocuments(project, state.assets); expect(list.map(r => r.type)).toEqual(['agreement', 'vendor-form', 'progress-report', 'financial-report']);
    expect(list.find(r => r.type === 'agreement')).toMatchObject({ assetId: 'REVIEW-ASSET-KEN-001-AGREEMENT', inferred: true }); expect(list.find(r => r.type === 'vendor-form')!.assetId).toBeNull();
    expect(requiredDocuments(state.projects.find(p => p.id === 'KEN-002')!, state.assets).map(r => r.type)).toContain('final-report');
  });
  it('records a document received by WhatsApp and holds a second copy for a duplicate review', async () => {
    await upload('amina', 'KEN-001', 'e-wa1', 'receipt photo bytes', 'receipt-nov.txt');
    expect((await call('amina', '/assets/e-wa1', 'PATCH', { expectedVersion: asset('e-wa1').version, intake: { channel: 'WhatsApp' } })).status).toBe(422); // sender needed
    await ok('amina', '/assets/e-wa1', 'PATCH', { expectedVersion: asset('e-wa1').version, intake: { channel: 'WhatsApp', sender: 'Grace Wanjiku', receivedAt: '2026-11-28', note: 'Sent to the office number.' } });
    expect(asset('e-wa1')).toMatchObject({ sourceChannel: 'WhatsApp', intake: { channel: 'WhatsApp', sender: 'Grace Wanjiku', recordedBy: 'Amina Hassan' } });
    await upload('amina', 'KEN-001', 'e-wa2', 'receipt photo bytes', 'receipt-nov-again.txt'); expect(asset('e-wa2').intake).toMatchObject({ duplicateOf: 'e-wa1' });
    expect((await call('amina', '/assets/e-wa1', 'PATCH', { expectedVersion: asset('e-wa1').version, intakeResolution: 'Duplicate' })).status).toBe(409); // nothing to review on the first copy
    await ok('amina', '/assets/e-wa2', 'PATCH', { expectedVersion: asset('e-wa2').version, intakeResolution: 'Duplicate' }); expect(asset('e-wa2').intake!.resolution).toBe('Duplicate');
    const { requiredDocuments } = await import('../shared/documents'); await ok('amina', '/assets/e-wa2', 'PATCH', { expectedVersion: asset('e-wa2').version, docType: 'vendor-form' });
    expect(requiredDocuments(store.read().projects.find(p => p.id === 'KEN-001')!, store.read().assets).find(r => r.type === 'vendor-form')!.assetId).toBeNull(); // a duplicate does not meet a requirement
  });
  it('drafts the agreement from the approved record and adds a readable summary to the package', async () => {
    expect((await call('grantee', '/gms/KEN-001/agreement-draft')).status).toBe(403);
    const draft = await call('amina', '/gms/KEN-001/agreement-draft'); expect(draft.status).toBe(200); expect(draft.headers.get('content-type')).toContain('text/html'); const html = await draft.text();
    expect(html).toContain('Sample layout'); expect(html).toContain('Mangroves for tomorrow'); expect(html).toContain('USD 48,000'); expect(html).toContain('Coastal Women Collective'); expect(html).toContain('Second instalment');
    const pack = await call('amina', '/projects/KEN-001/export'); expect(pack.status).toBe(200); const JSZip = (await import('jszip')).default; const zip = await JSZip.loadAsync(Buffer.from(await pack.arrayBuffer()));
    const summary = await zip.file('summary.html')!.async('string'); expect(summary).toContain('Required documents'); expect(summary).toContain('Mangroves for tomorrow'); expect(summary).toContain('USD 48,000');
    const viewerPack = await call('viewer', '/projects/KEN-001/export'); if (viewerPack.status === 200) { const z = await JSZip.loadAsync(Buffer.from(await viewerPack.arrayBuffer())); expect(await z.file('summary.html')!.async('string')).toContain('Mangroves for tomorrow'); }
  });
  it('holds an application back until it carries the documents its call asks for', async () => {
    const { applicationDocumentGaps } = await import('../shared/documents'); const state = store.read(); const draft = state.applications.find(a => a.status === 'Draft' && a.countryCode === 'KEN'); expect(draft).toBeTruthy();
    const openCall = state.calls.find(c => c.id === draft!.callId)!; expect(applicationDocumentGaps(['registration-certificate', 'proposal-budget'], draft!, state.assets).length).toBeGreaterThan(0);
    const saved = await ok<any>('admin', `/calls/${openCall.id}`, 'PATCH', { expectedVersion: openCall.version || 1, countryCode: openCall.countryCode, requiredDocuments: ['registration-certificate', 'not-a-type'] }); expect(saved.requiredDocuments).toEqual(['registration-certificate']);
  });
});

describe('tranche F: results and reporting', () => {
  const ids = ['KEN-001', 'KEN-002'];
  it('reports on a period, lays the report out as its kind of document and lists what the layout still needs', async () => {
    expect((await call('amina', '/reports', 'POST', { title: 'Kenya AMR', kind: 'AMR', periodStart: '2026-12-01', cutoff: '2026-06-30', projectIds: ids, narrative: 'Year in review.' })).status).toBe(422);
    const report = await ok<Report>('amina', '/reports', 'POST', { title: 'Kenya AMR 2026', kind: 'AMR', periodStart: '2025-07-01', cutoff: '2026-06-30', projectIds: ids, narrative: 'Year in review.' });
    expect(report).toMatchObject({ periodStart: '2025-07-01', templateVersion: 'sample-amr-v1' });
    const layout = await call('amina', `/reports/${report.id}/layout`); expect(layout.status).toBe(200); const html = await layout.text();
    for (const part of ['Annual monitoring report (sample layout)', 'Portfolio in the period', 'Results against indicators', 'Financial delivery', 'Information still needed', '2025-07-01 to 2026-06-30', 'Mangroves for tomorrow']) expect(html).toContain(part);
    expect((await call('nino', `/reports/${report.id}/layout`)).status).not.toBe(200);
    const sheet = await ok<Report>('amina', '/reports', 'POST', { title: 'Kenya factsheet', kind: 'Factsheet', cutoff: '2026-06-30', projectIds: ids, narrative: 'Kenya at a glance.', examples: ['KEN-002', 'GEO-001'] }); expect(sheet.examples).toEqual(['KEN-002']);
    const fact = await (await call('amina', `/reports/${sheet.id}/layout`)).text(); expect(fact).toContain('Project examples'); expect(fact).toContain('Clean energy, stronger livelihoods'); expect(fact).not.toContain('<h3>Mangroves for tomorrow</h3>');
    const { periodResults } = await import('../server/report-layouts'); const state = store.read(); const p = structuredClone(state.projects.find(x => x.id === 'KEN-001')!);
    p.indicators = [{ id: 'I', definitionId: state.indicators[0].id, baseline: 10, target: 100, observations: [{ id: 'a', value: 30, date: '2025-05-01', narrative: '', evidenceIds: [], enteredBy: '', contributor: '', at: '' }, { id: 'b', value: 55, date: '2026-03-01', narrative: '', evidenceIds: [], enteredBy: '', contributor: '', at: '' }] }];
    expect(periodResults([p], state.indicators, '2025-07-01', '2026-06-30')[0]).toMatchObject({ inPeriod: 25, cumulative: 55, target: 100 });
    expect(periodResults([p], state.indicators, '2026-04-01', '2026-06-30')[0]).toMatchObject({ inPeriod: 0, cumulative: 55 });
  });
  it('asks what changed when a returned report comes back, and corrects an approved report through a linked successor', async () => {
    let report = await ok<Report>('amina', '/reports', 'POST', { title: 'Kenya donor report', kind: 'Donor', cutoff: '2026-06-30', projectIds: ids, narrative: 'Spending to June.' });
    report = await ok<Report>('amina', `/reports/${report.id}/submit`, 'POST', { expectedVersion: report.version });
    report = await ok<Report>('admin', `/reports/${report.id}/return`, 'POST', { expectedVersion: report.version, note: 'Add the co-financing received.' }); expect(report.returned).toBeTruthy();
    report = await ok<Report>('amina', `/reports/${report.id}`, 'PATCH', { expectedVersion: report.version, narrative: 'Spending to June, with co-financing.' });
    expect((await call('amina', `/reports/${report.id}/submit`, 'POST', { expectedVersion: report.version })).status).toBe(422);
    report = await ok<Report>('amina', `/reports/${report.id}/submit`, 'POST', { expectedVersion: report.version, changeNote: 'Added the co-financing table and its total.' }); expect(report.comments.at(-1)!.text).toBe('Changes made: Added the co-financing table and its total.'); expect(report.returned).toBeUndefined();
    expect((await call('amina', '/reports', 'POST', { title: 'x', kind: 'Donor', cutoff: '2026-06-30', projectIds: ids, narrative: 'n', supersedesId: report.id, correctionReason: 'Wrong expenditure figure.' })).status).toBe(409); // not approved yet
    report = await ok<Report>('admin', `/reports/${report.id}/approve`, 'POST', { expectedVersion: report.version, note: 'Approved with the listed gaps.', acceptMissing: true });
    expect((await call('amina', '/reports', 'POST', { title: 'x', kind: 'Donor', cutoff: '2026-06-30', projectIds: ids, narrative: 'n', supersedesId: report.id })).status).toBe(422); // reason needed
    let fixed = await ok<Report>('amina', '/reports', 'POST', { title: 'Kenya donor report (corrected)', kind: 'Donor', cutoff: '2026-06-30', projectIds: ids, narrative: 'Spending to June, corrected.', supersedesId: report.id, correctionReason: 'Expenditure for KEN-002 was understated.' });
    expect(fixed).toMatchObject({ supersedesId: report.id, status: 'Draft' }); expect((await call('amina', '/reports', 'POST', { title: 'y', kind: 'Donor', cutoff: '2026-06-30', projectIds: ids, narrative: 'n', supersedesId: report.id, correctionReason: 'A second correction.' })).status).toBe(409);
    expect(store.read().reports.find(r => r.id === report.id)!.supersededBy).toBeUndefined(); // the approved report stands until its correction is approved
    fixed = await ok<Report>('amina', `/reports/${fixed.id}/submit`, 'POST', { expectedVersion: fixed.version }); await ok('admin', `/reports/${fixed.id}/approve`, 'POST', { expectedVersion: fixed.version, note: 'Correction approved.', acceptMissing: true });
    expect(store.read().reports.find(r => r.id === report.id)).toMatchObject({ status: 'Approved', supersededBy: fixed.id });
    expect(await (await call('amina', `/reports/${fixed.id}/layout`)).text()).toContain('corrects “Kenya donor report”');
  });
  it('adds an indicator to a grant under way and carries framework codes on the definition', async () => {
    const state = store.read(); const project = state.projects.find(p => p.id === 'KEN-001')!; const made = await ok<any>('admin', '/indicators', 'POST', { countryCode: 'KEN', code: 'KEN-NEW', name: 'Households using clean cooking', unit: 'households', framework: 'Programme', aggregation: 'sum', mappings: ['GEF-8 core indicator: 11', 'no code here'] });
    expect(made.mappings).toEqual([{ framework: 'GEF-8 core indicator', code: '11' }]);
    expect((await call('grantee', '/gms/KEN-001/indicators', 'POST', { definitionId: made.id, target: 200, reason: 'Added with the stove component.' })).status).toBe(403);
    expect((await call('amina', '/gms/KEN-001/indicators', 'POST', { definitionId: project.indicators[0].definitionId, target: 5, reason: 'Already reported against.' })).status).toBe(409);
    const next = await ok<Project>('amina', '/gms/KEN-001/indicators', 'POST', { definitionId: made.id, baseline: 0, target: 200, reason: 'Added with the stove component.' });
    expect(next.indicators.at(-1)).toMatchObject({ definitionId: made.id, target: 200 }); expect(next.indicators.at(-1)!.revisions![0].reason).toBe('Added after start: Added with the stove component.');
  });
});

describe('tranche G: portfolio', () => {
  it('filters by region, phase, donor and funding, and exports the columns asked for', async () => {
    const { applyPortfolioFilters, regionOf, filterOptions } = await import('../shared/portfolio'); const all = store.read().projects;
    expect(regionOf('KEN')).toBe('Africa'); expect(applyPortfolioFilters(all, { region: 'Africa' }).every(p => ['KEN', 'SEN'].includes(p.countryCode))).toBe(true);
    const phase = filterOptions(all).phases[0]; expect(applyPortfolioFilters(all, { phase }).every(p => p.phases.includes(phase))).toBe(true); expect(applyPortfolioFilters(all, { status: 'Closed', region: 'Africa' }).every(p => p.status === 'Closed')).toBe(true);
    const csv = await (await call('admin', '/projects/export?region=Africa&status=Active&columns=id,region,phase,funding,locationName,latitude')).text(); const lines = csv.trim().split('\r\n');
    expect(lines[0].replace(/[^A-Za-z, ]/g, '')).toBe('Project ID,Region,Operational phase,Funding window,Location,Latitude'); expect(lines.length).toBe(4); expect(lines.slice(1).every(l => l.includes('Africa'))).toBe(true);
    const api = await ok<any[]>('admin', '/projects?region=Europe%20and%20the%20CIS'); expect(api.length).toBeGreaterThan(0); expect(api.every((p: any) => p.countryCode === 'GEO')).toBe(true);
  });
  it('exports a large portfolio in one pass', async () => {
    store.mutate(store.read().accounts.find(a => a.id === 'admin')!, 'test', 'bulk', state => { const base = state.projects.filter(p => p.countryCode === 'KEN'); for (let i = 0; i < 3000; i++) state.projects.push({ ...structuredClone(base[i % base.length]), id: `KEN-BULK-${i}`, sourceIds: [`BULK-${i}`], history: [] }); });
    const started = Date.now(); const response = await call('admin', '/projects/export?country=KEN&columns=id,title,region,grantAmount'); expect(response.status).toBe(200); const rows = (await response.text()).trim().split('\r\n');
    expect(rows.length).toBe(1 + 5 + 3000); expect(Date.now() - started).toBeLessThan(20000);
  });
  it('measures delivery by country, headline results with their coverage, and focal areas without a grant', async () => {
    const { deliveryByCountry, headlineMeasures, coverageByCountry } = await import('../shared/portfolio'); const state = structuredClone(store.read()); const kenya = state.projects.filter(p => p.countryCode === 'KEN');
    const row = deliveryByCountry(kenya, '2026-12-02')[0]; expect(row).toMatchObject({ countryCode: 'KEN', region: 'Africa', grants: 5, open: 4 }); expect(row.paidShare).toBeGreaterThan(0); expect(row.paidShare).toBeLessThanOrEqual(1);
    for (const p of kenya) if (p.status !== 'Closed') { p.revisedEnd = '2026-01-31'; p.finance.payment = 0; }
    const late = deliveryByCountry(kenya, '2026-12-02')[0]; expect(late.pastEnd).toBe(4); expect(late.longestOverdueDays).toBe(305); expect(late.flags).toHaveLength(2);
    const measures = headlineMeasures(state.projects, state.indicators); for (const m of measures) { expect(m.reporting).toBeLessThanOrEqual(m.expected); if (!m.reporting) expect(m.state).toBe('No values yet'); }
    const coverage = coverageByCountry(kenya)[0]; expect(coverage.focalAreas.map(f => f.code)).toEqual(['BD', 'CC', 'LD', 'IW', 'CW']); expect(coverage.located + coverage.missingCoordinates).toBe(5); expect(coverage.gaps.every(g => coverage.focalAreas.find(f => f.name === g)!.grants === 0)).toBe(true);
  });
});

describe('tranche H: publishing and media', () => {
  const version = (id: string) => store.read().projects.find(p => p.id === id)!.version;
  it('publishes an event and a partnership page with their own facts', async () => {
    expect((await call('content', '/publications', 'POST', { kind: 'Event', countryCode: 'KEN', title: 'Knowledge fair', body: 'Grantees present their work.', event: { startsAt: 'next week' } })).status).toBe(422);
    const event = await ok<any>('content', '/publications', 'POST', { kind: 'Event', countryCode: 'KEN', title: 'Knowledge fair', summary: 'Grantees present their work.', body: 'A day of exchange in Kilifi.', event: { startsAt: '2027-02-10T09:00', endsAt: '2027-02-10T16:00', place: 'Kilifi county hall', registrationUrl: 'https://example.org/register' } });
    expect(event).toMatchObject({ kind: 'Event', event: { startsAt: '2027-02-10T09:00', place: 'Kilifi county hall' } });
    const page = await ok<any>('content', '/publications', 'POST', { kind: 'Partnership page', countryCode: 'KEN', title: 'Community-based adaptation', body: 'What the partnership funds.', partnership: { name: 'CBA partnership', partners: ['Government of Australia', 'UNDP'] } });
    expect(page.partnership).toEqual({ name: 'CBA partnership', partners: ['Government of Australia', 'UNDP'] });
    const submitted = await ok<any>('content', `/publications/${event.id}/submit`, 'POST', { expectedVersion: event.version }); expect(submitted.status).toBe('In review');
  });
  it('sends a published newsletter to subscribers whose themes match, through the outbox', async () => {
    const { newsletterAudience } = await import('../server/publishing'); const state = store.read(); const issue = state.publications.find(p => p.kind === 'Newsletter' && p.status === 'Published');
    const draft = state.publications.find(p => p.kind === 'Newsletter' && p.status !== 'Published');
    if (draft) expect((await call('admin', `/publications/${draft.id}/send`, 'POST', {})).status).not.toBe(200);
    const all = state.subscriptions.filter(s => s.subscribed).length; const tagged = { ...(issue || state.publications[0]), tags: ['Biodiversity'] } as any;
    const audience = newsletterAudience(state, tagged); expect(audience.length).toBeLessThan(all); expect(audience.every(s => !s.themes.length || s.themes.includes('Biodiversity'))).toBe(true);
    if (issue) { const releaser = store.read().accounts.find(a => a.assignments.some(x => x.authorities.includes('publish')))!; expect((await call('grantee', `/publications/${issue.id}/send`, 'POST', {})).status).not.toBe(200);
      const sent = await ok<any>(releaser.id, `/publications/${issue.id}/send`, 'POST', {}); expect(sent).toMatchObject({ mode: 'Local outbox', status: 'Sent' }); expect(sent.sent).toBe(sent.eligibleRecipients);
      expect((await ok<any>('admin', '/integrations')).mail.messages.filter((m: any) => m.template === 'newsletter').length).toBe(sent.sent); expect((await call(releaser.id, `/publications/${issue.id}/send`, 'POST', {})).status).toBe(409); }
  });
  it('keeps albums and packages only cleared media for Flickr or social media', async () => {
    const assets = store.read().assets.filter(a => a.projectId === 'KEN-001'); const { clearedForSharing } = await import('../server/media'); const ready = assets.filter(clearedForSharing), held = assets.filter(a => !clearedForSharing(a) && a.classification !== 'Restricted');
    expect(ready.length).toBeGreaterThan(0); expect(held.length).toBeGreaterThan(0);
    expect((await call('grantee', '/albums', 'POST', { title: 'Mine', countryCode: 'KEN', assetIds: [] })).status).toBe(403);
    expect((await call('amina', '/albums', 'POST', { title: 'Mangrove season', countryCode: 'KEN', assetIds: ['ASSET-GEO-001'] })).status).toBe(422);
    const album = await ok<any>('amina', '/albums', 'POST', { title: 'Mangrove season', description: 'Planting days in Kilifi.', countryCode: 'KEN', assetIds: [ready[0].id, held[0].id] });
    expect((await ok<any>('amina', '/bootstrap')).albums).toEqual([expect.objectContaining({ id: album.id, assetIds: [ready[0].id, held[0].id] })]); expect((await ok<any>('nino', '/bootstrap')).albums).toEqual([]);
    const JSZip = (await import('jszip')).default; const flickr = await call('amina', `/albums/${album.id}/package?target=flickr`); expect(flickr.status).toBe(200); const zip = await JSZip.loadAsync(Buffer.from(await flickr.arrayBuffer()));
    const info = JSON.parse(await zip.file('package-info.json')!.async('string')); expect(info.included.map((x: any) => x.id)).toEqual([ready[0].id]); expect(info.excluded).toEqual([expect.objectContaining({ id: held[0].id })]); expect(info.excluded[0].reason.length).toBeGreaterThan(3);
    expect(await zip.file('flickr-metadata.csv')!.async('string')).toContain('Mangrove season'); expect(Object.keys(zip.files).filter(n => n.startsWith('media/') && !n.endsWith('/')).length).toBe(1);
    const social = await JSZip.loadAsync(Buffer.from(await (await call('amina', `/albums/${album.id}/package?target=social`)).arrayBuffer())); expect(await social.file('captions.txt')!.async('string')).toContain('Suggested post');
    const empty = await ok<any>('amina', `/albums/${album.id}`, 'PATCH', { assetIds: [held[0].id] }); expect((await call('amina', `/albums/${empty.id}/package?target=flickr`)).status).toBe(422);
    const record = await ok<any>('amina', `/assets/${ready[0].id}/metadata`); expect(record).toMatchObject({ id: ready[0].id, clearedForSharing: true, credit: ready[0].credit }); expect(record.version.sha256).toHaveLength(64);
  });
  it('records where community feedback came from, its evidence, and refers a concern for follow-up', async () => {
    const before = store.read().projects.find(p => p.id === 'KEN-001')!.issues.length;
    const saved = await ok<Project>('amina', '/projects/KEN-001/feedback', 'POST', { expectedVersion: version('KEN-001'), channel: 'Meeting', summary: 'Women at the landing site asked for a second nursery nearer the village.', followUp: 'Raise with the cooperative.', audience: 'Programme staff', consent: 'Anonymous', place: 'Mida Creek', evidenceIds: ['ASSET-KEN-001'], refer: true });
    const entry = saved.feedback!.at(-1)!; expect(entry).toMatchObject({ place: 'Mida Creek', evidenceIds: ['ASSET-KEN-001'], contributor: 'Anonymous' }); expect(saved.issues.length).toBe(before + 1); expect(saved.issues.at(-1)).toMatchObject({ id: entry.referredIssueId, status: 'Open' });
  });
});

describe('tranche I: access and support', () => {
  it('routes a support request to a queue and an owner, and lets the owner note, move and resolve it', async () => {
    const made = await ok<any>('grantee', '/support', 'POST', { subject: 'Second instalment', message: 'When will the payment arrive?' });
    expect(made).toMatchObject({ queue: 'finance', status: 'Open' }); expect(made.assigneeId).toBeTruthy(); expect(made.dueDate > made.createdAt.slice(0, 10)).toBe(true);
    const owner = made.assigneeId as string; expect(store.read().accounts.find(a => a.id === owner)!.assignments.some(a => a.role === 'programme-editor' && a.scope.countryCodes?.includes('KEN'))).toBe(true);
    expect((await ok<any>(owner, '/bootstrap')).worklist).toEqual(expect.arrayContaining([expect.objectContaining({ id: `support:${made.id}`, action: 'Answer' })]));
    expect((await call('grantee', `/support/${made.id}`, 'PATCH', { queue: 'technical' })).status).toBe(403); expect((await call('nino', `/support/${made.id}`, 'PATCH', { note: 'x' })).status).toBe(404);
    const noted = await ok<any>(owner, `/support/${made.id}`, 'PATCH', { note: 'Asked finance for the payment date.' }); expect(noted.notes.at(-1)).toMatchObject({ text: 'Asked finance for the payment date.' });
    const moved = await ok<any>(owner, `/support/${made.id}`, 'PATCH', { queue: 'technical' }); expect(moved.queue).toBe('technical'); expect(store.read().accounts.find(a => a.id === moved.assigneeId)!.assignments.some(a => a.role === 'it-administrator')).toBe(true);
    const done = await ok<any>(moved.assigneeId, `/support/${made.id}`, 'PATCH', { status: 'Resolved', resolution: 'The portal was showing a cached page.' }); expect(done.status).toBe('Resolved');
    const complaint = await ok<any>('grantee', '/support', 'POST', { subject: 'Complaint', message: 'I want to raise a concern about a staff member.' }); expect(complaint.queue).toBe('accountability'); expect(store.read().accounts.find(a => a.id === complaint.assigneeId)!.assignments.some(a => a.role === 'programme-administrator')).toBe(true);
  });
  it('counts use by area without names and keeps ratings', async () => {
    await ok('amina', '/bootstrap'); await ok('amina', '/quality'); expect((await call('amina', '/usage')).status).toBe(403);
    expect((await call('grantee', '/usage', 'POST', { kind: 'feedback', rating: 9 })).status).toBe(422);
    await ok('grantee', '/usage', 'POST', { kind: 'feedback', rating: 4, comment: 'The report form is clear.', page: 'Activity reports' }); await ok('grantee', '/usage', 'POST', { kind: 'search-empty' });
    const usage = await ok<any>('admin', '/usage'); expect(usage.areas.find((a: any) => a.area === 'quality').requests).toBeGreaterThan(0); expect(usage.feedback).toMatchObject({ count: 1, average: 4 }); expect(usage.feedback.recent[0]).toMatchObject({ role: 'applicant-grantee', comment: 'The report form is clear.' }); expect(JSON.stringify(usage)).not.toContain('Grace');
    expect(usage.events.find((e: any) => e.kind === 'search-empty').count).toBeGreaterThan(0);
  });
  it('records what became of the results after closure, and only then', async () => {
    const body = { kind: 'Replicated', date: '2026-11-20', summary: 'Two neighbouring villages have set up their own nurseries on the same model.', source: 'Visit by the programme assistant' };
    expect((await call('amina', '/gms/KEN-001/post-project', 'POST', body)).status).toBe(409); expect((await call('viewer', '/gms/KEN-005/post-project', 'POST', body)).status).toBe(403);
    expect((await call('amina', '/gms/KEN-005/post-project', 'POST', { ...body, date: '2020-01-01' })).status).toBe(422);
    const saved = await ok<Project>('amina', '/gms/KEN-005/post-project', 'POST', body); expect(saved.status).toBe('Closed'); expect(saved.postProject).toEqual([expect.objectContaining({ kind: 'Replicated', byName: 'Amina Hassan' })]);
  });
  it('takes activities offline and brings them back, holding what changed online in the meantime', async () => {
    const response = await call('grantee', '/gms/KEN-001/offline-packet'); expect(response.status).toBe(200); const packet = await response.json(); expect(packet).toMatchObject({ kind: 'sgp-offline-review', projectId: 'KEN-001' }); expect(packet.activities.length).toBeGreaterThan(1);
    const [first, second] = packet.activities; first.progress = Math.min(100, first.seen.progress + 10); second.note = 'Signed attendance lists are kept at the cooperative office.'; packet.observations.push({ indicatorId: packet.indicators[0].indicatorId, date: '2026-11-25', value: 61, narrative: 'Counted on the November monitoring walk.' }, { indicatorId: 'nope', date: '2026-11-25', value: 1, narrative: '' });
    const project = () => store.read().projects.find(p => p.id === 'KEN-001')!; const online = project().activities.find(a => a.id === second.id)!;
    await ok('grantee', `/projects/KEN-001/activities/${second.id}`, 'PATCH', { expectedVersion: project().version, description: online.description, progress: online.progress, evidenceRationale: 'Lists were emailed to the office.' });
    expect((await call('amina', '/gms/KEN-002/offline-import', 'POST', { mode: 'preview', packet })).status).toBe(422); expect((await call('grantee', '/gms/KEN-001/offline-import', 'POST', { mode: 'apply', packet: { kind: 'other' } })).status).toBe(422);
    const preview = await ok<any>('grantee', '/gms/KEN-001/offline-import', 'POST', { mode: 'preview', packet }); const state = (key: string) => preview.items.find((i: any) => i.key === key)?.state;
    expect(state(`activity:${first.id}:progress`)).toBe('Change'); expect(state(`activity:${second.id}:note`)).toBe('Conflict'); expect(state('observation:0')).toBe('Change'); expect(state('observation:1')).toBe('Cannot apply'); expect(preview.conflicts).toBe(1);
    const before = project().indicators.find(i => i.id === packet.indicators[0].indicatorId)!.observations.length;
    const applied = await ok<any>('grantee', '/gms/KEN-001/offline-import', 'POST', { mode: 'apply', packet, accept: [`activity:${first.id}:progress`, 'observation:0'] }); expect(applied.applied).toBe(2);
    expect(project().activities.find(a => a.id === first.id)!.progress).toBe(first.progress); expect(project().activities.find(a => a.id === second.id)!.evidenceRationale).toBe('Lists were emailed to the office.'); // the online value stands
    expect(project().indicators.find(i => i.id === packet.indicators[0].indicatorId)!.observations.length).toBe(before + 1); expect(project().history.at(-1)!.summary).toMatch(/Offline review returned: 2 changes applied/);
    const again = await ok<any>('grantee', '/gms/KEN-001/offline-import', 'POST', { mode: 'preview', packet }); expect(again.items.find((i: any) => i.key === 'observation:0').state).toBe('Unchanged');
  });
  it('offers Spanish and French on the grantee pages, keeps SGP Mexico\'s wording, and shows the menu to grantees only', async () => {
    const { tx, coverage, LANGUAGES } = await import('../shared/i18n'); expect(tx('Results matrix and activities', 'es')).toBe('Resultados y Actividades'); expect(tx('Means of verification', 'es')).toBe('Método de Verificación'); expect(tx('Something untranslated', 'es')).toBe('Something untranslated'); expect(tx('Closure', 'fr')).toBe('Clôture'); expect(tx('Submit a report', 'es')).toBe('Presentar un reporte'); expect(tx('Something untranslated', 'fr')).toBe('Something untranslated');
    const stats = coverage(); expect(stats.fromMexico + stats.draft).toBe(stats.total); expect(stats.fromMexico).toBeGreaterThan(20); expect(LANGUAGES.find(l => l.code === 'fr')!.state).toBe('Grantee pages translated, in draft'); const { languagesOffered } = await import('../shared/i18n'); const accounts = store.read().accounts; expect(languagesOffered(accounts.find(a => a.id === 'grantee')!)).toBe(true); expect(['amina', 'admin', 'viewer', 'nsc-chair', 'it'].some(id => languagesOffered(accounts.find(a => a.id === id)!))).toBe(false);
    const saved = await ok<Project>('amina', '/projects/KEN-001', 'PATCH', { expectedVersion: store.read().projects.find(p => p.id === 'KEN-001')!.version, strategyPriority: store.read().strategies.find(s => s.id === 'STR-KEN')!.priorities[0] }); expect(saved.strategyPriority).toBeTruthy();
    expect((await call('amina', '/projects/KEN-001', 'PATCH', { expectedVersion: saved.version, strategyPriority: 'Not a priority of the strategy' })).status).toBe(422);
  });
});

describe('tranche J: storage and sign-in stand-ins', () => {
  it('derives the relational tables from the record and keeps them in step with it', async () => {
    const { syncRelational, RELATIONAL_TABLES } = await import('../server/relational'); expect(syncRelational(store).rebuilt).toBe(true); expect(syncRelational(store).rebuilt).toBe(false);
    const state = store.read(); const one = (sql: string, ...args: (string | number)[]) => store.db.prepare(sql).get(...args) as Record<string, number>;
    expect(one('SELECT COUNT(*) c FROM rel_project').c).toBe(state.projects.length); expect(one('SELECT COUNT(*) c FROM rel_activity').c).toBe(state.projects.reduce((s, p) => s + p.activities.length, 0)); expect(one('SELECT COUNT(*) c FROM rel_document').c).toBe(state.assets.length);
    const kenya = state.projects.filter(p => p.countryCode === 'KEN'); expect(one("SELECT SUM(grant_amount) total FROM rel_project WHERE country_code='KEN'").total).toBe(kenya.reduce((s, p) => s + (p.grantAmount || 0), 0));
    expect(one("SELECT SUM(t.amount) total FROM rel_transaction t JOIN rel_project p ON p.id=t.project_id WHERE p.id='KEN-001' AND t.type='Payment'").total).toBe(state.projects.find(p => p.id === 'KEN-001')!.finance.transactions.filter(t => t.type === 'Payment').reduce((s, t) => s + t.amount, 0));
    expect(one('SELECT COUNT(*) c FROM rel_activity a LEFT JOIN rel_project p ON p.id=a.project_id WHERE p.id IS NULL').c).toBe(0); // every activity has its grant
    await ok('amina', '/gms/KEN-001/terminate', 'POST', { date: '2026-12-01', reason: 'The organization dissolved and cannot complete the work.' });
    expect(syncRelational(store).rebuilt).toBe(true); expect((store.db.prepare("SELECT status, terminated_at FROM rel_project WHERE id='KEN-001'").get() as any)).toMatchObject({ status: 'Closed', terminated_at: '2026-12-01' });
    const summary = await ok<any>('it', '/admin/tables'); expect(summary.tables.map((t: any) => t.name)).toEqual(RELATIONAL_TABLES); expect(summary.identity).toEqual({ provider: 'Local sample directory', kind: 'Local directory' }); expect(summary.scanner).toBe('Local scan stand-in');
    expect((await call('grantee', '/admin/tables')).status).toBe(403);
  });
  it('signs in through the identity provider interface', async () => {
    const { localDirectory, entraPlaceholder } = await import('../server/integration/identity');
    expect(localDirectory.resolve(store.read(), { accountId: 'amina' }).name).toBe('Amina Hassan'); expect(() => localDirectory.resolve(store.read(), { accountId: 'nobody' })).toThrow(/available local account/); expect(() => entraPlaceholder.resolve(store.read(), {})).toThrow(/not connected/);
    const response = await fetch(`${root}/api/core/session`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ accountId: 'amina' }) }); expect(response.status).toBe(200); expect(await response.json()).toMatchObject({ provider: 'Local sample directory', account: { id: 'amina' } });
  });
});
