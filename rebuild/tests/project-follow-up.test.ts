import { describe, expect, it } from 'vitest';
import { createReviewDataset } from '../testing/review';
import { overdueProjectExceptions, projectDeadlines } from '../shared/project-follow-up';
import { projectListFilters, projectListQuery, projectListUrl } from '../client/project-list-state';
import { filteredProjects } from '../server/domain';
import type { AccountLabel, Project } from '../shared/model';

const today = '2026-10-21';
function fixtures() {
  const { state } = createReviewDataset();
  const labels: AccountLabel[] = state.accounts.map(a => ({ id: a.id, name: a.name, initials: a.initials, roleLabel: '' }));
  return { state, labels, ken: state.projects.find(p => p.id === 'KEN-001')!, geo: state.projects.find(p => p.id === 'GEO-002')! };
}

describe('project list query state', () => {
  it('round trips query, country and status without accepting unrelated return destinations', () => {
    const filters = { q: 'KEN Community Circle & coast', country: 'KEN', status: 'On hold' };
    expect(projectListFilters(projectListQuery(filters))).toEqual(filters);
    expect(projectListUrl(projectListFilters('?q=coast&country=KEN&status=Active&returnTo=https://example.test'))).toBe('/core/projects?q=coast&country=KEN&status=Active');
    expect(projectListUrl(projectListFilters(''))).toBe('/core/projects');
  });

  it('uses the API query contract for canonical aliases and retains country and status scope', () => {
    const { state } = fixtures();
    const params = new URLSearchParams(projectListQuery({ q: 'KEN Community Circle', country: 'KEN', status: 'Active' }));
    expect(filteredProjects(state, state.accounts.find(a => a.id === 'amina')!, params).map(p => p.id)).toEqual(['KEN-001']);
    expect(filteredProjects(state, state.accounts.find(a => a.id === 'nino')!, params)).toEqual([]);
    params.set('status', 'Closed');
    expect(filteredProjects(state, state.accounts.find(a => a.id === 'amina')!, params)).toEqual([]);
  });
});

describe('outstanding project deadlines', () => {
  it('keeps only overdue unfinished items, with reasons, owners and exact record links', () => {
    const { state, labels } = fixtures();
    const rows = overdueProjectExceptions(state.projects, labels, today);
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every(row => row.date < today && row.reason && row.responsible)).toBe(true);
    expect(rows.some(row => row.project.status === 'Closed')).toBe(false);
    expect(rows.some(row => row.id === 'KEN-001:activity:KEN-001-A1')).toBe(false);
    expect(rows.some(row => row.id === 'KEN-001:activity:KEN-001-A2')).toBe(false); // November deadline.
    expect(rows.find(row => row.id === 'KEN-001:activity:KEN-001-A3')).toMatchObject({ href: '/core/projects/KEN-001?tab=plan', responsible: 'Community monitoring team', reason: 'Activity not submitted for review' });
    expect(projectDeadlines(state.projects, labels, today).some(row => row.date > today)).toBe(true);
  });

  it('excludes settled GEO instalments but retains technical closure and explicit reconciliation', () => {
    const { geo, labels } = fixtures();
    const rows = overdueProjectExceptions([geo], labels, today);
    expect(rows.find(row => row.id === 'GEO-002:end')?.reason).toContain('Final technical report outstanding');
    expect(rows.some(row => row.id === 'GEO-002:instalment:GEO-002-INS2')).toBe(false);
    expect(rows.some(row => row.id === 'GEO-002:instalment:GEO-002-INS3')).toBe(false);
    expect(rows.find(row => row.id === 'GEO-002:instalment:GEO-002-INS1')).toMatchObject({ label: 'Reconciliation', reason: 'Payment matching outstanding', responsible: geo.lead });
    expect(rows.some(row => row.label === 'Instalment')).toBe(false);
  });

  it('does not guess which KEN instalment an unallocated partial transfer paid', () => {
    const { ken, labels } = fixtures();
    const original = structuredClone(ken);
    const row = overdueProjectExceptions([ken], labels, today).find(row => row.id === 'KEN-001:instalment:KEN-001-INS1');
    expect(row).toMatchObject({ label: 'Reconciliation', reason: 'Payment matching outstanding', responsible: ken.lead });
    expect(ken).toEqual(original);
  });

  it('counts linked payment rows once, preserves partial requests and ignores future or wrong-currency rows', () => {
    const { ken, labels } = fixtures();
    const i = ken.instalments[0];
    ken.finance.transactions = [{ ...ken.finance.transactions.find(t => t.type === 'Payment')!, id: 'TX', amount: i.amount / 2, date: '2026-10-20' }];
    ken.paymentRequests = [{ ...ken.paymentRequests[0], id: 'REQ', instalmentId: i.id, amount: i.amount / 2, status: 'Matched', transactionIds: ['TX', 'TX'] }];
    expect(overdueProjectExceptions([ken], labels, today).some(r => r.id.endsWith(i.id))).toBe(true);
    ken.finance.transactions[0].amount = i.amount;
    expect(overdueProjectExceptions([ken], labels, today).some(r => r.id.endsWith(i.id))).toBe(false);
    ken.finance.transactions[0].date = '2026-10-22';
    expect(overdueProjectExceptions([ken], labels, today).some(r => r.id.endsWith(i.id))).toBe(true);
    ken.finance.transactions[0].date = '2026-10-20'; ken.finance.transactions[0].currency = 'EUR';
    expect(overdueProjectExceptions([ken], labels, today).some(r => r.id.endsWith(i.id))).toBe(true);
  });

  it('excludes terminal projects and invalid dates without treating blank or due-today values as overdue', () => {
    const { ken, labels } = fixtures();
    for (const status of ['Closed', 'Terminated', 'Completed']) {
      ken.status = status as Project['status'];
      expect(projectDeadlines([ken], labels, today)).toEqual([]);
    }
    ken.status = 'Active'; ken.plannedEnd = ''; ken.revisedEnd = null; ken.instalments = [];
    ken.activities = ken.activities.slice(0, 1); ken.activities[0].status = 'Draft'; ken.activities[0].plannedEnd = '2026-02-30';
    expect(projectDeadlines([ken], labels, today)).toEqual([]);
    ken.activities[0].plannedEnd = today;
    expect(projectDeadlines([ken], labels, today)).toHaveLength(1);
    expect(overdueProjectExceptions([ken], labels, today)).toEqual([]);
  });
});
