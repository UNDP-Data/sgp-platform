import { ArrowUpRight, Plus, Search } from 'lucide-react';
import type { Bootstrap } from '../shared/model';
import { can } from '../shared/policy';
import { buildGrantCases, filterGrantCases, grantCaseHref, grantCasePage, grantListFilters, grantListUrl, GRANT_STATUSES, type GrantListFilters, type GrantStage } from '../shared/grant-cases';
import { useProjectSearch } from './use-project-search';
import { Badge, Button, Empty, ErrorMessage, Money, PageTitle, date } from './ui';
import './grants.css';
import {RecordGrid,RecordCard} from './RecordCards';
import { currentStep, grantSteps, originLabel, recordOrigin } from '../shared/gms';
import { appLocation } from './base';

export type GrantsProps = { data: Bootstrap; refresh: () => Promise<void>; search: string };
/** Awarded grants and applications are counted apart, so a figure called grants always means awards. */
const countLabel = (list: readonly { project?: unknown }[]) => { const grants = list.filter(r => r.project).length, applications = list.length - grants, plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`; return !list.length ? 'No records' : [grants ? plural(grants, 'grant') : '', applications ? plural(applications, 'application') : ''].filter(Boolean).join(' · '); };
const allStages: { id: GrantStage; label: string }[] = [{ id: 'all', label: 'All' }, { id: 'application', label: 'Applications' }, { id: 'delivery', label: 'Delivery' }, { id: 'closed', label: 'Closed' }];

/** One register, shown three ways: awarded grants, applications, or the whole lifecycle. */
export function Grants({ data, search, mode = 'all', embedded = false }: GrantsProps & { mode?: 'all' | 'grants' | 'applications'; embedded?: boolean }) {
  const filters = grantListFilters(search);
  const records = buildGrantCases(data.projects, data.applications).filter(record => mode === 'all' || (mode === 'grants') === Boolean(record.project));
  const stages = mode === 'grants' ? [{ id: 'all' as GrantStage, label: 'All grants' }, { id: 'delivery' as GrantStage, label: 'Under way' }, { id: 'closed' as GrantStage, label: 'Closed' }] : mode === 'applications' ? [{ id: 'all' as GrantStage, label: 'All applications' }, { id: 'application' as GrantStage, label: 'Open' }, { id: 'closed' as GrantStage, label: 'Not funded' }] : allStages, base = mode === 'applications' ? '/core/applications' : '/core/grants';
  const projectSearch = useProjectSearch(data, new URLSearchParams(filters.q ? { q: filters.q } : {}).toString());
  const searching = Boolean(filters.q.trim()) && projectSearch.loading;
  const error = filters.q.trim() ? projectSearch.error : '';
  const searchContext = { organizations: data.organizations, calls: data.calls, projectMatches: filters.q.trim() ? new Set(projectSearch.projects.map(project => project.id)) : undefined };
  const list = searching || error ? [] : filterGrantCases(records, filters, searchContext);
  const page = grantCasePage(list, filters.page);
  const stageCounts = filterGrantCases(records, { ...filters, stage: 'all', status: '' }, searchContext);
  const countries = [...new Set(records.map(record => record.countryCode))].map(code => ({ code, name: data.projects.find(project => project.countryCode === code)?.countryName || code })).sort((a, b) => a.name.localeCompare(b.name));
  const statuses = GRANT_STATUSES.filter(status => records.some(record => record.status === status && (filters.stage === 'all' || record.stage === filters.stage)) || status === filters.status);
  const canRegister = data.organizations.some(organization => !organization.mergedInto && can(data.account, 'project.create', organization));
  const canApply = can(data.account, 'application.edit');
  function updateFilters(patch: Partial<GrantListFilters>) {
    const nextFilters = { ...filters, ...patch };
    if (!('page' in patch)) delete nextFilters.page;
    const next = new URL(grantListUrl(nextFilters).replace('/core/grants', base), appLocation.origin);
    const view = new URLSearchParams(search).get('view'); if (view) next.searchParams.set('view', view);
    const scope = new URLSearchParams(search).get('scope');
    if (scope) next.searchParams.set('scope', scope);
    history.replaceState(history.state, '', next.pathname + next.search);
    dispatchEvent(new PopStateEvent('popstate'));
  }
  return <div className="grants-register">
    {(() => { const actions = <>{mode !== 'grants' && !(embedded && mode === 'applications') && (data.calls.length > 0 || can(data.account, 'application.manage')) && <a className="button ghost" href={embedded ? '/core/applications?view=calls' : '/core/grants/calls'}>Funding calls <ArrowUpRight size={16}/></a>}{mode !== 'applications' && canRegister && <a className="button secondary" href="/core/projects?create=1">Register grant</a>}{mode !== 'grants' && canApply && <a className="button primary" href="/core/applications?new=1"><Plus size={16}/>New application</a>}</>; return embedded ? <div className="area-actions register-actions">{actions}</div> : <PageTitle title="Grants" actions={actions}/>; })()}
    <nav className={`grant-stages${embedded ? ' as-chips' : ''}`} aria-label="Grant lifecycle">
      {stages.map(stage => <button key={stage.id} type="button" className={filters.stage === stage.id ? 'active' : ''} aria-current={filters.stage === stage.id ? 'page' : undefined} onClick={() => updateFilters({ stage: stage.id, status: '' })}><span>{stage.label}</span><strong>{searching || error ? '—' : stageCounts.filter(record => stage.id === 'all' || record.stage === stage.id).length}</strong></button>)}
    </nav>
    <div className="toolbar grant-toolbar"><div className="search-box"><Search size={18}/><input aria-label="Search grants" placeholder="Search grants, IDs or organizations" value={filters.q} onChange={event => updateFilters({ q: event.target.value })}/></div>{(countries.length > 1 || filters.country) && <select aria-label="Grant country" value={filters.country} onChange={event => updateFilters({ country: event.target.value })}><option value="">All countries</option>{countries.map(country => <option key={country.code} value={country.code}>{country.name}</option>)}</select>}<select aria-label="Grant status" value={filters.status} onChange={event => updateFilters({ status: event.target.value })}><option value="">All statuses</option>{statuses.map(status => <option key={status}>{status}</option>)}</select><span className="result-count" aria-live="polite">{searching ? 'Finding grants…' : countLabel(list)}</span></div>
    <ErrorMessage error={error}/>
    <RecordGrid count={list.length} visibleCount={page.items.length} label="Grant register" busy={searching}>
      {page.items.map(record=>{const steps=grantSteps({application:record.application,project:record.project,reports:data.reports}),now=currentStep(steps),origin=recordOrigin(record.application,record.project);return <RecordCard key={record.id} step={{n:now,title:steps[now-1].short,states:steps.map(step=>step.state)}} source={origin.route==='external'?originLabel(origin):undefined} id={record.id} title={record.title} titleClass="grant-title" href={grantCaseHref(record)} reference={record.project?.sourceIds[0]||record.project?.id||record.application?.id} organization={data.organizations.find(item=>item.id===record.organizationId)?.name} country={countries.find(item=>item.code===record.countryCode)?.name||record.countryCode} status={record.status} amount={record.amount} currency={record.currency} amountKind={record.amountKind} updatedAt={record.updatedAt} summary={record.project?.summary||record.application?.summary} detail={record.project?`${record.project.theme} · Ends ${date(record.project.revisedEnd||record.project.plannedEnd)}`:data.calls.find(call=>call.id===record.application?.callId)?.title} progress={record.project?.activities.length?Math.round(record.project.activities.reduce((sum,activity)=>sum+activity.progress,0)/record.project.activities.length):undefined}/>;}) }
    </RecordGrid>
    {page.total > 25 && <nav className="grant-pagination" aria-label="Grant pages"><span aria-live="polite">{page.start}–{page.end} of {page.total}</span><div className="row"><Button variant="secondary" disabled={page.page === 1} onClick={() => updateFilters({ page: page.page - 1 })}>Previous</Button><Button variant="secondary" disabled={page.page === page.pages} onClick={() => updateFilters({ page: page.page + 1 })}>Next</Button></div></nav>}
    {!searching && !error && !list.length && <Empty title={mode === 'applications' ? (records.length ? 'No applications match' : 'No applications in this assignment') : records.length ? 'No grants match' : 'No grants in this assignment'} action={records.length > 0 && <Button variant="ghost" onClick={() => updateFilters({ q: '', stage: 'all', country: '', status: '' })}>Clear filters</Button>}/>}
  </div>;
}
