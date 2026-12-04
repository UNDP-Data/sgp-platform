import { beforeEach, describe, expect, it, vi } from 'vitest';
import JSZip from 'jszip';
import type { Account, CoreState, Publication } from '../shared/model';
import { createFixtures } from '../shared/fixtures';
import { buildReportSnapshot, createReport, csvCell, readReport, reportContent, reportCsv, reportMeasures, reportWorkbook, transitionReport, updateReport } from '../server/reporting';
import { createPublication, newsletterDryRun, newsletterPreview, publicProjection, transitionPublication, updatePublication } from '../server/publishing';

let state: CoreState;
const actor = (id: string): Account => state.accounts.find(account => account.id === id)!;
const report = () => createReport(state, actor('amina'), { projectIds: ['KEN-001'], cutoff: '2026-10-21', kind: 'Interim', title: 'October progress', narrative: 'Habitat restoration is progressing.' });
const publication = () => createPublication(state, actor('content'), { countryCode: 'KEN', title: 'Coastal restoration', body: 'Community stewards restore native habitat.', summary: 'Progress from coastal Kenya.', assetIds: ['ASSET-KEN-001'] });
function approvedPublication(): Publication {
  state.assets.find(asset => asset.id === 'ASSET-KEN-001')!.publicationStatus = 'Approved';
  let item = publication();
  item = transitionPublication(state, actor('content'), item.id, 'submit', { expectedVersion: item.version });
  return transitionPublication(state, actor('content'), item.id, 'approve', { expectedVersion: item.version });
}
beforeEach(() => { vi.useRealTimers(); state = createFixtures(); });

describe('report snapshots and scoped report behavior', () => {
  it('enforces independent role and project scopes for create, read and export', () => {
    expect(() => createReport(state, actor('amina'), { projectIds: ['GEO-001'], cutoff: '2026-10-21' })).toThrow(/assignment/);
    const item = report();
    expect(() => readReport(state, actor('nino'), item.id)).toThrow(/assignment/);
    expect(() => readReport(state, actor('it'), item.id)).toThrow(/assignment/);
    expect(() => reportCsv(state, actor('public'), item.id)).toThrow(/assignment/);
    expect(reportCsv(state, actor('viewer'), item.id)).toContain('October progress');
  });
  it('preserves missing and zero observations, excludes later observations and private details', () => {
    const project = state.projects[0];
    project.indicators[0].observations = [
      { id: 'OBS-ZERO', date: '2026-09-30', value: 0, narrative: 'No hectares verified yet', evidenceIds: ['PRIVATE'], enteredBy: 'amina', contributor: 'Private person', at: '2026-09-30T12:00:00Z' },
      { id: 'OBS-LATER', date: '2026-11-01', value: 999, narrative: '', evidenceIds: [], enteredBy: 'amina', contributor: '', at: '2026-11-01T12:00:00Z' }
    ];
    project.location.sensitive = true; project.location.name = 'Sensitive nesting location';
    Object.assign(project, { feedback: [{ text: 'Private community concern' }], closureHistory: [{ note: 'Private reopening note' }] });
    Object.assign(project.location, { countryExceptionReason: 'Sensitive geography reason' });
    const snapshot = buildReportSnapshot([project], '2026-10-21', '2026-10-21T20:00:00Z', state.indicators);
    expect(snapshot.projects[0].indicators[0].observations.map(item => item.value)).toEqual([0]);
    expect(snapshot.projects[0].indicators[0].observations[0].evidenceIds).toEqual([]);
    expect(snapshot.projects[0].location.latitude).toBeNull();
    expect(snapshot.projects[0].location.name).toBe('Restricted location');
    expect(snapshot.projects[0].finance.transactions).toEqual([]);
    expect(snapshot.projects[0]).not.toHaveProperty('feedback'); expect(snapshot.projects[0]).not.toHaveProperty('closureHistory'); expect(snapshot.projects[0].location).not.toHaveProperty('countryExceptionReason');
  });
  it('does not aggregate overlapping or non-additive population measures', () => {
    const projects = structuredClone(state.projects.slice(0, 2));
    projects.forEach(project => { project.indicators = [{ id: `${project.id}-overlap`, definitionId: 'IND-ENTERPRISE', baseline: 0, target: 100, observations: [{ id: project.id, value: 20, date: '2026-10-01', narrative: '', group: 'shared-enterprises', evidenceIds: [], enteredBy: '', contributor: '', at: '2026-10-01T00:00:00Z' }] }]; });
    const measures = reportMeasures(buildReportSnapshot(projects, '2026-10-21'), state.indicators);
    expect(measures.indicators[0].value).toBeNull(); expect(measures.indicators[0].reason).toContain('Overlapping');
    projects[1].indicators[0].observations[0].group = 'other-enterprises';
    expect(reportMeasures(buildReportSnapshot(projects, '2026-10-21'), state.indicators).indicators[0].value).toBe(40);
    projects.forEach(project => project.indicators[0].definitionId = 'IND-PEOPLE');
    expect(reportMeasures(buildReportSnapshot(projects, '2026-10-21'), state.indicators).indicators[0].value).toBeNull();
  });
  it('separates currencies and missing grant amounts rather than coercing them to zero', () => {
    const projects = structuredClone(state.projects.slice(0, 3)); projects[0].grantAmount = null; projects[1].currency = 'EUR'; projects[1].grantAmount = 100; projects[2].grantAmount = 0;
    const result = reportMeasures(buildReportSnapshot(projects, '2026-10-21'), state.indicators);
    expect(result.currencies.USD).toEqual({ approved: 0, knownAmounts: 1, missingAmounts: 1 });
    expect(result.currencies.EUR.approved).toBe(100);
    expect(reportMeasures(buildReportSnapshot([projects[0]], '2026-10-21'), state.indicators).currencies.USD.approved).toBeNull();
  });
  it('retains submitted and approved source values and indicator definitions after later edits', () => {
    let item = report(); item = transitionReport(state, actor('amina'), item.id, 'submit', { expectedVersion: item.version });
    item = transitionReport(state, actor('amina'), item.id, 'approve', { expectedVersion: item.version, acceptMissing: true, note: 'Known missing values remain explicit.' });
    const csv = reportCsv(state, actor('amina'), item.id); const checksum = item.snapshot!.checksum;
    state.projects[0].title = 'Edited afterwards'; state.projects[0].grantAmount = 99999999; state.indicators[0].name = 'New framework name';
    expect(reportCsv(state, actor('amina'), item.id)).toBe(csv);
    expect(readReport(state, actor('amina'), item.id).snapshot!.checksum).toBe(checksum);
    expect(() => updateReport(state, actor('amina'), item.id, { expectedVersion: item.version, title: 'Overwrite approval' })).toThrow(/draft or returned/);
  });
  it('preserves the submitted snapshot when a returned report is revised', () => {
    let item = report(); item = transitionReport(state, actor('amina'), item.id, 'submit', { expectedVersion: item.version });
    const original = structuredClone(item.submittedVersions[0]);
    item = transitionReport(state, actor('amina'), item.id, 'return', { expectedVersion: item.version, note: 'Explain the latest observation.' });
    item = updateReport(state, actor('amina'), item.id, { expectedVersion: item.version, narrative: 'Revised progress explanation.' });
    expect(item.submittedVersions[0]).toEqual(original); expect(item.status).toBe('Draft');
  });
  it('reconstructs approved plan fields at the cutoff without applying later effective changes', () => {
    const project = state.projects[0]; project.grantAmount = 70000; project.revisedEnd = '2028-06-30';
    project.changes = [
      { id: 'grant-first', field: 'grantAmount', before: 48000, proposed: 60000, effectiveDate: '2026-10-01', status: 'Approved', reason: 'First revision', proposedBy: 'amina', decidedBy: 'amina', decidedAt: '2026-09-20T10:00:00Z' },
      { id: 'grant-future', field: 'grantAmount', before: 48000, proposed: 70000, effectiveDate: '2026-12-01', status: 'Approved', reason: 'Future revision', proposedBy: 'amina', decidedBy: 'amina', decidedAt: '2026-09-21T10:00:00Z' },
      { id: 'end-future', field: 'revisedEnd', before: null, proposed: '2028-06-30', effectiveDate: '2026-12-01', status: 'Approved', reason: 'Extension', proposedBy: 'amina', decidedBy: 'amina', decidedAt: '2026-09-21T10:00:00Z' }
    ];
    const early = buildReportSnapshot([project], '2026-09-30'); expect(early.projects[0].grantAmount).toBe(48000); expect(early.projects[0].revisedEnd).toBeNull();
    const current = buildReportSnapshot([project], '2026-10-21'); expect(current.projects[0].grantAmount).toBe(60000); expect(current.projects[0].revisedEnd).toBeNull();
    const later = buildReportSnapshot([project], '2026-12-31'); expect(later.projects[0].grantAmount).toBe(70000); expect(later.projects[0].revisedEnd).toBe('2028-06-30');
    expect(project.grantAmount).toBe(70000); expect(current.projects[0].changes).toEqual([]);
    expect(reportMeasures(early, state.indicators).missing.some(value => value.endsWith(': expenditure'))).toBe(true);
  });
  it('requires explicit approval authority and rejects stale versions', () => {
    let item = report();
    expect(() => updateReport(state, actor('amina'), item.id, { expectedVersion: 0, title: 'Stale edit' })).toThrow(/Reload/);
    item = transitionReport(state, actor('amina'), item.id, 'submit', { expectedVersion: item.version });
    expect(() => transitionReport(state, actor('reviewer'), item.id, 'approve', { expectedVersion: item.version })).toThrow(/assignment/);
    expect(() => transitionReport(state, actor('grantee'), item.id, 'approve', { expectedVersion: item.version })).toThrow(/assignment/);
  });
  it('rejects invalid cutoff and cross-scope revisions without changing a draft', () => {
    const item = report(); const before = structuredClone(state.reports[0]);
    expect(() => updateReport(state, actor('amina'), item.id, { expectedVersion: item.version, title: 'Should not change', cutoff: '2026-02-30' })).toThrow(/valid reporting date/);
    expect(state.reports[0]).toEqual(before);
    expect(() => updateReport(state, actor('amina'), item.id, { expectedVersion: item.version, title: 'Should not change', projectIds: ['GEO-001'] })).toThrow(/assignment/);
    expect(state.reports[0]).toEqual(before);
  });
  it('redacts financial data when content editors read reports or export snapshots', () => {
    const item = report(); const visible = readReport(state, actor('content'), item.id);
    expect(visible.snapshot!.projects[0].grantAmount).toBeNull();
    expect(visible.snapshot!.projects[0].finance.payment).toBeNull();
    expect(visible.snapshot!.projects[0].cofinancing).toEqual([]);
    expect(visible.snapshot!.projects[0].activities.every(activity => activity.plannedCost === null)).toBe(true);
    expect(state.reports[0].snapshot!.projects[0].grantAmount).not.toBeNull();
  });
  it('escapes spreadsheet formulas while retaining typed negative numbers and multilingual text', () => {
    expect(csvCell('=HYPERLINK("https://example.test")')).toMatch(/^"'/);
    expect(csvCell('  @SUM(1)')).toMatch(/^"'/);
    expect(csvCell('\t-1')).toMatch(/^"'/);
    expect(csvCell(-12.5)).toBe('-12.5'); expect(csvCell(null)).toBe(''); expect(csvCell('Māori 🌿')).toBe('"Māori 🌿"');
  });
  it('exports an XLSX with typed zero, omitted missing cells, separate currencies and literal formula-looking text', async () => {
    const project = state.projects[0]; project.title = '=HYPERLINK("https://example.test") Māori 🌿'; project.grantAmount = 0;
    project.indicators[0].baseline = null; project.indicators[0].target = 0;
    const second = state.projects[1]; second.currency = 'EUR'; second.grantAmount = -12.5;
    const item = createReport(state, actor('amina'), { projectIds: [project.id, second.id], cutoff: '2026-10-21', kind: 'Donor', narrative: 'Sample donor output' });
    const content = reportContent(state, actor('amina'), item.id);
    expect(content.rows[1][4]).toBe(0); expect(content.rows[1][12]).toBeNull(); expect(content.rows[1][13]).toBe(0);
    const workbook = await JSZip.loadAsync(await reportWorkbook(state, actor('amina'), item.id));
    const sheet = await workbook.file('xl/worksheets/sheet2.xml')!.async('string');
    expect(sheet).toContain('<c r="E2"><v>0</v></c>'); expect(sheet).not.toContain('<c r="M2"'); expect(sheet).toContain('<c r="N2"><v>0</v></c>');
    expect(sheet).toContain('t="inlineStr"><is><t xml:space="preserve">=HYPERLINK'); expect(sheet).not.toContain('<f>'); expect(sheet).toContain('Māori 🌿'); expect(sheet).toContain('<v>-12.5</v>');
    const measures = await workbook.file('xl/worksheets/sheet3.xml')!.async('string'); expect(measures).toContain('USD'); expect(measures).toContain('EUR');
    expect(await workbook.file('xl/worksheets/sheet1.xml')!.async('string')).toContain('sample-donor-v1');
    await expect(reportWorkbook(state, actor('nino'), item.id)).rejects.toThrow(/assignment/);
  });
});

describe('publication versions, public boundaries and local distribution', () => {
  it('does not combine broad portfolio scope with narrow content editing', () => {
    expect(() => createPublication(state, actor('combined'), { countryCode: 'GEO', title: 'Not permitted', body: 'Text' })).toThrow(/scope/);
    expect(() => createPublication(state, actor('it'), { countryCode: 'KEN', title: 'Not permitted', body: 'Text' })).toThrow(/scope/);
    expect(createPublication(state, actor('combined'), { countryCode: 'KEN', title: 'Allowed draft', body: 'Text' }).status).toBe('Draft');
  });
  it('blocks internal nominations and missing rights from public release', () => {
    const item = publication();
    expect(() => transitionPublication(state, actor('content'), item.id, 'submit', { expectedVersion: item.version })).toThrow(/sharing has not been approved/);
    state.assets[0].publicationStatus = 'Approved'; state.assets[0].rights = 'Pending';
    expect(() => transitionPublication(state, actor('content'), item.id, 'submit', { expectedVersion: item.version })).toThrow(/rights/);
    expect(publicProjection(state)).toEqual([]);
  });
  it('publishes the exact approved version and leaves the live version unchanged during editing/approval', () => {
    let item = approvedPublication(); expect(publicProjection(state)).toEqual([]);
    item = transitionPublication(state, actor('content'), item.id, 'publish', { expectedVersion: item.version });
    const live = publicProjection(state); const originalVersion = live[0].assets[0].versionId;
    item = updatePublication(state, actor('content'), item.id, { expectedVersion: item.version, title: 'Unpublished second title' });
    expect(publicProjection(state)).toEqual(live);
    state.assets[0].versions.push({ ...state.assets[0].versions[0], id: 'AV-new', version: 2 });
    item = transitionPublication(state, actor('content'), item.id, 'submit', { expectedVersion: item.version });
    item = transitionPublication(state, actor('content'), item.id, 'approve', { expectedVersion: item.version });
    expect(publicProjection(state)[0].assets[0].versionId).toBe(originalVersion); expect(publicProjection(state)[0].title).toBe(live[0].title);
    item = transitionPublication(state, actor('content'), item.id, 'publish', { expectedVersion: item.version });
    expect(publicProjection(state)[0].title).toBe('Unpublished second title'); expect(publicProjection(state)[0].assets[0].versionId).toBe('AV-new');
    expect(publicProjection(state)[0]).not.toHaveProperty('history'); expect(publicProjection(state)[0]).not.toHaveProperty('countryCode');
  });
  it('requires publication authority and prevents a changed version from bypassing approval', () => {
    let item = createPublication(state, actor('combined'), { countryCode: 'KEN', title: 'Draft', body: 'Text' });
    item = transitionPublication(state, actor('combined'), item.id, 'submit', { expectedVersion: item.version });
    expect(() => transitionPublication(state, actor('combined'), item.id, 'approve', { expectedVersion: item.version })).toThrow(/assignment/);
    item = transitionPublication(state, actor('content'), item.id, 'approve', { expectedVersion: item.version });
    item = updatePublication(state, actor('content'), item.id, { expectedVersion: item.version, body: 'Changed after approval' });
    expect(() => transitionPublication(state, actor('content'), item.id, 'publish', { expectedVersion: item.version })).toThrow(/Approve this exact version/);
  });
  it('derives scoped in-app review notices from source transitions without duplicate tasks', () => {
    let item = createPublication(state, actor('combined'), { countryCode: 'KEN', title: 'Ready for editorial review', body: 'Draft story' });
    item = transitionPublication(state, actor('combined'), item.id, 'submit', { expectedVersion: item.version });
    let notices = state.notifications.filter(notice => notice.id.startsWith(`publication-review:${item.id}:`));
    expect(notices.map(notice => notice.accountId)).toEqual(['content']); expect(notices[0].delivery).toBe('In app');
    item = transitionPublication(state, actor('content'), item.id, 'return', { expectedVersion: item.version, note: 'Add context.' });
    expect(state.notifications.find(notice => notice.id === `publication-review:${item.id}:combined`)?.read).toBe(false);
    item = updatePublication(state, actor('combined'), item.id, { expectedVersion: item.version, body: 'Added context.' });
    item = transitionPublication(state, actor('combined'), item.id, 'submit', { expectedVersion: item.version });
    notices = state.notifications.filter(notice => notice.id === `publication-review:${item.id}:content`);
    expect(notices).toHaveLength(1); expect(notices[0].read).toBe(false);
    transitionPublication(state, actor('content'), item.id, 'approve', { expectedVersion: item.version });
    expect(notices[0].read).toBe(true);
  });
  it('excludes revoked asset rights from public responses without exposing originals', () => {
    let item = approvedPublication(); transitionPublication(state, actor('content'), item.id, 'publish', { expectedVersion: item.version });
    state.assets[0].rights = 'Pending';
    expect(publicProjection(state)[0].assets).toEqual([]); expect(publicProjection(state)[0]).not.toHaveProperty('assetIds');
  });
  it('validates and freezes external source metadata while keeping editorial flags independent', () => {
    expect(() => createPublication(state, actor('content'), { countryCode: 'KEN', title: 'External', externalUrl: 'javascript:alert(1)' })).toThrow(/HTTP/);
    let item = createPublication(state, actor('content'), { countryCode: 'KEN', title: 'Partner article', externalUrl: 'https://example.test/story', sourceLabel: 'Partner', tags: ['Biodiversity'], featured: true, keyResource: false });
    item = transitionPublication(state, actor('content'), item.id, 'submit', { expectedVersion: item.version });
    item = transitionPublication(state, actor('content'), item.id, 'approve', { expectedVersion: item.version });
    item = transitionPublication(state, actor('content'), item.id, 'publish', { expectedVersion: item.version });
    expect(publicProjection(state)[0]).toMatchObject({ externalUrl: 'https://example.test/story', sourceLabel: 'Partner', tags: ['Biodiversity'], featured: true, keyResource: false });
    updatePublication(state, actor('content'), item.id, { expectedVersion: item.version, keyResource: true, externalUrl: 'https://example.test/unreleased' });
    expect(publicProjection(state)[0]).toMatchObject({ externalUrl: 'https://example.test/story', featured: true, keyResource: false });
  });
  it('builds newsletters from published sources and keeps opted-out recipients out of dry runs', () => {
    let item = approvedPublication(); item = transitionPublication(state, actor('content'), item.id, 'publish', { expectedVersion: item.version });
    const newsletter = createPublication(state, actor('content'), { countryCode: 'KEN', kind: 'Newsletter', title: 'Country update', body: 'This month', sourceIds: [item.id] });
    state.subscriptions = [{ accountId: 'amina', subscribed: true, themes: [] }, { accountId: 'nino', subscribed: false, themes: [] }];
    expect(newsletterPreview(state, actor('content'), newsletter.id).items[0].title).toBe(item.title);
    const delivery = newsletterDryRun(state, actor('content'), newsletter.id, { expectedVersion: newsletter.version });
    expect(delivery).toMatchObject({ mode: 'Dry run', status: 'Prepared', eligibleRecipients: 1, excludedRecipients: 1, sent: 0 });
    expect(delivery.message).toContain('No messages sent');
  });
  it('freezes newsletter source content at approval and preserves approval through a delivery dry run', () => {
    let source = approvedPublication(); source = transitionPublication(state, actor('content'), source.id, 'publish', { expectedVersion: source.version });
    let newsletter = createPublication(state, actor('content'), { countryCode: 'KEN', kind: 'Newsletter', title: 'Country update', body: 'This month', sourceIds: [source.id] });
    newsletter = transitionPublication(state, actor('content'), newsletter.id, 'submit', { expectedVersion: newsletter.version });
    newsletter = transitionPublication(state, actor('content'), newsletter.id, 'approve', { expectedVersion: newsletter.version });
    const sourceTitle = source.title;
    source = updatePublication(state, actor('content'), source.id, { expectedVersion: source.version, title: 'New source title' });
    source = transitionPublication(state, actor('content'), source.id, 'submit', { expectedVersion: source.version });
    source = transitionPublication(state, actor('content'), source.id, 'approve', { expectedVersion: source.version });
    transitionPublication(state, actor('content'), source.id, 'publish', { expectedVersion: source.version });
    expect(newsletterPreview(state, actor('content'), newsletter.id).items[0].title).toBe(sourceTitle);
    newsletterDryRun(state, actor('content'), newsletter.id, { expectedVersion: newsletter.version });
    const currentVersion = state.publications.find(item => item.id === newsletter.id)!.version;
    transitionPublication(state, actor('content'), newsletter.id, 'publish', { expectedVersion: currentVersion });
    expect(publicProjection(state).find(item => item.id === newsletter.id)!.sourceItems![0].title).toBe(sourceTitle);
  });
  it('publishes a dated allowlisted portfolio snapshot only from an approved scoped report', () => {
    let source = report();
    expect(() => createPublication(state, actor('content'), { countryCode: 'KEN', sourceReportId: source.id })).toThrow(/approved report/);
    source = transitionReport(state, actor('amina'), source.id, 'submit', { expectedVersion: source.version });
    source = transitionReport(state, actor('amina'), source.id, 'approve', { expectedVersion: source.version, acceptMissing: true, note: 'Missing values stay explicit.' });
    expect(() => createPublication(state, actor('nino'), { countryCode: 'GEO', sourceReportId: source.id })).toThrow(/assignment/);
    let item = createPublication(state, actor('content'), { countryCode: 'KEN', sourceReportId: source.id, kind: 'Country page' });
    expect(item.kind).toBe('Country page'); expect(item.portfolio?.cutoff).toBe(source.cutoff);
    expect(publicProjection(state)).toEqual([]);
    item = transitionPublication(state, actor('content'), item.id, 'submit', { expectedVersion: item.version });
    item = transitionPublication(state, actor('content'), item.id, 'approve', { expectedVersion: item.version });
    transitionPublication(state, actor('content'), item.id, 'publish', { expectedVersion: item.version });
    const live = publicProjection(state)[0];
    expect(live.portfolio).toMatchObject({ cutoff: source.cutoff, projectCount: 1, sourceChecksum: source.snapshot!.checksum });
    expect(live.portfolio).not.toHaveProperty('projects'); expect(live).not.toHaveProperty('sourceReportId');
    expect(JSON.stringify(live)).not.toContain('organizationId'); expect(JSON.stringify(live)).not.toContain('grantAmount');
    state.projects[0].title = 'Subsequent change'; state.projects[0].indicators[0].target = 90000;
    expect(publicProjection(state)[0]).toEqual(live);
  });
});
