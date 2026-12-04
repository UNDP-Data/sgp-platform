import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import type { Bootstrap, Publication, Report } from '../shared/model';
import { can } from '../shared/policy';
import { createReviewState } from '../testing/dataset';
import { createReviewDataset } from '../testing/review';
import { Store } from '../server/store';
import { bootstrap } from '../server/domain';
import { defaultWorkspaceScope, resolveWorkspaceScope, scopeBootstrap, WORKSPACE_REGIONS, workspaceScopes } from '../client/workspace-scope';

let store: Store;
function dataFor(id: string): Bootstrap {
  return bootstrap(store, store.read().accounts.find(a => a.id === id)!);
}
beforeAll(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-10-21T12:00:00.000Z'));
  store = new Store(':memory:', () => ({ state: createReviewState(), files: [] }));
});
afterAll(() => { store.close(); vi.useRealTimers(); });

describe('workspace scale choices', () => {
  it('uses the repository bureau membership without inventing region assignments', () => {
    const raw = readFileSync(new URL('../../public/generated/portfolio/data/projects.runtime.json', import.meta.url));
    expect(createHash('sha256').update(raw).digest('hex')).toBe('453a0a10e7e776a83e76172815dc6dbd04b38a4c31a1ed89cae670139c8f8517');
    const source = JSON.parse(raw.toString()) as { fields: string[]; rows: unknown[][] };
    const ci = source.fields.indexOf('countryIso3'); const ri = source.fields.indexOf('regionId');
    const memberships = new Map<string, Set<string>>();
    for (const row of source.rows) if (typeof row[ci] === 'string' && row[ci] && typeof row[ri] === 'string' && row[ri]) {
      const code = row[ci] as string;
      memberships.set(code, new Set([...(memberships.get(code) || []), row[ri] as string]));
    }
    expect(memberships.size).toBe(134);
    expect([...memberships.values()].every(ids => ids.size === 1)).toBe(true);
    for (const region of WORKSPACE_REGIONS) expect(region.countryCodes).toEqual([...memberships].filter(([, ids]) => ids.has(region.id)).map(([code]) => code).sort());
    const regional = dataFor('regional-reviewer');
    expect(workspaceScopes(regional)[0].label).toBe('My scope');
    expect(workspaceScopes(regional).find(s => s.id === 'region:RBA')).toMatchObject({ label: 'Africa · assigned records', countryCodes: ['KEN', 'SEN'] });
    expect(workspaceScopes(regional).find(s => s.id === 'region:RBAP')?.countryCodes).toEqual(['FJI', 'NPL']);
    expect(workspaceScopes(regional).some(s => s.label === 'Global')).toBe(false);
  });

  it('defaults a national editor to country and a project-only reviewer to their actual case', () => {
    const national = dataFor('amina');
    expect(defaultWorkspaceScope(national)).toBe('country:KEN');
    expect(resolveWorkspaceScope(national, 'all').label).toBe('Kenya');
    const reviewer = dataFor('reviewer');
    // This real persona also reviews APP-KEN-001, a separate pending application.
    expect(defaultWorkspaceScope(reviewer)).toBe('all');
    reviewer.account.assignments[0].scope.projectIds = ['KEN-001'];
    reviewer.applications = [];
    expect(defaultWorkspaceScope(reviewer)).toBe('project:KEN-001');
    expect(resolveWorkspaceScope(reviewer, 'country:KEN').label).toBe('Kenya · assigned records');
    expect(defaultWorkspaceScope(dataFor('grantee'))).toBe('all');
    expect(resolveWorkspaceScope(dataFor('grantee'), 'all').label).toBe('My scope');
  });

  it('reserves Global for an active agency-wide business assignment', () => {
    const global = dataFor('viewer');
    delete global.account.assignments[0].scope.countryCodes;
    expect(resolveWorkspaceScope(global, 'all').label).toBe('Global');
    expect(defaultWorkspaceScope(global)).toBe('all');
    global.account.assignments[0].scope.organizationIds = ['ORG-KEN-001'];
    expect(resolveWorkspaceScope(global, 'all').label).toBe('My scope');
    for (const actor of ['it', 'public', 'expired', 'revoked']) {
      const data = dataFor(actor);
      expect(workspaceScopes(data)).toEqual([{ id: 'all', label: 'My scope', kind: 'all', countryCodes: [] }]);
    }
  });

  it('uses an exact assigned region label only when the whole source region is explicitly covered', () => {
    const data = dataFor('viewer');
    const region = WORKSPACE_REGIONS.find(r => r.id === 'RBA')!;
    data.account.assignments[0].scope.countryCodes = [...region.countryCodes];
    for (const key of ['projects', 'applications', 'assets', 'reports', 'publications', 'organizations', 'calls', 'people', 'strategies'] as const) {
      data[key] = data[key].filter(r => region.countryCodes.includes(r.countryCode)) as never;
    }
    expect(resolveWorkspaceScope(data, 'all').label).toBe('Africa');
    expect(defaultWorkspaceScope(data)).toBe('region:RBA');
    data.account.assignments[0].scope.countryCodes.push('ZZZ');
    expect(resolveWorkspaceScope(data, 'all').label).toBe('My scope');
    expect(resolveWorkspaceScope(data, 'country:ZZZ').label).toBe('ZZZ');
    expect(workspaceScopes(data).filter(s => s.kind === 'region').flatMap(s => s.countryCodes)).not.toContain('ZZZ');
  });

  it('resolves stale or unauthorized selections to the account default without widening data', () => {
    const data = dataFor('amina');
    expect(resolveWorkspaceScope(data, 'country:GEO').id).toBe('country:KEN');
    expect(resolveWorkspaceScope(data, 'project:GEO-001').id).toBe('country:KEN');
    expect(resolveWorkspaceScope(data, 'region:invented').id).toBe('country:KEN');
    expect(scopeBootstrap(data, 'project:GEO-001').projects.every(p => p.countryCode === 'KEN')).toBe(true);
  });

  it('never uses broad viewer geography to widen a narrow editor assignment', () => {
    const data = dataFor('combined'); const scoped = scopeBootstrap(data, 'country:GEO');
    expect(scoped.projects).toHaveLength(5);
    expect(scoped.account).toBe(data.account); expect(scoped.permissions).toBe(data.permissions);
    expect(can(scoped.account, 'content.edit', { id: 'PUB-GEO', agencyId: 'UNDP', countryCode: 'GEO' })).toBe(false);
    expect(can(scoped.account, 'content.edit', { id: 'PUB-KEN', agencyId: 'UNDP', countryCode: 'KEN' })).toBe(true);
    expect(can(scoped.account, 'project.edit', scoped.projects[0])).toBe(false);
  });
});

describe('consistent workspace record filtering', () => {
  it('filters regional and country collections while keeping original utilities and permission context', () => {
    const data = dataFor('viewer'); const before = structuredClone(data);
    const scoped = scopeBootstrap(data, 'region:RBA');
    expect(scoped.projects).toHaveLength(11);
    for (const key of ['projects', 'applications', 'assets', 'reports', 'publications', 'organizations', 'calls', 'people', 'strategies'] as const) expect(scoped[key].every(r => ['KEN', 'SEN'].includes(r.countryCode))).toBe(true);
    expect(scoped.indicators.every(i => !i.countryCode || ['KEN', 'SEN'].includes(i.countryCode))).toBe(true);
    for (const key of ['account', 'accounts', 'permissions', 'technical', 'subscriptions', 'helpResources'] as const) expect(scoped[key]).toBe(data[key]);
    expect(data).toEqual(before);
    expect(scopeBootstrap(data, 'all')).toBe(data);
  });

  it('keeps a grant and its linked application evidence, organization, call and indicator context', () => {
    const data = dataFor('amina'); const project = data.projects.find(p => p.id === 'KEN-001')!;
    const application = data.applications.find(a => a.id === project.applicationId)!;
    expect(application).toBeDefined();
    const evidence = structuredClone(data.assets[0]); evidence.id = 'TEST-APP-ASSET'; evidence.projectId = application.id; data.assets.push(evidence);
    const scoped = scopeBootstrap(data, 'project:KEN-001');
    expect(scoped.projects.map(p => p.id)).toEqual(['KEN-001']);
    expect(scoped.applications.map(a => a.id)).toContain(application.id);
    expect(scoped.applications.every(a => a.projectId === project.id || a.id === project.applicationId)).toBe(true);
    expect(scoped.assets.map(a => a.id)).toContain('TEST-APP-ASSET');
    expect(scoped.assets.every(a => a.projectId === project.id || a.projectId === application.id)).toBe(true);
    expect(scoped.organizations.some(o => o.id === project.organizationId)).toBe(true);
    expect(scoped.calls.map(c => c.id)).toEqual([application.callId]);
    expect(project.indicators.every(i => scoped.indicators.some(d => d.id === i.definitionId))).toBe(true);
    expect(scoped.strategies.some(s => s.id === project.strategyId)).toBe(true);
  });

  it('retains authorized country assets even when the content assignment exposes no grant record', () => {
    const data = dataFor('content');
    data.projects = []; data.applications = [];
    data.account.assignments[0].scope = { agencyId: 'UNDP', contentIds: [data.assets[0].id] };
    data.assets = [data.assets[0]];
    expect(scopeBootstrap(data, `country:${data.assets[0].countryCode}`).assets).toEqual(data.assets);
    expect(workspaceScopes(data).filter(s => s.kind === 'project')).toEqual([]);
  });

  it('does not merge an application into a grant through a one-way or cross-country link', () => {
    const data = dataFor('amina'); const project = data.projects.find(p => p.id === 'KEN-001')!;
    const application = data.applications.find(a => a.id === project.applicationId)!;
    application.projectId = 'KEN-002';
    expect(scopeBootstrap(data, 'project:KEN-001').applications).toEqual([]);
    application.projectId = project.id; application.countryCode = 'GEO';
    expect(scopeBootstrap(data, 'project:KEN-001').applications).toEqual([]);
    application.countryCode = project.countryCode; application.agencyId = 'OTHER';
    expect(scopeBootstrap(data, 'project:KEN-001').applications).toEqual([]);
  });

  it('excludes mixed reports whole, including outside projects present only in prior snapshots', () => {
    const data = dataFor('viewer'); const template = data.reports.find(r => r.countryCode === 'KEN')!;
    const ken = data.projects.find(p => p.id === 'KEN-001')!; const geo = data.projects.find(p => p.id === 'GEO-001')!;
    function report(id: string): Report { return { ...structuredClone(template), id, projectIds: [ken.id], projectId: ken.id, history: [], submittedVersions: [], snapshot: { projects: [ken], generatedAt: '2026-10-21', checksum: 'original-checksum' }, narrative: 'The complete authored report.' }; }
    const own = report('OWN'); const mixed = report('MIXED'); mixed.projectIds.push(geo.id); mixed.snapshot!.projects.push(geo);
    const previous = report('PREVIOUS'); previous.submittedVersions.push({ version: 1, at: '2026-09-01', narrative: 'Earlier multi-country text.', snapshot: { projects: [ken, geo] } });
    const history = report('HISTORY'); history.history.push({ id: 'H', actorId: 'viewer', actorName: 'Viewer', assignmentId: 'AS', at: '2026-09-01', action: 'edit', summary: 'Edit', before: { projectIds: [geo.id], narrative: 'Other country text.' } });
    data.reports = [own, mixed, previous, history];
    const scoped = scopeBootstrap(data, 'project:KEN-001');
    expect(scoped.reports.map(r => r.id)).toEqual(['OWN']);
    expect(scoped.reports[0]).toBe(own);
    expect(scoped.reports[0].snapshot?.checksum).toBe('original-checksum');
    expect(scopeBootstrap(data, 'country:KEN').reports.map(r => r.id)).toEqual(['OWN']);
    expect(scopeBootstrap(data, 'all').reports).toHaveLength(4);
  });

  it('keeps content source populations intact and hides mixed-source newsletters in narrower contexts', () => {
    const data = dataFor('content'); const template = data.publications.find(p => p.countryCode === 'KEN')!;
    function publication(id: string, countryCode: string): Publication { return { ...structuredClone(template), id, countryCode, projectId: null, assetIds: [], history: [], sourceIds: [], sourceReportId: undefined, portfolio: undefined, projection: null, approvedProjection: null }; }
    const ken = publication('KEN-STORY', 'KEN'); const geo = publication('GEO-STORY', 'GEO');
    const mixed = publication('MIXED-NEWSLETTER', 'KEN'); mixed.sourceIds = [ken.id, geo.id];
    const previous = publication('PREVIOUS-NEWSLETTER', 'KEN'); previous.projection = { title: 'Previous release', summary: '', body: 'Georgia text', assets: [], publishedAt: '2026-10-01', sourceItems: [{ id: geo.id, title: geo.title, summary: geo.summary, publishedAt: '2026-09-01' }] };
    const parent = publication('PARENT-NEWSLETTER', 'KEN'); parent.sourceIds = [mixed.id];
    data.publications = [ken, geo, mixed, previous, parent];
    expect(scopeBootstrap(data, 'country:KEN').publications.map(p => p.id)).toEqual(['KEN-STORY']);
    expect(scopeBootstrap(data, 'all').publications).toHaveLength(5);
  });

  it('retains an exact approved one-project portfolio without changing its frozen values', () => {
    const data = dataFor('content'); const publication = data.publications.find(p => p.id === 'PUB-KEN-PORTFOLIO')!;
    const before = structuredClone(publication);
    expect(scopeBootstrap(data, 'project:KEN-001').publications.find(p => p.id === publication.id)).toBe(publication);
    expect(publication).toEqual(before);
    const report = data.reports.find(r => r.id === publication.sourceReportId)!;
    // A matching country and count cannot substitute for the actual selected project identity.
    report.snapshot!.projects[0].id = 'KEN-002';
    expect(scopeBootstrap(data, 'project:KEN-001').publications.some(p => p.id === publication.id)).toBe(false);
  });

  it('does not accept a project portfolio with missing approval, source or snapshot checksum', () => {
    for (const invalid of ['approval', 'source', 'checksum'] as const) {
      const data = dataFor('content'); const publication = data.publications.find(p => p.id === 'PUB-KEN-PORTFOLIO')!;
      const source = data.reports.find(r => r.id === publication.sourceReportId)!;
      if (invalid === 'approval') source.status = 'Draft';
      if (invalid === 'source') data.reports = data.reports.filter(r => r.id !== source.id);
      if (invalid === 'checksum') publication.projection!.portfolio!.sourceChecksum = 'different-frozen-population';
      expect(scopeBootstrap(data, 'project:KEN-001').publications.some(p => p.id === publication.id)).toBe(false);
    }
  });

  it('retains a record-assigned publication when geography matches but linked rows are withheld', () => {
    const isolated = new Store(':memory:', createReviewDataset);
    try {
      const actor = isolated.read().accounts.find(a => a.id === 'content')!;
      actor.assignments[0].scope = { agencyId: 'UNDP', contentIds: ['PUB-KEN-STORY-PUBLISHED'] };
      const data = bootstrap(isolated, actor);
      expect(data.projects).toEqual([]); expect(data.assets).toEqual([]);
      expect(data.publications[0].assetIds.length).toBeGreaterThan(0);
      const scoped = scopeBootstrap(data, 'country:KEN');
      expect(scoped.publications.map(p => p.id)).toEqual(['PUB-KEN-STORY-PUBLISHED']);
      expect(scoped.publications[0]).toBe(data.publications[0]);
      expect(scoped.assets).toEqual([]); expect(scoped.account).toBe(data.account);
    } finally { isolated.close(); }
  });

  it('rejects known outside-country evidence and embedded source geography, without guessing opaque IDs', () => {
    const data = dataFor('content'); const template = data.publications.find(p => p.countryCode === 'KEN')!;
    function publication(id: string): Publication { return { ...structuredClone(template), id, projectId: null, assetIds: [], history: [], sourceIds: [], sourceReportId: undefined, portfolio: undefined, projection: null, approvedProjection: null }; }
    const opaque = publication('OPAQUE'); opaque.assetIds = ['WITHHELD-ASSET']; opaque.sourceReportId = 'WITHHELD-REPORT'; opaque.sourceIds = ['WITHHELD-PUBLICATION'];
    const outsideAsset = publication('OUTSIDE-ASSET');
    const knownAsset = structuredClone(data.assets[0]); knownAsset.id = 'KNOWN-GEO-ASSET'; knownAsset.countryCode = 'GEO'; data.assets.push(knownAsset); outsideAsset.assetIds = [knownAsset.id];
    const embedded = publication('EMBEDDED'); embedded.projection = { title: '', summary: '', body: '', assets: [], publishedAt: '', scope: { agencyId: 'UNDP', countryCode: 'GEO', countryName: 'Georgia' } };
    data.publications = [opaque, outsideAsset, embedded];
    expect(scopeBootstrap(data, 'country:KEN').publications.map(p => p.id)).toEqual(['OPAQUE']);
    expect(scopeBootstrap(data, 'project:KEN-001').publications).toEqual([]);
  });

  it('keeps an authorized country report without live project rows but rejects an embedded outside population', () => {
    const data = dataFor('content'); const report = structuredClone(data.reports.find(r => r.id === 'REP-KEN-FACTSHEET')!);
    data.projects = []; data.applications = []; data.reports = [report];
    expect(scopeBootstrap(data, 'country:KEN').reports[0]).toBe(report);
    report.snapshot!.projects[0].countryCode = 'GEO';
    expect(scopeBootstrap(data, 'country:KEN').reports).toEqual([]);
  });

  it('filters notifications and record-bound support without dropping general support', () => {
    const data = dataFor('viewer');
    data.notifications = ['KEN-001', 'GEO-001'].map(id => ({ id, accountId: data.account.id, title: id, detail: id, href: `/core/projects/${id}?tab=plan`, read: false, dueDate: null, delivery: 'In app', createdAt: '2026-10-21' }));
    data.support = ['KEN-001', 'GEO-001', 'general'].map(id => ({ id, accountId: data.account.id, subject: id, message: id, context: id === 'general' ? 'Sign-in help' : `/core/projects/${id}?tab=plan`, status: 'Open', createdAt: '2026-10-21' }));
    const scoped = scopeBootstrap(data, 'project:KEN-001');
    expect(scoped.notifications.map(n => n.id)).toEqual(['KEN-001']);
    expect(scoped.support.map(s => s.id)).toEqual(['KEN-001', 'general']);
  });

  it('resolves new Programme report/library and Publishing source links to the same scoped records', () => {
    const data = dataFor('viewer'); const asset = data.assets.find(a => a.countryCode === 'KEN')!;
    const otherAsset = data.assets.find(a => a.countryCode === 'GEO')!;
    const report = data.reports.find(r => r.countryCode === 'KEN')!;
    const otherReport = data.reports.find(r => r.countryCode === 'GEO')!;
    const links = [
      `/core/programme?view=reports&report=${report.id}`,
      `/core/programme?view=reports&report=${otherReport.id}`,
      `/core/programme?view=library&asset=${asset.id}`,
      `/core/publishing?view=sources&asset=${asset.id}`,
      `/core/publishing?view=sources&asset=${otherAsset.id}`,
    ];
    data.notifications = links.map((href, index) => ({ id: String(index), accountId: data.account.id, title: 'Review', detail: 'Linked work', href, read: false, dueDate: null, delivery: 'In app', createdAt: '2026-10-21' }));
    expect(scopeBootstrap(data, 'country:KEN').notifications.map(n => n.id)).toEqual(['0', '2', '3']);
  });

  it('does not create records or widen the server projection for any review persona', () => {
    for (const actor of store.read().accounts) {
      const data = dataFor(actor.id);
      for (const scope of workspaceScopes(data)) {
        const scoped = scopeBootstrap(data, scope.id);
        for (const key of ['projects', 'applications', 'assets', 'reports', 'publications', 'organizations', 'calls', 'people', 'strategies', 'indicators', 'notifications', 'support'] as const) expect(scoped[key].every(record => data[key].some(original => original === record))).toBe(true);
        expect(scoped.account).toBe(data.account); expect(scoped.permissions).toBe(data.permissions);
      }
    }
  });
});
