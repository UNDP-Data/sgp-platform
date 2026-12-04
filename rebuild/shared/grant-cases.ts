import type { Application, Call, Organization, Project } from './model';

export const GRANT_STAGES = ['all', 'application', 'delivery', 'closed'] as const;
export type GrantStage = typeof GRANT_STAGES[number];
export type GrantListFilters = { q: string; stage: GrantStage; country: string; status: string; page?: number };
export type GrantCase = {
  id: string;
  project?: Project;
  application?: Application;
  stage: Exclude<GrantStage, 'all'>;
  status: Project['status'] | Application['status'];
  title: string;
  countryCode: string;
  organizationId: string;
  amount: number | null;
  amountKind: 'Approved' | 'Requested';
  currency: string;
  updatedAt: string;
};
export const GRANT_STATUSES = ['Draft', 'Submitted', 'In review', 'Changes requested', 'Approved', 'Starting', 'Active', 'On hold', 'Closing', 'Closed', 'Unsuccessful', 'Withdrawn'] as const;

/** Inputs must already be scoped. A join never supplies access to the other record. */
export function buildGrantCases(projects: readonly Project[], applications: readonly Application[]): GrantCase[] {
  const apps = new Map(applications.map(application => [application.id, application]));
  const paired = new Set<string>();
  const result: GrantCase[] = [];
  for (const project of new Map(projects.map(project => [project.id, project])).values()) {
    const candidate = project.applicationId ? apps.get(project.applicationId) : undefined;
    const application = candidate?.projectId === project.id ? candidate : undefined;
    if (application) paired.add(application.id);
    result.push({ id: `project:${project.id}`, project, application, stage: project.status === 'Closed' ? 'closed' : 'delivery', status: project.status, title: project.title, countryCode: project.countryCode, organizationId: project.organizationId, amount: project.grantAmount, amountKind: 'Approved', currency: project.currency, updatedAt: project.updatedAt });
  }
  for (const application of apps.values()) {
    if (paired.has(application.id)) continue;
    result.push({ id: `application:${application.id}`, application, stage: ['Unsuccessful', 'Withdrawn'].includes(application.status) ? 'closed' : 'application', status: application.status, title: application.title, countryCode: application.countryCode, organizationId: application.organizationId, amount: application.requestedAmount, amountKind: 'Requested', currency: application.currency, updatedAt: application.updatedAt });
  }
  return result.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt) || a.id.localeCompare(b.id));
}

export function grantCaseHref(record: GrantCase): string {
  return record.project ? `/core/projects/${encodeURIComponent(record.project.id)}` : `/core/applications/${encodeURIComponent(record.application!.id)}`;
}

export function grantListFilters(search: string): GrantListFilters {
  const params = new URLSearchParams(search);
  const stage = params.get('stage');
  const status = params.get('status') || '';
  const page = Number(params.get('page'));
  return { q: params.get('q') || '', stage: GRANT_STAGES.includes(stage as GrantStage) ? stage as GrantStage : 'all', country: params.get('country') || '', status: GRANT_STATUSES.includes(status as typeof GRANT_STATUSES[number]) ? status : '', ...(Number.isSafeInteger(page) && page > 1 ? { page } : {}) };
}

export function grantListQuery(filters: GrantListFilters): string {
  const params = new URLSearchParams();
  if (filters.q) params.set('q', filters.q);
  if (filters.stage !== 'all') params.set('stage', filters.stage);
  if (filters.country) params.set('country', filters.country);
  if (filters.status) params.set('status', filters.status);
  if (Number.isSafeInteger(filters.page) && filters.page! > 1) params.set('page', String(filters.page));
  return params.toString();
}

export function grantListUrl(filters: GrantListFilters): string {
  const query = grantListQuery(filters);
  return `/core/grants${query ? `?${query}` : ''}`;
}

export function grantCasePage(records: readonly GrantCase[], requestedPage = 1, pageSize = 25) {
  const size = Number.isSafeInteger(pageSize) && pageSize > 0 ? pageSize : 25;
  const pages = Math.max(1, Math.ceil(records.length / size));
  const page = Math.min(pages, Math.max(1, Number.isSafeInteger(requestedPage) ? requestedPage : 1));
  const offset = (page - 1) * size;
  return { items: records.slice(offset, offset + size), page, pages, total: records.length, start: records.length ? offset + 1 : 0, end: Math.min(offset + size, records.length) };
}

function organizationTerms(id: string, organizations: readonly Organization[]): string[] {
  const byId = new Map(organizations.map(organization => [organization.id, organization]));
  const canonicalId = (sourceId: string) => {
    const visited = new Set<string>();
    let current = sourceId;
    while (!visited.has(current)) {
      visited.add(current);
      const next = byId.get(current)?.mergedInto;
      if (!next) break;
      current = next;
    }
    return current;
  };
  const canonical = canonicalId(id);
  return organizations.filter(organization => canonicalId(organization.id) === canonical).flatMap(organization => [organization.id, organization.name, organization.registrationId, ...organization.aliases, ...(organization.sourceIds || [])]);
}

export function filterGrantCases(records: readonly GrantCase[], filters: GrantListFilters, context: {
  organizations: readonly Organization[];
  calls: readonly Call[];
  /** Scoped server matches retain the authoritative project search behaviour. */
  projectMatches?: ReadonlySet<string>;
}): GrantCase[] {
  const query = filters.q.trim().toLocaleLowerCase();
  return records.filter(record => {
    if (filters.stage !== 'all' && record.stage !== filters.stage) return false;
    if (filters.country && record.countryCode !== filters.country) return false;
    if (filters.status && record.status !== filters.status) return false;
    if (!query) return true;
    const organization = organizationTerms(record.organizationId, context.organizations);
    const project = record.project;
    const projectMatch = project && (context.projectMatches ? context.projectMatches.has(project.id) : [project.id, project.title, project.summary, ...project.sourceIds, ...organization].join(' ').toLocaleLowerCase().includes(query));
    const application = record.application;
    const applicationMatch = application && [application.id, application.title, application.summary, application.callId, context.calls.find(call => call.id === application.callId)?.title || '', ...organizationTerms(application.organizationId, context.organizations)].join(' ').toLocaleLowerCase().includes(query);
    return Boolean(projectMatch || applicationMatch);
  });
}

/** Never combine requested and approved money, currencies, or unknown amounts. */
export function grantCaseTotals(records: readonly GrantCase[]) {
  const totals = { approved: {} as Record<string, number>, requested: {} as Record<string, number>, missingApproved: 0, missingRequested: 0 };
  for (const record of records) {
    const key = record.project ? 'approved' : 'requested';
    if (record.amount === null) { totals[record.project ? 'missingApproved' : 'missingRequested']++; continue; }
    totals[key][record.currency] = (totals[key][record.currency] || 0) + record.amount;
  }
  return totals;
}
