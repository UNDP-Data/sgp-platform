import JSZip from 'jszip';
import type { Account, Album, Asset, CoreState, Publication } from '../shared/model';
import { can } from '../shared/policy';
import { CoreError, type Store } from './store';
import { assetReadable } from './domain';
import { queueMail } from './integration/mail';
import { newsletterAudience } from './publishing';

type Body = Record<string, unknown>; const text = (value: unknown) => typeof value === 'string' ? value.trim() : '';
const stamp = () => new Date().toISOString(); const uid = (prefix: string) => `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

/** Media cleared to leave the organization: rights cleared, consent settled, not restricted, and approved or published. */
export const clearedForSharing = (asset: Asset) => asset.rights === 'Cleared' && asset.consent !== 'Pending' && asset.classification !== 'Restricted' && ['Approved', 'Published'].includes(asset.publicationStatus) && asset.availability === 'Available' && asset.versions.length > 0;
export const whyNotCleared = (asset: Asset) => [asset.rights !== 'Cleared' && 'rights not cleared', asset.consent === 'Pending' && 'consent pending', asset.classification === 'Restricted' && 'restricted', !['Approved', 'Published'].includes(asset.publicationStatus) && 'not approved for publication', (asset.availability !== 'Available' || !asset.versions.length) && 'no stored original'].filter(Boolean).join(', ');

export function visibleAlbums(state: CoreState, account: Account): Album[] {
  return (state.albums || []).filter(a => can(account, 'file.read', a)).map(a => ({ ...a, assetIds: a.assetIds.filter(id => { const asset = state.assets.find(x => x.id === id); return asset && assetReadable(state, account, asset); }) }));
}
export function saveAlbum(state: CoreState, account: Account, id: string | undefined, body: Body): Album {
  const current = id ? (state.albums || []).find(a => a.id === id) : undefined; if (id && !current) throw new CoreError(404, 'Album not found.');
  const countryCode = current?.countryCode || text(body.countryCode); const scope = { id: current?.id || uid('ALBUM'), agencyId: 'UNDP', countryCode };
  if (!countryCode || !can(account, 'file.edit', scope) && !can(account, 'content.edit', scope)) throw new CoreError(403, 'Albums are kept by programme and content staff of the country.', 'FORBIDDEN');
  const title = text(body.title ?? current?.title); if (title.length < 3) throw new CoreError(422, 'Name the album.');
  const ids = body.assetIds !== undefined ? (Array.isArray(body.assetIds) ? [...new Set((body.assetIds as unknown[]).map(String))] : []) : current?.assetIds || [];
  for (const assetId of ids) { const asset = state.assets.find(a => a.id === assetId); if (!asset || !assetReadable(state, account, asset) || asset.countryCode !== countryCode) throw new CoreError(422, 'An album holds media of its own country that you can open.'); }
  const album: Album = { ...scope, title: title.slice(0, 160), description: text(body.description ?? current?.description).slice(0, 1000), assetIds: ids.slice(0, 200), createdBy: current?.createdBy || account.id, createdByName: current?.createdByName || account.name, createdAt: current?.createdAt || stamp(), updatedAt: stamp() };
  if (current) Object.assign(current, album); else (state.albums ||= []).push(album); return album;
}
const csv = (rows: unknown[][]) => '﻿' + rows.map(r => r.map(c => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')).join('\r\n');
const fileName = (asset: Asset) => `${asset.id.replace(/[^A-Za-z0-9_-]/g, '_')}-${asset.versions.at(-1)!.name.replace(/[^A-Za-z0-9._ -]/g, '_')}`;

/**
 * A handoff package of an album for a photo service or for social media.
 * Only cleared media go in; everything left out is listed with the reason. Nothing is sent anywhere from here:
 * the upload to Flickr or a social platform is done by the communications team, or by a connector in the live build.
 */
export async function albumPackage(store: Store, state: CoreState, account: Account, id: string, target: string): Promise<{ bytes: Buffer; name: string }> {
  const album = visibleAlbums(state, account).find(a => a.id === id); if (!album) throw new CoreError(404, 'Album not found.');
  if (!can(account, 'content.edit', album) && !can(account, 'content.release', album) && !can(account, 'file.edit', album)) throw new CoreError(403, 'Packages are prepared by programme and content staff.', 'FORBIDDEN');
  if (target !== 'flickr' && target !== 'social') throw new CoreError(422, 'Choose the kind of package.');
  const assets = album.assetIds.map(assetId => state.assets.find(a => a.id === assetId)!).filter(Boolean); const included = assets.filter(clearedForSharing); const excluded = assets.filter(a => !clearedForSharing(a));
  if (!included.length) throw new CoreError(422, 'None of the media in this album is cleared for sharing yet.');
  const zip = new JSZip(); const project = (asset: Asset) => state.projects.find(p => p.id === asset.projectId);
  for (const asset of included) { const version = asset.versions.at(-1)!; const file = version.fileKey ? store.file(version.fileKey) : null; if (file) zip.file(`media/${fileName(asset)}`, file.bytes); }
  if (target === 'flickr') zip.file('flickr-metadata.csv', csv([['File', 'Title', 'Description', 'Tags', 'Credit', 'Country', 'Project', 'Album'], ...included.map(a => [fileName(a), a.name.replace(/\.[a-z0-9]+$/i, ''), a.description, [...a.tags, 'SGP', a.countryCode].join(' '), a.credit, project(a)?.countryName || a.countryCode, project(a)?.title || '', album.title])]));
  else zip.file('captions.txt', [`${album.title}`, album.description, '', ...included.map((a, i) => `${i + 1}. ${fileName(a)}\n   Caption: ${a.description || a.name}${project(a) ? ` (${project(a)!.title}, ${project(a)!.countryName})` : ''}\n   Credit: ${a.credit || 'GEF Small Grants Programme'}\n   Alt text: ${a.description || a.name}\n`), 'Suggested post', `${album.description || album.title} #SGP #GEF ${[...new Set(included.flatMap(a => a.tags))].slice(0, 4).map(t => `#${t.replace(/[^A-Za-z0-9]/g, '')}`).join(' ')}`.trim()].join('\n'));
  zip.file('package-info.json', JSON.stringify({ album: album.title, target, preparedAt: stamp(), preparedBy: account.name, included: included.map(a => ({ id: a.id, file: fileName(a), credit: a.credit })), excluded: excluded.map(a => ({ id: a.id, name: a.name, reason: whyNotCleared(a) })), note: target === 'flickr' ? 'Stand-in for the Flickr connection: upload these files with the metadata sheet.' : 'Prepared for manual posting.' }, null, 2));
  return { bytes: await zip.generateAsync({ type: 'nodebuffer' }), name: `${album.title.replace(/[^A-Za-z0-9]+/g, '-').toLowerCase()}-${target}.zip` };
}
/** The catalogue record of a file, to travel with a downloaded original. */
export function assetMetadata(state: CoreState, account: Account, id: string) {
  const asset = state.assets.find(a => a.id === id); if (!asset || !assetReadable(state, account, asset)) throw new CoreError(404, 'File not found.'); const project = state.projects.find(p => p.id === asset.projectId); const version = asset.versions.at(-1);
  return { id: asset.id, name: asset.name, description: asset.description, kind: asset.kind, documentType: asset.docType || null, tags: asset.tags, credit: asset.credit, rights: asset.rights, consent: asset.consent, classification: asset.classification, publicationStatus: asset.publicationStatus, clearedForSharing: clearedForSharing(asset), country: asset.countryCode, project: project ? { id: project.id, title: project.title } : null, source: asset.sourceUrl || asset.sourceChannel, version: version ? { number: version.version, name: version.name, bytes: version.bytes, sha256: version.checksum, uploadedAt: version.at } : null, exportedAt: stamp() };
}

/** Send a published newsletter to its audience through the mail transport. Here that is the local outbox. */
export function sendNewsletter(state: CoreState, account: Account, id: string): NonNullable<Publication['delivery']> {
  const publication = state.publications.find(p => p.id === id && can(account, 'content.read', p)); if (!publication) throw new CoreError(404, 'Publication not found.');
  if (!can(account, 'content.release', publication)) throw new CoreError(403, 'A newsletter is sent by someone who may publish.', 'FORBIDDEN');
  if (publication.kind !== 'Newsletter') throw new CoreError(422, 'Only a newsletter is sent to subscribers.'); if (publication.status !== 'Published' || !publication.projection) throw new CoreError(409, 'Publish the newsletter before sending it.');
  if (publication.delivery?.status === 'Sent') throw new CoreError(409, 'This issue has already been sent.');
  const audience = newsletterAudience(state, publication); const people = audience.map(s => state.accounts.find(a => a.id === s.accountId)).filter((a): a is Account => Boolean(a));
  const sent = queueMail(state, 'newsletter', people, { project: publication.projection.title, detail: publication.projection.newsletter?.preheader || publication.projection.summary }, { href: `/updates/${publication.id}`, countryCode: publication.countryCode, dedupe: `newsletter:${publication.id}` });
  publication.delivery = { mode: 'Local outbox', status: 'Sent', eligibleRecipients: audience.length, excludedRecipients: state.subscriptions.length - audience.length, sent, at: stamp(), message: `${sent} message${sent === 1 ? '' : 's'} written to the local outbox. The mailing service takes its place in the live build.` };
  return publication.delivery;
}
