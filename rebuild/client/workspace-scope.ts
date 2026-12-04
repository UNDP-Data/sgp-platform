import type { Bootstrap, Publication, RoleAssignment } from '../shared/model';
import { activeAssignment } from '../shared/policy';

/** A view of already-authorized bootstrap data, never an authorization scope. */
export type WorkspaceScope = {
  id: string;
  label: string;
  kind: 'all' | 'region' | 'country' | 'project';
  countryCodes: string[];
  projectId?: string;
};

/**
 * Existing repository country-to-bureau membership, not inferred assignments.
 * Only unambiguous ISO3/regionId pairs are included; unknown countries stay ungrouped.
 * Source: public/generated/portfolio/data/projects.runtime.json, fields countryIso3/regionId.
 * SHA-256: 453a0a10e7e776a83e76172815dc6dbd04b38a4c31a1ed89cae670139c8f8517
 * Labels: src/lib/dashboard/config.ts sgpRegionOptions. Verified 22 October 2026.
 * This historical mapping does not establish current regional staff responsibility.
 */
export const WORKSPACE_REGIONS = [
  { id: 'RBA', label: 'Africa', countryCodes: 'BDI BEN BFA BWA CAF CIV CMR COD COG COM CPV ERI ETH GAB GHA GIN GMB GNB KEN LBR LSO MDG MLI MOZ MRT MUS MWI NAM NER NGA RWA SEN SLE SYC TCD TGO TZA UGA ZAF ZMB ZWE'.split(' ') },
  { id: 'RBAP', label: 'Asia Pacific', countryCodes: 'AFG BGD BTN CHN COK FJI FSM IDN IND IRN KHM KIR LAO LKA MDV MHL MNG MYS NIU NPL NRU PAK PHL PLW PNG SLB THA TKL TLS TON TUV VNM VUT WSM'.split(' ') },
  { id: 'RBAS', label: 'Arab States', countryCodes: 'DJI DZA EGY JOR LBN MAR PSE SYR TUN YEM'.split(' ') },
  { id: 'RBEC', label: 'Europe & CIS', countryCodes: 'ALB ARM BGR BLR GEO KAZ KGZ LTU MDA MKD POL ROU TJK TUR UKR UZB'.split(' ') },
  { id: 'RBLAC', label: 'Latin America', countryCodes: 'ARG ATG BHS BLZ BOL BRA BRB CHL COL CRI CUB DMA DOM ECU GRD GTM GUY HND HTI JAM KNA LCA MEX NIC PAN PER PRY SLV SUR TTO URY VCT VEN'.split(' ') },
] as const;

const unique = (values: string[]) => [...new Set(values.filter(Boolean))].sort();
const businessAssignments = (data: Bootstrap) => data.account.assignments.filter(a => activeAssignment(a) && a.role !== 'public' && a.role !== 'it-administrator');
const limitedToRecords = (a: RoleAssignment) => Boolean(a.scope.projectIds?.length || a.scope.organizationIds?.length || a.scope.contentIds?.length);
const agencyWide = (a: RoleAssignment) => Boolean(a.scope.agencyId && !a.scope.countryCodes?.length && !limitedToRecords(a));
const countryWide = (a: RoleAssignment, code: string) => !limitedToRecords(a) && (agencyWide(a) || Boolean(a.scope.countryCodes?.includes(code)));
const sameMembers = (left: string[], right: readonly string[]) => left.length === right.length && left.every(value => right.includes(value));

function countries(data: Bootstrap) {
  return unique([
    ...businessAssignments(data).flatMap(a => a.scope.countryCodes || []),
    ...[...data.projects, ...data.applications, ...data.assets, ...data.reports, ...data.publications, ...data.calls, ...data.organizations, ...data.people, ...data.strategies].map(r => r.countryCode),
  ]);
}

function countryLabel(data: Bootstrap, code: string) {
  return data.projects.find(p => p.countryCode === code)?.countryName
    || data.publications.find(p => p.projection?.scope?.countryCode === code)?.projection?.scope?.countryName
    || code;
}

export function workspaceScopes(data: Bootstrap): WorkspaceScope[] {
  const assignments = businessAssignments(data);
  const codes = countries(data);
  const fullCountries = codes.filter(code => assignments.some(a => countryWide(a, code)));
  const global = assignments.some(agencyWide);
  const exactCountry = codes.length === 1 && fullCountries.length === 1;
  const exactRegion = WORKSPACE_REGIONS.find(region => sameMembers(codes, region.countryCodes) && sameMembers(fullCountries, region.countryCodes));
  const all: WorkspaceScope = { id: 'all', label: global ? 'Global' : exactCountry ? countryLabel(data, codes[0]) : exactRegion ? exactRegion.label : 'My scope', kind: 'all', countryCodes: codes };
  const regions: WorkspaceScope[] = WORKSPACE_REGIONS.flatMap(region => {
    const members = codes.filter(code => region.countryCodes.includes(code));
    // A one-country group adds no useful scale; national users see their country directly.
    return members.length > 1 ? [{ id: `region:${region.id}`, label: sameMembers(members, region.countryCodes) && members.every(code => fullCountries.includes(code)) ? region.label : `${region.label} · assigned records`, kind: 'region' as const, countryCodes: members }] : [];
  });
  const national: WorkspaceScope[] = codes.map(code => ({ id: `country:${code}`, label: `${countryLabel(data, code)}${fullCountries.includes(code) ? '' : ' · assigned records'}`, kind: 'country', countryCodes: [code] }));
  const projects: WorkspaceScope[] = [...data.projects].sort((a, b) => a.title.localeCompare(b.title)).map(p => ({ id: `project:${p.id}`, label: p.title, kind: 'project', countryCodes: [p.countryCode], projectId: p.id }));
  return [all, ...regions, ...national, ...projects];
}

export function defaultWorkspaceScope(data: Bootstrap): string {
  const assignments = businessAssignments(data);
  if (assignments.some(agencyWide)) return 'all';
  const codes = countries(data);
  // A one-record load is not evidence that a national/organizational assignment is project-only.
  if (data.projects.length === 1 && assignments.length > 0 && assignments.every(a => Boolean(a.scope.projectIds?.length) && !a.scope.organizationIds?.length && !a.scope.contentIds?.length)) {
    const project = data.projects[0];
    const caseIds = new Set([project.id, project.applicationId, ...data.applications.filter(a => a.projectId === project.id).map(a => a.id)]);
    if (assignments.every(a => a.scope.projectIds!.every(id => caseIds.has(id)))) return `project:${project.id}`;
  }
  if (codes.length === 1 && assignments.some(a => countryWide(a, codes[0]))) return `country:${codes[0]}`;
  const region = WORKSPACE_REGIONS.find(r => sameMembers(codes, r.countryCodes) && codes.every(code => assignments.some(a => countryWide(a, code))));
  return region ? `region:${region.id}` : 'all';
}

export function resolveWorkspaceScope(data: Bootstrap, id: string): WorkspaceScope {
  const options = workspaceScopes(data);
  return options.find(option => option.id === id) || options.find(option => option.id === defaultWorkspaceScope(data)) || options[0];
}

/** Reject a mixed authored record whole: trimming a snapshot would falsify its narrative/checksum. */
function hasOutsideProjects(value: unknown, projectIds: Set<string>): boolean {
  if (!value || typeof value !== 'object') return false;
  if (Array.isArray(value)) return value.some(item => hasOutsideProjects(item, projectIds));
  return Object.entries(value).some(([key, child]) => {
    if (key === 'projectId' && typeof child === 'string' && child && !projectIds.has(child)) return true;
    if (key === 'projectIds' && Array.isArray(child) && child.some(id => typeof id === 'string' && !projectIds.has(id))) return true;
    if (key === 'projects' && Array.isArray(child) && child.some(p => p && typeof p === 'object' && 'id' in p && typeof p.id === 'string' && !projectIds.has(p.id))) return true;
    return hasOutsideProjects(child, projectIds);
  });
}

/** Preserve all permissions, account context, session utilities and immutable source records. */
export function scopeBootstrap(data: Bootstrap, id: string): Bootstrap {
  const scope = resolveWorkspaceScope(data, id);
  if (scope.kind === 'all') return data;
  const codes = new Set(scope.countryCodes);
  const inCountry = (record: { countryCode: string }) => codes.has(record.countryCode);
  const projects = data.projects.filter(p => scope.projectId ? p.id === scope.projectId : inCountry(p));
  const projectIds = new Set(projects.map(p => p.id));
  const applications = data.applications.filter(a => scope.projectId ? projects.some(p => p.applicationId === a.id && a.projectId === p.id && a.agencyId === p.agencyId && a.countryCode === p.countryCode) : inCountry(a));
  const applicationIds = new Set(applications.map(a => a.id));
  const caseIds = new Set([...projectIds, ...applicationIds]);
  const assets = data.assets.filter(a => inCountry(a) && (!scope.projectId || caseIds.has(a.projectId)));
  const assetIds = new Set(assets.map(a => a.id));
  const knownCases = new Map([...data.projects, ...data.applications].map(record => [record.id, record]));
  const knownAssets = new Map(data.assets.map(asset => [asset.id, asset]));
  const knownReports = new Map(data.reports.map(report => [report.id, report]));
  const knownPublications = new Map(data.publications.map(publication => [publication.id, publication]));
  const countryNames = new Map(data.projects.map(project => [project.countryName, project.countryCode]));
  for (const publication of data.publications) for (const frozen of [publication.projection, publication.approvedProjection]) {
    if (frozen?.scope) countryNames.set(frozen.scope.countryName, frozen.scope.countryCode);
  }
  const countryOutside = (country: string) => {
    const code = countryNames.get(country) || (/^[A-Z]{3}$/.test(country) ? country : undefined);
    return Boolean(code && !codes.has(code));
  };
  // An opaque linked ID may be absent because the server withheld its record, not because
  // it is in another country. Only known record geography or embedded geography narrows it.
  function hasKnownOutsideCountry(value: unknown): boolean {
    if (!value || typeof value !== 'object') return false;
    if (Array.isArray(value)) return value.some(hasKnownOutsideCountry);
    return Object.entries(value).some(([key, child]) => {
      if (key === 'countryCode' && typeof child === 'string' && child && !codes.has(child)) return true;
      if (['countryCodes', 'countries'].includes(key) && Array.isArray(child) && child.some(country => typeof country === 'string' && countryOutside(country))) return true;
      if (key === 'projectId' && typeof child === 'string' && knownCases.has(child) && !inCountry(knownCases.get(child)!)) return true;
      if (key === 'projectIds' && Array.isArray(child) && child.some(id => typeof id === 'string' && knownCases.has(id) && !inCountry(knownCases.get(id)!))) return true;
      return hasKnownOutsideCountry(child);
    });
  }
  const reports = data.reports.filter(r => inCountry(r) && !hasKnownOutsideCountry(r) && (!scope.projectId
    || r.projectIds.includes(scope.projectId) && r.projectIds.every(p => projectIds.has(p)) && !hasOutsideProjects(r, projectIds)));
  const reportIds = new Set(reports.map(r => r.id));
  const portfolioFits = (portfolio: Publication['portfolio'], publication: Publication) => {
    if (!portfolio) return true;
    if (portfolio.countries.some(countryOutside)) return false;
    if (!scope.projectId) return true;
    const source = reports.find(report => report.id === publication.sourceReportId);
    return Boolean(source?.status === 'Approved' && source.snapshot
      && source.snapshot.checksum === portfolio.sourceChecksum && portfolio.projectCount === 1
      && source.snapshot.projects.length === 1 && source.snapshot.projects[0].id === scope.projectId);
  };
  let publications = data.publications.filter(p => {
    const allAssets = unique([...p.assetIds, ...(p.projection?.assets.map(a => a.id) || []), ...(p.approvedProjection?.assets.map(a => a.id) || [])]);
    const linked = p.projectId === scope.projectId || (allAssets.length > 0 && allAssets.every(asset => assetIds.has(asset))) || Boolean(p.sourceReportId && reportIds.has(p.sourceReportId));
    return inCountry(p) && (!scope.projectId || linked)
      && allAssets.every(asset => scope.projectId ? assetIds.has(asset) : !knownAssets.has(asset) || inCountry(knownAssets.get(asset)!))
      && (!p.sourceReportId || reportIds.has(p.sourceReportId) || !scope.projectId && !knownReports.has(p.sourceReportId))
      && portfolioFits(p.portfolio, p) && portfolioFits(p.projection?.portfolio, p) && portfolioFits(p.approvedProjection?.portfolio, p)
      && !hasKnownOutsideCountry(p) && (!scope.projectId || !hasOutsideProjects(p, projectIds));
  });
  // A newsletter retains its complete selected sources, including its previous live projection.
  for (;;) {
    const ids = new Set(publications.map(p => p.id));
    const next = publications.filter(p => [...(p.sourceIds || []), ...(p.projection?.sourceItems?.map(s => s.id) || []), ...(p.approvedProjection?.sourceItems?.map(s => s.id) || [])].every(sourceId => ids.has(sourceId) || !scope.projectId && !knownPublications.has(sourceId)));
    if (next.length === publications.length) break;
    publications = next;
  }
  const organizationIds = new Set([...projects, ...applications].map(r => r.organizationId));
  const organizations = data.organizations.filter(o => scope.projectId ? organizationIds.has(o.id) || Boolean(o.mergedInto && organizationIds.has(o.mergedInto)) : inCountry(o));
  const callIds = new Set(applications.map(a => a.callId));
  const calls = data.calls.filter(c => scope.projectId ? callIds.has(c.id) : inCountry(c));
  const definitionIds = new Set(projects.flatMap(p => p.indicators.map(i => i.definitionId)));
  const indicators = data.indicators.filter(i => !i.countryCode || codes.has(i.countryCode) || definitionIds.has(i.id));
  const people = data.people.filter(inCountry);
  const strategies = data.strategies.filter(s => inCountry(s) || projects.some(p => p.strategyId === s.id));
  const publicationIds = new Set(publications.map(p => p.id));
  function contextFits(href: string, generic: boolean) {
    try {
      const url = new URL(href, 'https://workspace.invalid');
      const segments = url.pathname.split('/').filter(Boolean);
      const target = decodeURIComponent(segments[2] || '');
      if (segments[0] !== 'core') return generic;
      if (segments[1] === 'projects' && target) return projectIds.has(target);
      if (segments[1] === 'applications' && target) return applicationIds.has(target);
      if (['portfolio', 'programme'].includes(segments[1]) && url.searchParams.has('report')) return reportIds.has(url.searchParams.get('report')!);
      if (segments[1] === 'publishing' && url.searchParams.has('item')) return publicationIds.has(url.searchParams.get('item')!);
      if (['documents', 'programme', 'publishing'].includes(segments[1]) && url.searchParams.has('asset')) return assetIds.has(url.searchParams.get('asset')!);
      if (segments[1] === 'setup' && url.searchParams.has('record')) return [...organizations, ...calls, ...people, ...strategies, ...indicators].some(r => r.id === url.searchParams.get('record'));
      return generic || ['help', 'admin', 'operations'].includes(segments[1]);
    } catch { return generic; }
  }
  return {
    ...data, projects, applications, assets, reports, publications, organizations, calls, indicators, people, strategies,
    notifications: data.notifications.filter(n => contextFits(n.href, false)),
    support: data.support.filter(s => contextFits(s.context, true)),
  };
}
