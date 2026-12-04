import { randomUUID } from 'node:crypto';
import type { Account, Asset, CoreState, HistoryEvent, NewsletterDraft, Publication } from '../shared/model';
import { assignmentFor, can, type Action } from '../shared/policy';
import { readReport, reportMeasures } from './reporting';

type Body = Record<string, unknown>;
export class PublicationError extends Error { constructor(message: string, readonly status = 422) { super(message); } }
const clone = <T>(value: T): T => structuredClone(value);
const now = () => new Date().toISOString();
const id = (prefix: string) => `${prefix}-${randomUUID()}`;
const text = (value: unknown, fallback = '') => typeof value === 'string' ? value.trim().slice(0, 60000) : fallback;
const stringIds = (value: unknown): string[] => Array.isArray(value) && value.every(item => typeof item === 'string') ? [...new Set(value as string[])] : [];
function contentMetadata(body: Body, current?: Publication) {
  const externalUrl = 'externalUrl' in body ? text(body.externalUrl) : current?.externalUrl || '';
  if (externalUrl) { let url: URL; try { url = new URL(externalUrl); } catch { throw new PublicationError('Enter a complete external article URL.'); } if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) throw new PublicationError('Use an HTTP or HTTPS article URL without embedded credentials.'); }
  const kind = (body.kind || current?.kind) as Publication['kind'] | undefined; let event = current?.event, partnership = current?.partnership;
  if ('event' in body && body.event && typeof body.event === 'object') { const e = body.event as Body; const startsAt = text(e.startsAt), endsAt = text(e.endsAt); if (!/^\d{4}-\d{2}-\d{2}/.test(startsAt)) throw new PublicationError('Enter the date of the event.'); if (endsAt && endsAt < startsAt) throw new PublicationError('The event ends after it starts.'); const registrationUrl = text(e.registrationUrl); if (registrationUrl && !/^https?:\/\//i.test(registrationUrl)) throw new PublicationError('Enter the registration link as a full address.'); event = { startsAt: startsAt.slice(0, 16), endsAt: endsAt.slice(0, 16) || undefined, place: text(e.place).slice(0, 200), registrationUrl: registrationUrl || undefined }; }
  if ('partnership' in body && body.partnership && typeof body.partnership === 'object') { const p = body.partnership as Body; partnership = { name: text(p.name).slice(0, 200), partners: stringIds(p.partners).map(x => x.trim().slice(0, 120)).filter(Boolean).slice(0, 20) }; if (!partnership.name) throw new PublicationError('Name the partnership.'); }
  return { ...(kind === 'Event' && event ? { event } : {}), ...(kind === 'Partnership page' && partnership ? { partnership } : {}), externalUrl, sourceLabel: 'sourceLabel' in body ? text(body.sourceLabel).slice(0, 200) : current?.sourceLabel || '', tags: 'tags' in body ? stringIds(body.tags).map(tag => tag.trim().slice(0, 100)).filter(Boolean).slice(0, 30) : current?.tags || [], featured: typeof body.featured === 'boolean' ? body.featured : current?.featured || false, keyResource: typeof body.keyResource === 'boolean' ? body.keyResource : current?.keyResource || false };
}
/** Validate the authored document separately from the release metadata. */
export function newsletterDocument(value: unknown): NewsletterDraft {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new PublicationError('Choose a newsletter template and add sections.');
  const draft = value as Record<string, unknown>;
  if (!['digest', 'field-notes', 'learning'].includes(draft.template as string)) throw new PublicationError('Choose a supported newsletter template.');
  if (!Array.isArray(draft.sections) || draft.sections.length > 40) throw new PublicationError('A newsletter supports up to 40 sections.');
  const bounded = (value: unknown, name: string, limit: number) => {
    if (typeof value !== 'string' || value.length > limit) throw new PublicationError(`${name}: use text up to ${limit} characters.`);
    return value.trim();
  };
  const seen = new Set<string>();
  const sections: NewsletterDraft['sections'] = draft.sections.map(value => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new PublicationError('Invalid newsletter section.');
    const section = value as Record<string, unknown>;
    const sectionId = bounded(section.id, 'Section ID', 100);
    if (!sectionId || seen.has(sectionId) || !['text', 'quote', 'link'].includes(section.kind as string)) throw new PublicationError('Each supported section needs a unique ID.');
    seen.add(sectionId);
    const result: NewsletterDraft['sections'][number] = { id: sectionId, kind: section.kind as NewsletterDraft['sections'][number]['kind'], heading: bounded(section.heading, 'Section heading', 250), text: bounded(section.text, 'Section text', 12000) };
    for (const field of ['href', 'label', 'attribution'] as const) if (section[field] !== undefined) result[field] = bounded(section[field], field, field === 'href' ? 2048 : 250);
    if (result.href) { let url: URL; try { url = new URL(result.href); } catch { throw new PublicationError('Enter a complete newsletter link.'); } if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) throw new PublicationError('Use an HTTP or HTTPS newsletter link without embedded credentials.'); }
    return result;
  });
  return { template: draft.template as NewsletterDraft['template'], subject: bounded(draft.subject, 'Subject', 200), preheader: bounded(draft.preheader, 'Preheader', 300), sections };
}
function newsletterHasContent(publication: Publication) { return Boolean(publication.newsletter?.sections.some(section => section.text || section.kind === 'link' && section.href)); }
function getPublication(state: CoreState, account: Account, publicationId: string, action: Action): Publication {
  const publication = state.publications.find(item => item.id === publicationId);
  if (!publication || !can(account, action, publication)) throw new PublicationError('Publication unavailable for your assignment.', 403);
  return publication;
}
function version(publication: Publication, body: Body) {
  if (!Number.isInteger(body.expectedVersion) || body.expectedVersion !== publication.version) throw new PublicationError('This publication changed. Reload before saving.', 409);
}
function history(state: CoreState, publication: Publication, account: Account, action: Action, summary: string, before?: unknown) {
  const at = now();
  const event: HistoryEvent = { id: id('event'), at, actorId: account.id, actorName: account.name, assignmentId: assignmentFor(account, action, publication)?.id || '', action, summary, before, after: { status: publication.status, version: publication.version, approvedVersion: publication.approvedVersion } };
  publication.updatedAt = at; publication.history.push(event); state.audit.push(clone(event));
}
function reviewNotifications(state: CoreState, publication: Publication) {
  const prefix = `publication-review:${publication.id}:`;
  for (const notice of state.notifications.filter(notice => notice.id.startsWith(prefix))) notice.read = true;
  const recipients = publication.status === 'In review' ? state.accounts.filter(account => can(account, 'content.release', publication)) : publication.status === 'Returned' ? state.accounts.filter(account => account.id === publication.ownerId && can(account, 'content.edit', publication)) : [];
  for (const recipient of recipients) {
    const notification = { id: `${prefix}${recipient.id}`, accountId: recipient.id, title: publication.status === 'Returned' ? 'Publication returned' : 'Publication ready for review', detail: publication.title, href: `/core/publishing?item=${encodeURIComponent(publication.id)}`, read: false, dueDate: null, delivery: 'In app' as const, createdAt: now() };
    const existing = state.notifications.find(notice => notice.id === notification.id); if (existing) Object.assign(existing, notification); else state.notifications.push(notification);
  }
}
function assetsFor(state: CoreState, account: Account, publication: Publication): Asset[] {
  return publication.assetIds.map(assetId => {
    const asset = state.assets.find(item => item.id === assetId);
    if (!asset || !can(account, 'file.read', asset) || asset.classification === 'Restricted' || asset.agencyId !== publication.agencyId || asset.countryCode !== publication.countryCode) throw new PublicationError('A selected asset is unavailable for this publication.', 403);
    return asset;
  });
}
function eligibleAsset(asset: Asset) {
  if (asset.rights !== 'Cleared' || !['Granted', 'Not required'].includes(asset.consent) || !asset.credit.trim()) throw new PublicationError(`${asset.name}: confirm rights, consent and credit before release.`);
  if (!['Approved', 'Published'].includes(asset.publicationStatus)) throw new PublicationError(`${asset.name}: public sharing has not been approved.`);
  if (asset.classification === 'Restricted' || asset.availability === 'Missing' || !asset.versions.length) throw new PublicationError(`${asset.name}: an approved available version is required.`);
}
function validateSources(state: CoreState, account: Account, publication: Publication) {
  if (publication.kind !== 'Newsletter') return;
  if (!publication.sourceIds?.length && !publication.body.trim() && !newsletterHasContent(publication)) throw new PublicationError('Add original newsletter content or select approved stories.');
  if (publication.newsletter && !publication.newsletter.subject.trim()) throw new PublicationError('Add the newsletter subject before review.');
  if (publication.newsletter?.sections.some(section => section.kind === 'link' && (!section.href || !section.label))) throw new PublicationError('Complete the link and button label before review.');
  for (const sourceId of publication.sourceIds || []) {
    const source = state.publications.find(item => item.id === sourceId);
    if (!source || source.id === publication.id || !['Story', 'Resource'].includes(source.kind) || !source.published || !source.projection || !can(account, 'content.read', source)) throw new PublicationError('A selected newsletter item is not a published story or resource available to your assignment.');
  }
}
function candidateProjection(state: CoreState, account: Account, publication: Publication): NonNullable<Publication['projection']> {
  if (publication.kind === 'Event' && !publication.event) throw new PublicationError('Add the date and place of the event before review.');
  if (publication.kind === 'Partnership page' && !publication.partnership) throw new PublicationError('Name the partnership before review.');
  if (!publication.title || !publication.body && !publication.externalUrl && !newsletterHasContent(publication) && !publication.sourceIds?.length) throw new PublicationError('Add a title and content or an external article before review.');
  validateSources(state, account, publication);
  const sourceItems = publication.kind === 'Newsletter' ? (publication.sourceIds || []).map(sourceId => { const source = state.publications.find(item => item.id === sourceId)!; return { id: source.id, title: source.projection!.title, summary: source.projection!.summary, publishedAt: source.projection!.publishedAt }; }) : undefined;
  return { scope: { agencyId: publication.agencyId, countryCode: publication.countryCode, countryName: state.projects.find(project => project.countryCode === publication.countryCode && project.agencyId === publication.agencyId)?.countryName || publication.countryCode }, title: publication.title, summary: publication.summary, body: publication.body, ...contentMetadata({}, publication), assets: assetsFor(state, account, publication).map(asset => { eligibleAsset(asset); const approved = asset.versions.at(-1)!; return { id: asset.id, name: asset.name, credit: asset.credit, versionId: approved.id, mime: approved.mime, description: asset.description }; }), publishedAt: '', ...(publication.newsletter ? { newsletter: clone(publication.newsletter) } : {}), ...(sourceItems ? { sourceItems } : {}), ...(publication.portfolio ? { portfolio: clone(publication.portfolio) } : {}) };
}

/** The report approves evidence; this separate draft still needs explicit public release. */
function portfolioFromReport(state: CoreState, account: Account, sourceReportId: string) {
  const report = readReport(state, account, sourceReportId);
  if (report.status !== 'Approved' || !report.snapshot) throw new PublicationError('Select an approved report for the public portfolio snapshot.');
  const capturedDefinitions = (report.snapshot as typeof report.snapshot & { indicatorDefinitions?: CoreState['indicators'] }).indicatorDefinitions;
  if (!capturedDefinitions) throw new PublicationError('This report has no frozen indicator definitions. Create an approved snapshot first.');
  const measures = reportMeasures(report.snapshot, capturedDefinitions);
  const portfolio: NonNullable<Publication['portfolio']> = { sourceChecksum: report.snapshot.checksum, cutoff: report.cutoff, capturedAt: report.snapshot.generatedAt, projectCount: measures.projectCount, countries: [...new Set(report.snapshot.projects.map(project => project.countryName))].sort(), indicators: measures.indicators.map(indicator => ({ name: indicator.name, unit: indicator.unit, value: indicator.value, missing: indicator.missing, reason: indicator.reason })) };
  const summary = `As of ${portfolio.cutoff} · ${portfolio.projectCount} projects · ${portfolio.countries.length} countries`;
  const body = [summary, ...portfolio.indicators.map(indicator => `${indicator.name}: ${indicator.value === null ? 'Not aggregated' : indicator.value} ${indicator.value === null ? '' : indicator.unit}${indicator.missing ? ` (${indicator.missing} missing)` : ''}${indicator.reason ? ` — ${indicator.reason}` : ''}`)].join('\n');
  return { portfolio, summary, body, countryCode: report.countryCode, agencyId: report.agencyId };
}

export function createPublication(state: CoreState, account: Account, body: Body): Publication {
  const sourceReportId = typeof body.sourceReportId === 'string' ? body.sourceReportId : undefined;
  const sourcePortfolio = sourceReportId ? portfolioFromReport(state, account, sourceReportId) : undefined;
  if (sourcePortfolio) body = { ...body, countryCode: body.countryCode || sourcePortfolio.countryCode, agencyId: sourcePortfolio.agencyId, kind: body.kind === 'Country page' ? 'Country page' : 'Resource', summary: sourcePortfolio.summary, body: sourcePortfolio.body, title: body.title || `Portfolio · ${sourcePortfolio.portfolio.cutoff}` };
  const at = now(); const project = typeof body.projectId === 'string' ? state.projects.find(item => item.id === body.projectId) : undefined;
  const countryCode = project?.countryCode || text(body.countryCode); const agencyId = project?.agencyId || text(body.agencyId, 'UNDP');
  const kind: Publication['kind'] = ['Story', 'Country page', 'Newsletter', 'Resource', 'Event', 'Partnership page'].includes(body.kind as string) ? body.kind as Publication['kind'] : 'Story';
  const publication: Publication = { id: id('publication'), countryCode, agencyId, projectId: project?.id, organizationId: project?.organizationId, ownerId: account.id, title: text(body.title), kind, summary: text(body.summary), body: text(body.body), assetIds: stringIds(body.assetIds), sourceIds: stringIds(body.sourceIds), status: 'Draft', audience: 'Public', published: false, publishedAt: null, approvedVersion: null, projection: null, approvedProjection: null, comments: [], version: 1, createdAt: at, updatedAt: at, history: [] };
  if (!countryCode || !can(account, 'content.edit', publication)) throw new PublicationError('You cannot create content for this scope.', 403);
  if (body.projectId && !project) throw new PublicationError('Project unavailable.', 404);
  if (project && !can(account, 'project.read', project)) throw new PublicationError('Project unavailable for your assignment.', 403);
  if (sourcePortfolio) { publication.sourceReportId = sourceReportId; publication.portfolio = sourcePortfolio.portfolio; }
  Object.assign(publication, contentMetadata({ ...body, kind }));
  if (body.newsletter !== undefined) { if (kind !== 'Newsletter') throw new PublicationError('Newsletter sections belong to a newsletter.'); publication.newsletter = newsletterDocument(body.newsletter); }
  assetsFor(state, account, publication);
  state.publications.push(publication); history(state, publication, account, 'content.edit', 'Created content draft'); return clone(publication);
}
export function updatePublication(state: CoreState, account: Account, publicationId: string, body: Body): Publication {
  const publication = getPublication(state, account, publicationId, 'content.edit'); version(publication, body);
  if (publication.status === 'In review') throw new PublicationError('Return the item before editing a submitted version.', 409);
  const before = { title: publication.title, body: publication.body, status: publication.status, version: publication.version };
  const candidate = clone(publication);
  for (const field of ['title', 'summary', 'body'] as const) if (field in body) candidate[field] = text(body[field]);
  if ('assetIds' in body) candidate.assetIds = stringIds(body.assetIds);
  if ('sourceIds' in body) candidate.sourceIds = stringIds(body.sourceIds);
  if ('newsletter' in body) { if (publication.kind !== 'Newsletter') throw new PublicationError('Newsletter sections belong to a newsletter.'); candidate.newsletter = newsletterDocument(body.newsletter); }
  if (typeof body.sourceReportId === 'string') {
    const source = portfolioFromReport(state, account, body.sourceReportId);
    if (source.countryCode !== publication.countryCode || source.agencyId !== publication.agencyId) throw new PublicationError('Select a report for this programme.', 403);
    candidate.sourceReportId = body.sourceReportId; candidate.portfolio = source.portfolio; candidate.summary = source.summary; candidate.body = source.body;
  }
  Object.assign(candidate, contentMetadata(body, publication));
  assetsFor(state, account, candidate);
  Object.assign(publication, candidate, { status: 'Draft', approvedVersion: null, approvedProjection: null, version: publication.version + 1 });
  // Existing live projection stays unchanged while its next version is drafted.
  history(state, publication, account, 'content.edit', 'Saved content draft', before); return clone(publication);
}
export function transitionPublication(state: CoreState, account: Account, publicationId: string, action: 'submit' | 'return' | 'approve' | 'publish', body: Body): Publication {
  const permission = action === 'submit' ? 'content.edit' : 'content.release';
  const publication = getPublication(state, account, publicationId, permission); version(publication, body);
  const before = { status: publication.status, version: publication.version, publishedAt: publication.publishedAt };
  if (action === 'submit') {
    if (!['Draft', 'Returned'].includes(publication.status)) throw new PublicationError('Only draft or returned content can be submitted.', 409);
    candidateProjection(state, account, publication); publication.status = 'In review';
  } else if (action === 'return') {
    if (publication.status !== 'In review') throw new PublicationError('Only submitted content can be returned.', 409);
    const note = text(body.note || body.reason || body.comment); if (!note) throw new PublicationError('Explain what needs to change.');
    publication.comments.push({ id: id('comment'), authorId: account.id, authorName: account.name, text: note, at: now() });
    publication.status = 'Returned'; publication.approvedVersion = null; publication.approvedProjection = null;
  } else if (action === 'approve') {
    if (publication.status !== 'In review') throw new PublicationError('Only submitted content can be approved.', 409);
    publication.approvedProjection = candidateProjection(state, account, publication);
    publication.status = 'Approved'; publication.approvedVersion = publication.version + 1;
  } else {
    if (publication.status !== 'Approved' || publication.approvedVersion !== publication.version || !publication.approvedProjection) throw new PublicationError('Approve this exact version before publishing.', 409);
    validateSources(state, account, publication);
    for (const frozen of publication.approvedProjection.assets) {
      const asset = assetsFor(state, account, publication).find(item => item.id === frozen.id);
      if (!asset) throw new PublicationError('An approved asset is unavailable.');
      eligibleAsset(asset);
      if (!asset.versions.some(item => item.id === frozen.versionId)) throw new PublicationError('The approved asset version is unavailable.');
    }
    const at = now(); publication.projection = { ...clone(publication.approvedProjection), publishedAt: at };
    publication.publishedAt = at; publication.published = true; publication.status = 'Published';
  }
  publication.version += 1; history(state, publication, account, permission, action === 'publish' ? 'Released approved local public projection' : `${action[0].toUpperCase()}${action.slice(1)} content version`, before);
  reviewNotifications(state, publication);
  return clone(publication);
}

/** A strict public allowlist; no internal text, scope, history, location or financial payload. */
export function publicProjection(state: CoreState): ({ id: string; kind: Publication['kind'] } & NonNullable<Publication['projection']>)[] {
  return state.publications.filter(publication => publication.published === true && publication.projection).map(publication => {
    const projection = publication.projection!;
    const assets = projection.assets.filter(frozen => {
      const asset = state.assets.find(item => item.id === frozen.id);
      return asset && asset.availability !== 'Missing' && asset.classification !== 'Restricted' && asset.rights === 'Cleared' && ['Granted', 'Not required'].includes(asset.consent) && ['Approved', 'Published'].includes(asset.publicationStatus) && asset.versions.some(version => version.id === frozen.versionId);
    });
    return { id: publication.id, kind: publication.kind, title: projection.title, summary: projection.summary, body: projection.body, externalUrl: projection.externalUrl || '', sourceLabel: projection.sourceLabel || '', tags: clone(projection.tags || []), featured: projection.featured || false, keyResource: projection.keyResource || false, assets: clone(assets), publishedAt: projection.publishedAt, ...(projection.scope ? { scope: clone(projection.scope) } : {}), ...(projection.newsletter ? { newsletter: clone(projection.newsletter) } : {}), ...(projection.sourceItems ? { sourceItems: clone(projection.sourceItems) } : {}), ...(projection.portfolio ? { portfolio: clone(projection.portfolio) } : {}) };
  });
}

export function newsletterPreview(state: CoreState, account: Account, publicationId: string): { title: string; introduction: string; items: { id: string; title: string; summary: string }[] } {
  const publication = getPublication(state, account, publicationId, 'content.read');
  if (publication.kind !== 'Newsletter') throw new PublicationError('Select a newsletter.');
  validateSources(state, account, publication);
  const frozen = publication.status === 'Approved' ? publication.approvedProjection : publication.status === 'Published' ? publication.projection : null;
  return { title: frozen?.title || publication.title, introduction: frozen?.body || publication.body, items: frozen?.sourceItems ? clone(frozen.sourceItems) : (publication.sourceIds || []).map(sourceId => { const source = state.publications.find(item => item.id === sourceId)!; return { id: source.id, title: source.projection!.title, summary: source.projection!.summary }; }) };
}
/** Subscribers who receive an issue: those subscribed with no theme chosen, or with a theme the issue is tagged with. */
export function newsletterAudience(state: CoreState, publication: Publication) {
  const tags = (publication.tags || []).map(t => t.toLowerCase());
  return state.subscriptions.filter(s => s.subscribed && (!s.themes.length || !tags.length || s.themes.some(theme => tags.includes(theme.toLowerCase()))));
}
export function newsletterDryRun(state: CoreState, account: Account, publicationId: string, body: Body): NonNullable<Publication['delivery']> {
  const publication = getPublication(state, account, publicationId, 'content.edit'); version(publication, body); newsletterPreview(state, account, publicationId);
  const recipients = newsletterAudience(state, publication).length;
  const delivery: NonNullable<Publication['delivery']> = { mode: 'Dry run', status: 'Prepared', eligibleRecipients: recipients, excludedRecipients: state.subscriptions.length - recipients, sent: 0, at: now(), message: 'Test audience prepared. No messages sent.' };
  publication.delivery = delivery;
  if (publication.status === 'Approved' && publication.approvedVersion === publication.version) publication.approvedVersion += 1;
  publication.version += 1; history(state, publication, account, 'content.edit', 'Prepared newsletter test audience'); return clone(delivery);
}
