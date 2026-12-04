import { transitionView, usePlatformMotion } from './motion';
import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowUpRight, Search } from 'lucide-react';
import { PublicationArticle, publicationMediaPath, type PublicationArticleContent } from './PublicationArticle';
import { safePublicationHref } from './newsletter';
import { date, SgpLogo } from './ui';
import './workspace-design.css';
import { appLocation } from './base';
import { isPreview } from './preview';

type PublicItem = PublicationArticleContent & { id: string };
const requestedItem = () => new URLSearchParams(appLocation.search).get('item') || '';

/** A published picture. The static preview has no server to point an image at, so there it is fetched and shown from memory. */
function PublicImage({ path }: { path: string }) {
  const [source, setSource] = useState(isPreview() ? '' : path);
  useEffect(() => { if (!isPreview()) { setSource(path); return; } let url = '', gone = false; fetch(path).then(response => response.ok ? response.blob() : Promise.reject(new Error('Unavailable'))).then(blob => { if (gone) return; url = URL.createObjectURL(blob); setSource(url); }).catch(() => undefined); return () => { gone = true; if (url) URL.revokeObjectURL(url); }; }, [path]);
  return source ? <img className="public-update-image" src={source} alt="" loading="lazy"/> : null;
}

export function PublicUpdates() {
  usePlatformMotion();
  const [items, setItems] = useState<PublicItem[]>([]), [selectedId, setSelectedId] = useState(requestedItem), [error, setError] = useState(''), [loading, setLoading] = useState(true);
  const [query, setQuery] = useState(''), [topic, setTopic] = useState(''), [kind, setKind] = useState(''), [order, setOrder] = useState('featured');
  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/core/public/publications', { signal: controller.signal }).then(response => { if (!response.ok) throw Error('Published updates are unavailable.'); return response.json(); })
      .then(setItems).catch(error => { if (!controller.signal.aborted) setError(error.message); }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, []);
  useEffect(() => { const onPop = () => transitionView(()=>setSelectedId(requestedItem())); window.addEventListener('popstate', onPop); return () => window.removeEventListener('popstate', onPop); }, []);
  function select(id: string) {
    const url = new URL(appLocation.href); if (id) url.searchParams.set('item', id); else url.searchParams.delete('item');
    history.pushState(null, '', url);
    transitionView(()=>{setSelectedId(id); window.scrollTo(0,0);});
  }
  const selected = items.find(item => item.id === selectedId);
  const visible = items.filter(item => (!kind || item.kind === kind) && (!topic || item.tags?.includes(topic)) && `${item.title} ${item.summary} ${item.sourceLabel || ''} ${(item.tags || []).join(' ')}`.toLowerCase().includes(query.toLowerCase())).sort((a, b) => order === 'oldest' ? a.publishedAt.localeCompare(b.publishedAt) : order === 'newest' ? b.publishedAt.localeCompare(a.publishedAt) : Number(!!b.featured) - Number(!!a.featured) || b.publishedAt.localeCompare(a.publishedAt));
  const card = (item: PublicItem) => {const image = item.assets.find(asset => (/^image\/(png|jpeg|gif|webp)$/.test(asset.mime || '') || !asset.mime && /\.(png|jpe?g|gif|webp)$/i.test(asset.name))); return <>{image && <PublicImage path={publicationMediaPath(image,'public')}/>}<div className="public-update-copy"><span className="eyebrow">{item.kind}{item.sourceLabel ? ` · ${item.sourceLabel}` : ''}{item.keyResource ? ' · Key resource' : ''}</span><h2>{item.title}</h2><p>{item.summary}</p><div><small>{date(item.publishedAt)}</small><ArrowUpRight size={19}/></div></div></>;};
  return <div className="public-updates public-redesign"><header><a className="brand" href="/updates"><SgpLogo/></a><a href="/updates">Updates <ArrowUpRight size={15}/></a></header><main>
    {selectedId ? <><button className="text-link" onClick={() => select('')}><ArrowLeft size={16}/>All updates</button>{selected ? <PublicationArticle content={selected}/> : error ? <p role="alert">{error}</p> : loading ? <p>Loading update…</p> : <p className="muted">Publication unavailable.</p>}</> : <>
      <div className="page-heading"><div><span className="eyebrow">GEF Small Grants Programme</span><h1>Stories and updates</h1></div></div>
      <div className="toolbar"><div className="search-box"><Search size={17}/><input aria-label="Search public updates" placeholder="Search updates" value={query} onChange={event => setQuery(event.target.value)}/></div><select aria-label="Topic" value={topic} onChange={event => setTopic(event.target.value)}><option value="">All topics</option>{[...new Set(items.flatMap(item => item.tags || []))].map(value => <option key={value}>{value}</option>)}</select><select aria-label="Content type" value={kind} onChange={event => setKind(event.target.value)}><option value="">All types</option>{[...new Set(items.map(item => item.kind))].map(value => <option key={value}>{value}</option>)}</select><select aria-label="Sort updates" value={order} onChange={event => setOrder(event.target.value)}><option value="featured">Featured first</option><option value="newest">Newest first</option><option value="oldest">Oldest first</option></select></div>
      {error ? <p role="alert">{error}</p> : loading ? <p>Loading updates…</p> : !visible.length ? <p className="muted">{items.length ? 'No updates match your search.' : 'New programme updates will appear here.'}</p> : <div className="public-update-grid">{visible.map(item => safePublicationHref(item.externalUrl) ? <a className="public-card" key={item.id} href={safePublicationHref(item.externalUrl)} target="_blank" rel="noreferrer">{card(item)}</a> : <button key={item.id} onClick={() => select(item.id)}>{card(item)}</button>)}</div>}
    </>}
  </main><footer>GEF Small Grants Programme · UNDP</footer></div>;
}
