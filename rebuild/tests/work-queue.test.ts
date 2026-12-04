import { describe, expect, it } from 'vitest';
import { workQueue } from '../client/Dashboard';
import { createFixtures } from '../shared/fixtures';
import type { Bootstrap } from '../shared/model';

function dataFor(accountId: string): Bootstrap {
  const state = createFixtures();
  return { ...state, account: state.accounts.find(account => account.id === accountId)!, accounts: [], permissions: [], technical: null, subscriptions: { subscribed: false, themes: [] }, environment: 'Local prototype', revision: 1 };
}

describe('role-specific dashboard work queue', () => {
  it('does not request a technical review from an unassigned reviewer', () => {
    const data = dataFor('reviewer');
    data.applications[0].reviewerIds = ['someone-else'];
    expect(workQueue(data).filter(task => task.action === 'Review application')).toEqual([]);
    data.applications[0].reviewerIds = ['reviewer'];
    expect(workQueue(data).find(task => task.id === 'application:APP-KEN-001')?.action).toBe('Review application');
  });

  it('compares completed reviews to the frozen submission, not later management edits', () => {
    const data = dataFor('reviewer'), application = data.applications[0];
    application.status = 'In review'; application.version = 12;
    application.submittedVersions = [{ version: 3, at: '2026-10-01T12:00:00Z', data: {} }];
    application.reviews = [{ id: 'REVIEW-1', reviewerId: 'reviewer', recommendation: 'Support', comment: 'Reviewed the frozen submission.', score: 80, applicationVersion: 3, at: '2026-10-10T12:00:00Z' }];
    expect(workQueue(data).some(task => task.id === 'application:APP-KEN-001' && task.action === 'Review application')).toBe(false);
    application.submittedVersions.push({ version: 11, at: '2026-10-15T12:00:00Z', data: {} });
    expect(workQueue(data).find(task => task.id === 'application:APP-KEN-001')?.action).toBe('Review application');
  });

  it('offers setup only to a role that can create the resulting grant', () => {
    const administrator = dataFor('admin');
    administrator.applications[0].status = 'Approved';
    expect(workQueue(administrator).some(task => task.action === 'Set up grant')).toBe(false);
    const editor = dataFor('amina');
    editor.applications[0].status = 'Approved';
    expect(workQueue(editor).find(task => task.id === 'application:APP-KEN-001')).toMatchObject({ action: 'Set up grant', href: '/core/applications/APP-KEN-001?section=submit' });
    editor.applications[0].projectId = 'KEN-001';
    expect(workQueue(editor).some(task => task.action === 'Set up grant')).toBe(false);
  });

  it('honors the activity reviewer and excludes work on closed grants', () => {
    const data = dataFor('reviewer'), project = data.projects[0], activity = project.activities[1];
    activity.status = 'Submitted'; activity.reviewerId = 'someone-else';
    expect(workQueue(data).some(task => task.id === `activity:${project.id}:${activity.id}`)).toBe(false);
    activity.reviewerId = 'reviewer';
    expect(workQueue(data).find(task => task.id === `activity:${project.id}:${activity.id}`)).toMatchObject({ action: 'Review activity', href: '/core/projects/KEN-001?tab=plan&activity=KEN-001-A2' });
    project.status = 'Closed';
    expect(workQueue(data).some(task => task.id === `activity:${project.id}:${activity.id}`)).toBe(false);
    data.account = createFixtures().accounts.find(account => account.id === 'amina')!;
    expect(workQueue(data).some(task => task.id === `payment:${project.paymentRequests[0].id}`)).toBe(false);
  });

  it('gives applicants their editable work without reviewer, finance-follow-up or staff tasks', () => {
    const data = dataFor('grantee');
    data.projects[0].activities[1].status = 'Returned';
    const queue = workQueue(data);
    expect(queue.find(task => task.id === 'application:APP-KEN-002')?.action).toBe('Continue application');
    expect(queue.find(task => task.id === 'activity:KEN-001:KEN-001-A2')?.action).toBe('Update requested');
    expect(queue.some(task => ['Review application', 'Review activity', 'Record decision', 'Follow up', 'Set up grant'].includes(task.action))).toBe(false);
  });

  it('does not infer tasks from visible records for viewer or technical-only roles', () => {
    expect(workQueue(dataFor('viewer'))).toEqual([]);
    expect(workQueue(dataFor('it'))).toEqual([]);
  });

  it('never widens a narrow editing assignment with another broad viewing assignment', () => {
    const data = dataFor('amina');
    data.account.assignments.push(...createFixtures().accounts.find(account => account.id === 'viewer')!.assignments);
    for (const project of data.projects) project.activities[1].status = 'Returned';
    const updates = workQueue(data).filter(task => task.action === 'Update requested');
    expect(updates).toHaveLength(3);
    expect(updates.every(task => task.href.startsWith('/core/projects/KEN-'))).toBe(true);
  });
});
