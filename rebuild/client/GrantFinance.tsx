import { Fragment, useEffect, useState, type FormEvent } from 'react';
import { Check, Plus } from 'lucide-react';
import type { Asset, Bootstrap, Cofinancing, PaymentRequest, Project, Report } from '../shared/model';
import { RATE_TABLE, cofinancingSummary, reconcile, requestChecklist } from '../shared/finance';
import { api, useAction } from './api';
import { Badge, Button, ErrorMessage, Field, Modal, Money, SectionTitle, date } from './ui';

const today = () => new Date().toISOString().slice(0, 10);
const assetHref = (id: string) => `/core/documents?asset=${encodeURIComponent(id)}`;
const DocLinks = ({ ids, assets }: { ids: string[]; assets: Asset[] }) => <>{ids.map(id => { const asset = assets.find(a => a.id === id); return asset ? <a className="feed-ref" key={id} href={assetHref(id)}>{asset.name}</a> : <span className="feed-ref" key={id}>Document outside your access</span>; })}</>;

/** Documents and readiness of one payment request, shown under the request. */
export function RequestDocuments({ project: p, request, reports, assets, vendorId, edit, refresh }: { project: Project; request: PaymentRequest; reports: Report[]; assets: Asset[]; vendorId?: string | null; edit: boolean; refresh: () => Promise<void> }) {
  const [open, setOpen] = useState(false); const { run, busy, error } = useAction(refresh);
  const checklist = requestChecklist(p, request, reports, vendorId); const met = checklist.filter(i => i.met).length;
  async function attach(event: FormEvent<HTMLFormElement>) { event.preventDefault(); const ids = new FormData(event.currentTarget).getAll('evidenceIds').map(String); if (await run(`/projects/${p.id}/requests/${request.id}`, 'PATCH', { expectedVersion: p.version, evidenceIds: ids })) setOpen(false); }
  return <div className="request-readiness">
    <ul className="check-list" aria-label="Request checklist">{checklist.map(item => <li key={item.key} data-met={item.met}><span className="step-mark" aria-hidden="true">{item.met ? <Check size={13} strokeWidth={3}/> : ''}</span><span>{item.label}</span><small>{item.detail}</small></li>)}</ul>
    <small className="muted payment-feed">{request.evidenceIds.length ? <>Documents: <DocLinks ids={request.evidenceIds} assets={assets}/></> : 'No documents attached.'} {edit && request.status !== 'Matched' && <button type="button" className="text-link" onClick={() => setOpen(true)}>{request.evidenceIds.length ? 'Change documents' : 'Attach documents'}</button>}</small>
    <small className="muted">{met} of {checklist.length} ready</small>
    {open && <Modal className="record-modal" title="Documents for this request" onClose={() => setOpen(false)}><form className="stack" onSubmit={attach}>
      {assets.length ? <div className="choice-list">{assets.map(a => <label key={a.id}><input type="checkbox" name="evidenceIds" value={a.id} defaultChecked={request.evidenceIds.includes(a.id)}/>{a.name}</label>)}</div> : <p className="muted">This grant has no documents yet. Add them under Documents.</p>}
      <ErrorMessage error={error}/><Button disabled={busy}>Save</Button></form></Modal>}
  </div>;
}

/** Co-financing with the confirming document and the US dollar equivalent at the table rate. */
export function CofinancingSection({ project: p, assets, edit, refresh }: { project: Project; assets: Asset[]; edit: boolean; refresh: () => Promise<void> }) {
  const [dialog, setDialog] = useState<null | { item?: Cofinancing }>(null); const { run, busy, error, setError } = useAction(refresh); const summary = cofinancingSummary(p);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const f = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>; const n = (v: string) => v === '' ? null : Number(v);
    const saved = await run(`/projects/${p.id}/cofinancing${dialog?.item ? `/${dialog.item.id}` : ''}`, dialog?.item ? 'PATCH' : 'POST', { expectedVersion: p.version, partner: f.partner, kind: f.kind, committed: n(f.committed), actual: n(f.actual), currency: f.currency, period: f.period, evidenceId: f.evidenceId || undefined });
    if (saved) setDialog(null);
  }
  const usd = (value: number | null, currency: string) => currency === 'USD' ? null : value == null ? <small className="block muted">No rate for {currency}</small> : <small className="block muted"><Money value={value}/></small>;
  return <section className="record-section record-cofinance"><SectionTitle title="Cofinancing" action={edit && <Button variant="secondary" onClick={() => { setError(''); setDialog({}); }}><Plus size={16}/>Add contribution</Button>}/>
    <div className="table-wrap" role="region" aria-label="Cofinancing table" tabIndex={0}><table className="table"><thead><tr><th>Partner</th><th>Type</th><th>Committed</th><th>Received</th><th>Period</th><th>Confirmed by</th>{edit && <th/>}</tr></thead>
      <tbody>{summary.rows.map(c => <tr key={c.id}><td>{c.partner}</td><td>{c.kind}</td><td><Money value={c.committed} currency={c.currency}/>{c.committed != null && usd(c.committedUsd, c.currency)}</td><td><Money value={c.actual} currency={c.currency}/>{c.actual != null && usd(c.receivedUsd, c.currency)}</td><td>{c.period || '—'}</td><td>{c.evidenceId ? <DocLinks ids={[c.evidenceId]} assets={assets}/> : <span className="muted">No document</span>}</td>{edit && <td><Button variant="ghost" onClick={() => { setError(''); setDialog({ item: c }); }}>Update</Button></td>}</tr>)}</tbody>
      {summary.rows.length > 0 && <tfoot><tr><th colSpan={2}>Total in US dollars</th><td><Money value={summary.committedUsd}/></td><td><Money value={summary.receivedUsd}/></td><td colSpan={edit ? 3 : 2}>{summary.ratio != null && `${summary.ratio.toFixed(2)} received for each dollar of the grant`}</td></tr></tfoot>}</table></div>
    {!p.cofinancing.length && <p className="muted">No contributions recorded.</p>}
    {summary.rows.length > 0 && <p className="muted step-hint">Cash <Money value={summary.cashUsd}/>, in kind <Money value={summary.inKindUsd}/> received. Converted at the rates of {date(RATE_TABLE.asOf)}; the rate table is a sample.{summary.missingRates.length > 0 && ` No rate is held for ${summary.missingRates.join(', ')}, so those amounts are left out of the totals.`}</p>}
    {dialog && <Modal className="record-modal" title={dialog.item ? 'Update contribution' : 'Add contribution'} onClose={() => setDialog(null)}><form className="stack" onSubmit={submit}>
      <Field label="Partner"><input name="partner" required defaultValue={dialog.item?.partner}/></Field>
      <Field label="Type"><select name="kind" defaultValue={dialog.item?.kind || 'Cash'}><option>Cash</option><option>In-kind</option></select></Field>
      <div className="field-grid"><Field label="Committed amount"><input name="committed" type="number" min="0" step="0.01" defaultValue={dialog.item?.committed ?? ''}/></Field><Field label="Received amount"><input name="actual" type="number" min="0" step="0.01" defaultValue={dialog.item?.actual ?? ''}/></Field></div>
      <div className="field-grid"><Field label="Currency"><input name="currency" defaultValue={dialog.item?.currency || p.currency} required maxLength={3}/></Field><Field label="Period"><input name="period" placeholder="2026" required defaultValue={dialog.item?.period}/></Field></div>
      <Field label="Confirming document" hint="Needed once an amount has been received."><select name="evidenceId" defaultValue={dialog.item?.evidenceId || ''}><option value="">None</option>{assets.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</select></Field>
      <ErrorMessage error={error}/><Button disabled={busy}>Save</Button></form></Modal>}
  </section>;
}

/** Reconciliation checks worked out from the record, each open or explained. Earlier hand-recorded differences are listed after them. */
export function ReconciliationSection({ project: p, reports, edit, refresh }: { project: Project; reports: Report[]; edit: boolean; refresh: () => Promise<void> }) {
  const { run, busy, error } = useAction(refresh); const checks = reconcile(p, reports, today()); const recorded = p.finance.discrepancies.filter(d => !checks.some(c => c.key === d.id));
  if (!checks.length && !recorded.length) return <section className="record-section record-reconciliation"><SectionTitle title="Reconciliation"/><p className="muted">The plan, the payment requests and the finance transactions agree.</p></section>;
  return <section className="record-section record-reconciliation"><SectionTitle title="Reconciliation"/><ErrorMessage error={error}/>
    {checks.map(c => <div className="list-item" key={c.key} data-check={c.rule}><div className="row between"><strong>{c.title}</strong><Badge tone={c.status === 'Open' ? (c.severity === 'High' ? 'red' : 'amber') : 'green'}>{c.status}</Badge></div><p>{c.detail}</p>{c.note && <p className="muted">{c.note}</p>}
      {edit && c.status === 'Open' && <form className="inline-form" onSubmit={async e => { e.preventDefault(); await run(`/gms/${p.id}/reconciliation`, 'POST', { key: c.key, note: String(new FormData(e.currentTarget).get('note') || '') }); }}><input name="note" aria-label="Reconciliation explanation" placeholder="Explain the difference" required minLength={10}/><Button variant="secondary" disabled={busy}>Save explanation</Button></form>}</div>)}
    {recorded.map(d => <div className="list-item" key={d.id}><div className="row between"><strong>{d.description}</strong><Badge>{d.status}</Badge></div>{d.note && <p>{d.note}</p>}
      {edit && <form className="inline-form" onSubmit={async e => { e.preventDefault(); await run(`/projects/${p.id}/discrepancies/${d.id}`, 'POST', { expectedVersion: p.version, note: String(new FormData(e.currentTarget).get('note') || '') }); }}><input name="note" aria-label="Reconciliation explanation" defaultValue={d.note} placeholder="Explain the difference" required/><Button variant="secondary" disabled={busy}>Save explanation</Button></form>}</div>)}
  </section>;
}

type Overview = import('../server/integration/allocations').FinanceOverview;
/** Finance by country in US dollars: allocation, approved grants, feed totals and open reconciliation checks, each column with its source. */
export function CountryFinance({ country, revision }: { country: string; revision: number }) {
  const [view, setView] = useState<Overview | null>(null), [failed, setFailed] = useState(''), [open, setOpen] = useState<string | null>(null);
  useEffect(() => { let live = true; api<Overview>('/finance/overview').then(v => { if (live) setView(v); }).catch(e => { if (live) setFailed(e instanceof Error ? e.message : 'Unavailable'); }); return () => { live = false; }; }, [revision]);
  if (failed) return <ErrorMessage error={failed}/>; if (!view) return null;
  const rows = view.countries.filter(c => !country || c.countryCode === country); if (!rows.length) return null;
  return <section className="country-finance"><SectionTitle title="Finance by country"/>
    <div className="table-wrap" role="region" aria-label="Finance by country table" tabIndex={0}><table className="table"><thead><tr><th>Country</th><th>Allocation<small className="block muted">{view.sources.allocated}</small></th><th>Approved grants<small className="block muted">NSC decisions on record</small></th><th>Not yet programmed</th><th>Committed<small className="block muted">{view.sources.committed}</small></th><th>Paid<small className="block muted">{view.sources.paid}</small></th><th>Cofinancing received</th><th>Open checks</th></tr></thead>
      <tbody>{rows.map(c => <Fragment key={c.countryCode}><tr><td>{c.countryName}<small className="block muted">{c.grants} grants</small></td><td><Money value={c.allocated}/>{c.allocations.length > 1 && <small className="block muted">{c.allocations.map(a => `${a.phase} ${a.funding}`).join(', ')}</small>}</td><td><Money value={c.approved}/></td><td><Money value={c.unprogrammed}/></td><td><Money value={c.committed}/></td><td><Money value={c.paid}/></td><td><Money value={c.cofinancingReceived}/></td><td>{c.checks.length ? <button type="button" className="text-link" aria-expanded={open === c.countryCode} onClick={() => setOpen(open === c.countryCode ? null : c.countryCode)}>{c.openChecks} open{c.checks.length > c.openChecks ? `, ${c.checks.length - c.openChecks} explained` : ''}</button> : 'None'}</td></tr>
        {open === c.countryCode && <tr className="detail-row"><td colSpan={8}><ul className="check-rows">{c.checks.map(k => <li key={`${k.projectId}:${k.key}`}><a href={`/core/projects/${k.projectId}?step=6`}>{k.projectTitle}</a><span>{k.title}. {k.detail}</span><Badge tone={k.status === 'Open' ? (k.severity === 'High' ? 'red' : 'amber') : 'green'}>{k.status}</Badge></li>)}</ul></td></tr>}</Fragment>)}</tbody></table></div>
    <p className="muted step-hint">Amounts in US dollars at the rates of {date(view.rates.asOf)}. The allocations and the rate table are samples until PIMS+ supplies them.</p>
  </section>;
}

/** Ending a grant before completion, from step 7. */
export function TerminateGrant({ project: p, refresh }: { project: Project; refresh: () => Promise<void> }) {
  const [open, setOpen] = useState(false); const { run, busy, error, setError } = useAction(refresh);
  return <><Button variant="ghost" onClick={() => { setError(''); setOpen(true); }}>Terminate the grant</Button>
    {open && <Modal className="record-modal" title="Terminate the grant" onClose={() => setOpen(false)}><form className="stack" onSubmit={async e => { e.preventDefault(); const f = Object.fromEntries(new FormData(e.currentTarget)); if (await run(`/gms/${p.id}/terminate`, 'POST', f)) setOpen(false); }}>
      <p className="muted">The grant closes without the closure requirements. Open payment requests are held, and reconciliation shows what is to be recovered or is still owed.</p>
      <Field label="Termination date"><input name="date" type="date" defaultValue={today()} required/></Field><Field label="Reason"><textarea name="reason" rows={4} required minLength={20}/></Field>
      <ErrorMessage error={error}/><Button variant="danger" disabled={busy}>Terminate</Button></form></Modal>}</>;
}
