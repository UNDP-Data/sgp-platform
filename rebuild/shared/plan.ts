import type { Project } from './model';
/** Apply approved plan versions by effective date. An approval never takes effect early. */
export function effectiveProjectPlan(project: Project, asOf: string): Project {
  const copy = structuredClone(project);
  for (const field of ['plannedStart', 'revisedEnd', 'grantAmount'] as const) {
    // Corporate imports own these values even when older local changes are still retained for audit.
    if (project.sourceAuthority?.[field]) continue;
    const approved = project.changes.filter(change => change.field === field && change.status === 'Approved');
    if (!approved.length) continue;
    const firstApproved = [...approved].sort((a, b) => (a.decidedAt || '').localeCompare(b.decidedAt || ''))[0];
    let value = firstApproved.before;
    for (const change of approved.sort((a, b) => a.effectiveDate.localeCompare(b.effectiveDate) || (a.decidedAt || '').localeCompare(b.decidedAt || ''))) if (change.effectiveDate <= asOf) value = change.proposed;
    if (field === 'grantAmount') copy.grantAmount = typeof value === 'number' ? value : null;
    else if (field === 'revisedEnd') copy.revisedEnd = typeof value === 'string' ? value : null;
    else copy.plannedStart = typeof value === 'string' ? value : '';
  }
  return copy;
}
