import { grantTotalUsd } from '../shared/finance';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import type { Bootstrap, Project } from '../shared/model';
import { can } from '../shared/policy';
import { seesIntegrations } from './integration-api';
import './workplan.css';
import { Portfolio, type PortfolioView } from './Portfolio';
import { Documents, Publishing, Setup, type SetupTab } from './Workspaces';
import { ProjectGeography } from './Geography';
import { Badge, Empty, PageTitle, SectionTitle, money } from './ui';
import './area-navigation.css';
import { CountryReference } from './CountryReference';

type AreaProps = {data:Bootstrap;refresh:()=>Promise<void>;search:string;scopeLabel?:string;scopeKind?:string;scopeCountryCodes?:string[];scopeProjectId?:string};
type ProgrammeView = PortfolioView | 'library' | Exclude<SetupTab,'calls'>;
const portfolioViews:PortfolioView[]=['overview','reports','finance','follow-up','calendar','quality'];
const manageViews:Exclude<SetupTab,'calls'>[]=['organizations','indicators','people','strategies'];
const programmeViews:ProgrammeView[]=[...portfolioViews,'library',...manageViews];

/** Local navigation changes the view, retaining the active workspace but not a stale record modal. */
function areaHref(path:string,search:string,view?:string,extra:Record<string,string>={}) {
  const params=new URLSearchParams(search), next=new URLSearchParams();
  const scope=params.get('scope');if(scope)next.set('scope',scope);
  if(view)next.set('view',view);
  for(const [key,value] of Object.entries(extra))if(value)next.set(key,value);
  return `${path}${next.size?'?'+next:''}`;
}
function LocalNavigation({label,items,selected,search,path}:{label:string;items:[string,string][];selected:string;search:string;path:string}) {
  return <nav className="area-navigation" aria-label={label}>{items.map(([id,title])=><a key={id} href={areaHref(path,search,id)} className={selected===id?'active':''} aria-current={selected===id?'page':undefined}>{title}</a>)}</nav>;
}

export function Programme({data,refresh,search,scopeLabel,scopeKind,scopeCountryCodes}:AreaProps) {
  const params=new URLSearchParams(search), requested=params.get('view')||'overview',isCalls=requested==='calls';
  const programmeAccess=can(data.account,'programme.read')||can(data.account,'programme.edit');
  const allowed=(view:string)=>view==='reports'?can(data.account,'report.read'):view==='library'?can(data.account,'file.read'):view==='finance'?programmeAccess&&can(data.account,'finance.read'):programmeAccess;
  const view:ProgrammeView=programmeViews.includes(requested as ProgrammeView)?requested as ProgrammeView:'overview';
  const category=manageViews.includes(view as Exclude<SetupTab,'calls'>)?'manage':view==='calendar'?'follow-up':view==='quality'?'overview':view;
  const navigation:[string,string][]=[['overview','Overview'],['reports','Reports'],['finance','Finance'],['follow-up','Follow-up'],['library','Library'],['organizations','Manage']];
  const visibleNavigation=navigation.filter(([id])=>allowed(id));
  const localSelected=category==='manage'?'organizations':category;
  const management=manageViews.includes(view as Exclude<SetupTab,'calls'>);
  const portfolioVisible=portfolioViews.includes(view as PortfolioView)&&view!=='overview';
  return <div className="area-workspace programme-area">
    <PageTitle eyebrow={isCalls?'Grants':scopeKind==='region'?`Programme · ${scopeCountryCodes?.length||new Set(data.projects.map(project=>project.countryCode)).size} countries`:'Programme'} title={isCalls?'Funding calls':scopeLabel||'Programme'} actions={isCalls?<a className="button secondary" href={areaHref('/core/grants/calls',search)}>Funding calls <ArrowUpRight size={16}/></a>:<>{category==='overview'&&programmeAccess&&<a className={`button ${view==='quality'?'secondary':'ghost'}`} aria-current={view==='quality'?'page':undefined} href={areaHref('/core/programme',search,'quality')}>Data quality</a>}{data.projects.length>0&&<a className="button secondary" href={areaHref('/core/grants',search)}>View grants <ArrowUpRight size={16}/></a>}</>}/>
    {!isCalls&&<LocalNavigation label="Programme navigation" path="/core/programme" search={search} items={visibleNavigation} selected={localSelected}/>}
    {category==='follow-up'&&programmeAccess&&<LocalNavigation label="Programme follow-up views" path="/core/programme" search={search} items={[["follow-up","Overdue"],["calendar","Calendar"]]} selected={view}/>}
    {management&&programmeAccess&&<LocalNavigation label="Programme management" path="/core/programme" search={search} items={[["organizations","Organizations"],["indicators","Indicators"],["people","People"],["strategies","Strategy"]]} selected={view}/>}
    {!allowed(view)?<Empty title="This view is not available in your assignment"/>:<>
      {!isCalls&&view==='overview'&&<ProgrammeOverview data={data} search={search} scopeKind={scopeKind}/>}
      {!isCalls&&view==='finance'&&seesIntegrations(data)&&<div className="step-next finance-feed-link"><div><strong>Finance feed and reconciliation</strong><span>Transactions arrive from Quantum through the daily feed and are matched to grants. Those that cannot be matched are resolved by the country team.</span></div><a className="button secondary" href={areaHref('/core/integrations',search,'feed')}>Open the finance feed <ArrowUpRight size={16}/></a></div>}
      <div className={portfolioVisible&&!isCalls?'area-pane':'area-pane-inactive'}><Portfolio data={data} refresh={refresh} view={portfolioViews.includes(view as PortfolioView)?view as PortfolioView:'overview'} search={search} active={portfolioVisible&&!isCalls} headless/></div>
      <div className={view==='library'&&!isCalls?'area-pane':'area-pane-inactive'}><Documents data={data} refresh={refresh} search={search} scopeCountryCodes={scopeCountryCodes} active={view==='library'&&!isCalls} headless/></div>
      {programmeAccess&&<div className={management||isCalls?'area-pane':'area-pane-inactive'}><Setup data={data} refresh={refresh} search={search} view={isCalls?'calls':management?view as SetupTab:'organizations'} scopeCountryCodes={scopeCountryCodes} active={management||isCalls} headless/></div>}
    </>}
  </div>;
}

function grantTotals(projects:Project[]) {
  const totals=new Map<string,number>();for(const project of projects)if(project.grantAmount!==null)totals.set(project.currency,(totals.get(project.currency)||0)+project.grantAmount);
  return [...totals].map(([currency,value])=>({currency,value}));
}
export function ProgrammeOverview({data,search,scopeKind}:{data:Bootstrap;search:string;scopeKind?:string}) {
  const projects=data.projects,totals=grantTotals(projects);
  const countries=[...new Set(projects.map(project=>project.countryCode))].map(code=>{
    const records=projects.filter(project=>project.countryCode===code);
    return {code,name:records[0].countryName,projects:records.length,active:records.filter(project=>project.status==='Active').length,totals:grantTotals(records)};
  }).sort((a,b)=>b.projects-a.projects||a.name.localeCompare(b.name));
  const country=scopeKind==='country'&&countries.length===1?countries[0]:null;
  const themes=[...new Set(projects.map(project=>project.theme))].map(theme=>({theme,count:projects.filter(project=>project.theme===theme).length})).sort((a,b)=>b.count-a.count);
  const latest=[...projects].sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt)).slice(0,5);
  return <div className="programme-overview">
    <div className="metric-strip programme-measures"><div><span>Grants</span><strong>{projects.length}</strong></div><div><span>Active</span><strong>{projects.filter(project=>project.status==='Active').length}</strong></div><div><span>Approved grants</span><div className="programme-currency-totals"><div><strong>{projects.length?money(grantTotalUsd(projects).usd,'USD'):'—'}</strong></div>{grantTotalUsd(projects).other.length>0&&<small>Includes {grantTotalUsd(projects).other.map(o=>money(o.value,o.currency)).join(' and ')} at the UN rate of exchange</small>}</div></div><div><span>Awaiting activity review</span><strong>{projects.reduce((count,project)=>count+project.activities.filter(activity=>activity.status==='Submitted').length,0)}</strong></div></div>
    {!projects.length?<Empty title="No projects in this workspace"/>:<>
      <div className="programme-comparison-layout">
        <section className="programme-country-summary"><SectionTitle title={country?country.name:'Country comparison'}/>
          {country?<div className="programme-country-outline"><ProjectGeography countryCode={country.code} countryName={country.name} location={{name:country.name,latitude:null,longitude:null,sensitive:false}}/></div>:<div className="table-wrap" tabIndex={0} role="region" aria-label="Programme country comparison"><table className="table"><thead><tr><th>Country</th><th>Projects</th><th>Active</th><th>Approved grants</th><th/></tr></thead><tbody>{countries.map(item=><tr key={item.code}><td><a className="programme-country-link" href={areaHref('/core/programme',search,'overview',{scope:`country:${item.code}`})}>{item.name}</a></td><td>{item.projects}</td><td>{item.active}</td><td>{item.totals.map(total=><span className="block" key={total.currency}>{money(total.value,total.currency)}</span>)}</td><td><a aria-label={`Open ${item.name} programme`} href={areaHref('/core/programme',search,'overview',{scope:`country:${item.code}`})}><ArrowUpRight size={17}/></a></td></tr>)}</tbody></table></div>}
        </section>
        <section className="programme-theme-summary"><SectionTitle title="Projects by theme"/><div className="bar-chart">{themes.map(item=><div className="bar-row" key={item.theme}><span>{item.theme||'Unspecified'}</span><div><i style={{width:`${100*item.count/Math.max(projects.length,1)}%`}}/></div><strong>{item.count}</strong></div>)}</div></section>
      </div>
      {country&&<CountryReference code={country.code}/>}
      <section className="programme-recent"><SectionTitle title="Recently updated" action={<a className="text-link" href={areaHref('/core/grants',search)}>View grants <ArrowRight size={16}/></a>}/><div className="programme-recent-list">{latest.map(project=><a className="programme-recent-row" href={`/core/projects/${encodeURIComponent(project.id)}${new URLSearchParams(search).get('scope')?'?'+new URLSearchParams({scope:new URLSearchParams(search).get('scope')!}):''}`} key={project.id}><span><strong>{project.title}</strong><small>{project.sourceIds[0]}{!country&&` · ${project.countryName}`}</small></span><Badge>{project.status}</Badge><ArrowUpRight size={17}/></a>)}</div></section>
    </>}
  </div>;
}

export function PublishingArea({data,refresh,search,scopeLabel,scopeCountryCodes,scopeProjectId}:AreaProps) {
  const view=new URLSearchParams(search).get('view')==='sources'?'sources':'editorial';
  const canRead=can(data.account,'content.read')||can(data.account,'content.edit');
  if(!canRead)return <Empty title="Publishing is not available in your assignment"/>;
  return <div className="area-workspace publishing-area"><PageTitle eyebrow={scopeLabel||'Communications'} title="Publishing"/>
    <LocalNavigation label="Publishing navigation" path="/core/publishing" search={search} items={[["editorial","Editorial"],["sources","Sources"]]} selected={view}/>
    <div className={view==='editorial'?'area-pane':'area-pane-inactive'}><Publishing data={data} refresh={refresh} search={search} scopeCountryCodes={scopeCountryCodes} scopeProjectId={scopeProjectId} active={view==='editorial'} headless/></div>
    <div className={view==='sources'?'area-pane':'area-pane-inactive'}><Documents data={data} refresh={refresh} search={search} scopeCountryCodes={scopeCountryCodes} active={view==='sources'} headless/></div>
  </div>;
}
