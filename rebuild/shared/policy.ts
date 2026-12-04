import type { Account, Authority, CoreRole, RoleAssignment, ScopedRecord } from './model';

export type Action = 'project.read' | 'project.edit' | 'project.create' | 'project.change' | 'project.approve' | 'project.close' | 'application.read' | 'application.edit' | 'application.submit' | 'application.manage' | 'application.review' | 'application.decide' | 'activity.edit' | 'activity.submit' | 'activity.review' | 'report.read' | 'report.edit' | 'report.submit' | 'report.approve' | 'file.read' | 'file.upload' | 'file.edit' | 'finance.read' | 'finance.request' | 'content.read' | 'content.edit' | 'content.release' | 'programme.read' | 'programme.edit' | 'account.manage' | 'system.read' | 'system.retry' | 'export';

const ACTIONS: Record<CoreRole, Action[]> = {
  // Public access uses the explicit frozen projection endpoints, never raw operational records.
  public: [],
  'applicant-grantee': ['project.read', 'project.edit', 'application.read', 'application.edit', 'application.submit', 'activity.edit', 'activity.submit', 'report.read', 'report.edit', 'report.submit', 'file.read', 'file.upload', 'finance.read', 'export'],
  'portfolio-viewer': ['project.read', 'application.read', 'report.read', 'file.read', 'finance.read', 'programme.read', 'export'],
  'programme-editor': ['project.read', 'project.edit', 'project.create', 'project.change', 'project.approve', 'project.close', 'application.read', 'application.edit', 'application.submit', 'application.manage', 'application.decide', 'activity.edit', 'activity.submit', 'activity.review', 'report.read', 'report.edit', 'report.submit', 'report.approve', 'file.read', 'file.upload', 'file.edit', 'finance.read', 'finance.request', 'programme.read', 'programme.edit', 'export'],
  'project-reviewer': ['project.read', 'application.read', 'application.review', 'application.decide', 'activity.review', 'report.read', 'report.approve', 'file.read', 'finance.read', 'export'],
  'content-editor': ['project.read', 'report.read', 'file.read', 'file.edit', 'content.read', 'content.edit', 'content.release', 'export'],
  'programme-administrator': ['project.read', 'application.read', 'application.manage', 'application.decide', 'report.read', 'report.approve', 'file.read', 'finance.read', 'programme.read', 'programme.edit', 'account.manage', 'export'],
  'it-administrator': ['account.manage', 'system.read', 'system.retry']
};
const REQUIRED_AUTHORITY: Partial<Record<Action, Authority>> = { 'application.decide': 'award', 'project.approve': 'plan-approve', 'report.approve': 'report-approve', 'content.release': 'publish' };

export function activeAssignment(assignment: RoleAssignment, at = new Date().toISOString()) {
  return assignment.active && (!assignment.expiresAt || assignment.expiresAt > at);
}

/** Scope is tested against one assignment. A broad viewer never widens a narrow editor. */
export function scopeMatches(assignment: RoleAssignment, record: Partial<ScopedRecord>) {
  if (assignment.role === 'public') return record.published === true;
  const scope = assignment.scope;
  if (scope.agencyId && scope.agencyId !== record.agencyId) return false;
  if (scope.countryCodes?.length && (!record.countryCode || !scope.countryCodes.includes(record.countryCode))) return false;
  if (scope.projectIds?.length && !scope.projectIds.includes(record.projectId || '') && !scope.projectIds.includes(record.id || '')) return false;
  if (scope.contentIds?.length && !scope.contentIds.includes(record.id || '')) return false;
  if (scope.organizationIds?.length && !scope.organizationIds.includes(record.organizationId || record.id || '')) return false;
  return Boolean(scope.agencyId || scope.countryCodes?.length || scope.projectIds?.length || scope.contentIds?.length || scope.organizationIds?.length);
}

export function assignmentFor(account: Account, action: Action, record?: Partial<ScopedRecord>): RoleAssignment | undefined {
  return account.assignments.find(assignment => {
    if (!activeAssignment(assignment) || !ACTIONS[assignment.role]?.includes(action)) return false;
    const authority = REQUIRED_AUTHORITY[action];
    if (authority && !assignment.authorities.includes(authority)) return false;
    if (!record) return true;
    if (assignment.role === 'it-administrator') return ['system.read', 'system.retry', 'account.manage'].includes(action) && Boolean(assignment.scope.systemId);
    return scopeMatches(assignment, record);
  });
}

export function can(account: Account, action: Action, record?: Partial<ScopedRecord>): boolean {
  return Boolean(assignmentFor(account, action, record));
}

export function effectiveActions(account: Account): Action[] {
  return [...new Set(account.assignments.filter(a => activeAssignment(a)).flatMap(a => ACTIONS[a.role]))].filter(action => can(account, action));
}

export function isOnlyApplicant(account: Account, record: Partial<ScopedRecord>) {
  return account.assignments.some(a => a.role === 'applicant-grantee' && activeAssignment(a) && scopeMatches(a, record))
    && !account.assignments.some(a => a.role === 'programme-editor' && activeAssignment(a) && scopeMatches(a, record));
}

/** Grant administration cannot create authority that the assigning account does not hold. */
export function canGrantAssignment(actor: Account, assignment: RoleAssignment) {
  if (!assignment.scope || assignment.role === 'public') return false;
  if (assignment.role === 'it-administrator') {
    // Technical authority remains independent when the same account also holds a business role.
    return actor.assignments.some(a => activeAssignment(a) && a.role === 'it-administrator' && a.scope.systemId === 'sgp-core') && assignment.authorities.length === 0 && assignment.scope.systemId === 'sgp-core';
  }
  return actor.assignments.some(a => {
    if (!activeAssignment(a) || a.role !== 'programme-administrator') return false;
    if (assignment.role === 'it-administrator' || assignment.role === 'programme-administrator') return false;
    if (!a.scope.agencyId || assignment.scope.agencyId !== a.scope.agencyId) return false;
    if (assignment.authorities.some(authority => !a.authorities.includes(authority))) return false;
    for (const key of ['countryCodes', 'projectIds', 'contentIds', 'organizationIds'] as const) {
      const allowed = a.scope[key]; const requested = assignment.scope[key];
      if (allowed?.length && (!requested?.length || requested.some(id => !allowed.includes(id)))) return false;
    }
    return true;
  });
}
