import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import JSZip from 'jszip';
import type { Account, Asset, CoreState } from '../shared/model';
import { ROLE_LABELS } from '../shared/model';
import { activeAssignment, can, isOnlyApplicant } from '../shared/policy';
import { Store, CoreError } from './store';
import { applicationAction, applicationReadable, assetReadable, batchProjects, bootstrap, createApplication, createProject, filteredProjects, findProject, manageAssignment, mutateProjectSection, now, projectView, requirePermission, setupRecord, uid, updateAsset, updateProject, uploadAsset, notificationsFor, scopedAccounts, canManageSupport, type Body } from './domain';
import { createReport, updateReport, transitionReport, readReport, reportCsv, csvCell } from './reporting';
import { retryFinanceSource } from './financial-source';
import { QUALITY_RULES, qualityFindings, resolveQualityFinding } from './quality';
import { organizationCandidates, mergeOrganizations, reviseIndicator, reviseStrategy } from './governance';
import { createPublication, updatePublication, transitionPublication, publicProjection, newsletterPreview, newsletterDryRun } from './publishing';
import { structureMutation, structureView } from './structure';
import { grantIntegration, guardExternalApplication, handleOutsideCore, integrationMutation, integrationView, trustedOrigin } from './integration/http';
import { gmsAction } from './integration/gms-actions';
import { agreementDraft, projectSummaryHtml } from './integration/storage';
import { reportLayoutHtml } from './report-layouts';
import { regionOf } from '../shared/portfolio';
import { albumPackage, assetMetadata, saveAlbum, sendNewsletter } from './media';
import { countUse, createSupportRequest, offlinePacket, recordUsageEvent, updateSupportRequest, usageOverview } from './support';
import { relationalSummary } from './relational';
import { identityProvider, signIn } from './integration/identity';
import { localScanner } from './integration/storage';
import { financeOverview } from './integration/allocations';
import { dismissSuggestion, metadataSuggestions, verifyOrganization } from './records';
import { nscAction } from './integration/nsc';
import { canOperateIntegrations } from './integration/external';

const MAX_JSON = 2 * 1024 * 1024;
const MAX_UPLOAD = 12 * 1024 * 1024;
const safeName = (value: string) => path.basename(value).replace(/[\r\n"\\]/g, '_').slice(0, 180) || 'download';
const labels = (state: CoreState) => state.accounts.map(a => ({ id: a.id, name: a.name, initials: a.initials, roleLabel: `${a.title ? `${a.title} · ` : ''}${a.assignments.filter(a => activeAssignment(a)).map(x => ROLE_LABELS[x.role]).join(' + ')}` }));
function json(response: ServerResponse, status: number, value: unknown) { response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }); response.end(JSON.stringify(value, (key, v) => key === 'fileKey' ? null : v)); }
function attachment(response: ServerResponse, bytes: Buffer | string, mime: string, name: string) { response.writeHead(200, { 'Content-Type': mime, 'Content-Disposition': `attachment; filename="${safeName(name).replace(/[^\x20-\x7E]/g, '_')}"; filename*=UTF-8''${encodeURIComponent(safeName(name))}`, 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'; sandbox" }); response.end(bytes); }
async function readBody(request: IncomingMessage, limit: number) { const parts: Buffer[] = []; let size = 0; for await (const chunk of request) { size += chunk.length; if (size > limit) throw new CoreError(413, 'The file or request is too large.'); parts.push(Buffer.from(chunk)); } return Buffer.concat(parts); }
async function readJson(request: IncomingMessage): Promise<Body> { if (!request.headers['content-type']?.startsWith('application/json')) throw new CoreError(415, 'Use JSON for this request.'); const buffer = await readBody(request, MAX_JSON); if (!buffer.length) return {}; try { const body = JSON.parse(buffer.toString()); if (!body || typeof body !== 'object' || Array.isArray(body)) throw Error(); return body; } catch { throw new CoreError(400, 'Invalid request data.'); } }
function token(request: IncomingMessage) { return /^Bearer (.+)$/.exec(request.headers.authorization || '')?.[1] || ''; }
function localOrigin(request: IncomingMessage) { const origin = request.headers.origin; if (!origin) return; try { const u = new URL(origin); if (['127.0.0.1', 'localhost', '[::1]'].includes(u.hostname) && ['http:', 'https:'].includes(u.protocol)) return; } catch { /* invalid origin */ } throw new CoreError(403, 'This local workspace accepts local requests only.'); }
function readableAsset(state: CoreState, account: Account, id: string) { const asset = state.assets.find(a => a.id === id && assetReadable(state, account, a)); if (!asset) throw new CoreError(404, 'File not found in your assignment.'); return asset; }
function assetBytes(store: Store, asset: Asset, versionId?: string) { const version = versionId ? asset.versions.find(v => v.id === versionId) : asset.versions.at(-1); if (!version?.fileKey) throw new CoreError(404, asset.availability === 'External' ? 'Use the source location for this file.' : 'The original file is not available.'); const file = store.file(version.fileKey); if (!file) throw new CoreError(404, 'The original file is not available.'); return { file, version }; }
function portfolioCsv(state: CoreState, account: Account, params: URLSearchParams) {
  const projects = filteredProjects(state, account, params); for (const project of projects) requirePermission(account, 'export', project);
  const available = [
    { key: 'id', label: 'Project ID', value: (p: import('../shared/model').Project) => p.id },
    { key: 'title', label: 'Project', value: (p: import('../shared/model').Project) => p.title },
    { key: 'countryName', label: 'Country', value: (p: import('../shared/model').Project) => p.countryName },
    { key: 'organization', label: 'Organization', value: (p: import('../shared/model').Project) => state.organizations.find(o => o.id === p.organizationId)?.name || p.organizationId },
    { key: 'theme', label: 'Theme', value: (p: import('../shared/model').Project) => p.theme },
    { key: 'status', label: 'Status', value: (p: import('../shared/model').Project) => p.status },
    { key: 'plannedStart', label: 'Start', value: (p: import('../shared/model').Project) => p.plannedStart },
    { key: 'plannedEnd', label: 'End', value: (p: import('../shared/model').Project) => p.revisedEnd || p.plannedEnd },
    { key: 'grantAmount', label: 'Grant amount', value: (p: import('../shared/model').Project) => p.grantAmount },
    { key: 'currency', label: 'Currency', value: (p: import('../shared/model').Project) => p.currency },
    { key: 'financeAsOf', label: 'Finance as of', value: (p: import('../shared/model').Project) => p.finance.asOf },
    { key: 'financeStatus', label: 'Finance status', value: (p: import('../shared/model').Project) => p.finance.status },
    { key: 'region', label: 'Region', value: (p: import('../shared/model').Project) => regionOf(p.countryCode) },
    { key: 'phase', label: 'Operational phase', value: (p: import('../shared/model').Project) => p.phases.join('; ') },
    { key: 'donors', label: 'Donors', value: (p: import('../shared/model').Project) => p.donors.join('; ') },
    { key: 'funding', label: 'Funding window', value: (p: import('../shared/model').Project) => p.funding || 'CORE' },
    { key: 'projectNumber', label: 'Project number', value: (p: import('../shared/model').Project) => p.sourceIds[0] || '' },
    { key: 'locationName', label: 'Location', value: (p: import('../shared/model').Project) => p.location.sensitive && !can(account, 'project.edit', p) ? 'Withheld' : p.location.name },
    { key: 'latitude', label: 'Latitude', value: (p: import('../shared/model').Project) => p.location.sensitive && !can(account, 'project.edit', p) ? null : p.location.latitude },
    { key: 'longitude', label: 'Longitude', value: (p: import('../shared/model').Project) => p.location.sensitive && !can(account, 'project.edit', p) ? null : p.location.longitude }
  ];
  const selected = params.has('columns') ? [...new Set(params.get('columns')!.split(',').filter(Boolean))] : available.map(c => c.key);
  if (!selected.length || selected.some(key => !available.some(c => c.key === key))) throw new CoreError(422, 'Choose supported export columns.');
  const columns = selected.map(key => available.find(c => c.key === key)!); const rows: unknown[][] = [columns.map(c => c.label)];
  for (const raw of projects) { const p = projectView(state, account, raw); rows.push(columns.map(c => c.value(p))); }
  return '\uFEFF' + rows.map(r => r.map(csvCell).join(',')).join('\r\n');
}
async function projectPackage(store: Store, state: CoreState, account: Account, id: string, selection: string[] | null = null) {
  const project = findProject(state, account, id, 'export'); const zip = new JSZip(); zip.file('project.json', JSON.stringify(projectView(state, account, project), null, 2));
  const available = state.assets.filter(a => a.projectId === id && assetReadable(state, account, a));
  zip.file('summary.html', projectSummaryHtml(state, projectView(state, account, project), available, can(account, 'finance.read', project)));
  if (selection && selection.some(id => !available.some(a => a.id === id))) throw new CoreError(404, 'A selected file is unavailable for this project.');
  const manifest = available.filter(a => selection === null || selection.includes(a.id)).map(asset => {
    const versions = asset.versions.map(({ fileKey, ...version }) => { const file = fileKey ? store.file(fileKey) : null; const archivePath = file ? `files/${asset.id.replace(/[^a-zA-Z0-9_-]/g, '_')}/v${version.version}-${safeName(version.name)}` : null; if (file && archivePath) zip.file(archivePath, file.bytes); return { ...version, included: Boolean(file), archivePath, ...(!file ? { reason: 'Original bytes unavailable' } : {}) }; });
    return { id: asset.id, name: asset.name, availability: asset.availability, versions, ...(!versions.length ? { reason: asset.availability === 'External' ? 'External source; no stored original' : 'Original file unavailable' } : {}) };
  });
  zip.file('files.json', JSON.stringify(manifest, null, 2));
  zip.file('export-info.json', JSON.stringify({ exportedAt: now(), projectId: project.id, projectVersion: project.version, sourceIds: project.sourceIds, schemaVersion: state.schemaVersion, authorizedFiles: available.length, selectedFiles:manifest.length, includedVersions: manifest.reduce((count, a) => count + a.versions.filter(v => v.included).length, 0), unavailableFiles: manifest.filter(a => !a.versions.some(v => v.included)).map(a => ({ id: a.id, name: a.name, reason: a.reason || 'Original bytes unavailable' })) }, null, 2));
  return zip.generateAsync({ type: 'nodebuffer' });
}
function serveStatic(response: ServerResponse, pathname: string, root: string) { let filename = path.resolve(root, '.' + pathname); if (filename !== root && !filename.startsWith(root + path.sep)) return false; try { if (statSync(filename).isDirectory()) filename = path.join(filename, 'index.html'); } catch { filename = path.join(root, 'index.html'); } try { const bytes = readFileSync(filename); const types: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.ico': 'image/x-icon' }; response.writeHead(200, { 'Content-Type': types[path.extname(filename)] || 'application/octet-stream', 'X-Content-Type-Options': 'nosniff' }); response.end(bytes); return true; } catch { return false; } }

/** The request handler on its own, so the same service can answer inside a browser worker for the static preview. */
export function createCoreHandler(store: Store, options: { staticRoot?: string } = {}) {
  return async (request: IncomingMessage, response: ServerResponse) => {
    try {
      const url = new URL(request.url || '/', 'http://127.0.0.1'); const pathname = decodeURIComponent(url.pathname); const method = request.method || 'GET';
      if (await handleOutsideCore(store, request, response, url, pathname)) return;
      if (!pathname.startsWith('/api/core/')) { if (pathname === '/api' || pathname.startsWith('/api/')) throw new CoreError(404, 'This API endpoint is not available in the rebuilt workspace.', 'NOT_FOUND'); if (method === 'GET' && options.staticRoot && serveStatic(response, pathname, path.resolve(options.staticRoot))) return; throw new CoreError(404, 'Page not found.'); }
      if (!trustedOrigin(request)) localOrigin(request);
      const route = pathname.slice('/api/core/'.length).split('/').filter(Boolean); const [requestedCollection, id, action, extra] = route; const collection = requestedCollection === 'publications' ? 'publishing' : requestedCollection;
      if (collection === 'health' && method === 'GET') { json(response, 200, { status: 'ok', environment: process.env.SGP_DEMO_PASSCODE ? 'Demonstration' : 'Local prototype', schema: 1 }); return; }
      if (collection === 'session' && method === 'GET') { json(response, 200, { accounts: labels(store.read()), environment: 'Local prototype' }); return; }
      if (collection === 'session' && method === 'POST') { const body = await readJson(request); json(response, 200, signIn(store, body)); return; }
      if (collection === 'public' && method === 'GET') {
        const state = store.read(); const content = publicProjection(state);
        if (id === 'assets' && action && extra === 'download') { const versionId = url.searchParams.get('version') || ''; if (!content.some(p => p.assets.some(a => a.id === action && a.versionId === versionId))) throw new CoreError(404, 'Published file not found.'); const asset = state.assets.find(a => a.id === action)!; const { file, version } = assetBytes(store, asset, versionId); attachment(response, file.bytes, file.mime, version.name); }
        else if (id === 'summary') { const projects = state.projects; json(response, 200, { grants: projects.length, countries: new Set(projects.map(p => p.countryCode)).size, approvedUsd: Math.round(projects.reduce((sum, p) => sum + (p.currency === 'USD' ? p.grantAmount || 0 : 0), 0)), published: content.length }); }
        else if (!id || id === 'publications' || id === 'portfolio') json(response, 200, id === 'portfolio' ? content.filter(p => p.portfolio) : content);
        else throw new CoreError(404, 'Published content not found.'); return;
      }
      const account = store.account(token(request));
      if (collection === 'session' && method === 'DELETE') { store.deleteSession(token(request)); json(response, 200, { signedOut: true }); return; }
      if (collection === 'bootstrap' && method === 'GET') { json(response, 200, bootstrap(store, account)); return; }
      if (collection === 'integrations' && method === 'GET') { json(response, 200, integrationView(store, store.read(), account)); return; }
      if (collection === 'structure' && method === 'GET') { json(response, 200, structureView(store.read(), account)); return; }
      if (collection === 'reports' && id && action === 'layout' && method === 'GET') { const html = reportLayoutHtml(store.read(), account, id); response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Content-Disposition': 'attachment; filename="report-layout.html"', 'Cache-Control': 'no-store' }); response.end(html); return; }
      if (collection === 'albums' && id && action === 'package' && method === 'GET') { const pack = await albumPackage(store, store.read(), account, id, url.searchParams.get('target') || ''); attachment(response, pack.bytes, 'application/zip', pack.name); return; }
      if (collection === 'assets' && id && action === 'metadata' && method === 'GET') { json(response, 200, assetMetadata(store.read(), account, id)); return; }
      if (collection === 'admin' && id === 'tables' && method === 'GET') { if (!can(account, 'system.read') && !can(account, 'account.manage')) throw new CoreError(403, 'The storage summary is for administrators.', 'FORBIDDEN'); json(response, 200, { ...relationalSummary(store), identity: { provider: identityProvider().name, kind: identityProvider().kind }, scanner: localScanner.name }); return; }
      if (collection === 'admin' && id === 'audit' && method === 'GET') { if (!can(account, 'system.read') && !can(account, 'account.manage')) throw new CoreError(403, 'The audit trail is for administrators.', 'FORBIDDEN'); const programme = can(account, 'programme.read'); json(response, 200, [...store.read().audit].sort((x, y) => y.at.localeCompare(x.at)).slice(0, 200).map(e => ({ id: e.id, at: e.at, actorName: e.actorName, action: e.action, summary: programme ? e.summary : '', target: programme ? (e as { target?: string }).target || '' : '' }))); return; }
      if (collection === 'usage' && method === 'GET') { json(response, 200, usageOverview(store.read(), account)); return; }
      if (collection === 'gms' && id && action === 'offline-packet' && method === 'GET') { const packet = offlinePacket(account, findProject(store.read(), account, id, 'project.read')); attachment(response, JSON.stringify(packet, null, 2), 'application/json', `${id}-offline-review.json`); return; }
      if (method === 'GET' && collection) countUse(collection, account);
      if (collection === 'finance' && id === 'overview' && method === 'GET') { json(response, 200, financeOverview(store.read(), account)); return; }
      if (collection === 'gms' && id && action === 'agreement-draft' && method === 'GET') { const project = findProject(store.read(), account, id, 'project.read'); if (!can(account, 'project.edit', project) || !can(account, 'finance.read', project) || isOnlyApplicant(account, project)) throw new CoreError(403, 'The agreement is drafted by the country team.', 'FORBIDDEN'); const html = agreementDraft(store.read(), project); response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Content-Disposition': 'attachment; filename="agreement-draft.html"', 'Cache-Control': 'no-store' }); response.end(html); return; }
      if (collection === 'gms' && id && method === 'GET') { json(response, 200, grantIntegration(store.read(), account, id)); return; }
      if (collection === 'projects' && id === 'export' && method === 'GET') { attachment(response, portfolioCsv(store.read(), account, url.searchParams), 'text/csv; charset=utf-8', 'sgp-portfolio.csv'); return; }
      if (collection === 'projects' && id && action === 'export' && method === 'GET') { const selection=url.searchParams.has('assetIds')?[...new Set((url.searchParams.get('assetIds')||'').split(',').filter(Boolean))]:null; attachment(response, await projectPackage(store, store.read(), account, id, selection), 'application/zip', `${id}-project.zip`); return; }
      if (collection === 'projects' && method === 'GET') { const state = store.read(); json(response, 200, id ? projectView(state, account, findProject(state, account, id)) : filteredProjects(state, account, url.searchParams).map(p => projectView(state, account, p))); return; }
      if (collection === 'applications' && id && method === 'GET') { const state = store.read(); const application = state.applications.find(a => a.id === id && applicationReadable(account, a)); if (!application) throw new CoreError(404, 'Application not found in your assignment.'); if (action === 'export') { requirePermission(account, 'export', application); const zip = new JSZip(); zip.file('application.json', JSON.stringify(application, null, 2)); zip.file('meeting-packet.txt', `${application.title}\n${application.status}\n\n${application.summary}\n\n${application.objectives}\n\n${(application.meetings || []).map(m => `${m.date} · ${m.attendees.join(', ')}\n${m.minutes}\n${m.decision}`).join('\n\n')}`); for (const asset of state.assets.filter(a => application.evidenceIds.includes(a.id) && assetReadable(state, account, a))) { const v = asset.versions.at(-1); if (v?.fileKey) { const file = store.file(v.fileKey); if (file) zip.file(`evidence/${asset.id}-${safeName(v.name)}`, file.bytes); } } attachment(response, await zip.generateAsync({ type: 'nodebuffer' }), 'application/zip', `${id}-meeting-packet.zip`); } else json(response, 200, application); return; }
      if (collection === 'assets' && id && ['download', 'preview'].includes(action || '') && method === 'GET') { const asset = readableAsset(store.read(), account, id); const { file, version } = assetBytes(store, asset, url.searchParams.get('version') || undefined); if (action === 'preview' && /^(image\/(png|jpeg|gif|webp)|audio\/|video\/|application\/pdf|text\/plain)/.test(file.mime)) { response.writeHead(200, { 'Content-Type': file.mime, 'Content-Disposition': 'inline', 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'; sandbox" }); response.end(file.bytes); } else attachment(response, file.bytes, file.mime, version.name); return; }
      if (collection === 'reports' && id && method === 'GET') { const state = store.read(); if (action === 'export') { if (url.searchParams.get('format') === 'xlsx') { const { reportWorkbook } = await import('./reporting'); attachment(response, await reportWorkbook(state, account, id), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', `${id}.xlsx`); } else attachment(response, reportCsv(state, account, id), 'text/csv; charset=utf-8', `${id}.csv`); } else json(response, 200, readReport(state, account, id)); return; }
      if (collection === 'publishing' && id && method === 'GET') { const state = store.read(); if (action === 'preview') json(response, 200, newsletterPreview(state, account, id)); else { const publication = state.publications.find(p => p.id === id && can(account, 'content.read', p)); if (!publication) throw new CoreError(404, 'Content not found.'); json(response, 200, publication); } return; }
      if (collection === 'quality' && id === 'suggestions' && method === 'GET') { json(response, 200, metadataSuggestions(store.read(), account)); return; }
      if (collection === 'quality' && id === 'rules' && method === 'GET') { json(response, 200, QUALITY_RULES); return; }
      if (collection === 'quality' && method === 'GET') { json(response, 200, qualityFindings(store.read(), account)); return; }
      if (collection === 'organizations' && id && action === 'candidates' && method === 'GET') { json(response, 200, organizationCandidates(store.read(), account, id)); return; }
      if (collection === 'admin' && id === 'accounts' && method === 'GET') { json(response, 200, scopedAccounts(store.read(), account)); return; }
      if ((collection === 'assets' && id === 'upload' || collection === 'applications' && id && action === 'assets' && extra === 'upload') && method === 'POST') {
        const bytes = await readBody(request, MAX_UPLOAD); if (!bytes.length) throw new CoreError(422, 'Choose a non-empty file.');
        const isApp = collection === 'applications'; const hostId = isApp ? id! : String(request.headers['x-project-id'] || '');
        const assetId = String(request.headers['x-asset-id'] || '') || undefined; if (assetId && !/^[a-zA-Z0-9_-]{1,100}$/.test(assetId)) throw new CoreError(422, 'Invalid upload identifier.');
        const name = safeName(decodeURIComponent(String(request.headers['x-filename'] || 'upload'))); const mime = String(request.headers['content-type'] || 'application/octet-stream').split(';')[0];
        json(response, 200, store.mutate(account, 'file.upload', hostId, state => { const result = uploadAsset(store, state, account, hostId, isApp ? 'application' : 'project', bytes, { name, mime, assetId, activityId: String(request.headers['x-activity-id'] || '') || undefined, expectedVersion: request.headers['x-expected-version'] ? Number(request.headers['x-expected-version']) : undefined }); return { ...result, project: result.project ? projectView(state, account, result.project) : undefined }; })); return;
      }
      if (!['POST', 'PATCH', 'DELETE'].includes(method)) throw new CoreError(404, 'Endpoint not found.');
      const body = await readJson(request);
      if (collection === 'demo' && id === 'reset' && method === 'POST') { if (!canOperateIntegrations(account)) throw new CoreError(403, 'Resetting the demonstration data needs programme administration or technical operations access.', 'FORBIDDEN'); store.reseed(); json(response, 200, { reset: true }); return; }
      const result = store.mutate(account, `${method} ${collection}/${id || ''}/${action || ''}`, id || collection, state => {
        if (collection === 'projects') { if (id === 'batch' && method === 'POST') return batchProjects(state, account, body); if (!id && method === 'POST') return createProject(state, account, body); if (id && !action && method === 'PATCH') return updateProject(state, account, id, body); if (id && action && ['POST', 'PATCH'].includes(method)) return mutateProjectSection(state, account, id, action, extra, route[4], body); }
        if (collection === 'integrations') return integrationMutation(store, state, account, route, body);
        if (collection === 'structure') return structureMutation(state, account, route, body);
        if (collection === 'gms' && id && ['POST', 'PATCH'].includes(method)) return gmsAction(state, account, id, action, extra, body);
        if (collection === 'nsc' && id && method === 'POST') return nscAction(state, account, id, action, extra, body);
        if (collection === 'applications' && id && action !== 'project') guardExternalApplication(state, id);
        if (collection === 'applications') { if (!id && method === 'POST') return createApplication(state, account, body); if (id && (!action && method === 'PATCH' || action && (method === 'POST' || method === 'PATCH' && action === 'comments'))) return applicationAction(state, account, id, action || 'update', extra ? { ...body, commentId: extra } : body); }
        if (collection === 'assets' && id && method === 'PATCH') return updateAsset(state, account, id, body);
        if (collection === 'reports') { if (!id && method === 'POST') return createReport(state, account, body); if (id && !action && method === 'PATCH') return updateReport(state, account, id, body); if (id && ['submit', 'return', 'approve'].includes(action || '') && method === 'POST') return transitionReport(state, account, id, action as 'submit' | 'return' | 'approve', body); }
        if (collection === 'publishing') { if (!id && method === 'POST') return createPublication(state, account, body); if (id && !action && method === 'PATCH') return updatePublication(state, account, id, body); if (id && action === 'delivery' && method === 'POST') return newsletterDryRun(state, account, id, body); if (id && ['submit', 'return', 'approve', 'publish'].includes(action || '') && method === 'POST') return transitionPublication(state, account, id, action as 'submit' | 'return' | 'approve' | 'publish', body); }
        if (collection === 'quality' && !id && method === 'POST') return resolveQualityFinding(state, account, body);
        if (collection === 'albums' && (method === 'POST' && !id || method === 'PATCH' && id)) return saveAlbum(state, account, id, body);
        if (collection === 'publishing' && id && action === 'send' && method === 'POST') return sendNewsletter(state, account, id);
        if (collection === 'organizations' && id === 'merge' && method === 'POST') return mergeOrganizations(state, account, body);
        if (collection === 'organizations' && id && action === 'identity' && method === 'POST') return verifyOrganization(state, account, id, body);
        if (collection === 'quality' && id === 'suggestions' && method === 'POST') return dismissSuggestion(state, account, body);
        if (collection === 'indicators' && id && method === 'PATCH') return reviseIndicator(state, account, id, body);
        if (collection === 'strategies' && id && method === 'PATCH') return reviseStrategy(state, account, id, body);
        if (['organizations', 'people', 'strategies', 'indicators', 'calls'].includes(collection) && (method === 'POST' && !id || method === 'PATCH' && id)) return setupRecord(state, account, collection, id, body);
        if (collection === 'admin' && id === 'assignments' && method === 'POST') return manageAssignment(state, account, body);
        if (collection === 'admin' && id === 'jobs' && action && extra === 'retry' && method === 'POST') return retryFinanceSource(state, account, action);
        if (collection === 'support' && id && method === 'PATCH') return updateSupportRequest(state, account, id, body, requesterId => canManageSupport(state, account, requesterId));
        if (collection === 'support' && method === 'POST') return createSupportRequest(state, account, body);
        if (collection === 'usage' && method === 'POST') return recordUsageEvent(state, account, body);
        if (collection === 'notifications' && method === 'PATCH') { const items = notificationsFor(state, account).filter(n => !id || id === n.id); if (id && !items.length) throw new CoreError(404, 'Notification not found.'); for (const item of items) { item.read = body.read !== false; const stored = state.notifications.find(n => n.id === item.id); if (stored) stored.read = item.read; else state.notifications.push(item); } return id ? items[0] : items; }
        if (collection === 'subscriptions' && method === 'PATCH') { if (typeof body.subscribed !== 'boolean' || body.themes !== undefined && (!Array.isArray(body.themes) || body.themes.some(x => typeof x !== 'string'))) throw new CoreError(422, 'Check subscription preferences.'); let subscription = state.subscriptions.find(s => s.accountId === account.id); if (!subscription) { subscription = { accountId: account.id, subscribed: false, themes: [] }; state.subscriptions.push(subscription); } subscription.subscribed = body.subscribed; if (body.themes) subscription.themes = [...new Set(body.themes as string[])]; return { subscribed: subscription.subscribed, themes: subscription.themes }; }
        throw new CoreError(404, 'Endpoint not found.');
      });
      const latest = store.read(); const output = result && typeof result === 'object' && 'activities' in result && 'finance' in result ? projectView(latest, account, result as import('../shared/model').Project) : result && typeof result === 'object' && 'project' in result && result.project ? { ...result, project: projectView(latest, account, result.project as import('../shared/model').Project) } : result;
      json(response, 200, output);
    } catch (error) {
      const e = error as Error & { status?: number; code?: string; details?: string[] };
      const status = Number.isInteger(e.status) ? e.status! : 500;
      if (status === 500) console.error('Core request failed:', e.message);
      json(response, status, { error: status === 500 ? 'Unable to complete this request.' : e.message, code: e.code || (status === 500 ? 'INTERNAL_ERROR' : 'INVALID_REQUEST'), ...(e.details ? { details: e.details } : {}) });
    }
  };
}
export function createCoreServer(store = new Store(), options: { staticRoot?: string } = {}) {
  const server = createServer(createCoreHandler(store, options));
  return { server, store };
}
