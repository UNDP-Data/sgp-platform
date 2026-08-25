import {
  ArrowLeft, ArrowRight, BarChart3, CheckCircle2, Download, FileText, History, MessageSquare, Paperclip,
  Plus, RotateCcw, Save, Search, ShieldCheck, Trash2, Upload
} from "lucide-react";
import { type ChangeEvent, type FormEvent, useEffect, useMemo, useRef, useState } from "react";
import type { Role } from "../auth/roles";
import { ActionResultMessage } from "../components/ActionResultMessage";
import { AppLink } from "../components/AppLink";
import { Empty } from "../components/PagePrimitives";
import { navigateTo } from "../lib/browser/navigation";
import { LinkedDocumentsPanel } from "../operations/OperationsWorkspace";
import { useOperationalActions } from "../operations/operationalBackend";
import { authorizationContextForState, documentVersionById, operationalSnapshotForRole, type OperationalState } from "../operations/operationalData";
import { useOperationalStore } from "../operations/operationalStore";
import { withDemoRole } from "../routing/demoRoleRouting";
import { backendRequest } from "../services/backend";
import {
  canAdvanceWorkflowRecord, canCreateWorkflowRecord, canEditWorkflowField, canEditWorkflowHeader, canEditWorkflowRecord, workflowContentLocked, WORKFLOW_DEFINITIONS, type OperationalRole,
  type WorkflowDefinition, type WorkflowFieldDefinition, type WorkflowSection, type WorkflowValue,
  validateWorkflowAdvance, validateWorkflowValues
} from "./workflowDefinitions";
import {
  accountRoleForOperationalRole, canonicalWorkflowLinks, decisionEvidencePackage, monitoringEvidenceFieldLocked, operationalRole, recordForRole, recordsForRole, reviewerAssignedApplicationVersionId, reviewerAssignmentOperationalState, reviewerOwnedReviewField, useWorkflowStore, workflowRecordForRoleView, type DecisionEvidencePackage, type SupportCase, type WorkflowAttachment,
  type WorkflowRecord, type WorkflowRecordLink, type WorkspacePreferences
} from "./workflowStore";
import { useWorkflowActions } from "./workflowBackend";
import { GrantApplicationDetail } from "./GrantApplicationWorkspace";
import { GrantDeliveryWorkspace } from "./GrantDeliveryWorkspace";
import { lifecycleAdvanceAction, lifecycleRecordExport } from "./lifecycleWorkspaceModel";
import {
  AGREEMENT_DECISION_UNRESOLVED_ISSUE, clientAgreementDecisionEnvelopeResolved, decisionAttestationAuthority,
  validateWorkflowReconciliation, workflowReferenceOptions, type WorkflowReferenceOption
} from "./workflowReconciliation";
import { OperationalWorkbench } from "./OperationalWorkbench";
import { WorkflowDataStatus } from "./WorkflowDataStatus";
import { workflowCodeForRoute } from "./workflowRouteRegistry";
import { workflowMetadataTrace } from "./metadataTrace";

type ResultState = { tone: "success" | "error"; messages: string[] } | null;

/**
 * Reviewer snapshots intentionally omit grant content. Supply reconciliation
 * with only the minimum opaque relationship envelope when an assigned
 * monitoring record already carries the matching canonical grant link. The
 * envelope is never added to queues, reference options, rendering or exports;
 * the backend still resolves and validates the real grant record on advance.
 */
function monitoringReviewerReconciliationRecords(
  record: WorkflowRecord,
  role: OperationalRole,
  scopedRecords: WorkflowRecord[]
) {
  if (role !== "reviewer" || record.section !== "monitoring") return scopedRecords;
  const grantId = String(record.values.grantRecordId || "").trim();
  if (!grantId || scopedRecords.some((candidate) => candidate.id === grantId && candidate.section === "grants")) return scopedRecords;
  const hasCanonicalGrantLink = record.links.some((link) => (
    link.collection === "workflowRecords" && link.id === grantId && link.relationship === "grant delivery"
  ));
  if (!hasCanonicalGrantLink) return scopedRecords;
  const relationshipEnvelope: WorkflowRecord = {
    id: grantId,
    section: "grants",
    title: "Linked grant relationship envelope",
    summary: "Grant content is intentionally omitted from the reviewer assignment.",
    stageIndex: 0,
    assignedRoles: [],
    version: 0,
    scope: { ...record.scope },
    links: [],
    frozenVersions: [],
    values: {},
    notes: [],
    attachments: [],
    history: [],
    createdAt: record.createdAt,
    updatedAt: record.updatedAt
  };
  return [...scopedRecords, relationshipEnvelope];
}

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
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

function blobToDataUrl(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(reader.error || new Error("Unable to read a stored evidence file."));
    reader.onload = () => resolve(String(reader.result));
    reader.readAsDataURL(blob);
  });
}

const ResultMessage = ActionResultMessage;

function recordMatches(record: WorkflowRecord, query: string) {
  const normalized = query.trim().toLocaleLowerCase();
  if (!normalized) return true;
  return [record.id, record.title, record.summary, ...Object.values(record.values).map(String)]
    .join(" ").toLocaleLowerCase().includes(normalized);
}

function queueProgress(records: WorkflowRecord[], definition: WorkflowDefinition) {
  return definition.stages.map((stage, index) => ({ stage, count: records.filter((record) => record.stageIndex === index).length }));
}

export function OperationalQueue({ section, role, pageLabel, pageDescription }: {
  section: WorkflowSection;
  role: OperationalRole;
  pageLabel?: string;
  pageDescription?: string;
}) {
  const definition = WORKFLOW_DEFINITIONS[section];
  const allRecords = useWorkflowStore((state) => state.records);
  const rawOperations = useOperationalStore();
  const scopedOperations = useMemo(() => role === "reviewer"
    ? reviewerAssignmentOperationalState(rawOperations, allRecords)
    : operationalSnapshotForRole(rawOperations, accountRoleForOperationalRole(role), role === "nsc"
      ? recordsForRole(allRecords, role, "decisions").map((record) => record.id)
      : []), [allRecords, rawOperations, role]);
  const reviewerPersonId = useMemo(() => role === "reviewer"
    ? authorizationContextForState(rawOperations, accountRoleForOperationalRole(role)).personId
    : undefined, [rawOperations, role]);
  const records = useMemo(() => recordsForRole(allRecords, role, section).map((record) => workflowRecordForRoleView(
    record,
    role,
    role === "reviewer" ? reviewerAssignedApplicationVersionId(allRecords, record.id, reviewerPersonId, rawOperations) : undefined
  )), [allRecords, reviewerPersonId, role, section]);
  const { createRecord, updateRecord } = useWorkflowActions();
  const [query, setQuery] = useState("");
  const [stage, setStage] = useState("all");
  const [pageIndex, setPageIndex] = useState(0);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkAppointmentId, setBulkAppointmentId] = useState("");
  const eligibleCreationProgrammes = useMemo(() => scopedOperations.programmes.filter((programme) => programme.status === "Active"), [scopedOperations.programmes]);
  const [creationProgrammeId, setCreationProgrammeId] = useState(eligibleCreationProgrammes.length === 1 ? eligibleCreationProgrammes[0].id : "");
  const [result, setResult] = useState<ResultState>(null);
  const [busyAction, setBusyAction] = useState<"create" | "assign" | "export" | null>(null);
  const storageKey = `sgp-workflow-views:${role}:${section}`;
  const [savedViews, setSavedViews] = useState<Array<{ name: string; query: string; stage: string }>>(() => {
    try { return JSON.parse(localStorage.getItem(storageKey) || "[]"); } catch { return []; }
  });
  const filtered = useMemo(() => records.filter((record) => (
    recordMatches(record, query) && (stage === "all" || record.stageIndex === Number(stage))
  )).sort((left, right) => (
    validateWorkflowValues(definition, right.values).length - validateWorkflowValues(definition, left.values).length
    || Number(canEditWorkflowRecord(section, right.stageIndex, role)) - Number(canEditWorkflowRecord(section, left.stageIndex, role))
    || right.updatedAt.localeCompare(left.updatedAt)
  )), [definition, query, records, role, section, stage]);
  const pageSize = 25;
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const activePage = Math.min(pageIndex, pageCount - 1);
  const visible = filtered.slice(activePage * pageSize, (activePage + 1) * pageSize);
  const assignmentField = definition.fields.find((field) => ["assignedAppointmentId", "reviewerAppointmentId"].includes(field.key));
  const assignmentRecords = (selectedIds.length ? records.filter((record) => selectedIds.includes(record.id)) : records)
    .filter((record) => canEditWorkflowRecord(section, record.stageIndex, role));
  const eligibleAssignmentIds = assignmentField && assignmentRecords.length ? assignmentRecords
    .map((record) => new Set(workflowReferenceOptions(assignmentField, records, scopedOperations, record).map((option) => option.value)))
    .reduce((allowed, current) => new Set([...allowed].filter((id) => current.has(id)))) : new Set<string>();
  const eligibleAssignments = scopedOperations.appointments.filter((appointment) => eligibleAssignmentIds.has(appointment.id));
  const progress = queueProgress(records, definition);

  useEffect(() => {
    setCreationProgrammeId((current) => (
      eligibleCreationProgrammes.some((programme) => programme.id === current)
        ? current
        : eligibleCreationProgrammes.length === 1 ? eligibleCreationProgrammes[0].id : ""
    ));
  }, [eligibleCreationProgrammes]);

  const create = async () => {
    setBusyAction("create");
    try {
      const id = await createRecord(section, role, creationProgrammeId);
      if (id) navigateTo(withDemoRole(`/workspace/${section}/${id}`, accountRoleForOperationalRole(role)));
      else setResult({ tone: "error", messages: [`A new ${definition.singular} could not be created. Check the active assignment and try again.`] });
    } finally {
      setBusyAction(null);
    }
  };

  const exportRecords = () => {
    setBusyAction("export");
    try {
      const payload = {
        schemaVersion: "sgp-klp-operational-records-v3",
        manifest: {
          exportedAt: new Date().toISOString(), role, section, filters: { query, stage }, scopedCount: records.length, filteredCount: filtered.length,
          metadataTrace: workflowMetadataTrace(workflowCodeForRoute(`/workspace/${section}`))
        },
        records: filtered
      };
      downloadBlob(new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" }), `sgp-${section}-${new Date().toISOString().slice(0, 10)}.json`);
      setResult({ tone: "success", messages: [`Export generated with ${filtered.length} role-scoped ${filtered.length === 1 ? "record" : "records"} and its filter manifest.`] });
    } catch {
      setResult({ tone: "error", messages: ["The scoped export could not be generated in this browser."] });
    } finally {
      setBusyAction(null);
    }
  };

  const saveView = () => {
    const stageLabel = stage === "all" ? "All stages" : definition.stages[Number(stage)];
    const view = { name: `${query.trim() || definition.plural} · ${stageLabel}`, query, stage };
    const next = [...savedViews.filter((item) => item.name !== view.name), view].slice(-8);
    setSavedViews(next); localStorage.setItem(storageKey, JSON.stringify(next));
    setResult({ tone: "success", messages: ["Scoped queue view saved."] });
  };

  const applySavedView = (name: string) => {
    const view = savedViews.find((item) => item.name === name);
    if (!view) return;
    setQuery(view.query); setStage(view.stage); setPageIndex(0); setSelectedIds([]);
  };

  const bulkAssign = async () => {
    const selected = records.filter((record) => selectedIds.includes(record.id) && canEditWorkflowRecord(section, record.stageIndex, role));
    if (!assignmentField || !bulkAppointmentId || !selected.length) {
      setResult({ tone: "error", messages: ["Select at least one editable record and an active appointment."] });
      return;
    }
    setBusyAction("assign");
    try {
      const appointment = scopedOperations.appointments.find((item) => item.id === bulkAppointmentId);
      const responses = await Promise.all(selected.map((record) => updateRecord(record.id, role, {
        title: record.title, summary: record.summary,
        values: {
          ...record.values,
          [assignmentField.key]: bulkAppointmentId,
          ...(section === "reviews" && appointment ? { reviewerPersonId: appointment.personId } : {})
        },
        expectedVersion: record.version
      })));
      const errors = responses.flatMap((response) => response.ok ? [] : response.errors);
      if (!errors.length) setSelectedIds([]);
      setResult(errors.length ? { tone: "error", messages: errors } : { tone: "success", messages: [`${selected.length} scoped record(s) assigned.`] });
    } finally {
      setBusyAction(null);
    }
  };

  return <div className="operational-workflow" data-workflow-section={section}>
    <WorkflowDataStatus />
    <OperationalWorkbench role={role} section={section} records={records} pageLabel={pageLabel} pageDescription={pageDescription} />
    <div className="workspace-section-head workflow-queue-head">
      <div><h2>{definition.plural}</h2><p>{definition.intro}</p></div>
      <div className="workflow-head-actions">
        {section === "results" && <AppLink className="button button--secondary" href="/workspace/results/audit"><BarChart3 /> Audit completeness</AppLink>}
        <button className="button button--secondary" type="button" disabled={busyAction !== null} onClick={exportRecords}><Download /> {busyAction === "export" ? "Generating…" : "Export"}</button>
        {canCreateWorkflowRecord(section, role) && <>
          {eligibleCreationProgrammes.length > 1 && <label className="workflow-create-scope"><span>New record programme</span><select aria-label="New record programme" value={creationProgrammeId} onChange={(event) => setCreationProgrammeId(event.target.value)}><option value="">Select programme</option>{eligibleCreationProgrammes.map((programme) => <option key={programme.id} value={programme.id}>{programme.countryName} · {programme.gefPhase}</option>)}</select></label>}
          <button className="button button--primary" type="button" disabled={busyAction !== null || !creationProgrammeId} onClick={create}><Plus /> {busyAction === "create" ? "Creating…" : `New ${definition.singular}`}</button>
        </>}
      </div>
    </div>
    <div className="workflow-stage-summary" aria-label={`${definition.plural} progress`}>
      {progress.map((item, index) => <button type="button" className={stage === String(index) ? "active" : ""} onClick={() => setStage(stage === String(index) ? "all" : String(index))} key={item.stage}>
        <span>{item.stage}</span><strong>{item.count}</strong>
      </button>)}
    </div>
    <div className="workflow-filters">
      <label className="search-field"><Search /><span className="sr-only">Search {definition.plural.toLowerCase()}</span><input value={query} onChange={(event) => { setQuery(event.target.value); setPageIndex(0); }} placeholder={`Search ${definition.plural.toLowerCase()}`} /></label>
      <label><span className="sr-only">Filter by stage</span><select value={stage} onChange={(event) => { setStage(event.target.value); setPageIndex(0); }}><option value="all">All stages</option>{definition.stages.map((item, index) => <option value={index} key={item}>{item}</option>)}</select></label>
      <button className="button button--secondary" type="button" onClick={saveView}><Save /> Save view</button>
      {savedViews.length > 0 && <label><span className="sr-only">Open a saved view</span><select defaultValue="" onChange={(event) => { applySavedView(event.target.value); event.target.value = ""; }}><option value="" disabled>Saved views</option>{savedViews.map((view) => <option key={view.name}>{view.name}</option>)}</select></label>}
    </div>
    {assignmentField && eligibleAssignments.length > 0 && <div className="operations-action-bar" aria-label="Authorized bulk assignment"><label>Assignment<select value={bulkAppointmentId} onChange={(event) => setBulkAppointmentId(event.target.value)}><option value="">Select active appointment</option>{eligibleAssignments.map((appointment) => <option key={appointment.id} value={appointment.id}>{appointment.roleCode} · {appointment.id}</option>)}</select></label><button className="button button--secondary" type="button" disabled={!selectedIds.length || !bulkAppointmentId || busyAction !== null} onClick={bulkAssign}>{busyAction === "assign" ? "Assigning…" : `Assign ${selectedIds.length || "selected"}`}</button></div>}
    <ResultMessage result={result} />
    {visible.length ? <div className="workflow-record-list workflow-record-list--selectable">{visible.map((record) => {
      const completed = record.stageIndex === definition.stages.length - 1;
      const exceptions = validateWorkflowValues(definition, record.values).length;
      return <div className="workflow-record-select-row" key={record.id}>{assignmentField && canEditWorkflowRecord(section, record.stageIndex, role) && <label className="workflow-record-selector"><span className="sr-only">Select {record.title}</span><input type="checkbox" checked={selectedIds.includes(record.id)} onChange={(event) => setSelectedIds((current) => event.target.checked ? [...new Set([...current, record.id])] : current.filter((id) => id !== record.id))} /></label>}<AppLink href={`/workspace/${section}/${record.id}`}>
        <span className="workflow-record-id">{record.id}</span>
        <span><strong>{record.title}</strong><small>{exceptions ? `${exceptions} exception(s) · ` : ""}{record.summary}</small></span>
        <span className={`workflow-stage-badge${completed ? " workflow-stage-badge--complete" : ""}`}>{definition.stages[record.stageIndex]}</span>
        <span className="workflow-record-updated">Updated {formatDateTime(record.updatedAt)}</span>
        <ArrowRight />
      </AppLink></div>;
    })}</div> : <Empty title={records.length ? "No matching records" : "No assigned records"} body={records.length ? "Clear the search or stage filter to restore the role-scoped queue." : canCreateWorkflowRecord(section, role) ? `Create the first ${definition.singular} for this assignment.` : "No records in this workflow are assigned to the active role."} />}
    {filtered.length > pageSize && <nav className="operations-pagination" aria-label={`${definition.plural} pages`}><button className="button button--secondary" type="button" disabled={activePage === 0} onClick={() => setPageIndex((value) => Math.max(0, value - 1))}>Previous</button><span>Page {activePage + 1} of {pageCount} · {filtered.length} scoped results</span><button className="button button--secondary" type="button" disabled={activePage + 1 >= pageCount} onClick={() => setPageIndex((value) => Math.min(pageCount - 1, value + 1))}>Next</button></nav>}
    <div className="boundary-callout"><ShieldCheck /><div><strong>Assignment-enforced workflow</strong><p>Records are filtered by the active role and assignment. Required fields are validated before a stage transition, and every change is retained in the record history.</p></div></div>
  </div>;
}

function FieldControl({ field, value, disabled, onChange, referenceOptions = [] }: { field: WorkflowFieldDefinition; value: WorkflowValue; disabled: boolean; onChange: (value: WorkflowValue) => void; referenceOptions?: WorkflowReferenceOption[] }) {
  if (field.type === "textarea") return <textarea rows={4} value={String(value ?? "")} disabled={disabled} onChange={(event) => onChange(event.target.value)} required={field.required} />;
  if (field.type === "select") {
    const selected = String(value ?? "");
    const options = referenceOptions.length ? referenceOptions : (field.options || []).map((option) => ({ value: option, label: option }));
    const unresolved = selected && !options.some((option) => option.value === selected);
    return <select value={selected} disabled={disabled} onChange={(event) => onChange(event.target.value)} required={field.required}><option value="">Select</option>{unresolved && <option value={selected}>{selected} · unresolved</option>}{options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select>;
  }
  if (field.type === "checkbox") return <span className="workflow-check"><input type="checkbox" checked={value === true} disabled={disabled} onChange={(event) => onChange(event.target.checked)} /><span>{field.help || "Confirm this requirement"}</span></span>;
  return <input type={field.type} value={String(value ?? "")} min={field.min} max={field.max} disabled={disabled} required={field.required} onChange={(event) => onChange(field.type === "number" ? (event.target.value === "" ? "" : Number(event.target.value)) : event.target.value)} />;
}

function workflowRelationshipHref(link: WorkflowRecordLink, records: WorkflowRecord[], operations: OperationalState) {
  if (link.collection === "workflowRecords") {
    const related = records.find((item) => item.id === link.id);
    return related ? `/workspace/${related.section}/${related.id}` : "";
  }
  if (link.collection === "programmes") return `/workspace/programmes/${link.id}`;
  if (link.collection === "organizations") return `/workspace/organizations/${link.id}`;
  if (link.collection === "people") return `/workspace/people/${link.id}`;
  if (link.collection === "committees") return `/workspace/committees/${link.id}`;
  if (link.collection === "appointments") {
    const appointment = operations.appointments.find((item) => item.id === link.id);
    return appointment ? `/workspace/people/${appointment.personId}?tab=appointments` : "";
  }
  if (link.collection === "calls") {
    const call = operations.calls.find((item) => item.id === link.id);
    return call ? `/workspace/programmes/${call.programmeId}?tab=calls` : "";
  }
  return "";
}

function EvidenceFiles({ record, role, editable }: { record: WorkflowRecord; role: OperationalRole; editable: boolean }) {
  const { uploadEvidence, downloadEvidence, removeEvidence } = useWorkflowActions();
  const input = useRef<HTMLInputElement>(null);
  const [result, setResult] = useState<ResultState>(null);
  const [busy, setBusy] = useState(false);

  const upload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setBusy(true);
    const attachment: WorkflowAttachment = { id: `${record.id}-${Date.now()}`, name: file.name, size: file.size, type: file.type || "application/octet-stream", storedAt: new Date().toISOString(), storedBy: role };
    try {
      const response = await uploadEvidence(record, role, file, attachment);
      if (!response.ok) throw new Error(response.errors.join(" "));
      setResult({ tone: "success", messages: [`${file.name} stored with this record.`] });
    } catch (error) {
      setResult({ tone: "error", messages: [error instanceof Error ? error.message : "Unable to store the selected file."] });
    } finally {
      setBusy(false);
    }
  };

  const download = async (attachment: WorkflowAttachment) => {
    const blob = await downloadEvidence(record, role, attachment);
    if (!blob) { setResult({ tone: "error", messages: ["The file content is unavailable. Its audit metadata remains on the record."] }); return; }
    downloadBlob(blob, attachment.name);
  };

  const remove = async (attachment: WorkflowAttachment) => {
    const response = await removeEvidence(record, role, attachment);
    setResult(response.ok ? { tone: "success", messages: [`${attachment.name} removed.`] } : { tone: "error", messages: response.errors });
  };

  return <section className="workflow-panel">
    <div className="workflow-panel-head"><div><Paperclip /><span><h3>Evidence files</h3><p>Files are retained with the record and governed by lifecycle and access controls.</p></span></div>{editable && <button type="button" className="button button--secondary" disabled={busy} onClick={() => input.current?.click()}><Upload />{busy ? "Storing..." : "Add file"}</button>}</div>
    <input className="sr-only" ref={input} type="file" onChange={upload} />
    {record.attachments.length ? <div className="workflow-file-list">{record.attachments.map((attachment) => <div key={attachment.id}><FileText /><span><strong>{attachment.name}</strong><small>{formatBytes(attachment.size)} · {formatDateTime(attachment.storedAt)}</small></span><button type="button" title={`Download ${attachment.name}`} onClick={() => download(attachment)}><Download /></button>{editable && <button type="button" title={`Remove ${attachment.name}`} onClick={() => remove(attachment)}><Trash2 /></button>}</div>)}</div> : <p className="workflow-empty-note">No evidence files have been added.</p>}
    <ResultMessage result={result} />
  </section>;
}

function WorkflowHistory({ record }: { record: WorkflowRecord }) {
  return <section className="workflow-panel"><div className="workflow-panel-head"><div><History /><span><h3>Audit history</h3><p>Chronological record of saved changes and lifecycle transitions.</p></span></div></div><ol className="workflow-history">{[...record.history].reverse().map((item) => <li key={item.id}><i /><span><strong>{item.summary}</strong><small>{item.actor.replaceAll("-", " ")} · {formatDateTime(item.at)}</small></span></li>)}</ol></section>;
}

function FrozenEvidenceVersion({ kind, recordId, version }: {
  kind: string;
  recordId: string;
  version: NonNullable<DecisionEvidencePackage["application"]>["version"];
}) {
  const populated = Object.entries(version.values).filter(([, value]) => value !== "" && value !== false);
  return <details className="workflow-panel decision-evidence-version">
    <summary><span><strong>{kind}</strong><small>{recordId} · {version.id} · {version.checksum}</small></span></summary>
    <div className="operations-scope-strip"><span><strong>Frozen by</strong>{version.frozenBy.replaceAll("-", " ")}</span><span><strong>Frozen at</strong>{formatDateTime(version.frozenAt)}</span><span><strong>Evidence files</strong>{version.attachmentIds.length}</span></div>
    <h4>{version.title}</h4><p>{version.summary}</p>
    <dl className="definition-grid">{populated.map(([key, value]) => <div key={key}><dt>{key.replace(/([A-Z])/g, " $1").replace(/^./, (character) => character.toUpperCase())}</dt><dd>{String(value)}</dd></div>)}</dl>
    {version.attachmentIds.length > 0 && <p><strong>Frozen attachment IDs:</strong> {version.attachmentIds.join(", ")}</p>}
  </details>;
}

function DecisionEvidencePanel({ evidence }: { evidence: DecisionEvidencePackage }) {
  return <section className="workflow-panel" data-decision-evidence-package>
    <div className="workflow-panel-head"><div><ShieldCheck /><span><h3>Frozen decision evidence</h3><p>The committee sees only the application and locked reviews explicitly cited by this decision. Later source edits and broad source queues are not used.</p></span></div><span className="badge">{(evidence.application ? 1 : 0) + evidence.reviews.length} versions</span></div>
    {evidence.issues.length > 0 && <div className="workflow-validation-summary" role="alert"><strong>Evidence package needs reconciliation.</strong><ul>{evidence.issues.map((issue) => <li key={issue}>{issue}</li>)}</ul></div>}
    {evidence.application && <FrozenEvidenceVersion kind="Frozen application" {...evidence.application} />}
    {evidence.reviews.map((review) => <FrozenEvidenceVersion kind="Locked review" key={review.version.id} {...review} />)}
    {!evidence.application && evidence.reviews.length === 0 && <p className="workflow-empty-note">No valid frozen source version is currently resolved.</p>}
  </section>;
}

export function OperationalDetail({ section, recordId, role }: { section: WorkflowSection; recordId: string; role: OperationalRole }) {
  const definition = WORKFLOW_DEFINITIONS[section];
  const allRecords = useWorkflowStore((state) => state.records);
  const backendStatus = useWorkflowStore((state) => state.backendStatus);
  const rawOperations = useOperationalStore();
  const scopedOperations = useMemo(() => role === "reviewer"
    ? reviewerAssignmentOperationalState(rawOperations, allRecords)
    : operationalSnapshotForRole(rawOperations, accountRoleForOperationalRole(role), role === "nsc"
      ? recordsForRole(allRecords, role, "decisions").map((candidate) => candidate.id)
      : []), [allRecords, rawOperations, role]);
  const scopedRecords = useMemo(() => recordsForRole(allRecords, role), [allRecords, rawOperations, role]);
  const record = useMemo(() => recordForRole(allRecords, role, recordId, section), [allRecords, rawOperations, recordId, role, section]);
  const reviewerPersonId = useMemo(() => role === "reviewer"
    ? authorizationContextForState(rawOperations, accountRoleForOperationalRole(role)).personId
    : undefined, [rawOperations, role]);
  const assignedVersionId = useMemo(() => record && role === "reviewer"
    ? reviewerAssignedApplicationVersionId(allRecords, record.id, reviewerPersonId, rawOperations)
    : undefined, [allRecords, record, reviewerPersonId, role]);
  const { updateRecord, advanceRecord, attestDecision, returnRecord, addNote, convertDecisionToGrant, convertIntakeToApplication } = useWorkflowActions();
  const { createRecord: createOperationalRecord } = useOperationalActions();
  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [values, setValues] = useState<Record<string, WorkflowValue>>({});
  const [result, setResult] = useState<ResultState>(null);
  const [note, setNote] = useState("");
  const [returnReason, setReturnReason] = useState("");
  const [attestation, setAttestation] = useState("");
  const [conflictReason, setConflictReason] = useState("");
  const [busyAction, setBusyAction] = useState<"save" | "advance" | "attest" | "conflict" | "return" | "note" | "convert" | "export" | null>(null);

  useEffect(() => {
    if (!record) return;
    const visibleRecord = workflowRecordForRoleView(record, role, assignedVersionId);
    setTitle(visibleRecord.title); setSummary(visibleRecord.summary); setValues(visibleRecord.values); setAttestation(""); setResult(null);
  }, [assignedVersionId, record?.id, record?.version, role, section]);

  const frozenDecisionEvidence = useMemo(() => record?.section === "decisions" ? decisionEvidencePackage(record, allRecords) : null, [allRecords, record]);
  const attestationAuthority = useMemo(() => record?.section === "decisions" && record.stageIndex === 2
    ? decisionAttestationAuthority(record, role, rawOperations)
    : null, [rawOperations, record, role]);

  if (!record) return <div className="operational-workflow"><WorkflowDataStatus /><Empty title={backendStatus.state === "loading" ? "Loading record" : "Record unavailable"} body={backendStatus.state === "loading" ? "The current role-scoped snapshot is still loading." : "This record does not exist or is outside the active assignment."} /></div>;
  const complete = record.stageIndex === definition.stages.length - 1;
  const transitionAuthorized = canEditWorkflowRecord(section, record.stageIndex, role) && !workflowContentLocked(section, record.stageIndex);
  const canAdvance = canAdvanceWorkflowRecord(section, record.stageIndex, role);
  const headerEditable = canEditWorkflowHeader(section, record.stageIndex, role) && !workflowContentLocked(section, record.stageIndex);
  const editable = transitionAuthorized && (headerEditable || definition.fields.some((field) => canEditWorkflowField(section, record.stageIndex, role, field.key)));
  const draftRecord = { ...record, title, summary, values, links: canonicalWorkflowLinks(record, values) };
  const hasUnsavedChanges = title !== record.title || summary !== record.summary || JSON.stringify(values) !== JSON.stringify(record.values);
  const reconciliationRecords = monitoringReviewerReconciliationRecords(record, role, scopedRecords);
  const reconciliationIssues = validateWorkflowReconciliation(draftRecord, reconciliationRecords, scopedOperations, record.stageIndex)
    .filter((issue) => !(section === "agreements" && role === "cpmt" && issue === AGREEMENT_DECISION_UNRESOLVED_ISSUE
      && clientAgreementDecisionEnvelopeResolved(draftRecord, reconciliationRecords)));
  const validation = [...new Set([
    ...validateWorkflowAdvance(definition, values, record.stageIndex),
    ...reconciliationIssues
  ])];
  const advanceAction = lifecycleAdvanceAction(section, record.stageIndex, definition.stages[record.stageIndex + 1]);
  const reviewConflictAuthority = (() => {
    if (section !== "reviews" || role !== "reviewer" || record.stageIndex !== 0) return null;
    const appointmentId = String(values.reviewerAppointmentId || "");
    const appointment = rawOperations.appointments.find((item) => item.id === appointmentId);
    const committee = rawOperations.committees.find((item) => item.status === "Active" && item.typeCode === "NSC" && item.programmeId === record.scope.programmeId);
    return { appointment, committee };
  })();

  const save = async () => {
    // Agreement checksums are previewed immediately from the selected governed
    // version so the form can explain readiness, but the authoritative value is
    // always stamped by the backend/offline reconciliation step rather than
    // accepted as a caller-written system field.
    const persistedValues = section === "agreements"
      ? { ...values, agreementVersionChecksum: record.values.agreementVersionChecksum || "" }
      : values;
    const response = await updateRecord(record.id, role, { title, summary, values: persistedValues, expectedVersion: record.version });
    setResult(response.ok ? { tone: "success", messages: ["Changes saved."] } : { tone: "error", messages: response.errors });
    return response.ok;
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusyAction("save");
    try { await save(); } finally { setBusyAction(null); }
  };
  const advance = async () => {
    setBusyAction("advance");
    try {
      if (editable && !await save()) return;
      const response = await advanceRecord(record.id, role);
      setResult(response.ok ? { tone: "success", messages: [advanceAction.completion] } : { tone: "error", messages: response.errors });
    } finally { setBusyAction(null); }
  };
  const sendBack = async () => {
    setBusyAction("return");
    try {
      const response = await returnRecord(record.id, role, returnReason);
      if (response.ok) setReturnReason("");
      setResult(response.ok ? { tone: "success", messages: ["Record returned one stage with the reason preserved in its history."] } : { tone: "error", messages: response.errors });
    } finally { setBusyAction(null); }
  };
  const addRecordNote = async (event: FormEvent) => {
    event.preventDefault();
    setBusyAction("note");
    try {
      const response = await addNote(record.id, role, note);
      if (response.ok) setNote("");
      setResult(response.ok ? { tone: "success", messages: ["Note added."] } : { tone: "error", messages: response.errors });
    } finally { setBusyAction(null); }
  };
  const attestOutcome = async () => {
    setBusyAction("attest");
    try {
      const response = await attestDecision(record.id, role, attestation, record.version);
      if (response.ok) setAttestation("");
      setResult(response.ok
        ? { tone: "success", messages: ["Decision outcome attested and frozen without changing the NSC outcome."] }
        : { tone: "error", messages: response.errors });
    } finally { setBusyAction(null); }
  };
  const recordReviewConflict = async () => {
    if (!reviewConflictAuthority?.appointment || !reviewConflictAuthority.committee || !reviewerPersonId) return;
    const declaration = values.conflictStatus === "Potential conflict disclosed" ? "Potential conflict" : String(values.conflictStatus || "");
    setBusyAction("conflict");
    try {
      const response = await createOperationalRecord(accountRoleForOperationalRole(role), "conflictDeclarations", {
        committeeId: reviewConflictAuthority.committee.id,
        personId: reviewerPersonId,
        decisionRecordId: record.id,
        declaration,
        reason: conflictReason.trim(),
        declaredAt: new Date().toISOString(),
        evidenceVersionId: reviewConflictAuthority.appointment.evidenceVersionId,
        scope: {
          countryCode: record.scope.countryCode,
          programmeId: record.scope.programmeId,
          agencyId: record.scope.agencyId
        }
      });
      if (response.ok && response.value) {
        setValues((current) => ({ ...current, conflictRecordId: response.value! }));
        setConflictReason("");
        setResult({ tone: "success", messages: ["Governed conflict declaration recorded. Save or continue to retain it on this review."] });
      } else {
        setResult({ tone: "error", messages: response.ok ? ["The governed declaration record could not be resolved."] : response.errors });
      }
    } finally { setBusyAction(null); }
  };
  const convertToGrant = async () => {
    setBusyAction("convert");
    try {
      const frozenDecision = record.frozenVersions.at(-1);
      const response = await convertDecisionToGrant(record.id, role, `decision-to-grant:${record.id}:${frozenDecision?.id || record.version}`);
      if (response.ok && response.value) navigateTo(withDemoRole(`/workspace/grants/${response.value}`, accountRoleForOperationalRole(role)));
      else setResult({ tone: "error", messages: response.ok ? ["The grant record could not be resolved."] : response.errors });
    } finally { setBusyAction(null); }
  };
  const startApplication = async () => {
    setBusyAction("convert");
    try {
      const frozenIntake = record.frozenVersions.at(-1);
      const response = await convertIntakeToApplication(record.id, role, `intake-to-application:${record.id}:${frozenIntake?.id || record.version}`);
      if (response.ok && response.value) navigateTo(withDemoRole(`/workspace/proposals/${response.value}`, accountRoleForOperationalRole(role)));
      else setResult({ tone: "error", messages: response.ok ? ["The application record could not be resolved."] : response.errors });
    } finally { setBusyAction(null); }
  };
  const exportRecord = () => {
    setBusyAction("export");
    try {
      const visibleRecord = workflowRecordForRoleView(record, role, assignedVersionId);
      const payload = lifecycleRecordExport(visibleRecord, role, new Date().toISOString(), "detail", role !== "reviewer" && hasUnsavedChanges ? { title, summary, values } : undefined);
      downloadBlob(new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" }), `${record.id}-${section}.json`);
      setResult({ tone: "success", messages: ["Role-scoped record export generated with its scope and lifecycle manifest."] });
    } catch {
      setResult({ tone: "error", messages: ["The record export could not be generated in this browser."] });
    } finally { setBusyAction(null); }
  };

  return <div className="operational-workflow workflow-detail-page" data-record-id={record.id}>
    <WorkflowDataStatus />
    <AppLink href={`/workspace/${section}`} className="workflow-return"><ArrowLeft /> Return to {definition.plural.toLowerCase()}</AppLink>
    <div className="workflow-detail-heading"><div><span className="workflow-record-id">{record.id}</span><h2>{title}</h2><p>{summary}</p></div><div className="workflow-head-actions"><span className={`workflow-stage-badge${complete ? " workflow-stage-badge--complete" : ""}`}>{definition.stages[record.stageIndex]}</span><button className="button button--secondary" type="button" disabled={busyAction !== null} onClick={exportRecord}><Download />{busyAction === "export" ? "Generating…" : "Export"}</button></div></div>
    <div className="workspace-detail-steps">{definition.stages.map((stage, index) => <span className={index < record.stageIndex ? "complete" : index === record.stageIndex ? "active" : ""} key={stage}>{stage}</span>)}</div>
    {!editable && <div className="boundary-callout"><ShieldCheck /><div><strong>{section === "decisions" && record.stageIndex === 2 && attestationAuthority && !attestationAuthority.issues.length ? "Outcome is read-only during attestation" : section === "results" && record.stageIndex === 2 && role === "cpmt" ? "Country-validated evidence is read-only" : "Read-only at this stage"}</strong><p>{section === "decisions" && record.stageIndex === 2 && attestationAuthority && !attestationAuthority.issues.length ? "The NSC outcome cannot be rewritten by the attesting authority. The separate action below records only attestation evidence." : section === "results" && record.stageIndex === 2 && role === "cpmt" ? "CPMT may perform the reporting-ready handoff below, but cannot rewrite country source values, evidence or validation fields." : "This record is visible in the active assignment, but its current lifecycle stage is owned by another role. Its evidence and audit history remain available."}</p></div></div>}
    {complete && <div className="boundary-callout boundary-callout--success" data-workflow-completion="complete"><CheckCircle2 /><div><strong>{definition.singular[0].toUpperCase() + definition.singular.slice(1)} workflow complete</strong><p>The terminal stage, evidence versions and attributable audit history are preserved on this record.</p></div></div>}
    {section === "decisions" && complete && role === "national-coordinator" && ["Approved", "Approved with conditions"].includes(String(record.values.outcome || "")) && <div className="boundary-callout boundary-callout--success"><CheckCircle2 /><div><strong>Attested decision is ready for grant creation</strong><p>The new grant will retain the decision and immutable application baseline; safe retries return the same record.</p><button className="button button--primary" type="button" disabled={busyAction !== null} onClick={convertToGrant}>{busyAction === "convert" ? "Creating grant…" : "Create grant from decision"}</button></div></div>}
    {section === "intake" && complete && role === "national-coordinator" && record.values.completenessDecision === "Complete" && <div className="boundary-callout boundary-callout--success"><CheckCircle2 /><div><strong>Accepted intake is ready for application preparation</strong><p>The application will retain the exact intake, programme, call, organization and source provenance. Repeating the action returns the same application.</p><button className="button button--primary" type="button" disabled={busyAction !== null} onClick={startApplication}>{busyAction === "convert" ? "Starting application…" : "Start application"}</button></div></div>}
    {section === "decisions" && record.stageIndex === 2 && <section className="workflow-panel" data-decision-attestation>
      <div className="workflow-panel-head"><div><ShieldCheck /><span><h3>Governed outcome attestation</h3><p>This action freezes the saved NSC outcome, cited application, locked reviews, minutes, conflicts and quorum rule. It cannot change any NSC outcome field.</p></span></div></div>
      {attestationAuthority?.issues.length ? <div className="workflow-validation-summary" role="alert"><strong>This appointment cannot attest.</strong><ul>{attestationAuthority.issues.map((issue) => <li key={issue}>{issue}</li>)}</ul></div> : <>
        <label className="workflow-field workflow-field--wide"><span>Attestation statement <b>*</b></span><textarea aria-label="Attestation statement" rows={3} value={attestation} onChange={(event) => setAttestation(event.target.value)} placeholder="Confirm that the saved package faithfully records the authorized NSC outcome." /></label>
        {hasUnsavedChanges && <p className="workflow-empty-note">Save the NSC outcome changes before attesting. Attestation always uses the persisted record version.</p>}
        <button className="button button--primary" type="button" data-lifecycle-action="attest" disabled={!attestation.trim() || hasUnsavedChanges || busyAction !== null} onClick={attestOutcome}>{busyAction === "attest" ? "Attesting…" : "Attest and freeze outcome"}</button>
      </>}
    </section>}
    {section === "reviews" && role === "reviewer" && record.stageIndex === 0 && <section className="workflow-panel" data-review-conflict-declaration>
      <div className="workflow-panel-head"><div><ShieldCheck /><span><h3>Governed conflict declaration</h3><p>Record your own declaration against this exact review assignment. The system binds it to your effective TAG appointment and its authority evidence.</p></span></div></div>
      {values.conflictRecordId ? <div className="boundary-callout boundary-callout--success"><CheckCircle2 /><div><strong>Declaration recorded</strong><p>{String(values.conflictRecordId)} is linked to this review. Save or continue to the conflict-cleared stage.</p></div></div> : <>
        {!reviewConflictAuthority?.appointment || !reviewConflictAuthority.committee ? <div className="workflow-validation-summary" role="alert"><strong>Declaration authority is unavailable.</strong><ul><li>The effective assigned TAG appointment and country NSC register must resolve before a declaration can be recorded.</li></ul></div> : <>
          <label className="workflow-field workflow-field--wide"><span>Declaration reason <b>*</b></span><textarea aria-label="Declaration reason" rows={3} value={conflictReason} onChange={(event) => setConflictReason(event.target.value)} placeholder="Explain the no-conflict conclusion, disclosed relationship or recusal." /></label>
          <p className="workflow-empty-note">Authority evidence: {reviewConflictAuthority.appointment.evidenceVersionId || "missing"} · Committee register: {reviewConflictAuthority.committee.id}</p>
          <button className="button button--primary" type="button" disabled={!String(values.conflictStatus || "").trim() || !conflictReason.trim() || busyAction !== null} onClick={recordReviewConflict}>{busyAction === "conflict" ? "Recording…" : "Record review conflict declaration"}</button>
        </>}
      </>}
    </section>}
    <form className="workflow-record-form" onSubmit={submit}>
      <div className="workflow-form-grid">
        <label className="workflow-field workflow-field--wide"><span>Record title <b>*</b></span><input value={title} disabled={!headerEditable} onChange={(event) => setTitle(event.target.value)} required /></label>
        <label className="workflow-field workflow-field--wide"><span>Queue summary <b>*</b></span><textarea rows={2} value={summary} disabled={!headerEditable} onChange={(event) => setSummary(event.target.value)} required /></label>
        {definition.fields.filter((item) => !item.actionOnly).map((item) => {
          const futureStage = item.requiredFromStage !== undefined && item.requiredFromStage > record.stageIndex;
          const derivedReviewChecksum = section === "reviews" && item.key === "applicationVersionChecksum";
          const fieldLocked = !editable || futureStage || derivedReviewChecksum || !canEditWorkflowField(section, record.stageIndex, role, item.key) || (section === "reviews" && role !== "reviewer" && reviewerOwnedReviewField(item.key)) || monitoringEvidenceFieldLocked(record, item.key);
          const availableAt = futureStage ? definition.stages[item.requiredFromStage!] : "";
          const referenceOptions = workflowReferenceOptions(item, scopedRecords, scopedOperations, draftRecord).filter((option) => {
            if (section !== "reviews" || item.key !== "applicationVersionId") return true;
            const application = scopedRecords.find((candidate) => candidate.id === values.applicationRecordId && candidate.section === "proposals");
            return application?.frozenVersions.some((version) => version.id === option.value) || false;
          });
          const referenceHelp = item.reference && item.type === "textarea" && referenceOptions.length
            ? `Governed IDs: ${referenceOptions.slice(0, 8).map((option) => option.value).join(", ")}${referenceOptions.length > 8 ? "…" : ""}` : "";
          const updateField = (value: WorkflowValue) => setValues((current) => {
            if (section === "reviews" && item.key === "applicationRecordId") {
              return { ...current, applicationRecordId: value, applicationVersionId: "", applicationVersionChecksum: "" };
            }
            if (section === "reviews" && item.key === "applicationVersionId") {
              const application = scopedRecords.find((candidate) => candidate.id === current.applicationRecordId && candidate.section === "proposals");
              const frozen = application?.frozenVersions.find((version) => version.id === value);
              return { ...current, applicationVersionId: value, applicationVersionChecksum: frozen?.checksum || "" };
            }
            if (section === "agreements" && item.key === "agreementVersionId") {
              const governedVersion = documentVersionById(scopedOperations, String(value || ""))?.version;
              return { ...current, agreementVersionId: value, agreementVersionChecksum: governedVersion?.checksum || "" };
            }
            return { ...current, [item.key]: value };
          });
          return <label className={`workflow-field${item.type === "textarea" || item.type === "checkbox" ? " workflow-field--wide" : ""}`} key={item.key}><span>{item.label}{item.required && !futureStage && <b> *</b>}</span><FieldControl field={item} value={values[item.key]} disabled={fieldLocked} referenceOptions={referenceOptions} onChange={updateField} />{derivedReviewChecksum ? <small>Derived from the selected immutable application version and verified again at handoff.</small> : futureStage ? <small>Available at {availableAt}.</small> : (item.help || referenceHelp) && item.type !== "checkbox" ? <small>{[item.help, referenceHelp].filter(Boolean).join(" ")}</small> : null}</label>;
        })}
      </div>
      {validation.length > 0 && <div className="workflow-validation-summary" role="alert"><strong>{validation.length} required {validation.length === 1 ? "item remains" : "items remain"} before this record can advance.</strong><ul>{validation.map((issue) => <li key={issue}>{issue}</li>)}</ul></div>}
      <ResultMessage result={result} />
      {transitionAuthorized && <div className="workflow-form-actions">{editable && <button className="button button--secondary" type="submit" disabled={busyAction !== null}><Save /> {busyAction === "save" ? "Saving…" : "Save changes"}</button>}{canAdvance && !(section === "decisions" && record.stageIndex === 2) && <button className="button button--primary" type="button" data-lifecycle-action={advanceAction.kind} disabled={complete || busyAction !== null || validation.length > 0} onClick={advance}>{complete ? <CheckCircle2 /> : <ArrowRight />}{busyAction === "advance" ? "Completing action…" : complete ? "Workflow complete" : advanceAction.label}</button>}</div>}
    </form>
    <div className="workflow-detail-grid">
      <EvidenceFiles record={record} role={role} editable={editable} />
      <section className="workflow-panel"><div className="workflow-panel-head"><div><MessageSquare /><span><h3>Record notes</h3><p>Notes remain attributable and cannot silently replace prior evidence.</p></span></div></div>{editable && <form className="workflow-note-form" onSubmit={addRecordNote}><textarea value={note} onChange={(event) => setNote(event.target.value)} rows={3} placeholder="Add an operational note" /><button className="button button--secondary" type="submit" disabled={!note.trim() || busyAction !== null}>{busyAction === "note" ? "Adding…" : "Add note"}</button></form>}{record.notes.length ? <div className="workflow-note-list">{[...record.notes].reverse().map((item) => <article key={item.id}><p>{item.body}</p><small>{item.createdBy.replaceAll("-", " ")} · {formatDateTime(item.createdAt)}</small></article>)}</div> : <p className="workflow-empty-note">No notes have been added.</p>}</section>
    </div>
    {editable && <section className="workflow-panel workflow-return-panel"><div className="workflow-panel-head"><div><RotateCcw /><span><h3>Return for correction</h3><p>Move the record back one stage and preserve the reason in its notes and audit history.</p></span></div></div><textarea value={returnReason} onChange={(event) => setReturnReason(event.target.value)} rows={2} placeholder="Required return reason" /><button className="button button--secondary" type="button" disabled={record.stageIndex === 0 || !returnReason.trim() || busyAction !== null} onClick={sendBack}>{busyAction === "return" ? "Returning…" : "Return one stage"}</button></section>}
    {frozenDecisionEvidence && <DecisionEvidencePanel evidence={frozenDecisionEvidence} />}
    <section className="workflow-panel"><div className="workflow-panel-head"><div><ShieldCheck /><span><h3>Relationships and frozen versions</h3><p>Every workflow record keeps stable scope, explicit links and immutable source versions used by later decisions.</p></span></div><span className="badge">v{record.version}</span></div><div className="operations-scope-strip"><span><strong>Scope</strong>{[record.scope.countryCode, record.scope.programmeId, record.scope.agencyId].filter(Boolean).join(" · ")}</span><span><strong>Links</strong>{record.links.length}</span><span><strong>Frozen versions</strong>{record.frozenVersions.length}</span></div>{record.links.length ? <div className="operations-card-grid">{record.links.map((link) => {
      const href = workflowRelationshipHref(link, scopedRecords, scopedOperations);
      const content = <><strong>{link.relationship}</strong><small>{link.collection} · {link.id}</small></>;
      return <article key={`${link.collection}-${link.id}`}>{href ? <AppLink href={href}>{content}</AppLink> : content}</article>;
    })}</div> : <p className="workflow-empty-note">No lifecycle relationship has been linked.</p>}{record.frozenVersions.map((version) => <article className="grant-delivery-version" key={version.id}><strong>{version.label}</strong><small>{version.id} · v{version.version} · {version.checksum} · {formatDateTime(version.frozenAt)}</small></article>)}</section>
    <LinkedDocumentsPanel role={role} state={scopedOperations} hostCollection="workflowRecords" hostId={record.id} />
    <WorkflowHistory record={record} />
  </div>;
}

export function SupportWorkspace({ role, requestId }: { role: OperationalRole; requestId?: string }) {
  const allSupportCases = useWorkflowStore((state) => state.supportCases);
  const supportCases = useMemo(() => allSupportCases.filter((item) => item.requesterRole === role), [allSupportCases, role]);
  const { createSupportCase, updateSupportCase } = useWorkflowActions();
  const [category, setCategory] = useState("General support");
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState<SupportCase["status"]>("In progress");
  const [note, setNote] = useState("");
  const [result, setResult] = useState<ResultState>(null);
  const selected = requestId ? supportCases.find((item) => item.id === requestId) : null;

  useEffect(() => {
    if (selected) setStatus(selected.status);
  }, [selected?.id, selected?.status]);

  if (requestId && !selected) return <Empty title="Support case unavailable" body="This request does not exist or belongs to another account." />;
  if (selected) {
    const update = async (event: FormEvent) => {
      event.preventDefault();
      const response = await updateSupportCase(selected.id, role, status, note);
      if (response.ok) setNote("");
      setResult(response.ok ? { tone: "success", messages: ["Support case updated."] } : { tone: "error", messages: response.errors });
    };
    return <div className="operational-workflow"><AppLink href="/workspace/support" className="workflow-return"><ArrowLeft /> Return to support</AppLink><div className="workflow-detail-heading"><div><span className="workflow-record-id">{selected.id}</span><h2>{selected.subject}</h2><p>{selected.description}</p></div><span className="workflow-stage-badge">{selected.status}</span></div><section className="workflow-panel"><h3>Case details</h3><p><strong>Category:</strong> {selected.category}</p><p><strong>Opened:</strong> {formatDateTime(selected.createdAt)}</p><form className="workflow-note-form" onSubmit={update}><label>Status<select value={status} onChange={(event) => setStatus(event.target.value as SupportCase["status"])}><option>Open</option><option>In progress</option><option>Resolved</option></select></label><textarea value={note} onChange={(event) => setNote(event.target.value)} rows={3} placeholder="Add a case update" required /><button className="button button--primary" type="submit">Save case update</button></form><ResultMessage result={result} /></section><section className="workflow-panel"><h3>Case history</h3><ol className="workflow-history">{[...selected.history].reverse().map((item) => <li key={item.id}><i /><span><strong>{item.summary}</strong><small>{formatDateTime(item.at)}</small></span></li>)}</ol></section></div>;
  }

  const create = async (event: FormEvent) => {
    event.preventDefault();
    const id = await createSupportCase(role, category, subject, description);
    if (!id) { setResult({ tone: "error", messages: ["Subject and description are required."] }); return; }
    navigateTo(withDemoRole(`/workspace/support/${id}`, accountRoleForOperationalRole(role)));
  };
  return <div className="operational-workflow"><div className="workspace-section-head"><h2>Guidance and support cases</h2><p>Open, resume and resolve account-scoped support requests with a complete case history.</p></div><div className="workflow-detail-grid"><section className="workflow-panel"><h3>Open a support request</h3><form className="workflow-note-form" onSubmit={create}><label>Category<select value={category} onChange={(event) => setCategory(event.target.value)}><option>General support</option><option>Access and assignment</option><option>Portfolio data correction</option><option>Review and decision</option><option>Knowledge and rights</option><option>Technical issue</option></select></label><label>Subject<input value={subject} onChange={(event) => setSubject(event.target.value)} required /></label><label>Description<textarea value={description} onChange={(event) => setDescription(event.target.value)} rows={5} required /></label><button className="button button--primary" type="submit"><Plus /> Create support case</button></form><ResultMessage result={result} /></section><section className="workflow-panel"><h3>Your support cases</h3>{supportCases.length ? <div className="workflow-case-list">{supportCases.map((item) => <AppLink href={`/workspace/support/${item.id}`} key={item.id}><span><strong>{item.subject}</strong><small>{item.category} · Updated {formatDateTime(item.updatedAt)}</small></span><span className="workflow-stage-badge">{item.status}</span><ArrowRight /></AppLink>)}</div> : <p className="workflow-empty-note">No support cases have been opened for this account.</p>}</section></div></div>;
}

export function ProfileWorkspace({ role, scope }: { role: OperationalRole; scope: Array<{ label: string; value: string }> }) {
  const saved = useWorkflowStore((state) => state.preferences[role]);
  const { savePreferences, downloadEvidence } = useWorkflowActions();
  const allRecords = useWorkflowStore((state) => state.records);
  const rawOperations = useOperationalStore();
  const reviewerPersonId = role === "reviewer"
    ? authorizationContextForState(rawOperations, accountRoleForOperationalRole(role)).personId
    : undefined;
  const records = useMemo(() => recordsForRole(allRecords, role).map((record) => workflowRecordForRoleView(
    record,
    role,
    role === "reviewer" ? reviewerAssignedApplicationVersionId(allRecords, record.id, reviewerPersonId, rawOperations) : undefined
  )), [allRecords, rawOperations, reviewerPersonId, role]);
  const allSupportCases = useWorkflowStore((state) => state.supportCases);
  const supportCases = useMemo(
    () => allSupportCases.filter((item) => item.requesterRole === role),
    [allSupportCases, role]
  );
  const preferences = useMemo(
    () => saved ? { [role]: saved } : {},
    [role, saved]
  );
  const [form, setForm] = useState<WorkspacePreferences>(saved || { language: "Browser selection", deadlineEmails: true, serviceUpdates: true });
  const [result, setResult] = useState<ResultState>(null);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    const response = await savePreferences(role, form);
    setResult(response.ok ? { tone: "success", messages: ["Preferences saved and will be restored on the next visit."] } : { tone: "error", messages: response.errors });
  };
  const exportWorkspace = async () => {
    const attachments = [...new Map(records.flatMap((record) => record.attachments.map((attachment) => [attachment.id, { record, attachment }] as const))).values()];
    const storedFiles = (await Promise.all(attachments.map(async ({ record, attachment }) => {
      const blob = await downloadEvidence(record, role, attachment);
      return blob ? { id: attachment.id, name: attachment.name, type: attachment.type, data: await blobToDataUrl(blob) } : null;
    }))).filter(Boolean);
    const missing = attachments.length - storedFiles.length;
    downloadBlob(new Blob([JSON.stringify({ schemaVersion: "sgp-klp-lifecycle-evidence-export-v1", exportedAt: new Date().toISOString(), role, records, supportCases, preferences, storedFiles }, null, 2)], { type: "application/json" }), `sgp-${role}-lifecycle-evidence-${new Date().toISOString().slice(0, 10)}.json`);
    setResult({ tone: missing ? "error" : "success", messages: [missing ? `Evidence package created, but ${missing} evidence file could not be read in this browser.` : `Read-only evidence package created with ${storedFiles.length} evidence files.`] });
  };
  return <div className="operational-workflow"><div className="workspace-section-head"><h2>Profile, assignments and preferences</h2><p>Review active scope, persist notification preferences and export a read-only lifecycle evidence package.</p></div><div className="workspace-scope-grid">{scope.map((item) => <div key={item.label}><span>{item.label}</span><strong>{item.value}</strong></div>)}</div><form className="profile-settings" onSubmit={save}><label>Interface language<select value={form.language} onChange={(event) => setForm((current) => ({ ...current, language: event.target.value }))}><option>Browser selection</option><option>English</option><option>Francais</option><option>Espanol</option><option>Portugues</option><option>Russian</option><option>Chinese</option><option>Arabic</option></select></label><label className="check-row"><input type="checkbox" checked={form.deadlineEmails} onChange={(event) => setForm((current) => ({ ...current, deadlineEmails: event.target.checked }))} />Email me about deadlines and decisions</label><label className="check-row"><input type="checkbox" checked={form.serviceUpdates} onChange={(event) => setForm((current) => ({ ...current, serviceUpdates: event.target.checked }))} />Show platform service updates</label><button className="button button--primary" type="submit"><Save /> Save preferences</button></form><section className="workflow-panel workflow-data-tools"><div><h3>Lifecycle evidence export</h3><p>Downloads a read-only, role-scoped evidence package containing generic lifecycle-form records, support cases, preferences and available evidence bytes. The package cannot be imported or used to replace governed records. Canonical operational stores—including programmes, organizations, people, committees, AMR, corrections and governed documents—and integrated GMS records are managed and exported in their own workspaces and are not included here.</p></div><div><button className="button button--secondary" type="button" onClick={exportWorkspace}><Download /> Export lifecycle evidence</button></div></section><ResultMessage result={result} /></div>;
}

export function AccountProfileWorkspace({ role, scope }: { role: Exclude<Role, "public">; scope: Array<{ label: string; value: string }> }) {
  const fallback: WorkspacePreferences = { language: "Browser selection", deadlineEmails: true, serviceUpdates: true };
  const [form, setForm] = useState<WorkspacePreferences>(fallback);
  const [result, setResult] = useState<ResultState>(null);

  useEffect(() => {
    let active = true;
    backendRequest<{ preferences: WorkspacePreferences | null }>(role, "/account/preferences").then((payload) => {
      if (active && payload?.preferences) setForm(payload.preferences);
    }).catch(() => undefined);
    return () => { active = false; };
  }, [role]);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    try {
      const payload = await backendRequest<{ preferences: WorkspacePreferences }>(role, "/account/preferences", {
        method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form)
      });
      setResult(payload ? { tone: "success", messages: ["Account preferences saved by the temporary backend."] } : { tone: "error", messages: ["The temporary backend is unavailable; no privileged account setting was changed."] });
    } catch (error) {
      setResult({ tone: "error", messages: [error instanceof Error ? error.message : "Account preferences could not be saved."] });
    }
  };

  return <div className="operational-workflow"><div className="workspace-section-head"><h2>Profile, scope and preferences</h2><p>Review the active administrative boundary and persist account-level language and notification preferences.</p></div><div className="workspace-scope-grid">{scope.map((item) => <div key={item.label}><span>{item.label}</span><strong>{item.value}</strong></div>)}</div><form className="profile-settings" onSubmit={save}><label>Interface language<select value={form.language} onChange={(event) => setForm((current) => ({ ...current, language: event.target.value }))}><option>Browser selection</option><option>English</option><option>Francais</option><option>Espanol</option><option>Portugues</option><option>Russian</option><option>Chinese</option><option>Arabic</option></select></label><label className="check-row"><input type="checkbox" checked={form.deadlineEmails} onChange={(event) => setForm((current) => ({ ...current, deadlineEmails: event.target.checked }))} />Email me about deadlines and decisions</label><label className="check-row"><input type="checkbox" checked={form.serviceUpdates} onChange={(event) => setForm((current) => ({ ...current, serviceUpdates: event.target.checked }))} />Show platform service updates</label><button className="button button--primary" type="submit"><Save /> Save preferences</button></form><ResultMessage result={result} /></div>;
}

export function WorkflowRoute({ section, recordId, role, pageLabel, pageDescription }: {
  section: WorkflowSection;
  recordId?: string;
  role: Role;
  pageLabel?: string;
  pageDescription?: string;
}) {
  const operatingRole = operationalRole(role);
  if (!operatingRole || !WORKFLOW_DEFINITIONS[section].roles.includes(operatingRole)) return <Empty title="Workflow unavailable" body="The active role does not have access to this workflow." />;
  if (section === "proposals" && recordId && operatingRole === "national-coordinator") return <GrantApplicationDetail recordId={recordId} />;
  if (section === "proposals" && recordId) return <GrantApplicationDetail recordId={recordId} role={operatingRole} />;
  if (section === "grants" && recordId) return <GrantDeliveryWorkspace recordId={recordId} role={operatingRole} />;
  return recordId
    ? <OperationalDetail section={section} recordId={recordId} role={operatingRole} />
    : <OperationalQueue section={section} role={operatingRole} pageLabel={pageLabel} pageDescription={pageDescription} />;
}
