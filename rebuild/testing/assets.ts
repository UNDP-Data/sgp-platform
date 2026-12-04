import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import type { Asset, CoreState } from '../shared/model';
import { COUNTRY_CATALOG } from './data/catalog';

export type ReviewFile = { id: string; bytes: Buffer; mime: string; name: string };
type AssetDefinition = Pick<Asset, 'id' | 'projectId' | 'description' | 'kind' | 'tags' | 'credit' | 'rights' | 'consent' | 'classification' | 'publicationStatus' | 'availability' | 'sourceUrl'> & {
  code: string;
  title: string;
  activity?: string;
  files: { file: string; mime: string; at: string; bytes: number; checksum: string }[];
};
const assetDirectory = fileURLToPath(new URL('./assets/', import.meta.url));
const manifest = JSON.parse(readFileSync(path.join(assetDirectory, 'manifest.json'), 'utf8')) as { assurance: string; assets: AssetDefinition[] };
export const REVIEW_ASSET_IDS = manifest.assets.map(asset => asset.id);
export const REVIEW_ASSET_ASSURANCE = manifest.assurance;
const checksum = (bytes: Buffer) => createHash('sha256').update(bytes).digest('hex');

/** Appends deterministic synthetic originals without touching live user data or storage. */
export function attachReviewAssets(input: CoreState): { state: CoreState; files: ReviewFile[] } {
  const state = structuredClone(input);
  const files: ReviewFile[] = [];

  // These exact bytes preserve the small baseline fixture's historic download contract.
  for (const asset of state.assets) for (const version of asset.versions) {
    if (!version.fileKey?.startsWith('fixture-')) continue;
    const bytes = Buffer.from(`${asset.name}\n\nSynthetic field notes for local testing.\nCommunity observations: native seedlings established; northern plot follow-up due.\nNext visit: 28 October 2026.\n`);
    version.bytes = bytes.length;
    version.checksum = checksum(bytes);
    files.push({ id: version.fileKey, bytes, mime: version.mime, name: version.name });
  }

  for (const definition of manifest.assets) {
    const project = state.projects.find(project => project.id === definition.projectId);
    if (!project) continue;
    const country = COUNTRY_CATALOG.find(country => country.code === project.countryCode);
    const actor = state.accounts.find(account => account.id === (project.agencyId === 'UNOPS' ? 'agency' : country?.editor));
    if (!actor) throw new Error(`Review asset uploader is missing for ${project.id}.`);
    const assignment = actor.assignments.find(assignment => assignment.active && (!assignment.scope.agencyId || assignment.scope.agencyId === project.agencyId) && (!assignment.scope.countryCodes || assignment.scope.countryCodes.includes(project.countryCode)));
    if (!assignment) throw new Error(`Review asset uploader has no assignment for ${project.id}.`);
    const suffix = definition.id.replace(/^REVIEW-ASSET-/, '');
    const versions = definition.files.map((original, index) => {
      if (path.basename(original.file) !== original.file) throw new Error('Review asset filenames must be local basenames.');
      const bytes = readFileSync(path.join(assetDirectory, original.file));
      if (!bytes.length) throw new Error(`Empty review original: ${original.file}`);
      if (bytes.length !== original.bytes || checksum(bytes) !== original.checksum) throw new Error(`Review original differs from its checked manifest: ${original.file}`);
      const fileKey = `REVIEW-FILE-${suffix}-V${index + 1}`;
      files.push({ id: fileKey, bytes, mime: original.mime, name: original.file });
      return { id: `REVIEW-AV-${suffix}-V${index + 1}`, version: index + 1, name: original.file, mime: original.mime, bytes: bytes.length, checksum: checksum(bytes), at: original.at, uploadedBy: actor.id, fileKey };
    });
    const activity = definition.activity ? project.activities.find(activity => activity.id === `${project.id}-${definition.activity}`) : null;
    const createdAt = versions[0]?.at || '2026-10-15T09:00:00.000Z';
    const asset: Asset = {
      id: definition.id, projectId: project.id, agencyId: project.agencyId, countryCode: project.countryCode,
      organizationId: project.organizationId, activityId: activity?.id || null,
      name: `${definition.title}${versions.length ? path.extname(versions.at(-1)!.name) : definition.availability === 'Missing' ? '.pdf' : ''}`,
      description: definition.description, kind: definition.kind, tags: definition.tags, credit: definition.credit,
      rights: definition.rights, consent: definition.consent, classification: definition.classification,
      publicationStatus: definition.publicationStatus, availability: definition.availability,
      sourceUrl: definition.sourceUrl, sourceChannel: 'Synthetic review dataset', versions,
      version: Math.max(1, versions.length), createdAt, updatedAt: versions.at(-1)?.at || createdAt,
      history: versions.map((version, index) => ({ id: `REVIEW-HISTORY-${suffix}-V${index + 1}`, at: version.at, actorId: actor.id, actorName: actor.name, assignmentId: assignment.id, action: index ? 'file.version' : 'file.upload', summary: index ? `Synthetic original revised to version ${index + 1}` : 'Synthetic original added for review' })),
    };
    const existing = state.assets.findIndex(asset => asset.id === definition.id);
    if (existing < 0) state.assets.push(asset); else state.assets[existing] = asset;
    if (activity && !activity.evidenceIds.includes(asset.id)) activity.evidenceIds.push(asset.id);
  }

  for (const code of ['KEN', 'GEO']) {
    const asset = state.assets.find(asset => asset.id === `REVIEW-ASSET-${code}-001-DIAGRAM`);
    const publication = state.publications.find(publication => publication.id === `PUB-${code}-STORY-PUBLISHED`);
    if (!asset || !publication || !asset.versions.length) continue;
    const publishedAsset = { id: asset.id, name: asset.name, credit: asset.credit, versionId: asset.versions[0].id };
    if (!publication.assetIds.includes(asset.id)) publication.assetIds.push(asset.id);
    for (const projection of [publication.projection, publication.approvedProjection]) {
      if (projection && !projection.assets.some(item => item.id === asset.id)) projection.assets.push({ ...publishedAsset });
    }
  }
  return { state, files };
}
