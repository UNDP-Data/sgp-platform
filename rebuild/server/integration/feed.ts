import type { Account, CoreState, FeedRow, FeedRun, Project } from '../../shared/model';
import { can } from '../../shared/policy';
import { CoreError } from '../store';
import { now, uid } from '../domain';
import { canOperateIntegrations } from './external';
import { checksum, integrationOf, readIntegration } from './state';

/**
 * Placeholder for the daily PIMS+ copy of Quantum transactions.
 * Each sample day is built from the grants as they stand, so the same rules that will run on the real
 * feed can be seen matching, raising exceptions and ignoring a repeated row.
 */
type SourceRow = Omit<FeedRow, 'id' | 'runId' | 'match'>;
export const FEED_DAYS = ['2026-11-26', '2026-11-27', '2026-11-30'];

const projectNumber = (project: Project) => project.sourceIds[0] || project.id;
const openRequest = (project?: Project) => project?.paymentRequests.find(r => ['Requested', 'Follow-up'].includes(r.status));
function row(state: CoreState, day: string, n: number, project: Project | undefined, patch: Partial<SourceRow> & Pick<SourceRow, 'type' | 'amount' | 'description'>): SourceRow {
  const integration = readIntegration(state); const number = patch.projectNumber || (project ? projectNumber(project) : '');
  const country = patch.countryCode || project?.countryCode || number.slice(0, 3);
  return { sourceId: `QT-${day.replace(/-/g, '')}-${String(n).padStart(4, '0')}`, operatingUnit: country, countryCode: country, projectNumber: number, vendorId: project ? integration.vendorIds[project.organizationId] || '' : 'V-000000', poReference: `PO-${country}-${day.slice(2, 4)}-${String(400 + n)} / ${number}`, currency: project?.currency || 'USD', date: day, ...patch };
}
/** The rows the source would hold for a sample day. Days two and three depend on grants that exist in the review data. */
export function sampleFeedDay(state: CoreState, index: number): SourceRow[] {
  const find = (id: string) => state.projects.find(p => p.id === id); const day = FEED_DAYS[index]; const rows: SourceRow[] = []; let n = index * 10;
  const pay = (project: Project | undefined, patch: Partial<SourceRow> = {}) => { const request = openRequest(project); if (project && request) rows.push(row(state, day, ++n, project, { type: 'Payment', amount: request.amount, currency: request.currency, description: `Instalment payment, ${project.title}`, ...patch })); };
  if (index === 0) {
    const ken = find('KEN-001'), per = find('PER-001'), geo = find('GEO-001');
    pay(ken); if (ken) rows.push(row(state, day, ++n, ken, { type: 'Expenditure', amount: openRequest(ken)?.amount || 14400, description: 'Expenditure recorded against the instalment' }));
    pay(per);
    const geoRequest = openRequest(geo); if (geo && geoRequest) rows.push(row(state, day, ++n, geo, { type: 'Payment', amount: geoRequest.amount - 500, currency: geoRequest.currency, description: `Instalment payment, ${geo.title}` }));
    rows.push(row(state, day, ++n, undefined, { type: 'Obligation', amount: 9800, description: 'Purchase order raised for a community grant', projectNumber: 'KEN/SGP/OP8/2025/099', countryCode: 'KEN' }));
  } else if (index === 1) {
    pay(find('NPL-001'));
    const sen = find('SEN-001'); pay(sen, { vendorId: 'V-555010' });
    const starting = find('KEN-004'); if (starting) rows.push(row(state, day, ++n, starting, { type: 'Commitment', amount: starting.grantAmount || 0, description: 'Commitment recorded on agreement signature' }));
  } else if (index === 2) {
    pay(find('FJI-001'));
    const first = readIntegration(state).feedRows[0]; if (first) { const { id: _id, runId: _runId, match: _match, ...repeated } = first; rows.push(repeated); }
    const geo = find('GEO-001'); if (geo) rows.push(row(state, day, ++n, geo, { type: 'Payment', amount: 500, description: `Balance of instalment payment, ${geo.title}` }));
  }
  return rows;
}

/** The matching rules: project number, then vendor ID, then (for payments) an open request of the same amount. */
function match(state: CoreState, source: SourceRow): FeedRow['match'] {
  const integration = integrationOf(state);
  const project = state.projects.find(p => p.sourceIds.includes(source.projectNumber));
  if (!project) return { status: 'Exception', rule: 'Project number', reason: `No grant carries project number ${source.projectNumber}.` };
  const organization = state.organizations.find(o => o.id === project.organizationId);
  if (integration.vendorIds[project.organizationId] !== source.vendorId) return { status: 'Exception', rule: 'Vendor ID', projectId: project.id, reason: `Vendor ${source.vendorId} is not the vendor ID held for ${organization?.name || 'the grantee'} (${integration.vendorIds[project.organizationId] || 'none'}).` };
  if (source.type !== 'Payment') return { status: 'Matched', rule: 'Project number and vendor ID', projectId: project.id };
  const open = project.paymentRequests.filter(r => ['Requested', 'Follow-up'].includes(r.status) && r.currency === source.currency);
  const request = open.find(r => r.amount === source.amount);
  if (!request) return { status: 'Exception', rule: 'Payment request', projectId: project.id, reason: open.length ? `No open payment request of ${source.currency} ${source.amount.toLocaleString('en-US')}; the open request is for ${source.currency} ${open[0].amount.toLocaleString('en-US')}.` : 'There is no open payment request on this grant for the payment to settle.' };
  return { status: 'Matched', rule: 'Project number, vendor ID and open payment request', projectId: project.id, requestId: request.id, instalmentId: request.instalmentId || undefined };
}
/** Put a matched transaction on the grant, read-only, and settle the payment request it answers. */
function post(state: CoreState, feedRow: FeedRow) {
  const project = state.projects.find(p => p.id === feedRow.match.projectId); if (!project || project.finance.transactions.some(t => t.id === feedRow.id)) return;
  project.finance.transactions.push({ id: feedRow.id, sourceId: feedRow.sourceId, type: feedRow.type, amount: feedRow.amount, currency: feedRow.currency, date: feedRow.date, description: feedRow.description, source: 'Quantum fixture', projectId: project.id });
  const key = feedRow.type.toLowerCase() as 'commitment' | 'obligation' | 'expenditure' | 'payment';
  if (feedRow.currency === project.currency && feedRow.type !== 'Commitment' && feedRow.type !== 'Obligation') project.finance[key] = (project.finance[key] || 0) + feedRow.amount;
  if (!project.finance.asOf || project.finance.asOf.slice(0, 10) < feedRow.date) { project.finance.asOf = `${feedRow.date}T06:00:00.000Z`; if (project.finance.status !== 'Unavailable') project.finance.status = 'Current'; }
  const request = project.paymentRequests.find(r => r.id === feedRow.match.requestId);
  if (request) { request.status = 'Matched'; if (!request.transactionIds.includes(feedRow.id)) request.transactionIds.push(feedRow.id); request.note = `Matched to ${feedRow.sourceId} from the finance feed.`; }
  // A recorded gap that this payment closes is explained by the feed itself, not left open beside the match.
  if (request && !project.paymentRequests.some(r => ['Requested', 'Follow-up'].includes(r.status))) for (const gap of project.finance.discrepancies.filter(d => d.status === 'Open' && /no matching payment/i.test(d.description))) { gap.status = 'Explained'; gap.note = `Payment ${feedRow.sourceId} arrived with the ${feedRow.date} finance feed.`; gap.recordedBy = 'Finance feed'; }
}

export function runFeed(state: CoreState, account: Account): FeedRun {
  if (!canOperateIntegrations(account)) throw new CoreError(403, 'Running the feed needs programme administration or technical operations access.', 'FORBIDDEN');
  const integration = integrationOf(state); const index = integration.feedRuns.length;
  if (index >= FEED_DAYS.length) throw new CoreError(409, 'All sample feed days have been run. Reset the demonstration data to run them again.', 'NO_SAMPLE_LEFT');
  const source = sampleFeedDay(state, index); const runId = `FEED-${FEED_DAYS[index]}`; let matched = 0, exceptions = 0, skipped = 0;
  for (const item of source) {
    if (integration.feedRows.some(r => r.sourceId === item.sourceId)) { skipped++; continue; }
    const feedRow: FeedRow = { ...item, id: `FTX-${item.sourceId.slice(3)}`, runId, match: match(state, item) };
    integration.feedRows.push(feedRow);
    if (feedRow.match.status === 'Matched') { matched++; post(state, feedRow); } else exceptions++;
  }
  const run: FeedRun = { id: runId, businessDate: FEED_DAYS[index], ranAt: now(), ranBy: account.name, rows: source.length, matched, exceptions, checksum: checksum(source) };
  integration.feedRuns.push(run);
  if (skipped) run.rows = source.length;
  const affected = new Set(integration.feedRows.filter(r => r.runId === runId && r.match.status === 'Exception').map(r => r.countryCode));
  for (const country of affected) for (const editor of state.accounts.filter(a => can(a, 'project.edit', { agencyId: 'UNDP', countryCode: country }) && can(a, 'programme.read', { agencyId: 'UNDP', countryCode: country })))
    state.notifications.push({ id: uid('NTF'), accountId: editor.id, title: 'Finance feed: transactions to review', detail: `The ${FEED_DAYS[index]} feed left transactions for ${country} unmatched.`, href: '/core/integrations?view=feed', read: false, dueDate: null, delivery: 'In app', createdAt: run.ranAt });
  const job = state.technical.jobs.find(j => j.id === 'JOB-IMPORT'); if (job) { job.status = 'Completed'; job.updatedAt = run.ranAt; job.attempts = 1; }
  return run;
}

/** Feed rows a person may see: those of grants and countries where they hold a financial view. Technical operations see run totals only. */
export function visibleFeedRows(state: CoreState, account: Account) {
  return readIntegration(state).feedRows.filter(r => { const project = state.projects.find(p => p.id === r.match.projectId); return project ? can(account, 'finance.read', project) : can(account, 'finance.read', { agencyId: 'UNDP', countryCode: r.countryCode }); });
}

/** The country team resolves an exception: assign it to a grant, set it aside, or leave it for correction at source. */
export function resolveFeedException(state: CoreState, account: Account, id: string, body: Record<string, unknown>): FeedRow {
  const integration = integrationOf(state); const feedRow = integration.feedRows.find(r => r.id === id);
  if (!feedRow) throw new CoreError(404, 'Transaction not found.');
  if (feedRow.match.status !== 'Exception') throw new CoreError(409, 'This transaction is no longer an open exception.');
  const scope = { agencyId: 'UNDP', countryCode: feedRow.countryCode };
  const note = typeof body.note === 'string' ? body.note.trim() : '';
  const stamp = { resolvedBy: account.id, resolvedByName: account.name, resolvedAt: now(), note };
  if (body.action === 'assign') {
    const project = state.projects.find(p => p.id === body.projectId);
    if (!project || !can(account, 'project.edit', project) || !can(account, 'finance.read', project)) throw new CoreError(403, 'Choose a grant you manage.', 'FORBIDDEN');
    if (project.countryCode !== feedRow.countryCode) throw new CoreError(422, 'Choose a grant in the country the transaction was recorded for.');
    if (!note) throw new CoreError(422, 'Add a note on why this transaction belongs to the grant.');
    const request = body.requestId ? project.paymentRequests.find(r => r.id === body.requestId && ['Requested', 'Follow-up'].includes(r.status)) : undefined;
    if (body.requestId && !request) throw new CoreError(422, 'Choose an open payment request of this grant.');
    if (request && (feedRow.type !== 'Payment' || request.currency !== feedRow.currency)) throw new CoreError(422, 'Only a payment in the same currency can settle a payment request.');
    feedRow.match = { ...feedRow.match, ...stamp, status: 'Resolved', resolution: 'Assigned to grant', projectId: project.id, requestId: request?.id, instalmentId: request?.instalmentId || undefined };
    post(state, feedRow);
    if (request && request.amount !== feedRow.amount) request.note = `Matched to ${feedRow.sourceId} by the country team; the amount differs from the request (${feedRow.currency} ${feedRow.amount.toLocaleString('en-US')} paid).`;
  } else if (body.action === 'dismiss') {
    if (!can(account, 'project.edit', scope)) throw new CoreError(403, 'Only the country team can set a transaction aside.', 'FORBIDDEN');
    if (!note) throw new CoreError(422, 'Add a note on why this is not a grant transaction.');
    feedRow.match = { ...feedRow.match, ...stamp, status: 'Dismissed', resolution: 'Not an SGP grant transaction' };
  } else if (body.action === 'source') {
    if (!can(account, 'project.edit', scope)) throw new CoreError(403, 'Only the country team can refer a transaction back to source.', 'FORBIDDEN');
    if (!note) throw new CoreError(422, 'Add a note on what needs correcting in Quantum.');
    feedRow.match = { ...feedRow.match, ...stamp, resolution: 'Awaiting correction at source' };
  } else throw new CoreError(422, 'Choose how to resolve the transaction.');
  return feedRow;
}
