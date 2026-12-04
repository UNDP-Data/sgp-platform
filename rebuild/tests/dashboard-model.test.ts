import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { Account, Bootstrap } from '../shared/model';
import { can } from '../shared/policy';
import { createReviewState } from '../testing/dataset';
import { Store } from '../server/store';
import { bootstrap, createApplication, createProject } from '../server/domain';
import { createPublication } from '../server/publishing';
import { dashboardHref, dashboardModel } from '../client/dashboard-model';
import { resolveWorkspaceScope, scopeBootstrap, workspaceScopes } from '../client/workspace-scope';

let store: Store;
beforeAll(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-10-21T12:00:00.000Z'));
  store = new Store(':memory:', () => ({ state: createReviewState(), files: [] }));
});
afterAll(() => { store.close(); vi.useRealTimers(); });
function dataFor(id: string, actor?: Account): Bootstrap { return bootstrap(store, actor || store.read().accounts.find(account => account.id === id)!); }
function modelFor(id: string, scopeId = 'all', actor?: Account) {
  const data = dataFor(id, actor), scope = resolveWorkspaceScope(data, scopeId), scoped = scopeBootstrap(data, scope.id);
  return { data: scoped, scope, model: dashboardModel(scoped, scope) };
}
const ids = (model: ReturnType<typeof dashboardModel>) => model.destinations.map(destination => destination.id);

describe('dashboard links and scope', () => {
  it('preserves destination filters and hash while replacing any stale scope once', () => {
    const href = dashboardHref('/core/publishing?kind=Story&scope=country%3AGEO&item=PUB-A#preview', 'project:KEN-001');
    const url = new URL(href, 'https://example.test');
    expect(url.pathname).toBe('/core/publishing');
    expect([...url.searchParams]).toEqual([['kind', 'Story'], ['scope', 'project:KEN-001'], ['item', 'PUB-A']]);
    expect(url.hash).toBe('#preview');
    expect(dashboardHref('/core/help', 'all')).toBe('/core/help?scope=all');
  });

  it('counts the selected six countries without calling that population Global', () => {
    const { model, scope } = modelFor('viewer');
    expect(scope.label).toBe('My scope');
    expect(model.countries.map(country => country.code)).toEqual(['FJI', 'GEO', 'KEN', 'NPL', 'PER', 'SEN']);
    expect(model.countries.map(country => country.projects)).toEqual([4, 5, 5, 6, 7, 6]);
    expect(model.countries.reduce((total, country) => total + country.applications, 0)).toBe(68);
    expect(model.countries.some(country => country.name === 'Global')).toBe(false);
    const actor = structuredClone(dataFor('viewer').account);
    delete actor.assignments[0].scope.countryCodes;
    const global = modelFor('viewer', 'all', actor);
    expect(global.scope.label).toBe('Global');
    expect(global.model.countries).toEqual(model.countries);
  });

  it('uses the same selected country population for counts, cases and every link', () => {
    const { model } = modelFor('viewer', 'country:KEN');
    expect(model.countries).toEqual([{ code: 'KEN', name: 'Kenya', projects: 5, applications: 11 }]);
    expect(model.grantCases).toHaveLength(11);
    expect(model.destinations.find(destination => destination.id === 'grants')?.count).toBe(5);
    for (const destination of model.destinations) expect(new URL(destination.href, 'https://example.test').searchParams.get('scope')).toBe('country:KEN');
  });

  it('retains a reciprocal application within one grant case and leaves direct grants separate', () => {
    const { model } = modelFor('viewer');
    expect(model.grantCases).toHaveLength(69);
    expect(model.grantCases.filter(record => record.project?.id === 'KEN-001')).toHaveLength(1);
    expect(model.grantCases.find(record => record.project?.id === 'KEN-001')?.application?.id).toBe('APP-KEN-AWARD-001');
    expect(model.grantCases.some(record => !record.project && record.application?.id === 'APP-KEN-AWARD-001')).toBe(false);
    expect(model.grantCases.find(record => record.project?.id === 'PER-005')?.application).toBeUndefined();
  });
});

describe('effective dashboard destinations', () => {
  const personas = {
    amina: 'programme', nino: 'programme', viewer: 'programme', grantee: 'applicant', reviewer: 'review', content: 'publishing', combined: 'programme', admin: 'administration', it: 'technical', public: 'empty',
    'npl-editor': 'programme', 'per-editor': 'programme', 'sen-editor': 'programme', 'fji-editor': 'programme', grantee2: 'applicant', 'editor-no-approval': 'programme', expired: 'empty', revoked: 'empty', agency: 'programme', 'regional-reviewer': 'review', 'npl-grantee': 'applicant', 'fji-grantee': 'applicant', 'nsc-chair': 'review', 'nsc-member': 'review',
  } as const;
  for (const [id, perspective] of Object.entries(personas)) it(`${id} has only effective destinations in every available workspace`, () => {
    const original = dataFor(id);
    expect(dashboardModel(original, resolveWorkspaceScope(original, 'all')).perspective).toBe(perspective);
    for (const scope of workspaceScopes(original)) {
      const data = scopeBootstrap(original, scope.id), before = structuredClone(data), model = dashboardModel(data, scope);
      expect(data).toEqual(before);
      expect(new Set(ids(model)).size).toBe(model.destinations.length);
      expect(model.defaults.length).toBeLessThanOrEqual(4);
      expect(model.defaults.every(destination => ids(model).includes(destination))).toBe(true);
      expect(model.grantCases.every(record => (!record.project || data.projects.some(project => project.id === record.project!.id)) && (!record.application || data.applications.some(application => application.id === record.application!.id)))).toBe(true);
      for (const destination of model.destinations) {
        const url = new URL(destination.href, 'https://example.test');
        expect(url.pathname.startsWith('/core/')).toBe(true);
        expect(url.searchParams.getAll('scope')).toEqual([scope.id]);
      }
      if (model.canCreateApplication) expect(data.organizations.some(organization => can(data.account, 'application.edit', organization))).toBe(true);
      if (model.canRegisterGrant) expect(data.organizations.some(organization => can(data.account, 'project.create', organization))).toBe(true);
    }
    expect(Object.keys(personas)).toHaveLength(24);
  });

  it('uses the requested default entry points for each non-project perspective', () => {
    expect(modelFor('viewer').model.defaults).toEqual(['grants', 'reports', 'finance', 'library']);
    expect(modelFor('reviewer').model.defaults).toEqual(['applications', 'grants', 'results', 'monitoring']);
    expect(modelFor('grantee').model.defaults).toEqual(['applications', 'calls', 'grants', 'help']);
    expect(modelFor('content').model.defaults).toEqual(['stories', 'newsletters', 'sources', 'grants']);
    expect(modelFor('admin').model.defaults).toEqual(['grants', 'reports', 'finance', 'access']);
    expect(modelFor('it').model.defaults).toEqual(['operations', 'help']);
    expect(modelFor('public').model.defaults).toEqual(['help']);
  });

  it('opens reviewer reports and evidence without claiming programme administration', () => {
    const { model } = modelFor('reviewer');
    expect(ids(model)).toEqual(expect.arrayContaining(['applications', 'grants', 'results', 'monitoring']));
    expect(ids(model)).not.toContain('library');
    expect(ids(model)).not.toEqual(expect.arrayContaining(['programme']));
    expect(ids(model)).not.toEqual(expect.arrayContaining(['organizations']));
    expect(ids(model)).not.toContain('access');
    expect(model.destinations.find(destination => destination.id === 'results')?.href).toBe('/core/reporting?view=results&scope=all');
    expect(model.canCreateApplication).toBe(false);
    expect(model.canRegisterGrant).toBe(false);
  });

  it('provides project section entries and only the reciprocal readable application', () => {
    const { model } = modelFor('grantee', 'project:KEN-001');
    expect(ids(model)).toEqual(['overview', 'plan', 'progress', 'finance', 'documents', 'history', 'application', 'help']);
    expect(model.defaults).toEqual(['plan', 'progress', 'finance', 'documents']);
    expect(model.destinations.find(destination => destination.id === 'plan')?.href).toBe('/core/projects/KEN-001?tab=plan&scope=project%3AKEN-001');
    expect(model.destinations.find(destination => destination.id === 'application')?.href).toBe('/core/applications/APP-KEN-AWARD-001?scope=project%3AKEN-001');
    const { model: content } = modelFor('content', 'project:KEN-001');
    expect(ids(content)).not.toContain('finance');
    expect(ids(content)).not.toContain('application');
    expect(content.defaults).toHaveLength(4);
    const { model: direct } = modelFor('viewer', 'project:PER-005');
    expect(ids(direct)).not.toContain('application');
  });

  it('keeps publishing optional inside an authorized grant without replacing its section defaults', () => {
    for (const actor of ['content', 'combined']) {
      const { model } = modelFor(actor, 'project:KEN-001');
      expect(ids(model)).toEqual(expect.arrayContaining(['publishing', 'stories', 'newsletters', 'sources']));
      expect(model.canCreatePublication).toBe(true);
      expect(model.defaults).not.toContain('stories');
      expect(model.defaults).not.toContain('publishing');
      expect(model.destinations.find(destination => destination.id === 'stories')?.href).toBe('/core/publishing?kind=Story&scope=project%3AKEN-001');
      expect(model.destinations.find(destination => destination.id === 'sources')?.href).toBe('/core/publishing?view=sources&scope=project%3AKEN-001');
    }
    expect(modelFor('combined', 'project:KEN-001').model.defaults).toEqual(['plan', 'progress', 'finance', 'documents']);
    expect(modelFor('content', 'project:KEN-001').model.defaults).toEqual(['plan', 'progress', 'documents', 'overview']);
    for (const [actor, projectId] of [['combined', 'GEO-001'], ['grantee', 'KEN-001'], ['viewer', 'KEN-001']]) {
      const { model } = modelFor(actor, `project:${projectId}`);
      expect(ids(model).filter(id => ['publishing', 'stories', 'newsletters', 'sources'].includes(id))).toEqual([]);
      expect(model.canCreatePublication).toBe(false);
    }
  });

  it('keeps expired and revoked assignments empty even when given formerly visible data', () => {
    const former = dataFor('amina');
    for (const actor of ['expired', 'revoked']) {
      const data = { ...former, account: dataFor(actor).account };
      const model = dashboardModel(data, { id: 'country:KEN', kind: 'country', label: 'Kenya', countryCodes: ['KEN'] });
      expect(ids(model)).toEqual(['help']);
      expect(model.grantCases).toEqual([]);
      expect([model.canCreateApplication, model.canRegisterGrant, model.canCreatePublication]).toEqual([false, false, false]);
    }
  });

  it('keeps an assigned empty country useful without inventing records or creation organizations', () => {
    const data = dataFor('amina');
    for (const key of ['projects', 'applications', 'organizations', 'calls', 'reports', 'assets', 'publications', 'people', 'strategies'] as const) data[key] = [];
    const model = dashboardModel(data, { id: 'country:KEN', label: 'Kenya', kind: 'country', countryCodes: ['KEN'] });
    expect(model.perspective).toBe('programme');
    expect(model.defaults).toEqual(['grants', 'reports', 'finance', 'library']);
    expect(model.countries).toEqual([{ code: 'KEN', name: 'Kenya', projects: 0, applications: 0 }]);
    expect(model.grantCases).toEqual([]);
    expect(model.canCreateApplication).toBe(false);
    expect(model.canRegisterGrant).toBe(false);
  });
});

describe('creation matches the selected assignment', () => {
  it('does not widen a narrow content editor with a broad viewer assignment', () => {
    const kenya = modelFor('combined', 'country:KEN').model, georgia = modelFor('combined', 'country:GEO').model;
    expect(kenya.canCreatePublication).toBe(true);
    expect(ids(kenya)).toContain('publishing');
    expect(georgia.perspective).toBe('programme');
    expect(georgia.canCreatePublication).toBe(false);
    expect(ids(georgia)).not.toContain('publishing');
    expect(ids(georgia)).not.toContain('stories');
    expect([georgia.canCreateApplication, georgia.canRegisterGrant]).toEqual([false, false]);
  });

  it('allows a country editor to create only through an organization in that assignment', () => {
    const actor = structuredClone(dataFor('viewer').account);
    actor.assignments.push(...structuredClone(dataFor('amina').account.assignments));
    const kenya = modelFor('viewer', 'country:KEN', actor).model;
    const georgia = modelFor('viewer', 'country:GEO', actor).model;
    expect([kenya.canCreateApplication, kenya.canRegisterGrant]).toEqual([true, true]);
    expect([georgia.canCreateApplication, georgia.canRegisterGrant]).toEqual([false, false]);
    const state = structuredClone(store.read());
    expect(createApplication(state, actor, { organizationId: 'ORG-KEN-001', callId: 'CALL-KEN-2026' }).countryCode).toBe('KEN');
    expect(() => createApplication(state, actor, { organizationId: 'ORG-GEO-001', callId: 'CALL-GEO-2026' })).toThrow();
    expect(createProject(state, actor, { organizationId: 'ORG-KEN-001', title: 'Allowed grant' }).countryCode).toBe('KEN');
    expect(() => createProject(state, actor, { organizationId: 'ORG-GEO-001', title: 'Outside assignment' })).toThrow();
  });

  it('does not convert one editable publication into authority to create another', () => {
    const actor = structuredClone(dataFor('content').account);
    actor.assignments[0].scope = { agencyId: 'UNDP', contentIds: ['PUB-KEN-STORY-PUBLISHED'] };
    const { model } = modelFor('content', 'country:KEN', actor);
    expect(model.perspective).toBe('publishing');
    expect(ids(model)).toContain('stories');
    expect(ids(model)).not.toContain('grants');
    expect(ids(model)).not.toContain('sources');
    expect(model.canCreatePublication).toBe(false);
    expect(() => createPublication(structuredClone(store.read()), actor, { countryCode: 'KEN', title: 'Unassigned new story' })).toThrow('You cannot create content for this scope.');
  });

  it('allows project-scoped publication creation only with the actual project context', () => {
    const actor = structuredClone(dataFor('content').account);
    actor.assignments[0].scope = { agencyId: 'UNDP', projectIds: ['KEN-001'] };
    const project = modelFor('content', 'project:KEN-001', actor).model;
    const country = modelFor('content', 'country:KEN', actor).model;
    expect(project.canCreatePublication).toBe(true);
    expect(country.canCreatePublication).toBe(false);
    const state = structuredClone(store.read());
    expect(createPublication(state, actor, { projectId: 'KEN-001', title: 'Grant story' }).projectId).toBe('KEN-001');
    expect(() => createPublication(state, actor, { countryCode: 'KEN', title: 'Country story' })).toThrow('You cannot create content for this scope.');
  });

  it('never uses technical account management as business administration', () => {
    const actor = structuredClone(dataFor('viewer').account);
    actor.assignments.push(...structuredClone(dataFor('it').account.assignments));
    const { model } = modelFor('viewer', 'country:KEN', actor);
    expect(model.perspective).toBe('programme');
    expect(ids(model)).toContain('operations');
    expect(ids(model)).not.toContain('access');
    expect([model.canCreateApplication, model.canRegisterGrant, model.canCreatePublication]).toEqual([false, false, false]);
  });

  it('keeps broad business administration within its selected country when roles are combined', () => {
    const actor = structuredClone(dataFor('viewer').account);
    const admin = structuredClone(dataFor('admin').account.assignments[0]); admin.scope.countryCodes = ['KEN']; actor.assignments.push(admin);
    expect(modelFor('viewer', 'country:KEN', actor).model.perspective).toBe('administration');
    const elsewhere = modelFor('viewer', 'country:GEO', actor).model;
    expect(elsewhere.perspective).toBe('programme');
    expect(ids(elsewhere)).not.toContain('access');
  });
});
