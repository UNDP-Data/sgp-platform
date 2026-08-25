import { useMemo, useState, type FormEvent, type ReactNode } from "react";
import { Plus, Trash2 } from "lucide-react";
import type { Role } from "../auth/roles";
import type { OperationalState } from "../operations/operationalData";
import type {
  AdjustmentEntry, AnnualWorkPlanLine, GmsRecord, GmsState, ImportRow, ReportingCountryReportSource, TransitionComponent
} from "./gmsData";
import { GMS_WORKSPACE_BY_SECTION, type GmsWorkspaceSection } from "./gmsRegistry";

type EditorValues = Record<string, unknown>;

type Props = {
  mode: "create" | "edit";
  role: Role;
  section: GmsWorkspaceSection;
  state: GmsState;
  operations: OperationalState;
  record?: GmsRecord;
  busy?: boolean;
  onCancel: () => void;
  onSubmit: (values: EditorValues, reason: string) => Promise<void> | void;
};

const COMPONENT_CODES: TransitionComponent["code"][] = ["COMMITMENT_RATE", "EXPENDITURE_RATE", "ACTIVE_PROJECT_COUNT", "LATEST_COMPLETION_DATE"];

function today() {
  return new Date().toISOString().slice(0, 10);
}

function timestampInput() {
  return new Date().toISOString().slice(0, 16);
}

function firstProgramme(operations: OperationalState) {
  return operations.programmes.find((item) => !["Closed", "Superseded"].includes(item.status))?.id || "";
}

function firstEvidence(operations: OperationalState) {
  return operations.documents.flatMap((document) => document.versions).at(0)?.id || "";
}

const REQUIRED_REPORT_OUTPUTS = ["docx", "xlsx", "pdf", "json"] as const;

function countryReportHasOfficialManifest(report: OperationalState["countryReports"][number]) {
  if (report.status !== "Locked" || !report.snapshot?.id || !report.snapshot.sourceChecksum?.trim()) return false;
  const outputs = report.outputVersions.filter((output) => output.snapshotId === report.snapshot!.id);
  return REQUIRED_REPORT_OUTPUTS.every((format) => outputs.some((output) => (
    output.format === format && output.checksum?.startsWith("sha256:") && output.templateSetVersion && output.generatedAt
  )));
}

function countryReportCoversPeriod(report: OperationalState["countryReports"][number], operations: OperationalState, periodStart: string, periodEnd: string) {
  const cycle = operations.reportingCycles.find((item) => item.id === report.cycleId);
  return Boolean(cycle && cycle.periodStart <= periodStart && cycle.periodEnd >= periodEnd && report.reportingYear === Number(periodEnd.slice(0, 4)));
}

function initialValues(section: GmsWorkspaceSection, state: GmsState, operations: OperationalState, record?: GmsRecord): EditorValues {
  if (record) {
    const values = structuredClone(record) as EditorValues;
    values.programmeId ||= record.scope.programmeId || record.scope.recordIds?.find((id) => operations.programmes.some((programme) => programme.id === id)) || firstProgramme(operations);
    return values;
  }
  const programmeId = firstProgramme(operations);
  const suffix = crypto.randomUUID().slice(0, 8).toUpperCase();
  const source = state.importRuns.find((item) => item.status === "RECONCILED")?.id || state.importRuns[0]?.id || "";
  if (section === "allocations") {
    const fundingEnvelope = state.fundingEnvelopes[0];
    return {
      code: `ALLOC-${suffix}`, programmeId: fundingEnvelope?.programmeId || programmeId, envelopeId: fundingEnvelope?.id || "", eventType: "TRANCHE",
      amount: 0, currency: fundingEnvelope?.currency || "USD", effectiveDate: today(), decisionAuthority: "", evidenceVersionIds: [firstEvidence(operations)].filter(Boolean),
      adjustmentEntries: [], blockingQaIssueIds: [], submittedBy: ""
    };
  }
  if (section === "imports") {
    const contract = state.sourceContracts[0];
    return {
      code: `IMPORT-${suffix}`, programmeId, sourceContractCode: contract?.code || "", contractVersion: contract?.version || "", submittedBy: "",
      snapshot: { checksumSha256: `sha256:${suffix.toLocaleLowerCase()}`, queryJobId: `JOB-${suffix}`, extractedAt: timestampInput(), filtersAndParameters: "", schemaVersion: contract?.version || "1.0.0", sourceRowCount: 1, sourceAmount: 0, currencyBasis: "USD per row" },
      rows: [{ id: `ROW-${suffix}`, sourceTransactionId: "", sourceLineId: "", postingDate: today(), currency: "USD", amount: 0, expenditureType: "GRANT_DELIVERY", outcome: "ACCEPTED", fingerprint: `sha256:${suffix.toLocaleLowerCase()}`, evidence: [] }]
    };
  }
  if (section === "budgets") return {
    code: `AWP-${suffix}`, programmeId, cycleId: state.budgetCycles.find((item) => item.status === "OPEN")?.id || "", planType: "ANNUAL", blockingQaIssueIds: [],
    lines: [{ id: `LINE-${suffix}`, activity: "", costCategory: "", sgpAmount: 0, cofinancingAmount: 0, priorApprovedAmount: 0, actualAmount: 0, explanation: "" }]
  };
  if (section === "qa") {
    const rule = state.qaRules.find((item) => item.active);
    return { code: `QA-${suffix}`, programmeId, ruleId: rule?.id || "", ruleVersion: rule?.version || "", entityType: "country_programme", entityId: programmeId, severity: rule?.severity || "ERROR", evidence: { summary: "" }, dueAt: today() };
  }
  if (section === "transitions") return {
    code: `TRANSITION-${suffix}`, programmeId, ruleSetVersion: "TRANSITION-RULES-1.1", sourceFreshnessConfirmed: false,
    components: COMPONENT_CODES.map((code) => ({ code, value: code === "LATEST_COMPLETION_DATE" ? today() : 0, score: 0, sourceSnapshotId: source }))
  };
  const reconciledSource = state.importRuns.find((item) => item.status === "RECONCILED" && item.snapshot.checksumSha256?.trim())?.id || "";
  const countryReportSources = operations.countryReports
    .filter((report) => report.programmeId === programmeId && countryReportHasOfficialManifest(report) && countryReportCoversPeriod(report, operations, today(), today()))
    .map((report) => ({ countryReportId: report.id }));
  return {
    code: `REPORT-${suffix}`, programmeId, title: "", periodStart: today(), periodEnd: today(), sourceSnapshotIds: reconciledSource ? [reconciledSource] : [], countryReportSources,
    ruleVersions: state.qaRules.filter((item) => item.active).map((item) => `${item.id}@${item.version}`), parameterVersion: "REPORT-PARAMS-1.0",
    blockingQaIssueIds: [], reconciliationSignedOff: false, reconciliationSignOffBy: "", publicationProjectionApproved: false, publicationApprovalBy: ""
  };
}

function asString(value: unknown) {
  return value === undefined || value === null ? "" : String(value);
}

function asNumber(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) ? value : Number(value) || 0;
}

function asObjects<T>(value: unknown) {
  return (Array.isArray(value) ? value : []) as T[];
}

function asStrings(value: unknown) {
  return (Array.isArray(value) ? value : []).map(String);
}

function EditorSection({ title, children }: { title: string; children: ReactNode }) {
  return <fieldset className="gms-editor-section"><legend>{title}</legend>{children}</fieldset>;
}

function ChoiceList({ label, values, options, onChange }: { label: string; values: string[]; options: Array<{ value: string; label: string }>; onChange: (values: string[]) => void }) {
  return <fieldset className="gms-choice-list"><legend>{label}</legend>{options.length ? options.map((option) => <label key={option.value}><input type="checkbox" checked={values.includes(option.value)} onChange={(event) => onChange(event.target.checked ? [...values, option.value] : values.filter((value) => value !== option.value))} /> {option.label}</label>) : <small>No authorized options are currently available.</small>}</fieldset>;
}

export function GmsRecordEditor({ mode, role, section, state, operations, record, busy = false, onCancel, onSubmit }: Props) {
  const config = GMS_WORKSPACE_BY_SECTION[section];
  const [values, setValues] = useState<EditorValues>(() => initialValues(section, state, operations, record));
  const [reason, setReason] = useState("");
  const programmes = operations.programmes.filter((item) => !["Closed", "Superseded"].includes(item.status));
  const documentVersions = operations.documents.flatMap((document) => document.versions.map((version) => ({ value: version.id, label: `${document.documentCode} · ${document.title} · ${version.versionLabel}` })));
  const qaBlockers = state.qaIssues.filter((item) => !["CLOSED", "WAIVED", "INVALIDATED"].includes(item.status));
  const importRuns = state.importRuns;
  const reportingImportRuns = importRuns.filter((run) => run.status === "RECONCILED" && run.snapshot.checksumSha256?.trim());
  const selectedProgrammeId = asString(values.programmeId);
  const reportingCountryReports = operations.countryReports.filter((report) => report.programmeId === selectedProgrammeId
    && countryReportHasOfficialManifest(report)
    && countryReportCoversPeriod(report, operations, asString(values.periodStart), asString(values.periodEnd)));
  const unavailableCountryReports = operations.countryReports.filter((report) => report.programmeId === selectedProgrammeId && !countryReportHasOfficialManifest(report));
  const sourceContract = state.sourceContracts.find((item) => item.code === values.sourceContractCode);
  const update = (name: string, value: unknown) => setValues((current) => ({ ...current, [name]: value }));
  const selectProgramme = (programmeId: string) => setValues((current) => ({
    ...current,
    programmeId,
    ...(section === "reporting" ? {
      countryReportSources: operations.countryReports
        .filter((report) => report.programmeId === programmeId
          && countryReportHasOfficialManifest(report)
          && countryReportCoversPeriod(report, operations, asString(current.periodStart), asString(current.periodEnd)))
        .map((report) => ({ countryReportId: report.id }))
    } : {})
  }));
  const updateNested = (name: string, key: string, value: unknown) => setValues((current) => ({ ...current, [name]: { ...(current[name] as Record<string, unknown>), [key]: value } }));
  const updateArray = <T extends Record<string, unknown>>(name: string, index: number, key: string, value: unknown) => setValues((current) => {
    const rows = [...asObjects<T>(current[name])];
    rows[index] = { ...rows[index], [key]: value };
    return { ...current, [name]: rows };
  });
  const removeArray = (name: string, index: number) => setValues((current) => ({ ...current, [name]: asObjects<Record<string, unknown>>(current[name]).filter((_, rowIndex) => rowIndex !== index) }));
  const addArray = (name: string, value: Record<string, unknown>) => setValues((current) => ({ ...current, [name]: [...asObjects<Record<string, unknown>>(current[name]), value] }));
  const submit = (event: FormEvent) => { event.preventDefault(); void onSubmit(values, reason); };
  const immutableImport = mode === "edit" && section === "imports";
  const selectedEnvelope = state.fundingEnvelopes.find((item) => item.id === values.envelopeId);
  const identityNote = useMemo(() => ["allocations", "imports", "reporting"].includes(section), [section]);

  return <form className="gms-record-editor" data-gms-editor={`${mode}:${section}`} onSubmit={submit}>
    <div className="gms-editor-heading"><div><h3>{mode === "create" ? `Create ${config.recordLabel}` : `Edit ${record?.code}`}</h3><p>Structured fields are validated against the active appointment, canonical parent records and the current workflow state.</p></div><span className="badge">{mode === "create" ? "New governed record" : `Version ${record?.version}`}</span></div>
    <EditorSection title="Record identity and scope">
      <label>Record code<input value={asString(values.code)} onChange={(event) => update("code", event.target.value)} required disabled={immutableImport} /></label>
      <label>Country programme<select value={asString(values.programmeId)} onChange={(event) => selectProgramme(event.target.value)} required disabled={immutableImport || (mode === "edit" && section === "reporting")}>{programmes.map((programme) => <option key={programme.id} value={programme.id}>{programme.code} · {programme.countryName}</option>)}</select></label>
    </EditorSection>

    {section === "allocations" && <>
      <EditorSection title="Allocation decision">
        <label>Funding envelope<select value={asString(values.envelopeId)} onChange={(event) => { const envelope = state.fundingEnvelopes.find((item) => item.id === event.target.value); update("envelopeId", event.target.value); if (envelope) { update("currency", envelope.currency); if (envelope.programmeId) update("programmeId", envelope.programmeId); } }} required>{state.fundingEnvelopes.map((item) => <option key={item.id} value={item.id}>{item.code} · {item.currency} {item.ceiling.toLocaleString()}</option>)}</select></label>
        <label>Event type<select value={asString(values.eventType)} onChange={(event) => update("eventType", event.target.value)}><option>TRANCHE</option><option>AMENDMENT</option><option>TRANSFER</option><option>REVERSAL</option><option>CLOSE_OUT</option></select></label>
        <label>Amount<input type="number" step="0.01" value={asNumber(values.amount)} onChange={(event) => update("amount", Number(event.target.value))} required /></label>
        <label>Currency<input value={asString(values.currency)} readOnly aria-describedby="allocation-currency-help" /><small id="allocation-currency-help">Fixed by {selectedEnvelope?.code || "the selected envelope"}.</small></label>
        <label>Effective date<input type="date" value={asString(values.effectiveDate).slice(0, 10)} onChange={(event) => update("effectiveDate", event.target.value)} required /></label>
        <label>Decision authority<textarea rows={2} value={asString(values.decisionAuthority)} onChange={(event) => update("decisionAuthority", event.target.value)} required /></label>
        <label>Preparer account ID<input value={asString(values.submittedBy)} onChange={(event) => update("submittedBy", event.target.value)} required /></label>
        <ChoiceList label="Authority evidence versions" values={asStrings(values.evidenceVersionIds)} options={documentVersions} onChange={(next) => update("evidenceVersionIds", next)} />
      </EditorSection>
      {["TRANSFER", "REVERSAL"].includes(asString(values.eventType)) && <EditorSection title="Balanced recoding entries">
        {asObjects<AdjustmentEntry>(values.adjustmentEntries).map((entry, index) => <div className="gms-editor-row" key={entry.id || index}>
          <label>Entry ID<input value={entry.id} onChange={(event) => updateArray("adjustmentEntries", index, "id", event.target.value)} required /></label>
          <label>Account<input value={entry.account} onChange={(event) => updateArray("adjustmentEntries", index, "account", event.target.value)} required /></label>
          <label>Debit<input type="number" step="0.01" value={entry.debit} onChange={(event) => updateArray("adjustmentEntries", index, "debit", Number(event.target.value))} /></label>
          <label>Credit<input type="number" step="0.01" value={entry.credit} onChange={(event) => updateArray("adjustmentEntries", index, "credit", Number(event.target.value))} /></label>
          <label>Entry reason<input value={entry.reason} onChange={(event) => updateArray("adjustmentEntries", index, "reason", event.target.value)} required /></label>
          <button type="button" className="icon-button" aria-label={`Remove adjustment entry ${index + 1}`} onClick={() => removeArray("adjustmentEntries", index)}><Trash2 size={16} /></button>
        </div>)}
        <button type="button" className="button button--secondary" onClick={() => addArray("adjustmentEntries", { id: `ADJ-${crypto.randomUUID().slice(0, 6)}`, account: "", debit: 0, credit: 0, reason: "" })}><Plus size={16} /> Add adjustment entry</button>
      </EditorSection>}
    </>}

    {section === "imports" && <>
      <EditorSection title="Immutable source manifest">
        <label>Source contract<select value={asString(values.sourceContractCode)} onChange={(event) => { const contract = state.sourceContracts.find((item) => item.code === event.target.value); update("sourceContractCode", event.target.value); if (contract) { update("contractVersion", contract.version); updateNested("snapshot", "schemaVersion", contract.version); } }} required disabled={immutableImport}>{state.sourceContracts.map((item) => <option key={item.code} value={item.code}>{item.code} · {item.name}</option>)}</select></label>
        <label>Contract version<input value={asString(values.contractVersion)} readOnly /></label>
        <label>Source preparer account ID<input value={asString(values.submittedBy)} onChange={(event) => update("submittedBy", event.target.value)} required /></label>
        {(["checksumSha256", "queryJobId", "extractedAt", "filtersAndParameters", "schemaVersion", "sourceRowCount", "sourceAmount", "currencyBasis"] as const).map((key) => {
          const manifest = values.snapshot as Record<string, unknown>;
          const labels: Record<string, string> = { checksumSha256: "Snapshot checksum (SHA-256)", queryJobId: "Query job ID", extractedAt: "Extracted at", filtersAndParameters: "Filters and parameters", schemaVersion: "Source schema version", sourceRowCount: "Source row count", sourceAmount: "Signed source amount", currencyBasis: "Currency basis" };
          const type = key === "extractedAt" ? "datetime-local" : ["sourceRowCount", "sourceAmount"].includes(key) ? "number" : "text";
          return <label key={key}>{labels[key]}<input type={type} step={key === "sourceAmount" ? "0.01" : undefined} value={asString(manifest?.[key])} onChange={(event) => updateNested("snapshot", key, type === "number" ? Number(event.target.value) : event.target.value)} required disabled={immutableImport} /></label>;
        })}
        {immutableImport && <small>The checksum-bound manifest and raw line identity are immutable after creation. Classification, disposition, evidence and preparer identity remain governed editable controls while the run is open.</small>}
        {sourceContract && <small>Contract {sourceContract.version} requires: {sourceContract.requiredFields.join(", ")}.</small>}
      </EditorSection>
      <EditorSection title="Source rows and dispositions">
        {asObjects<ImportRow>(values.rows).map((row, index) => <div className="gms-editor-row gms-editor-row--source" key={row.id || index}>
          <label>Row ID<input value={row.id} onChange={(event) => updateArray("rows", index, "id", event.target.value)} required disabled={immutableImport} /></label>
          <label>Transaction ID<input value={row.sourceTransactionId || ""} onChange={(event) => updateArray("rows", index, "sourceTransactionId", event.target.value)} required disabled={immutableImport} /></label>
          <label>Distribution line ID<input value={row.sourceLineId || ""} onChange={(event) => updateArray("rows", index, "sourceLineId", event.target.value)} required disabled={immutableImport} /></label>
          <label>Posting date<input type="date" value={row.postingDate || ""} onChange={(event) => updateArray("rows", index, "postingDate", event.target.value)} required disabled={immutableImport} /></label>
          <label>Currency<input value={row.currency || ""} onChange={(event) => updateArray("rows", index, "currency", event.target.value)} required disabled={immutableImport} /></label>
          <label>Signed amount<input type="number" step="0.01" value={row.amount} onChange={(event) => updateArray("rows", index, "amount", Number(event.target.value))} required disabled={immutableImport} /></label>
          <label>Project ID<input value={row.projectId || ""} onChange={(event) => updateArray("rows", index, "projectId", event.target.value)} disabled={immutableImport} /></label>
          <label>Fingerprint<input value={row.fingerprint} onChange={(event) => updateArray("rows", index, "fingerprint", event.target.value)} required disabled={immutableImport} /></label>
          <label>Expenditure classification<select value={row.expenditureType} onChange={(event) => updateArray("rows", index, "expenditureType", event.target.value)}><option>GRANT_DELIVERY</option><option>MANAGEMENT_FEE</option><option>OTHER_IN_SCOPE</option><option>EXCLUDED</option><option>UNKNOWN</option></select></label>
          <label>Disposition<select value={row.outcome} onChange={(event) => updateArray("rows", index, "outcome", event.target.value)}><option>ACCEPTED</option><option>QUARANTINED</option><option>DUPLICATE</option><option>IGNORED</option></select></label>
          <label>Row evidence<input value={asStrings(row.evidence).join(", ")} onChange={(event) => updateArray("rows", index, "evidence", event.target.value.split(",").map((item) => item.trim()).filter(Boolean))} /></label>
          {!immutableImport && <button type="button" className="icon-button" aria-label={`Remove source row ${index + 1}`} onClick={() => removeArray("rows", index)}><Trash2 size={16} /></button>}
        </div>)}
        {!immutableImport && <button type="button" className="button button--secondary" onClick={() => addArray("rows", { id: `ROW-${crypto.randomUUID().slice(0, 6)}`, sourceTransactionId: "", sourceLineId: "", postingDate: today(), currency: "USD", amount: 0, expenditureType: "GRANT_DELIVERY", outcome: "ACCEPTED", fingerprint: `sha256:${crypto.randomUUID()}`, evidence: [] })}><Plus size={16} /> Add source row</button>}
      </EditorSection>
    </>}

    {section === "budgets" && <>
      <EditorSection title="Plan controls">
        <label>Budget cycle<select value={asString(values.cycleId)} onChange={(event) => update("cycleId", event.target.value)} required>{state.budgetCycles.filter((item) => item.status === "OPEN").map((item) => <option key={item.id} value={item.id}>{item.code} · {item.reportingYear}</option>)}</select></label>
        <label>Plan type<select value={asString(values.planType)} onChange={(event) => update("planType", event.target.value)}><option>ANNUAL</option><option>CLOSE_DOWN</option></select></label>
      </EditorSection>
      <EditorSection title="Normalized budget lines">
        {asObjects<AnnualWorkPlanLine>(values.lines).map((line, index) => <div className="gms-editor-row" key={line.id || index}>
          <label>Line ID<input value={line.id} onChange={(event) => updateArray("lines", index, "id", event.target.value)} required /></label>
          <label>Activity<input value={line.activity} onChange={(event) => updateArray("lines", index, "activity", event.target.value)} required /></label>
          <label>Cost category<input value={line.costCategory} onChange={(event) => updateArray("lines", index, "costCategory", event.target.value)} required /></label>
          <label>SGP amount<input type="number" step="0.01" min="0" value={line.sgpAmount} onChange={(event) => updateArray("lines", index, "sgpAmount", Number(event.target.value))} required /></label>
          <label>Co-financing amount<input type="number" step="0.01" min="0" value={line.cofinancingAmount} onChange={(event) => updateArray("lines", index, "cofinancingAmount", Number(event.target.value))} required /></label>
          <label>Prior approved<input type="number" step="0.01" min="0" value={line.priorApprovedAmount} onChange={(event) => updateArray("lines", index, "priorApprovedAmount", Number(event.target.value))} /></label>
          <label>Actual amount<input type="number" step="0.01" min="0" value={line.actualAmount} onChange={(event) => updateArray("lines", index, "actualAmount", Number(event.target.value))} /></label>
          <label>Explanation<textarea rows={2} value={line.explanation} onChange={(event) => updateArray("lines", index, "explanation", event.target.value)} required /></label>
          <button type="button" className="icon-button" aria-label={`Remove budget line ${index + 1}`} onClick={() => removeArray("lines", index)}><Trash2 size={16} /></button>
        </div>)}
        <button type="button" className="button button--secondary" onClick={() => addArray("lines", { id: `LINE-${crypto.randomUUID().slice(0, 6)}`, activity: "", costCategory: "", sgpAmount: 0, cofinancingAmount: 0, priorApprovedAmount: 0, actualAmount: 0, explanation: "" })}><Plus size={16} /> Add budget line</button>
      </EditorSection>
    </>}

    {section === "qa" && <EditorSection title="Versioned issue evidence">
      <label>QA rule<select value={asString(values.ruleId)} onChange={(event) => { const rule = state.qaRules.find((item) => item.id === event.target.value); update("ruleId", event.target.value); if (rule) { update("ruleVersion", rule.version); update("severity", rule.severity); } }} required>{state.qaRules.filter((item) => item.active).map((item) => <option key={item.id} value={item.id}>{item.id} · {item.name}</option>)}</select></label>
      <label>Rule version<input value={asString(values.ruleVersion)} readOnly /></label>
      <label>Affected record type<input value={asString(values.entityType)} onChange={(event) => update("entityType", event.target.value)} required /></label>
      <label>Affected record ID<input value={asString(values.entityId)} onChange={(event) => update("entityId", event.target.value)} required /></label>
      <label>Severity<select value={asString(values.severity)} onChange={(event) => update("severity", event.target.value)}><option>INFO</option><option>WARNING</option><option>ERROR</option><option>BLOCKER</option></select></label>
      <label>Evidence summary<textarea rows={3} value={asString((values.evidence as Record<string, unknown>)?.summary)} onChange={(event) => update("evidence", { summary: event.target.value })} required /></label>
      <label>Due date<input type="date" value={asString(values.dueAt).slice(0, 10)} onChange={(event) => update("dueAt", event.target.value)} /></label>
    </EditorSection>}

    {section === "transitions" && <>
      <EditorSection title="Assessment controls">
        <label>Rule-set version<input value={asString(values.ruleSetVersion)} onChange={(event) => update("ruleSetVersion", event.target.value)} required /></label>
        <label><input type="checkbox" checked={values.sourceFreshnessConfirmed === true} onChange={(event) => update("sourceFreshnessConfirmed", event.target.checked)} /> Source freshness checked against the current contract</label>
      </EditorSection>
      <EditorSection title="Readiness components">
        {asObjects<TransitionComponent>(values.components).map((component, index) => <div className="gms-editor-row" key={component.code}>
          <label>Component<input value={component.code} readOnly /></label>
          <label>Value<input value={asString(component.value)} onChange={(event) => updateArray("components", index, "value", event.target.value)} required /></label>
          <label>Score (0–3)<input type="number" min="0" max="3" step="1" value={component.score ?? ""} onChange={(event) => updateArray("components", index, "score", event.target.value === "" ? null : Number(event.target.value))} required /></label>
          <label>Source snapshot<select value={component.sourceSnapshotId} onChange={(event) => updateArray("components", index, "sourceSnapshotId", event.target.value)} required>{importRuns.map((run) => <option key={run.id} value={run.id}>{run.code} · {run.status}</option>)}</select></label>
        </div>)}
      </EditorSection>
    </>}

    {section === "reporting" && <EditorSection title="Publication inputs and controls">
      <label>Reporting period title<input value={asString(values.title)} onChange={(event) => update("title", event.target.value)} required /></label>
      <label>Period start<input type="date" value={asString(values.periodStart).slice(0, 10)} onChange={(event) => update("periodStart", event.target.value)} required /></label>
      <label>Period end<input type="date" value={asString(values.periodEnd).slice(0, 10)} onChange={(event) => update("periodEnd", event.target.value)} required /></label>
      <ChoiceList label="Reconciled import snapshots" values={asStrings(values.sourceSnapshotIds)} options={reportingImportRuns.map((run) => ({ value: run.id, label: `${run.code} · ${run.status} · ${run.snapshot.checksumSha256}` }))} onChange={(next) => update("sourceSnapshotIds", next)} />
      <ChoiceList
        label="Locked AMR output manifests"
        values={asObjects<ReportingCountryReportSource>(values.countryReportSources).map((source) => source.countryReportId)}
        options={reportingCountryReports.map((report) => ({ value: report.id, label: `${report.code} · ${report.snapshot?.id} · ${report.outputVersions.filter((output) => output.snapshotId === report.snapshot?.id).length} checksummed outputs` }))}
        onChange={(next) => update("countryReportSources", next.map((countryReportId) => ({ countryReportId })))}
      />
      <small>WF-031 sign-off requires one locked, checksummed WF-008 AMR output manifest for every programme and year in this period.</small>
      {unavailableCountryReports.length > 0 && <small>{unavailableCountryReports.map((report) => `${report.code} (${report.status}; lock and generate all four outputs before selection)`).join(" · ")}</small>}
      <label>Rule versions<input value={asStrings(values.ruleVersions).join(", ")} onChange={(event) => update("ruleVersions", event.target.value.split(",").map((item) => item.trim()).filter(Boolean))} required /></label>
      <label>Parameter version<input value={asString(values.parameterVersion)} onChange={(event) => update("parameterVersion", event.target.value)} required /></label>
      <label><input type="checkbox" checked={values.reconciliationSignedOff === true} onChange={(event) => update("reconciliationSignedOff", event.target.checked)} /> Reconciliation sign-off recorded</label>
      <label>Reconciliation sign-off account ID<input value={asString(values.reconciliationSignOffBy)} onChange={(event) => update("reconciliationSignOffBy", event.target.value)} required={values.reconciliationSignedOff === true} /></label>
      <label><input type="checkbox" checked={values.publicationProjectionApproved === true} onChange={(event) => update("publicationProjectionApproved", event.target.checked)} /> Publication and projection approval recorded</label>
      <label>Publication approval account ID<input value={asString(values.publicationApprovalBy)} onChange={(event) => update("publicationApprovalBy", event.target.value)} required={values.publicationProjectionApproved === true} /></label>
    </EditorSection>}

    {["allocations", "budgets", "reporting"].includes(section) && qaBlockers.length > 0 && <ChoiceList label="Blocking QA issues" values={asStrings(values.blockingQaIssueIds)} options={qaBlockers.map((issue) => ({ value: issue.id, label: `${issue.code} · ${issue.severity}` }))} onChange={(next) => update("blockingQaIssueIds", next)} />}

    {identityNote && <div className="boundary-callout"><div><strong>Local identity evidence pending enterprise SSO</strong><p>The preparer/source account ID is explicit, validated and must differ from the current approving account. It records separation-of-duties evidence for local testing; it does not grant authority or bypass the active appointment.</p></div></div>}
    <label>{mode === "create" ? "Creation reason" : "Edit reason"}<textarea rows={3} value={reason} onChange={(event) => setReason(event.target.value)} required /></label>
    <div className="gms-editor-actions"><button type="button" className="button button--secondary" onClick={onCancel} disabled={busy}>Cancel</button><button type="submit" className="button button--primary" disabled={busy}>{busy ? "Validating and saving…" : mode === "create" ? `Create ${config.recordLabel}` : "Save governed edits"}</button></div>
    <small>Active role: {role}. The saved change is versioned and receives a correlated audit event.</small>
  </form>;
}
