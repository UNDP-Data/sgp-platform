import { useEffect, useState, useRef, type ReactNode } from 'react';
import { Languages as LanguagesIcon, ArrowUpRight, Bell, Search, Menu, X, Home, FolderOpen, BarChart3, Images, Send, Settings2, LifeBuoy, ChevronDown, ArrowRight, LogOut, Globe2, Waypoints, Compass } from 'lucide-react';
import type { Bootstrap } from '../shared/model';
import { activeAssignment, can } from '../shared/policy';
import { api, ApiError, setSessionToken, sessionToken } from './api';
import { Badge, Button, Empty, Modal, PageTitle, SectionTitle, SgpLogo, date, money } from './ui';
import {RecordGrid,RecordCard} from './RecordCards';
import { Dashboard } from './Dashboard';
import { transitionView, usePlatformMotion, useMotionPresence } from './motion';
import { rememberDashboardVisit } from './dashboard-preferences';
import { Grants } from './Grants';
import { Programme, PublishingArea } from './Programme';
import { workspaceScopes, defaultWorkspaceScope, scopeBootstrap, resolveWorkspaceScope } from './workspace-scope';
import './navigation-design.css';
import { ProjectWorkspace } from './ProjectWorkspace';
import { Applications } from './Applications';
import { Portfolio } from './Portfolio';
import { Documents, Administration, Help } from './Workspaces';
import { projectListFilters, projectListQuery, projectListUrl, rememberProjectList, rememberedProjectList, type ProjectListFilters } from './project-list-state';
import { Languages } from './Languages';
import { useProjectSearch } from './use-project-search';
import { Integrations } from './Integrations';
import { DemoGuide } from './DemoGuide';
import { seesIntegrations } from './integration-api';
import './workplan.css';
import { USER_TYPES, userTypeLabel } from '../shared/demo';
import { LANGUAGES, currentLanguage, languagesOffered, setLanguage, tx, type LanguageCode } from '../shared/i18n';
import { startTranslation } from './translate';
import { AREAS, Area, areaHeading, areaTabs, resolveArea, who } from './Areas';
import { Profile, Tasks } from './AccountPages';
import { appLocation, linkPath } from './base';
import { isPreview } from './preview';

type NavItem={id:string;label:string;path:string;icon:typeof Home};
function usePath(accountId?:string){
 const [url,set]=useState(()=>appLocation.pathname+appLocation.search);
 useEffect(()=>{
  const transitionKey=()=>{const query=new URLSearchParams(appLocation.search);return [appLocation.pathname,...['scope','view','tab','section'].map(key=>query.get(key)||'')].join('|');};
  let previousKey=transitionKey();
  const fn=()=>{const next=appLocation.pathname+appLocation.search,key=transitionKey();if(key===previousKey){set(next);return;}previousKey=key;transitionView(()=>set(next));};addEventListener('popstate',fn);
  const click=(e:MouseEvent)=>{
   const a=(e.target as HTMLElement).closest('a');
   if(!a||a.target||a.download||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
   const linked=linkPath(a);if(!linked.startsWith('/core/'))return;
   if(a.hash&&linked===appLocation.pathname&&a.search===appLocation.search)return;
   e.preventDefault();
   const target=new URL(linked+a.search+a.hash,appLocation.origin);const currentScope=new URLSearchParams(appLocation.search).get('scope');
   if(currentScope&&!target.searchParams.has('scope'))target.searchParams.set('scope',currentScope);
   const detail=/^\/core\/(projects|applications)\/[^/]+$/.test(target.pathname)||target.searchParams.has('asset')||target.searchParams.has('report')||target.searchParams.has('item');
   const currentDetail=/^\/core\/(projects|applications)\/[^/]+$/.test(appLocation.pathname);
   let href=target.pathname+target.search+target.hash;
   if(linked==='/core/projects'&&!a.search&&currentDetail)href=rememberedProjectList(accountId);
   const parentHref=detail?(currentDetail&&/^\/core\/(projects|applications)\/[^/]+$/.test(target.pathname)?history.state?.parentHref:appLocation.pathname+appLocation.search):undefined;
   history.pushState({parentHref},'',href);fn();window.scrollTo(0,0);
  };
  document.addEventListener('click',click);return()=>{removeEventListener('popstate',fn);document.removeEventListener('click',click);};
 },[accountId]);return url;
}
function savedScope(accountId:string){try{return localStorage.getItem(`sgp-workspace-scope:${accountId}`)||'';}catch{return '';}}
function parentLabel(href:string){return href.startsWith('/core/work')?'Home':href.startsWith('/core/tasks')?'Tasks':href.startsWith('/core/reporting')||href.startsWith('/core/portfolio')?'Reporting':href.startsWith('/core/finance')?'Finance':href.startsWith('/core/programme')?'Programme':href.startsWith('/core/library')||href.startsWith('/core/documents')?'Library':href.startsWith('/core/publishing')?'Publishing':href.startsWith('/core/projects')?'Awarded grants':href.startsWith('/core/applications')?'Applications':'Grants';}
export function App(){
 usePlatformMotion();
 const [data,setData]=useState<Bootstrap|null>(null),[error,setError]=useState(''),[menu,setMenu]=useState(false),[accountMenu,setAccountMenu]=useState(false),[notifications,setNotifications]=useState(false),[search,setSearch]=useState(false),[query,setQuery]=useState(''),[accountQuery,setAccountQuery]=useState(''),[scopeOpen,setScopeOpen]=useState(false),[scopeQuery,setScopeQuery]=useState(''),[scopeVersion,setScopeVersion]=useState(0);
 const accountPresence=useMotionPresence(accountMenu),notificationPresence=useMotionPresence(notifications),menuPresence=useMotionPresence(menu);
 const url=usePath(data?.account.id),path=url.split('?')[0];
 const accountRef=useRef<HTMLDivElement>(null),notificationRef=useRef<HTMLDivElement>(null),accountButton=useRef<HTMLButtonElement>(null),notificationButton=useRef<HTMLButtonElement>(null);
 useEffect(()=>{startTranslation(Boolean(data&&languagesOffered(data.account)));},[data?.account.id]);
 useEffect(()=>{if(!accountMenu&&!notifications)return;const active=accountMenu?accountRef:notificationRef;const trigger=accountMenu?accountButton:notificationButton;active.current?.querySelector<HTMLElement>('input,button,a')?.focus();const dismiss=(event:PointerEvent)=>{const target=event.target as Node;if(!active.current?.contains(target)&&!trigger.current?.contains(target)){setAccountMenu(false);setNotifications(false);}};const escape=(event:KeyboardEvent)=>{if(event.key==='Escape'){setAccountMenu(false);setNotifications(false);trigger.current?.focus();}};document.addEventListener('pointerdown',dismiss);document.addEventListener('keydown',escape);return()=>{document.removeEventListener('pointerdown',dismiss);document.removeEventListener('keydown',escape);};},[accountMenu,notifications]);
 async function refresh(){const d=await api<Bootstrap>('/bootstrap');setData(d);setError('');try{localStorage.setItem('sgp-core-account',d.account.id);}catch{}}
 async function switchAccount(id:string){try{const s=await api<{token:string}>('/session','POST',{accountId:id});setSessionToken(s.token);if(data&&data.account.id!==id){const next=new URL(appLocation.href);next.searchParams.delete('scope');history.replaceState({},'',next.pathname+next.search);dispatchEvent(new PopStateEvent('popstate'));}await refresh();setAccountMenu(false);}catch(e){setError((e as Error).message);}}
  // The demonstration has no passwords: a session is a choice of test account. When the stored session is no longer known to the server
 // (it was restarted or reset), a new one is opened for the same account so the person is not stopped at a sign-in screen.
 async function openSession(){const s=await api<any>('/session'),accounts:{id:string}[]=s.accounts||s;let last='';try{last=localStorage.getItem('sgp-core-account')||'';}catch{}await switchAccount((accounts.find(a=>a.id===last)||accounts[0]).id);}
 useEffect(()=>{(async()=>{try{if(!sessionToken())await openSession();else await refresh();}catch(e){if(e instanceof ApiError&&e.code==='SESSION_REQUIRED'){try{localStorage.removeItem('sgp-core-session');await openSession();}catch(again){setError((again as Error).message);}}else setError((e as Error).message);}})();},[]);
 async function continueAs(id:string,href:string){if(data?.account.id!==id){const s=await api<{token:string}>('/session','POST',{accountId:id});setSessionToken(s.token);await refresh();}history.pushState({},'',href);dispatchEvent(new PopStateEvent('popstate'));window.scrollTo(0,0);}
 useEffect(()=>{document.title='UNDP SGP Backend · demonstration';},[]);
 useEffect(()=>{setMenu(false);},[url]);
 useEffect(()=>{if(data)rememberDashboardVisit(data,url);},[url,data?.account.id]);
 useEffect(()=>{if(!data)return;const value=new URLSearchParams(url.split('?')[1]||'').get('scope');if(value&&resolveWorkspaceScope(data,value).id===value){try{localStorage.setItem(`sgp-workspace-scope:${data.account.id}`,value);}catch{}}},[url,data?.account.id]);
 useEffect(()=>{const key=(e:KeyboardEvent)=>{if((e.metaKey||e.ctrlKey)&&e.key==='k'){e.preventDefault();setSearch(v=>!v);}};addEventListener('keydown',key);return()=>removeEventListener('keydown',key);},[]);
 if(!data)return <div className="connection-screen"><div className="connection-logo"><SgpLogo white/></div><h1>SGP workspace</h1>{error?<><p>{isPreview()?error:error.includes('fetch')?'The demonstration server is not answering. Start it, then try again.':error}</p><Button onClick={()=>appLocation.reload()}>Try again</Button></>:<p>Opening your workspace…</p>}</div>;
 const roles=data.account.assignments.filter(a=>activeAssignment(a)).map(a=>a.role),has=(...r:string[])=>r.some(x=>roles.includes(x as any));
 const params=new URLSearchParams(url.includes('?')?url.slice(url.indexOf('?')):'');
 const requestedScope=params.get('scope')||savedScope(data.account.id)||defaultWorkspaceScope(data);
 const selectedContext=resolveWorkspaceScope(data,requestedScope);
 const detailId=decodeURIComponent(path.split('/')[3]||'');
 const detailRecord=path.startsWith('/core/projects/')?data.projects.find(p=>p.id===detailId):path.startsWith('/core/applications/')?data.applications.find(a=>a.id===detailId):undefined;
 const detailProject=path.startsWith('/core/projects/')?detailRecord?.id:detailRecord?.projectId;
 const outsideContext=detailRecord&&(!selectedContext.countryCodes.includes(detailRecord.countryCode)||selectedContext.kind==='project'&&detailProject!==selectedContext.projectId);
 const context=outsideContext?resolveWorkspaceScope(data,detailProject?`project:${detailProject}`:`country:${detailRecord.countryCode}`):selectedContext;
 const scoped=scopeBootstrap(data,context.id),scopeLabel=context.label==='My scope'?(can(data.account,'programme.read')?'Your programmes':can(data.account,'content.read')?'Editorial workspace':can(data.account,'application.review')&&!can(data.account,'application.edit')?'Your reviews':can(data.account,'project.read')?'Your grants':can(data.account,'system.read')?'System operations':'Your workspace'):context.label.replace(' · assigned records','');
 const scopes=workspaceScopes(data);
 const projectMode=context.kind==='project';
 const w=who(data),areaMatch=projectMode?null:resolveArea(path,path==='/core/setup'?new URLSearchParams({view:params.get('section')||params.get('view')||'organizations'}):params);
 const nav:NavItem[]=[{id:'home',label:'Home',path:'/core/work',icon:Home}];
 if(projectMode)nav.push({id:'grants',label:'Grant',path:`/core/projects/${context.projectId}`,icon:FolderOpen});
 else for(const area of AREAS){if(!areaTabs(area.id,data,w).length)continue;const single=area.id==='grants'&&w.grantee&&data.projects.length===1?`/core/projects/${data.projects[0].id}`:'';nav.push({id:area.id,label:areaHeading(area.id,w,data.projects.length).label,path:single||(area.id==='grants'?'/core/grants?view=grants':`/core/${area.id}`),icon:area.icon});}
 const activeId=areaMatch?areaMatch.area:/^\/core\/projects(\/|$)/.test(path)?'grants':/^\/core\/applications(\/|$)/.test(path)?(detailProject?'grants':'applications'):path==='/core/portfolio'?'reporting':path==='/core/setup'?'programme':path==='/core/documents'||path==='/core/publishing'?'library':path==='/core/work'||path==='/core/tasks'?'home':path==='/core/integrations'?'integrations':path==='/core/guide'?'guide':path==='/core/admin'?'admin':path==='/core/operations'?'operations':path==='/core/profile'?'profile':path==='/core/languages'?'languages':'help';
 const active=nav.find(n=>n.id===activeId)?.label||({integrations:'Integrations',guide:'Page map',admin:'Access',operations:'System',profile:'Profile',languages:'Languages',help:'Help',grants:'Grants',applications:'Applications',reporting:'Reporting',programme:'Programme',library:'Library'} as Record<string,string>)[activeId]||'Home';
 function chooseScope(id:string){
  const origin=new URL(appLocation.href);if(!origin.searchParams.has('scope'))origin.searchParams.set('scope',selectedContext.id);
  const originHref=history.state?.parentHref||origin.pathname+origin.search;
  try{localStorage.setItem(`sgp-workspace-scope:${data!.account.id}`,id);}catch{}
  const next=new URL(appLocation.href);next.searchParams.set('scope',id);next.searchParams.delete('country');next.searchParams.delete('report');next.searchParams.delete('item');next.searchParams.delete('asset');
  if(/^\/core\/(projects|applications)\/[^/]+$/.test(next.pathname)){next.pathname='/core/grants';for(const key of ['tab','section','activity'])next.searchParams.delete(key);}
  const selected=resolveWorkspaceScope(data!,id);
  if(selected.kind==='project'&&path!=='/core/work'){next.pathname=`/core/projects/${selected.projectId}`;next.searchParams.delete('view');}
  history.pushState(selected.kind==='project'?{parentHref:originHref}:{},'',next.pathname+next.search);dispatchEvent(new PopStateEvent('popstate'));setScopeOpen(false);setScopeQuery('');setScopeVersion(scopeVersion+1);
 }
 const returnHref=typeof history.state?.parentHref==='string'&&history.state.parentHref.startsWith('/core/')?history.state.parentHref:'/core/grants?view=grants';
 const backLabel=parentLabel(returnHref);
 let content:ReactNode;const projectId=path.match(/^\/core\/projects\/([^/]+)$/)?.[1];const project=data.projects.find(p=>p.id===decodeURIComponent(projectId||''));
 const queryString=url.includes('?')?url.slice(url.indexOf('?')):'';
 const key=`${data.account.id}:${context.id}`;
 if(projectId)content=project?<ProjectWorkspace key={`${data.account.id}:${project.id}`} project={project} data={data} refresh={refresh} backHref={returnHref} backLabel={backLabel}/>:<Empty title="Project unavailable" description="This record is not available in your current assignment." action={<a href="/core/grants">Back to grants</a>}/>;
 else if(areaMatch)content=<Area key={`${key}:${areaMatch.area}`} area={areaMatch.area} view={areaMatch.view} data={scoped} refresh={refresh} search={queryString} scopeLabel={scopeLabel} scopeKind={context.kind} scopeCountryCodes={context.countryCodes} scopeProjectId={context.projectId}/>;
 else if(path==='/core/grants')content=<Grants key={key} data={scoped} refresh={refresh} search={queryString}/>;
 else if(path==='/core/tasks')content=<Tasks key={key} data={scoped}/>;
 else if(path==='/core/languages')content=<Languages key={data.account.id} data={data}/>;
 else if(path==='/core/profile')content=<Profile key={data.account.id} data={data} refresh={refresh}/>;
 else if(path==='/core/projects')content=<Projects key={key} data={scoped} refresh={refresh} search={queryString}/>;
 else if(path.startsWith('/core/applications'))content=<Applications key={`${data.account.id}:${path.split('/')[3]||context.id}`} data={path.split('/')[3]?data:scoped} refresh={refresh} applicationId={path.split('/')[3]} backHref={typeof history.state?.parentHref==='string'?returnHref:'/core/applications'} backLabel={typeof history.state?.parentHref==='string'?backLabel:'Applications'}/>;
 else if(path==='/core/programme')content=<Programme key={key} data={scoped} refresh={refresh} search={queryString} scopeLabel={scopeLabel} scopeKind={context.kind} scopeCountryCodes={context.countryCodes}/>;
 else if(path==='/core/portfolio')content=<Portfolio key={key} data={scoped} refresh={refresh}/>;
 else if(path==='/core/documents')content=<><a className="back-link" href={returnHref}><ArrowRight size={15}/>{backLabel}</a><Documents key={key} data={scoped} refresh={refresh} search={queryString}/></>;
 else if(path==='/core/publishing')content=<PublishingArea key={key} data={scoped} refresh={refresh} search={queryString} scopeLabel={scopeLabel} scopeCountryCodes={context.countryCodes} scopeProjectId={context.projectId}/>;
 else if(path==='/core/setup')content=<Programme key={key} data={scoped} refresh={refresh} search={`?${new URLSearchParams({...Object.fromEntries(params),view:params.get('section')||params.get('view')||'organizations'})}`} scopeLabel={scopeLabel} scopeKind={context.kind} scopeCountryCodes={context.countryCodes}/>;
 else if(path==='/core/admin'||path==='/core/operations')content=<Administration key={data.account.id} data={data} refresh={refresh} technical={path==='/core/operations'}/>;
 else if(path==='/core/help')content=<Help key={data.account.id} data={data} refresh={refresh}/>;
 else if(path==='/core/integrations')content=<Integrations key={data.account.id} data={data} refresh={refresh} search={queryString}/>;
 else if(path==='/core/guide')content=<DemoGuide data={data} onSwitch={continueAs} search={url.split('?')[1]||''}/>;
 else if(path==='/core/work')content=<Dashboard key={key} data={scoped} scopeLabel={scopeLabel} scope={context} scopes={scopes} onScopeChange={chooseScope}/>;
 else content=<Empty title="This workspace has moved" action={<a href="/core/grants">Open grants</a>}/>;
 // What the signed-in account covers, in the words the Profile page uses. The role names the system keeps (programme editor and so on) stay out of the menu.
 const accountScope=[...new Set(data.account.assignments.filter(a=>a.active).map(a=>{const scope=a.scope,country=(code:string)=>data.projects.find(p=>p.countryCode===code)?.countryName||code;return scope.projectIds?.length?`${scope.projectIds.length} assigned ${scope.projectIds.length===1?'grant':'grants'}`:scope.organizationIds?.length?'Your organisation’s records':scope.countryCodes?.length?scope.countryCodes.length>3?`${scope.countryCodes.length} countries`:scope.countryCodes.map(country).join(', '):scope.systemId?'The system itself':'All countries';}))].join(' · ');
 return <div className="core-app"><a className="skip-link" href="#main-content">Skip to content</a><aside className={`sidebar ${menu?'open':''}`}><a className="brand" href="/core/work"><SgpLogo white/></a><button className="mobile-close icon-button" aria-label="Close navigation" onClick={()=>setMenu(false)}><X/></button><div className="scope workspace-context"><button aria-label={`Change workspace scope, ${scopeLabel}`} onClick={()=>setScopeOpen(true)}><span className="scope-kind">{context.kind==='project'?'Grant workspace':context.kind==='country'?'Country programme':context.kind==='region'?'Regional view':'Workspace'}</span><strong><Globe2 size={15}/><span>{scopeLabel}</span><ChevronDown size={14}/></strong></button></div><nav aria-label="Main navigation">{nav.map(n=><a key={n.id} href={n.path} className={activeId===n.id?'active':''} aria-current={activeId===n.id?'page':undefined}><n.icon size={18}/>{tx(n.label)}</a>)}</nav><nav className="sidebar-extra" aria-label="Demonstration"><span className="sidebar-label">Demonstration</span>{seesIntegrations(data)&&<a href="/core/integrations" className={activeId==='integrations'?'active':''} aria-current={activeId==='integrations'?'page':undefined}><Waypoints size={18}/>Integrations</a>}<a href="/core/guide" className={activeId==='guide'?'active':''} aria-current={activeId==='guide'?'page':undefined}><Compass size={18}/>Page map</a></nav><div className="sidebar-bottom">{has('programme-administrator')&&<a href="/core/admin" className={activeId==='admin'?'active':''}><Settings2 size={18}/>Access</a>}{has('it-administrator')&&<a href="/core/operations" className={activeId==='operations'?'active':''}><Settings2 size={18}/>System</a>}{(has('programme-administrator')||has('it-administrator'))&&<a href="/core/languages" className={activeId==='languages'?'active':''}><LanguagesIcon size={18}/>Languages</a>}<a href={`/core/help?context=${encodeURIComponent(url)}`}><LifeBuoy size={18}/>{tx('Help & resources')}</a><div className="programme-mark">UNDP <span>GEF Small Grants Programme</span></div></div></aside>{menuPresence.mounted&&<button {...menuPresence.props} className="nav-scrim" aria-label="Close navigation" onClick={()=>setMenu(false)}/>}
 <div className="main-shell"><header className="topbar"><div className="row"><button className="mobile-menu icon-button" aria-label="Open navigation" onClick={()=>setMenu(true)}><Menu/></button><span className="breadcrumb"><span className="breadcrumb-scope">{scopeLabel}</span><span>/</span>{active}</span></div><div className="topbar-actions"><button className="search-trigger" aria-label="Search workspace" onClick={()=>setSearch(true)}><Search size={17}/><span>Search workspace</span><kbd>⌘ K</kbd></button><button ref={notificationButton} className="icon-button notification-button" aria-label="Notifications" aria-expanded={notifications} aria-controls="notifications-popover" onClick={()=>{setAccountMenu(false);setNotifications(!notifications);}}><Bell size={19}/>{data.notifications.some(n=>!n.read)&&<i/>}</button>{languagesOffered(data.account)&&<select className="language-select" aria-label="Interface language" value={currentLanguage()} onChange={e=>{setLanguage(e.target.value as LanguageCode);appLocation.reload();}}>{LANGUAGES.map(l=><option key={l.code} value={l.code}>{l.name}</option>)}</select>}<button ref={accountButton} className="account-trigger" aria-label={`Switch account, ${userTypeLabel(data.account.id,data.account.name)}`} onClick={()=>{setNotifications(false);setAccountMenu(!accountMenu);}} aria-expanded={accountMenu} aria-controls="account-popover"><span>{userTypeLabel(data.account.id,data.account.name)}</span><ChevronDown size={14}/></button></div></header>
 {accountPresence.mounted&&<div {...accountPresence.props} id="account-popover" ref={accountRef} className="account-popover" role="region" aria-label="Account switcher"><strong>{userTypeLabel(data.account.id,data.account.name)}</strong><span className="muted">{accountScope}</span><a className="popover-link" href="/core/profile">Profile and preferences</a><div className="popover-divider"/>{USER_TYPES.filter(t=>data.accounts.some(a=>a.id===t.account)).map(t=><button key={t.account} onClick={()=>switchAccount(t.account)} className={t.account===data.account.id?'selected':''}><span>{t.label}<small>{t.detail}</small></span></button>)}<button onClick={()=>{const leave=()=>{localStorage.removeItem('sgp-core-session');appLocation.href='/';};api('/session','DELETE').then(leave,leave);}}><LogOut size={16}/>Sign out</button></div>}
 {notificationPresence.mounted&&<div {...notificationPresence.props} id="notifications-popover" ref={notificationRef} className="notifications-popover" role="region" aria-label="Notifications"><SectionTitle title="Notifications" action={<button className="icon-button" aria-label="Close notifications" onClick={()=>setNotifications(false)}><X size={16}/></button>}/>{data.notifications.length?data.notifications.map(n=><a key={n.id} href={n.href} className="notification-row" onClick={()=>{api(`/notifications/${n.id}`,'PATCH',{read:true}).then(refresh);setNotifications(false);}}><strong>{n.title}</strong><small>{n.detail}</small></a>):<p className="muted">No new notifications.</p>}</div>}
 <main id="main-content" className="main-content" data-page={active} tabIndex={-1}>{error&&<div className="inline-error" role="alert">{error}</div>}{content}</main></div>
 {search&&<Modal title="Search workspace" onClose={()=>setSearch(false)} wide><div className="search-box"><Search size={18}/><input autoFocus aria-label="Search workspace" placeholder="Pages, grants, organisations, files, reports…" value={query} onChange={e=>setQuery(e.target.value)}/></div><div className="search-results"><WorkspaceSearch data={scoped} query={query} onClose={()=>setSearch(false)}/></div></Modal>}
 {scopeOpen&&<Modal title="Workspace scope" onClose={()=>{setScopeOpen(false);setScopeQuery('');}}><div className="scope-picker"><div className="search-box"><Search size={17}/><input autoFocus aria-label="Find a scope" placeholder="Region, country or grant" value={scopeQuery} onChange={e=>setScopeQuery(e.target.value)}/></div>{(['all','region','country','project'] as const).map(kind=>{const choices=scopes.filter(s=>s.kind===kind&&s.label.toLowerCase().includes(scopeQuery.toLowerCase()));return choices.length>0&&<section key={kind}><h2>{kind==='all'?'My scope':kind==='region'?'Regions':kind==='country'?'Countries':'Grants'}</h2>{choices.slice(0,kind==='project'?10:250).map(s=><button key={s.id} aria-pressed={context.id===s.id} onClick={()=>chooseScope(s.id)}><span>{s.label}</span>{context.id===s.id?<span className="scope-selected">Current</span>:<ArrowRight size={16}/>}</button>)}{kind==='project'&&choices.length>10&&<p className="muted">Search to find another grant.</p>}</section>;})}</div></Modal>}
 </div>;
}
function Projects({data,refresh,search}:{data:Bootstrap;refresh:()=>Promise<void>;search:string}){
 const {q,country,status}=projectListFilters(search);
 const [create,setCreate]=useState(()=>new URLSearchParams(search).get('create')==='1'),[err,setErr]=useState(''),[createCountry,setCreateCountry]=useState(()=>data.organizations.find(o=>!o.mergedInto&&can(data.account,'project.create',o))?.countryCode||'');
 const {projects:list,error:searchError,loading}=useProjectSearch(data,projectListQuery({q,country,status}));
 useEffect(()=>rememberProjectList(data.account.id,search),[data.account.id,search]);
 function updateFilters(patch:Partial<ProjectListFilters>){const next={q,country,status,...patch};const scope=new URLSearchParams(search).get('scope');const href=projectListUrl(next)+(scope?`${projectListQuery(next)?'&':'?'}scope=${encodeURIComponent(scope)}`:'');rememberProjectList(data.account.id,projectListQuery(next));history.replaceState(history.state,'',href);dispatchEvent(new PopStateEvent('popstate'));}
 const creationOrganizations=data.organizations.filter(o=>!o.mergedInto&&can(data.account,'project.create',o));
 const canCreate=creationOrganizations.length>0;
 function closeCreate(){setCreate(false);const next=new URL(appLocation.href);next.searchParams.delete('create');history.replaceState(history.state,'',next.pathname+next.search);dispatchEvent(new PopStateEvent('popstate'));}
 const grants=list.reduce<Record<string,number>>((out,p)=>{if(p.grantAmount!=null)out[p.currency]=(out[p.currency]||0)+p.grantAmount;return out;},{});
 const countries=[...new Map(list.map(p=>[p.countryCode,p.countryName])).entries()].map(([code,name])=>({code,name,count:list.filter(p=>p.countryCode===code).length})).sort((a,b)=>b.count-a.count);
 async function save(e:React.FormEvent<HTMLFormElement>){e.preventDefault();const f=Object.fromEntries(new FormData(e.currentTarget));try{const r=await api<any>('/projects','POST',{...f,grantAmount:f.grantAmount===''?null:Number(f.grantAmount),currency:'USD'});await refresh();setCreate(false);if(r.id)appLocation.href=`/core/projects/${r.id}`;}catch(e){setErr((e as Error).message);}}
 return <><PageTitle eyebrow="Grants" title="Awarded grants" actions={canCreate&&<Button onClick={()=>{setCreateCountry(creationOrganizations[0]?.countryCode||'');setErr('');setCreate(true);}}>New project <span>+</span></Button>}><a className="text-link" href="/core/grants">All grant stages <ArrowRight size={15}/></a></PageTitle><div className="project-register-summary"><div className="register-measures"><div><small>Active projects</small><strong>{list.filter(p=>p.status==='Active').length}</strong></div>{Object.entries(grants).map(([currency,value])=><div key={currency}><small>Recorded grants · {currency}</small><strong>{money(value,currency)}</strong></div>)}</div><div className="register-countries">{countries.slice(0,5).map(c=><div className="register-country" key={c.code}><span>{c.name}</span><i aria-hidden="true"><span style={{width:`${100*c.count/Math.max(1,list.length)}%`}}/></i><strong>{c.count}</strong></div>)}</div></div><div className="toolbar"><div className="search-box"><Search size={18}/><input aria-label="Search projects" placeholder="Search projects, IDs or organizations" value={q} onChange={e=>updateFilters({q:e.target.value})}/></div><select aria-label="Country filter" value={country} onChange={e=>updateFilters({country:e.target.value})}><option value="">All countries</option>{[...new Map(data.projects.map(p=>[p.countryCode,p.countryName])).entries()].map(([code,n])=><option value={code} key={code}>{n}</option>)}</select><select aria-label="Status filter" value={status} onChange={e=>updateFilters({status:e.target.value})}><option value="">All statuses</option>{['Active','Starting','On hold','Closing','Closed'].map(s=><option key={s}>{s}</option>)}</select><span className="result-count" aria-live="polite">{loading?'Finding projects…':`${list.length} results`}</span></div>{searchError&&<p className="inline-error" role="alert">{searchError}</p>}<div><RecordGrid count={list.length} label="Awarded grants" className="project-table">{list.map(p=><RecordCard key={p.id} id={`project:${p.id}`} title={p.title} titleClass="project-name" href={`/core/projects/${p.id}`} reference={p.sourceIds[0]} organization={data.organizations.find(o=>o.id===p.organizationId)?.name} country={p.countryName} status={p.status} amount={p.grantAmount} currency={p.currency} amountKind="Approved" updatedAt={p.updatedAt} summary={p.summary} detail={`${p.theme} · Ends ${date(p.revisedEnd||p.plannedEnd)}`} progress={p.activities.length?Math.round(p.activities.reduce((sum,a)=>sum+a.progress,0)/p.activities.length):undefined}/>)}</RecordGrid>{!loading&&!searchError&&!list.length&&<Empty title="No projects match" action={<Button variant="ghost" onClick={()=>updateFilters({q:'',country:'',status:''})}>Clear filters</Button>}/>}</div>{create&&<Modal title="Create a project" onClose={closeCreate}><form className="stack" onSubmit={save}><label className="field">Project title<input name="title" required/></label><div className="field-grid"><label className="field">Country<select name="countryCode" value={createCountry} onChange={e=>setCreateCountry(e.target.value)}>{[...new Set(creationOrganizations.map(o=>o.countryCode))].map(c=><option value={c} key={c}>{data.projects.find(p=>p.countryCode===c)?.countryName||c}</option>)}</select></label><label className="field">Organization<select name="organizationId" required>{creationOrganizations.filter(o=>o.countryCode===createCountry).map(o=><option value={o.id} key={o.id}>{o.name}</option>)}</select></label></div><label className="field">Source / agreement ID<input name="sourceId"/></label><label className="field">Approved grant (USD)<input name="grantAmount" type="number" min="0"/></label><div className="field-grid"><label className="field">Start date<input name="plannedStart" type="date" required/></label><label className="field">End date<input name="plannedEnd" type="date" required/></label></div>{err&&<p className="error">{err}</p>}<div className="modal-actions"><Button variant="secondary" type="button" onClick={closeCreate}>Cancel</Button><Button>Create project</Button></div></form></Modal>}</>;
}

function WorkspaceSearch({data,query,onClose}:{data:Bootstrap;query:string;onClose:()=>void}){
 const {projects,error,loading}=useProjectSearch(data,new URLSearchParams({q:query}).toString());
 const match=(text:string)=>text.toLowerCase().includes(query.toLowerCase());
 const applications=data.applications.filter(a=>match(`${a.title} ${a.id} ${data.organizations.find(o=>o.id===a.organizationId)?.name||''}`));
 const matchedProjects=[...projects];for(const a of applications){const p=data.projects.find(p=>p.id===a.projectId&&p.applicationId===a.id);if(p&&!matchedProjects.some(x=>x.id===p.id))matchedProjects.push(p);}
 const w=who(data),pages=[...AREAS.flatMap(area=>areaTabs(area.id,data,w).map(([id,label],i)=>({id:`page:${area.id}:${id}`,title:label,detail:area.label,href:`/core/${area.id}${i||area.id==='grants'?`?view=${id}`:''}`}))),{id:'page:tasks',title:'Tasks',detail:'Home',href:'/core/tasks'},{id:'page:profile',title:'Profile and preferences',detail:'Account',href:'/core/profile'},{id:'page:help',title:'Help and resources',detail:'Help',href:'/core/help'}];
 const programme=areaTabs('programme',data,w).map(t=>t[0]);const typed=query.trim().length>0;
 const groups=[
  {label:'Pages',icon:Compass,rows:typed?pages.filter(p=>match(`${p.title} ${p.detail}`)):[]},
  {label:'Grants',icon:FolderOpen,rows:[...matchedProjects.map(p=>({id:p.id,title:p.title,detail:`${p.sourceIds[0]||p.id} · ${p.countryName}`,href:`/core/projects/${p.id}`})),...applications.filter(a=>!data.projects.some(p=>p.id===a.projectId&&p.applicationId===a.id)).map(a=>({id:a.id,title:a.title,detail:`${a.status} · ${a.countryCode}`,href:`/core/applications/${a.id}`}))]},
  {label:'Files',icon:Images,rows:data.assets.filter(a=>match(`${a.name} ${a.description} ${a.tags.join(' ')}`)).map(a=>({id:a.id,title:a.name,detail:`${a.kind} · ${a.countryCode}`,href:`/core/documents?asset=${encodeURIComponent(a.id)}`}))},
  {label:'Reports',icon:BarChart3,rows:data.reports.filter(r=>match(`${r.title} ${r.kind}`)).map(r=>({id:r.id,title:r.title,detail:`${r.kind} · ${r.status}`,href:`/core/programme?view=reports&report=${encodeURIComponent(r.id)}`}))},
  {label:'Organisations',icon:Globe2,rows:typed&&programme.includes('organizations')?data.organizations.filter(o=>!o.mergedInto&&match(`${o.name} ${o.acronym||''} ${o.aliases.join(' ')} ${o.registrationId}`)).map(o=>({id:o.id,title:o.name,detail:`${o.type} · ${o.countryCode}`,href:`/core/programme?view=organizations&q=${encodeURIComponent(o.name)}`})):[]},
  {label:'People',icon:Waypoints,rows:typed&&programme.includes('people')?data.people.filter(p=>match(`${p.name} ${p.title} ${p.organization}`)).map(p=>({id:p.id,title:p.name,detail:[p.title,p.organization].filter(Boolean).join(' · '),href:`/core/programme?view=people&q=${encodeURIComponent(p.name)}`})):[]},
  {label:'Publications',icon:Send,rows:data.publications.filter(p=>match(`${p.title} ${p.summary} ${p.kind}`)).map(p=>({id:p.id,title:p.title,detail:`${p.kind} · ${p.status}`,href:`/core/publishing?item=${encodeURIComponent(p.id)}`}))}
 ];
 return <>{error&&<p role="alert">{error}</p>}{loading&&<p className="muted" role="status">Searching…</p>}{groups.filter(g=>g.rows.length).map(g=><section key={g.label} className="workspace-search-section"><h2>{g.label} · {g.rows.length}</h2>{g.rows.slice(0,8).map(r=><a key={r.id} href={r.href} onClick={onClose}><g.icon size={19}/><div><strong>{r.title}</strong><small>{r.detail}</small></div><ArrowUpRight size={17}/></a>)}</section>)}{!loading&&!groups.some(g=>g.rows.length)&&<p className="muted">No matches in this workspace.</p>}</>;
}
