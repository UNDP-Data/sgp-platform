import {
  ArrowLeft, ArrowRight, CheckCircle2, CircleDollarSign, Download, FileCheck2, History, Link2, Plus, Save,
  ShieldCheck, Trash2, TriangleAlert, UsersRound
} from "lucide-react";
import { type FormEvent, type KeyboardEvent, type ReactNode, useEffect, useId, useMemo, useState } from "react";
import { ActionResultMessage } from "../components/ActionResultMessage";
import { AppLink } from "../components/AppLink";
import { Empty } from "../components/PagePrimitives";
import { navigateTo } from "../lib/browser/navigation";
import { LinkedDocumentsPanel } from "../operations/OperationsWorkspace";
import { operationalSnapshotForRole } from "../operations/operationalData";
import { useOperationalStore } from "../operations/operationalStore";
import { withDemoRole } from "../routing/demoRoleRouting";
import {
  canCreateWorkflowRecord, canEditWorkflowRecord, GRANT_STATE_TRANSITIONS, workflowContentLocked, WORKFLOW_DEFINITIONS,
  type GrantState, type OperationalRole, type WorkflowValue
} from "./workflowDefinitions";
import { useWorkflowActions } from "./workflowBackend";
import { accountRoleForOperationalRole, recordForRole, recordsForRole, useWorkflowStore } from "./workflowStore";
import { grantAppointmentSelectable, grantDeliveryValidation, grantDocumentSelectable, grantOrganizationSelectable, grantPersonSelectable } from "./grantDeliveryModel";
import { lifecycleRecordExport, parseLifecycleRows, relatedLifecycleRecords, type LifecycleRow } from "./lifecycleWorkspaceModel";
import { WorkflowDataStatus } from "./WorkflowDataStatus";

type Cell = string | number | boolean;
type Row = LifecycleRow;
type FieldOption = string | { value: string; label: string };
type Field = { key: string; label: string; type?: "text" | "number" | "date" | "checkbox" | "select"; options?: FieldOption[] };
type ResultState = { tone: "success" | "error"; message: string } | null;

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

function downloadBlob(blob: Blob, filename: string) {
  const href = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = href;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(href);
}

function RowEditor({ rows, fields, editable, onChange, addLabel }: { rows: Row[]; fields: Field[]; editable: boolean; onChange: (rows: Row[]) => void; addLabel: string }) {
  const update = (id: string, key: string, value: Cell) => onChange(rows.map((row) => row.id === id ? { ...row, [key]: value } : row));
  const add = () => onChange([...rows, Object.fromEntries([["id", `${addLabel.toLowerCase().replaceAll(" ", "-")}-${crypto.randomUUID().slice(0, 8)}`], ...fields.map((field) => [field.key, field.type === "number" ? 0 : field.type === "checkbox" ? false : ""])]) as Row]);
  return <div className="grant-delivery-editor">
    <div className="operations-data-table" role="region" aria-label={addLabel} tabIndex={0}><table><thead><tr>{fields.map((field) => <th key={field.key}>{field.label}</th>)}{editable && <th>Remove</th>}</tr></thead><tbody>{rows.length ? rows.map((row) => <tr key={row.id}>{fields.map((field) => <td key={field.key}>{field.type === "checkbox" ? <input aria-label={field.label} type="checkbox" disabled={!editable} checked={row[field.key] === true} onChange={(event) => update(row.id, field.key, event.target.checked)} /> : field.type === "select" ? <select aria-label={field.label} disabled={!editable} value={String(row[field.key] ?? "")} onChange={(event) => update(row.id, field.key, event.target.value)}><option value="">Select</option>{field.options?.map((option) => typeof option === "string" ? <option key={option}>{option}</option> : <option key={option.value} value={option.value}>{option.label}</option>)}</select> : <input aria-label={field.label} type={field.type || "text"} disabled={!editable} value={String(row[field.key] ?? "")} onChange={(event) => update(row.id, field.key, field.type === "number" ? Number(event.target.value) : event.target.value)} />}</td>)}{editable && <td><button type="button" title={`Remove ${addLabel.toLowerCase()}`} onClick={() => onChange(rows.filter((item) => item.id !== row.id))}><Trash2 /></button></td>}</tr>) : <tr><td colSpan={fields.length + (editable ? 1 : 0)}>No {addLabel.toLowerCase()} records have been entered for this grant.</td></tr>}</tbody></table></div>
    {editable && <button className="button button--secondary" type="button" onClick={add}><Plus /> Add {addLabel.toLowerCase()}</button>}
  </div>;
}

function KeyValues({ rows }: { rows: Array<[string, ReactNode]> }) {
  return <dl className="operations-definition-list">{rows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value || "Not recorded"}</dd></div>)}</dl>;
}

export function GrantDeliveryWorkspace({ recordId, role }: { recordId: string; role: OperationalRole }) {
  const tabSetId = useId().replaceAll(":", "");
  const backendStatus = useWorkflowStore((state) => state.backendStatus);
  const allWorkflowRecords = useWorkflowStore((state) => state.records);
  const rawOperations = useOperationalStore();
  const record = useMemo(() => recordForRole(allWorkflowRecords, role, recordId, "grants"), [allWorkflowRecords, rawOperations, recordId, role]);
  const operations = useMemo(() => operationalSnapshotForRole(rawOperations, accountRoleForOperationalRole(role)), [rawOperations, role]);
  const actions = useWorkflowActions();
  const [active, setActive] = useState(() => new URLSearchParams(window.location.search).get("tab") || "summary");
  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [values, setValues] = useState<Record<string, WorkflowValue>>({});
  const [parties, setParties] = useState<Row[]>([]);
  const [workplan, setWorkplan] = useState<Row[]>([]);
  const [tranches, setTranches] = useState<Row[]>([]);
  const [progress, setProgress] = useState<Row[]>([]);
  const [risks, setRisks] = useState<Row[]>([]);
  const [transitionTarget, setTransitionTarget] = useState<GrantState | "">("");
  const [transitionReason, setTransitionReason] = useState("");
  const [result, setResult] = useState<ResultState>(null);
  const [busyAction, setBusyAction] = useState<"save" | "transition" | "export" | "create-agreement" | "create-monitoring" | "create-results" | null>(null);

  useEffect(() => {
    if (!record) return;
    setTitle(record.title); setSummary(record.summary); setValues(record.values);
    setParties(parseLifecycleRows(record.values.deliveryParties));
    setWorkplan(parseLifecycleRows(record.values.deliveryWorkplan));
    setTranches(parseLifecycleRows(record.values.deliveryTranches));
    setProgress(parseLifecycleRows(record.values.deliveryProgress));
    setRisks(parseLifecycleRows(record.values.deliveryRisks));
  }, [record?.id, record?.version]);

  if (!record) return <div className="operational-workflow grant-delivery-workspace"><WorkflowDataStatus /><Empty title={backendStatus.state === "loading" ? "Loading grant" : "Grant unavailable"} body={backendStatus.state === "loading" ? "The role-scoped grant snapshot is still loading." : "This grant does not exist or is outside the active assignment."} /></div>;
  const definition = WORKFLOW_DEFINITIONS.grants;
  const transitionAuthorized = canEditWorkflowRecord("grants", record.stageIndex, role) && !workflowContentLocked("grants", record.stageIndex);
  const editable = transitionAuthorized && role !== "cpmt";
  const stage = definition.stages[record.stageIndex];
  const transitionTargets = GRANT_STATE_TRANSITIONS[stage as GrantState] || [];
  const amount = Number(values.amount || 0);
  const trancheTotal = tranches.reduce((total, item) => total + Number(item.plannedAmount || 0), 0);
  const unresolvedRisks = risks.filter((item) => !["Closed", "Accepted"].includes(String(item.status)));
  const agreementReady = Boolean(values.agreementAssuranceRecordId) && String(values.agreementSignatureStatus || "Draft") === "Fully signed" && values.activationConditionsConfirmed === true;
  const scopedWorkflowRecords = recordsForRole(allWorkflowRecords, role);
  const agreementRecords = relatedLifecycleRecords(scopedWorkflowRecords, record.id, "agreements");
  const monitoringRecords = relatedLifecycleRecords(scopedWorkflowRecords, record.id, "monitoring");
  const resultRecords = relatedLifecycleRecords(scopedWorkflowRecords, record.id, "results");
  const programmeLink = record.links.find((link) => link.collection === "programmes");
  const organizationLink = record.links.find((link) => link.collection === "organizations");
  const decisionLink = record.links.find((link) => link.collection === "workflowRecords" && link.relationship === "authorizing decision");
  const programme = operations.programmes.find((item) => item.id === programmeLink?.id);
  const organization = operations.organizations.find((item) => item.id === organizationLink?.id);
  const currentDeliveryValues = { ...values, deliveryParties: JSON.stringify(parties), deliveryWorkplan: JSON.stringify(workplan), deliveryTranches: JSON.stringify(tranches), deliveryProgress: JSON.stringify(progress), deliveryRisks: JSON.stringify(risks) };
  const deliveryContext = { operations: rawOperations, workflowRecords: allWorkflowRecords, grantId: record.id, scope: record.scope };
  const deliveryChecks = grantDeliveryValidation(currentDeliveryValues, undefined, deliveryContext);
  const transitionChecks = transitionTarget ? grantDeliveryValidation(currentDeliveryValues, transitionTarget, deliveryContext) : [];
  const optionDate = new Date().toISOString();
  const organizationOptions = operations.organizations
    .filter((item) => grantOrganizationSelectable(item, record.scope))
    .map((item) => ({ value: item.id, label: `${item.displayName} · ${item.id}` }));
  const personOptions = operations.people
    .filter((item) => grantPersonSelectable(item, record.scope))
    .map((item) => ({ value: item.id, label: `${item.preferredName} · ${item.id}` }));
  const appointmentOptions = (requiredAuthorities: string[] = []) => operations.appointments
    .filter((item) => grantAppointmentSelectable(item, record.scope, optionDate, requiredAuthorities))
    .map((item) => ({ value: item.id, label: `${item.roleCode} · ${item.id}` }));
  const documentOptions = (codes?: string[]) => operations.documents.filter((document) => grantDocumentSelectable(document, record.scope, codes))
    .flatMap((document) => document.versions.map((version) => ({ value: version.id, label: `${document.documentCode} · ${document.title} · ${version.id}` })));
  const resultVersionOptions = resultRecords.flatMap((item) => item.frozenVersions.map((version) => ({ value: version.id, label: `${item.title} · ${version.label} · ${version.id}` })));
  const closureOptions: Record<string, FieldOption[]> = {
    finalTechnicalReportVersionId: documentOptions(["D22"]),
    finalFinancialReportVersionId: documentOptions(["D23"]),
    finalIndicatorVersionId: resultVersionOptions,
    cofinancingActualEvidenceVersionId: documentOptions(["D23"]),
    assetSustainabilityVersionId: documentOptions(["D24"]),
    finalAcquittalEvidenceVersionId: documentOptions(["D23"])
  };

  const save = async () => {
    const nextValues: Record<string, WorkflowValue> = {
      ...values,
      deliveryParties: JSON.stringify(parties), deliveryWorkplan: JSON.stringify(workplan), deliveryTranches: JSON.stringify(tranches),
      deliveryProgress: JSON.stringify(progress), deliveryRisks: JSON.stringify(risks)
    };
    const response = await actions.updateRecord(record.id, role, { title, summary, values: nextValues, expectedVersion: record.version });
    setResult(response.ok ? { tone: "success", message: "Grant delivery workspace saved as a new record version." } : { tone: "error", message: response.errors.join(" ") });
    return response.ok;
  };
  const transition = async () => {
    if (!transitionTarget || !transitionReason.trim()) {
      setResult({ tone: "error", message: "Select a permitted destination and enter a transition reason." });
      return;
    }
    if (transitionChecks.length || (editable && !await save())) return;
    const response = await actions.transitionGrantRecord(record.id, role, transitionTarget, transitionReason.trim());
    setResult(response.ok ? { tone: "success", message: `Grant moved to ${transitionTarget}; the reason and authority were recorded.` } : { tone: "error", message: response.errors.join(" ") });
    if (response.ok) { setTransitionTarget(""); setTransitionReason(""); }
  };

  const createLinkedLifecycleRecord = async (section: "agreements" | "monitoring" | "results") => {
    setBusyAction(section === "agreements" ? "create-agreement" : section === "monitoring" ? "create-monitoring" : "create-results");
    try {
      const id = await actions.createRecord(section, role, record.scope.programmeId);
      const created = useWorkflowStore.getState().records.find((item) => item.id === id && item.section === section);
      if (!id || !created) {
        setResult({ tone: "error", message: `The linked ${section} record could not be created in this assignment.` });
        return;
      }
      const response = await actions.updateRecord(id, role, {
        title: `${record.title} · ${section === "agreements" ? "agreement assurance" : section === "monitoring" ? "monitoring" : "results"}`,
        summary: `Created from grant ${record.id}; complete the governed ${section} evidence before advancing.`,
        values: {
          ...created.values,
          grantRecordId: record.id,
          ...(section === "agreements" ? { agreementCode: `${String(record.values.grantCode || record.id)}-AGR` } : {})
        }, expectedVersion: created.version
      });
      if (!response.ok) {
        setResult({ tone: "error", message: response.errors.join(" ") });
        return;
      }
      navigateTo(withDemoRole(`/workspace/${section}/${id}`, accountRoleForOperationalRole(role)));
    } finally { setBusyAction(null); }
  };
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusyAction("save");
    try { await save(); } finally { setBusyAction(null); }
  };
  const runTransition = async () => {
    setBusyAction("transition");
    try { await transition(); } finally { setBusyAction(null); }
  };
  const exportGrant = () => {
    setBusyAction("export");
    try {
      const payload = lifecycleRecordExport(record, role, new Date().toISOString(), active, { title, summary, values: currentDeliveryValues });
      downloadBlob(new Blob([JSON.stringify({ ...payload, validation: { delivery: deliveryChecks, transition: transitionTarget ? transitionChecks : [] } }, null, 2)], { type: "application/json" }), `${record.id}-grant-delivery.json`);
      setResult({ tone: "success", message: `Grant export generated from the current ${active} view with one role-scoped record and validation evidence.` });
    } catch {
      setResult({ tone: "error", message: "The grant delivery export could not be generated in this browser." });
    } finally { setBusyAction(null); }
  };

  const tabs: Array<{ id: string; label: string; status: string; content: ReactNode }> = [
    { id: "summary", label: "Summary", status: deliveryChecks.length ? `${deliveryChecks.length} control blockers` : "Delivery controls reconcile", content: <><div className="workspace-summary"><div><span>Approved amount</span><strong>US$ {amount.toLocaleString()}</strong></div><div><span>Tranche schedule</span><strong>US$ {trancheTotal.toLocaleString()}</strong></div><div><span>Open risks/actions</span><strong>{unresolvedRisks.length}</strong></div><div><span>Record version</span><strong>v{record.version}</strong></div></div><KeyValues rows={[["Grant code", String(values.grantCode || "")], ["Decision source", decisionLink ? <AppLink href={`/workspace/decisions/${decisionLink.id}`}>{String(values.decisionReference || decisionLink.id)}</AppLink> : "Not linked"], ["Organization", organizationLink ? <AppLink href={`/workspace/organizations/${organizationLink.id}`}>{organization?.displayName || organizationLink.id}</AppLink> : "Not linked"], ["Country programme", programmeLink ? <AppLink href={`/workspace/programmes/${programmeLink.id}`}>{programme ? `${programme.countryName} ${programme.gefPhase}` : programmeLink.id}</AppLink> : "Not linked"], ["Start date", String(values.startDate || "")], ["Current milestone", String(values.milestone || "")]]} />{deliveryChecks.length ? <div className="operations-issue-list">{deliveryChecks.map((issue) => <article key={issue}><TriangleAlert /><span><strong>Delivery control</strong><small>{issue}</small></span></article>)}</div> : <div className="success-state compact-success"><CheckCircle2 /><h3>Delivery controls reconcile</h3><p>Agreement, parties, workplan and financial schedule can advance.</p></div>}</> },
    { id: "agreement", label: "Agreement", status: agreementReady ? "CPMT assurance activated" : "CPMT assurance required", content: <><KeyValues rows={[["Assurance record", role === "cpmt" && values.agreementAssuranceRecordId ? <AppLink href={`/workspace/agreements/${String(values.agreementAssuranceRecordId)}`}>{String(values.agreementAssuranceRecordId)}</AppLink> : String(values.agreementAssuranceRecordId || "Not linked")], ["Activated assurance version", String(values.agreementAssuranceVersionId || "Not activated")], ["Signed D17 version", String(values.agreementVersionId || "Not linked")], ["D17 checksum", String(values.agreementVersionChecksum || "Not recorded")], ["Signatory appointment", String(values.signatoryAppointmentId || "Not linked")], ["Authorizing decision", String(values.decisionReference || "")], ["Attested decision version", String(values.agreementDecisionVersionId || "Not assured")], ["Activation gate", agreementReady ? "Passed" : "Blocked"]]} />{role === "cpmt" && agreementRecords.length > 0 && <div className="workflow-record-list">{agreementRecords.map((item) => <AppLink key={item.id} href={`/workspace/agreements/${item.id}`}><span className="workflow-record-id">{item.id}</span><span><strong>{item.title}</strong><small>{item.summary}</small></span><span className="workflow-stage-badge">{WORKFLOW_DEFINITIONS.agreements.stages[item.stageIndex]}</span><ArrowRight /></AppLink>)}</div>}<div className="operations-action-bar">{role === "cpmt" && canCreateWorkflowRecord("agreements", role) && !agreementRecords.length && ["Agreement preparation", "Sent for signature"].includes(stage) && <button className="button button--primary" type="button" disabled={busyAction !== null} onClick={() => createLinkedLifecycleRecord("agreements")}><Plus />{busyAction === "create-agreement" ? "Creating…" : "Create agreement assurance"}</button>}{role === "cpmt" && <AppLink className="button button--secondary" href="/workspace/agreements">Open assurance register</AppLink>}</div>{role === "cpmt" && !agreementRecords.length && !["Agreement preparation", "Sent for signature"].includes(stage) && <p className="workflow-empty-note">The National Coordinator must first move this grant into Agreement preparation. Agreement assurance cannot be opened out of sequence.</p>}<div className="boundary-callout"><ShieldCheck /><div><strong>CPMT assurance is the canonical activation gate</strong><p>The country grant workspace cannot type over agreement facts. CPMT verifies the governed grant, attested decision, exact D17 checksum, signatory authority and activation conditions in the linked assurance record.</p></div></div></> },
    { id: "parties", label: "Parties", status: parties.length ? `${parties.length} governed parties` : "No parties entered", content: <RowEditor rows={parties} onChange={setParties} editable={editable} addLabel="Party" fields={[{ key: "organizationId", label: "Organization", type: "select", options: organizationOptions }, { key: "personId", label: "Person", type: "select", options: personOptions }, { key: "role", label: "Role" }, { key: "authorityEvidenceVersionId", label: "Authority evidence", type: "select", options: documentOptions() }, { key: "status", label: "Verification", type: "select", options: ["Pending", "Verified", "Expired"] }]} /> },
    { id: "workplan", label: "Workplan", status: workplan.length ? `${workplan.length} versioned activities` : "No activities entered", content: <><RowEditor rows={workplan} onChange={setWorkplan} editable={editable} addLabel="Workplan activity" fields={[{ key: "version", label: "Version", type: "number" }, { key: "effectiveFrom", label: "Effective", type: "date" }, { key: "activity", label: "Activity" }, { key: "responsiblePartyId", label: "Responsible party", type: "select", options: organizationOptions }, { key: "due", label: "Due", type: "date" }, { key: "status", label: "Status", type: "select", options: ["Planned", "Ready", "In progress", "Complete", "Blocked"] }, { key: "milestone", label: "Milestone" }, { key: "revisionReason", label: "Revision reason" }, { key: "approvedByAppointmentId", label: "Approval appointment", type: "select", options: appointmentOptions(["grant.manage", "grant.prepare"]) }]} />{workplan.length > 0 && <p className="workflow-empty-note">Create an amended row version with a new effective date, reason and approver; prior rows remain in record history.</p>}</> },
    { id: "tranches", label: "Tranches", status: tranches.length ? `${tranches.length} tranches · US$ ${trancheTotal.toLocaleString()}` : "No tranches entered", content: <><div className="workspace-summary"><div><span>Approved</span><strong>US$ {amount.toLocaleString()}</strong></div><div><span>Planned</span><strong>US$ {trancheTotal.toLocaleString()}</strong></div><div><span>Variance</span><strong>US$ {(amount - trancheTotal).toLocaleString()}</strong></div><div><span>Actual</span><strong>US$ {tranches.reduce((total, item) => total + Number(item.actualAmount || 0), 0).toLocaleString()}</strong></div></div><RowEditor rows={tranches} onChange={setTranches} editable={editable} addLabel="Tranche" fields={[{ key: "label", label: "Tranche" }, { key: "plannedAmount", label: "Planned", type: "number" }, { key: "actualAmount", label: "Actual", type: "number" }, { key: "currency", label: "Currency" }, { key: "due", label: "Due", type: "date" }, { key: "status", label: "Status", type: "select", options: ["Planned", "Condition review", "Approved", "Released", "Reconciled", "Held"] }, { key: "condition", label: "Release condition" }, { key: "verificationStatus", label: "Verification", type: "select", options: ["Pending", "Verified", "Failed"] }, { key: "sourceSystemReference", label: "Finance source ref" }, { key: "evidenceVersionId", label: "Evidence version" }]} /><div className="boundary-callout"><CircleDollarSign /><div><strong>No banking credentials or payment execution</strong><p>This workspace records planned and actual amounts, source-system reference, status and evidence. Payments remain in the authorized finance system.</p></div></div></> },
    { id: "progress", label: "Progress reports", status: progress.length ? `${progress.length} reporting periods` : "No reports entered", content: <RowEditor rows={progress} onChange={setProgress} editable={editable} addLabel="Progress report" fields={[{ key: "period", label: "Unique period" }, { key: "due", label: "Due", type: "date" }, { key: "status", label: "Status", type: "select", options: ["Not due", "Due", "Submitted", "Returned", "Accepted"] }, { key: "documentVersionId", label: "D19 version", type: "select", options: documentOptions(["D19"]) }, { key: "narrative", label: "Narrative" }, { key: "expenditure", label: "Expenditure", type: "number" }, { key: "indicatorUpdates", label: "Indicator updates" }, { key: "cofinancingActual", label: "Co-financing actual", type: "number" }, { key: "risks", label: "Risks" }, { key: "nextPeriodPlan", label: "Next-period plan" }, { key: "attestedByAppointmentId", label: "Attestation appointment", type: "select", options: appointmentOptions(["grant.manage", "grant.prepare"]) }]} /> },
    { id: "monitoring", label: "Monitoring", status: monitoringRecords.length ? `${monitoringRecords.length} linked monitoring records` : "No monitoring linked", content: <>{monitoringRecords.length ? <div className="workflow-record-list">{monitoringRecords.map((item) => <AppLink key={item.id} href={`/workspace/monitoring/${item.id}`}><span className="workflow-record-id">{item.id}</span><span><strong>{item.title}</strong><small>{item.summary}</small></span><span className="workflow-stage-badge">{WORKFLOW_DEFINITIONS.monitoring.stages[item.stageIndex]}</span><ArrowRight /></AppLink>)}</div> : <Empty title="No linked monitoring records" body="Create or link a role-scoped field visit when monitoring begins." />}<KeyValues rows={[["Observation authority", "Source observations remain immutable; follow-up actions are separately assigned."], ["Evidence treatment", "Consent, location sensitivity and document classification apply before reuse."]]} /><div className="operations-action-bar">{canCreateWorkflowRecord("monitoring", role) && <button className="button button--primary" type="button" disabled={busyAction !== null} onClick={() => createLinkedLifecycleRecord("monitoring")}><Plus />{busyAction === "create-monitoring" ? "Creating…" : "Create monitoring record"}</button>}<AppLink className="button button--secondary" href="/workspace/monitoring">Open monitoring register</AppLink></div></> },
    { id: "results", label: "Results", status: resultRecords.length ? `${resultRecords.length} linked result records` : "No results linked", content: <>{resultRecords.length ? <div className="workflow-record-list">{resultRecords.map((item) => <AppLink key={item.id} href={`/workspace/results/${item.id}`}><span className="workflow-record-id">{item.id}</span><span><strong>{item.title}</strong><small>{item.summary}</small></span><span className="workflow-stage-badge">{WORKFLOW_DEFINITIONS.results.stages[item.stageIndex]}</span><ArrowRight /></AppLink>)}</div> : <Empty title="No linked result records" body="Enter and link a governed result before it can be selected for annual reporting." />}<KeyValues rows={[["AMR destination", "Resolved by the dedicated country reporting workspace after country validation."], ["Aggregation rule", "Only country-validated result versions enter a frozen AMR basket."]]} /><div className="operations-action-bar">{canCreateWorkflowRecord("results", role) && <button className="button button--primary" type="button" disabled={busyAction !== null} onClick={() => createLinkedLifecycleRecord("results")}><Plus />{busyAction === "create-results" ? "Creating…" : "Create results record"}</button>}<AppLink className="button button--secondary" href="/workspace/results">Open result register</AppLink></div></> },
    { id: "risks", label: "Risks & actions", status: risks.length ? `${unresolvedRisks.length} open of ${risks.length}` : "No risks entered", content: <RowEditor rows={risks} onChange={setRisks} editable={editable} addLabel="Risk or action" fields={[{ key: "risk", label: "Risk / source finding" }, { key: "rating", label: "Severity", type: "select", options: ["Low", "Moderate", "High", "Critical"] }, { key: "ownerAppointmentId", label: "Owner appointment", type: "select", options: appointmentOptions(["grant.manage", "grant.prepare"]) }, { key: "due", label: "Due", type: "date" }, { key: "status", label: "Status", type: "select", options: ["Open", "In progress", "Accepted", "Closed"] }, { key: "action", label: "Required action" }, { key: "requiredEvidenceVersionId", label: "Required evidence", type: "select", options: documentOptions() }, { key: "escalation", label: "Escalation" }, { key: "closureEvidenceVersionId", label: "Closure evidence", type: "select", options: documentOptions() }, { key: "closureVerifiedByAppointmentId", label: "Closure verifier", type: "select", options: appointmentOptions(["grant.manage", "report.validate"]) }]} /> },
    { id: "closure", label: "Closure", status: grantDeliveryValidation(currentDeliveryValues, "Closed", deliveryContext).length ? `${grantDeliveryValidation(currentDeliveryValues, "Closed", deliveryContext).length} closure blockers` : "Closure ready", content: <><div className="workflow-form-grid">{([ ["finalTechnicalReportVersionId", "Final technical report (D22)"], ["finalFinancialReportVersionId", "Final financial report (D23)"], ["finalIndicatorVersionId", "Final validated indicators"], ["cofinancingActualEvidenceVersionId", "Co-financing actuals evidence"], ["assetSustainabilityVersionId", "Asset/sustainability record"], ["finalAcquittalEvidenceVersionId", "Final disbursement/acquittal evidence"] ] as const).map(([key, label]) => <label className="workflow-field" key={key}><span>{label}</span><select disabled={!editable} value={String(values[key] || "")} onChange={(event) => setValues((current) => ({ ...current, [key]: event.target.value }))}><option value="">Select governed source</option>{closureOptions[key].map((option) => typeof option === "string" ? <option key={option}>{option}</option> : <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>)}<label className="workflow-field workflow-field--wide"><span>D22–D24 closure checklist and waiver references</span><textarea rows={4} maxLength={1200} disabled={!editable} value={String(values.closureChecklist || "")} onChange={(event) => setValues((current) => ({ ...current, closureChecklist: event.target.value }))} /></label><label className="workflow-field workflow-field--checkbox"><input type="checkbox" disabled={!editable} checked={values.closureEvidenceComplete === true} onChange={(event) => setValues((current) => ({ ...current, closureEvidenceComplete: event.target.checked }))} /><span>Closure evidence verified complete</span></label></div>{grantDeliveryValidation(currentDeliveryValues, "Closed", deliveryContext).length ? <div className="operations-issue-list">{grantDeliveryValidation(currentDeliveryValues, "Closed", deliveryContext).map((issue) => <article key={issue}><TriangleAlert /><span><strong>Closure blocker</strong><small>{issue}</small></span></article>)}</div> : <div className="success-state compact-success"><CheckCircle2 /><h3>Closure controls reconcile</h3><p>Final reports, indicators, co-financing, assets, acquittal and corrective actions are complete.</p></div>}</> },
    { id: "documents", label: "Documents", status: record.attachments.length ? `${record.attachments.length} direct attachments` : "No direct attachments", content: <><LinkedDocumentsPanel role={role} state={operations} hostCollection="workflowRecords" hostId={record.id} /><section className="workflow-panel"><div className="workflow-panel-head"><div><FileCheck2 /><span><h3>Record attachments</h3><p>Existing workflow evidence remains version-attributed to this grant.</p></span></div></div>{record.attachments.length ? record.attachments.map((file) => <p key={file.id}><strong>{file.name}</strong> · {file.type} · {file.size.toLocaleString()} bytes</p>) : <p className="workflow-empty-note">No direct attachments. Add governed evidence from the generic record action when the stage is editable.</p>}</section></> },
    { id: "history", label: "History", status: `${record.history.length} events · ${record.frozenVersions.length} frozen versions`, content: <><section className="workflow-panel"><div className="workflow-panel-head"><div><History /><span><h3>Frozen source versions</h3><p>Agreement, activation and reporting cite immutable source checksums.</p></span></div></div>{record.frozenVersions.length ? record.frozenVersions.map((version) => <article className="grant-delivery-version" key={version.id}><strong>{version.label}</strong><small>v{version.version} · {version.checksum} · {formatDateTime(version.frozenAt)} · {version.frozenBy}</small></article>) : <p className="workflow-empty-note">The first source version is frozen when the grant advances into agreement control.</p>}</section><section className="workflow-panel">{record.history.length ? <ol className="workflow-history">{[...record.history].reverse().map((event) => <li key={event.id}><i /><span><strong>{event.summary}</strong><small>{event.actor.replaceAll("-", " ")} · {formatDateTime(event.at)}</small></span></li>)}</ol> : <p className="workflow-empty-note">No attributable history has been recorded.</p>}</section></> }
  ];
  const selected = tabs.find((tab) => tab.id === active) || tabs[0];
  const selectTab = (tabId: string) => {
    setActive(tabId);
    const url = new URL(window.location.href);
    url.searchParams.set("tab", tabId);
    window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
  };
  const navigateTabs = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const destination = event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1
      : event.key === "ArrowRight" ? (index + 1) % tabs.length
        : event.key === "ArrowLeft" ? (index - 1 + tabs.length) % tabs.length : -1;
    if (destination < 0) return;
    event.preventDefault();
    selectTab(tabs[destination].id);
    event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[destination]?.focus();
  };

  return <div className="operational-workflow operations-detail grant-delivery-workspace" data-record-id={record.id}>
    <WorkflowDataStatus />
    <AppLink href="/workspace/grants" className="workflow-return"><ArrowLeft /> Return to grants</AppLink>
    <div className="workflow-detail-heading operations-detail-heading"><div><span className="workflow-record-id">{record.id} · v{record.version}</span><h2>{title}</h2><p>{summary}</p></div><div className="workflow-head-actions"><span className="workflow-stage-badge">{stage}</span><button className="button button--secondary" type="button" disabled={busyAction !== null} onClick={exportGrant}><Download />{busyAction === "export" ? "Generating…" : "Export"}</button></div></div>
    <div className="workspace-detail-steps">{definition.stages.map((item, index) => <span className={index < record.stageIndex ? "complete" : index === record.stageIndex ? "active" : ""} key={item}>{item}</span>)}</div>
    <div className="operations-scope-strip"><span><strong>Scope</strong>{[record.scope.countryCode, record.scope.programmeId, record.scope.agencyId].filter(Boolean).join(" · ")}</span><span><strong>Relationships</strong>{record.links.length} governed link(s)</span><span><strong>Updated</strong>{formatDateTime(record.updatedAt)}</span></div>
    {!editable && <div className="boundary-callout"><ShieldCheck /><div><strong>{role === "cpmt" && transitionAuthorized ? "Country delivery content is read-only" : "Read-only at this stage"}</strong><p>{role === "cpmt" && transitionAuthorized ? "CPMT may record only the explicit assurance disposition offered below. Workplans, tranches, progress, risks and country grant fields remain owned by the country workspace." : "The current role can inspect delivery, evidence and history but does not own this lifecycle state."}</p></div></div>}
    {["Closed", "Cancelled"].includes(stage) && <div className="boundary-callout boundary-callout--success" data-workflow-completion="complete"><CheckCircle2 /><div><strong>Grant lifecycle complete</strong><p>The terminal state, transition reasons, evidence references and attributable history are preserved.</p></div></div>}
    <form className="workflow-record-form grant-delivery-identity" onSubmit={submit}><div className="workflow-form-grid"><label className="workflow-field workflow-field--wide"><span>Grant title</span><input disabled={!editable} value={title} onChange={(event) => setTitle(event.target.value)} /></label><label className="workflow-field workflow-field--wide"><span>Queue summary</span><textarea rows={2} maxLength={500} disabled={!editable} value={summary} onChange={(event) => setSummary(event.target.value)} /></label></div><ActionResultMessage result={result} />{transitionAuthorized && <><div className="workflow-form-grid"><label className="workflow-field"><span>Permitted state transition</span><select value={transitionTarget} onChange={(event) => setTransitionTarget(event.target.value as GrantState)}><option value="">Select destination</option>{transitionTargets.map((target) => <option key={target}>{target}</option>)}</select></label><label className="workflow-field workflow-field--wide"><span>Required transition reason</span><textarea rows={2} maxLength={500} value={transitionReason} onChange={(event) => setTransitionReason(event.target.value)} /></label></div>{transitionChecks.length > 0 && <div className="operations-issue-list">{transitionChecks.map((issue) => <article key={issue}><TriangleAlert /><span><strong>Transition blocker</strong><small>{issue}</small></span></article>)}</div>}<div className="workflow-form-actions">{editable && <button className="button button--secondary" type="submit" disabled={busyAction !== null}><Save />{busyAction === "save" ? "Saving…" : "Save version"}</button>}<button className="button button--primary" type="button" disabled={busyAction !== null || !transitionTargets.length || !transitionTarget || !transitionReason.trim() || transitionChecks.length > 0} onClick={runTransition}>{busyAction === "transition" ? "Recording transition…" : `Move to ${transitionTarget || "selected state"}`}<ArrowRight /></button></div></>}</form>
    <div className="operations-tabs-shell"><div className="operations-tabs" role="tablist" aria-label="Grant delivery sections">{tabs.map((tab, index) => <button id={`${tabSetId}-tab-${tab.id}`} aria-controls={`${tabSetId}-panel`} tabIndex={selected.id === tab.id ? 0 : -1} key={tab.id} role="tab" type="button" aria-selected={selected.id === tab.id} className={selected.id === tab.id ? "active" : ""} onKeyDown={(event) => navigateTabs(event, index)} onClick={() => selectTab(tab.id)}>{tab.label}</button>)}</div><section id={`${tabSetId}-panel`} aria-labelledby={`${tabSetId}-tab-${selected.id}`} className="operations-tab-panel" role="tabpanel"><div className="operations-scope-strip" role="status"><span><strong>Section</strong>{selected.label}</span><span><strong>Evidence state</strong>{selected.status}</span><span><strong>Access</strong>{editable ? "Editable by active role" : role === "cpmt" && transitionAuthorized ? "Read-only content · assurance transition" : "Read-only for active role"}</span></div>{selected.content}</section></div>
    <section className="workflow-panel"><div className="workflow-panel-head"><div><Link2 /><span><h3>Linked lifecycle records</h3><p>Stable relationships connect the grant to its programme, organization, decision and reporting records.</p></span></div></div>{record.links.length ? <div className="operations-card-grid">{record.links.map((link) => <article key={`${link.collection}-${link.id}`}><UsersRound /><strong>{link.relationship}</strong><small>{link.collection} · {link.id}</small></article>)}</div> : <p className="workflow-empty-note">No governed lifecycle relationships have been linked to this grant.</p>}</section>
  </div>;
}
