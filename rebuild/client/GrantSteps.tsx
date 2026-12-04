import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { ArrowUpRight, Check, CircleAlert, Lock } from 'lucide-react';
import type { Activity, ActivityReport, Application, Bootstrap, Project } from '../shared/model';
import { CLOSURE_FACT_KEYS } from '../shared/model';
import { can, isOnlyApplicant } from '../shared/policy';
import { CLOSURE_FACT_HINTS, CLOSURE_FACT_LABELS, GMS_STEPS, activityStage, agreementOf, closureFactsOf, currentStep, grantSteps, isReadOnlyAtSource, originLabel, recordOrigin, type StepNumber, type StepSummary } from '../shared/gms';
import { api, download } from './api';
import { currentLanguage, tx } from '../shared/i18n';
import { GrantMonitoringBlock } from './GrantCases';
import type { GrantIntegration } from './integration-api';
import { ACTIVITY_STAGES, GRANT_TYPES } from '../shared/gms-catalogs';
import { CALENDAR_RULES, grantCalendar } from '../shared/calendar';
import { TerminateGrant } from './GrantFinance';
import { OfflineReview, PostProject } from './SupportTools';
import { NscReview } from './NscReview';
import { ResultsMatrixPanel } from './ResultsMatrix';
import { Badge, Button, ErrorMessage, Field, Modal, Money, date } from './ui';
import './workplan.css';
import { appLocation } from './base';

const stateLabel = { done: 'Done', current: 'In progress', upcoming: 'Not started', 'not-applicable': 'Not applicable' } as const;

/** The seven steps of a grant. On a grant page they run down the side; on an application they run across the top. */
export function StepRail({ steps, selected, onSelect, label = 'Grant steps' }: { steps: StepSummary[]; selected?: number; onSelect?: (step: StepNumber) => void; label?: string }) {
  const rail = useRef<HTMLElement>(null);
  // On a narrow screen the rail scrolls sideways; keep the selected step in view.
  useEffect(() => { const nav = rail.current, item = nav?.querySelector<HTMLElement>('li[data-selected]'); if (nav && item && nav.scrollWidth > nav.clientWidth) nav.scrollLeft = item.offsetLeft - (nav.clientWidth - item.offsetWidth) / 2; }, [selected]);
  return <nav className="step-rail" aria-label={label} ref={rail}><ol>{steps.map(step => {
    const body = <><span className="step-mark" aria-hidden="true">{step.state === 'done' ? <Check size={15} strokeWidth={3}/> : step.n}</span><span className="step-text"><strong>{tx(step.short)}</strong><small>{step.headline}</small></span>{step.attention && <span className="step-attention" title={step.attention}><CircleAlert size={14}/><span className="sr-only">{step.attention}</span></span>}</>;
    return <li key={step.n} data-state={step.state} data-selected={selected === step.n || undefined}>{onSelect ? <button type="button" aria-current={selected === step.n ? 'true' : undefined} aria-label={`Step ${step.n}, ${step.title}: ${stateLabel[step.state]}. ${step.headline}`} onClick={() => onSelect(step.n)}>{body}</button> : <div className="step-static" aria-label={`Step ${step.n}, ${step.title}: ${stateLabel[step.state]}. ${step.headline}`}>{body}</div>}</li>;
  })}</ol></nav>;
}

/** Where a record came from, shown wherever it matters that it cannot be edited here. */
export function OriginNotice({ application, project }: { application?: Application | null; project?: Project | null }) {
  const origin = recordOrigin(application, project); if (origin.route !== 'external') return null;
  return <div className="origin-notice" role="note"><Lock size={16}/><div><strong>Received from {originLabel(origin)}</strong><span>Source ID {origin.sourceId} · batch {origin.batchId} · {date(origin.receivedAt)}. Read-only here. Corrections are made in {originLabel(origin)} and arrive with its next batch.</span></div></div>;
}

/** The steps of an application, its origin and the committee review. An approved application can be registered as a grant from here. */
export function ApplicationSteps({ application, data, refresh }: { application: Application; data: Bootstrap; refresh?: () => Promise<void> }) {
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  const project = data.projects.find(p => p.id === application.projectId && p.applicationId === application.id);
  const steps = grantSteps({ application, project, reports: data.reports });
  const awaiting = application.status === 'Approved' && !application.projectId && can(data.account, 'project.create', application);
  async function register() { setBusy(true); setError(''); try { const created = await api<{ id: string }>(`/applications/${encodeURIComponent(application.id)}/project`, 'POST', { expectedVersion: application.version }); await refresh?.(); appLocation.assign(`/core/projects/${encodeURIComponent(created.id)}?step=3`); } catch (e) { setError(e instanceof Error ? e.message : 'Unable to register the grant.'); setBusy(false); } }
  return <div className="application-steps"><StepRail steps={steps} selected={currentStep(steps)} onSelect={project ? step => { appLocation.href = `/core/projects/${encodeURIComponent(project.id)}?step=${step}`; } : undefined}/>
    {awaiting && <div className="step-next"><div><strong>Approved</strong><span>Register the grant to record its agreement and instalments.</span></div><Button disabled={busy} onClick={() => void register()}>Register the grant</Button></div>}
    <ErrorMessage error={error}/><OriginNotice application={application}/>{!project && <NscReview application={application} data={data} refresh={refresh}/>}</div>;
}

export type StepTools = { edit: boolean; onAddActivity: () => void; onEditActivity: (activity: Activity) => void; expanded: string | null; setExpanded: (id: string | null) => void; renderDetail: (activity: Activity) => ReactNode; onReopen?: () => void };
type PanelProps = { project: Project; application?: Application; data: Bootstrap; step: StepNumber; steps: StepSummary[]; grant: GrantIntegration | null; refresh: () => Promise<void>; tools: StepTools };
const Facts = ({ rows }: { rows: [string, ReactNode][] }) => <dl className="step-facts">{rows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>;

/** One step of a grant: what the record holds for it and the actions that belong to it. */
export function GrantStepPanel({ project: p, application, data, step, steps, grant, refresh, tools }: PanelProps) {
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [dialog, setDialog] = useState<null | { kind: 'agreement' } | { kind: 'report'; activityId: string } | { kind: 'review'; report: ActivityReport; activityTitle: string } | { kind: 'summary' } | { kind: 'fact'; fact: typeof CLOSURE_FACT_KEYS[number]; withdraw: boolean }>(null);
  const summary = steps[step - 1], meta = GMS_STEPS[step - 1];
  const readOnly = isReadOnlyAtSource(p);
  const staff = can(data.account, 'project.edit', p) && !isOnlyApplicant(data.account, p);
  const organization = data.organizations.find(o => o.id === p.organizationId);
  async function run(path: string, method: string, body: unknown) {
    setBusy(true); setError('');
    try { await api(path, method, body); await refresh(); setDialog(null); }
    catch (e) { setError(e instanceof Error ? e.message : 'Unable to save. Please try again.'); }
    finally { setBusy(false); }
  }
  const form = (event: FormEvent<HTMLFormElement>) => { event.preventDefault(); return Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>; };

  let content: ReactNode = null;
  if (step === 1) {
    content = application ? <>
      <Facts rows={[['Call', application.callSnapshot?.title || application.callId], ['Entry', summary.facts.find(f => f.label === 'Entry')?.value], ['Requested', <Money value={application.requestedAmount} currency={application.currency}/>], ['Applicant contact', application.contactName || '—'], ['Proposed period', `${date(application.startDate)} – ${date(application.endDate)}`], ['Form version', application.callSnapshot?.formVersion || application.callVersion || '—']]}/>
      {application.callSnapshot?.criteria.length ? <div className="step-block"><h3>Call criteria</h3><ul className="step-list">{application.callSnapshot.criteria.map(c => <li key={c}>{c}</li>)}</ul></div> : null}
      <a className="text-link" href={`/core/applications/${encodeURIComponent(application.id)}`}>Open the application <ArrowUpRight size={15}/></a>
    </> : <p className="muted">No application on record. This grant was registered from its agreement.</p>;
  }
  if (step === 2) {
    const previous = data.projects.filter(x => x.organizationId === p.organizationId && x.id !== p.id);
    content = application ? <>
      <div className="step-columns">
        <div className="step-block"><h3>Eligibility screening</h3>{application.screening.length ? <table className="table step-table"><tbody>{application.screening.map(s => <tr key={s.rule}><td>{s.rule}</td><td><Badge tone={s.outcome === 'Pass' ? 'green' : s.outcome === 'Concern' ? 'amber' : 'neutral'}>{s.outcome}</Badge></td></tr>)}</tbody></table> : <p className="muted">No screening recorded.</p>}</div>
        <div className="step-block"><h3>Earlier grants to {organization?.name || 'this organization'}</h3>{previous.length ? <ul className="step-list">{previous.map(x => <li key={x.id}><a href={`/core/projects/${encodeURIComponent(x.id)}`}>{x.title}</a> · {x.status} · <Money value={x.grantAmount} currency={x.currency}/></li>)}</ul> : <p className="muted">None.</p>}</div>
      </div>
      <NscReview application={application} data={data} refresh={refresh} embedded/>
      <a className="text-link" href={`/core/applications/${encodeURIComponent(application.id)}`}>Open the application <ArrowUpRight size={15}/></a>
    </> : <p className="muted">No review on record for this grant.</p>;
  }
  if (step === 3) {
    const agreement = agreementOf(p); const session = application?.nscSessions?.filter(x => x.status === 'Confirmed').at(-1);
    const approved = agreement.nscApprovalDate || session?.date || (application?.status === 'Approved' ? application.meetings?.at(-1)?.date : null);
    content = <>
      <Facts rows={[['Agreement', agreement.reference], ['Signed', agreement.signedAt ? `${date(agreement.signedAt)}${agreement.signedBy ? `, ${agreement.signedBy}` : ''}` : 'Not signed'], ['NSC approval', approved ? date(approved) : '—'], ['Project number', p.sourceIds[0] || p.id], ['Grant type', GRANT_TYPES.find(t => t.key === (p.grantType || 'implementation'))?.en], ['Funding', p.funding || 'CORE'], ['Vendor ID', grant?.vendorId || '—'], ['Funding code', agreement.fundingCode || '—'], ...(agreement.recordedBy ? [['Recorded by', `${agreement.recordedBy}, ${date(agreement.recordedAt)}`] as [string, ReactNode]] : [])]}/>
      {agreement.derived && agreement.status === 'Signed' && <p className="muted step-hint">Signature date taken from the grant's start date.</p>}
      <div className="step-block"><h3>Calendar <small>from the agreement and the approved plan</small></h3>
        <ol className="grant-calendar">{grantCalendar(p, data.reports).map(item => <li key={item.key} data-state={item.state}><time dateTime={item.date}>{date(item.date)}</time><span><strong>{item.label}</strong>{item.detail && <small>{item.detail}</small>}</span><Badge tone={item.state === 'done' ? 'green' : item.state === 'overdue' ? 'red' : item.state === 'due' ? 'amber' : 'neutral'}>{item.state === 'done' ? 'Done' : item.state === 'overdue' ? 'Overdue' : item.state === 'due' ? 'Due soon' : 'Upcoming'}</Badge></li>)}</ol>
        <p className="muted step-hint">Sample intervals: interim report {CALENDAR_RULES.interimReportDaysBeforeInstalment} days before each later instalment, final report {CALENDAR_RULES.finalReportDaysAfterEnd} days after the end, closure within {CALENDAR_RULES.closureDaysAfterEnd} days.</p></div>
      {staff && !readOnly && can(data.account, 'finance.read', p) && <div className="row step-actions"><Button variant="secondary" onClick={() => void download(`/gms/${p.id}/agreement-draft`, `${(p.sourceIds[0] || p.id).replace(/[^A-Za-z0-9-]+/g, '-')}-agreement-draft.html`).catch(e => setError(e.message))}>Download the agreement draft</Button><small className="muted">Filled from the approved record. Sample layout until the official template is supplied.</small></div>}
      {staff && !readOnly && agreement.status !== 'Signed' && p.status !== 'Closed' && <div className="row step-actions"><Button onClick={() => { setError(''); setDialog({ kind: 'agreement' }); }}>Record the signed agreement</Button></div>}
    </>;
  }
  if (step === 4) { const free = data.indicators.filter(d => d.active && (!d.countryCode || d.countryCode === p.countryCode) && !p.indicators.some(i => i.definitionId === d.id) && !data.indicators.some(next => next.supersedesId === d.id && next.countryCode === p.countryCode));
    content = <><ResultsMatrixPanel project={p} data={data} refresh={refresh} readOnly={readOnly} tools={tools}/>
      {staff && !readOnly && p.status !== 'Closed' && can(data.account, 'project.approve', p) && free.length > 0 && <details className="step-block add-indicator"><summary>Add an indicator to this grant</summary><form className="stack" onSubmit={e => { const f = form(e); void run(`/gms/${p.id}/indicators`, 'POST', f); }}>
        <Field label="Indicator"><select name="definitionId" required>{free.map(d => <option key={d.id} value={d.id}>{d.name} ({d.unit})</option>)}</select></Field>
        <div className="field-grid"><Field label="Baseline"><input name="baseline" type="number" step="any"/></Field><Field label="Target"><input name="target" type="number" step="any"/></Field></div>
        <Field label="Why it is added now"><input name="reason" required minLength={10}/></Field><div><Button variant="secondary" disabled={busy}>Add the indicator</Button></div></form></details>}</>; }
  if (step === 5) {
    const maySubmit = can(data.account, 'activity.submit', p) && p.status !== 'Closed' && !readOnly; const mayReview = can(data.account, 'activity.review', p);
    const offline = !readOnly && p.status !== 'Closed' && (can(data.account, 'activity.edit', p) || can(data.account, 'project.edit', p)) ? <OfflineReview project={p} refresh={refresh}/> : null;
    content = <>{p.activities.length ? p.activities.map(a => { const reports = a.reports || []; const waiting = reports.some(r => r.status === 'Submitted'); const claimed = reports.filter(r => r.status === 'Accepted').reduce((n, r) => n + (r.claimedAmount || 0), 0); const open = tools.expanded === a.id;
      return <section className="activity-report-group" key={a.id}>
        <header><div><h3><button type="button" className="table-title" aria-expanded={open} onClick={() => tools.setExpanded(open ? null : a.id)}>{a.title}</button></h3><small>{a.owner ? `${a.owner} · ` : ''}{date(a.plannedStart)} – {date(a.plannedEnd)}{activityStage(a) === 'completed' ? '' : ` · ${a.progress}% complete`}{claimed ? <> · <Money value={claimed} currency={p.currency}/> claimed and accepted</> : null}</small></div><div className="row"><Badge tone={a.status === 'Accepted' ? 'green' : a.status === 'Returned' ? 'amber' : 'neutral'}>{a.status === 'Returned' || a.status === 'Submitted' ? a.status : ACTIVITY_STAGES.find(x => x.key === activityStage(a))![currentLanguage() === 'es' ? 'es' : 'en']}</Badge>{maySubmit && !waiting && a.status !== 'Accepted' && <Button variant="secondary" onClick={() => { setError(''); setDialog({ kind: 'report', activityId: a.id }); }}>Submit a report</Button>}<Button variant="ghost" aria-expanded={open} onClick={() => tools.setExpanded(open ? null : a.id)}>{open ? 'Close' : 'Details'}</Button></div></header>
        {reports.length > 0 && <ol className="activity-reports">{reports.map(r => <li key={r.id} data-status={r.status}><div className="activity-report-head"><strong>{r.period}</strong><Badge tone={r.status === 'Accepted' ? 'green' : r.status === 'Returned' ? 'amber' : 'neutral'}>{r.status}</Badge><span className="muted">{r.submittedByName}, {date(r.submittedAt)}</span>{r.claimedAmount != null && <span className="activity-claim">Claimed <Money value={r.claimedAmount} currency={r.currency}/></span>}{mayReview && r.status === 'Submitted' && r.submittedBy !== data.account.id && <Button onClick={() => { setError(''); setDialog({ kind: 'review', report: r, activityTitle: a.title }); }}>Review</Button>}</div>
          <p>{r.narrative}</p>
          {r.reviewedAt && <div className="step-note"><strong>{r.status === 'Accepted' ? 'Accepted' : 'Returned'} by {r.reviewedByName}, {date(r.reviewedAt)}</strong>{r.reviewComment && <p>{r.reviewComment}</p>}{Object.values(r.observations).some(Boolean) && <dl className="observation-grid">{([['general', 'General'], ['gender', 'Gender'], ['risks', 'Risks'], ['lessons', 'Lessons learned']] as const).filter(([key]) => r.observations[key]).map(([key, label]) => <div key={key}><dt>{label}</dt><dd>{r.observations[key]}</dd></div>)}</dl>}</div>}
        </li>)}</ol>}
        {!reports.length && a.status !== 'Accepted' && <p className="muted activity-empty">No report yet.</p>}
        {open && <div className="activity-detail-wrap">{tools.renderDetail(a)}</div>}
      </section>; }) : <p className="muted">No activities planned yet.</p>}{offline}<GrantMonitoringBlock data={data} project={p} refresh={refresh}/></>;
  }
  if (step === 6) {
    const exceptions = (grant?.feedRows || []).filter(r => r.match.status === 'Exception');
    content = exceptions.length > 0 ? <div className="step-note attention" style={{ marginTop: 0 }}><strong>{exceptions.length} finance transaction{exceptions.length === 1 ? '' : 's'} to resolve</strong>{exceptions.map(r => <p key={r.id}>{r.sourceId}: {r.match.reason}</p>)}<a className="text-link" href="/core/integrations?view=feed">Open the finance feed <ArrowUpRight size={15}/></a></div> : null;
  }
  if (step === 7) {
    const facts = closureFactsOf(p); const mayClose = can(data.account, 'project.close', p) && p.status !== 'Closed' && !readOnly; const maySummarize = !readOnly && p.status !== 'Closed' && p.activities.length > 0 && p.activities.every(a => a.status === 'Accepted') && (can(data.account, 'activity.submit', p) || can(data.account, 'project.edit', p));
    content = <>
      <ol className="closure-facts">{CLOSURE_FACT_KEYS.map(key => { const fact = facts[key]; return <li key={key} data-done={fact.done}><span className="step-mark" aria-hidden="true">{fact.done ? <Check size={15} strokeWidth={3}/> : ''}</span><div><strong>{CLOSURE_FACT_LABELS[key]}</strong><small>{fact.done ? `${fact.date ? `Confirmed ${date(fact.date)}` : 'Confirmed'}${fact.by ? ` by ${fact.by}` : ''}${fact.note ? `. ${fact.note}` : ''}` : CLOSURE_FACT_HINTS[key]}</small></div>{mayClose && (fact.done ? key !== 'administrativeClosure' && <Button variant="ghost" onClick={() => { setError(''); setDialog({ kind: 'fact', fact: key, withdraw: true }); }}>Withdraw</Button> : <Button variant="secondary" onClick={() => { setError(''); setDialog({ kind: 'fact', fact: key, withdraw: false }); }}>Record</Button>)}</li>; })}</ol>
      <div className="step-block closing-summary"><h3>Grantee's closing summary</h3>
        {p.closingSummary ? <><p className="report-prose">{p.closingSummary.summary}</p><p className="report-prose"><strong>Sustaining the results.</strong> {p.closingSummary.sustainability}</p><small className="muted">{p.closingSummary.byName}, {date(p.closingSummary.at)}</small></> : <p className="muted">{p.status === 'Closed' ? 'None on record for this grant.' : p.activities.every(a => a.status === 'Accepted') && p.activities.length ? 'Not yet received.' : 'Written once every activity is completed.'}</p>}
        {maySummarize && <div className="row step-actions"><Button variant="secondary" onClick={() => { setError(''); setDialog({ kind: 'summary' }); }}>{p.closingSummary ? 'Revise the closing summary' : 'Write the closing summary'}</Button></div>}</div>
      <PostProject project={p} data={data} refresh={refresh}/>
      {p.termination && <div className="step-note attention"><strong>Terminated {date(p.termination.date)}</strong><p>{p.termination.reason}</p><small className="muted">{p.termination.byName}</small></div>}
      {p.status === 'Closed' && !p.termination && <p className="muted step-hint">Closed {date(p.closure.closedAt)}. {p.closure.note}</p>}
      {mayClose && staff && <div className="row step-actions"><TerminateGrant project={p} refresh={refresh}/></div>}
      {tools.onReopen && <div className="row step-actions"><Button variant="secondary" onClick={tools.onReopen}>Reopen project</Button></div>}
    </>;
  }

  return <section className="step-panel" aria-label={`Step ${step}: ${meta.title}`}>
    <header className="step-panel-head"><div><span className="eyebrow">Step {step} of 7</span><h2>{tx(meta.title)}</h2><p>{summary.headline}{summary.attention ? `. ${summary.attention}.` : ''}</p><small className="step-who">{meta.doneBy}</small></div><Badge tone={summary.state === 'done' ? 'green' : summary.state === 'current' ? 'amber' : 'neutral'}>{tx(stateLabel[summary.state])}</Badge></header>
    {readOnly && <OriginNotice application={application} project={p}/>}
    {!dialog && <ErrorMessage error={error}/>}
    {content && <div className="step-panel-body">{content}</div>}
    {dialog?.kind === 'agreement' && <Modal className="record-modal" title="Record the signed agreement" onClose={() => setDialog(null)}><form className="stack" onSubmit={e => { const f = form(e); void run(`/gms/${p.id}/agreement`, 'POST', f); }}>
      <Field label="Agreement reference"><input name="reference" defaultValue={agreementOf(p).reference} required/></Field>
      <div className="form-grid"><Field label="NSC approval date"><input name="nscApprovalDate" type="date" required/></Field><Field label="Signature date"><input name="signedAt" type="date" required/></Field></div>
      <Field label="Signed for the grantee by"><input name="signedBy" placeholder="Name and role" required/></Field>
      <div className="form-grid"><Field label="Grant type"><select name="grantType" defaultValue={p.grantType || 'implementation'}>{GRANT_TYPES.map(t => <option key={t.key} value={t.key}>{t.en}</option>)}</select></Field><Field label="Funding"><select name="funding" defaultValue={p.funding || 'CORE'}><option>CORE</option><option>STAR</option></select></Field></div>
      <Field label="Funding code" hint="Fund and donor codes for the purchase order"><input name="fundingCode" placeholder="62000-10003"/></Field>
      <p className="muted">Recording the signature starts the grant.</p>
      <ErrorMessage error={error}/><Button disabled={busy}>Record agreement</Button></form></Modal>}

    {dialog?.kind === 'summary' && <Modal className="record-modal" title="Closing summary" onClose={() => setDialog(null)}><form className="stack" onSubmit={e => { const f = form(e); void run(`/gms/${p.id}/closing-summary`, 'POST', f); }}>
      <Field label="What the grant achieved"><textarea name="summary" rows={6} required minLength={40} defaultValue={p.closingSummary?.summary || ''}/></Field>
      <Field label="How the results will be sustained"><textarea name="sustainability" rows={4} required minLength={20} defaultValue={p.closingSummary?.sustainability || ''}/></Field>
      <ErrorMessage error={error}/><div className="modal-actions"><Button type="button" variant="ghost" onClick={() => setDialog(null)}>Cancel</Button><Button disabled={busy}>Submit the closing summary</Button></div></form></Modal>}

    {dialog?.kind === 'report' && <Modal className="record-modal" title="Activity report" onClose={() => setDialog(null)}><form className="stack" onSubmit={e => { const f = form(e); void run(`/gms/${p.id}/activity-reports`, 'POST', { activityId: dialog.activityId, period: f.period, narrative: f.narrative, claimedAmount: f.claimedAmount, evidenceNote: f.evidenceNote, evidenceIds: new FormData(e.currentTarget).getAll('evidenceIds') }); }}>
      <p className="muted">{p.activities.find(a => a.id === dialog.activityId)?.title}</p>
      <div className="form-grid"><Field label="Reporting period"><input name="period" type="month" defaultValue={new Date().toISOString().slice(0, 7)} required/></Field><Field label={`Amount claimed (${p.currency})`} hint="Leave empty if nothing is claimed"><input name="claimedAmount" type="number" min="0" step="1" inputMode="numeric"/></Field></div>
      <Field label="What was done"><textarea name="narrative" rows={5} minLength={20} required/></Field>
      {data.assets.some(a => a.projectId === p.id) && <fieldset className="choice-list"><legend>Evidence already on the grant</legend>{data.assets.filter(a => a.projectId === p.id).slice(0, 8).map(a => <label key={a.id}><input type="checkbox" name="evidenceIds" value={a.id}/><span>{a.name}<small>{a.kind}</small></span></label>)}</fieldset>}
      <Field label="If no file is attached, where the evidence is held"><input name="evidenceNote"/></Field>
      <ErrorMessage error={error}/><Button disabled={busy}>Submit for review</Button></form></Modal>}

    {dialog?.kind === 'review' && <Modal className="record-modal" title="Review the activity report" onClose={() => setDialog(null)} wide><form className="stack" onSubmit={e => { const f = form(e); const decision = ((e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null)?.value || 'Accepted'; void run(`/gms/${p.id}/activity-reports/${dialog.report.id}`, 'PATCH', { decision, comment: f.comment, completes: f.completes === 'on', observations: { general: f.general, gender: f.gender, risks: f.risks, lessons: f.lessons } }); }}>
      <div className="step-note"><strong>{dialog.activityTitle} · {dialog.report.period}{dialog.report.claimedAmount != null ? ` · claimed ${dialog.report.currency} ${dialog.report.claimedAmount.toLocaleString('en-US')}` : ''}</strong><p>{dialog.report.narrative}</p></div>
      <Field label="Comment to the grantee" hint="Required when returning the report"><textarea name="comment" rows={2}/></Field>
      <div className="form-grid"><Field label="General observations"><textarea name="general" rows={2}/></Field><Field label="Gender"><textarea name="gender" rows={2}/></Field><Field label="Risks"><textarea name="risks" rows={2}/></Field><Field label="Lessons learned"><textarea name="lessons" rows={2}/></Field></div>
      <label className="check-field"><input type="checkbox" name="completes"/>This report completes the activity</label>
      <ErrorMessage error={error}/><div className="row"><Button disabled={busy} name="decision" value="Accepted">Accept</Button><Button variant="secondary" disabled={busy} name="decision" value="Returned">Return to the grantee</Button></div></form></Modal>}

    {dialog?.kind === 'fact' && <Modal className="record-modal" title={dialog.withdraw ? `Withdraw: ${CLOSURE_FACT_LABELS[dialog.fact]}` : CLOSURE_FACT_LABELS[dialog.fact]} onClose={() => setDialog(null)}><form className="stack" onSubmit={e => { const f = form(e); void run(`/gms/${p.id}/closure-facts`, 'PATCH', { fact: dialog.fact, done: !dialog.withdraw, date: f.date, note: f.note }); }}>
      {!dialog.withdraw && <Field label="Date confirmed"><input name="date" type="date" defaultValue={new Date().toISOString().slice(0, 10)} required/></Field>}
      <Field label="Note"><input name="note" placeholder={dialog.withdraw ? 'Why this is being withdrawn' : 'Optional'}/></Field>
      {dialog.fact === 'administrativeClosure' && !dialog.withdraw && <p className="muted">This closes the grant.</p>}
      <ErrorMessage error={error}/><Button disabled={busy} variant={dialog.fact === 'administrativeClosure' && !dialog.withdraw ? 'danger' : 'primary'}>{dialog.withdraw ? 'Withdraw' : dialog.fact === 'administrativeClosure' ? 'Close the grant' : 'Record'}</Button></form></Modal>}
  </section>;
}

/** The step list for a grant page. */
export function GrantSteps({ project, application, steps, selected, onSelect }: { project: Project; application?: Application; steps: StepSummary[]; selected: number; onSelect: (step: StepNumber) => void }) {
  const origin = recordOrigin(application, project);
  return <div className="grant-steps"><div className="grant-steps-head"><span className="eyebrow">{tx('Grant steps')}</span>{origin.route === 'external' && <span className="grant-source">From {originLabel(origin)}</span>}</div><StepRail steps={steps} selected={selected || undefined} onSelect={onSelect}/></div>;
}
