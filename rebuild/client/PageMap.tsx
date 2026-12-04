import { useMemo, useState } from 'react';
import { ArrowRight, ArrowUpRight, Search } from 'lucide-react';
import type { Bootstrap } from '../shared/model';
import { MAP_AREAS, MAP_LEVELS, MAP_ORDER, MAP_PAGES, MAP_USERS, mapHref, mapLevel, mapNote, type MapLevel, type MapUser, type MapUserId } from '../shared/page-map';
import { Button } from './ui';
import { withBase } from './base';

type Switch = (accountId: string, href: string) => Promise<void>;
const Level = ({ level, label = false }: { level: MapLevel; label?: boolean }) => <span className={`pm-level is-${level}`} title={MAP_LEVELS[level]}>{level}{label && <span>{MAP_LEVELS[level]}</span>}</span>;
const pageById = Object.fromEntries(MAP_PAGES.map(p => [p.id, p]));

/** Every page of the portal by user type. A page opens as the user type that uses it, so the map is also the way round the demonstration. */
export function PageMap({ data, onSwitch }: { data: Bootstrap; onSwitch: Switch }) {
  const mine = MAP_USERS.find(u => u.account === data.account.id)?.id;
  const [mode, setMode] = useState<'one' | 'all'>('all'), [userId, setUserId] = useState<MapUserId>(mine || 'nc'), [query, setQuery] = useState(''), [cell, setCell] = useState<[string, MapUserId]>(['home', mine || 'nc']);
  const picked = { page: pageById[cell[0]], user: MAP_USERS.find(u => u.id === cell[1])!, level: mapLevel(cell[0], cell[1]) };
  const user = MAP_USERS.find(u => u.id === userId)!, q = query.trim().toLowerCase(), matches = (id: string) => !q || `${pageById[id].name} ${pageById[id].what}`.toLowerCase().includes(q);
  const open = (u: MapUser, page: string) => { const href = mapHref(page, u.id); if (!href) return; if (!u.account) window.open(withBase(href), '_blank', 'noopener'); else void onSwitch(u.account, href); };
  const counts = useMemo(() => (Object.keys(MAP_LEVELS) as MapLevel[]).map(level => [level, MAP_PAGES.filter(p => mapLevel(p.id, userId) === level).length] as const).filter(([, n]) => n > 0), [userId]);
  const shownGroups = user.nav.map(([label, pages]) => [label, pages.filter(matches)] as const).filter(([, pages]) => pages.length);
  return <div className="pm">
    <div className="pm-bar">
      <div className="pm-mode" role="group" aria-label="Layout"><button type="button" aria-pressed={mode === 'all'} onClick={() => setMode('all')}>All user types</button><button type="button" aria-pressed={mode === 'one'} onClick={() => setMode('one')}>One user type</button></div>
      <ul className="pm-legend" aria-label="What each letter means">{(Object.keys(MAP_LEVELS) as MapLevel[]).map(level => <li key={level}><Level level={level}/>{MAP_LEVELS[level]}</li>)}</ul>
      <div className="search-box pm-find"><Search size={16}/><input aria-label="Find a page" placeholder="Find a page" value={query} onChange={e => setQuery(e.target.value)}/></div>
    </div>
    {mode === 'one' && <>
      <div className="pm-users" role="group" aria-label="User type">{MAP_USERS.map(u => <button type="button" key={u.id} className="sx-chip" aria-pressed={u.id === userId} onClick={() => setUserId(u.id)}>{u.name}{u.id === mine && <small> · you</small>}</button>)}</div>
      <div className="pm-layout">
        <aside className="pm-person" aria-label={user.name}>
          <h2>{user.name}{user.sub && <small>{user.sub}</small>}</h2>
          <dl><dt>Sees</dt><dd>{user.scope}</dd><dt>Home shows</dt><dd>{user.account ? mapNote('home', user.id) : 'No Home page: there is no account.'}</dd></dl>
          <ul className="pm-facts">{user.facts.map(fact => <li key={fact}>{fact}</li>)}</ul>
          <div className="pm-counts">{counts.map(([level, n]) => <span key={level}><Level level={level}/>{MAP_LEVELS[level]} {n}</span>)}</div>
          {user.account ? user.id === mine ? <p className="pm-you">You are signed in as this user type.</p> : <Button onClick={() => void onSwitch(user.account!, '/core/work')}>Sign in as {user.name}<ArrowRight size={16}/></Button> : <a className="button secondary" href="/updates" target="_blank" rel="noopener">Open the public pages<ArrowUpRight size={16}/></a>}
        </aside>
        <div className="pm-groups">{shownGroups.map(([label, pages]) => <section key={label} className="pm-group" aria-label={label}>
          <header><h3>{label}</h3><span>{pages.length} {pages.length === 1 ? 'page' : 'pages'}</span></header>
          <ul>{pages.map(id => { const page = pageById[id], level = mapLevel(id, user.id)!, href = mapHref(id, user.id); return <li key={id}>
            <Level level={level}/>
            <div className="pm-page"><strong>{page.name}</strong><small>{page.what}</small></div>
            <p><b>{MAP_LEVELS[level]}.</b> {mapNote(id, user.id)}</p>
            {href ? <button type="button" className="pm-open" onClick={() => open(user, id)} aria-label={`Open ${page.name} as ${user.name}`}>Open{user.account ? <ArrowRight size={15}/> : <ArrowUpRight size={15}/>}</button> : <span className="pm-open is-none">In the top bar</span>}
          </li>; })}</ul>
        </section>)}{!shownGroups.length && <p className="muted">No page of this user type matches.</p>}</div>
      </div>
    </>}
    {mode === 'all' && <>
      <div className="pm-detail" aria-live="polite">{picked.level ? <>
        <Level level={picked.level}/>
        <div><strong>{picked.page.name}<span> · {picked.user.name}</span></strong><p><b>{MAP_LEVELS[picked.level]}.</b> {mapNote(cell[0], cell[1])}</p></div>
        {mapHref(cell[0], cell[1]) ? <Button onClick={() => open(picked.user, cell[0])}>{picked.user.account ? `Open as ${picked.user.name}` : 'Open the page'}{picked.user.account ? <ArrowRight size={16}/> : <ArrowUpRight size={16}/>}</Button> : <span className="pm-open is-none">In the top bar</span>}
      </> : <p className="muted">Choose a letter to see what that user type does on the page.</p>}</div>
      <div className="table-wrap pm-matrix-wrap" role="region" aria-label="Pages by user type" tabIndex={0}><table className="pm-matrix">
        <thead><tr><th scope="col">Page</th>{MAP_USERS.map(u => <th scope="col" key={u.id} className={u.id === cell[1] ? 'is-col' : ''}><button type="button" onClick={() => { setUserId(u.id); setMode('one'); }} title={`Show ${u.name} alone`}>{u.name}{u.id === mine && <small>you</small>}</button></th>)}</tr></thead>
        {MAP_AREAS.map(([area, label]) => { const pages = MAP_PAGES.filter(p => p.area === area && matches(p.id)); return pages.length ? <tbody key={area}><tr className="pm-area-row"><th scope="rowgroup" colSpan={MAP_ORDER.length + 1}>{label}</th></tr>
          {pages.map(page => <tr key={page.id} className={page.id === cell[0] ? 'is-row' : ''}><th scope="row"><strong>{page.name}</strong><small>{page.what}</small></th>{MAP_USERS.map(u => { const level = mapLevel(page.id, u.id), on = page.id === cell[0] && u.id === cell[1]; return <td key={u.id} className={u.id === cell[1] ? 'is-col' : ''}>{level ? <button type="button" className="pm-cell" aria-pressed={on} onClick={() => setCell([page.id, u.id])} onDoubleClick={() => open(u, page.id)} title={`${u.name}: ${mapNote(page.id, u.id)}`} aria-label={`${page.name}, ${u.name}: ${MAP_LEVELS[level]}`}><Level level={level}/></button> : <span className="pm-none" aria-label="Not shown">·</span>}</td>; })}</tr>)}</tbody> : null; })}
      </table></div>
    </>}
    <p className="sx-foot">{mode === 'all' ? 'Choose a letter to read what that user type does there, then open the page as them. A column heading shows that user type alone. ' : ''}Pages inside a grant or an application open on a Kenyan sample record.</p>
  </div>;
}
