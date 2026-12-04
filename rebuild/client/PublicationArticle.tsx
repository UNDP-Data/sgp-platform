import { useEffect, useState } from 'react';
import { ArrowUpRight, Download, FileText } from 'lucide-react';
import type { Publication } from '../shared/model';
import { download, sessionToken } from './api';
import { date } from './ui';
import { safePublicationHref } from './newsletter';
import './workspace-design.css';

export type PublicationArticleContent = NonNullable<Publication['projection']> & { id?: string; kind: Publication['kind'] };
type ArticleAsset = PublicationArticleContent['assets'][number] & { mime?: string; description?: string };
export type PublicationMediaAccess = 'public' | 'editor';

export function publicationMediaPath(asset: ArticleAsset, access: PublicationMediaAccess) {
  return `/api/core/${access === 'public' ? 'public/' : ''}assets/${encodeURIComponent(asset.id)}/download?version=${encodeURIComponent(asset.versionId)}`;
}

const previewable = (mime: string) => /^(image\/(png|jpeg|gif|webp)|video\/(mp4|webm)|audio\/[a-z0-9.+-]+|application\/pdf|text\/plain)$/.test(mime);

/** Both surfaces load the frozen asset version; only the authorization channel differs. */
function PublicationMedia({ asset, access }: { asset: ArticleAsset; access: PublicationMediaAccess }) {
  const [preview, setPreview] = useState<{ url: string; mime: string; text?: string; error?: string }>({ url: '', mime: '' });
  const [downloadError, setDownloadError] = useState('');
  const path = publicationMediaPath(asset, access);
  const token = access === 'editor' && typeof window !== 'undefined' ? sessionToken() : ''; 
  useEffect(() => {
    setPreview({ url: '', mime: asset.mime || '' }); setDownloadError('');
    if (asset.mime && !previewable(asset.mime)) return;
    const controller = new AbortController(); let objectUrl = '';
    fetch(path, { signal: controller.signal, ...(access === 'editor' ? { headers: { Authorization: `Bearer ${token}` } } : {}) })
      .then(async response => {
        if (!response.ok) throw new Error('Media unavailable.');
        const mime = (response.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
        if (mime && !previewable(mime)) { if (!controller.signal.aborted) setPreview({ url: '', mime }); return; }
        const blob = await response.blob(); if (controller.signal.aborted) return;
        const actualMime = mime || blob.type;
        if (actualMime === 'text/plain') { const text = await blob.text(); if (!controller.signal.aborted) setPreview({ url: '', mime: actualMime, text: text.slice(0, 160000) }); }
        else if (previewable(actualMime)) { objectUrl = URL.createObjectURL(blob); setPreview({ url: objectUrl, mime: actualMime }); }
        else setPreview({ url: '', mime: actualMime });
      })
      .catch(error => { if (!controller.signal.aborted) setPreview({ url: '', mime: '', error: error instanceof Error ? error.message : 'Media unavailable.' }); });
    return () => { controller.abort(); if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [path, access, asset.mime, token]);
  let media;
  if (preview.text !== undefined) media = <pre className="publication-text-preview" aria-label={`Preview of ${asset.name}`}>{preview.text}</pre>;
  else if (preview.url && preview.mime.startsWith('image/')) media = <img src={preview.url} alt={asset.description || asset.name}/>;
  else if (preview.url && preview.mime.startsWith('video/')) media = <video controls preload="metadata" src={preview.url} aria-label={asset.name}/>;
  else if (preview.url && preview.mime.startsWith('audio/')) media = <audio controls preload="metadata" src={preview.url} aria-label={asset.name}/>;
  else if (preview.url && preview.mime === 'application/pdf') media = <iframe src={preview.url} title={asset.name}/>;
  else media = <div className="publication-media-placeholder"><FileText size={24}/><span>{preview.error || (asset.mime && !previewable(asset.mime) || preview.mime && !previewable(preview.mime) ? 'Download document' : 'Loading media…')}</span></div>;
  return <figure className="publication-media">{media}<figcaption><span>{asset.name}{asset.credit && <small>{asset.credit}</small>}</span><a href={path} download={asset.name} aria-label={`Download ${asset.name}`} onClick={access === 'editor' ? event => { event.preventDefault(); download(path.slice('/api/core'.length), asset.name).catch(error => setDownloadError(error instanceof Error ? error.message : 'Download unavailable.')); } : undefined}><Download size={18}/><span>Download</span></a></figcaption>{downloadError && <p role="alert">{downloadError}</p>}</figure>;
}

function Paragraphs({ text }: { text: string }) {
  return <>{text.split(/\r?\n/).filter(line => line.trim()).map((line, index) => <p key={index}>{line}</p>)}</>;
}

/** A single article tree is used in the editorial preview and on the public site. */
export function PublicationArticle({ content, mediaAccess = 'public' }: { content: PublicationArticleContent; mediaAccess?: PublicationMediaAccess }) {
  const hero = content.assets.find(asset => (/^image\/(png|jpeg|gif|webp)$/.test(asset.mime || '') || !asset.mime && /\.(png|jpe?g|gif|webp)$/i.test(asset.name))); 
  return <article className={`publication-article public-story${content.newsletter ? ` newsletter-template-${content.newsletter.template}` : ''}`}>
    <header className="publication-article-heading"><span className="eyebrow">{content.kind}{content.sourceLabel ? ` · ${content.sourceLabel}` : ''}</span><h1>{content.title || 'Untitled'}</h1>{content.summary && <p className="lead">{content.summary}</p>}{content.event && content.event.startsAt && <dl className="event-facts"><div><dt>When</dt><dd>{new Date(content.event.startsAt).toLocaleString('en-GB',{day:'numeric',month:'long',year:'numeric',hour:'2-digit',minute:'2-digit'})}{content.event.endsAt?` to ${new Date(content.event.endsAt).toLocaleString('en-GB',content.event.endsAt.slice(0,10)===content.event.startsAt.slice(0,10)?{hour:'2-digit',minute:'2-digit'}:{day:'numeric',month:'long',hour:'2-digit',minute:'2-digit'})}`:''}</dd></div>{content.event.place&&<div><dt>Where</dt><dd>{content.event.place}</dd></div>}{safePublicationHref(content.event.registrationUrl)&&<div><dt>Registration</dt><dd><a href={safePublicationHref(content.event.registrationUrl)} target="_blank" rel="noreferrer">Register</a></dd></div>}</dl>}{content.partnership && <dl className="event-facts"><div><dt>Partnership</dt><dd>{content.partnership.name}</dd></div>{content.partnership.partners.length>0&&<div><dt>Partners</dt><dd>{content.partnership.partners.join(', ')}</dd></div>}</dl>}{content.publishedAt && <div className="public-date">Published {date(content.publishedAt)}</div>}</header>
    {hero && <div className="publication-hero"><PublicationMedia key={`${hero.id}-${hero.versionId}`} asset={hero} access={mediaAccess}/></div>}
    <div className="publication-article-body"><Paragraphs text={content.body}/>
      {safePublicationHref(content.externalUrl) && <p><a className="newsletter-action-link" href={safePublicationHref(content.externalUrl)} target="_blank" rel="noreferrer">{content.kind === 'Resource' ? 'Open resource' : 'Read original'}<ArrowUpRight size={16}/></a></p>}
      {content.newsletter?.sections.map(section => <section key={section.id} className={`newsletter-article-section newsletter-article-${section.kind}`}>
        {section.heading && <h2>{section.heading}</h2>}
        {section.kind === 'quote' ? <blockquote><Paragraphs text={section.text}/>{section.attribution && <footer>{section.attribution}</footer>}</blockquote> : <Paragraphs text={section.text}/>}
        {section.kind === 'link' && safePublicationHref(section.href) && <a className="newsletter-action-link" href={safePublicationHref(section.href)} target="_blank" rel="noreferrer">{section.label || 'Read more'}<ArrowUpRight size={16}/></a>}
      </section>)}
      {!!content.sourceItems?.length && <div className="publication-source-items">{content.sourceItems.map(item => <section key={item.id} className="publication-source-item"><h2><a href={`/updates?item=${encodeURIComponent(item.id)}`}>{item.title}<ArrowUpRight size={17}/></a></h2><Paragraphs text={item.summary}/>{item.publishedAt && <small className="muted">{date(item.publishedAt)}</small>}</section>)}</div>}
      {content.portfolio && <section className="publication-portfolio"><div className="source-line">Portfolio through {content.portfolio.cutoff} · {content.portfolio.projectCount} projects</div><div className="metric-strip">{content.portfolio.indicators.map((indicator, index) => <div key={`${indicator.name}-${index}`}><span>{indicator.name}</span><strong>{indicator.value ?? '—'} <small>{indicator.unit}</small></strong></div>)}</div></section>}
      {content.assets.filter(asset => asset !== hero).map(asset => <PublicationMedia key={`${asset.id}-${asset.versionId}`} asset={asset} access={mediaAccess}/>)}
    </div>
  </article>;
}
