import type { Cofinancing, PaymentRequest, Project, Report } from './model';
import { agreementOf } from './gms';
import { CALENDAR_RULES } from './calendar';

/**
 * Finance rules that are worked out from the record, shared by the server and the screens.
 * The rate table is a labelled sample. The live build reads the UN operational rates of exchange.
 */
export const RATE_TABLE = {
  source: 'Sample rate table (stand-in for the UN operational rates of exchange)', asOf: '2026-11-01',
  perUsd: { USD: 1, EUR: 0.92, KES: 129.5, NPR: 134.2, PEN: 3.76, GEL: 2.72, XOF: 603, FJD: 2.27, MXN: 18.4, BRL: 5.6, GBP: 0.79 } as Record<string, number>
};
export const round2 = (n: number) => Math.round(n * 100) / 100;
/** Convert to US dollars at the table rate. Returns null when the table holds no rate for the currency. */
export function toUsd(amount: number | null, currency: string): number | null {
  const rate = RATE_TABLE.perUsd[currency.toUpperCase()]; if (amount == null || !rate) return null; return round2(amount / rate);
}
export type CofinancingSummary = { committedUsd: number; receivedUsd: number; cashUsd: number; inKindUsd: number; missingRates: string[]; ratio: number | null; rows: (Cofinancing & { committedUsd: number | null; receivedUsd: number | null })[] };
/** Co-financing in US dollars, split by kind, with the ratio of received co-financing to the grant. */
export function cofinancingSummary(project: Project): CofinancingSummary {
  const rows = project.cofinancing.map(c => ({ ...c, committedUsd: toUsd(c.committed, c.currency), receivedUsd: toUsd(c.actual, c.currency) }));
  const sum = (pick: (row: typeof rows[number]) => number | null) => round2(rows.reduce((total, row) => total + (pick(row) || 0), 0));
  const grantUsd = toUsd(project.grantAmount, project.currency); const receivedUsd = sum(r => r.receivedUsd);
  return { rows, committedUsd: sum(r => r.committedUsd), receivedUsd, cashUsd: sum(r => r.kind === 'Cash' ? r.receivedUsd : 0), inKindUsd: sum(r => r.kind === 'In-kind' ? r.receivedUsd : 0),
    missingRates: [...new Set(project.cofinancing.filter(c => !RATE_TABLE.perUsd[c.currency.toUpperCase()]).map(c => c.currency))], ratio: grantUsd ? round2(receivedUsd / grantUsd) : null };
}

export type ReconciliationCheck = { key: string; rule: string; title: string; detail: string; severity: 'High' | 'Medium'; amount?: number; status: 'Open' | 'Explained'; note: string };
export const RECONCILIATION_RULES = [
  { key: 'no-commitment', label: 'Signed agreement with no commitment or purchase order' },
  { key: 'instalment-unpaid', label: 'Instalment due with no payment' },
  { key: 'instalment-amount', label: 'Payment differs from the planned instalment' },
  { key: 'overpaid', label: 'Paid more than the grant amount' },
  { key: 'closed-balance', label: 'Closed with part of the grant unpaid' },
  { key: 'paid-before-start', label: 'Payment on a grant that has not started' },
  { key: 'final-paid-no-report', label: 'Final payment made with no accepted final report' },
  { key: 'terminated-balance', label: 'Terminated grant with a balance to settle' },
  { key: 'other-currency', label: 'Transactions in another currency' }
] as const;
const day = (iso: string | null | undefined) => iso ? new Date(`${iso.slice(0, 10)}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : 'no date';
const fmt = (n: number, currency: string) => `${currency} ${n.toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
const matchedTotal = (project: Project, request: PaymentRequest) => project.finance.transactions.filter(t => request.transactionIds.includes(t.id)).reduce((s, t) => s + t.amount, 0);
/** Amount of accepted activity reports, the spending the country team has agreed to. */
export const acceptedSpending = (project: Project) => round2(project.activities.flatMap(a => a.reports || []).filter(r => r.status === 'Accepted').reduce((s, r) => s + (r.claimedAmount || 0), 0));

/**
 * The reconciliation checks for one grant, worked out from the plan, the payment requests and the finance transactions.
 * A check that someone has explained stays on the list with its explanation.
 */
export function reconcile(project: Project, reports: Report[], today: string): ReconciliationCheck[] {
  const found: Omit<ReconciliationCheck, 'status' | 'note'>[] = []; const f = project.finance; const currency = project.currency;
  const add = (key: string, rule: string, title: string, detail: string, severity: 'High' | 'Medium' = 'Medium', amount?: number) => found.push({ key, rule, title, detail, severity, amount });
  const agreement = agreementOf(project); const signed = agreement.status === 'Signed' && !agreement.derived; const paid = f.payment || 0;
  const payments = f.transactions.filter(t => t.type === 'Payment');
  if (f.status !== 'Unavailable') {
    if (signed && !(f.commitment && f.commitment > 0) && !f.transactions.some(t => t.type === 'Commitment' || t.type === 'Obligation'))
      add('no-commitment', 'no-commitment', 'No commitment or purchase order', `The agreement was signed on ${day(agreement.signedAt)}, and the finance feed holds no commitment or purchase order for this grant.`, 'Medium');
    let planned = 0;
    for (const instalment of [...project.instalments].sort((a, b) => a.dueDate.localeCompare(b.dueDate))) {
      const requests = project.paymentRequests.filter(r => r.instalmentId === instalment.id); const matched = requests.filter(r => r.status === 'Matched'); planned += instalment.amount;
      // Paid in total counts too: instalments paid before requests were kept here have no request to match.
      if (!matched.length && paid + 0.005 < planned && instalment.dueDate < today && !project.termination && project.status !== 'Closed')
        add(`instalment-unpaid:${instalment.id}`, 'instalment-unpaid', `${instalment.label}: no payment`, `Due ${day(instalment.dueDate)}. ${requests.some(r => r.status !== 'Draft') ? 'A payment request is open and the feed holds no matching payment.' : requests.length ? 'The payment request is still a draft.' : 'No payment request has been prepared.'}`, 'Medium', instalment.amount);
      const total = round2(matched.reduce((s, r) => s + matchedTotal(project, r), 0));
      if (matched.length && total > 0 && Math.abs(total - instalment.amount) > 0.005)
        add(`instalment-amount:${instalment.id}`, 'instalment-amount', `${instalment.label}: amount differs`, `Planned ${fmt(instalment.amount, instalment.currency)}, paid ${fmt(total, instalment.currency)}.`, 'Medium', round2(total - instalment.amount));
    }
    if (project.grantAmount != null && paid - project.grantAmount > 0.005)
      add('overpaid', 'overpaid', 'Paid more than the grant amount', `Payments total ${fmt(paid, currency)} against a grant of ${fmt(project.grantAmount, currency)}.`, 'High', round2(paid - project.grantAmount));
    if (project.status === 'Closed' && !project.termination && project.grantAmount != null && project.grantAmount - paid > 0.005)
      add('closed-balance', 'closed-balance', 'Closed with part of the grant unpaid', `${fmt(round2(project.grantAmount - paid), currency)} of the grant was not paid before closure.`, 'Medium', round2(project.grantAmount - paid));
    if (Math.max(paid, payments.reduce((sum, t) => sum + t.amount, 0)) > 0 && (project.status === 'Starting' || !agreement.signedAt))
      add('paid-before-start', 'paid-before-start', 'Payment on a grant that has not started', 'The feed holds a payment, and the record has no signed agreement.', 'High', paid || undefined);
    const last = [...project.instalments].sort((a, b) => a.dueDate.localeCompare(b.dueDate)).at(-1); const end = project.revisedEnd || project.plannedEnd;
    const followUp = new Date(Date.parse(`${end}T00:00:00Z`) + CALENDAR_RULES.finalReportDaysAfterEnd * 86400000).toISOString().slice(0, 10);
    const finalAccepted = reports.some(r => r.kind === 'Final' && r.status === 'Approved' && r.projectIds.includes(project.id)) || project.closure.technicalReportAccepted;
    if (last && project.instalments.length > 1 && project.paymentRequests.some(r => r.instalmentId === last.id && r.status === 'Matched') && !finalAccepted && followUp < today && !project.termination)
      add('final-paid-no-report', 'final-paid-no-report', 'Final payment made with no accepted final report', `The last instalment was paid. The final report was due by ${day(followUp)}.`, 'High');
    const foreign = f.transactions.filter(t => t.currency !== currency);
    if (foreign.length) add('other-currency', 'other-currency', 'Transactions in another currency', `${foreign.length} transaction${foreign.length === 1 ? ' is' : 's are'} in ${[...new Set(foreign.map(t => t.currency))].join(', ')} and ${foreign.length === 1 ? 'is' : 'are'} left out of the ${currency} totals.`, 'Medium');
  }
  if (project.termination) {
    const accepted = acceptedSpending(project); const balance = round2(paid - accepted);
    if (balance > 0.005) add('terminated-balance', 'terminated-balance', 'Terminated: amount to recover', `Paid ${fmt(paid, currency)}, accepted spending ${fmt(accepted, currency)}. ${fmt(balance, currency)} is to be recovered or justified.`, 'High', balance);
    else if (balance < -0.005) add('terminated-balance', 'terminated-balance', 'Terminated: accepted spending not yet paid', `Accepted spending ${fmt(accepted, currency)}, paid ${fmt(paid, currency)}. ${fmt(-balance, currency)} is owed to the grantee.`, 'Medium', balance);
  }
  return found.map(check => { const stored = f.discrepancies.find(d => d.id === check.key); return { ...check, status: stored?.status === 'Explained' ? 'Explained' as const : 'Open' as const, note: stored?.note || '' }; });
}

export type ChecklistItem = { key: string; label: string; met: boolean; detail: string };
/** What a payment request needs before it goes to finance. The list informs the country team; it does not block the request. */
export function requestChecklist(project: Project, request: Pick<PaymentRequest, 'instalmentId' | 'evidenceIds' | 'amount' | 'currency'>, reports: Report[], vendorId?: string | null): ChecklistItem[] {
  const agreement = agreementOf(project); const instalment = project.instalments.find(i => i.id === request.instalmentId);
  const order = instalment ? [...project.instalments].sort((a, b) => a.dueDate.localeCompare(b.dueDate)).findIndex(i => i.id === instalment.id) : -1;
  const items: ChecklistItem[] = [
    { key: 'agreement', label: 'Signed agreement', met: agreement.status === 'Signed', detail: agreement.signedAt ? `Signed ${day(agreement.signedAt)}` : 'Not yet signed' },
    { key: 'instalment', label: 'Linked to a planned instalment', met: Boolean(instalment), detail: instalment ? `${instalment.label}${Math.abs(instalment.amount - request.amount) > 0.005 || instalment.currency !== request.currency ? `, planned ${fmt(instalment.amount, instalment.currency)}` : ''}` : 'Not linked' },
    { key: 'documents', label: 'Supporting documents attached', met: request.evidenceIds.length > 0, detail: request.evidenceIds.length ? `${request.evidenceIds.length} attached` : 'None attached' }
  ];
  if (order > 0) {
    const accepted = project.activities.flatMap(a => a.reports || []).some(r => r.status === 'Accepted') || reports.some(r => (r.kind === 'Interim' || r.kind === 'Final') && r.status === 'Approved' && r.projectIds.includes(project.id));
    items.push({ key: 'report', label: 'Accepted progress report', met: accepted, detail: accepted ? 'On record' : 'No accepted report yet' });
  }
  if (vendorId !== undefined) items.push({ key: 'vendor', label: 'Vendor ID held for the grantee', met: Boolean(vendorId), detail: vendorId || 'Not on record' });
  return items;
}

/** One US dollar total for a set of grants, with the amounts awarded in other currencies listed so the conversion is visible. */
export function grantTotalUsd(projects: readonly { grantAmount: number | null; currency: string }[]) {
  const other = new Map<string, number>(); let usd = 0; const missing = new Set<string>();
  for (const p of projects) { if (p.grantAmount == null) continue; const converted = toUsd(p.grantAmount, p.currency); if (converted == null) { missing.add(p.currency); continue; } usd += converted; if (p.currency.toUpperCase() !== 'USD') other.set(p.currency, (other.get(p.currency) || 0) + p.grantAmount); }
  return { usd: Math.round(usd), other: [...other.entries()].map(([currency, value]) => ({ currency, value })), missing: [...missing] };
}
