import { beforeEach, describe, expect, it } from 'vitest';
import type { CoreState, FinancialSourceBatch } from '../shared/model';
import { createFixtures } from '../shared/fixtures';
import { applyFinancialBatch, recordFinancialFailure, retryFinanceSource } from '../server/financial-source';
import { buildReportSnapshot } from '../server/reporting';

let state: CoreState;
beforeEach(() => { state = createFixtures(); });
describe('typed financial source adapter', () => {
  it('reconciles every fixture aggregate with its corresponding source rows', () => {
    for (const project of state.projects.filter(project => project.finance.status !== 'Unavailable')) {
      for (const [metric, type] of [['commitment', 'Commitment'], ['obligation', 'Obligation'], ['expenditure', 'Expenditure'], ['payment', 'Payment']] as const) {
        expect(project.finance.transactions.filter(row => row.type === type).reduce((sum, row) => sum + row.amount, 0)).toBe(project.finance[metric]);
      }
    }
    expect(state.projects[2].finance).toMatchObject({ asOf: null, commitment: null, obligation: null, expenditure: null, payment: null });
  });
  it('imports a source snapshot idempotently without changing requests, notes or source IDs', () => {
    const project = state.projects[0], batch = state.financeSourceFixtures![0], requests = structuredClone(project.paymentRequests), notes = structuredClone(project.finance.discrepancies);
    expect(applyFinancialBatch(project, batch).changed).toBe(true); const accepted = structuredClone(project);
    expect(applyFinancialBatch(project, batch).changed).toBe(false); expect(project).toEqual(accepted);
    expect(project.paymentRequests).toEqual(requests); expect(project.finance.discrepancies).toEqual(notes);
    expect(project.finance.transactions.map(row => row.sourceId).sort()).toEqual(batch.rows.map(row => row.sourceId).sort());
    const invalid = structuredClone(batch); invalid.rows[0].amount = 123;
    expect(() => applyFinancialBatch(project, invalid)).toThrow(/cannot be overwritten/); expect(project.finance.imports).toHaveLength(1);
  });
  it('keeps mixed currencies unaggregated and distinguishes missing rows from actual zero', () => {
    const project = state.projects[0]; const batch: FinancialSourceBatch = { id: 'mixed', source: 'Quantum fixture', projectId: project.id, asOf: '2026-10-21T08:00:00Z', rows: [{ sourceId: 'USD-0', type: 'Commitment', amount: 0, currency: 'USD', date: '2026-10-20', description: '' }, { sourceId: 'USD-1', type: 'Payment', amount: 50, currency: 'USD', date: '2026-10-20', description: '' }, { sourceId: 'EUR-1', type: 'Payment', amount: 70, currency: 'EUR', date: '2026-10-20', description: '' }] };
    applyFinancialBatch(project, batch); expect(project.finance.commitment).toBe(0); expect(project.finance.payment).toBeNull(); expect(project.finance.expenditure).toBeNull();
    expect(project.finance.transactions.map(row => row.currency)).toContain('EUR');
    expect(buildReportSnapshot([project], '2026-10-21').projects[0].finance).not.toHaveProperty('imports');
  });
  it('rejects duplicate/malformed rows before mutation and retains accepted history after a failed refresh', () => {
    const project = state.projects[0], original = structuredClone(project), batch = structuredClone(state.financeSourceFixtures![0]); batch.rows.push(batch.rows[0]);
    expect(() => applyFinancialBatch(project, batch)).toThrow(/duplicate/); expect(project).toEqual(original);
    applyFinancialBatch(project, state.financeSourceFixtures![0]); const accepted = structuredClone(project.finance.transactions);
    recordFinancialFailure(project, 'Source unavailable'); expect(project.finance.status).toBe('Stale'); expect(project.finance.transactions).toEqual(accepted); expect(project.finance.imports).toHaveLength(2);
    expect(project.finance.imports![0].rows).toEqual(accepted); expect(project.finance.imports![1].status).toBe('Failed');
  });
  it('allows IT replay while returning only status counts and marks incomplete refreshes failed', () => {
    const it = state.accounts.find(account => account.id === 'it')!;
    const result = retryFinanceSource(state, it, 'JOB-IMPORT'); expect(result).toMatchObject({ imported: 5, failed: 1, externalRequests: 0 }); expect(result.job.status).toBe('Failed');
    expect(JSON.stringify(result)).not.toContain('amount'); expect(JSON.stringify(result)).not.toContain('KEN-001');
    expect(retryFinanceSource(state, it, 'JOB-IMPORT')).toMatchObject({ imported: 0, unchanged: 5, failed: 1 });
    expect(() => retryFinanceSource(state, state.accounts.find(account => account.id === 'amina')!, 'JOB-IMPORT')).toThrow(/Technical/);
  });
});
