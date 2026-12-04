import { useState, type FormEvent } from 'react';
import { Plus } from 'lucide-react';
import type { Album, Asset, Bootstrap } from '../shared/model';
import { can } from '../shared/policy';
import { download, useAction } from './api';
import { Badge, Button, ErrorMessage, Field, Modal, SectionTitle } from './ui';

const cleared = (a: Asset) => a.rights === 'Cleared' && a.consent !== 'Pending' && a.classification !== 'Restricted' && ['Approved', 'Published'].includes(a.publicationStatus) && a.availability === 'Available' && a.versions.length > 0;
/** Albums in the library: named sets of media, each with a handoff package for a photo service or for social media. */
export function MediaAlbums({ data, refresh, country, onFilter, selected }: { data: Bootstrap; refresh: () => Promise<void>; country: string; onFilter: (album: Album | null) => void; selected: string | null }) {
  const [editing, setEditing] = useState<Album | 'new' | null>(null); const { run, busy, error, setError } = useAction(refresh);
  const albums = (data.albums || []).filter(a => !country || a.countryCode === country);
  const countries = [...new Set(data.assets.map(a => a.countryCode))].filter(c => can(data.account, 'file.edit', { agencyId: 'UNDP', countryCode: c }) || can(data.account, 'content.edit', { agencyId: 'UNDP', countryCode: c }));
  const [albumCountry, setAlbumCountry] = useState(country || countries[0] || '');
  if (!albums.length && !countries.length) return null;
  const current = editing && editing !== 'new' ? editing : null; const scope = current?.countryCode || albumCountry; const media = data.assets.filter(a => a.countryCode === scope && a.kind !== 'Link');
  async function save(event: FormEvent<HTMLFormElement>) { event.preventDefault(); const form = new FormData(event.currentTarget); const body = { title: form.get('title'), description: form.get('description'), countryCode: scope, assetIds: form.getAll('assetIds').map(String) }; if (await run(current ? `/albums/${current.id}` : '/albums', current ? 'PATCH' : 'POST', body)) setEditing(null); }
  const pack = (album: Album, target: 'flickr' | 'social') => void download(`/albums/${album.id}/package?target=${target}`, `${album.title.replace(/[^A-Za-z0-9]+/g, '-').toLowerCase()}-${target}.zip`).catch(e => setError(e.message));
  return <section className="media-albums"><SectionTitle title="Albums" action={countries.length > 0 && <Button variant="secondary" onClick={() => { setError(''); setEditing('new'); }}><Plus size={16}/>New album</Button>}/>
    <ErrorMessage error={editing ? '' : error}/>
    {albums.length ? <ul className="album-list">{albums.map(album => { const items = album.assetIds.map(id => data.assets.find(a => a.id === id)).filter((a): a is Asset => Boolean(a)); const ready = items.filter(cleared).length; const mine = can(data.account, 'file.edit', album) || can(data.account, 'content.edit', album);
      return <li key={album.id} data-selected={selected === album.id || undefined}><div><button type="button" className="table-title" aria-pressed={selected === album.id} onClick={() => onFilter(selected === album.id ? null : album)}>{album.title}</button><small>{items.length} item{items.length === 1 ? '' : 's'}, {ready} cleared for sharing{album.description ? ` · ${album.description}` : ''}</small></div>
        {mine && <div className="row"><Button variant="ghost" onClick={() => { setError(''); setEditing(album); }}>Edit</Button><Button variant="ghost" disabled={!ready} title={ready ? undefined : 'No cleared media in this album yet'} onClick={() => pack(album, 'flickr')}>Flickr package</Button><Button variant="ghost" disabled={!ready} title={ready ? undefined : 'No cleared media in this album yet'} onClick={() => pack(album, 'social')}>Social media package</Button></div>}</li>; })}</ul> : <p className="muted">No albums yet.</p>}
    {albums.length > 0 && <p className="muted step-hint">A package holds only media cleared for sharing and lists what was left out. Uploading to Flickr or posting is done outside this build.</p>}
    {editing && <Modal className="workspace-dialog" title={current ? 'Edit album' : 'New album'} onClose={() => setEditing(null)}><form className="stack" onSubmit={save}>
      <Field label="Title"><input name="title" required minLength={3} defaultValue={current?.title}/></Field><Field label="Description"><textarea name="description" rows={2} defaultValue={current?.description}/></Field>
      {!current && countries.length > 1 && <Field label="Country"><select value={albumCountry} onChange={e => setAlbumCountry(e.target.value)}>{countries.map(c => <option key={c} value={c}>{data.projects.find(p => p.countryCode === c)?.countryName || c}</option>)}</select></Field>}
      <fieldset className="choice-list album-media"><legend>Media</legend>{media.map(a => <label key={a.id}><input type="checkbox" name="assetIds" value={a.id} defaultChecked={current?.assetIds.includes(a.id)}/>{a.name} {cleared(a) ? <Badge tone="green">Cleared</Badge> : <small className="muted">not yet cleared</small>}</label>)}{!media.length && <p className="muted">This country has no media yet.</p>}</fieldset>
      <ErrorMessage error={error}/><Button disabled={busy}>Save album</Button></form></Modal>}
  </section>;
}
