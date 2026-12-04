import { useEffect } from 'react';
import { AssistantDock } from './components/Assistant';
import { Shell } from './components/Shell';
import { AssistantProvider } from './contexts/AssistantContext';
import { useBrowserLocation } from './hooks/useBrowserLocation';
import { usePreviewSession } from './hooks/usePreviewSession';
import { HomePage, FundingPage, PortfolioPage, KnowledgePage, StoriesPage, CommunityPage, HelpPage, SearchPage, UtilityPage, NotFoundPage } from './Pages';

/** Retained public KLP. Operational routes and role sessions are owned exclusively by Core. */
export function App(){
 const location=useBrowserLocation();const {saved,toggleSaved}=usePreviewSession();
 const core=()=>window.location.assign(`${import.meta.env.BASE_URL}core/work`);
 const path=location.path;
 useEffect(()=>{if(path.startsWith('/core')||path.startsWith('/workspace')||path.startsWith('/platform-admin'))core();},[path]);
 let page;
 if(path==='/'||path==='/klp')page=<HomePage role="public" savedCount={saved.length}/>;
 else if(path.startsWith('/funding'))page=<FundingPage path={path} role="public"/>;
 else if(path==='/portfolio')page=<PortfolioPage path={path}/>;
 else if(path.startsWith('/knowledge'))page=<KnowledgePage path={path} saved={saved} toggleSaved={toggleSaved}/>;
 else if(path.startsWith('/stories'))page=<StoriesPage path={path}/>;
 else if(path.startsWith('/community'))page=<CommunityPage path={path}/>;
 else if(path.startsWith('/help'))page=<HelpPage path={path}/>;
 else if(path==='/search')page=<SearchPage/>;
 else if(['/privacy','/accessibility','/prototype-notice'].includes(path))page=<UtilityPage path={path}/>;
 else page=<NotFoundPage/>;
 return <AssistantProvider role="public" active={path==='/knowledge/studio'}><Shell path={path} role="public" onRoleChange={core}>{page}</Shell><AssistantDock/></AssistantProvider>;
}
