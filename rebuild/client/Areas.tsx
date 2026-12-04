import { useState } from 'react';
import { BarChart3, Banknote, FileText, FolderOpen, Globe2, LibraryBig, type LucideIcon } from 'lucide-react';
import type { Bootstrap } from '../shared/model';
import { can } from '../shared/policy';
import { languagesOffered } from '../shared/i18n';
import { inCountryTeam, isAdministrator, isCommittee, seesCountry } from '../shared/structure';
import { Applications } from './Applications';
import { Grants } from './Grants';
import { Portfolio } from './Portfolio';
import { ProgrammeOverview } from './Programme';
import { Documents, Publishing, Setup } from './Workspaces';
import { Integrations } from './Integrations';
import { seesIntegrations } from './integration-api';
import { Enquiries } from './Enquiries';
import { ProgrammeChecklist } from './ProgrammeChecklist';
import { ApplicationsHome, GrantsHome } from './Pipelines';
import { CountryStoryChecks, StoryCheckPanel } from './StoryChecks';
import { MonitoringVisits, RisksAndSafeguards } from './GrantCases';
import { AllocationChanges, AllocationPicture, PaymentRequests, WorkPlans } from './FinancePages';
import { AnnualReport, ResultsRegister } from './ReportingPages';
import { CommitteeDeclarations } from './AccountPages';
import { useStructure } from './structure-api';
import { Empty, PageTitle } from './ui';
import './area-navigation.css';
import './structure.css';

export type AreaId = 'applications' | 'grants' | 'finance' | 'reporting' | 'programme' | 'library';
export const AREAS: { id: AreaId; label: string; icon: LucideIcon; lede: string }[] = [
  { id: 'applications', label: 'Applications', icon: FileText, lede: 'Calls, enquiries and applications, through review to the committee’s decision.' },
  { id: 'grants', label: 'Grants', icon: FolderOpen, lede: 'Awarded grants from agreement to closure, with monitoring and risks across them.' },
  { id: 'finance', label: 'Finance', icon: Banknote, lede: 'Payment requests, allocations, the finance feed and the annual work plan.' },
  { id: 'reporting', label: 'Reporting', icon: BarChart3, lede: 'Results, reports, the annual report and the portfolio figures.' },
  { id: 'programme', label: 'Programme', icon: Globe2, lede: 'The country programme, its strategy, organisations, people and indicators.' },
  { id: 'library', label: 'Library', icon: LibraryBig, lede: 'Documents and media, stories and newsletters.' }
];
type Tab = [id: string, label: string];
export type Who = ReturnType<typeof who>;
/** What the signed-in person is, worked out once from their assignments. */
export function who(data: Bootstrap) {
  const me = data.account, codes = [...new Set(data.projects.map(p => p.countryCode))];
  return { team: codes.some(c => inCountryTeam(me, c)), admin: isAdministrator(me), country: codes.some(c => seesCountry(me, c)), reviewer: data.projects.some(p => can(me, 'activity.review', p)) || data.applications.some(a => a.reviewerIds.includes(me.id)), committee: isCommittee(me), grantee: languagesOffered(me), content: can(me, 'content.read'), programme: can(me, 'programme.read'), technical: can(me, 'system.read') && !can(me, 'programme.read') };
}
/** The pages of an area that this person is shown. An area with no pages is left out of their navigation. */
export function areaTabs(area: AreaId, data: Bootstrap, w: Who = who(data)): Tab[] {
  const me = data.account, staff = w.programme || w.committee, list: [boolean, string, string][] = area === 'applications' ? [[can(me, 'application.read') && !w.content, 'applications', w.grantee ? 'My applications' : w.reviewer && !w.country ? 'Assigned to me' : 'Applications'], [w.team || w.admin, 'enquiries', 'Enquiries'], [can(me, 'application.read') && (w.grantee || staff), 'calls', 'Funding calls']]
    : area === 'grants' ? [[can(me, 'project.read') && data.projects.length > 0 || w.team, 'grants', w.grantee ? 'My grants' : 'Grants'], [(w.country || w.reviewer) && !w.grantee, 'monitoring', 'Monitoring'], [(w.team || w.admin || w.reviewer || w.committee) && !w.grantee, 'risks', 'Risks and safeguards']]
    : area === 'finance' ? [[w.country && can(me, 'finance.read'), 'requests', 'Payment requests'], [w.programme && can(me, 'finance.read'), 'budget', 'Budget and allocations'], [seesIntegrations(data) && (w.team || w.admin), 'feed', 'Finance feed'], [w.country, 'work-plan', 'Annual work plan']]
    : area === 'reporting' ? [[w.programme, 'portfolio', 'Portfolio'], [(w.country || w.reviewer) && !w.grantee, 'results', 'Results'], [can(me, 'report.read') && staff, 'reports', 'Reports'], [w.country, 'annual', 'Annual report'], [w.programme, 'dates', 'Dates and overdue'], [w.programme && (w.team || w.admin), 'quality', 'Data quality']]
    : area === 'programme' ? [[staff, 'overview', 'Country programme'], [w.programme, 'strategies', 'Strategy'], [w.programme, 'organizations', 'Organisations'], [staff, 'people', 'People and committees'], [w.programme, 'indicators', 'Indicators']]
    : [[can(me, 'file.read') && (w.programme || w.content), 'documents', 'Documents and media'], [w.content, 'publishing', 'Publishing'], [w.content, 'newsletters', 'Newsletters'], [w.team || w.admin, 'story-checks', 'Stories to check']];
  return list.filter(([allowed]) => allowed).map(([, id, label]) => [id, label]);
}
const LEGACY: Record<string, [AreaId, string]> = { reports: ['reporting', 'reports'], finance: ['finance', 'budget'], 'follow-up': ['reporting', 'dates'], calendar: ['reporting', 'dates'], quality: ['reporting', 'quality'], library: ['library', 'documents'], calls: ['applications', 'calls'] };
/** Which area and page an address shows. Addresses from before the seven areas still open the page they used to. */
export function resolveArea(path: string, params: URLSearchParams): { area: AreaId; view: string } | null {
  const view = params.get('view') || '';
  if (path === '/core/grants/calls') return { area: 'applications', view: 'calls' };
  if (path === '/core/programme' && LEGACY[view]) return { area: LEGACY[view][0], view: LEGACY[view][1] };
  const area = AREAS.find(a => path === `/core/${a.id}`); if (!area) return null;
  if (area.id === 'grants' && view === 'calls') return { area: 'applications', view: 'calls' };
  return { area: area.id, view };
}

/** The name and one-line description of an area as this person meets it. */
export function areaHeading(area: AreaId, w: Who, grants = 2): { label: string; lede: string } {
  const meta = AREAS.find(a => a.id === area)!, onlyReviews = w.reviewer && !w.country && !w.grantee;
  if (area === 'applications') return w.grantee ? { label: 'Applications', lede: 'Your applications and the calls open to your organisation.' } : onlyReviews ? { label: 'Reviews', lede: 'Applications assigned to you for technical review.' } : w.committee && !w.programme ? { label: 'Applications', lede: 'Applications before the committee, and the calls they answer.' } : meta;
  if (area === 'grants') return w.grantee ? { label: grants === 1 ? 'My grant' : 'My grants', lede: 'Your grants from agreement to closure.' } : onlyReviews ? { label: 'Grants', lede: 'Grants whose activity reports you review, with their monitoring visits and risks.' } : meta;
  if (area === 'reporting' && onlyReviews) return { label: 'Reporting', lede: 'Results reported on the grants you review.' };
  if (area === 'library' && w.team && !w.content) return { label: 'Library', lede: 'Documents and media, and stories waiting for a country check.' };
  return meta;
}

type AreaProps = { area: AreaId; view: string; data: Bootstrap; refresh: () => Promise<void>; search: string; scopeLabel?: string; scopeKind?: string; scopeCountryCodes?: string[]; scopeProjectId?: string };
export function Area({ area, view: requested, data, refresh, search, scopeLabel, scopeKind, scopeCountryCodes, scopeProjectId }: AreaProps) {
  const w = who(data), tabs = areaTabs(area, data, w), meta = areaHeading(area, w, data.projects.length), view = tabs.some(([id]) => id === requested) ? requested : tabs[0]?.[0] || '';
  const structure = useStructure(data.account.id, data.revision), s = structure.view, [dates, setDates] = useState<'follow-up' | 'calendar'>(new URLSearchParams(search).get('view') === 'calendar' ? 'calendar' : 'follow-up');
  const href = (id: string) => { const next = new URLSearchParams(); const scope = new URLSearchParams(search).get('scope'); if (scope) next.set('scope', scope); if (id !== tabs[0]?.[0] || area === 'grants') next.set('view', id); return `/core/${area}${next.size ? `?${next}` : ''}`; };
  const act = async (path: string, body?: unknown) => { const error = await structure.act(path, body); if (!error) await refresh(); return error; };
  if (!tabs.length) return <Empty title="This area is not part of your assignment" action={<a href="/core/work">Back to Home</a>}/>;
  if (tabs.every(([id]) => id !== requested) && requested) return <div className="area-workspace"><PageTitle eyebrow={scopeLabel} title={meta.label}/><Empty title="This page is not part of your assignment" action={<a href={href(tabs[0][0])}>Open {tabs[0][1].toLowerCase()}</a>}/></div>;
  const loading = <p className="muted" role="status">Loading…</p>, inner = { data, refresh, search, scopeCountryCodes, headless: true as const };
  return <div className={`area-workspace area-${area}`} data-area={area} data-view={view}>
    <PageTitle eyebrow={scopeLabel} title={meta.label}><span className="area-lede">{meta.lede}</span></PageTitle>
    {tabs.length > 1 && <nav className="area-navigation" aria-label={`${meta.label} pages`}>{tabs.map(([id, label]) => <a key={id} href={href(id)} className={view === id ? 'active' : ''} aria-current={view === id ? 'page' : undefined}>{label}</a>)}</nav>}
    {area === 'applications' && view === 'applications' && <ApplicationsHome data={data} w={w} view={s} codes={scopeCountryCodes} search={search} refresh={refresh}/>}
    {area === 'applications' && view !== 'calls' && <Applications data={data} refresh={refresh} dialogOnly/>}
    {area === 'applications' && view === 'enquiries' && (s ? <Enquiries data={data} view={s} act={act}/> : loading)}
    {area === 'applications' && view === 'calls' && <Applications data={data} refresh={refresh} initialView="calls" title="Funding calls" headless/>}
    {area === 'grants' && view === 'grants' && (requested === 'grants' ? <GrantsHome data={data} w={w} view={s} codes={scopeCountryCodes} search={search} refresh={refresh}/> : <Grants data={data} refresh={refresh} search={search} mode="all" embedded/>)}
    {area === 'grants' && view === 'monitoring' && (s ? <MonitoringVisits data={data} view={s} act={act}/> : loading)}
    {area === 'grants' && view === 'risks' && (s ? <RisksAndSafeguards data={data} view={s} act={act}/> : loading)}
    {area === 'finance' && view === 'requests' && <PaymentRequests data={data}/>}
    {area === 'finance' && view === 'budget' && <div className="sx-page"><AllocationPicture data={data} countryCodes={scopeCountryCodes}/>{s && <AllocationChanges data={data} view={s} act={act}/>}<Portfolio data={data} refresh={refresh} view="finance" search={search} active headless/></div>}
    {area === 'finance' && view === 'feed' && <Integrations data={data} refresh={refresh} search="?view=feed" embedded/>}
    {area === 'finance' && view === 'work-plan' && (s ? <WorkPlans data={data} view={s} act={act}/> : loading)}
    {area === 'reporting' && view === 'portfolio' && <Portfolio data={data} refresh={refresh} view="overview" search={search} active headless/>}
    {area === 'reporting' && view === 'results' && (s ? <ResultsRegister data={data} view={s} act={act}/> : loading)}
    {area === 'reporting' && view === 'reports' && <Portfolio data={data} refresh={refresh} view="reports" search={search} active headless/>}
    {area === 'reporting' && view === 'annual' && (s ? <AnnualReport data={data} view={s} act={act}/> : loading)}
    {area === 'reporting' && view === 'dates' && <><div className="sx-filter" role="group" aria-label="Dates view" style={{ marginBottom: 18 }}><button type="button" className="sx-chip" aria-pressed={dates === 'follow-up'} onClick={() => setDates('follow-up')}>Overdue and behind</button><button type="button" className="sx-chip" aria-pressed={dates === 'calendar'} onClick={() => setDates('calendar')}>Calendar</button></div><Portfolio data={data} refresh={refresh} view={dates} search={search} active headless/></>}
    {area === 'reporting' && view === 'quality' && <Portfolio data={data} refresh={refresh} view="quality" search={search} active headless/>}
    {area === 'programme' && view === 'overview' && s && w.programme && <ProgrammeChecklist data={data} view={s} codes={scopeCountryCodes?.length ? scopeCountryCodes : [...new Set(data.projects.map(p => p.countryCode))]}/>}
    {area === 'programme' && view === 'overview' && <ProgrammeOverview data={data} search={search} scopeKind={scopeKind}/>}
    {area === 'programme' && ['strategies', 'organizations', 'people', 'indicators'].includes(view) && <>{w.programme && <Setup {...inner} view={view as 'strategies'} active/>}{view === 'people' && s && <div style={{ marginTop: 28 }}><CommitteeDeclarations data={data} view={s} act={act}/></div>}</>}
    {area === 'library' && view === 'documents' && <Documents {...inner} active/>}
    {area === 'library' && view === 'story-checks' && (s ? <CountryStoryChecks data={data} view={s} act={act}/> : loading)}
    {area === 'library' && view === 'publishing' && s && !new URLSearchParams(search).get('item') && !new URLSearchParams(search).get('new') && <StoryCheckPanel data={data} view={s} act={act}/>}
    {area === 'library' && view === 'publishing' && <Publishing {...inner} scopeProjectId={scopeProjectId} active/>}
    {area === 'library' && view === 'newsletters' && <Publishing {...inner} search={`${search}${search.includes('?') ? '&' : '?'}kind=Newsletter`} scopeProjectId={scopeProjectId} active/>}
  </div>;
}
