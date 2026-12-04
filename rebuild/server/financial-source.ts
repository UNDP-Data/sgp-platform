import { createHash } from 'node:crypto';
import type { Account, CoreState, FinancialSourceBatch, FinancialTransaction, Project } from '../shared/model';
import { can } from '../shared/policy';

export class FinancialSourceError extends Error { constructor(message: string, readonly status = 422) { super(message); } }
export interface FinancialSourceAdapter { load(projectId: string): FinancialSourceBatch; }
export class FixtureFinancialSource implements FinancialSourceAdapter {
  constructor(private readonly batches: readonly FinancialSourceBatch[]) {}
  load(projectId: string): FinancialSourceBatch {
    const batch = this.batches.find(item => item.projectId === projectId);
    if (!batch) throw new FinancialSourceError('No verified source fixture is available.');
    return structuredClone(batch);
  }
}
const fingerprint = (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex');
function checkedDate(value: string) { return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value; }

/** Accept a complete typed source snapshot; imported rows are never edited as local corrections. */
export function applyFinancialBatch(project: Project, batch: FinancialSourceBatch) {
  if (batch.projectId !== project.id || batch.source !== 'Quantum fixture' || !batch.id || Number.isNaN(Date.parse(batch.asOf))) throw new FinancialSourceError('Invalid financial source identity or date.');
  if (project.finance.asOf && batch.asOf < project.finance.asOf) throw new FinancialSourceError('The source snapshot is older than the last accepted snapshot.', 409);
  const identifiers = new Set<string>();
  for (const row of batch.rows) {
    if (!row.sourceId || identifiers.has(row.sourceId) || !['Commitment', 'Obligation', 'Expenditure', 'Payment'].includes(row.type) || !Number.isFinite(row.amount) || !/^[A-Z]{3}$/.test(row.currency) || !checkedDate(row.date) || row.date > batch.asOf.slice(0, 10)) throw new FinancialSourceError('A financial source row has an invalid or duplicate identifier, measure, currency or date.');
    identifiers.add(row.sourceId);
  }
  const ordered = [...batch.rows].sort((a, b) => a.sourceId.localeCompare(b.sourceId)); const checksum = fingerprint({ projectId: batch.projectId, asOf: batch.asOf, rows: ordered });
  const prior = project.finance.imports?.find(entry => entry.batchId === batch.id && entry.status === 'Imported');
  if (prior && prior.checksum !== checksum) throw new FinancialSourceError('An accepted source batch cannot be overwritten. Use a new source version.', 409);
  if (prior) {
    project.finance.status = 'Current'; project.finance.error = null;
    return { changed: false, rows: prior.rowCount, checksum };
  }
  const rows: FinancialTransaction[] = ordered.map(row => ({ ...row, id: project.finance.transactions.find(existing => existing.sourceId === row.sourceId)?.id || `QT-${fingerprint([project.id, row.sourceId]).slice(0, 18)}`, source: 'Quantum fixture', projectId: project.id }));
  const total = (type: FinancialTransaction['type']) => { const matching = rows.filter(row => row.type === type); return !matching.length || matching.some(row => row.currency !== project.currency) ? null : matching.reduce((sum, row) => sum + row.amount, 0); };
  const before = { asOf: project.finance.asOf, source: project.finance.source };
  project.finance = { ...project.finance, source: 'Quantum · synthetic adapter', asOf: batch.asOf, status: 'Current', error: null, transactions: rows, commitment: total('Commitment'), obligation: total('Obligation'), expenditure: total('Expenditure'), payment: total('Payment'), imports: [...(project.finance.imports || []), { batchId: batch.id, asOf: batch.asOf, checksum, status: 'Imported', at: new Date().toISOString(), rowCount: rows.length, error: null, rows: structuredClone(rows) }] };
  project.version++; project.updatedAt = new Date().toISOString();
  project.history.push({ id: `finance-${checksum.slice(0, 18)}`, at: project.updatedAt, actorId: 'financial-source', actorName: 'Financial source adapter', assignmentId: '', action: 'financial-source.import', summary: 'Imported an identified financial source snapshot', before, after: { asOf: batch.asOf, source: batch.source, checksum, rowCount: rows.length } });
  return { changed: true, rows: rows.length, checksum };
}

export function recordFinancialFailure(project: Project, message: string, batchId = 'unavailable') {
  const at = new Date().toISOString();
  project.finance.status = project.finance.asOf ? 'Stale' : 'Unavailable'; project.finance.error = message;
  project.finance.imports = [...(project.finance.imports || []), { batchId, asOf: project.finance.asOf, checksum: '', status: 'Failed', at, rowCount: 0, error: message }];
  project.version++; project.updatedAt = at;
}

/** IT sees job counts and failures, never imported balances or individual source rows. */
export function retryFinanceSource(state: CoreState, account: Account, jobId: string, adapter: FinancialSourceAdapter = new FixtureFinancialSource(state.financeSourceFixtures || [])) {
  if (!can(account, 'system.retry')) throw new FinancialSourceError('Technical integration access is required.', 403);
  const job = state.technical.jobs.find(item => item.id === jobId); if (!job || jobId !== 'JOB-IMPORT') throw new FinancialSourceError('Financial source job unavailable.', 404);
  const result = { imported: 0, unchanged: 0, failed: 0, source: 'Quantum fixture', externalRequests: 0 };
  for (const project of state.projects) {
    try { const batch = adapter.load(project.id); const outcome = applyFinancialBatch(project, batch); result[outcome.changed ? 'imported' : 'unchanged']++; }
    catch (error) { recordFinancialFailure(project, (error as Error).message); result.failed++; }
  }
  job.attempts++; job.updatedAt = new Date().toISOString(); job.status = result.failed ? 'Failed' : 'Completed';
  const service = state.technical.services.find(item => item.id === 'quantum'); if (service) { service.status = result.failed ? 'Attention' : 'Healthy'; service.detail = `Synthetic source: ${result.imported} imported, ${result.unchanged} unchanged, ${result.failed} failed.`; }
  return { job: structuredClone(job), ...result };
}
