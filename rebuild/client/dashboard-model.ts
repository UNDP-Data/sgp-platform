import type { Bootstrap, ScopedRecord } from '../shared/model';
import { activeAssignment, can, type Action } from '../shared/policy';
import { buildGrantCases, type GrantCase } from '../shared/grant-cases';
import type { WorkspaceScope } from './workspace-scope';

export type DashboardDestination = {
  id: string;
  label: string;
  detail: string;
  href: string;
  /** Lucide export name; the model has no rendering dependency. */
  icon: string;
  count?: number;
};
export type DashboardModel = {
  perspective: 'programme' | 'review' | 'applicant' | 'publishing' | 'administration' | 'technical' | 'empty';
  destinations: DashboardDestination[];
  defaults: string[];
  canCreateApplication: boolean;
  canRegisterGrant: boolean;
  canCreatePublication: boolean;
  grantCases: GrantCase[];
  countries: { code: string; name: string; projects: number; applications: number }[];
};

/** Keep a destination's existing query/hash and make its workspace explicit. */
export function dashboardHref(path: string, scopeId: string): string {
  const hashIndex = path.indexOf('#');
  const hash = hashIndex < 0 ? '' : path.slice(hashIndex);
  const withoutHash = hashIndex < 0 ? path : path.slice(0, hashIndex);
  const queryIndex = withoutHash.indexOf('?');
  const pathname = queryIndex < 0 ? withoutHash : withoutHash.slice(0, queryIndex);
  const params = new URLSearchParams(queryIndex < 0 ? '' : withoutHash.slice(queryIndex + 1));
  params.set('scope', scopeId);
  return `${pathname}?${params}${hash}`;
}

/**
 * Navigation over an already-authorized, already-filtered bootstrap projection.
 * Country witnesses allow an empty assigned workspace to remain useful, without
 * converting a record assignment or a broad reader into a broad editor.
 */
export function dashboardModel(data: Bootstrap, scope: WorkspaceScope): DashboardModel {
  const businessAccount = { ...data.account, assignments: data.account.assignments.filter(a => a.role !== 'it-administrator' && a.role !== 'public') };
  const records: ScopedRecord[] = [...data.projects, ...data.applications, ...data.organizations, ...data.calls, ...data.reports, ...data.assets, ...data.publications, ...data.people, ...data.strategies];
  const codes = [...new Set([...scope.countryCodes, ...records.map(record => record.countryCode)].filter(Boolean))].sort();
  const countryWitnesses: Partial<ScopedRecord>[] = [];
  if (scope.kind !== 'project') {
    for (const assignment of businessAccount.assignments.filter(assignment => activeAssignment(assignment))) {
      // Restricted assignments must match their real records, never a guessed ID.
      if (assignment.scope.projectIds?.length || assignment.scope.contentIds?.length || assignment.scope.organizationIds?.length) continue;
      for (const code of codes) {
        const agencies = assignment.scope.agencyId ? [assignment.scope.agencyId] : [...new Set(records.filter(record => record.countryCode === code).map(record => record.agencyId))];
        for (const agencyId of agencies.length ? agencies : [undefined]) countryWitnesses.push({ countryCode: code, ...(agencyId ? { agencyId } : {}) });
      }
    }
  }
  const allowed = (action: Action, record: Partial<ScopedRecord>) => can(businessAccount, action, record);
  const has = (action: Action) => {
    // A publication ID can witness content access, but cannot stand in for a
    // project/file ID just because that role also carries those read actions.
    const family = action.split('.')[0];
    const candidates: ScopedRecord[] = family === 'project' ? [...data.projects, ...data.organizations]
      : family === 'application' ? [...data.applications, ...data.organizations, ...data.calls]
      : family === 'activity' ? data.projects
      : family === 'report' ? [...data.reports, ...data.projects, ...data.organizations]
      : family === 'file' ? [...data.assets, ...data.projects, ...data.applications, ...data.organizations]
      : family === 'finance' ? [...data.projects, ...data.organizations]
      : family === 'content' ? [...data.publications, ...data.projects]
      : [...data.projects, ...data.applications, ...data.organizations, ...data.calls, ...data.people, ...data.strategies];
    return [...candidates, ...countryWitnesses].some(record => allowed(action, record));
  };
  const projects = data.projects.filter(project => allowed('project.read', project));
  const applications = data.applications.filter(application => allowed('application.read', application));
  const grantCases = buildGrantCases(projects, applications);
  const selectedProject = scope.kind === 'project' ? projects.find(project => project.id === scope.projectId) : undefined;
  const canCreateApplication = data.organizations.some(organization => allowed('application.edit', organization));
  const canRegisterGrant = data.organizations.some(organization => allowed('project.create', organization));
  // A new publication has no existing content ID. Use exactly the metadata that
  // creation derives from the selected project or country, not a published item.
  const publicationWitnesses: Partial<ScopedRecord>[] = scope.kind === 'project'
    ? selectedProject ? [{ agencyId: selectedProject.agencyId, countryCode: selectedProject.countryCode, organizationId: selectedProject.organizationId, projectId: selectedProject.id }] : []
    : countryWitnesses;
  const canCreatePublication = publicationWitnesses.some(record => allowed('content.edit', record));
  const technical = can(data.account, 'system.read', {});
  const programme = has('programme.read') || has('programme.edit');
  const administration = has('account.manage');
  const publishing = has('content.read') || canCreatePublication;
  const review = applications.some(application => application.reviewerIds.includes(data.account.id) && allowed('application.review', application))
    || projects.some(project => allowed('activity.review', project))
    || has('application.review');
  const applicant = has('application.edit') || has('activity.edit');
  const perspective: DashboardModel['perspective'] = administration ? 'administration' : programme ? 'programme' : review ? 'review' : applicant ? 'applicant' : publishing ? 'publishing' : technical ? 'technical' : 'empty';
  const destinations: DashboardDestination[] = [];
  const add = (id: string, label: string, detail: string, path: string, icon: string, permitted: boolean, count?: number) => {
    if (permitted) destinations.push({ id, label, detail, href: dashboardHref(path, scope.id), icon, ...(count === undefined ? {} : { count }) });
  };
  const addPublishing = () => {
    add('publishing', 'Publishing', 'Stories, newsletters and releases', '/core/publishing', 'Send', publishing, data.publications.length);
    add('stories', 'Stories', 'Story drafts and releases', '/core/publishing?kind=Story', 'Newspaper', publishing, data.publications.filter(publication => publication.kind === 'Story').length);
    add('newsletters', 'Newsletters', 'Editions and selected stories', '/core/publishing?kind=Newsletter', 'Mail', publishing, data.publications.filter(publication => publication.kind === 'Newsletter').length);
    add('sources', 'Source library', 'Media and publication evidence', '/core/publishing?view=sources', 'Images', publishing && has('file.read'), data.assets.length);
  };
  if (scope.kind === 'project') {
    if (selectedProject) {
      const path = `/core/projects/${encodeURIComponent(selectedProject.id)}`;
      add('overview', 'Grant overview', 'Summary and agreed plan', path, 'FolderOpen', true);
      add('plan', 'Plan', 'Activities and evidence', `${path}?tab=plan`, 'ListChecks', true);
      add('progress', 'Progress', 'Results and field visits', `${path}?tab=progress`, 'ChartNoAxesCombined', true);
      add('finance', 'Finance', 'Payments and co-financing', `${path}?tab=finance`, 'Wallet', allowed('finance.read', selectedProject));
      add('documents', 'Documents', 'Grant and application files', `${path}?tab=documents`, 'Files', allowed('file.read', selectedProject));
      add('history', 'History', 'Record changes', `${path}?tab=history`, 'History', true);
      const application = grantCases.find(record => record.project?.id === selectedProject.id)?.application;
      if (application) add('application', 'Application', 'Original proposal and decision', `/core/applications/${encodeURIComponent(application.id)}`, 'FileText', allowed('application.read', application));
      addPublishing();
    }
  } else {
    add('grants', 'Grants', 'Awarded grants, agreement to closure', '/core/grants?view=grants', 'FolderOpen', has('project.read') || has('application.read'), grantCases.filter(record => record.project).length);
    add('applications', 'Applications', 'Proposals and decisions', '/core/applications', 'FileText', has('application.read'), grantCases.filter(record => record.stage === 'application').length);
    const committee = /^NSC/.test(data.account.title || '');
    add('calls', 'Funding calls', 'Open and previous rounds', '/core/applications?view=calls', 'Megaphone', (has('application.read') && (programme || committee || applicant)) || canCreateApplication, data.calls.length);
    add('programme', 'Programme', 'Country programme overview', '/core/programme', 'Globe2', programme);
    add('reports', 'Reports', 'Country and project reports', '/core/reporting?view=reports', 'ClipboardList', has('report.read') && (programme || committee), data.reports.length);
    add('results', 'Results', 'Reported figures and their checks', '/core/reporting?view=results', 'ChartNoAxesCombined', (programme || review) && !applicant);
    add('monitoring', 'Monitoring', 'Visits and follow-up actions', '/core/grants?view=monitoring', 'MapPinned', (programme || review) && !applicant);
    add('finance', 'Finance', 'Balances and follow-up', '/core/finance', 'Wallet', programme && has('finance.read'));
    add('library', 'Library', 'Documents and evidence', '/core/library', 'Files', has('file.read') && (programme || publishing), data.assets.length);
    add('organizations', 'Organizations', 'Community partners', '/core/programme?view=organizations', 'Building2', programme, data.organizations.length);
    add('people', 'People', 'Programme and committee directory', '/core/programme?view=people', 'Users', programme, data.people.length);
    add('strategy', 'Strategy', 'Country priorities and versions', '/core/programme?view=strategies', 'Compass', programme, data.strategies.length);
    add('indicators', 'Indicators', 'Results definitions', '/core/programme?view=indicators', 'ChartNoAxesCombined', programme, data.indicators.length);
    addPublishing();
    add('access', 'Access', 'Accounts and scoped assignments', '/core/admin', 'UserRoundCog', administration);
    add('operations', 'System operations', 'Services and source refreshes', '/core/operations', 'Server', technical);
  }
  add('help', 'Help & resources', 'Guidance and support', '/core/help', 'CircleHelp', true);
  const preferred = scope.kind === 'project' ? ['plan', 'progress', 'finance', 'documents'] : {
    programme: ['grants', 'reports', 'finance', 'library'],
    review: ['applications', 'grants', 'results', 'monitoring'],
    applicant: ['applications', 'calls', 'grants', 'help'],
    publishing: ['stories', 'newsletters', 'sources', 'grants'],
    administration: ['grants', 'reports', 'finance', 'access'],
    technical: ['operations', 'help'],
    empty: ['help'],
  }[perspective];
  const available = new Set(destinations.map(destination => destination.id));
  const defaults = [...new Set([...preferred, ...destinations.map(destination => destination.id)])].filter(id => available.has(id)).slice(0, 4);
  const countries = codes.map(code => ({
    code,
    name: projects.find(project => project.countryCode === code)?.countryName
      || data.publications.find(publication => publication.projection?.scope?.countryCode === code)?.projection?.scope?.countryName
      || (scope.kind === 'country' && scope.countryCodes[0] === code ? scope.label.replace(' · assigned records', '') : code),
    projects: projects.filter(project => project.countryCode === code).length,
    applications: applications.filter(application => application.countryCode === code).length,
  }));
  return { perspective, destinations, defaults, canCreateApplication, canRegisterGrant, canCreatePublication, grantCases, countries };
}
