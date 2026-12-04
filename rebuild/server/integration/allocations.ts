import type { Account, Allocation, CoreState } from '../../shared/model';
import { RATE_TABLE, cofinancingSummary, reconcile, toUsd, round2 } from '../../shared/finance';
import { can } from '../../shared/policy';
import { now } from '../domain';

/**
 * Placeholder for the country allocations held in PIMS+.
 * Each sample figure is built from the grants on record so the dashboard has something to reconcile against.
 * The live build replaces `allocationsFor` with a read of the PIMS+ allocation table; nothing else changes.
 */
export const ALLOCATION_SOURCE = 'PIMS+ allocations (sample)';
export function allocationsFor(state: CoreState, countryCode: string): Allocation[] {
  const grants = state.projects.filter(p => p.countryCode === countryCode && p.agencyId === 'UNDP'); if (!grants.length) return [];
  const phases = [...new Set(grants.map(p => p.phases[0] || 'OP8'))].sort();
  return phases.flatMap(phase => {
    const inPhase = grants.filter(p => (p.phases[0] || 'OP8') === phase);
    return (['CORE', 'STAR'] as const).map(funding => {
      const approved = inPhase.filter(p => (p.funding || 'CORE') === funding).reduce((s, p) => s + (toUsd(p.grantAmount, p.currency) || 0), 0);
      return { countryCode, phase, funding, amount: funding === 'CORE' ? Math.ceil((approved * 1.25 + 1) / 50000) * 50000 : approved ? Math.ceil(approved / 50000) * 50000 : 0, currency: 'USD', source: ALLOCATION_SOURCE, asOf: '2026-11-01' };
    }).filter(a => a.amount > 0);
  });
}

/** The finance dashboard: one row per country, every figure with its source, and the open reconciliation checks behind it. */
export function financeOverview(state: CoreState, account: Account) {
  const today = now().slice(0, 10);
  const visible = state.projects.filter(p => can(account, 'project.read', p) && can(account, 'finance.read', p));
  const countries = [...new Set(visible.map(p => p.countryCode))].sort().map(countryCode => {
    const grants = visible.filter(p => p.countryCode === countryCode); const usd = (pick: (p: typeof grants[number]) => number | null) => round2(grants.reduce((s, p) => s + (toUsd(pick(p), p.currency) || 0), 0));
    const whole = can(account, 'programme.read', { agencyId: 'UNDP', countryCode });
    const allocations = whole ? allocationsFor(state, countryCode) : []; const allocated = allocations.reduce((s, a) => s + a.amount, 0);
    const approved = usd(p => p.grantAmount);
    const checks = grants.flatMap(p => reconcile(p, state.reports, today).map(c => ({ ...c, projectId: p.id, projectTitle: p.title })));
    return { countryCode, countryName: grants[0].countryName, grants: grants.length, allocations, allocated: whole ? allocated : null, approved, committed: usd(p => p.finance.commitment), paid: usd(p => p.finance.payment), spent: usd(p => p.finance.expenditure),
      unprogrammed: whole ? round2(allocated - approved) : null, cofinancingReceived: round2(grants.reduce((s, p) => s + cofinancingSummary(p).receivedUsd, 0)), cofinancingCommitted: round2(grants.reduce((s, p) => s + cofinancingSummary(p).committedUsd, 0)),
      missingRates: [...new Set(grants.flatMap(p => [...cofinancingSummary(p).missingRates, ...(toUsd(1, p.currency) === null ? [p.currency] : [])]))], openChecks: checks.filter(c => c.status === 'Open').length, checks };
  });
  return {
    rates: { source: RATE_TABLE.source, asOf: RATE_TABLE.asOf },
    sources: { allocated: ALLOCATION_SOURCE, approved: 'SGP Backend record of NSC-approved grants', committed: 'Finance feed', paid: 'Finance feed', spent: 'Finance feed', cofinancing: 'SGP Backend record' },
    countries
  };
}
export type FinanceOverview = ReturnType<typeof financeOverview>;
