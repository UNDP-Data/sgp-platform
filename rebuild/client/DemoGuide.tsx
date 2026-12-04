import { ArrowRight, ArrowUpRight } from 'lucide-react';
import type { Bootstrap } from '../shared/model';
import { PLACEHOLDERS, WALKTHROUGHS } from '../shared/demo';
import { GMS_STEPS } from '../shared/gms';
import { seesIntegrations } from './integration-api';
import { ResetDemo } from './Integrations';
import { isPreview } from './preview';
import { Button, PageTitle } from './ui';
import { PageMap } from './PageMap';
import './area-navigation.css';
import './structure.css';
import './workplan.css';

const ACCENTS: Record<string, string> = { 'built-in': '#158C8A', external: '#B4423A', finance: '#B7791F', decision: '#3B4FB8', reporting: '#6B4E9B' };

/** The demonstration's own page: the page map, the scripted walkthroughs, and what stands in for the parts not yet connected. */
export function DemoGuide({ data, onSwitch, search = '' }: { data: Bootstrap; onSwitch: (accountId: string, href: string) => Promise<void>; search?: string }) {
  const requested = new URLSearchParams(search).get('view'), view = requested === 'walkthroughs' || requested === 'about' ? requested : 'map';
  const tabs = [['map', 'Page map'], ['walkthroughs', 'Walkthroughs'], ['about', 'About this demonstration']] as const;
  return <div className="demo-guide area-workspace">
    <PageTitle eyebrow="UNDP SGP Backend" title="Page map" actions={seesIntegrations(data) && <a className="button ghost" href="/core/integrations">Integrations <ArrowUpRight size={16}/></a>}><span className="area-lede">Every page of the portal and the user types that see it. Any page opens as the user type that uses it.</span></PageTitle>
    <nav className="area-navigation" aria-label="Page map sections">{tabs.map(([id, label]) => <a key={id} href={id === 'map' ? '/core/guide' : `/core/guide?view=${id}`} className={view === id ? 'active' : ''} aria-current={view === id ? 'page' : undefined}>{label}</a>)}</nav>
    {view === 'map' && <PageMap data={data} onSwitch={onSwitch}/>}
    {view === 'walkthroughs' && <><p className="lede">Six scripted paths through the grant workflow on sample data. Each step opens the right screen as the person who carries it out.</p>
      <div className="walkthroughs">{WALKTHROUGHS.map(walk => <article className="walkthrough" key={walk.id} style={{ ['--accent' as string]: ACCENTS[walk.id] }}>
        <span className="eyebrow">{walk.route}</span><h2>{walk.title}</h2><p>{walk.summary}</p>
        <ol>{walk.steps.map((step, index) => <li key={index}><strong>{step.action}</strong><small>{step.expect}</small><Button variant={data.account.id === step.account ? 'primary' : 'secondary'} onClick={() => void onSwitch(step.account, step.href)}>{data.account.id === step.account ? 'Open' : `Continue as ${step.who}`}<ArrowRight size={15}/></Button></li>)}</ol>
      </article>)}</div></>}
    {view === 'about' && isPreview() && <p className="lede">This preview runs in your browser. The service that the local build runs as a server works inside this page, so what you save stays in this browser and no one else sees it. It returns to the starting data when a new version is published, after a week, or when you reset it.</p>}
    {view === 'about' && <div className="guide-columns">
      <section><h2>What stands in for what</h2><div className="table-wrap"><table className="table placeholder-table"><thead><tr><th>Part</th><th>In this demonstration</th><th>In the SGP Backend</th></tr></thead><tbody>{PLACEHOLDERS.map(row => <tr key={row.part}><td>{row.part}</td><td>{isPreview() && row.part === 'Hosting and storage' ? 'The service and its record run in this browser' : row.here}</td><td>{row.real}</td></tr>)}</tbody></table></div>
        <p className="muted step-hint" style={{ marginTop: 14 }}>All people, organizations, grants and transactions are synthetic. The account menu has one sign-in for each user type.</p>
        <div style={{ marginTop: 18 }}><ResetDemo data={data}/></div></section>
      <section><h2>The seven steps</h2><ol className="guide-steps">{GMS_STEPS.map(step => <li key={step.n}><strong>{step.title}</strong><small>{step.doneBy}</small></li>)}</ol>
        <p className="muted step-hint" style={{ marginTop: 14 }}>Every grant page lists these steps down its left side.</p></section>
    </div>}
  </div>;
}
