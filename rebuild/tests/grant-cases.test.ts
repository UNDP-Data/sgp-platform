import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createFixtures } from '../shared/fixtures';
import { buildGrantCases, filterGrantCases, grantCaseHref, grantCasePage, grantCaseTotals, grantListFilters, grantListQuery, grantListUrl } from '../shared/grant-cases';
import type { Bootstrap } from '../shared/model';
import { can } from '../shared/policy';
import { Grants } from '../client/Grants';

const all = { q: '', stage: 'all' as const, country: '', status: '' };
function linkedFixture() {
  const state = createFixtures();
  const project = state.projects[0], application = state.applications[0];
  project.applicationId = application.id;
  application.projectId = project.id;
  application.status = 'Approved';
  return { state, project, application };
}

describe('grant lifecycle cases', () => {
  it('presents a reciprocal award once using the current grant while preserving its proposal', () => {
    const { project, application } = linkedFixture();
    const result = buildGrantCases([project], [application]);
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({ id: `project:${project.id}`, title: project.title, status: 'Active', stage: 'delivery', amount: 48000, amountKind: 'Approved', project, application });
    expect(grantCaseHref(result[0])).toBe('/core/projects/KEN-001');
    expect(application.title).toBe('Blue livelihoods for coastal women');
    expect(application.requestedAmount).toBe(35000);
  });

  it('retains approved applications awaiting setup and directly registered grants without invented counterparts', () => {
    const state = createFixtures();
    state.applications[0].status = 'Approved';
    const records = buildGrantCases([state.projects[0]], [state.applications[0]]);
    expect(records).toHaveLength(2);
    const awaiting = records.find(record => record.application)!;
    expect(awaiting).toMatchObject({ status: 'Approved', stage: 'application', amountKind: 'Requested' });
    expect(awaiting.project).toBeUndefined();
    expect(grantCaseHref(awaiting)).toBe('/core/applications/APP-KEN-001');
    expect(records.find(record => record.project)!.application).toBeUndefined();
  });

  it('does not reconstruct or link a hidden counterpart from its identifier', () => {
    const { project, application } = linkedFixture();
    const projectOnly = buildGrantCases([project], []);
    expect(projectOnly).toHaveLength(1);
    expect(projectOnly[0].application).toBeUndefined();
    const applicationOnly = buildGrantCases([], [application]);
    expect(applicationOnly).toHaveLength(1);
    expect(applicationOnly[0].project).toBeUndefined();
    expect(grantCaseHref(applicationOnly[0])).toBe('/core/applications/APP-KEN-001');
  });

  it('does not collapse inconsistent or unrelated records sharing an organization and title', () => {
    const { project, application } = linkedFixture();
    application.projectId = 'OTHER-PROJECT';
    application.title = project.title;
    expect(buildGrantCases([project], [application])).toHaveLength(2);
    application.projectId = null;
    project.applicationId = null;
    expect(buildGrantCases([project], [application])).toHaveLength(2);
  });

  it('filters joined cases rather than reintroducing a paired proposal when project search does not match', () => {
    const { state, project, application } = linkedFixture();
    const records = buildGrantCases([project], [application]);
    const result = filterGrantCases(records, { ...all, q: 'Blue livelihoods' }, { ...state, projectMatches: new Set() });
    expect(result).toHaveLength(1);
    expect(result[0].id).toBe(`project:${project.id}`);
    expect(grantCaseHref(result[0])).toBe('/core/projects/KEN-001');
  });

  it('keeps authoritative project alias matches inside the supplied scope and retains proposal alias search', () => {
    const { state, project, application } = linkedFixture();
    const records = buildGrantCases([project], [application]);
    const context = { ...state, projectMatches: new Set([project.id, 'GEO-001']) };
    expect(filterGrantCases(records, { ...all, q: 'server-only alias' }, context).map(record => record.project?.id)).toEqual(['KEN-001']);
    const canonical = state.organizations[0];
    state.organizations.push({ ...canonical, id: 'ORG-OLD', name: 'Historic coastal alliance', aliases: ['HCA'], mergedInto: canonical.id });
    expect(filterGrantCases(buildGrantCases([], [application]), { ...all, q: 'HCA' }, { ...state, projectMatches: new Set() })).toHaveLength(1);
    expect(filterGrantCases(records, { ...all, country: 'GEO' }, context)).toHaveLength(0);
  });

  it('uses current delivery status for linked awards and keeps terminal applications in the closed stage', () => {
    const { state, project, application } = linkedFixture();
    project.status = 'Closed';
    const withdrawn = { ...state.applications[1], status: 'Withdrawn' as const };
    const unsuccessful = { ...withdrawn, id: 'UNSUCCESSFUL', status: 'Unsuccessful' as const };
    const records = buildGrantCases([project], [application, withdrawn, unsuccessful]);
    expect(filterGrantCases(records, { ...all, stage: 'closed' }, state)).toHaveLength(3);
    expect(filterGrantCases(records, { ...all, stage: 'application' }, state)).toHaveLength(0);
    expect(filterGrantCases(records, { ...all, status: 'Approved' }, state)).toHaveLength(0);
    expect(filterGrantCases(records, { ...all, status: 'Closed' }, state)).toHaveLength(1);
  });

  it('does not double count proposals and separates missing, known zero and currency totals', () => {
    const { state, project, application } = linkedFixture();
    const zero = { ...state.projects[1], grantAmount: 0, currency: 'KES' };
    const missing = { ...state.projects[2], grantAmount: null };
    const request = { ...state.applications[1], requestedAmount: 1200, currency: 'EUR' };
    const unknown = { ...request, id: 'UNKNOWN', requestedAmount: null };
    expect(grantCaseTotals(buildGrantCases([project, zero, missing], [application, request, unknown]))).toEqual({ approved: { USD: 48000, KES: 0 }, requested: { EUR: 1200 }, missingApproved: 1, missingRequested: 1 });
  });

  it('round-trips supported URL filters and ignores unknown stages, statuses and scope claims', () => {
    const filters = { q: 'Café & wetlands', stage: 'application' as const, country: 'KEN', status: 'Changes requested' };
    expect(grantListFilters(grantListQuery(filters))).toEqual(filters);
    expect(grantListUrl(filters)).toBe('/core/grants?q=Caf%C3%A9+%26+wetlands&stage=application&country=KEN&status=Changes+requested');
    expect(grantListFilters('?stage=administrator&status=Approved%3Cscript%3E&role=admin')).toEqual(all);
    expect(grantListUrl(all)).toBe('/core/grants');
  });

  it('paginates the complete deduplicated population without repeats and clamps invalid pages', () => {
    const { project, application } = linkedFixture();
    const projects = Array.from({ length: 61 }, (_, index) => ({ ...project, id: `GRANT-${index + 1}`, applicationId: index === 0 ? application.id : null }));
    application.projectId = projects[0].id;
    const cases = buildGrantCases(projects, [application]);
    const first = grantCasePage(cases), second = grantCasePage(cases, 2), last = grantCasePage(cases, 999);
    expect([first.items.length, second.items.length, last.items.length]).toEqual([25, 25, 11]);
    expect([second.start, second.end, second.total]).toEqual([26, 50, 61]);
    expect(new Set([...first.items, ...second.items, ...last.items].map(record => record.id)).size).toBe(61);
    expect(grantCasePage(cases, -4).page).toBe(1);
    expect(grantCasePage([], 8)).toMatchObject({ items: [], page: 1, start: 0, end: 0, total: 0 });
    expect(grantListFilters(grantListQuery({ ...all, page: 2 }))).toEqual({ ...all, page: 2 });
    expect(grantListFilters('?page=2.5')).toEqual(all);
    expect(grantListFilters('?page=Infinity')).toEqual(all);
  });
});

function bootstrapFor(id: string): Bootstrap {
  const state = linkedFixture().state;
  const account = state.accounts.find(item => item.id === id)!;
  return { ...state, account, accounts: [], projects: state.projects.filter(project => can(account, 'project.read', project)), applications: state.applications.filter(application => can(account, 'application.read', application)), permissions: [], technical: null, subscriptions: { subscribed: false, themes: [] }, environment: 'Local prototype', revision: 1 };
}

describe('Grants register presentation', () => {
  it('renders one primary link for an award and routes scoped creation actions to existing workflows', () => {
    const markup = renderToStaticMarkup(createElement(Grants, { data: bootstrapFor('amina'), search: '', refresh: async () => {} }));
    expect(markup.match(/data-grant-case="project:KEN-001"/g)).toHaveLength(1);
    expect(markup).not.toContain('data-grant-case="application:APP-KEN-001"');
    expect(markup).toContain('href="/core/applications?new=1"');
    expect(markup).toContain('href="/core/projects?create=1"');
    expect(markup).toContain('href="/core/grants/calls"');
    expect(markup).toContain('aria-label="Grant register"');
  });

  it('does not offer mutation actions or application records to a content-only account', () => {
    const markup = renderToStaticMarkup(createElement(Grants, { data: bootstrapFor('content'), search: '', refresh: async () => {} }));
    expect(markup).toContain('data-grant-case="project:KEN-001"');
    expect(markup).not.toContain('data-grant-case="application:');
    expect(markup).not.toContain('href="/core/applications?new=1"');
    expect(markup).not.toContain('href="/core/projects?create=1"');
    expect(markup).not.toContain('Blue livelihoods');
  });

  it('labels an approved but unregistered application as awaiting setup without inventing a grant URL', () => {
    const data = bootstrapFor('amina');
    data.projects = [];
    data.applications = [{ ...data.applications[0], projectId: null }];
    const markup = renderToStaticMarkup(createElement(Grants, { data, search: '?stage=application', refresh: async () => {} }));
    expect(markup).toContain('Awaiting setup');
    expect(markup).toContain('href="/core/applications/APP-KEN-001"');
    expect(markup).not.toContain('href="/core/projects/KEN-001"');
  });
});
