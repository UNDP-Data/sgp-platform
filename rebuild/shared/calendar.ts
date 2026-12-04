import type { Project, Report } from './model';

/**
 * The dated obligations of a grant, taken from its registered agreement and approved plan:
 * instalments, activity ends, report due dates, the end of the agreement and the closure window.
 * The intervals are a sample rule set; the agreement template will fix them per country.
 */
export const CALENDAR_RULES = { interimReportDaysBeforeInstalment: 30, finalReportDaysAfterEnd: 30, closureDaysAfterEnd: 90, remindDaysBefore: 14 } as const;
export type CalendarKind = 'agreement' | 'instalment' | 'activity' | 'interim-report' | 'final-report' | 'closure';
export type CalendarItem = { key: string; kind: CalendarKind; date: string; label: string; detail: string; step: number; state: 'done' | 'due' | 'overdue' | 'upcoming'; audience: 'grantee' | 'country' | 'both' };

const shift = (date: string, days: number) => { const d = new Date(`${date.slice(0, 10)}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + days); return d.toISOString().slice(0, 10); };
export const daysBetween = (from: string, to: string) => Math.round((Date.parse(`${to.slice(0, 10)}T00:00:00Z`) - Date.parse(`${from.slice(0, 10)}T00:00:00Z`)) / 86400000);

export function grantCalendar(project: Project, reports: Report[] = [], today = new Date().toISOString().slice(0, 10)): CalendarItem[] {
  const end = project.revisedEnd || project.plannedEnd, closed = project.status === 'Closed', items: CalendarItem[] = [];
  const own = reports.filter(r => r.projectIds.length === 1 && r.projectIds[0] === project.id);
  const state = (date: string, done: boolean): CalendarItem['state'] => done || closed ? 'done' : date < today ? 'overdue' : daysBetween(today, date) <= CALENDAR_RULES.remindDaysBefore ? 'due' : 'upcoming';
  const add = (item: Omit<CalendarItem, 'state'>, done: boolean) => { if (item.date) items.push({ ...item, state: state(item.date, done) }); };
  const instalments = [...project.instalments].sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  let planned = 0;
  instalments.forEach((instalment, index) => {
    planned += instalment.amount;
    // Paid in total counts too: an instalment paid before requests were kept here has no request to match.
    const paid = project.paymentRequests.some(r => r.instalmentId === instalment.id && r.status === 'Matched') || (project.finance.payment || 0) + 0.005 >= planned;
    add({ key: `instalment:${instalment.id}`, kind: 'instalment', date: instalment.dueDate, label: `${instalment.label} due`, detail: `${project.currency} ${instalment.amount.toLocaleString('en-US')}`, step: 6, audience: 'country' }, paid);
    // Every instalment after the first is released against an interim report.
    if (index > 0 && instalment.dueDate < end) { const due = shift(instalment.dueDate, -CALENDAR_RULES.interimReportDaysBeforeInstalment); const previous = index > 1 ? shift(instalments[index - 1].dueDate, -CALENDAR_RULES.interimReportDaysBeforeInstalment) : project.plannedStart; add({ key: `interim:${instalment.id}`, kind: 'interim-report', date: due, label: 'Interim report due', detail: `Before ${instalment.label.toLowerCase()}`, step: 6, audience: 'both' }, paid || own.some(r => r.kind === 'Interim' && ['Submitted', 'Approved'].includes(r.status) && r.cutoff > previous)); }
  });
  for (const activity of project.activities) add({ key: `activity:${activity.id}`, kind: 'activity', date: activity.plannedEnd, label: 'Activity ends', detail: activity.title, step: 5, audience: 'both' }, activity.status === 'Accepted' || activity.status === 'Submitted');
  add({ key: `agreement:${project.id}`, kind: 'agreement', date: end, label: 'Agreement ends', detail: project.revisedEnd ? `Extended from ${project.plannedEnd}` : '', step: 3, audience: 'both' }, end < today);
  add({ key: `final:${project.id}`, kind: 'final-report', date: shift(end, CALENDAR_RULES.finalReportDaysAfterEnd), label: 'Final report due', detail: `${CALENDAR_RULES.finalReportDaysAfterEnd} days after the agreement ends`, step: 6, audience: 'both' }, project.closure.technicalReportAccepted || own.some(r => r.kind === 'Final' && ['Submitted', 'Approved'].includes(r.status)));
  add({ key: `closure:${project.id}`, kind: 'closure', date: shift(end, CALENDAR_RULES.closureDaysAfterEnd), label: 'Closure due', detail: `${CALENDAR_RULES.closureDaysAfterEnd} days after the agreement ends`, step: 7, audience: 'country' }, closed);
  return items.sort((a, b) => a.date.localeCompare(b.date) || a.kind.localeCompare(b.kind));
}
/** When an approved change moves the end of the agreement, the dates that were tied to the old end move with it. */
export function propagateEndDate(project: Project, from: string, to: string): string[] {
  const moved: string[] = [];
  for (const activity of project.activities) if (activity.status !== 'Accepted' && activity.plannedEnd === from) { activity.plannedEnd = to; moved.push(`activity “${activity.title}”`); }
  const last = [...project.instalments].sort((a, b) => a.dueDate.localeCompare(b.dueDate)).at(-1);
  if (last && last.dueDate >= from && !project.paymentRequests.some(r => r.instalmentId === last.id && r.status === 'Matched')) { last.dueDate = shift(last.dueDate, daysBetween(from, to)); moved.push(last.label.toLowerCase()); }
  return moved;
}
