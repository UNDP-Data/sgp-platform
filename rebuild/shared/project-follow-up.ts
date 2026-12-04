import type { AccountLabel, Project } from './model';

export type ProjectDeadline = {
  id: string; title: string; label: 'Project end' | 'Activity' | 'Instalment' | 'Reconciliation'; date: string;
  href: string; project: Project; reason: string; responsible: string;
};
function validDate(value: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
}
function terminal(status: string) { return ['closed', 'terminated', 'completed', 'cancelled', 'canceled'].includes(status.toLowerCase()); }

/** Read-only exceptions from visible records; a payment never establishes technical completion. */
export function projectDeadlines(projects: readonly Project[], accounts: readonly AccountLabel[] = [], asOf = new Date().toISOString().slice(0, 10)): ProjectDeadline[] {
  const person = (value: string) => accounts.find(account => account.id === value)?.name || value || 'Unassigned';
  const rows: ProjectDeadline[] = [];
  for (const project of projects) {
    if (terminal(project.status) || project.closure.closedAt) continue;
    const href = `/core/projects/${encodeURIComponent(project.id)}`;
    const add = (row: Omit<ProjectDeadline, 'project'>) => { if (validDate(row.date)) rows.push({ ...row, project }); };
    const closure = [!project.closure.technicalReportAccepted && 'Final technical report outstanding', !project.closure.financialClearance && 'Financial clearance outstanding', !project.closure.assetsResolved && 'Asset arrangements outstanding'].filter(Boolean).join('; ');
    add({ id: `${project.id}:end`, title: project.title, label: 'Project end', date: project.revisedEnd || project.plannedEnd, href, reason: closure || 'Closure has not been recorded', responsible: person(project.lead) });
    for (const activity of project.activities) {
      if (activity.status === 'Accepted' || terminal(activity.status)) continue;
      add({ id: `${project.id}:activity:${activity.id}`, title: activity.title, label: 'Activity', date: activity.plannedEnd, href: `${href}?tab=plan`, reason: activity.status === 'Submitted' ? 'Submitted activity awaiting review' : activity.status === 'Returned' ? 'Returned activity awaiting revision' : 'Activity not submitted for review', responsible: person(activity.status === 'Submitted' ? activity.reviewerId || activity.owner || project.lead : activity.owner || project.lead) });
    }
    for (const instalment of project.instalments) {
      if (instalment.amount <= 0) continue;
      const requests = project.paymentRequests.filter(request => request.instalmentId === instalment.id && request.currency === instalment.currency);
      const transactionIds = new Set(requests.flatMap(request => request.transactionIds));
      const paid = project.finance.transactions.filter(tx => transactionIds.has(tx.id) && tx.type === 'Payment' && tx.currency === instalment.currency && tx.date <= asOf).reduce((total, tx) => total + tx.amount, 0);
      if (paid >= instalment.amount - 0.005) continue;
      const request = [...requests].sort((a, b) => b.requestedAt.localeCompare(a.requestedAt))[0];
      const paymentRows = project.finance.transactions.filter(tx => tx.type === 'Payment' && tx.currency === instalment.currency && tx.date <= asOf);
      const allLinked = new Set(project.paymentRequests.flatMap(row => row.transactionIds));
      const unallocated = paymentRows.filter(tx => !allLinked.has(tx.id)).reduce((total, tx) => total + tx.amount, 0);
      const schedule = project.instalments.filter(row => row.currency === instalment.currency).reduce((total, row) => total + row.amount, 0);
      const fullyCovered = paymentRows.reduce((total, tx) => total + tx.amount, 0) >= schedule - 0.005 && !project.paymentRequests.some(row => row.currency === instalment.currency && row.status !== 'Matched');
      // Aggregate coverage cannot allocate a transfer to a particular instalment. Show the
      // unresolved relationship as reconciliation, never as a claim that it is unpaid.
      const reconciliation = unallocated > 0 || fullyCovered || request?.status === 'Matched';
      const reason = reconciliation ? 'Payment matching outstanding' : paid > 0 ? 'Instalment only partly matched to payments' : !request ? 'No payment request linked to this instalment' : request.status === 'Draft' ? 'Payment request not submitted' : request.status === 'Follow-up' ? 'Payment request awaiting follow-up' : 'Payment request awaiting matching payment';
      add({ id: `${project.id}:instalment:${instalment.id}`, title: instalment.label, label: reconciliation ? 'Reconciliation' : 'Instalment', date: instalment.dueDate, href: `${href}?tab=finance`, reason, responsible: person(request?.preparedBy || project.lead) });
    }
  }
  return rows.sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
}

export function overdueProjectExceptions(projects: readonly Project[], accounts: readonly AccountLabel[] = [], today = new Date().toISOString().slice(0, 10)) {
  return projectDeadlines(projects, accounts, today).filter(item => item.date < today);
}
