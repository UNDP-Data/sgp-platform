import { useEffect, useMemo, useState, type FormEvent } from "react";
import { ArrowRight, CheckCircle2, Database, Download, FileWarning, Pencil, Plus, RefreshCw, Save, Search, ShieldCheck } from "lucide-react";
import { ROLE_LABELS, type Role } from "../auth/roles";
import { AppLink } from "../components/AppLink";
import { ActionResultMessage } from "../components/ActionResultMessage";
import { Empty, Loading } from "../components/PagePrimitives";
import { navigateTo } from "../lib/browser/navigation";
import { operationalSnapshotForRole, type OperationalState } from "../operations/operationalData";
import { useOperationalStore } from "../operations/operationalStore";
import { withDemoRole } from "../routing/demoRoleRouting";
import {
  allowedGmsTransitions, annualWorkPlanTotals, filterGmsRecords, GMS_TRANSITIONS, gmsExportManifest, gmsRoleCanCreate, gmsRoleCanEdit, gmsSnapshotForRole, importRunControls, reportingPeriodCountryReportSourceIssues,
  type AnnualWorkPlan, type GmsRecord, type GmsState, type ImportRun, type QaIssue, type ReportingPeriod, type TransitionAssessment
} from "./gmsData";
import { useGmsActions } from "./gmsBackend";
import { GmsRecordEditor } from "./GmsRecordEditor";
import { GMS_WORKSPACE_BY_SECTION, type GmsWorkspaceSection } from "./gmsRegistry";
import { useGmsStore } from "./gmsStore";

export type { GmsWorkspaceSection } from "./gmsRegistry";

const SECTION_CONFIG = GMS_WORKSPACE_BY_SECTION;
type UiResult = { tone: "success" | "error"; message?: string; messages?: string[] } | null;

function money(value: number) {
  return new Intl.NumberFormat(undefined, { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(value);
}

function downloadBlob(blob: Blob, fileName: string) {
  const href = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = href; anchor.download = fileName; anchor.click();
  URL.revokeObjectURL(href);
}

function SyncNotice() {
  const sync = useGmsStore((state) => state.syncState);
  if (sync.status === "idle" || sync.status === "loading") return <Loading label={sync.message} />;
  if (sync.status === "error") return <ActionResultMessage result={{ tone: "error", message: sync.message }} />;
  return <div className={`boundary-callout${sync.status === "connected" ? " boundary-callout--success" : ""}`} data-gms-sync-state={sync.status} role="status">
    <Database aria-hidden="true" /><div><strong>{sync.status === "connected" ? "Backend persistence active" : "Persisted local fallback active"}</strong><p>{sync.message}{sync.lastSyncedAt ? ` Last synchronized ${new Date(sync.lastSyncedAt).toLocaleString()}.` : ""}</p></div>
  </div>;
}

function WorkflowContract({ role, section, record }: { role: Role; section: GmsWorkspaceSection; record?: GmsRecord }) {
  const config = SECTION_CONFIG[section];
  const next = record ? allowedGmsTransitions(role, config.collection, record.status) : [];
  return <section className="gms-detail-card" data-gms-workflow-contract={config.workflowId}>
    <h3>{config.workflowId} · authority, validation and handoff</h3>
    <dl className="gms-detail-list">
      <div><dt>Current authority</dt><dd>{ROLE_LABELS[role]} · {record ? next.length ? `may move this record to ${next.join(" or ")}` : "no transition is assigned at the current state" : `authorized workspace role (${config.roles.map((item) => ROLE_LABELS[item]).join(", ")})`}</dd></div>
      <div><dt>Input handoff</dt><dd>{config.upstreamHandoff}</dd></div>
      <div><dt>Validation gate</dt><dd>{config.validationSummary} Required contract fields: {config.requiredFields.join(", ")}.</dd></div>
      <div><dt>Output handoff</dt><dd>{config.downstreamHandoff}</dd></div>
      <div><dt>Completion evidence</dt><dd>{config.completionEvidence} Completion states: {config.terminalStates.join(", ")}.</dd></div>
    </dl>
  </section>;
}

function RecordSummary({ record }: { record: GmsRecord }) {
  if ("snapshot" in record) {
    const controls = importRunControls(record as ImportRun);
    return <div className="gms-summary-grid">
      <div><span>Source rows</span><strong>{controls.sourceRows}</strong></div>
      <div><span>Accepted</span><strong>{controls.rows.ACCEPTED}</strong></div>
      <div><span>Quarantined</span><strong>{controls.rows.QUARANTINED}</strong></div>
      <div><span>Duplicate impact</span><strong>{money(controls.amounts.DUPLICATE)}</strong></div>
    </div>;
  }
  if ("lines" in record) {
    const totals = annualWorkPlanTotals(record as AnnualWorkPlan);
    return <div className="gms-summary-grid"><div><span>SGP request</span><strong>{money(totals.sgp)}</strong></div><div><span>Co-financing</span><strong>{money(totals.cofinancing)}</strong></div><div><span>Prior approved</span><strong>{money(totals.prior)}</strong></div><div><span>Variance to actual</span><strong>{money(totals.variance)}</strong></div></div>;
  }
  if ("components" in record) {
    const assessment = record as TransitionAssessment;
    return <div className="gms-summary-grid"><div><span>Rule set</span><strong>{assessment.ruleSetVersion}</strong></div><div><span>Components</span><strong>{assessment.components.length}</strong></div><div><span>Score</span><strong>{assessment.calculatedScore ?? "Not calculated"}</strong></div><div><span>Decision</span><strong>{assessment.finalDecision || "Pending"}</strong></div></div>;
  }
  if ("severity" in record) {
    const issue = record as QaIssue;
    return <div className="gms-summary-grid"><div><span>Rule</span><strong>{issue.ruleId}</strong></div><div><span>Severity</span><strong>{issue.severity}</strong></div><div><span>Entity</span><strong>{issue.entityType}</strong></div><div><span>Owner</span><strong>{issue.assignee || "Unassigned"}</strong></div></div>;
  }
  if ("amount" in record) return <div className="gms-summary-grid"><div><span>Amount</span><strong>{money(Number(record.amount))}</strong></div><div><span>Type</span><strong>{String(record.eventType)}</strong></div><div><span>Effective</span><strong>{String(record.effectiveDate)}</strong></div><div><span>Evidence</span><strong>{Array.isArray(record.evidenceVersionIds) ? record.evidenceVersionIds.length : 0}</strong></div></div>;
  if ("yearlyOutputs" in record) return <div className="gms-summary-grid"><div><span>Scenario</span><strong>{String(record.name)}</strong></div><div><span>Assumptions</span><strong>{String(record.assumptionsVersion)}</strong></div><div><span>Years</span><strong>{Array.isArray(record.yearlyOutputs) ? record.yearlyOutputs.length : 0}</strong></div><div><span>Version</span><strong>{record.version}</strong></div></div>;
  const period = record as ReportingPeriod;
  return <div className="gms-summary-grid"><div><span>Period</span><strong>{period.periodStart} – {period.periodEnd}</strong></div><div><span>Reconciled imports</span><strong>{period.sourceSnapshotIds.length}</strong></div><div><span>Locked AMR manifests</span><strong>{period.countryReportSources.length}</strong></div><div><span>Version</span><strong>{period.version}</strong></div></div>;
}

function DetailRows({ record }: { record: GmsRecord }) {
  const hidden = new Set(["scope", "source", "createdAt", "createdBy", "updatedAt", "updatedBy", "id", "code", "status", "version"]);
  const rows = Object.entries(record).filter(([key]) => !hidden.has(key));
  return <dl className="gms-detail-list">{rows.map(([key, value]) => <div key={key}><dt>{key.replace(/([A-Z])/g, " $1").replaceAll("_", " ")}</dt><dd>{typeof value === "string" || typeof value === "number" || typeof value === "boolean" ? String(value) : <pre>{JSON.stringify(value, null, 2)}</pre>}</dd></div>)}</dl>;
}

function ReportingSourceLineage({ period, state, operations }: { period: ReportingPeriod; state: GmsState; operations: OperationalState }) {
  const issues = reportingPeriodCountryReportSourceIssues(period, operations);
  return <section className="gms-detail-card" data-reporting-source-lineage="WF-008→WF-031">
    <h3>WF-008 → WF-031 source lineage</h3>
    <p>Official publication is bound to reconciled import snapshots and immutable country AMR snapshots with their checksummed DOCX, XLSX, PDF and JSON outputs.</p>
    {issues.length ? <div className="boundary-callout"><FileWarning /><div><strong>Country-report coverage is not ready</strong><ul>{issues.map((issue) => <li key={issue}>{issue}</li>)}</ul></div></div> : <div className="boundary-callout"><ShieldCheck /><div><strong>Country-report lineage is complete</strong><p>Every programme and reporting year in scope resolves to a locked, unchanged AMR output manifest.</p></div></div>}
    <div className="operations-timeline">
      {period.sourceSnapshotIds.map((id) => {
        const run = state.importRuns.find((item) => item.id === id);
        return <article key={id}><Database /><div><strong>{run?.code || id}</strong><p>Reconciled import snapshot</p><small>{run?.snapshot.checksumSha256 || "Checksum unavailable"} · {run?.status || "Missing"}</small></div></article>;
      })}
      {period.countryReportSources.map((source) => <article key={source.countryReportId}><CheckCircle2 /><div><strong>{source.countryReportCode} · {source.reportingYear}</strong><p>{source.programmeId} · {source.snapshotId}</p><small>{source.snapshotChecksum}</small><small>{source.outputs.map((output) => `${output.format.toUpperCase()} ${output.outputId} ${output.checksum}`).join(" · ")}</small></div></article>)}
    </div>
  </section>;
}

function TransitionFields({ collection, target, values, setValue }: { collection: import("./gmsData").GmsCollection; target: string; values: Record<string, string>; setValue: (name: string, value: string) => void }) {
  if (target === "ASSIGNED") return <label>Assignee<input value={values.assignee || ""} onChange={(event) => setValue("assignee", event.target.value)} required /></label>;
  if (target === "RESOLUTION_PROPOSED") return <label>Resolution note<textarea rows={3} value={values.resolutionNote || ""} onChange={(event) => setValue("resolutionNote", event.target.value)} required /></label>;
  if (target === "WAIVED") return <label>Waiver review date<input type="date" value={values.reviewAt || ""} onChange={(event) => setValue("reviewAt", event.target.value)} required /></label>;
  if (target === "CPMT_CLEARED") return <><label>Eligibility decision<select value={values.eligibilityDecision || "ELIGIBLE"} onChange={(event) => setValue("eligibilityDecision", event.target.value)}><option>ELIGIBLE</option><option>CONDITIONAL</option><option>INELIGIBLE</option></select></label><label>Eligibility rationale<textarea rows={3} value={values.eligibilityRationale || ""} onChange={(event) => setValue("eligibilityRationale", event.target.value)} required /></label></>;
  if (target === "GM_APPROVED") return <label>GM approver account ID<input value={values.gmApproverId || ""} onChange={(event) => setValue("gmApproverId", event.target.value)} required /></label>;
  if (target === "REGIONAL_REVIEW") return <label>Regional reviewer account ID<input value={values.regionalReviewerId || ""} onChange={(event) => setValue("regionalReviewerId", event.target.value)} required /></label>;
  if (target === "CPMT_REVIEW") return <><label>CPMT reviewer account ID<input value={values.cpmtReviewerId || ""} onChange={(event) => setValue("cpmtReviewerId", event.target.value)} required /></label><label>Regional review note<textarea rows={3} value={values.regionalReviewNote || ""} onChange={(event) => setValue("regionalReviewNote", event.target.value)} required /></label></>;
  if (target === "FINAL_DECISION") return <><label>Decision maker account ID<input value={values.decisionMakerId || ""} onChange={(event) => setValue("decisionMakerId", event.target.value)} required /></label><label>Final decision<input value={values.finalDecision || ""} onChange={(event) => setValue("finalDecision", event.target.value)} required /></label><label>Effective date<input type="date" value={values.effectiveDate || ""} onChange={(event) => setValue("effectiveDate", event.target.value)} required /></label><label>Override rationale, when needed<textarea rows={2} value={values.overrideReason || ""} onChange={(event) => setValue("overrideReason", event.target.value)} /></label></>;
  if (target === "PUBLISHED" && collection === "transitionAssessments") return <label>Publication account ID<input value={values.publisherId || ""} onChange={(event) => setValue("publisherId", event.target.value)} required /></label>;
  return null;
}

function needsLocalIdentityEvidence(collection: import("./gmsData").GmsCollection, target: string) {
  return (collection === "annualWorkPlans" && target === "GM_APPROVED")
    || (collection === "transitionAssessments" && ["REGIONAL_REVIEW", "CPMT_REVIEW", "FINAL_DECISION", "PUBLISHED"].includes(target));
}

function Detail({ role, section, record, state, operations }: { role: Role; section: GmsWorkspaceSection; record: GmsRecord; state: GmsState; operations: OperationalState }) {
  const config = SECTION_CONFIG[section];
  const actions = useGmsActions();
  const nextStates = allowedGmsTransitions(role, config.collection, record.status);
  const possibleStates = GMS_TRANSITIONS[config.collection][record.status] || [];
  const [target, setTarget] = useState(nextStates[0] || "");
  const [reason, setReason] = useState("");
  const [values, setValues] = useState<Record<string, string>>({});
  const [result, setResult] = useState<{ ok: boolean; errors?: string[] } | null>(null);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editResult, setEditResult] = useState<UiResult>(null);
  const [exportResult, setExportResult] = useState<UiResult>(null);
  useEffect(() => {
    setTarget((current) => nextStates.includes(current) ? current : nextStates[0] || "");
  }, [record.status, role, nextStates.join("|")]);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!target || busy) return;
    setBusy(true); setResult(null);
    try {
      const submittedValues = target === "CPMT_CLEARED" && !values.eligibilityDecision
        ? { eligibilityDecision: "ELIGIBLE", ...values }
        : values;
      const response = await actions.transitionRecord(role, config.collection, record.id, record.version, target, reason, submittedValues);
      setResult(response.ok ? { ok: true } : { ok: false, errors: response.errors });
      if (response.ok) { setReason(""); setValues({}); }
    } finally {
      setBusy(false);
    }
  };
  const exportRecord = () => {
    try {
      const manifest = gmsExportManifest(state, config.collection, [record], { id: record.id });
      downloadBlob(new Blob([JSON.stringify(manifest, null, 2)], { type: "application/json" }), `${record.code}-lineage.json`);
      setExportResult({ tone: "success", message: "Record, workflow metadata and source lineage exported." });
    } catch (error) {
      setExportResult({ tone: "error", message: error instanceof Error ? error.message : "The record export could not be generated." });
    }
  };
  const saveEdits = async (values: Record<string, unknown>, editReason: string) => {
    if (busy) return;
    setBusy(true); setEditResult(null);
    try {
      const response = await actions.updateRecord(role, config.collection, record.id, record.version, values, editReason);
      if (response.ok) {
        setEditing(false);
        setEditResult({ tone: "success", message: "Governed edits saved as a new record version with an audit event." });
      } else setEditResult({ tone: "error", messages: response.errors });
    } finally {
      setBusy(false);
    }
  };
  return <div className="gms-workspace">
    <AppLink className="text-link" href={`/workspace/${section}`}>Back to {config.title}</AppLink>
    <header className="gms-record-header"><div><span className="badge">{record.status}</span><h2>{record.code}</h2><p>Version {record.version} · {record.source.system}</p></div><div className="gms-header-actions">{gmsRoleCanEdit(role, config.collection, record.status) && <button type="button" className="button button--secondary" onClick={() => { setEditing((current) => !current); setEditResult(null); }}><Pencil size={16} /> {editing ? "Close editor" : "Edit structured record"}</button>}<button type="button" className="button button--secondary" onClick={exportRecord}><Download size={16} /> Export record and lineage</button></div></header>
    <SyncNotice />
    <ActionResultMessage result={exportResult} />
    <ActionResultMessage result={editResult} />
    <WorkflowContract role={role} section={section} record={record} />
    {editing && <GmsRecordEditor mode="edit" role={role} section={section} state={state} operations={operations} record={record} busy={busy} onCancel={() => setEditing(false)} onSubmit={saveEdits} />}
    <RecordSummary record={record} />
    {config.collection === "reportingPeriods" && <ReportingSourceLineage period={record as ReportingPeriod} state={state} operations={operations} />}
    <section className="gms-detail-card"><h3>Governed record</h3><DetailRows record={record} /></section>
    <section className="gms-action-card"><h3>Workflow action</h3>{nextStates.length ? <form onSubmit={submit}><label>Next state<select value={target} onChange={(event) => { setTarget(event.target.value); setValues({}); }} required disabled={busy}>{nextStates.map((state) => <option key={state}>{state}</option>)}</select></label><TransitionFields collection={config.collection} target={target} values={values} setValue={(name, value) => setValues((current) => ({ ...current, [name]: value }))} />{needsLocalIdentityEvidence(config.collection, target) && <div className="boundary-callout"><div><strong>Local identity evidence pending enterprise SSO</strong><p>This explicit account ID records separation-of-duties evidence for local validation. It does not grant authority or bypass the current authenticated appointment.</p></div></div>}<label>Reason<textarea rows={3} value={reason} onChange={(event) => setReason(event.target.value)} required disabled={busy} /></label><button className="button button--primary" type="submit" disabled={busy}>{busy ? "Applying and auditing…" : "Apply governed transition"} <ArrowRight size={16} /></button></form> : possibleStates.length ? <div className="boundary-callout"><ShieldCheck /><div><strong>Read-only at this state</strong><p>{ROLE_LABELS[role]} can view the governed record and its evidence, but the next handoff is assigned to another authority.</p></div></div> : <p><CheckCircle2 size={18} /> This record is at a terminal state.</p>}{result && <ActionResultMessage result={result.ok ? { tone: "success", message: "Workflow transition completed, persisted and audited." } : { tone: "error", messages: result.errors || [] }} />}</section>
  </div>;
}

function ExtraPanels({ section, query, state }: { section: GmsWorkspaceSection; query: string; state: GmsState }) {
  if (section === "imports") {
    const term = query.trim().toLocaleLowerCase();
    const rows = state.importRuns.flatMap((run) => run.rows).filter((row) => !term || JSON.stringify(row).toLocaleLowerCase().includes(term));
    return <><section className="gms-detail-card"><h3>Source contracts and freshness</h3>{state.sourceContracts.length ? state.sourceContracts.map((contract) => <article className="gms-source-row" key={contract.code}><Database /><div><strong>{contract.name}</strong><span>{contract.code} · contract {contract.version}</span><small>{contract.publicationCritical ? "Publication critical" : "Supporting source"} · freshness SLA {contract.freshnessSlaHours} hours</small></div><span className="badge">Configured</span></article>) : <Empty title="No source contracts" body="No versioned import contract is available to the active assignment." />}</section><section className="gms-detail-card"><h3>Expenditure rows</h3>{rows.length ? <div className="table-scroll"><table><thead><tr><th>Source key</th><th>PO / invoice</th><th>Project</th><th>Posting date</th><th>Class</th><th>Outcome</th><th>Amount</th></tr></thead><tbody>{rows.map((row) => <tr key={row.id}><td>{row.sourceTransactionId}/{row.sourceLineId}</td><td>{row.purchaseOrderNumber || "No PO"}{row.purchaseOrderLine ? ` / ${row.purchaseOrderLine}` : ""}<small>{row.invoiceReference || "No invoice reference"}</small></td><td>{row.projectId || "Unmatched"}</td><td>{row.postingDate}</td><td>{row.expenditureType}</td><td>{row.outcome}</td><td>{money(row.amount)}</td></tr>)}</tbody></table></div> : <Empty title="No matching expenditure rows" body="Clear the search or load an authorized source snapshot." />}</section></>;
  }
  if (section === "allocations") return <section className="gms-detail-card"><h3>Funding envelopes</h3>{state.fundingEnvelopes.length ? state.fundingEnvelopes.map((item) => <article className="gms-source-row" key={item.id}><ShieldCheck /><div><strong>{item.code}</strong><span>{item.operationalPhase} · {item.fundingSource}</span><small>{item.unallocated ? "Global / unallocated" : item.programmeId} · {money(item.ceiling)}</small></div><span className="badge">{item.status}</span></article>) : <Empty title="No funding envelopes" body="No active envelope is available to the current assignment." />}</section>;
  if (section === "budgets") return <section className="gms-detail-card"><h3>Budget cycles</h3>{state.budgetCycles.length ? state.budgetCycles.map((item) => <article className="gms-source-row" key={item.id}><RefreshCw /><div><strong>{item.code}</strong><span>{item.reportingYear} · {item.costCategoryVersion}</span><small>Due {new Date(item.dueAt).toLocaleDateString()} · {item.requiresGmApproval ? "GM approval required" : "CPMT clearance route"}</small></div><span className="badge">{item.status}</span></article>) : <Empty title="No budget cycles" body="No open or historical cycle is available to the active assignment." />}</section>;
  if (section === "qa") return <section className="gms-detail-card"><h3>Active rule versions</h3>{state.qaRules.length ? state.qaRules.map((rule) => <article className="gms-source-row" key={`${rule.id}:${rule.version}`}><FileWarning /><div><strong>{rule.id} · {rule.name}</strong><span>{rule.domain} · {rule.severity} · {rule.evaluationEvent}</span><small>{rule.provenance}{rule.confirmationRequired ? " · owner confirmation required" : ""}</small></div><span className="badge">{rule.active ? "Active" : "Candidate"}</span></article>) : <Empty title="No QA rule versions" body="No quality rule is available to evaluate this assignment." />}</section>;
  if (section === "reporting") return <section className="gms-detail-card"><h3>Projection scenarios</h3>{state.projectionScenarios.length ? state.projectionScenarios.map((scenario) => <article className="gms-source-row" key={scenario.id}><RefreshCw /><div><strong>{scenario.name}</strong><span>{scenario.assumptionsVersion} · {scenario.status}</span><small>{scenario.yearlyOutputs.map((item) => `${item.year}: ${money(item.expenditure)}`).join(" · ")}</small></div><AppLink href={`/workspace/reporting/${scenario.reportingPeriodId}`}>Open period</AppLink></article>) : <Empty title="No projection scenarios" body="No authorized projection is linked to the current reporting period." />}</section>;
  return null;
}

export function GmsWorkspace({ role, section, recordId }: { role: Role; section: GmsWorkspaceSection; recordId?: string }) {
  const config = SECTION_CONFIG[section];
  const rawState = useGmsStore();
  const rawOperations = useOperationalStore();
  const operations = useMemo(() => operationalSnapshotForRole(rawOperations, role), [rawOperations, role]);
  const state = useMemo(() => gmsSnapshotForRole(rawState, rawOperations, role), [rawOperations, rawState, role]);
  const records = state[config.collection] as GmsRecord[];
  const record = recordId ? records.find((item) => item.id === recordId) : undefined;
  const actions = useGmsActions();
  const [creating, setCreating] = useState(false);
  const [createBusy, setCreateBusy] = useState(false);
  const [createResult, setCreateResult] = useState<UiResult>(null);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const storageKey = `sgp-gms-views:${role}:${section}`;
  const [savedViews, setSavedViews] = useState<Array<{ name: string; query: string; status: string }>>(() => {
    try { return JSON.parse(localStorage.getItem(storageKey) || "[]"); } catch { return []; }
  });
  const [exporting, setExporting] = useState(false);
  const [exportResult, setExportResult] = useState<UiResult>(null);
  const filtered = useMemo(() => filterGmsRecords(records, { q: query, status }), [query, records, status]);
  const statuses = useMemo(() => [...new Set(records.map((item) => item.status))].sort(), [records]);
  const summaries = useMemo(() => ({ total: filtered.length, open: filtered.filter((item) => allowedGmsTransitions(role, config.collection, item.status).length > 0).length, blockers: section === "qa" ? filtered.filter((item) => ["BLOCKER", "ERROR"].includes(String((item as QaIssue).severity))).length : 0 }), [config.collection, filtered, role, section]);
  if (!config.roles.some((authorizedRole) => authorizedRole === role)) return <Empty title={`${config.title} unavailable`} body="The active appointment does not have authority for this operational workflow." />;
  if (recordId) return record ? <Detail role={role} section={section} record={record} state={state} operations={operations} /> : <div className="gms-workspace"><SyncNotice /><Empty title={`${config.recordLabel} not found`} body="The record is outside the active assignment or no longer available." /></div>;
  const createRecord = async (values: Record<string, unknown>, creationReason: string) => {
    if (createBusy) return;
    setCreateBusy(true); setCreateResult(null);
    try {
      const response = await actions.createRecord(role, config.collection, values, creationReason);
      if (response.ok && response.value) {
        navigateTo(withDemoRole(`/workspace/${section}/${encodeURIComponent(response.value)}`, role));
      } else if (response.ok) {
        setCreating(false);
        setCreateResult({ tone: "success", message: `The ${config.recordLabel} was created and audited.` });
      } else setCreateResult({ tone: "error", messages: response.errors });
    } finally {
      setCreateBusy(false);
    }
  };
  const exportAll = async () => {
    setExporting(true); setExportResult(null);
    try {
      const filters = { q: query, status };
      const search = new URLSearchParams(Object.entries(filters).filter(([, value]) => value && value !== "all")).toString();
      const blob = await actions.exportCollection(role, config.collection, search ? `?${search}` : "");
      const output = blob || new Blob([JSON.stringify(gmsExportManifest(state, config.collection, filtered, filters), null, 2)], { type: "application/json" });
      downloadBlob(output, `sgp-${config.collection}-${new Date().toISOString().slice(0, 10)}.json`);
      setExportResult({ tone: "success", message: blob ? "Backend export generated with the applied scope, filters and lineage manifest." : "Backend unavailable; the authorized persisted view was exported locally with its lineage manifest." });
    } catch (error) {
      setExportResult({ tone: "error", message: error instanceof Error ? error.message : "The applied view export could not be generated." });
    } finally {
      setExporting(false);
    }
  };
  const saveView = () => {
    const name = `${query.trim() || config.title} · ${status === "all" ? "All states" : status}`;
    const next = [...savedViews.filter((item) => item.name !== name), { name, query, status }].slice(-8);
    setSavedViews(next); localStorage.setItem(storageKey, JSON.stringify(next));
  };
  return <div className="gms-workspace">
    <header className="workspace-section-head gms-directory-head"><div><h2>{config.title}</h2><p>{config.intro}</p></div><div className="gms-header-actions">{gmsRoleCanCreate(role, config.collection) && <button type="button" className="button button--primary" onClick={() => { setCreating((current) => !current); setCreateResult(null); }}><Plus size={16} /> {creating ? "Close creator" : `Create ${config.recordLabel}`}</button>}<button type="button" className="button button--secondary" onClick={exportAll} disabled={exporting}><Download size={16} /> {exporting ? "Generating…" : "Export applied view"}</button></div></header>
    <SyncNotice />
    <ActionResultMessage result={exportResult} />
    <ActionResultMessage result={createResult} />
    <WorkflowContract role={role} section={section} />
    {creating && <GmsRecordEditor mode="create" role={role} section={section} state={state} operations={operations} busy={createBusy} onCancel={() => setCreating(false)} onSubmit={createRecord} />}
    <div className="gms-summary-grid"><div><span>Matching authorized records</span><strong>{summaries.total}</strong></div><div><span>Actions available</span><strong>{summaries.open}</strong></div><div><span>Blocking issues</span><strong>{summaries.blockers}</strong></div><div><span>Contract</span><strong>v{state.packageVersion}</strong></div></div>
    <div className="workflow-filters gms-filters"><label className="search-field"><Search /><span className="sr-only">Search {config.title}</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={section === "imports" ? "Search source key, PO, invoice or project" : `Search ${config.title.toLocaleLowerCase()}`} /></label><label><span className="sr-only">Filter by state</span><select value={status} onChange={(event) => setStatus(event.target.value)}><option value="all">All states</option>{statuses.map((item) => <option key={item}>{item}</option>)}</select></label><button type="button" className="button button--secondary" onClick={saveView}><Save size={16} /> Save view</button>{savedViews.length > 0 && <label><span className="sr-only">Open a saved view</span><select defaultValue="" onChange={(event) => { const view = savedViews.find((item) => item.name === event.target.value); if (view) { setQuery(view.query); setStatus(view.status); } event.target.value = ""; }}><option value="" disabled>Saved views</option>{savedViews.map((view) => <option key={view.name}>{view.name}</option>)}</select></label>}</div>
    <ExtraPanels section={section} query={query} state={state} />
    <section className="gms-record-list" aria-label={`${config.title} records`}>{filtered.length ? filtered.map((item) => <AppLink href={`/workspace/${section}/${item.id}`} key={item.id}><span className="badge">{item.status}</span><div><strong>{item.code}</strong><small>Version {item.version} · Updated {new Date(item.updatedAt).toLocaleDateString()}</small></div><ArrowRight /></AppLink>) : <Empty title={`No matching ${config.recordLabel} records`} body="Clear the search or state filter to see other authorized records." />}</section>
  </div>;
}
