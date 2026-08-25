import {
  AlertTriangle, ArrowLeft, ArrowRight, Building2, CalendarClock, CheckCircle2, ClipboardCheck, Database, Download,
  FileCheck2, FileText, GitCompareArrows, History, Link2, LockKeyhole, Plus, RefreshCw, Search, ShieldCheck,
  UserRound, UsersRound
} from "lucide-react";
import { type FormEvent, type KeyboardEvent, type ReactNode, useId, useMemo, useState } from "react";
import type { Role } from "../auth/roles";
import { ActionResultMessage } from "../components/ActionResultMessage";
import { AppLink } from "../components/AppLink";
import { Empty, Loading } from "../components/PagePrimitives";
import { navigateTo } from "../lib/browser/navigation";
import { withDemoRole } from "../routing/demoRoleRouting";
import { useOperationalActions } from "./operationalBackend";
import {
  CORRECTION_TRANSITIONS, OPERATIONAL_PATCH_FIELDS, authorizationContextForState, callReadiness, canAdjustCountryReport, canFreezeCountryReport, canMutateCollection, canPerformMembershipAction, canPublishProgrammeStrategy,
  canTransitionOperationalRecord, correctionSlaState, countryReportCoverageIssues,
  countryReportPreparationMutationIssues,
  documentVersionContentAvailable, effectiveOn, governanceTermIssues, linkedDocuments, operationalSnapshotForRole, organizationDuplicateCandidates, organizationQuality, programmeQuality, programmeReadiness, reportingCycleAssignmentReadiness,
  scopeAllows,
  type ConflictDeclaration, type CorrectionRequest, type CountryProgramme, type CountryReport,
  type OperationalAuditEvent, type OperationalState, type RecordCollection,
  type RecordEnvelope, type ReportingCycle
} from "./operationalData";
import { useOperationalStore, type OperationalActionResult } from "./operationalStore";
import { amrResultSourceLineageIssues, amrResultSourceOptions } from "./amrResultLineage";
import { correctionQueueExportManifest, correctionRecordExportManifest } from "./correctionExports";
import { useWorkflowStore, type WorkflowRecord } from "../workspace/workflowStore";
import { WORKFLOW_DEFINITIONS } from "../workspace/workflowDefinitions";

type ResultState = { tone: "success" | "error"; message: string } | null;
type Tab = { id: string; label: string; content: ReactNode };
const ResultMessage = ActionResultMessage;

function formatDate(value?: string) {
  if (!value) return "Not set";
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(value));
}

function formatDateTime(value?: string) {
  if (!value) return "Not set";
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

function resultFrom(response: OperationalActionResult, success: string): ResultState {
  return response.ok ? { tone: "success", message: success } : { tone: "error", message: response.errors.join(" ") };
}

function wordCount(value: string) {
  return value.trim() ? value.trim().split(/\s+/).length : 0;
}

function splitList(value: string) {
  return [...new Set(value.split(/[\n,;]+/).map((item) => item.trim()).filter(Boolean))];
}

function isoDay() {
  return new Date().toISOString().slice(0, 10);
}

function futureDay(days: number) {
  const value = new Date();
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

function documentVersionOptions(state: OperationalState) {
  return state.documents.flatMap((document) => document.versions.map((version) => ({
    id: version.id,
    label: `${document.documentCode} · ${version.versionLabel}`
  })));
}

function delegationRoleForAppointment(roleCode: string): Exclude<Role, "public" | "platform-admin"> {
  if (roleCode === "PA") return "programme-assistant";
  if (roleCode === "NC") return "national-coordinator";
  if (roleCode === "CPMT") return "cpmt";
  if (roleCode === "TAG_REVIEWER") return "reviewer";
  return "nsc";
}

export function correctionOriginalValue(value: unknown) {
  return typeof value === "string" ? value : JSON.stringify(value);
}

export function editableCorrectionScalarFields(
  collection: keyof typeof OPERATIONAL_PATCH_FIELDS,
  record: Record<string, unknown>
) {
  return OPERATIONAL_PATCH_FIELDS[collection].filter((fieldName) => {
    const type = typeof record[fieldName];
    return type === "string" || type === "number" || type === "boolean";
  });
}

export function editableWorkflowCorrectionFields(record: WorkflowRecord) {
  return Object.keys(record.values).filter((fieldName) => {
    const type = typeof record.values[fieldName];
    return type === "string" || type === "number" || type === "boolean";
  });
}

const DECISION_ROSTER_HEADERS = [
  "record_type", "decision_record_id", "decision_title", "decision_meeting_date", "committee_id", "committee_code",
  "membership_id", "person_id", "display_name", "seat", "representation", "expertise", "voting", "functions",
  "membership_start_date", "membership_end_date", "membership_status_at_decision", "conflict_declaration",
  "conflict_status_at_decision", "conflict_reason", "conflict_evidence_version_id", "recused_at_decision",
  "quorum_eligible", "eligibility_reason", "quorum_outcome", "quorum_numerator", "quorum_denominator",
  "quorum_minimum", "quorum_rule_version", "quorum_rule_basis", "quorum_excluded_person_ids"
] as const;

type HistoricalQuorumRule = {
  version: string;
  minimum: number;
  basis: string;
  source: "frozen-decision" | "legacy-version-match";
};

/**
 * Resolve only reproducible quorum evidence. New decisions carry the complete
 * rule snapshot. A legacy decision may use the live rule solely when its
 * persisted version still matches; a later rule change makes that fallback
 * unsafe and therefore blocks display/export.
 */
export function decisionQuorumRule(
  decision: Pick<WorkflowRecord, "values">,
  liveRule: { version: string; minimum: number; basis: string }
): HistoricalQuorumRule {
  const version = typeof decision.values.quorumRuleVersion === "string"
    ? decision.values.quorumRuleVersion.trim()
    : "";
  const minimumValue = decision.values.quorumRuleMinimum;
  const minimum = typeof minimumValue === "number"
    ? minimumValue
    : typeof minimumValue === "string" && minimumValue.trim() ? Number(minimumValue) : Number.NaN;
  const basis = typeof decision.values.quorumRuleBasis === "string"
    ? decision.values.quorumRuleBasis.trim()
    : "";
  const hasMinimum = Number.isInteger(minimum) && minimum > 0;

  if (version && hasMinimum && basis) {
    return { version, minimum, basis, source: "frozen-decision" };
  }
  if (version && !hasMinimum && !basis && version === liveRule.version) {
    return { ...liveRule, source: "legacy-version-match" };
  }
  if (version && version !== liveRule.version) {
    throw new Error(`Historical quorum evidence is incomplete and rule ${version} no longer matches current rule ${liveRule.version}.`);
  }
  throw new Error("Historical quorum evidence is incomplete. A frozen rule version, minimum and basis are required.");
}

function decisionScopedRoster(state: OperationalState, committeeId: string, decision: WorkflowRecord) {
  const committee = state.committees.find((item) => item.id === committeeId);
  const linkedCommittee = String(decision.values.committeeId || "") === committeeId
    || decision.links.some((link) => link.collection === "committees" && link.id === committeeId);
  const meetingDate = typeof decision.values.meetingDate === "string" ? decision.values.meetingDate.slice(0, 10) : "";
  if (!committee || decision.section !== "decisions" || !linkedCommittee || !/^\d{4}-\d{2}-\d{2}$/.test(meetingDate)) {
    throw new Error("An actual committee-linked decision with a meeting date is required for the roster export.");
  }
  const frozenRule = decisionQuorumRule(decision, committee.quorumRule);
  const decisionAt = `${meetingDate}T23:59:59.999Z`;
  const latestDeclarations = state.conflictDeclarations.filter((item) => (
    item.committeeId === committeeId && item.decisionRecordId === decision.id && item.declaredAt <= decisionAt
  )).sort((left, right) => left.declaredAt.localeCompare(right.declaredAt)).reduce((latest, item) => latest.set(item.personId, item), new Map<string, ConflictDeclaration>());
  const memberships = state.memberships.filter((item) => (
    item.committeeId === committeeId && item.status !== "Draft" && effectiveOn(item.startDate, item.endDate, meetingDate)
  ));
  const members = memberships.map((membership) => {
    const person = state.people.find((item) => item.id === membership.personId);
    const declaration = latestDeclarations.get(membership.personId);
    const disposedBeforeDecision = Boolean(declaration?.resolvedAt && declaration.resolvedAt <= decisionAt);
    const activeAtDecision = Boolean(declaration && !disposedBeforeDecision && (
      declaration.status === "Active" || Boolean(declaration.resolvedAt && declaration.resolvedAt > decisionAt)
    ));
    const recused = Boolean(activeAtDecision && declaration?.declaration === "Recused");
    let eligible = membership.voting && !recused;
    let eligibilityReason = "Eligible: effective voting member; no decision-specific declaration recorded.";
    if (!membership.voting) {
      eligible = false;
      eligibilityReason = "Excluded: membership was non-voting on the selected decision date.";
    } else if (recused) {
      eligibilityReason = "Excluded: member was recused for the selected decision.";
    } else if (activeAtDecision && declaration?.declaration === "Potential conflict") {
      eligibilityReason = "Eligible: potential conflict declared, but the member was not recused.";
    } else if (activeAtDecision && declaration?.declaration === "No conflict") {
      eligibilityReason = "Eligible: no conflict declared for the selected decision.";
    } else if (declaration && !activeAtDecision) {
      eligibilityReason = `Eligible: the ${declaration.declaration.toLowerCase()} declaration was ${declaration.status.toLowerCase()} before the selected decision.`;
    }
    return {
      membership, person, declaration, activeAtDecision, recused, eligible, eligibilityReason,
      conflictStatus: declaration ? (activeAtDecision ? "Active" : declaration.status) : "Not declared"
    };
  });
  const votingMembers = members.filter((item) => item.membership.voting);
  const eligibleMembers = votingMembers.filter((item) => item.eligible);
  const excludedPersonIds = votingMembers.filter((item) => !item.eligible).map((item) => item.membership.personId);
  return {
    committee, decision, meetingDate, members,
    quorum: {
      met: eligibleMembers.length >= frozenRule.minimum,
      numerator: eligibleMembers.length,
      denominator: votingMembers.length,
      minimum: frozenRule.minimum,
      exclusions: excludedPersonIds,
      ruleVersion: frozenRule.version,
      ruleBasis: frozenRule.basis,
      evidenceSource: frozenRule.source
    }
  };
}

function csvCell(value: unknown) {
  return `"${String(value ?? "").replaceAll('"', '""')}"`;
}

export function decisionScopedRosterCsv(state: OperationalState, committeeId: string, decision: WorkflowRecord) {
  const roster = decisionScopedRoster(state, committeeId, decision);
  const memberRows = roster.members.length ? roster.members : [undefined];
  const rows = memberRows.map((item) => {
    const membership = item?.membership;
    const declaration = item?.declaration;
    const values: Record<(typeof DECISION_ROSTER_HEADERS)[number], unknown> = {
      record_type: item ? "member" : "quorum-summary",
      decision_record_id: roster.decision.id,
      decision_title: roster.decision.title,
      decision_meeting_date: roster.meetingDate,
      committee_id: roster.committee.id,
      committee_code: roster.committee.code,
      membership_id: membership?.id || "",
      person_id: membership?.personId || "",
      display_name: item?.person?.preferredName || membership?.personId || "",
      seat: membership?.seat || "",
      representation: membership?.representation || "",
      expertise: membership?.expertise.join("|") || "",
      voting: membership ? membership.voting : "",
      functions: membership?.functions.join("|") || "",
      membership_start_date: membership?.startDate || "",
      membership_end_date: membership?.endDate || "",
      membership_status_at_decision: membership ? "Effective" : "No effective member",
      conflict_declaration: declaration?.declaration || "Not declared",
      conflict_status_at_decision: item?.conflictStatus || "Not declared",
      conflict_reason: declaration?.reason || "",
      conflict_evidence_version_id: declaration?.evidenceVersionId || "",
      recused_at_decision: item ? item.recused : false,
      quorum_eligible: item ? item.eligible : false,
      eligibility_reason: item?.eligibilityReason || "No effective membership existed on the selected decision date.",
      quorum_outcome: roster.quorum.met ? "Met" : "Not met",
      quorum_numerator: roster.quorum.numerator,
      quorum_denominator: roster.quorum.denominator,
      quorum_minimum: roster.quorum.minimum,
      quorum_rule_version: roster.quorum.ruleVersion,
      quorum_rule_basis: roster.quorum.ruleBasis,
      quorum_excluded_person_ids: roster.quorum.exclusions.join("|")
    };
    return DECISION_ROSTER_HEADERS.map((header) => csvCell(values[header])).join(",");
  });
  return [DECISION_ROSTER_HEADERS.map(csvCell).join(","), ...rows].join("\n");
}

function useUrlFilter(name: string, fallback = "all") {
  const [value, setValue] = useState(() => new URLSearchParams(window.location.search).get(name) || fallback);
  const update = (next: string) => {
    setValue(next);
    const url = new URL(window.location.href);
    if (!next || next === fallback) url.searchParams.delete(name); else url.searchParams.set(name, next);
    window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
  };
  return [value, update] as const;
}

function downloadText(fileName: string, mimeType: string, content: string) {
  const href = URL.createObjectURL(new Blob([content], { type: mimeType }));
  const anchor = document.createElement("a"); anchor.href = href; anchor.download = fileName; anchor.click(); URL.revokeObjectURL(href);
}

function useScopedOperations(role: Role) {
  const state = useOperationalStore();
  return useMemo(() => operationalSnapshotForRole(state, role), [
    role, state.programmes, state.calls, state.organizations, state.organizationRelationships, state.people, state.appointments, state.delegations, state.committees, state.memberships, state.conflictDeclarations,
    state.reportingCycles, state.countryReports, state.corrections, state.documents, state.templates, state.recordLinks, state.organizationMergeManifests, state.auditEvents
  ]);
}

function OperationalSyncNotice() {
  const sync = useOperationalStore((state) => state.syncState);
  if (sync.status === "idle" || sync.status === "loading") return <Loading label={sync.message} />;
  if (sync.status === "error") return <ActionResultMessage result={{ tone: "error", message: sync.message }} />;
  return <div className={`boundary-callout${sync.status === "connected" ? " boundary-callout--success" : ""}`} data-operational-sync-state={sync.status} role="status">
    <Database aria-hidden="true" /><div><strong>{sync.status === "connected" ? "Backend persistence active" : sync.status === "conflict" ? "Draft reconciliation required" : "Persisted local fallback active"}</strong><p>{sync.message}{sync.lastSyncedAt ? ` Last synchronized ${formatDateTime(sync.lastSyncedAt)}.` : ""}</p></div>
  </div>;
}

function CorrectionWorkflowContract({ role, correction }: { role: Role; correction?: CorrectionRequest }) {
  return <div className="boundary-callout" data-operations-workflow-contract="WF-012"><ShieldCheck /><div><strong>WF-012 · governed correction and reconciliation</strong><p>{role === "cpmt" ? "CPMT triages evidence and provides independent authorization; platform administration applies protected changes and reconciles affected sources." : "Actions are limited by the active appointment, separation of duties and current state."}{correction ? ` This case is ${correction.status}; ${correction.approvals.length} of ${correction.minimumApprovals || 1} approval(s) are recorded.` : " The queue hands accepted cases from request through evidence, approval, atomic application and reconciliation."} Every transition validates scope and version, persists an audit event and is represented in the evidence export.</p></div></div>;
}

function recordHref(collection: string, id: string, role: Role) {
  const governedAdminSection = role === "platform-admin" && ["organizations", "corrections"].includes(collection)
    ? `/platform-admin/data/${collection}`
    : null;
  const section = governedAdminSection || (collection === "reportingCycles" ? "/platform-admin/reporting-cycles" : `/workspace/${collection}`);
  return withDemoRole(`${section}/${encodeURIComponent(id)}`, role);
}

function Header({ collection, record, title, intro, role }: { collection: string; record: RecordEnvelope; title: string; intro: string; role: Role }) {
  const listPath = role === "platform-admin" && ["organizations", "corrections"].includes(collection)
    ? `/platform-admin/data/${collection}`
    : collection === "reportingCycles" || (collection === "amr" && role === "platform-admin") ? "/platform-admin/reporting-cycles" : `/workspace/${collection}`;
  return <>
    <AppLink href={withDemoRole(listPath, role)} className="workflow-return"><ArrowLeft /> Return to {collection.replaceAll(/([A-Z])/g, " $1").toLowerCase()}</AppLink>
    <div className="workflow-detail-heading operations-detail-heading">
      <div><span className="workflow-record-id">{record.code} · immutable ID {record.id}</span><h2>{title}</h2><p>{intro}</p></div>
      <div className="operations-record-badges"><span className="workflow-stage-badge">{record.status}</span><span className="badge">v{record.version}</span></div>
    </div>
    <div className="operations-scope-strip">
      <span><strong>Scope</strong>{[record.scope.countryCode, record.scope.programmeId, record.scope.agencyId].filter(Boolean).join(" · ") || "Global"}</span>
      <span><strong>Source</strong>{record.source.system} · {record.source.authority}</span>
      <span><strong>Last updated</strong>{formatDateTime(record.updatedAt)} by {record.updatedBy}</span>
    </div>
  </>;
}

function Tabs({ tabs, initial = "overview" }: { tabs: Tab[]; initial?: string }) {
  const tabSetId = useId().replaceAll(":", "");
  const requested = new URLSearchParams(window.location.search).get("tab") || initial;
  const [active, setActive] = useState(tabs.some((item) => item.id === requested) ? requested : tabs[0]?.id || initial);
  const selected = tabs.find((item) => item.id === active) || tabs[0];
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
  return <div className="operations-tabs-shell">
    <div className="operations-tabs" role="tablist" aria-label="Record sections">
      {tabs.map((tab, index) => <button id={`${tabSetId}-tab-${tab.id}`} aria-controls={`${tabSetId}-panel`} tabIndex={active === tab.id ? 0 : -1} key={tab.id} role="tab" type="button" aria-selected={active === tab.id} className={active === tab.id ? "active" : ""} onKeyDown={(event) => navigateTabs(event, index)} onClick={() => selectTab(tab.id)}>{tab.label}</button>)}
    </div>
    <section id={`${tabSetId}-panel`} aria-labelledby={`${tabSetId}-tab-${selected?.id}`} className="operations-tab-panel" role="tabpanel">{selected?.content}</section>
  </div>;
}

function KeyValues({ rows }: { rows: Array<[string, ReactNode]> }) {
  return <dl className="operations-definition-list">{rows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value || "Not recorded"}</dd></div>)}</dl>;
}

function AuditHistory({ events, collection, id }: { events: OperationalAuditEvent[]; collection: RecordCollection | "workflowRecords"; id: string }) {
  const relevant = events.filter((event) => event.targetCollection === collection && event.targetId === id);
  return <section className="workflow-panel"><div className="workflow-panel-head"><div><History /><span><h3>Immutable history</h3><p>Authority, scope, reason, correlation and version are retained for every governed change.</p></span></div></div>
    {relevant.length ? <ol className="workflow-history">{[...relevant].reverse().map((event) => <li key={event.id}><i /><span><strong>{event.action}</strong><small>{event.actorRole} · {formatDateTime(event.at)} · v{event.beforeVersion || 0}→v{event.afterVersion || 1}<br />{event.reason} · {event.correlationId}</small></span></li>)}</ol> : <p className="workflow-empty-note">No post-migration changes have been recorded. Creation provenance remains available in the source strip.</p>}
  </section>;
}

export function LinkedDocumentsPanel({ role, state, hostCollection, hostId }: { role: Role; state: OperationalState; hostCollection: RecordCollection | "workflowRecords"; hostId: string }) {
  const accountRole = role;
  const records = linkedDocuments(state, hostCollection, hostId);
  const actions = useOperationalActions();
  const [documentId, setDocumentId] = useState(state.documents[0]?.id || "");
  const [file, setFile] = useState<File | null>(null);
  const [versionLabel, setVersionLabel] = useState("");
  const [purpose, setPurpose] = useState("");
  const [result, setResult] = useState<ResultState>(null);
  const uploadAndLink = async (event: FormEvent) => {
    event.preventDefault();
    const document = state.documents.find((item) => item.id === documentId);
    if (!document || !file) return setResult({ tone: "error", message: "Select a document record and file." });
    const upload = await actions.uploadDocumentVersion(accountRole, document.id, document.version, file, versionLabel || `v${document.versions.length + 1}.0`, purpose || "Governed evidence version uploaded");
    if (!upload.ok || !upload.value) return setResult(resultFrom(upload, "Document uploaded."));
    const link = await actions.createRecord(accountRole, "recordLinks", {
      status: "Active", documentVersionId: upload.value, hostCollection, hostId, purpose: purpose || "Governed evidence",
      scope: document.scope
    });
    setResult(resultFrom(link, "Immutable document version uploaded and linked."));
    if (link.ok) { setFile(null); setVersionLabel(""); setPurpose(""); }
  };
  const download = async (documentIdValue: string, versionId: string, fileName: string) => setResult(resultFrom(
    await actions.downloadDocumentVersion(accountRole, documentIdValue, versionId, fileName),
    "Governed document download started."
  ));
  return <section className="workflow-panel linked-documents-panel"><div className="workflow-panel-head"><div><FileCheck2 /><span><h3>Governed documents and evidence</h3><p>Links always cite one immutable file version, not a mutable latest file.</p></span></div><span className="badge">{records.length} linked</span></div>
    {records.length ? <div className="operations-document-list">{records.map(({ link, document, version }) => {
      const citedContentAvailable = documentVersionContentAvailable(version);
      return <article key={link.id}>
        <FileText /><div><strong>{document.documentCode} · {document.title}</strong><p>{link.purpose}</p><small>Cited {version.versionLabel} · {version.fileName} · {version.checksum}{!citedContentAvailable && <><span aria-hidden="true"> · </span><span>Metadata only; external file content is not loaded.</span></>}</small><details className="operations-document-versions"><summary>Retained version history · {document.versions.length}</summary>{[...document.versions].reverse().map((retained) => {
          const contentAvailable = documentVersionContentAvailable(retained);
          return <div key={retained.id}><span><strong>{retained.versionLabel}</strong><small>{retained.fileName} · {retained.supersedesId ? `supersedes ${retained.supersedesId}` : "first retained version"}{!contentAvailable && <><span aria-hidden="true"> · </span><span>Metadata only</span></>}</small></span><button className="button button--secondary" type="button" disabled={!contentAvailable} title={contentAvailable ? `Download ${retained.fileName}` : "External file content is not loaded in this demonstration environment."} onClick={() => download(document.id, retained.id, retained.fileName)}><Download /> {contentAvailable ? "Download version" : "File not loaded"}</button></div>;
        })}</details></div>
        <div><span className={`workflow-stage-badge${document.retentionState === "Active" ? " workflow-stage-badge--complete" : ""}`}>{document.classification}</span><button className="button button--secondary" type="button" disabled={!citedContentAvailable} title={citedContentAvailable ? `Download ${version.fileName}` : "External file content is not loaded in this demonstration environment."} onClick={() => download(document.id, version.id, version.fileName)}><Download /> {citedContentAvailable ? "Download cited version" : "File not loaded"}</button></div>
      </article>;
    })}</div> : <Empty title="No linked versions" body="Add or link a governed document version before completing an evidence-dependent transition." />}
    {canMutateCollection(accountRole, "documents") && <form className="workflow-note-form" onSubmit={uploadAndLink}><h4>Upload and link immutable version</h4><label>Document record<select value={documentId} onChange={(event) => setDocumentId(event.target.value)}>{state.documents.map((document) => <option value={document.id} key={document.id}>{document.documentCode} · {document.title}</option>)}</select></label><label>Version label<input required value={versionLabel} onChange={(event) => setVersionLabel(event.target.value)} placeholder="e.g. 2.1 signed" /></label><label>Purpose<input required value={purpose} onChange={(event) => setPurpose(event.target.value)} placeholder="Evidence purpose on this record" /></label><label>File<input required type="file" onChange={(event) => setFile(event.target.files?.[0] || null)} /></label><button className="button button--primary" type="submit"><Plus /> Upload and link</button><small>The file content is checksum-verified and every link cites this exact version.</small></form>}
    <ResultMessage result={result} />
  </section>;
}

function DirectoryHeader({ title, intro, canCreate, onCreate }: { title: string; intro: string; canCreate: boolean; onCreate?: () => void }) {
  return <div className="workspace-section-head workflow-queue-head"><div><h2>{title}</h2><p>{intro}</p></div>{canCreate && onCreate && <button className="button button--primary" type="button" onClick={onCreate}><Plus /> Create</button>}</div>;
}

function DirectoryFilters({ query, setQuery, status, setStatus, statuses, label }: { query: string; setQuery: (value: string) => void; status: string; setStatus: (value: string) => void; statuses: string[]; label: string }) {
  return <div className="workflow-filters"><label className="search-field"><Search /><span className="sr-only">Search {label}</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={`Search ${label}`} /></label>
    <label><span className="sr-only">Filter by status</span><select value={status} onChange={(event) => setStatus(event.target.value)}><option value="all">All statuses</option>{statuses.map((item) => <option key={item}>{item}</option>)}</select></label></div>;
}

export function OrganizationDirectory({ role, organizationId }: { role: Role; organizationId?: string }) {
  const state = useScopedOperations(role);
  return organizationId
    ? <OrganizationDetail role={role} state={state} organizationId={organizationId} />
    : <OrganizationDirectoryList role={role} state={state} />;
}

function OrganizationDirectoryList({ role, state }: { role: Role; state: OperationalState }) {
  const [query, setQuery] = useUrlFilter("q", "");
  const [status, setStatus] = useUrlFilter("status");
  const [country, setCountry] = useUrlFilter("country");
  const [type, setType] = useUrlFilter("type");
  const [relationship, setRelationship] = useUrlFilter("relationship");
  const [eligibility, setEligibility] = useUrlFilter("eligibility");
  const [activeGrant, setActiveGrant] = useUrlFilter("activeGrant");
  const [focalArea, setFocalArea] = useUrlFilter("focalArea");
  const [duplicateFlag, setDuplicateFlag] = useUrlFilter("duplicate");
  const [updatedFrom, setUpdatedFrom] = useUrlFilter("updatedFrom", "");
  const [updatedTo, setUpdatedTo] = useUrlFilter("updatedTo", "");
  const [pageIndex, setPageIndex] = useState(0);
  const [result, setResult] = useState<ResultState>(null);
  const [showCreate, setShowCreate] = useState(false);
  const defaultCountry = authorizationContextForState(state, role).countryCodes.find((item) => item !== "*") || "";
  const [draft, setDraft] = useState({
    legalName: "", displayName: "", typeCode: "CBO", registrationCountry: defaultCountry,
    registrationId: "", generalEmail: "", address: ""
  });
  const actions = useOperationalActions();
  const duplicates = organizationDuplicateCandidates(state.organizations);
  const visible = state.organizations.filter((item) => {
    const duplicate = duplicates.some((candidate) => candidate.organizationIds.includes(item.id));
    const programme = state.programmes.find((candidate) => candidate.id === item.scope.programmeId);
    const relationships = state.organizationRelationships.filter((candidate) => candidate.organizationId === item.id || candidate.relatedOrganizationId === item.id);
    const latestEligibility = item.eligibility.at(-1)?.status || "Not assessed";
    return (status === "all" || item.status === status)
      && (country === "all" || item.registrationCountry === country)
      && (type === "all" || item.typeCode === type)
      && (relationship === "all" || relationships.some((candidate) => candidate.role === relationship))
      && (eligibility === "all" || latestEligibility === eligibility)
      && (activeGrant === "all" || (activeGrant === "yes") === (item.status === "Active grantee"))
      && (focalArea === "all" || programme?.strategy.focalAreas.includes(focalArea))
      && (duplicateFlag === "all" || (duplicateFlag === "yes") === duplicate)
      && (!updatedFrom || item.updatedAt >= `${updatedFrom}T00:00:00.000Z`)
      && (!updatedTo || item.updatedAt <= `${updatedTo}T23:59:59.999Z`)
      && [item.code, item.legalName, item.displayName, ...item.aliases, item.registrationId || ""].join(" ").toLowerCase().includes(query.toLowerCase());
  });
  const pageSize = 25;
  const pageCount = Math.max(1, Math.ceil(visible.length / pageSize));
  const activePage = Math.min(pageIndex, pageCount - 1);
  const pageRecords = visible.slice(activePage * pageSize, (activePage + 1) * pageSize);
  const exportOrganizations = () => downloadText("organization-directory.csv", "text/csv", [
    `# generated=${new Date().toISOString()}; role=${role}; query=${JSON.stringify(query)}; status=${status}; country=${country}; type=${type}; relationship=${relationship}; eligibility=${eligibility}; activeGrant=${activeGrant}; focalArea=${focalArea}; duplicate=${duplicateFlag}; updatedFrom=${updatedFrom || "none"}; updatedTo=${updatedTo || "none"}; count=${visible.length}`,
    "canonical_id,code,legal_name,display_name,type,status,country,eligibility,last_updated,source_date",
    ...visible.map((item) => [item.id, item.code, item.legalName, item.displayName, item.typeCode, item.status, item.registrationCountry, item.eligibility.at(-1)?.status || "Not assessed", item.updatedAt, item.source.observedAt].map((value) => JSON.stringify(value)).join(","))
  ].join("\n"));
  const create = async (event: FormEvent) => {
    event.preventDefault();
    const response = await actions.createRecord(role, "organizations", {
      status: "Prospect", legalName: draft.legalName.trim(), displayName: draft.displayName.trim(), localNames: [], aliases: [], typeCode: draft.typeCode,
      registrationCountry: draft.registrationCountry, registrationId: draft.registrationId.trim() || undefined,
      operatingGeographies: draft.registrationCountry ? [draft.registrationCountry] : [], address: draft.address.trim(), addresses: [], websites: [],
      generalEmail: draft.generalEmail.trim() || undefined, contactLinks: [], eligibility: [], legacyIds: [], identityProvenance: {}, statusHistory: [],
      bankReadiness: { status: "Not assessed" }, scope: { countryCode: draft.registrationCountry }
    });
    if (response.ok && response.value) navigateTo(recordHref("organizations", response.value, role));
    else setResult(resultFrom(response, "Organization created."));
  };
  return <div className="operational-workflow operations-directory" data-operations-page="organizations">
    <DirectoryHeader title="Organization and Grantee Directory" intro="Canonical applicants, grantees, intermediaries and community partners with eligibility, relationships, provenance and duplicate controls." canCreate={canMutateCollection(role, "organizations", "create")} onCreate={() => setShowCreate((value) => !value)} />
    <div className="workspace-summary"><div><span>Organizations in scope</span><strong>{state.organizations.length}</strong></div><div><span>Active grantees</span><strong>{state.organizations.filter((item) => item.status === "Active grantee").length}</strong></div><div><span>Eligibility current</span><strong>{state.organizations.filter((item) => item.eligibility.some((decision) => decision.status === "Eligible")).length}</strong></div><div><span>Duplicate candidates</span><strong>{duplicates.length}</strong></div></div>
    {showCreate && <form className="workflow-note-form operations-create-form" onSubmit={create} aria-label="Create organization">
      <h3>Create canonical organization</h3><p>Start with legal identity. Eligibility, contacts, evidence and relationships are completed on the governed record.</p>
      <div className="workflow-form-grid"><label>Legal name<input required value={draft.legalName} onChange={(event) => setDraft((value) => ({ ...value, legalName: event.target.value }))} /></label><label>Display name<input required value={draft.displayName} onChange={(event) => setDraft((value) => ({ ...value, displayName: event.target.value }))} /></label><label>Organization type<select value={draft.typeCode} onChange={(event) => setDraft((value) => ({ ...value, typeCode: event.target.value }))}>{["CBO", "NGO", "Indigenous peoples organization", "Academic", "Public institution", "Other"].map((item) => <option key={item}>{item}</option>)}</select></label><label>Registration country<input required minLength={3} maxLength={3} value={draft.registrationCountry} onChange={(event) => setDraft((value) => ({ ...value, registrationCountry: event.target.value.toUpperCase() }))} /></label><label>Registration ID<input value={draft.registrationId} onChange={(event) => setDraft((value) => ({ ...value, registrationId: event.target.value }))} /></label><label>General email<input type="email" value={draft.generalEmail} onChange={(event) => setDraft((value) => ({ ...value, generalEmail: event.target.value }))} /></label></div>
      <label>Registered address<textarea rows={2} value={draft.address} onChange={(event) => setDraft((value) => ({ ...value, address: event.target.value }))} /></label>
      <div className="operations-action-bar"><button className="button button--primary" type="submit">Create organization record</button><button className="button button--secondary" type="button" onClick={() => setShowCreate(false)}>Cancel</button></div>
    </form>}
    <div className="workflow-filters workflow-filters--wrap" aria-label="Organization directory filters">
      <label className="search-field"><Search /><span className="sr-only">Search organizations, aliases and identifiers</span><input value={query} onChange={(event) => { setQuery(event.target.value); setPageIndex(0); }} placeholder="Search organizations, aliases and identifiers" /></label>
      <label>Status<select value={status} onChange={(event) => { setStatus(event.target.value); setPageIndex(0); }}><option value="all">All statuses</option>{[...new Set(state.organizations.map((item) => item.status))].map((item) => <option key={item}>{item}</option>)}</select></label>
      <label>Country<select value={country} onChange={(event) => { setCountry(event.target.value); setPageIndex(0); }}><option value="all">All countries</option>{[...new Set(state.organizations.map((item) => item.registrationCountry))].map((item) => <option key={item}>{item}</option>)}</select></label>
      <label>Organization type<select value={type} onChange={(event) => { setType(event.target.value); setPageIndex(0); }}><option value="all">All types</option>{[...new Set(state.organizations.map((item) => item.typeCode))].map((item) => <option key={item}>{item}</option>)}</select></label>
      <label>Relationship<select value={relationship} onChange={(event) => { setRelationship(event.target.value); setPageIndex(0); }}><option value="all">All relationships</option>{[...new Set(state.organizationRelationships.map((item) => item.role))].map((item) => <option key={item}>{item}</option>)}</select></label>
      <label>Eligibility<select value={eligibility} onChange={(event) => { setEligibility(event.target.value); setPageIndex(0); }}><option value="all">All eligibility states</option>{[...new Set(state.organizations.map((item) => item.eligibility.at(-1)?.status || "Not assessed"))].map((item) => <option key={item}>{item}</option>)}</select></label>
      <label>Active grant<select value={activeGrant} onChange={(event) => { setActiveGrant(event.target.value); setPageIndex(0); }}><option value="all">Any grant relationship</option><option value="yes">Has active grant</option><option value="no">No active grant</option></select></label>
      <label>Focal area<select value={focalArea} onChange={(event) => { setFocalArea(event.target.value); setPageIndex(0); }}><option value="all">All focal areas</option>{[...new Set(state.programmes.flatMap((item) => item.strategy.focalAreas))].map((item) => <option key={item}>{item}</option>)}</select></label>
      <label>Duplicate flag<select value={duplicateFlag} onChange={(event) => { setDuplicateFlag(event.target.value); setPageIndex(0); }}><option value="all">Any duplicate status</option><option value="yes">Possible duplicate</option><option value="no">No duplicate flag</option></select></label>
      <label>Updated from<input type="date" value={updatedFrom} onChange={(event) => { setUpdatedFrom(event.target.value); setPageIndex(0); }} /></label>
      <label>Updated to<input type="date" value={updatedTo} onChange={(event) => { setUpdatedTo(event.target.value); setPageIndex(0); }} /></label>
    </div>
    <div className="operations-action-bar"><button type="button" className="button button--secondary" onClick={exportOrganizations}><Download /> Export applied view</button></div>
    <ResultMessage result={result} />
    {visible.length ? <><div className="workflow-record-list operations-record-list">{pageRecords.map((item) => {
      const duplicate = duplicates.some((candidate) => candidate.organizationIds.includes(item.id));
      const eligibility = item.eligibility.at(-1)?.status || "Not assessed";
      return <AppLink href={recordHref("organizations", item.id, role)} key={item.id}><span className="workflow-record-id">{item.code}</span><span><strong>{item.displayName}</strong><small>{item.legalName} · {item.typeCode} · {item.registrationCountry}</small></span><span className="workflow-stage-badge">{item.status}</span><span className="workflow-record-updated">{eligibility}{duplicate ? " · Possible duplicate" : ""}</span><ArrowRight /></AppLink>;
    })}</div><nav className="operations-pagination" aria-label="Organization directory pages"><button className="button button--secondary" type="button" disabled={activePage === 0} onClick={() => setPageIndex((value) => Math.max(0, value - 1))}>Previous</button><span>Page {activePage + 1} of {pageCount} · {visible.length} records</span><button className="button button--secondary" type="button" disabled={activePage + 1 >= pageCount} onClick={() => setPageIndex((value) => Math.min(pageCount - 1, value + 1))}>Next</button></nav></> : <Empty title="No matching organizations" body="Clear the filters or create a country-scoped organization record." />}
    <div className="boundary-callout"><ShieldCheck /><div><strong>Sensitive financial boundary</strong><p>The directory stores only bank-readiness verification status and its evidence reference. Account numbers, routing details and credentials are rejected.</p></div></div>
  </div>;
}

function OrganizationDetail({ role, state, organizationId }: { role: Role; state: OperationalState; organizationId: string }) {
  const organization = state.organizations.find((item) => item.id === organizationId);
  const workflowRecords = useWorkflowStore((snapshot) => snapshot.records);
  const [result, setResult] = useState<ResultState>(null);
  const [eligibilityStatus, setEligibilityStatus] = useState("Eligible");
  const [eligibilityReason, setEligibilityReason] = useState("");
  const [eligibilityEvidence, setEligibilityEvidence] = useState("");
  const [mergeTarget, setMergeTarget] = useState("");
  const [identityReason, setIdentityReason] = useState("");
  const [identityDraft, setIdentityDraft] = useState({
    legalName: organization?.legalName || "", displayName: organization?.displayName || "", typeCode: organization?.typeCode || "CBO",
    localNames: organization?.localNames.join(", ") || "", aliases: organization?.aliases.join(", ") || "",
    registrationId: organization?.registrationId || "", establishmentDate: organization?.establishmentDate || "",
    registrationCountry: organization?.registrationCountry || "", operatingGeographies: organization?.operatingGeographies.join(", ") || ""
  });
  const [contactReason, setContactReason] = useState("");
  const [contactDraft, setContactDraft] = useState({
    websites: organization?.websites.join(", ") || "", generalEmail: organization?.generalEmail || "",
    primaryContactPersonId: organization?.primaryContactPersonId || ""
  });
  const [addressDraft, setAddressDraft] = useState({
    type: "Operating", line1: "", locality: "", administrativeArea: "", postalCode: "",
    countryCode: organization?.registrationCountry || "", startDate: isoDay(), source: "SGP workspace"
  });
  const [contactLinkDraft, setContactLinkDraft] = useState({ personId: "", function: "Primary contact", startDate: isoDay(), primary: false, source: "SGP workspace" });
  const [relationshipDraft, setRelationshipDraft] = useState({
    relatedOrganizationId: "", role: "Direct grantee", effectiveFrom: isoDay(), effectiveTo: "", evidenceVersionId: ""
  });
  const actions = useOperationalActions();
  if (!organization) return <Empty title="Organization unavailable" body="This record does not exist or is outside the active assignment." />;
  const canMaintain = canMutateCollection(role, "organizations", "update");
  const evidenceOptions = documentVersionOptions(state);
  const contacts = state.people.filter((person) => person.id === organization.primaryContactPersonId || person.affiliations.some((item) => item.organizationId === organization.id));
  const relationships = state.organizationRelationships.filter((item) => item.organizationId === organization.id || item.relatedOrganizationId === organization.id);
  const duplicates = organizationDuplicateCandidates(state.organizations).filter((candidate) => candidate.organizationIds.includes(organization.id));
  const mergeManifests = state.organizationMergeManifests.filter((item) => item.survivorId === organization.id || item.duplicateId === organization.id);
  const qualityIssues = organizationQuality(state, organization.id);
  const directlyLinked = workflowRecords.filter((item) => item.links.some((link) => link.collection === "organizations" && link.id === organization.id));
  const directlyLinkedIds = new Set(directlyLinked.map((item) => item.id));
  const linkedLifecycle = workflowRecords.filter((item) => directlyLinkedIds.has(item.id) || item.links.some((link) => link.collection === "workflowRecords" && directlyLinkedIds.has(link.id)));
  const linkedReports = state.countryReports.filter((report) => report.sourceProjects.some((source) => linkedLifecycle.some((item) => item.id === source.projectId)));
  const linkedCorrections = state.corrections.filter((correction) => linkedLifecycle.some((item) => item.id === correction.targetId));
  const saveStatus = async (status: string) => setResult(resultFrom(await actions.updateRecord(role, "organizations", organization.id, organization.version, { status }, `Organization status changed to ${status}`), "Organization status updated."));
  const saveIdentity = async (event: FormEvent) => {
    event.preventDefault();
    const response = await actions.updateRecord(role, "organizations", organization.id, organization.version, {
      legalName: identityDraft.legalName.trim(), displayName: identityDraft.displayName.trim(), typeCode: identityDraft.typeCode,
      localNames: splitList(identityDraft.localNames), aliases: splitList(identityDraft.aliases), registrationId: identityDraft.registrationId.trim(),
      establishmentDate: identityDraft.establishmentDate, registrationCountry: identityDraft.registrationCountry.trim().toUpperCase(),
      operatingGeographies: splitList(identityDraft.operatingGeographies)
    }, identityReason.trim());
    setResult(resultFrom(response, "Canonical organization identity and aliases saved as a new audited version."));
    if (response.ok) setIdentityReason("");
  };
  const saveContactProfile = async (event: FormEvent) => {
    event.preventDefault();
    const primaryContactLinkId = organization.contactLinks.find((link) => !link.endDate && link.personId === contactDraft.primaryContactPersonId)?.id;
    const response = await actions.updateRecord(role, "organizations", organization.id, organization.version, {
      websites: splitList(contactDraft.websites), generalEmail: contactDraft.generalEmail.trim(),
      primaryContactPersonId: primaryContactLinkId ? contactDraft.primaryContactPersonId : "",
      contactLinks: organization.contactLinks.map((link) => ({ ...link, primary: !link.endDate && link.id === primaryContactLinkId }))
    }, contactReason.trim());
    setResult(resultFrom(response, "Organization contact channels saved as a new audited version."));
    if (response.ok) setContactReason("");
  };
  const addAddress = async (event: FormEvent) => {
    event.preventDefault();
    const address = {
      id: `ADR-${crypto.randomUUID().slice(0, 8).toUpperCase()}`, type: addressDraft.type as "Registered" | "Operating" | "Mailing",
      line1: addressDraft.line1.trim(), locality: addressDraft.locality.trim(), administrativeArea: addressDraft.administrativeArea.trim() || undefined,
      postalCode: addressDraft.postalCode.trim() || undefined, countryCode: addressDraft.countryCode.trim().toUpperCase(),
      startDate: addressDraft.startDate, source: addressDraft.source.trim()
    };
    const response = await actions.updateRecord(role, "organizations", organization.id, organization.version, { addresses: [...organization.addresses, address] }, "Structured organization address added from governed workspace maintenance");
    setResult(resultFrom(response, "Effective-dated organization address added."));
    if (response.ok) setAddressDraft((value) => ({ ...value, line1: "", locality: "", administrativeArea: "", postalCode: "" }));
  };
  const endAddress = async (addressId: string) => setResult(resultFrom(await actions.updateRecord(role, "organizations", organization.id, organization.version, {
    addresses: organization.addresses.map((address) => address.id === addressId ? { ...address, endDate: isoDay() } : address)
  }, "Organization address ended without deleting retained history"), "Address ended and retained in history."));
  const addContactLink = async (event: FormEvent) => {
    event.preventDefault();
    const link = {
      id: `OCL-${crypto.randomUUID().slice(0, 8).toUpperCase()}`, personId: contactLinkDraft.personId,
      function: contactLinkDraft.function.trim(), startDate: contactLinkDraft.startDate, primary: contactLinkDraft.primary, source: contactLinkDraft.source.trim()
    };
    const contactLinks = [
      ...organization.contactLinks.map((item) => contactLinkDraft.primary ? { ...item, primary: false } : item), link
    ];
    const response = await actions.updateRecord(role, "organizations", organization.id, organization.version, {
      contactLinks, ...(contactLinkDraft.primary ? { primaryContactPersonId: contactLinkDraft.personId } : {})
    }, "Effective organization contact relationship added");
    setResult(resultFrom(response, "Effective-dated organization contact added."));
    if (response.ok) setContactLinkDraft((value) => ({ ...value, personId: "", function: "Primary contact", primary: false }));
  };
  const endContactLink = async (linkId: string) => setResult(resultFrom(await actions.updateRecord(role, "organizations", organization.id, organization.version, {
    contactLinks: organization.contactLinks.map((link) => link.id === linkId ? { ...link, endDate: isoDay(), primary: false } : link),
    ...(organization.contactLinks.find((link) => link.id === linkId)?.personId === organization.primaryContactPersonId ? { primaryContactPersonId: "" } : {})
  }, "Organization contact relationship ended without deleting retained history"), "Contact relationship ended and retained in history."));
  const assessEligibility = async (event: FormEvent) => {
    event.preventDefault();
    setResult(resultFrom(await actions.performAction(role, "organizations", organization.id, "eligibility", organization.version, {
      status: eligibilityStatus, ruleVersion: "SGP-ELIGIBILITY-2026.1", reasons: [eligibilityReason], evidenceVersionIds: [eligibilityEvidence]
    }, eligibilityReason), "Eligibility assessment version added."));
  };
  const mergeDuplicate = async () => {
    if (!mergeTarget) return;
    setResult(resultFrom(await actions.performAction(role, "organizations", organization.id, "merge", organization.version, { duplicateId: mergeTarget }, "Human-confirmed canonical organization merge"), "Organization merge completed with a reconciliation manifest."));
  };
  const rollbackMerge = async (manifestId: string) => setResult(resultFrom(
    await actions.performAction(role, "organizations", organization.id, "rollback-merge", organization.version, { manifestId }, "Approved rollback after reconciliation review and before downstream lock"),
    "Organization merge rolled back from the retained manifest."
  ));
  const createRelationship = async (event: FormEvent) => {
    event.preventDefault();
    const response = await actions.createRecord(role, "organizationRelationships", {
      status: "Active", organizationId: organization.id, relatedOrganizationId: relationshipDraft.relatedOrganizationId,
      role: relationshipDraft.role, effectiveFrom: relationshipDraft.effectiveFrom,
      effectiveTo: relationshipDraft.effectiveTo || undefined, evidenceVersionId: relationshipDraft.evidenceVersionId,
      scope: { ...organization.scope, recordIds: [organization.id, relationshipDraft.relatedOrganizationId] }
    });
    setResult(resultFrom(response, "Effective organization relationship created with governed evidence."));
    if (response.ok) setRelationshipDraft((value) => ({ ...value, relatedOrganizationId: "", effectiveTo: "", evidenceVersionId: "" }));
  };
  const endRelationship = async (relationshipId: string, version: number) => setResult(resultFrom(await actions.updateRecord(role, "organizationRelationships", relationshipId, version, {
    status: "Ended", effectiveTo: isoDay()
  }, "Organization relationship ended without deleting its effective history"), "Organization relationship ended and retained."));
  const tabs: Tab[] = [
    { id: "overview", label: "Overview", content: <><KeyValues rows={[["Legal name", organization.legalName], ["Display name", organization.displayName], ["Organization type", organization.typeCode], ["Registration", `${organization.registrationId || "Not recorded"} · ${organization.registrationCountry}`], ["Operating geographies", organization.operatingGeographies.join(", ")], ["Bank readiness", organization.bankReadiness.status]]} />{canMaintain && <div className="operations-action-bar">{["Active applicant", "Active grantee", "Former grantee", "Inactive", "Restricted"].filter((item) => item !== organization.status).slice(0, 3).map((status) => <button type="button" className="button button--secondary" onClick={() => saveStatus(status)} key={status}>Set {status}</button>)}</div>}<ResultMessage result={result} /></> },
    { id: "identity", label: "Identity & aliases", content: <><KeyValues rows={[["Canonical ID", organization.id], ["Former / alternate names", organization.aliases.join(", ")], ["Local-language names", organization.localNames.join(", ")], ["Legacy aliases", organization.legacyIds.join(", ")], ["Establishment date", formatDate(organization.establishmentDate)]]} /><div className="operations-timeline">{Object.entries(organization.identityProvenance).map(([field, provenance]) => <article key={field}><History /><div><strong>{field} · {provenance.verificationStatus}</strong><p>{provenance.sourceSystem} · {provenance.sourceRecordId}</p><small>{provenance.importBatch || "No import batch"} · reconciled {formatDateTime(provenance.reconciledAt)}</small></div></article>)}</div>{canMaintain && <form className="workflow-note-form" onSubmit={saveIdentity} aria-label="Maintain organization identity"><h4>Maintain canonical identity</h4><p>Edits retain the immutable ID and source provenance; the required change reason becomes the audit evidence for this version.</p><div className="workflow-form-grid"><label>Legal name<input required value={identityDraft.legalName} onChange={(event) => setIdentityDraft((value) => ({ ...value, legalName: event.target.value }))} /></label><label>Display name<input required value={identityDraft.displayName} onChange={(event) => setIdentityDraft((value) => ({ ...value, displayName: event.target.value }))} /></label><label>Organization type<select value={identityDraft.typeCode} onChange={(event) => setIdentityDraft((value) => ({ ...value, typeCode: event.target.value as typeof value.typeCode }))}>{["CBO", "NGO", "Indigenous peoples organization", "Academic", "Public institution", "Other"].map((item) => <option key={item}>{item}</option>)}</select></label><label>Registration ID<input value={identityDraft.registrationId} onChange={(event) => setIdentityDraft((value) => ({ ...value, registrationId: event.target.value }))} /></label><label>Registration country<input required minLength={3} maxLength={3} value={identityDraft.registrationCountry} onChange={(event) => setIdentityDraft((value) => ({ ...value, registrationCountry: event.target.value.toUpperCase() }))} /></label><label>Establishment date<input type="date" value={identityDraft.establishmentDate} onChange={(event) => setIdentityDraft((value) => ({ ...value, establishmentDate: event.target.value }))} /></label></div><label>Local-language names<input value={identityDraft.localNames} onChange={(event) => setIdentityDraft((value) => ({ ...value, localNames: event.target.value }))} placeholder="Comma-separated names" /></label><label>Former and alternate names<input value={identityDraft.aliases} onChange={(event) => setIdentityDraft((value) => ({ ...value, aliases: event.target.value }))} placeholder="Comma-separated aliases" /></label><label>Operating geographies<input required value={identityDraft.operatingGeographies} onChange={(event) => setIdentityDraft((value) => ({ ...value, operatingGeographies: event.target.value }))} placeholder="ISO3 codes or governed geography labels" /></label><label>Change reason and source reconciliation note<textarea required rows={2} value={identityReason} onChange={(event) => setIdentityReason(event.target.value)} /></label><button className="button button--primary" type="submit">Save identity version</button></form>}<ResultMessage result={result} /></> },
    { id: "contacts", label: "Contacts & addresses", content: <><KeyValues rows={[["Websites", organization.websites.join(", ")], ["General email", organization.generalEmail || "Not recorded"], ["Primary contact", state.people.find((person) => person.id === organization.primaryContactPersonId)?.preferredName || "Not linked"]]} /><div className="operations-timeline">{organization.addresses.map((address) => <article key={address.id}><Building2 /><div><strong>{address.type} address</strong><p>{[address.line1, address.locality, address.administrativeArea, address.postalCode, address.countryCode].filter(Boolean).join(", ")}</p><small>{formatDate(address.startDate)}–{formatDate(address.endDate)} · {address.source}</small>{canMaintain && !address.endDate && <button className="button button--secondary" type="button" onClick={() => endAddress(address.id)}>End address today</button>}</div></article>)}</div><div className="operations-card-grid">{organization.contactLinks.map((link) => { const person = state.people.find((item) => item.id === link.personId); return <article key={link.id}><UserRound /><strong><AppLink href={recordHref("people", link.personId, role)}>{person?.preferredName || link.personId}</AppLink></strong><small>{link.function}{link.primary ? " · Primary" : ""} · {formatDate(link.startDate)}–{formatDate(link.endDate)}</small>{canMaintain && !link.endDate && <button className="button button--secondary" type="button" onClick={() => endContactLink(link.id)}>End contact role</button>}</article>; })}</div>{canMaintain && <><form className="workflow-note-form" onSubmit={saveContactProfile} aria-label="Maintain organization contact channels"><h4>Maintain contact channels</h4><label>Websites<input value={contactDraft.websites} onChange={(event) => setContactDraft((value) => ({ ...value, websites: event.target.value }))} placeholder="Comma-separated URLs" /></label><label>General email<input type="email" value={contactDraft.generalEmail} onChange={(event) => setContactDraft((value) => ({ ...value, generalEmail: event.target.value }))} /></label><label>Primary contact<select value={contactDraft.primaryContactPersonId} onChange={(event) => setContactDraft((value) => ({ ...value, primaryContactPersonId: event.target.value }))}><option value="">No primary contact</option>{[...new Set(organization.contactLinks.filter((link) => !link.endDate).map((link) => link.personId))].map((personId) => <option value={personId} key={personId}>{state.people.find((person) => person.id === personId)?.preferredName || personId}</option>)}</select><small>Add an effective contact role below before selecting a new primary contact.</small></label><label>Change reason<textarea required rows={2} value={contactReason} onChange={(event) => setContactReason(event.target.value)} /></label><button className="button button--primary" type="submit">Save contact channels</button></form><form className="workflow-note-form" onSubmit={addAddress} aria-label="Add organization address"><h4>Add structured address</h4><div className="workflow-form-grid"><label>Address type<select value={addressDraft.type} onChange={(event) => setAddressDraft((value) => ({ ...value, type: event.target.value }))}><option>Registered</option><option>Operating</option><option>Mailing</option></select></label><label>Address line<input required value={addressDraft.line1} onChange={(event) => setAddressDraft((value) => ({ ...value, line1: event.target.value }))} /></label><label>Locality<input required value={addressDraft.locality} onChange={(event) => setAddressDraft((value) => ({ ...value, locality: event.target.value }))} /></label><label>Administrative area<input value={addressDraft.administrativeArea} onChange={(event) => setAddressDraft((value) => ({ ...value, administrativeArea: event.target.value }))} /></label><label>Postal code<input value={addressDraft.postalCode} onChange={(event) => setAddressDraft((value) => ({ ...value, postalCode: event.target.value }))} /></label><label>Country code<input required minLength={3} maxLength={3} value={addressDraft.countryCode} onChange={(event) => setAddressDraft((value) => ({ ...value, countryCode: event.target.value.toUpperCase() }))} /></label><label>Effective from<input required type="date" value={addressDraft.startDate} onChange={(event) => setAddressDraft((value) => ({ ...value, startDate: event.target.value }))} /></label><label>Source<input required value={addressDraft.source} onChange={(event) => setAddressDraft((value) => ({ ...value, source: event.target.value }))} /></label></div><button className="button button--primary" type="submit">Add effective address</button></form><form className="workflow-note-form" onSubmit={addContactLink} aria-label="Add organization contact"><h4>Add effective contact role</h4><div className="workflow-form-grid"><label>Person<select required value={contactLinkDraft.personId} onChange={(event) => setContactLinkDraft((value) => ({ ...value, personId: event.target.value }))}><option value="">Select person</option>{state.people.map((person) => <option key={person.id} value={person.id}>{person.preferredName}</option>)}</select></label><label>Function<input required value={contactLinkDraft.function} onChange={(event) => setContactLinkDraft((value) => ({ ...value, function: event.target.value }))} /></label><label>Effective from<input required type="date" value={contactLinkDraft.startDate} onChange={(event) => setContactLinkDraft((value) => ({ ...value, startDate: event.target.value }))} /></label><label>Source<input required value={contactLinkDraft.source} onChange={(event) => setContactLinkDraft((value) => ({ ...value, source: event.target.value }))} /></label></div><label className="workflow-check"><input type="checkbox" checked={contactLinkDraft.primary} onChange={(event) => setContactLinkDraft((value) => ({ ...value, primary: event.target.checked }))} /><span>Make this the primary contact</span></label><button className="button button--primary" type="submit">Add contact role</button></form></>}<ResultMessage result={result} /></> },
    { id: "eligibility", label: "Eligibility", content: <><div className="operations-timeline">{organization.eligibility.map((item) => <article key={item.id}><span className="workflow-stage-badge">{item.status}</span><div><strong>{item.ruleVersion}</strong><p>{item.reasons.join("; ")}</p><small>Assessed {formatDate(item.assessedAt)} · expires {formatDate(item.expiresAt)} · {item.evidenceVersionIds.length} evidence link(s)</small></div></article>)}</div>{canMutateCollection(role, "organizations") && <form className="workflow-note-form" onSubmit={assessEligibility}><h4>Add governed assessment</h4><label>Status<select value={eligibilityStatus} onChange={(event) => setEligibilityStatus(event.target.value)}><option>Eligible</option><option>Ineligible</option><option>Needs support</option><option>Expired</option></select></label><label>Assessment reason<textarea rows={2} required value={eligibilityReason} onChange={(event) => setEligibilityReason(event.target.value)} /></label><label>Evidence version ID<input required value={eligibilityEvidence} onChange={(event) => setEligibilityEvidence(event.target.value)} placeholder="DV-…" /></label><button className="button button--primary" type="submit">Add assessment version</button></form>}<ResultMessage result={result} /></> },
    { id: "relationships", label: "Relationships", content: <>{relationships.length ? <div className="operations-timeline">{relationships.map((relationship) => {
      const relatedId = relationship.organizationId === organization.id ? relationship.relatedOrganizationId : relationship.organizationId;
      const related = state.organizations.find((item) => item.id === relatedId);
      return <article key={relationship.id}><Link2 /><div><strong>{relationship.role}</strong><p><AppLink href={recordHref("organizations", relatedId, role)}>{related?.displayName || relatedId}</AppLink></p><small>{relationship.status} · {formatDate(relationship.effectiveFrom)}–{formatDate(relationship.effectiveTo)} · evidence {relationship.evidenceVersionId || "not linked"}</small>{canMaintain && relationship.status === "Active" && <button className="button button--secondary" type="button" onClick={() => endRelationship(relationship.id, relationship.version)}>End relationship today</button>}</div></article>;
    })}</div> : <Empty title="No organization relationships" body="No active intermediary, host, responsible-party or downstream relationship is recorded." />}<KeyValues rows={[["Linked lifecycle records", linkedLifecycle.length], ["Linked annual reports", linkedReports.length], ["Linked corrections", linkedCorrections.length], ["Primary contact", contacts[0]?.preferredName || "Not linked"]]} /><div className="operations-card-grid">{linkedLifecycle.map((record) => <AppLink href={recordHref(record.section, record.id, role)} key={record.id}><Link2 /><strong>{record.title}</strong><small>{record.section} · {record.id} · source record retained</small></AppLink>)}</div>{canMaintain && <form className="workflow-note-form" onSubmit={createRelationship} aria-label="Create organization relationship"><h4>Create effective organization relationship</h4><div className="workflow-form-grid"><label>Related organization<select required value={relationshipDraft.relatedOrganizationId} onChange={(event) => setRelationshipDraft((value) => ({ ...value, relatedOrganizationId: event.target.value }))}><option value="">Select related organization</option>{state.organizations.filter((item) => item.id !== organization.id).map((item) => <option key={item.id} value={item.id}>{item.displayName}</option>)}</select></label><label>Relationship role<select value={relationshipDraft.role} onChange={(event) => setRelationshipDraft((value) => ({ ...value, role: event.target.value }))}><option>Direct grantee</option><option>Intermediary / host</option><option>Responsible party</option><option>Downstream community organization</option></select></label><label>Effective from<input required type="date" value={relationshipDraft.effectiveFrom} onChange={(event) => setRelationshipDraft((value) => ({ ...value, effectiveFrom: event.target.value }))} /></label><label>Effective to<input type="date" min={relationshipDraft.effectiveFrom} value={relationshipDraft.effectiveTo} onChange={(event) => setRelationshipDraft((value) => ({ ...value, effectiveTo: event.target.value }))} /></label></div><label>Governed relationship evidence<select required value={relationshipDraft.evidenceVersionId} onChange={(event) => setRelationshipDraft((value) => ({ ...value, evidenceVersionId: event.target.value }))}><option value="">Select immutable evidence version</option>{evidenceOptions.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label><button className="button button--primary" type="submit" disabled={!relationshipDraft.relatedOrganizationId || !relationshipDraft.evidenceVersionId}>Create relationship</button></form>}<p className="workflow-empty-note">Relationship roles are effective-dated canonical records and are repointed through a governed merge.</p><ResultMessage result={result} /></> },
    { id: "evidence", label: "Evidence", content: <LinkedDocumentsPanel role={role} state={state} hostCollection="organizations" hostId={organization.id} /> },
    { id: "quality", label: "Data quality", content: <>{qualityIssues.length ? <div className="operations-issue-list">{qualityIssues.map((issue) => <AppLink href={withDemoRole(issue.href, role)} key={issue.id}><AlertTriangle /><span><strong>{issue.label}</strong><small>{issue.severity} · open the responsible field or action</small></span><ArrowRight /></AppLink>)}</div> : <div className="success-state compact-success"><CheckCircle2 /><h3>No current organization-quality issue</h3><p>Legal identity, eligibility, contacts, country relationships and duplicate rules currently pass.</p></div>}{duplicates.map((candidate) => <div className="boundary-callout" key={candidate.id}><GitCompareArrows /><div><strong>Possible duplicate requires human disposition</strong><p>{candidate.reasons.join("; ")}. Similarity never triggers an automatic merge.</p></div></div>)}{role === "platform-admin" && duplicates.length > 0 && <div className="workflow-note-form"><h4>Canonical merge</h4><label>Duplicate to retire<select value={mergeTarget} onChange={(event) => setMergeTarget(event.target.value)}><option value="">Select a confirmed duplicate</option>{duplicates.flatMap((candidate) => candidate.organizationIds.filter((id) => id !== organization.id)).map((id) => <option key={id} value={id}>{state.organizations.find((item) => item.id === id)?.displayName || id}</option>)}</select></label><button className="button button--secondary" type="button" disabled={!mergeTarget} onClick={mergeDuplicate}>Merge after human confirmation</button><small>The survivor keeps its stable ID; dependent affiliations and evidence links are repointed atomically.</small></div>}<ActionResultMessage result={result} /></> },
    ...(role === "platform-admin" ? [{ id: "merges", label: "Merge manifests", content: <>{mergeManifests.length ? <div className="operations-timeline">{mergeManifests.map((manifest) => <article key={manifest.id}><GitCompareArrows /><div><strong>{manifest.status} · {manifest.id}</strong><p>Survivor {manifest.survivorId}; retired duplicate {manifest.duplicateId}</p><small>{manifest.affectedPeople} affiliation(s), {manifest.affectedLinks} document link(s), {manifest.affectedRelationships} organization relationship(s) · {formatDateTime(manifest.performedAt)} · {manifest.correlationId}</small>{manifest.status === "Rollback available" && manifest.survivorId === organization.id && <button className="button button--secondary" type="button" onClick={() => rollbackMerge(manifest.id)}>Approve rollback before downstream lock</button>}{manifest.rolledBackAt && <small>Rolled back {formatDateTime(manifest.rolledBackAt)} by {manifest.rolledBackBy}: {manifest.rollbackReason}</small>}</div></article>)}</div> : <Empty title="No merge manifests" body="A human-confirmed merge creates a retained reconciliation manifest here." />}<ResultMessage result={result} /></> } satisfies Tab] : []),
    { id: "history", label: "History", content: <><div className="operations-timeline">{[...organization.statusHistory].reverse().map((item) => <article key={`${item.status}-${item.effectiveAt}`}><History /><div><strong>{item.status}</strong><p>{item.reason}</p><small>Effective {formatDateTime(item.effectiveAt)} · {item.actor}</small></div></article>)}</div><AuditHistory events={state.auditEvents} collection="organizations" id={organization.id} /></> }
  ];
  return <div className="operational-workflow operations-detail" data-operations-detail="organization"><Header collection="organizations" record={organization} title={organization.displayName} intro="Canonical identity and lifecycle continuity for one applicant or grantee." role={role} /><Tabs tabs={tabs} /></div>;
}

export function PeopleDirectory({ role, personId }: { role: Role; personId?: string }) {
  const state = useScopedOperations(role);
  return personId
    ? <PersonDetail role={role} state={state} personId={personId} />
    : <PeopleDirectoryList role={role} state={state} />;
}

function PeopleDirectoryList({ role, state }: { role: Role; state: OperationalState }) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [showCreate, setShowCreate] = useState(false);
  const [result, setResult] = useState<ResultState>(null);
  const context = authorizationContextForState(state, role);
  const [draft, setDraft] = useState({
    preferredName: "", officialName: "", email: "", phone: "", countryCode: context.countryCodes.find((item) => item !== "*") || "",
    contactVisibility: "Country programme", preferredLanguage: "English", organizationId: "", affiliationTitle: ""
  });
  const actions = useOperationalActions();
  const visible = state.people.filter((item) => (status === "all" || item.status === status) && [item.code, item.preferredName, item.officialName, item.email || ""].join(" ").toLowerCase().includes(query.toLowerCase()));
  const create = async (event: FormEvent) => {
    event.preventDefault();
    const organization = state.organizations.find((item) => item.id === draft.organizationId);
    const response = await actions.createRecord(role, "people", {
      status: "Active", preferredName: draft.preferredName.trim(), officialName: draft.officialName.trim(), email: draft.email.trim() || undefined,
      phone: draft.phone.trim() || undefined, contactVisibility: draft.contactVisibility, preferredLanguage: draft.preferredLanguage,
      countryCode: draft.countryCode, affiliations: organization ? [{ id: `AFF-${Date.now()}`, organizationId: organization.id, title: draft.affiliationTitle.trim() || "Contact", startDate: new Date().toISOString().slice(0, 10), primary: true, source: "SGP workspace" }] : [],
      scope: { countryCode: draft.countryCode, programmeId: organization?.scope.programmeId }
    });
    if (response.ok && response.value) navigateTo(recordHref("people", response.value, role));
    else setResult(resultFrom(response, "Person created."));
  };
  return <div className="operational-workflow operations-directory" data-operations-page="people"><DirectoryHeader title="People and Appointments" intro="People remain distinct from user accounts; effective appointments and affiliations establish authority and historical attribution." canCreate={canMutateCollection(role, "people", "create")} onCreate={() => setShowCreate((value) => !value)} />
    <div className="workspace-summary"><div><span>People in scope</span><strong>{state.people.length}</strong></div><div><span>Pending approvals</span><strong>{state.appointments.filter((item) => item.status === "Pending approval").length}</strong></div><div><span>Active appointments</span><strong>{state.appointments.filter((item) => item.status === "Active").length}</strong></div><div><span>Terms expiring</span><strong>{state.appointments.filter((item) => item.endDate && item.endDate < "2027-01-01").length}</strong></div></div>
    {showCreate && <form className="workflow-note-form operations-create-form" onSubmit={create} aria-label="Create person">
      <h3>Create person record</h3><p>A person record does not create a login. Appointment authority is added and approved separately.</p>
      <div className="workflow-form-grid"><label>Preferred name<input required value={draft.preferredName} onChange={(event) => setDraft((value) => ({ ...value, preferredName: event.target.value }))} /></label><label>Official name<input required value={draft.officialName} onChange={(event) => setDraft((value) => ({ ...value, officialName: event.target.value }))} /></label><label>Email<input type="email" value={draft.email} onChange={(event) => setDraft((value) => ({ ...value, email: event.target.value }))} /></label><label>Phone<input value={draft.phone} onChange={(event) => setDraft((value) => ({ ...value, phone: event.target.value }))} /></label><label>Country code<input required minLength={3} maxLength={6} value={draft.countryCode} onChange={(event) => setDraft((value) => ({ ...value, countryCode: event.target.value.toUpperCase() }))} /></label><label>Preferred language<input required value={draft.preferredLanguage} onChange={(event) => setDraft((value) => ({ ...value, preferredLanguage: event.target.value }))} /></label><label>Contact visibility<select value={draft.contactVisibility} onChange={(event) => setDraft((value) => ({ ...value, contactVisibility: event.target.value }))}><option>Assignment</option><option>Country programme</option><option>Restricted</option></select></label><label>Primary organization<select value={draft.organizationId} onChange={(event) => setDraft((value) => ({ ...value, organizationId: event.target.value }))}><option value="">No affiliation yet</option>{state.organizations.map((item) => <option value={item.id} key={item.id}>{item.displayName}</option>)}</select></label><label>Affiliation title<input disabled={!draft.organizationId} value={draft.affiliationTitle} onChange={(event) => setDraft((value) => ({ ...value, affiliationTitle: event.target.value }))} /></label></div>
      <div className="operations-action-bar"><button className="button button--primary" type="submit">Create person record</button><button className="button button--secondary" type="button" onClick={() => setShowCreate(false)}>Cancel</button></div>
    </form>}
    <ResultMessage result={result} />
    <DirectoryFilters query={query} setQuery={setQuery} status={status} setStatus={setStatus} statuses={[...new Set(state.people.map((item) => item.status))]} label="people and affiliations" />
    {visible.length ? <div className="workflow-record-list operations-record-list">{visible.map((item) => {
      const appointments = state.appointments.filter((appointment) => appointment.personId === item.id);
      return <AppLink href={recordHref("people", item.id, role)} key={item.id}><span className="workflow-record-id">{item.code}</span><span><strong>{item.preferredName}</strong><small>{item.affiliations.find((affiliation) => affiliation.primary)?.title || "No primary affiliation"}</small></span><span className="workflow-stage-badge">{item.status}</span><span className="workflow-record-updated">{appointments.map((appointment) => `${appointment.roleCode} · ${appointment.status}`).join(", ") || "No appointment"}</span><ArrowRight /></AppLink>;
    })}</div> : <Empty title="No matching people" body="Clear the filters to view people within the active assignment." />}</div>;
}

function PersonDetail({ role, state, personId }: { role: Role; state: OperationalState; personId: string }) {
  const person = state.people.find((item) => item.id === personId);
  const context = authorizationContextForState(state, role);
  const eligibleDelegationSources = state.appointments.filter((appointment) => (
    appointment.status === "Active" && appointment.approved && appointment.personId !== personId
    && appointment.startDate <= isoDay() && (!appointment.endDate || appointment.endDate >= isoDay())
    && (role === "platform-admin" || context.appointmentIds.includes(appointment.id))
  ));
  const initialDelegationSource = eligibleDelegationSources[0];
  const [result, setResult] = useState<ResultState>(null);
  const [appointmentDraft, setAppointmentDraft] = useState({
    roleCode: "PA", authority: "record.prepare", startDate: new Date().toISOString().slice(0, 10), endDate: "",
    appointingBody: "UNDP SGP country programme", evidenceVersionId: "", programmeId: ""
  });
  const [contactDraft, setContactDraft] = useState({
    preferredName: person?.preferredName || "", officialName: person?.officialName || "", email: person?.email || "",
    phone: person?.phone || "", contactVisibility: person?.contactVisibility || "Country programme",
    preferredLanguage: person?.preferredLanguage || "English", countryCode: person?.countryCode || ""
  });
  const [contactReason, setContactReason] = useState("");
  const [affiliationDraft, setAffiliationDraft] = useState({ organizationId: "", title: "", startDate: isoDay(), primary: false, source: "SGP workspace" });
  const [delegationDraft, setDelegationDraft] = useState({
    delegatingAppointmentId: initialDelegationSource?.id || "", authority: initialDelegationSource?.authority || [],
    startDate: initialDelegationSource ? (initialDelegationSource.startDate > isoDay() ? initialDelegationSource.startDate : isoDay()) : isoDay(),
    endDate: initialDelegationSource?.endDate || futureDay(30), reason: "", evidenceVersionId: ""
  });
  const actions = useOperationalActions();
  if (!person) return <Empty title="Person unavailable" body="This person is outside the active assignment or contact-purpose boundary." />;
  const appointments = state.appointments.filter((item) => item.personId === person.id);
  const delegations = state.delegations.filter((item) => item.delegatePersonId === person.id || appointments.some((appointment) => appointment.id === item.delegatingAppointmentId));
  const memberships = state.memberships.filter((item) => item.personId === person.id);
  const contactVisible = role !== "reviewer" || authorizationContextForState(state, role).recordIds.includes(person.id);
  const canMaintainPerson = canMutateCollection(role, "people", "update");
  const evidenceOptions = documentVersionOptions(state);
  const selectedDelegationSource = eligibleDelegationSources.find((item) => item.id === delegationDraft.delegatingAppointmentId);
  const saveContact = async (event: FormEvent) => {
    event.preventDefault();
    const response = await actions.updateRecord(role, "people", person.id, person.version, {
      preferredName: contactDraft.preferredName.trim(), officialName: contactDraft.officialName.trim(),
      email: contactDraft.email.trim(), phone: contactDraft.phone.trim(),
      contactVisibility: contactDraft.contactVisibility, preferredLanguage: contactDraft.preferredLanguage.trim(),
      countryCode: contactDraft.countryCode.trim().toUpperCase()
    }, contactReason.trim());
    setResult(resultFrom(response, "Person identity and purpose-limited contact profile saved."));
    if (response.ok) setContactReason("");
  };
  const addAffiliation = async (event: FormEvent) => {
    event.preventDefault();
    const affiliation = {
      id: `AFF-${crypto.randomUUID().slice(0, 8).toUpperCase()}`, organizationId: affiliationDraft.organizationId,
      title: affiliationDraft.title.trim(), startDate: affiliationDraft.startDate, primary: affiliationDraft.primary,
      source: affiliationDraft.source.trim()
    };
    const affiliations = [
      ...person.affiliations.map((item) => affiliationDraft.primary ? { ...item, primary: false } : item), affiliation
    ];
    const response = await actions.updateRecord(role, "people", person.id, person.version, { affiliations }, "Effective organization affiliation added to the person record");
    setResult(resultFrom(response, "Effective-dated affiliation added."));
    if (response.ok) setAffiliationDraft((value) => ({ ...value, organizationId: "", title: "", primary: false }));
  };
  const endAffiliation = async (affiliationId: string) => setResult(resultFrom(await actions.updateRecord(role, "people", person.id, person.version, {
    affiliations: person.affiliations.map((item) => item.id === affiliationId ? { ...item, endDate: isoDay(), primary: false } : item)
  }, "Person affiliation ended without deleting historical attribution"), "Affiliation ended and retained in history."));
  const appointmentAction = async (appointmentId: string, version: number, action: "approve" | "revoke") => setResult(resultFrom(
    await actions.performAction(role, "appointments", appointmentId, action, version, {}, `${action === "approve" ? "Approved" : "Revoked"} effective appointment authority`),
    `Appointment ${action === "approve" ? "approved" : "revoked"}.`
  ));
  const revokeDelegation = async (delegationId: string, version: number) => setResult(resultFrom(
    await actions.performAction(role, "delegations", delegationId, "revoke", version, {}, "Delegated authority revoked before its scheduled expiry"),
    "Delegation revoked and access removed."
  ));
  const selectDelegationSource = (appointmentId: string) => {
    const source = eligibleDelegationSources.find((item) => item.id === appointmentId);
    setDelegationDraft((value) => ({
      ...value, delegatingAppointmentId: appointmentId, authority: source?.authority || [],
      startDate: source ? (source.startDate > isoDay() ? source.startDate : isoDay()) : isoDay(),
      endDate: source?.endDate || futureDay(30)
    }));
  };
  const toggleDelegationAuthority = (authority: string, checked: boolean) => setDelegationDraft((value) => ({
    ...value, authority: checked ? [...new Set([...value.authority, authority])] : value.authority.filter((item) => item !== authority)
  }));
  const createDelegation = async (event: FormEvent) => {
    event.preventDefault();
    if (!selectedDelegationSource) return setResult({ tone: "error", message: "Select an effective source appointment." });
    if (!delegationDraft.authority.length) return setResult({ tone: "error", message: "Select at least one authority from the source appointment." });
    const response = await actions.createRecord(role, "delegations", {
      delegatingAppointmentId: selectedDelegationSource.id, delegatePersonId: person.id,
      delegateRole: delegationRoleForAppointment(selectedDelegationSource.roleCode), authority: delegationDraft.authority,
      startDate: delegationDraft.startDate, endDate: delegationDraft.endDate, reason: delegationDraft.reason.trim(),
      evidenceVersionId: delegationDraft.evidenceVersionId,
      scope: { ...selectedDelegationSource.scope, recordIds: [...new Set([...(selectedDelegationSource.scope.recordIds || []), person.id])] }
    });
    setResult(resultFrom(response, "Bounded delegation created from the effective source appointment."));
    if (response.ok) setDelegationDraft((value) => ({ ...value, reason: "", evidenceVersionId: "" }));
  };
  const createAppointment = async (event: FormEvent) => {
    event.preventDefault();
    const selectedProgramme = state.programmes.find((item) => item.id === appointmentDraft.programmeId);
    if (!selectedProgramme) {
      setResult({ tone: "error", message: "Select a country programme before creating the appointment." });
      return;
    }
    const response = await actions.createRecord(role, "appointments", {
      status: "Pending approval", approved: false, personId: person.id, roleCode: appointmentDraft.roleCode,
      authority: appointmentDraft.authority.split(",").map((item) => item.trim()).filter(Boolean), startDate: appointmentDraft.startDate,
      endDate: appointmentDraft.endDate || undefined, appointingBody: appointmentDraft.appointingBody,
      evidenceVersionId: appointmentDraft.evidenceVersionId,
      scope: { countryCode: selectedProgramme.countryCode, programmeId: selectedProgramme.id, agencyId: selectedProgramme.agencyId, recordIds: [person.id] }
    });
    setResult(resultFrom(response, "Appointment created for independent approval."));
    if (response.ok) setAppointmentDraft((value) => ({ ...value, evidenceVersionId: "" }));
  };
  const tabs: Tab[] = [
    { id: "overview", label: "Overview", content: <KeyValues rows={[["Preferred name", person.preferredName], ["Official name", person.officialName], ["Status", person.status], ["Country", person.countryCode], ["Preferred language", person.preferredLanguage], ["Linked user account", person.linkedUserId || "No login account"]]} /> },
    { id: "contact", label: "Contact visibility", content: <><KeyValues rows={[["Visibility class", person.contactVisibility], ["Email", contactVisible ? person.email || "Not recorded" : "Restricted to the assigned purpose"], ["Phone", contactVisible ? person.phone || "Not recorded" : "Restricted to the assigned purpose"]]} />{canMaintainPerson && <form className="workflow-note-form" onSubmit={saveContact} aria-label="Maintain person contact profile"><h4>Maintain identity and contact purpose</h4><p>Contact visibility is a purpose boundary. Account linking remains an identity-service action and cannot be edited here.</p><div className="workflow-form-grid"><label>Preferred name<input required value={contactDraft.preferredName} onChange={(event) => setContactDraft((value) => ({ ...value, preferredName: event.target.value }))} /></label><label>Official name<input required value={contactDraft.officialName} onChange={(event) => setContactDraft((value) => ({ ...value, officialName: event.target.value }))} /></label><label>Email<input type="email" value={contactDraft.email} onChange={(event) => setContactDraft((value) => ({ ...value, email: event.target.value }))} /></label><label>Phone<input value={contactDraft.phone} onChange={(event) => setContactDraft((value) => ({ ...value, phone: event.target.value }))} /></label><label>Visibility<select value={contactDraft.contactVisibility} onChange={(event) => setContactDraft((value) => ({ ...value, contactVisibility: event.target.value as typeof value.contactVisibility }))}><option>Assignment</option><option>Country programme</option><option>Restricted</option></select></label><label>Preferred language<input required value={contactDraft.preferredLanguage} onChange={(event) => setContactDraft((value) => ({ ...value, preferredLanguage: event.target.value }))} /></label><label>Country code<input required minLength={3} maxLength={3} value={contactDraft.countryCode} onChange={(event) => setContactDraft((value) => ({ ...value, countryCode: event.target.value.toUpperCase() }))} /></label></div><label>Change reason<textarea required rows={2} value={contactReason} onChange={(event) => setContactReason(event.target.value)} /></label><button className="button button--primary" type="submit">Save contact profile</button></form>}<ResultMessage result={result} /></> },
    { id: "affiliations", label: "Affiliations", content: <>{person.affiliations.length ? <div className="operations-timeline">{person.affiliations.map((item) => <article key={item.id}><Building2 /><div><strong>{state.organizations.find((organization) => organization.id === item.organizationId)?.displayName || item.organizationId}</strong><p>{item.title}{item.primary ? " · Primary" : ""}</p><small>{formatDate(item.startDate)}–{formatDate(item.endDate)} · {item.source}</small>{canMaintainPerson && !item.endDate && <button className="button button--secondary" type="button" onClick={() => endAffiliation(item.id)}>End affiliation today</button>}</div></article>)}</div> : <Empty title="No organization affiliation" body="Add an effective affiliation without conflating the person, organization or user account records." />}{canMaintainPerson && <form className="workflow-note-form" onSubmit={addAffiliation} aria-label="Add person affiliation"><h4>Add effective affiliation</h4><div className="workflow-form-grid"><label>Organization<select required value={affiliationDraft.organizationId} onChange={(event) => setAffiliationDraft((value) => ({ ...value, organizationId: event.target.value }))}><option value="">Select organization</option>{state.organizations.map((organization) => <option key={organization.id} value={organization.id}>{organization.displayName}</option>)}</select></label><label>Role or title<input required value={affiliationDraft.title} onChange={(event) => setAffiliationDraft((value) => ({ ...value, title: event.target.value }))} /></label><label>Effective from<input required type="date" value={affiliationDraft.startDate} onChange={(event) => setAffiliationDraft((value) => ({ ...value, startDate: event.target.value }))} /></label><label>Source<input required value={affiliationDraft.source} onChange={(event) => setAffiliationDraft((value) => ({ ...value, source: event.target.value }))} /></label></div><label className="workflow-check"><input type="checkbox" checked={affiliationDraft.primary} onChange={(event) => setAffiliationDraft((value) => ({ ...value, primary: event.target.checked }))} /><span>Primary affiliation</span></label><button className="button button--primary" type="submit">Add affiliation</button></form>}<ResultMessage result={result} /></> },
    { id: "appointments", label: "Appointments", content: <><div className="operations-timeline">{appointments.map((item) => <article key={item.id}><ClipboardCheck /><div><strong>{item.roleCode} · {item.status}</strong><p>{item.authority.join(" · ")}</p><small>{formatDate(item.startDate)}–{formatDate(item.endDate)} · {item.appointingBody} · evidence {item.evidenceVersionId || "missing"}</small>{role === "platform-admin" && <div className="operations-action-bar">{!item.approved && <button className="button button--secondary" type="button" onClick={() => appointmentAction(item.id, item.version, "approve")}>Approve authority</button>}{item.status === "Active" && <button className="button button--secondary" type="button" onClick={() => appointmentAction(item.id, item.version, "revoke")}>Revoke authority</button>}</div>}</div></article>)}</div>{canMutateCollection(role, "appointments", "create") && <form className="workflow-note-form" onSubmit={createAppointment}><h4>Create appointment for approval</h4><div className="workflow-form-grid"><label>Role<select value={appointmentDraft.roleCode} onChange={(event) => setAppointmentDraft((value) => ({ ...value, roleCode: event.target.value }))}>{["PA", "NC", "TAG_REVIEWER", "NSC_MEMBER", "NSC_CHAIR", "CPMT"].map((item) => <option key={item}>{item}</option>)}</select></label><label>Programme<select required value={appointmentDraft.programmeId} onChange={(event) => setAppointmentDraft((value) => ({ ...value, programmeId: event.target.value }))}><option value="">Select programme</option>{state.programmes.map((item) => <option key={item.id} value={item.id}>{item.countryName} · {item.gefPhase}</option>)}</select></label><label>Starts<input required type="date" value={appointmentDraft.startDate} onChange={(event) => setAppointmentDraft((value) => ({ ...value, startDate: event.target.value }))} /></label><label>Ends<input type="date" value={appointmentDraft.endDate} onChange={(event) => setAppointmentDraft((value) => ({ ...value, endDate: event.target.value }))} /></label></div><label>Authority codes (comma-separated)<input required value={appointmentDraft.authority} onChange={(event) => setAppointmentDraft((value) => ({ ...value, authority: event.target.value }))} /></label><label>Appointing body<input required value={appointmentDraft.appointingBody} onChange={(event) => setAppointmentDraft((value) => ({ ...value, appointingBody: event.target.value }))} /></label><label>Governed appointment evidence<input required value={appointmentDraft.evidenceVersionId} onChange={(event) => setAppointmentDraft((value) => ({ ...value, evidenceVersionId: event.target.value }))} placeholder="DV-…" /></label><button className="button button--primary" type="submit">Create pending appointment</button><small>Creation does not grant authority. Platform Admin must independently approve the effective appointment.</small></form>}<ResultMessage result={result} /></> },
    { id: "delegations", label: "Delegations", content: <>{delegations.length ? <div className="operations-timeline">{delegations.map((item) => <article key={item.id}><ShieldCheck /><div><strong>{item.status} · {item.authority.join(" · ")}</strong><p>{item.reason}</p><small>{formatDate(item.startDate)}–{formatDate(item.endDate)} · source appointment {item.delegatingAppointmentId} · delegate role {item.delegateRole} · evidence {item.evidenceVersionId}</small>{role === "platform-admin" && item.status === "Active" && <button className="button button--secondary" type="button" onClick={() => revokeDelegation(item.id, item.version)}>Revoke delegation</button>}</div></article>)}</div> : <Empty title="No delegations" body="No active or historical delegation is linked to this person or appointment." />}{canMutateCollection(role, "delegations", "create") && eligibleDelegationSources.length > 0 && <form className="workflow-note-form" onSubmit={createDelegation} aria-label="Create governed delegation"><h4>Create bounded delegation</h4><p>The source appointment must be effective and owned by the delegator. Authority and dates cannot exceed that appointment; Platform Administration separately controls revocation.</p><label>Source appointment<select required value={delegationDraft.delegatingAppointmentId} onChange={(event) => selectDelegationSource(event.target.value)}><option value="">Select source appointment</option>{eligibleDelegationSources.map((item) => <option key={item.id} value={item.id}>{item.code} · {state.people.find((candidate) => candidate.id === item.personId)?.preferredName || item.personId} · {item.roleCode}</option>)}</select></label>{selectedDelegationSource && <fieldset><legend>Bounded authority</legend>{selectedDelegationSource.authority.map((authority) => <label className="workflow-check" key={authority}><input type="checkbox" checked={delegationDraft.authority.includes(authority)} onChange={(event) => toggleDelegationAuthority(authority, event.target.checked)} /><span>{authority}</span></label>)}</fieldset>}<div className="workflow-form-grid"><label>Starts<input required type="date" min={selectedDelegationSource?.startDate} max={selectedDelegationSource?.endDate} value={delegationDraft.startDate} onChange={(event) => setDelegationDraft((value) => ({ ...value, startDate: event.target.value }))} /></label><label>Ends<input required type="date" min={delegationDraft.startDate} max={selectedDelegationSource?.endDate} value={delegationDraft.endDate} onChange={(event) => setDelegationDraft((value) => ({ ...value, endDate: event.target.value }))} /></label></div><label>Delegation reason<textarea required rows={2} value={delegationDraft.reason} onChange={(event) => setDelegationDraft((value) => ({ ...value, reason: event.target.value }))} /></label><label>Governed delegation evidence<select required value={delegationDraft.evidenceVersionId} onChange={(event) => setDelegationDraft((value) => ({ ...value, evidenceVersionId: event.target.value }))}><option value="">Select immutable evidence version</option>{evidenceOptions.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label><button className="button button--primary" type="submit">Create bounded delegation</button></form>}{canMutateCollection(role, "delegations", "create") && eligibleDelegationSources.length === 0 && <div className="boundary-callout"><ShieldCheck /><div><strong>No delegable source appointment</strong><p>Open the intended delegate's person record while signed in with an effective appointment that contains the required authority.</p></div></div>}<ActionResultMessage result={result} /></> },
    { id: "committees", label: "Committees", content: memberships.length ? <div className="operations-timeline">{memberships.map((item) => <article key={item.id}><UsersRound /><div><strong>{state.committees.find((committee) => committee.id === item.committeeId)?.name}</strong><p>{item.seat} · {item.representation} · {item.voting ? "Voting" : "Non-voting"}</p><small>{formatDate(item.startDate)}–{formatDate(item.endDate)}</small></div></article>)}</div> : <Empty title="No committee memberships" body="This person has no membership in the authorized scope." /> },
    { id: "history", label: "History", content: <AuditHistory events={state.auditEvents} collection="people" id={person.id} /> }
  ];
  return <div className="operational-workflow operations-detail" data-operations-detail="person"><Header collection="people" record={person} title={person.preferredName} intro="Identity, contact-purpose controls, affiliations and effective authority without creating credentials." role={role} /><Tabs tabs={tabs} /></div>;
}

export function CommitteeDirectory({ role, committeeId }: { role: Role; committeeId?: string }) {
  const state = useScopedOperations(role);
  if (committeeId) return <CommitteeDetail role={role} state={state} committeeId={committeeId} />;
  return <CommitteeDirectoryList role={role} state={state} />;
}

function CommitteeDirectoryList({ role, state }: { role: Role; state: OperationalState }) {
  const [showCreate, setShowCreate] = useState(false);
  const [result, setResult] = useState<ResultState>(null);
  const [draft, setDraft] = useState({ name: "", typeCode: "NSC", programmeId: state.programmes[0]?.id || "", mandate: "", minimum: 3, ruleVersion: "" });
  const actions = useOperationalActions();
  const create = async (event: FormEvent) => {
    event.preventDefault();
    const programme = state.programmes.find((item) => item.id === draft.programmeId);
    const response = await actions.createRecord(role, "committees", {
      status: role === "programme-assistant" ? "Draft" : "Active", name: draft.name.trim(), typeCode: draft.typeCode, programmeId: draft.programmeId, mandate: draft.mandate.trim(),
      quorumRule: { version: draft.ruleVersion.trim(), minimum: draft.minimum, basis: "eligible-active-voting" },
      scope: { countryCode: programme?.countryCode, programmeId: programme?.id, agencyId: "UNDP" }
    });
    if (response.ok && response.value) navigateTo(recordHref("committees", response.value, role));
    else setResult(resultFrom(response, "Committee created."));
  };
  return <div className="operational-workflow operations-directory" data-operations-page="committees"><DirectoryHeader title="Committees" intro="Country governance bodies, mandates, effective rosters and reproducible quorum rules." canCreate={canMutateCollection(role, "committees", "create")} onCreate={() => setShowCreate((value) => !value)} />
    <div className="workspace-summary"><div><span>Committees in scope</span><strong>{state.committees.length}</strong></div><div><span>Active memberships</span><strong>{state.memberships.filter((item) => item.status === "Active").length}</strong></div><div><span>Open conflicts</span><strong>{state.conflictDeclarations.filter((item) => !item.resolvedAt && item.declaration !== "No conflict").length}</strong></div><div><span>Quorum rule versions</span><strong>{new Set(state.committees.map((item) => item.quorumRule.version)).size}</strong></div></div>
    {showCreate && <form className="workflow-note-form operations-create-form" onSubmit={create} aria-label="Create committee"><h3>Create governance body</h3><p>Define the mandate and quorum rule before adding effective memberships. Programme Assistant records begin in Draft for independent country activation.</p><div className="workflow-form-grid"><label>Committee name<input required value={draft.name} onChange={(event) => setDraft((value) => ({ ...value, name: event.target.value }))} /></label><label>Type<select value={draft.typeCode} onChange={(event) => setDraft((value) => ({ ...value, typeCode: event.target.value }))}><option>NSC</option><option>TAG</option><option>Country governance</option></select></label><label>Country programme<select required value={draft.programmeId} onChange={(event) => setDraft((value) => ({ ...value, programmeId: event.target.value }))}><option value="">Select programme</option>{state.programmes.map((item) => <option key={item.id} value={item.id}>{item.countryName} · {item.gefPhase}</option>)}</select></label><label>Minimum eligible voting members<input required min={1} type="number" value={draft.minimum} onChange={(event) => setDraft((value) => ({ ...value, minimum: Number(event.target.value) }))} /></label><label>Quorum rule version<input required value={draft.ruleVersion} onChange={(event) => setDraft((value) => ({ ...value, ruleVersion: event.target.value }))} placeholder="e.g. KEN-NSC-Q2" /></label></div><label>Mandate<textarea required rows={3} value={draft.mandate} onChange={(event) => setDraft((value) => ({ ...value, mandate: event.target.value }))} /></label><div className="operations-action-bar"><button className="button button--primary" type="submit">{role === "programme-assistant" ? "Prepare Draft committee" : "Create active committee"}</button><button className="button button--secondary" type="button" onClick={() => setShowCreate(false)}>Cancel</button></div></form>}
    <ResultMessage result={result} />
    {state.committees.length ? <div className="workflow-record-list operations-record-list">{state.committees.map((item) => <AppLink href={recordHref("committees", item.id, role)} key={item.id}><span className="workflow-record-id">{item.code}</span><span><strong>{item.name}</strong><small>{item.typeCode} · {item.mandate}</small></span><span className="workflow-stage-badge">{item.status}</span><span className="workflow-record-updated">{state.memberships.filter((member) => member.committeeId === item.id && member.status === "Active").length} current members</span><ArrowRight /></AppLink>)}</div> : <Empty title="No committees in scope" body="Committee visibility follows the active country, programme and committee appointment." />}</div>;
}

function CommitteeDetail({ role, state, committeeId }: { role: Role; state: OperationalState; committeeId: string }) {
  const committee = state.committees.find((item) => item.id === committeeId);
  const workflowRecords = useWorkflowStore((snapshot) => snapshot.records);
  const authorityContext = authorizationContextForState(state, role);
  const decisionRecords: WorkflowRecord[] = workflowRecords.filter((record) => (
    record.section === "decisions" && scopeAllows(authorityContext, record)
    && (String(record.values.committeeId || "") === committee?.id || record.links.some((link) => link.collection === "committees" && link.id === committee?.id))
  ));
  const requestedDecisionRecordId = new URLSearchParams(window.location.search).get("decision") || "";
  const initialDecisionRecordId = decisionRecords.some((record) => record.id === requestedDecisionRecordId) ? requestedDecisionRecordId : decisionRecords[0]?.id || "";
  const [memberPersonId, setMemberPersonId] = useState("");
  const [memberSeat, setMemberSeat] = useState("Member");
  const [memberVoting, setMemberVoting] = useState(true);
  const [memberEvidenceVersionId, setMemberEvidenceVersionId] = useState("");
  const [committeeDraft, setCommitteeDraft] = useState({
    name: committee?.name || "", mandate: committee?.mandate || "", minimum: committee?.quorumRule.minimum || 1,
    ruleVersion: committee?.quorumRule.version || "", status: committee?.status || "Draft"
  });
  const [decisionRecordId, setDecisionRecordId] = useState(initialDecisionRecordId);
  const [conflictPersonId, setConflictPersonId] = useState(() => {
    const memberships = state.memberships.filter((item) => item.committeeId === committeeId && item.status === "Active");
    return memberships.some((item) => item.personId === authorityContext.personId) ? authorityContext.personId || "" : memberships[0]?.personId || "";
  });
  const [conflictDeclaration, setConflictDeclaration] = useState<"No conflict" | "Potential conflict" | "Recused">("No conflict");
  const [conflictReason, setConflictReason] = useState("");
  const [conflictEvidenceVersionId, setConflictEvidenceVersionId] = useState("");
  const [conflictResolutionReason, setConflictResolutionReason] = useState("");
  const [result, setResult] = useState<ResultState>(null);
  const actions = useOperationalActions();
  if (!committee) return <Empty title="Committee unavailable" body="This committee is outside the active appointment." />;
  const memberships = state.memberships.filter((item) => item.committeeId === committee.id);
  const selectedDecision = decisionRecords.find((record) => record.id === decisionRecordId);
  const declarations = state.conflictDeclarations.filter((item) => item.committeeId === committee.id && item.decisionRecordId === decisionRecordId);
  const evidenceOptions = documentVersionOptions(state);
  const declarableMemberships = memberships.filter((member) => member.status === "Active" && member.voting && (
    !["reviewer", "nsc"].includes(role) || member.personId === authorityContext.personId
  ));
  const selectDecisionRecord = (recordId: string) => {
    setDecisionRecordId(recordId);
    const url = new URL(window.location.href);
    if (recordId) url.searchParams.set("decision", recordId); else url.searchParams.delete("decision");
    window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
  };
  const canMaintainCommittee = ["national-coordinator", "platform-admin"].includes(role) || (role === "programme-assistant" && committee.status === "Draft");
  const saveCommittee = async (event: FormEvent) => {
    event.preventDefault();
    setResult(resultFrom(await actions.updateRecord(role, "committees", committee.id, committee.version, {
      name: committeeDraft.name.trim(), mandate: committeeDraft.mandate.trim(),
      quorumRule: { version: committeeDraft.ruleVersion.trim(), minimum: committeeDraft.minimum, basis: "eligible-active-voting" },
      ...(["national-coordinator", "platform-admin"].includes(role) ? { status: committeeDraft.status } : {})
    }, "Committee mandate, quorum rule and authorized lifecycle state maintained"), "Committee governance version saved."));
  };
  const latestDeclaration = (personId: string) => [...declarations].filter((item) => item.personId === personId).sort((left, right) => right.declaredAt.localeCompare(left.declaredAt))[0];
  let scopedRoster: ReturnType<typeof decisionScopedRoster> | undefined;
  let scopedRosterError = "";
  if (selectedDecision) {
    try {
      scopedRoster = decisionScopedRoster(state, committee.id, selectedDecision);
    } catch (error) {
      scopedRosterError = error instanceof Error ? error.message : "Historical quorum evidence is unavailable.";
    }
  }
  const quorum = scopedRoster?.quorum || {
    met: false, numerator: 0, denominator: 0, minimum: committee.quorumRule.minimum,
    exclusions: [] as string[], ruleVersion: committee.quorumRule.version,
    ruleBasis: committee.quorumRule.basis, evidenceSource: "frozen-decision" as const
  };
  const exportRoster = () => {
    if (!selectedDecision) {
      setResult({ tone: "error", message: "Select an actual scoped decision record before exporting its effective roster." });
      return;
    }
    try {
      downloadText(
        `${committee.code}-${selectedDecision.id}-decision-roster.csv`,
        "text/csv;charset=utf-8",
        decisionScopedRosterCsv(state, committee.id, selectedDecision)
      );
      setResult({ tone: "success", message: "Decision-scoped effective roster and quorum evidence exported." });
    } catch (error) {
      setResult({ tone: "error", message: error instanceof Error ? error.message : "Decision-scoped roster export failed." });
    }
  };
  const addMember = async (event: FormEvent) => {
    event.preventDefault();
    setResult(resultFrom(await actions.performAction(role, "committees", committee.id, "members", committee.version, {
      personId: memberPersonId, seat: memberSeat, representation: "Country programme stakeholder", voting: memberVoting,
      startDate: new Date().toISOString().slice(0, 10), evidenceVersionId: memberEvidenceVersionId
    }, role === "programme-assistant" ? "Committee membership prepared for independent activation" : "Committee membership recorded with effective authority"), role === "programme-assistant" ? "Draft membership prepared for independent activation." : "Active committee member added."));
  };
  const membershipAction = async (membershipId: string, version: number, action: "activate" | "revoke") => setResult(resultFrom(
    await actions.performAction(role, "memberships", membershipId, action, version, {}, action === "activate" ? "Independent roster authority activated the prepared membership" : "Committee membership authority revoked with an effective audit record"),
    action === "activate" ? "Prepared membership activated." : "Membership revoked."
  ));
  const declareConflict = async (event: FormEvent) => {
    event.preventDefault();
    if (!selectedDecision) return setResult({ tone: "error", message: "Select an actual scoped decision record before recording a declaration." });
    const appointment = state.appointments.find((item) => item.personId === conflictPersonId && item.scope.programmeId === committee.programmeId && item.status === "Active" && item.approved);
    const response = await actions.createRecord(role, "conflictDeclarations", {
      status: "Active", committeeId: committee.id, personId: conflictPersonId, appointmentId: appointment?.id,
      decisionRecordId: selectedDecision.id, declaration: conflictDeclaration, reason: conflictReason.trim(),
      declaredAt: new Date().toISOString(), evidenceVersionId: conflictEvidenceVersionId,
      scope: { ...committee.scope, recordIds: [selectedDecision.id, conflictPersonId] }
    });
    setResult(resultFrom(response, "Conflict declaration recorded against the selected decision and governed evidence."));
    if (response.ok) { setConflictReason(""); setConflictEvidenceVersionId(""); }
  };
  const closeConflict = async (declarationId: string, version: number, status: "Resolved" | "Withdrawn") => {
    if (!conflictResolutionReason.trim()) return setResult({ tone: "error", message: "Enter a resolution or withdrawal reason first." });
    const response = await actions.updateRecord(role, "conflictDeclarations", declarationId, version, {
      status, resolvedAt: new Date().toISOString(), resolvedBy: authorityContext.userId
    }, conflictResolutionReason.trim());
    setResult(resultFrom(response, status === "Resolved" ? "Conflict disposition resolved and quorum recalculated." : "Declaration withdrawn with its history retained."));
    if (response.ok) setConflictResolutionReason("");
  };
  const roster = <div className="operations-roster">{memberships.map((member) => {
    const person = state.people.find((item) => item.id === member.personId);
    const declaration = latestDeclaration(member.personId);
    return <article key={member.id}><div><strong>{person?.preferredName || member.personId}</strong><small>{member.status} · {member.seat} · {member.representation} · {member.voting ? "Voting" : "Non-voting"} · {declaration ? `${declaration.declaration} · ${declaration.status} · ${declaration.id}` : "Declaration pending"}</small>{declaration?.reason && <p>{declaration.reason}</p>}{(canPerformMembershipAction(role, member.status, "activate") || canPerformMembershipAction(role, member.status, "revoke")) && <div className="operations-action-bar">{canPerformMembershipAction(role, member.status, "activate") && <button className="button button--secondary" type="button" onClick={() => membershipAction(member.id, member.version, "activate")}>Activate membership</button>}{canPerformMembershipAction(role, member.status, "revoke") && <button className="button button--secondary" type="button" onClick={() => membershipAction(member.id, member.version, "revoke")}>Revoke membership</button>}</div>}{["national-coordinator", "platform-admin"].includes(role) && declaration?.status === "Active" && <div className="operations-action-bar"><button className="button button--secondary" type="button" onClick={() => closeConflict(declaration.id, declaration.version, "Resolved")}>Resolve declaration</button><button className="button button--secondary" type="button" onClick={() => closeConflict(declaration.id, declaration.version, "Withdrawn")}>Withdraw declaration</button></div>}</div></article>;
  })}</div>;
  const tabs: Tab[] = [
    { id: "mandate", label: "Mandate", content: <><KeyValues rows={[["Committee type", committee.typeCode], ["Mandate", committee.mandate], ["Programme", committee.programmeId], ["Secretariat appointment", committee.secretariatAppointmentId || "Not linked"]]} />{canMaintainCommittee && <form className="workflow-note-form" onSubmit={saveCommittee} aria-label="Maintain committee governance"><h4>Maintain committee governance</h4><p>Programme Assistants may prepare Draft terms. National Coordinators and Platform Administrators control the effective lifecycle state.</p><label>Committee name<input required value={committeeDraft.name} onChange={(event) => setCommitteeDraft((value) => ({ ...value, name: event.target.value }))} /></label><label>Mandate<textarea required rows={4} value={committeeDraft.mandate} onChange={(event) => setCommitteeDraft((value) => ({ ...value, mandate: event.target.value }))} /></label><div className="workflow-form-grid"><label>Quorum rule version<input required value={committeeDraft.ruleVersion} onChange={(event) => setCommitteeDraft((value) => ({ ...value, ruleVersion: event.target.value }))} /></label><label>Minimum eligible voting members<input required min={1} type="number" value={committeeDraft.minimum} onChange={(event) => setCommitteeDraft((value) => ({ ...value, minimum: Number(event.target.value) }))} /></label>{["national-coordinator", "platform-admin"].includes(role) && <label>Lifecycle state<select value={committeeDraft.status} onChange={(event) => setCommitteeDraft((value) => ({ ...value, status: event.target.value }))}><option>Draft</option><option>Active</option><option>Inactive</option><option>Superseded</option></select></label>}</div><button className="button button--primary" type="submit">Save governance version</button></form>}<ResultMessage result={result} /></> },
    { id: "quorum", label: "Quorum rules", content: <><label>Scoped decision record<select required value={decisionRecordId} onChange={(event) => selectDecisionRecord(event.target.value)}><option value="">Select an actual decision record</option>{decisionRecords.map((record) => <option key={record.id} value={record.id}>{record.id} · {record.title}</option>)}</select></label>{selectedDecision && scopedRoster ? <div className={`operations-quorum ${quorum.met ? "operations-quorum--met" : "operations-quorum--not-met"}`}><UsersRound /><div><strong>{quorum.met ? "Quorum met" : "Quorum not met"}</strong><p>{quorum.numerator} eligible non-recused voting members of {quorum.denominator}; minimum {quorum.minimum} under frozen rule {quorum.ruleVersion} ({quorum.ruleBasis}). Decision item {selectedDecision.id} · {selectedDecision.title}.</p><small>{quorum.evidenceSource === "frozen-decision" ? "Rule evidence frozen on the decision record." : "Legacy rule reproduced because its persisted version still matches the current committee rule."}</small></div></div> : selectedDecision && scopedRosterError ? <div className="boundary-callout"><AlertTriangle /><div><strong>Historical quorum evidence unavailable</strong><p>{scopedRosterError}</p></div></div> : <div className="boundary-callout"><AlertTriangle /><div><strong>No scoped decision selected</strong><p>Conflict and quorum evidence cannot be recorded against a fabricated or out-of-scope identifier.</p></div></div>}{roster}{canMutateCollection(role, "conflictDeclarations", "create") && selectedDecision && declarableMemberships.length > 0 && <form className="workflow-note-form" onSubmit={declareConflict} aria-label="Record conflict declaration"><h4>Record decision-specific conflict declaration</h4><div className="workflow-form-grid"><label>Member<select required value={conflictPersonId} onChange={(event) => setConflictPersonId(event.target.value)}>{declarableMemberships.map((member) => <option key={member.id} value={member.personId}>{state.people.find((person) => person.id === member.personId)?.preferredName || member.personId} · {member.seat}</option>)}</select></label><label>Declaration<select value={conflictDeclaration} onChange={(event) => setConflictDeclaration(event.target.value as typeof conflictDeclaration)}><option>No conflict</option><option>Potential conflict</option><option>Recused</option></select></label></div><label>Reason<textarea required rows={2} value={conflictReason} onChange={(event) => setConflictReason(event.target.value)} /></label><label>Governed declaration evidence<select required value={conflictEvidenceVersionId} onChange={(event) => setConflictEvidenceVersionId(event.target.value)}><option value="">Select immutable evidence version</option>{evidenceOptions.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label><button className="button button--primary" type="submit">Record declaration</button></form>}{["national-coordinator", "platform-admin"].includes(role) && declarations.some((declaration) => declaration.status === "Active") && <label>Resolution or withdrawal reason<textarea required rows={2} value={conflictResolutionReason} onChange={(event) => setConflictResolutionReason(event.target.value)} placeholder="Required before using a declaration disposition action" /></label>}<ResultMessage result={result} /></> },
    { id: "roster", label: "Current roster", content: <>{roster}<div className="operations-action-bar"><button type="button" className="button button--secondary" disabled={!selectedDecision || Boolean(scopedRosterError)} onClick={exportRoster}><Download /> Export decision-scoped roster</button></div>{scopedRosterError && <div className="boundary-callout"><AlertTriangle /><div><strong>Export blocked</strong><p>{scopedRosterError}</p></div></div>}{canMutateCollection(role, "memberships", "create") && <form className="workflow-note-form" onSubmit={addMember}><h4>{role === "programme-assistant" ? "Prepare membership" : "Add effective membership"}</h4><p>{role === "programme-assistant" ? "Prepared terms remain Draft until a National Coordinator or Platform Administrator independently activates them." : "The authorized country or platform owner may add an active term after validating its evidence."}</p><label>Person<select required value={memberPersonId} onChange={(event) => setMemberPersonId(event.target.value)}><option value="">Select person</option>{state.people.filter((person) => !memberships.some((membership) => membership.personId === person.id && ["Draft", "Active"].includes(membership.status))).map((person) => <option key={person.id} value={person.id}>{person.preferredName}</option>)}</select></label><label>Seat<input required value={memberSeat} onChange={(event) => setMemberSeat(event.target.value)} /></label><label>Appointment evidence version<input required value={memberEvidenceVersionId} onChange={(event) => setMemberEvidenceVersionId(event.target.value)} placeholder="DV-…" /></label><label className="workflow-check"><input type="checkbox" checked={memberVoting} onChange={(event) => setMemberVoting(event.target.checked)} /><span>Voting member</span></label><button className="button button--primary" type="submit">{role === "programme-assistant" ? "Prepare membership" : "Add active membership"}</button></form>}<ResultMessage result={result} /></> },
    { id: "terms", label: "Terms & alerts", content: <div className="operations-timeline">{memberships.map((item) => <article key={item.id}><CalendarClock /><div><strong>{state.people.find((person) => person.id === item.personId)?.preferredName}</strong><p>{item.status} · {item.seat}</p><small>{formatDate(item.startDate)}–{formatDate(item.endDate)} · evidence {item.evidenceVersionId || "missing"}</small></div></article>)}</div> },
    { id: "documents", label: "Documents", content: <LinkedDocumentsPanel role={role} state={state} hostCollection="committees" hostId={committee.id} /> },
    { id: "history", label: "History", content: <AuditHistory events={state.auditEvents} collection="committees" id={committee.id} /> }
  ];
  return <div className="operational-workflow operations-detail" data-operations-detail="committee"><Header collection="committees" record={committee} title={committee.name} intro="Mandate, effective membership, conflicts, quorum and historical roster." role={role} /><Tabs tabs={tabs} initial="mandate" /></div>;
}

export function CountryProgrammeWorkspace({ role, programmeId }: { role: Role; programmeId?: string }) {
  const state = useScopedOperations(role);
  const workflowRecords = useWorkflowStore((snapshot) => snapshot.records);
  const [strategyStatus, setStrategyStatus] = useState("Draft");
  const [strategySummary, setStrategySummary] = useState("");
  const [callTitle, setCallTitle] = useState("");
  const [callFrom, setCallFrom] = useState(`${new Date().getUTCFullYear()}-01-01`);
  const [callTo, setCallTo] = useState(`${new Date().getUTCFullYear()}-12-31`);
  const [assuranceStatus, setAssuranceStatus] = useState<CountryProgramme["assurance"]["status"]>("Confirmed");
  const [assuranceNote, setAssuranceNote] = useState("");
  const [profileDraft, setProfileDraft] = useState<null | {
    countryName: string; modality: string; effectiveFrom: string; effectiveTo: string;
    landscapeRationale: string; priorPhaseLessons: string; status: string;
  }>(null);
  const [result, setResult] = useState<ResultState>(null);
  const actions = useOperationalActions();
  if (!programmeId) return <ProgrammeDirectory role={role} state={state} />;
  const programme = state.programmes.find((item) => item.id === programmeId);
  if (!programme) return <Empty title="Programme unavailable" body="The programme is outside the active UNDP programme assignment." />;
  const quality = programmeQuality(state, programme.id);
  const governanceIssues = governanceTermIssues(state, programme.id);
  const readiness = programmeReadiness(state, programme.id);
  const appointments = state.appointments.filter((item) => item.scope.programmeId === programme.id);
  const committee = state.committees.find((item) => item.programmeId === programme.id);
  const report = state.countryReports.find((item) => item.programmeId === programme.id);
  const programmeRecords = workflowRecords.filter((item) => item.scope.programmeId === programme.id);
  const calls = state.calls.filter((item) => item.programmeId === programme.id);
  const strategyOptions = (["Draft", "In review", "Approved", "Superseded"] as CountryProgramme["strategy"]["status"][]).filter((status) => canPublishProgrammeStrategy(role, status));
  const selectedStrategyStatus = strategyOptions.includes(strategyStatus as CountryProgramme["strategy"]["status"])
    ? strategyStatus as CountryProgramme["strategy"]["status"] : strategyOptions[0];
  const exportProgramme = () => downloadText(`${programme.code}-programme-profile.json`, "application/json", JSON.stringify({
    schemaVersion: "sgp-country-programme-export-v2", generatedAt: new Date().toISOString(),
    requester: authorizationContextForState(state, role), appliedScope: programme.scope, appliedFilters: { programmeId: programme.id },
    ruleVersion: "programme-health-v2-active-appointments", sourceDate: programme.source.observedAt,
    recordCounts: {
      programmes: 1, appointments: appointments.length, committees: committee ? 1 : 0, applications: programmeRecords.filter((item) => item.section === "proposals").length,
      grants: programmeRecords.filter((item) => item.section === "grants").length, calls: calls.length, reports: state.countryReports.filter((item) => item.programmeId === programme.id).length,
      qualitySignals: quality.length
    },
    profile: programme, governanceRoster: appointments.map((appointment) => ({ appointmentId: appointment.id, personId: appointment.personId, roleCode: appointment.roleCode, term: [appointment.startDate, appointment.endDate], status: appointment.status })),
    committee: committee ? { id: committee.id, code: committee.code, status: committee.status, quorumRule: committee.quorumRule } : null,
    portfolio: { applications: programmeRecords.filter((item) => item.section === "proposals").map((item) => item.id), grants: programmeRecords.filter((item) => item.section === "grants").map((item) => item.id), calls: calls.map((item) => item.id), reports: state.countryReports.filter((item) => item.programmeId === programme.id).map((item) => item.id) },
    qualitySignals: quality,
    governedDocuments: state.recordLinks.filter((link) => link.hostCollection === "programmes" && link.hostId === programme.id).map((link) => ({ linkId: link.id, documentVersionId: link.documentVersionId, purpose: link.purpose }))
  }, null, 2));
  const beginProfileEdit = () => setProfileDraft({
    countryName: programme.countryName,
    modality: programme.modality,
    effectiveFrom: programme.effectiveFrom,
    effectiveTo: programme.effectiveTo || "",
    landscapeRationale: programme.landscapeRationale,
    priorPhaseLessons: programme.priorPhaseLessons.join("\n"),
    status: programme.status
  });
  const saveProfile = async (event: FormEvent) => {
    event.preventDefault();
    if (!profileDraft) return;
    const response = await actions.updateRecord(role, "programmes", programme.id, programme.version, {
      countryName: profileDraft.countryName.trim(),
      modality: profileDraft.modality.trim(),
      effectiveFrom: profileDraft.effectiveFrom,
      effectiveTo: profileDraft.effectiveTo,
      landscapeRationale: profileDraft.landscapeRationale.trim(),
      priorPhaseLessons: profileDraft.priorPhaseLessons.split("\n").map((item) => item.trim()).filter(Boolean),
      ...(role === "platform-admin" ? { status: profileDraft.status } : {})
    }, "Country programme profile and effective period maintained");
    setResult(resultFrom(response, "Country programme profile saved as a governed version."));
    if (response.ok) setProfileDraft(null);
  };
  const addStrategyVersion = async (event: FormEvent) => {
    event.preventDefault();
    setResult(resultFrom(await actions.performAction(role, "programmes", programme.id, "strategy-versions", programme.version, {
      strategy: { status: selectedStrategyStatus, summary: strategySummary || programme.strategy.summary }
    }, `Country strategy version moved to ${selectedStrategyStatus}`), "Country strategy version added."));
  };
  const saveAssurance = async (event: FormEvent) => {
    event.preventDefault();
    setResult(resultFrom(await actions.updateRecord(role, "programmes", programme.id, programme.version, {
      assurance: { status: assuranceStatus, note: assuranceNote, agencyId: programme.agencyId, updatedAt: new Date().toISOString(), updatedBy: role }
    }, "Assigned UNDP assurance field updated"), "UNDP assurance saved as a governed programme version."));
  };
  const createCall = async (event: FormEvent) => {
    event.preventDefault();
    const callVersion = Math.max(0, ...calls.map((item) => item.callVersion)) + 1;
    const response = await actions.createRecord(role, "calls", {
      status: "Draft", programmeId: programme.id, title: callTitle, callVersion, effectiveFrom: callFrom, effectiveTo: callTo,
      eligibilityRuleVersion: `${programme.code}-ELIG-${callVersion}`, templateRequirementVersion: `SGP-${programme.gefPhase}-TEMPLATES-2026.1`,
      requiredDocumentCodes: ["D05", "D06", "D07", "D08", "D09", "D10", "D11", "D12", "D13", "D14", "D15", "D16"],
      allowedOrganizationTypes: ["CBO", "NGO", "Indigenous peoples organization"], currency: "USD", maximumRequestAmount: 50000,
      scope: { countryCode: programme.countryCode, programmeId: programme.id, agencyId: programme.agencyId }
    });
    setResult(resultFrom(response, "Draft call version created."));
    if (response.ok) setCallTitle("");
  };
  const callAction = async (callId: string, version: number, action: "open" | "close" | "cancel") => setResult(resultFrom(
    await actions.performAction(role, "calls", callId, action, version, {}, `Call ${action} authorized from the Country Programme Record`),
    `Call ${action} completed.`
  ));
  const callPanel = <><div className="operations-timeline">{calls.map((call) => {
    const gate = callReadiness(state, call.id);
    return <article key={call.id}><CalendarClock /><div><strong>{call.title} · v{call.callVersion}</strong><p>{call.status} · {formatDate(call.effectiveFrom)}–{formatDate(call.effectiveTo)} · maximum {call.currency} {call.maximumRequestAmount.toLocaleString()}</p><small>{call.eligibilityRuleVersion} · {call.templateRequirementVersion} · {call.requiredDocumentCodes.length} required document types</small>{!gate.ready && call.status === "Draft" && <p>{gate.blockers.join(" · ")}</p>}<div className="operations-action-bar">{call.status === "Draft" && ["national-coordinator", "platform-admin"].includes(role) && <button type="button" className="button button--primary" onClick={() => callAction(call.id, call.version, "open")}>Open call</button>}{call.status === "Open" && ["national-coordinator", "platform-admin"].includes(role) && <button type="button" className="button button--secondary" onClick={() => callAction(call.id, call.version, "close")}>Close call</button>}</div></div></article>;
  })}</div>{["national-coordinator", "platform-admin"].includes(role) && <form className="workflow-note-form" onSubmit={createCall}><h4>Create governed call version</h4><label>Call title<input required value={callTitle} onChange={(event) => setCallTitle(event.target.value)} /></label><label>Opens / effective from<input required type="date" value={callFrom} onChange={(event) => setCallFrom(event.target.value)} /></label><label>Closes / effective to<input required type="date" value={callTo} onChange={(event) => setCallTo(event.target.value)} /></label><button className="button button--primary" type="submit">Create Draft call</button></form>}<ResultMessage result={result} /></>;
  const canMaintainProfile = ["programme-assistant", "national-coordinator", "platform-admin"].includes(role);
  const profilePanel = canMaintainProfile ? <>{!profileDraft ? <button type="button" className="button button--secondary" onClick={beginProfileEdit}>Maintain programme profile</button> : <form className="workflow-note-form" onSubmit={saveProfile} aria-label="Maintain country programme profile"><h4>Maintain programme profile</h4><p>Country teams maintain descriptive and effective-period fields. Platform Administration alone controls the canonical lifecycle state.</p><div className="workflow-form-grid"><label>Country name<input required value={profileDraft.countryName} onChange={(event) => setProfileDraft((value) => value && ({ ...value, countryName: event.target.value }))} /></label><label>Operating modality<input required value={profileDraft.modality} onChange={(event) => setProfileDraft((value) => value && ({ ...value, modality: event.target.value }))} /></label><label>Effective from<input required type="date" value={profileDraft.effectiveFrom} onChange={(event) => setProfileDraft((value) => value && ({ ...value, effectiveFrom: event.target.value }))} /></label><label>Effective to<input required type="date" value={profileDraft.effectiveTo} onChange={(event) => setProfileDraft((value) => value && ({ ...value, effectiveTo: event.target.value }))} /></label>{role === "platform-admin" && <label>Lifecycle state<select value={profileDraft.status} onChange={(event) => setProfileDraft((value) => value && ({ ...value, status: event.target.value }))}><option>Preparing strategy</option><option>Active</option><option>Suspended</option><option>Closed</option><option>Superseded</option></select></label>}</div><label>Landscape rationale<textarea required rows={3} value={profileDraft.landscapeRationale} onChange={(event) => setProfileDraft((value) => value && ({ ...value, landscapeRationale: event.target.value }))} /></label><label>Prior-phase lessons (one per line)<textarea rows={4} value={profileDraft.priorPhaseLessons} onChange={(event) => setProfileDraft((value) => value && ({ ...value, priorPhaseLessons: event.target.value }))} /></label><div className="operations-action-bar"><button className="button button--primary" type="submit">Save programme profile</button><button className="button button--secondary" type="button" onClick={() => setProfileDraft(null)}>Cancel</button></div></form>}</> : null;
  const tabs: Tab[] = [
    { id: "overview", label: "Overview", content: <><div className="workspace-summary"><div><span>Programme status</span><strong>{programme.status}</strong></div><div><span>Strategy</span><strong>{programme.strategy.status}</strong></div><div><span>Governance roles</span><strong>{appointments.filter((item) => item.status === "Active").length}</strong></div><div><span>Quality signals</span><strong>{quality.length}</strong></div></div><div className={`boundary-callout ${readiness.ready ? "boundary-callout--success" : ""}`}>{readiness.ready ? <CheckCircle2 /> : <AlertTriangle />}<div><strong>{readiness.ready ? "Ready to open a configured call" : "Readiness gate blocked"}</strong><p>{readiness.ready ? "Programme, strategy, governance and template prerequisites resolve." : readiness.blockers.join(" · ")}</p></div></div><KeyValues rows={[["Country", `${programme.countryName} (${programme.countryCode})`], ["Region", programme.regionCode], ["GEF phase", programme.gefPhase], ["Responsible organization", programme.agencyId], ["Operating modality", programme.modality], ["Effective period", `${formatDate(programme.effectiveFrom)}–${formatDate(programme.effectiveTo)}`], ["UNDP assurance", `${programme.assurance.status} · ${programme.assurance.note}`], ["Predecessor", programme.predecessorId || "None"], ["Successor", programme.successorId || "None"], ["Landscape rationale", programme.landscapeRationale], ["Prior-phase lessons", programme.priorPhaseLessons.join("; ")]]} />{profilePanel}{role === "cpmt" && <form className="workflow-note-form" onSubmit={saveAssurance}><h4>Assigned UNDP assurance fields</h4><label>Assurance status<select value={assuranceStatus} onChange={(event) => setAssuranceStatus(event.target.value as CountryProgramme["assurance"]["status"])}><option>Not reviewed</option><option>Confirmed</option><option>Exception</option></select></label><label>Assurance note<textarea rows={3} required value={assuranceNote} onChange={(event) => setAssuranceNote(event.target.value)} /></label><button className="button button--primary" type="submit">Save UNDP assurance</button><small>Other canonical programme fields remain read-only for this function.</small></form>}<div className="operations-action-bar"><button type="button" className="button button--secondary" onClick={exportProgramme}><Download /> Export programme profile & manifest</button></div><ResultMessage result={result} /></> },
    { id: "strategy", label: "Strategy & alignment", content: <><KeyValues rows={[["Strategy version", `v${programme.strategy.version} · ${programme.strategy.status}`], ["Summary", programme.strategy.summary], ["National priorities", programme.strategy.priorities.join("; ")], ["Focal areas", programme.strategy.focalAreas.join(", ")], ["Target groups", programme.strategy.targetGroups.join(", ")], ["Target geographies", programme.strategy.targetGeographies.join(", ")], ["Selection criteria", programme.strategy.selectionCriteria.join("; ")]]} /><div className="operations-timeline">{[...programme.strategyVersions].reverse().map((version) => <article key={`${version.version}-${version.createdAt}`}><History /><div><strong>Strategy v{version.version} · {version.status}</strong><p>{version.summary}</p><small>Created {formatDateTime(version.createdAt)} by {version.createdBy}{version.approvedAt ? ` · approved ${formatDateTime(version.approvedAt)}` : ""}</small></div></article>)}</div>{strategyOptions.length > 0 && <form className="workflow-note-form" onSubmit={addStrategyVersion}><h4>Create strategy version</h4><label>State<select value={selectedStrategyStatus} onChange={(event) => setStrategyStatus(event.target.value)}>{strategyOptions.map((status) => <option key={status}>{status}</option>)}</select></label><label>Version summary<textarea rows={3} value={strategySummary} onChange={(event) => setStrategySummary(event.target.value)} placeholder={programme.strategy.summary} /></label><button className="button button--primary" type="submit">Add immutable version</button></form>}<ResultMessage result={result} /></> },
    { id: "portfolio", label: "Portfolio & calls", content: <><KeyValues rows={[["Applications", programmeRecords.filter((item) => item.section === "proposals").length], ["Assigned reviews", programmeRecords.filter((item) => item.section === "reviews").length], ["Grants", programmeRecords.filter((item) => item.section === "grants").length], ["Open delivery risks", programmeRecords.filter((item) => ["monitoring", "safeguards"].includes(item.section) && item.stageIndex < WORKFLOW_DEFINITIONS[item.section].stages.length - 1).length], ["Call versions", calls.length]]} />{callPanel}</> },
    { id: "governance", label: "Governance & roles", content: <><div className="operations-timeline">{appointments.map((item) => <article key={item.id}><UserRound /><div><strong>{item.roleCode} · {state.people.find((person) => person.id === item.personId)?.preferredName || item.personId}</strong><p>{item.authority.join(" · ")}</p><small>{item.status} · {formatDate(item.startDate)}–{formatDate(item.endDate)} · evidence {item.evidenceVersionId || "missing"}</small></div></article>)}</div>{governanceIssues.length > 0 && <div className="operations-issue-list">{governanceIssues.map((issue) => <AppLink href={issue.href} key={issue.id}><AlertTriangle /><span><strong>{issue.label}</strong><small>Open the effective appointment or membership term.</small></span><ArrowRight /></AppLink>)}</div>}{committee && <AppLink className="button button--secondary" href={recordHref("committees", committee.id, role)}>Open {committee.name}</AppLink>}</> },
    { id: "reporting", label: "Results & reporting", content: report ? <><KeyValues rows={[["Current report", report.code], ["Reporting year", report.reportingYear], ["Status", report.status], ["Eligible project sources", report.sourceProjects.filter((item) => item.eligible).length], ["Validated project sources", report.sourceProjects.filter((item) => item.validated).length]]} /><AppLink className="button button--secondary" href={recordHref("amr", report.id, role)}>Open country report</AppLink></> : <Empty title="No current country report" body="An open reporting cycle can create the first country report." /> },
    { id: "documents", label: "Documents & templates", content: <><KeyValues rows={[["Country strategy document code", "D01"], ["Programme-scoped linked versions", linkedDocuments(state, "programmes", programme.id).length], ["Version policy", "Superseded file versions remain immutable and downloadable by their cited version ID."]]} /><LinkedDocumentsPanel role={role} state={state} hostCollection="programmes" hostId={programme.id} /></> },
    { id: "quality", label: "Data quality", content: quality.length ? <div className="operations-issue-list">{quality.map((item) => <AppLink href={item.href} key={item.id}><AlertTriangle /><span><strong>{item.label}</strong><small>{item.severity} · open the responsible record</small></span><ArrowRight /></AppLink>)}</div> : <div className="success-state compact-success"><CheckCircle2 /><h3>No current programme-quality issue</h3><p>All deterministic checks currently pass.</p></div> },
    { id: "history", label: "History", content: <AuditHistory events={state.auditEvents} collection="programmes" id={programme.id} /> }
  ];
  return <div className="operational-workflow operations-detail" data-operations-detail="programme"><Header collection="programmes" record={programme} title={`${programme.countryName} ${programme.gefPhase} Country Programme`} intro="Canonical, effective-dated programme record connecting strategy, governance, portfolio, reporting and evidence." role={role} /><Tabs tabs={tabs} /></div>;
}

function ProgrammeDirectory({ role, state }: { role: Role; state: OperationalState }) {
  const actions = useOperationalActions();
  const [showCreate, setShowCreate] = useState(false);
  const [result, setResult] = useState<ResultState>(null);
  const defaultCountry = state.programmes[0];
  const startYear = Math.max(new Date().getUTCFullYear(), ...state.programmes.map((item) => Number(item.effectiveTo?.slice(0, 4) || 0) + 1));
  const [draft, setDraft] = useState({
    countryCode: defaultCountry?.countryCode || "", countryName: defaultCountry?.countryName || "", regionCode: defaultCountry?.regionCode || "",
    gefPhase: "OP9", modality: defaultCountry?.modality || "UNDP direct implementation", effectiveFrom: `${startYear}-01-01`, effectiveTo: `${startYear + 4}-12-31`,
    landscapeRationale: "", priorPhaseLessons: ""
  });
  const createProgramme = async (event: FormEvent) => {
    event.preventDefault();
    const response = await actions.createRecord(role, "programmes", {
      status: "Preparing strategy",
      countryCode: draft.countryCode.trim().toUpperCase(), countryName: draft.countryName.trim(), regionCode: draft.regionCode.trim().toUpperCase(), gefPhase: draft.gefPhase.trim().toUpperCase(),
      agencyId: "UNDP", modality: draft.modality.trim(), effectiveFrom: draft.effectiveFrom, effectiveTo: draft.effectiveTo,
      landscapeRationale: draft.landscapeRationale.trim(), priorPhaseLessons: draft.priorPhaseLessons.split("\n").map((item) => item.trim()).filter(Boolean),
      assurance: { status: "Not reviewed", note: "UNDP assurance is pending.", agencyId: "UNDP" },
      strategy: { version: 1, status: "Draft", summary: "", priorities: [], focalAreas: [], targetGroups: [], targetGeographies: [], selectionCriteria: [] },
      strategyVersions: [], scope: { countryCode: draft.countryCode.trim().toUpperCase(), agencyId: "UNDP" }
    });
    if (response.ok && response.value) navigateTo(recordHref("programmes", response.value, role));
    else setResult(resultFrom(response, "Country programme created."));
  };
  const canCreate = canMutateCollection(role, "programmes", "create");
  return <div className="operational-workflow operations-directory" data-operations-page="programmes"><DirectoryHeader title="Country Programmes" intro="Assignment-scoped programme health, readiness, governance and reporting status." canCreate={canCreate} onCreate={() => setShowCreate((value) => !value)} />
    {showCreate && canCreate && <form className="workflow-note-form operations-create-form" onSubmit={createProgramme} aria-label="Create country programme"><h3>Create the next programme period</h3><p>The record starts in Preparing strategy. Country teams complete its profile and strategy; CPMT records assurance; Platform Administration controls activation.</p><div className="workflow-form-grid"><label>Country code<input required minLength={3} maxLength={3} value={draft.countryCode} onChange={(event) => setDraft((value) => ({ ...value, countryCode: event.target.value }))} /></label><label>Country name<input required value={draft.countryName} onChange={(event) => setDraft((value) => ({ ...value, countryName: event.target.value }))} /></label><label>Region code<input required value={draft.regionCode} onChange={(event) => setDraft((value) => ({ ...value, regionCode: event.target.value }))} /></label><label>GEF phase<input required value={draft.gefPhase} onChange={(event) => setDraft((value) => ({ ...value, gefPhase: event.target.value }))} /></label><label>Operating modality<input required value={draft.modality} onChange={(event) => setDraft((value) => ({ ...value, modality: event.target.value }))} /></label><label>Effective from<input required type="date" value={draft.effectiveFrom} onChange={(event) => setDraft((value) => ({ ...value, effectiveFrom: event.target.value }))} /></label><label>Effective to<input required type="date" value={draft.effectiveTo} onChange={(event) => setDraft((value) => ({ ...value, effectiveTo: event.target.value }))} /></label></div><label>Landscape rationale<textarea required rows={3} value={draft.landscapeRationale} onChange={(event) => setDraft((value) => ({ ...value, landscapeRationale: event.target.value }))} /></label><label>Prior-phase lessons (one per line)<textarea rows={4} value={draft.priorPhaseLessons} onChange={(event) => setDraft((value) => ({ ...value, priorPhaseLessons: event.target.value }))} /></label><div className="operations-action-bar"><button className="button button--primary" type="submit">Create programme record</button><button className="button button--secondary" type="button" onClick={() => setShowCreate(false)}>Cancel</button></div></form>}
    <ResultMessage result={result} />
    {state.programmes.length ? <div className="workflow-record-list operations-record-list">{state.programmes.map((item) => {
      const issues = programmeQuality(state, item.id);
      return <AppLink href={recordHref("programmes", item.id, role)} key={item.id}><span className="workflow-record-id">{item.code}</span><span><strong>{item.countryName} {item.gefPhase}</strong><small>{item.regionCode} · {item.modality} · strategy {item.strategy.status}</small></span><span className="workflow-stage-badge">{item.status}</span><span className="workflow-record-updated">{issues.length ? `${issues.length} quality signal(s)` : "Ready"}</span><ArrowRight /></AppLink>;
    })}</div> : <Empty title="No programmes in scope" body="Programme visibility is derived from the active assignment rather than access level." />}</div>;
}

export function AmrWorkspace({ role, reportId }: { role: Role; reportId?: string }) {
  const state = useScopedOperations(role);
  if (!reportId) return <AmrDirectory role={role} state={state} />;
  const report = state.countryReports.find((item) => item.id === reportId);
  if (!report) return <Empty title="Country report unavailable" body="This report is outside the active programme or reporting assignment." />;
  return <AmrDetail role={role} state={state} report={report} />;
}

function AmrDirectory({ role, state }: { role: Role; state: OperationalState }) {
  const activeCycle = [...state.reportingCycles].filter((item) => item.status === "Open").sort((left, right) => right.reportingYear - left.reportingYear)[0];
  const assignments = activeCycle ? reportingCycleAssignmentReadiness(state, activeCycle).countries : [];
  const countries = activeCycle ? activeCycle.scopeCountries.flatMap((countryCode) => {
    const programme = state.programmes.find((item) => item.countryCode === countryCode && activeCycle.programmeIds.includes(item.id));
    if (!programme) return [];
    const report = state.countryReports.find((item) => item.cycleId === activeCycle.id && item.programmeId === programme.id);
    const assignment = assignments.find((item) => item.countryCode === countryCode);
    const responsible = role === "cpmt" ? assignment?.validatorAppointmentIds : assignment?.preparerAppointmentIds;
    return [{ countryCode, programme, report, cycle: activeCycle, issues: report ? countryReportCoverageIssues(state, report) : [{ code: "missing-report", severity: "blocking", message: "No country report has been opened for this configured country." }], responsible: responsible || [] }];
  }) : state.countryReports.map((report) => {
    const programme = state.programmes.find((item) => item.id === report.programmeId)!;
    const cycle = state.reportingCycles.find((item) => item.id === report.cycleId);
    return { countryCode: report.scope.countryCode || programme.countryCode, programme, report, cycle, issues: countryReportCoverageIssues(state, report), responsible: [] as string[] };
  });
  const reports = countries.filter((item): item is typeof item & { report: CountryReport } => Boolean(item.report));
  const missingReports = countries.filter((item) => !item.report);
  const [showCreate, setShowCreate] = useState(false);
  const [programmeId, setProgrammeId] = useState(missingReports[0]?.programme.id || "");
  const [result, setResult] = useState<ResultState>(null);
  const actions = useOperationalActions();
  const canOpenReport = role === "national-coordinator" && Boolean(activeCycle && missingReports.length);
  const openReport = async (event: FormEvent) => {
    event.preventDefault();
    const selected = missingReports.find((item) => item.programme.id === programmeId);
    if (!selected || !activeCycle) return setResult({ tone: "error", message: "Select a configured country programme without an active report." });
    const response = await actions.createRecord(role, "countryReports", {
      status: "Projects selected",
      programmeId: selected.programme.id,
      cycleId: activeCycle.id,
      reportingYear: activeCycle.reportingYear,
      sourceProjects: [],
      narratives: { progress: "", inclusion: "", broaderContributions: "" },
      scope: { countryCode: selected.countryCode, programmeId: selected.programme.id, agencyId: "UNDP" }
    });
    if (response.ok && response.value) navigateTo(recordHref("amr", response.value, role));
    else setResult(resultFrom(response, "Country report opened."));
  };
  return <div className="operational-workflow operations-directory" data-operations-page="amr"><DirectoryHeader title="AMR and Annual Reporting" intro="Country reports resolve an active reporting cycle, eligible project sources and immutable aggregation snapshots." canCreate={canOpenReport} onCreate={() => setShowCreate((value) => !value)} />
    <div className="workspace-summary" data-amr-progress="scoped"><div><span>Country coverage</span><strong>{reports.length}/{countries.length}</strong></div><div><span>Open cycle</span><strong>{activeCycle?.reportingYear || "—"}</strong></div><div><span>Material issues</span><strong>{countries.reduce((total, item) => total + item.issues.length, 0)}</strong></div><div><span>Locked outputs</span><strong>{reports.filter((item) => item.report.status === "Locked").length}</strong></div></div>
    {showCreate && canOpenReport && <form className="workflow-note-form operations-create-form" onSubmit={openReport} aria-label="Open country annual report"><h3>Open country report</h3><p>The reporting cycle and country programme are fixed here. Eligible, country-validated project results are added to the basket before aggregation.</p><label>Country programme<select required value={programmeId} onChange={(event) => setProgrammeId(event.target.value)}><option value="">Select configured programme</option>{missingReports.map((item) => <option key={item.programme.id} value={item.programme.id}>{item.programme.countryName} · {activeCycle?.reportingYear}</option>)}</select></label><div className="operations-action-bar"><button className="button button--primary" type="submit">Open report</button><button className="button button--secondary" type="button" onClick={() => setShowCreate(false)}>Cancel</button></div></form>}
    <ResultMessage result={result} />
    <div className="operations-data-table"><table aria-label="Assignment-scoped annual-report progress"><thead><tr><th>Country</th><th>Stage</th><th>Due date</th><th>Material issues</th><th>Last activity</th><th>Responsible appointment</th></tr></thead><tbody>{countries.map((item) => <tr key={item.countryCode}><td>{item.countryCode} · {item.programme.countryName}</td><td>{item.report?.status || "Not opened"}</td><td>{formatDate(item.cycle?.countryDueAt)}</td><td>{item.issues.length}</td><td>{item.report ? formatDateTime(item.report.updatedAt) : "No report activity"}</td><td>{item.responsible.join(", ") || "Unresolved"}</td></tr>)}</tbody></table></div>
    {reports.length ? <div className="workflow-record-list operations-record-list">{reports.map(({ report, cycle, issues, responsible }) => <AppLink href={recordHref("amr", report.id, role)} key={report.id}><span className="workflow-record-id">{report.code}</span><span><strong>{state.programmes.find((programme) => programme.id === report.programmeId)?.countryName || report.programmeId} AMR {report.reportingYear}</strong><small>{issues.length} material issue(s) · responsible {responsible.join(", ") || "unresolved"}</small></span><span className="workflow-stage-badge">{report.status}</span><span className="workflow-record-updated">Due {formatDate(cycle?.countryDueAt)} · activity {formatDateTime(report.updatedAt)}</span><ArrowRight /></AppLink>)}</div> : <Empty title="No country reports" body="An authorized country team can create a report from an open reporting cycle." />}</div>;
}

function AmrDetail({ role, state, report }: { role: Role; state: OperationalState; report: CountryReport }) {
  const workflowRecords = useWorkflowStore((snapshot) => snapshot.records);
  const initialExampleSource = report.sourceProjects.find((source) => source.eligible && source.validated && !report.representativeExampleDetails.some((example) => example.projectId === source.projectId));
  const initialEvidenceOptions = new Set(documentVersionOptions(state).map((item) => item.id));
  const [result, setResult] = useState<ResultState>(null);
  const [adjustmentProjectId, setAdjustmentProjectId] = useState(report.sourceProjects[0]?.projectId || "");
  const [adjustmentInclude, setAdjustmentInclude] = useState(true);
  const [adjustmentCategory, setAdjustmentCategory] = useState("Eligibility exception");
  const [adjustmentEvidenceVersionId, setAdjustmentEvidenceVersionId] = useState(state.documents.flatMap((document) => document.versions)[0]?.id || "");
  const [adjustmentReason, setAdjustmentReason] = useState("");
  const [narratives, setNarratives] = useState(report.narratives);
  const [exampleProjectId, setExampleProjectId] = useState(initialExampleSource?.projectId || "");
  const [exampleEvidenceVersionIds, setExampleEvidenceVersionIds] = useState<string[]>(initialExampleSource?.evidenceVersionIds.filter((id) => initialEvidenceOptions.has(id)) || []);
  const [exampleReason, setExampleReason] = useState("");
  const [exampleConsent, setExampleConsent] = useState<"Cleared" | "Conditional" | "Not cleared">("Conditional");
  const [exampleSafety, setExampleSafety] = useState<"Safe" | "Restricted" | "Review required">("Review required");
  const [exampleEditorialNotes, setExampleEditorialNotes] = useState("");
  const [examplePublicOutput, setExamplePublicOutput] = useState(false);
  const [selectedResultVersionIds, setSelectedResultVersionIds] = useState<string[]>([]);
  const actions = useOperationalActions();
  const cycle = state.reportingCycles.find((item) => item.id === report.cycleId);
  const programme = state.programmes.find((item) => item.id === report.programmeId);
  const coverageIssues = countryReportCoverageIssues(state, report);
  const evidenceOptions = documentVersionOptions(state);
  const selectableExampleSources = report.sourceProjects.filter((source) => source.eligible && source.validated && !report.representativeExampleDetails.some((example) => example.projectId === source.projectId));
  const selectedExampleSource = selectableExampleSources.find((source) => source.projectId === exampleProjectId);
  const authorityContext = authorizationContextForState(state, role);
  const canPrepareContent = countryReportPreparationMutationIssues(role, report, { narratives: report.narratives }, authorityContext).length === 0;
  const canEditExamples = canPrepareContent;
  const canAdjustBasket = canAdjustCountryReport(role, report.status, authorityContext);
  const resultSourceOptions = useMemo(
    () => amrResultSourceOptions(report, cycle, state, workflowRecords),
    [cycle, report, state, workflowRecords]
  );
  const lineageIssues = cycle ? amrResultSourceLineageIssues(report, cycle, state, workflowRecords) : ["The reporting-cycle configuration cannot be resolved."];
  const freeze = async () => setResult(resultFrom(await actions.freezeCountryReport(role, report, workflowRecords), "Aggregation snapshot frozen from validated source versions."));
  const transition = async (status: string) => setResult(resultFrom(await actions.transitionRecord(role, "countryReports", report.id, report.version, status, `Country report moved to ${status}`), `Country report moved to ${status}.`));
  const generateOutputs = async () => setResult(resultFrom(await actions.performAction(role, "countryReports", report.id, "outputs", report.version, { idempotencyKey: `outputs:${report.snapshot?.id}` }, "Generate reconciled annual-report outputs from the locked snapshot"), "DOCX, XLSX, PDF and machine-readable output versions generated from the locked snapshot."));
  const reopen = async () => setResult(resultFrom(await actions.performAction(role, "countryReports", report.id, "reopen", report.version, {}, "Reopen locked submission as a governed superseding report"), "A new superseding report was created; the locked version remains immutable."));
  const addAdjustment = async (event: FormEvent) => {
    event.preventDefault();
    const response = await actions.performAction(role, "countryReports", report.id, "adjustments", report.version, { projectId: adjustmentProjectId, include: adjustmentInclude, category: adjustmentCategory, evidenceVersionIds: [adjustmentEvidenceVersionId] }, adjustmentReason);
    setResult(resultFrom(response, "Controlled basket adjustment recorded; any prior snapshot was retained in history and invalidated."));
  };
  const syncResultSources = async (event: FormEvent) => {
    event.preventDefault();
    if (!selectedResultVersionIds.length) return setResult({ tone: "error", message: "Select at least one validated frozen result version." });
    const response = await actions.syncCountryReportSources(role, report, selectedResultVersionIds, workflowRecords);
    setResult(resultFrom(response, "Exact frozen result versions were added to the annual-report basket with server-derived lineage."));
    if (response.ok) setSelectedResultVersionIds([]);
  };
  const saveNarratives = async (event: FormEvent) => {
    event.preventDefault();
    const overLimit = (Object.keys(narratives) as Array<keyof typeof narratives>).filter((key) => wordCount(narratives[key]) > report.narrativeGovernance[key].maxWords);
    if (overLimit.length) return setResult({ tone: "error", message: `Reduce the following responses to their configured word limits: ${overLimit.join(", ")}.` });
    setResult(resultFrom(await actions.updateRecord(role, "countryReports", report.id, report.version, { narratives }, "Versioned AMR narrative responses updated within configured limits"), "Narrative responses saved with guidance, limits and source links."));
  };
  const toggleExamplePublic = async (projectId: string) => {
    const current = report.representativeExampleDetails.find((example) => example.projectId === projectId);
    if (current && !current.includeInPublicOutputs && (current.consentStatus !== "Cleared" || current.publicSafetyStatus !== "Safe")) {
      return setResult({ tone: "error", message: "Public output requires cleared consent and a Safe public-safety decision." });
    }
    const representativeExampleDetails = report.representativeExampleDetails.map((example) => example.projectId === projectId ? { ...example, includeInPublicOutputs: !example.includeInPublicOutputs } : example);
    setResult(resultFrom(await actions.updateRecord(role, "countryReports", report.id, report.version, { representativeExampleDetails }, "Representative-example public output treatment updated"), "Representative-example publication treatment saved independently."));
  };
  const removeRepresentativeExample = async (projectId: string) => {
    const representativeExampleDetails = report.representativeExampleDetails.filter((example) => example.projectId !== projectId);
    setResult(resultFrom(
      await actions.updateRecord(role, "countryReports", report.id, report.version, { representativeExampleDetails }, "Erroneously selected representative example removed before report freeze"),
      "Representative example removed from the report; its source result remains in the eligible project basket."
    ));
  };
  const selectExampleSource = (projectId: string) => {
    const source = selectableExampleSources.find((item) => item.projectId === projectId);
    const availableIds = new Set(evidenceOptions.map((item) => item.id));
    setExampleProjectId(projectId);
    setExampleEvidenceVersionIds(source?.evidenceVersionIds.filter((id) => availableIds.has(id)) || []);
  };
  const addRepresentativeExample = async (event: FormEvent) => {
    event.preventDefault();
    if (!selectedExampleSource) return setResult({ tone: "error", message: "Select an eligible, country-validated source result." });
    if (!exampleEvidenceVersionIds.length) return setResult({ tone: "error", message: "Select at least one immutable governed evidence version." });
    if (examplePublicOutput && (exampleConsent !== "Cleared" || exampleSafety !== "Safe")) {
      return setResult({ tone: "error", message: "Public output requires cleared consent and a Safe public-safety decision." });
    }
    const detail = {
      projectId: selectedExampleSource.projectId, resultRecordId: selectedExampleSource.resultRecordId,
      evidenceVersionIds: exampleEvidenceVersionIds, inclusionReason: exampleReason.trim(), consentStatus: exampleConsent,
      publicSafetyStatus: exampleSafety, editorialNotes: exampleEditorialNotes.trim(), includeInPublicOutputs: examplePublicOutput
    };
    const response = await actions.updateRecord(role, "countryReports", report.id, report.version, {
      representativeExamples: [...new Set([...report.representativeExamples, selectedExampleSource.projectId])],
      representativeExampleDetails: [...report.representativeExampleDetails, detail]
    }, "Eligible validated result added as a representative AMR example with consent, safety and publication decisions");
    setResult(resultFrom(response, "Representative example added with governed source, evidence and publication treatment."));
    if (response.ok) {
      setExampleProjectId(""); setExampleEvidenceVersionIds([]); setExampleReason("");
      setExampleConsent("Conditional"); setExampleSafety("Review required"); setExampleEditorialNotes(""); setExamplePublicOutput(false);
    }
  };
  const sourceTable = <div className="operations-data-table" role="region" aria-label="Eligible project basket" tabIndex={0}><table><thead><tr><th>Project</th><th>Result version</th><th>Lineage</th><th>Indicator</th><th>Value</th><th>Evidence</th><th>Validated</th><th>Included</th></tr></thead><tbody>{report.sourceProjects.map((item) => <tr key={item.projectId} data-result-version-id={item.resultVersionId || "legacy-import"}><td>{item.projectId}</td><td><AppLink href={recordHref("results", item.resultRecordId, role)}>{item.resultVersionId || `${item.resultRecordId} · v${item.resultVersion}`}</AppLink></td><td><span className="badge">{item.resultVersionId ? "Governed frozen version" : "Migrated source"}</span><small>{item.sourceChecksum.slice(0, 24)}</small></td><td>{item.indicatorCode}</td><td>{item.value.toLocaleString()} {item.unit}</td><td>{item.evidenceVersionIds.length ? item.evidenceVersionIds.join(", ") : "Missing"}</td><td>{item.validated ? "Yes" : "No"}</td><td>{report.snapshot?.includedProjectIds.includes(item.projectId) ? "Snapshot" : item.eligible ? "Candidate" : "Excluded"}</td></tr>)}</tbody></table></div>;
  const tabs: Tab[] = [
    { id: "overview", label: "Overview", content: <><div className="workspace-summary"><div><span>Reporting year</span><strong>{report.reportingYear}</strong></div><div><span>Candidate projects</span><strong>{report.candidateEvaluation.candidateProjectIds.length}</strong></div><div><span>Snapshot projects</span><strong>{report.snapshot?.projectCount || 0}</strong></div><div><span>Validation issues</span><strong>{coverageIssues.length + lineageIssues.length}</strong></div></div><KeyValues rows={[["Country programme", `${programme?.countryName || report.programmeId} · ${programme?.gefPhase || ""}`], ["Reporting cycle", cycle ? `${cycle.title} · ${cycle.status}` : "Cycle unavailable"], ["Candidate evaluation", `${report.candidateEvaluation.ruleVersion} · ${formatDateTime(report.candidateEvaluation.evaluatedAt)}`], ["Rule versions", cycle ? `${cycle.eligibilityRuleVersion} · ${cycle.indicatorSetVersion} · ${cycle.validationRuleVersion}` : "Unresolved"], ["Country deadline", formatDateTime(cycle?.countryDueAt)], ["Supersedes", report.supersedesId || "None"], ["Superseded by", report.supersededById || "None"]]} /><div className="operations-action-bar">{canFreezeCountryReport(role, report.status, authorityContext) && <button type="button" className="button button--secondary" onClick={freeze}><RefreshCw /> Freeze snapshot</button>}{["Country endorsed", "CPMT validated", "Returned", "Locked", "Superseded"].filter((status) => canTransitionOperationalRecord(role, "countryReports", report.status, status, undefined, authorityContext)).map((status) => <button type="button" className="button button--primary" key={status} onClick={() => transition(status)}>{status === "Locked" ? <LockKeyhole /> : <CheckCircle2 />}{status}</button>)}{role === "platform-admin" && report.status === "Locked" && <button type="button" className="button button--secondary" onClick={reopen}><RefreshCw /> Reopen as superseding report</button>}</div>{report.reopenImpact && <KeyValues rows={[["Reopen reason", report.reopenImpact.reason], ["Source snapshot", report.reopenImpact.sourceSnapshotId], ["Retained outputs", report.reopenImpact.retainedOutputIds.join(", ") || "None"], ["Affected records", report.reopenImpact.affectedRecordIds.join(", ")]]} />}<ResultMessage result={result} /></> },
    { id: "basket", label: "Eligible project basket", content: <>{sourceTable}{canAdjustBasket && <form className="workflow-note-form" data-amr-result-source-picker onSubmit={syncResultSources}><h4>Add validated result versions</h4><p>The server resolves every value from the selected immutable result version. Amounts, evidence and checksums cannot be supplied or overridden here.</p><label>Validated result versions<select multiple required value={selectedResultVersionIds} onChange={(event) => setSelectedResultVersionIds(Array.from(event.currentTarget.selectedOptions, (option) => option.value))}>{resultSourceOptions.map((option) => <option key={option.version.id} value={option.version.id}>{option.label} · {option.source.projectId}</option>)}</select><small>Use Command/Ctrl to select multiple results. A newer selected version refreshes the same grant row.</small></label><button className="button button--primary" type="submit" disabled={!selectedResultVersionIds.length}>Add or refresh selected results</button>{resultSourceOptions.length === 0 && <small>No current frozen result version passes this report's scope, year, indicator, evidence and validation rules.</small>}</form>}{report.adjustments.length > 0 && <div className="operations-timeline">{report.adjustments.map((adjustment) => <article key={`${adjustment.projectId}-${adjustment.at}`}><GitCompareArrows /><div><strong>{adjustment.include ? "Included" : "Excluded"} · {adjustment.projectId}</strong><p>{adjustment.category}: {adjustment.reason}</p><small>Evidence {adjustment.evidenceVersionIds.join(", ")} · {formatDateTime(adjustment.at)}</small></div></article>)}</div>}{canAdjustBasket && <form className="workflow-note-form" onSubmit={addAdjustment}><h4>Controlled inclusion adjustment</h4><label>Project<select value={adjustmentProjectId} onChange={(event) => setAdjustmentProjectId(event.target.value)}>{report.sourceProjects.map((item) => <option value={item.projectId} key={item.projectId}>{item.projectId} · {item.indicatorCode}</option>)}</select></label><label>Decision<select value={adjustmentInclude ? "include" : "exclude"} onChange={(event) => setAdjustmentInclude(event.target.value === "include")}><option value="include">Include</option><option value="exclude">Exclude</option></select></label><label>Category<select value={adjustmentCategory} onChange={(event) => setAdjustmentCategory(event.target.value)}><option>Eligibility exception</option><option>Reporting-period exception</option><option>Data-quality exclusion</option><option>Authorized initiative exception</option></select></label><label>Governed evidence<select required value={adjustmentEvidenceVersionId} onChange={(event) => setAdjustmentEvidenceVersionId(event.target.value)}>{state.documents.flatMap((document) => document.versions.map((version) => <option key={version.id} value={version.id}>{document.documentCode} · {version.versionLabel}</option>))}</select></label><label>Reason<textarea required rows={2} maxLength={500} value={adjustmentReason} onChange={(event) => setAdjustmentReason(event.target.value)} /></label><button className="button button--primary" type="submit">Record adjustment</button></form>}<ResultMessage result={result} /></> },
    { id: "validation", label: "Validation issues", content: coverageIssues.length || lineageIssues.length ? <div className="operations-issue-list">{coverageIssues.map((issue, index) => <AppLink href={issue.href} key={`${issue.code}-${issue.projectId || issue.fieldName || index}`}><AlertTriangle /><span><strong>{issue.code.replaceAll("-", " ")} · {issue.projectId || issue.fieldName || report.code}</strong><small>{issue.severity} · {issue.message}</small></span><ArrowRight /></AppLink>)}{lineageIssues.map((issue) => <article key={issue}><AlertTriangle /><span><strong>result lineage</strong><small>blocking · {issue}</small></span></article>)}</div> : <div className="success-state compact-success"><CheckCircle2 /><h3>All coverage checks pass</h3><p>Eligible projects, result versions, evidence, co-financing, corrections and status are consistent.</p></div> },
    { id: "indicators", label: "Aggregated indicators", content: report.snapshot ? <><KeyValues rows={Object.entries(report.snapshot.indicatorTotals).map(([key, value]) => [key, value.toLocaleString()])} /><div className="operations-data-table"><table><thead><tr><th>Indicator/version</th><th>Period</th><th>Unit</th><th>Disaggregation</th><th>Total</th></tr></thead><tbody>{Object.entries(report.snapshot.indicatorGroups).map(([key, group]) => <tr key={key}><td>{group.indicatorCode} · {group.indicatorVersion}</td><td>{group.reportingPeriod}</td><td>{group.unit}</td><td>{Object.entries(group.disaggregation).map(([name, value]) => `${name}: ${value}`).join(", ") || "None"}</td><td>{group.value.toLocaleString()}</td></tr>)}</tbody></table></div><KeyValues rows={[["Eligibility rules", report.snapshot.eligibilityRuleVersion], ["Indicator set", report.snapshot.indicatorSetVersion], ["Template set", report.snapshot.templateSetVersion], ["Validation rules", report.snapshot.validationRuleVersion], ["Adjustment checksum", report.snapshot.adjustmentChecksum]]} /></> : <Empty title="No frozen aggregation" body="Freeze the eligible basket to create deterministic indicator totals." /> },
    { id: "cofinancing", label: "Co-financing", content: <KeyValues rows={[["Validated actuals", (report.snapshot?.cofinancingActual || 0).toLocaleString(undefined, { style: "currency", currency: "USD" })], ["Rule", "Only included, validated project actuals aggregate; commitments are reported separately."]]} /> },
    { id: "narratives", label: "Narratives", content: <form className="workflow-note-form" onSubmit={saveNarratives}>{(Object.keys(narratives) as Array<keyof typeof narratives>).map((key) => { const governance = report.narrativeGovernance[key]; const count = wordCount(narratives[key]); return <label key={key}>{key.replaceAll(/([A-Z])/g, " $1")}<small>{governance.guidanceVersion} · cited sources: {governance.sourceLinks.join(", ") || "required before endorsement"}</small><textarea rows={5} value={narratives[key]} disabled={!canPrepareContent} aria-invalid={count > governance.maxWords} onChange={(event) => setNarratives((current) => ({ ...current, [key]: event.target.value }))} /><small className={count > governance.maxWords ? "validation-error" : ""}>{count} of {governance.maxWords} words</small></label>; })}{canPrepareContent && <button className="button button--primary" type="submit">Save narrative version</button>}<ResultMessage result={result} /></form> },
    { id: "examples", label: "Representative examples", content: <>{report.representativeExampleDetails.length ? <div className="operations-timeline">{report.representativeExampleDetails.map((example) => <article key={example.projectId}><FileCheck2 /><div><strong>{example.projectId} · {example.resultRecordId}</strong><p>{example.inclusionReason}</p><small>Consent: {example.consentStatus} · public safety: {example.publicSafetyStatus} · evidence: {example.evidenceVersionIds.join(", ")} · {example.editorialNotes}</small><p><strong>{example.includeInPublicOutputs ? "Included in public outputs" : "Omitted from public outputs"}</strong></p>{canEditExamples && <div className="operations-action-bar"><button className="button button--secondary" type="button" onClick={() => toggleExamplePublic(example.projectId)}>{example.includeInPublicOutputs ? "Omit from public outputs" : "Include in public outputs"}</button><button className="button button--secondary" type="button" onClick={() => removeRepresentativeExample(example.projectId)}>Remove from report examples</button></div>}</div></article>)}</div> : <Empty title="No representative example selected" body="Examples require eligible source records, governed evidence, an inclusion reason, consent and public-safety review." />}{canEditExamples && <form className="workflow-note-form" onSubmit={addRepresentativeExample} aria-label="Add representative example"><h4>Add representative example</h4><p>The source list contains only eligible, country-validated results from this report basket. Result identity and version lineage are derived from the selected source.</p><label>Validated source result<select required value={exampleProjectId} onChange={(event) => selectExampleSource(event.target.value)}><option value="">Select eligible project result</option>{selectableExampleSources.map((source) => <option key={source.projectId} value={source.projectId}>{source.projectId} · {source.resultRecordId} · result v{source.resultVersion}</option>)}</select></label>{selectableExampleSources.length === 0 && <small>All eligible validated source results are already selected, or the report basket has no eligible validated result.</small>}<label>Governed evidence versions<select multiple required value={exampleEvidenceVersionIds} onChange={(event) => setExampleEvidenceVersionIds(Array.from(event.currentTarget.selectedOptions, (option) => option.value))}>{evidenceOptions.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select><small>Select one or more immutable versions; use Command/Ctrl to select multiple.</small></label><label>Inclusion rationale<textarea required rows={3} value={exampleReason} onChange={(event) => setExampleReason(event.target.value)} /></label><div className="workflow-form-grid"><label>Consent decision<select value={exampleConsent} onChange={(event) => { const value = event.target.value as typeof exampleConsent; setExampleConsent(value); if (value !== "Cleared") setExamplePublicOutput(false); }}><option>Cleared</option><option>Conditional</option><option>Not cleared</option></select></label><label>Public-safety decision<select value={exampleSafety} onChange={(event) => { const value = event.target.value as typeof exampleSafety; setExampleSafety(value); if (value !== "Safe") setExamplePublicOutput(false); }}><option>Safe</option><option>Restricted</option><option>Review required</option></select></label></div><label>Editorial and de-identification notes<textarea required rows={2} value={exampleEditorialNotes} onChange={(event) => setExampleEditorialNotes(event.target.value)} /></label><label className="workflow-check"><input type="checkbox" disabled={exampleConsent !== "Cleared" || exampleSafety !== "Safe"} checked={examplePublicOutput} onChange={(event) => setExamplePublicOutput(event.target.checked)} /><span>Include in public outputs</span></label><button className="button button--primary" type="submit" disabled={!selectedExampleSource || !exampleEvidenceVersionIds.length}>Add representative example</button></form>}<ResultMessage result={result} /></> },
    { id: "evidence", label: "Supporting evidence", content: <LinkedDocumentsPanel role={role} state={state} hostCollection="countryReports" hostId={report.id} /> },
    { id: "endorsement", label: "Endorsement & validation", content: <KeyValues rows={[["Country endorsement", report.endorsement ? `${report.endorsement.personId} · ${formatDateTime(report.endorsement.at)} · ${report.endorsement.appointmentId}` : "Pending"], ["Committee action", report.endorsement?.committeeId || "No separate governed committee action recorded"], ["Attestation", report.endorsement?.attestation || "Pending"], ["Reservations", report.endorsement?.reservations || "None"], ["Endorsed snapshot", report.endorsement?.snapshotId || "Pending"], ["CPMT validation", report.validation ? `${formatDateTime(report.validation.at)} · ${report.validation.appointmentId}` : "Pending"], ["Validation findings", report.validation?.findings.join(" · ") || "Pending"], ["Resolution", report.validation?.resolution || "Pending"], ["Validated snapshot", report.validation?.snapshotId || "Pending"], ["Separation of authority", "Country endorsement and CPMT validation require different active appointments; NSC access is read-only oversight."]]} /> },
    { id: "outputs", label: "Outputs", content: <>{report.status === "Locked" && role === "cpmt" && <div className="operations-action-bar"><button type="button" className="button button--primary" onClick={generateOutputs}><Download /> Generate reconciled outputs</button></div>}{report.outputVersions.length ? <div className="operations-document-list">{report.outputVersions.map((item) => <article key={item.id}><Download /><div><strong>{item.format.toUpperCase()} output</strong><small>{item.snapshotId} · {item.templateSetVersion} · {item.checksum}</small></div><button type="button" className="button button--secondary" onClick={async () => setResult(resultFrom(await actions.downloadCountryReportOutput(role, report, item.id, `${report.code}-${report.reportingYear}.${item.format}`), `${item.format.toUpperCase()} output downloaded.`))}>Download</button></article>)}</div> : <Empty title="No generated output" body="Versioned DOCX, XLSX, PDF and JSON outputs become available from a locked snapshot and must reconcile to it." />}<ResultMessage result={result} /></> },
    { id: "history", label: "History", content: <><KeyValues rows={[["Current snapshot", report.snapshot?.id || "None"], ["Prior snapshots", (report.snapshotHistory || []).map((snapshot) => `${snapshot.id} · v${snapshot.version}`).join(", ") || "None"], ["Generated output versions", report.outputVersions.map((output) => `${output.format.toUpperCase()} · ${output.id} · ${output.templateSetVersion}`).join("; ") || "None"], ["Supersession chain", [report.supersedesId, report.id, report.supersededById].filter(Boolean).join(" → ")]]} />{report.reviewHistory.length > 0 && <div className="operations-timeline">{[...report.reviewHistory].reverse().map((item, index) => <article key={`${item.type}-${item.at}-${index}`}><History /><div><strong>{item.type} · {item.appointmentId || item.actor}</strong><p>{item.reason}</p><small>{formatDateTime(item.at)} · snapshot {item.snapshotId || "not frozen"}</small></div></article>)}</div>}<AuditHistory events={state.auditEvents} collection="countryReports" id={report.id} /></> }
  ];
  return <div className="operational-workflow operations-detail" data-operations-detail="amr"><Header collection="amr" record={report} title={`${programme?.countryName || report.programmeId} AMR ${report.reportingYear}`} intro="Deterministic annual report with source-version basket, immutable snapshot, independent endorsement and validation." role={role} /><Tabs tabs={tabs} /></div>;
}

export function CorrectionWorkspace({ role, correctionId }: { role: Role; correctionId?: string }) {
  const state = useScopedOperations(role);
  if (!correctionId) return <CorrectionDirectory role={role} state={state} />;
  const correction = state.corrections.find((item) => item.id === correctionId);
  if (!correction) return <Empty title="Correction unavailable" body="This case is outside the active field, record or geography assignment." />;
  return <CorrectionDetail role={role} state={state} correction={correction} />;
}

type CorrectionTargetOption = {
  key: string;
  collection: CorrectionRequest["targetCollection"];
  collectionLabel: string;
  record: RecordEnvelope | WorkflowRecord;
  values: Record<string, unknown>;
  fields: string[];
  label: string;
};

function CorrectionDirectory({ role, state }: { role: Role; state: OperationalState }) {
  const workflowRecords = useWorkflowStore((snapshot) => snapshot.records);
  const authorityContext = authorizationContextForState(state, role);
  const operationalTargetGroups: Array<{ collection: keyof typeof OPERATIONAL_PATCH_FIELDS; label: string; records: RecordEnvelope[] }> = [
    { collection: "programmes", label: "Country programme", records: state.programmes },
    { collection: "calls", label: "Programme call", records: state.calls },
    { collection: "organizations", label: "Organization", records: state.organizations },
    { collection: "organizationRelationships", label: "Organization relationship", records: state.organizationRelationships },
    { collection: "people", label: "Person", records: state.people },
    { collection: "appointments", label: "Appointment", records: state.appointments },
    { collection: "delegations", label: "Delegation", records: state.delegations },
    { collection: "committees", label: "Committee", records: state.committees },
    { collection: "memberships", label: "Committee membership", records: state.memberships },
    { collection: "conflictDeclarations", label: "Conflict declaration", records: state.conflictDeclarations },
    { collection: "reportingCycles", label: "Reporting cycle", records: state.reportingCycles },
    { collection: "countryReports", label: "Country report", records: state.countryReports },
    { collection: "documents", label: "Document", records: state.documents },
    { collection: "templates", label: "Template", records: state.templates }
  ];
  const correctionTargets: CorrectionTargetOption[] = [
    ...workflowRecords.filter((record) => (
      (role === "platform-admin" || record.assignedRoles.some((assignedRole) => assignedRole === role))
      && scopeAllows(authorityContext, record)
    )).flatMap((record) => {
      const fields = editableWorkflowCorrectionFields(record);
      return fields.length ? [{ key: `workflowRecords::${record.id}`, collection: "workflowRecords" as const, collectionLabel: "Lifecycle workflow", record, values: record.values as Record<string, unknown>, fields, label: `${record.id} · ${record.title}` }] : [];
    }),
    ...operationalTargetGroups.flatMap((group) => group.records.flatMap((record) => {
      const values = record as unknown as Record<string, unknown>;
      const fields = editableCorrectionScalarFields(group.collection, values);
      const title = String(values.displayName || values.preferredName || values.name || values.title || record.code);
      return fields.length ? [{ key: `${group.collection}::${record.id}`, collection: group.collection, collectionLabel: group.label, record, values, fields, label: `${record.code} · ${title}` }] : [];
    }))
  ];
  const [query, setQuery] = useUrlFilter("q", "");
  const [scope, setScope] = useUrlFilter("scope");
  const [severity, setSeverity] = useUrlFilter("severity");
  const [entity, setEntity] = useUrlFilter("entity");
  const [field, setField] = useUrlFilter("field");
  const [age, setAge] = useUrlFilter("age");
  const [source, setSource] = useUrlFilter("source");
  const [approval, setApproval] = useUrlFilter("approval");
  const [impact, setImpact] = useUrlFilter("impact");
  const [status, setStatus] = useUrlFilter("status");
  const [pageIndex, setPageIndex] = useState(0);
  const [showCreate, setShowCreate] = useState(false);
  const [targetKey, setTargetKey] = useState(correctionTargets[0]?.key || "");
  const [correctionFieldName, setCorrectionFieldName] = useState(correctionTargets[0]?.fields[0] || "");
  const [proposedValue, setProposedValue] = useState("");
  const [correctionReason, setCorrectionReason] = useState("");
  const [correctionSeverity, setCorrectionSeverity] = useState<CorrectionRequest["severity"]>("Medium");
  const [correctionEvidenceIds, setCorrectionEvidenceIds] = useState<string[]>([]);
  const [correctionImpact, setCorrectionImpact] = useState("");
  const [createResult, setCreateResult] = useState<ResultState>(null);
  const [exportResult, setExportResult] = useState<ResultState>(null);
  const actions = useOperationalActions();
  const evidenceOptions = documentVersionOptions(state);
  const selectedTarget = correctionTargets.find((item) => item.key === targetKey);
  const originalValue = selectedTarget && correctionFieldName ? correctionOriginalValue(selectedTarget.values[correctionFieldName]) : "";
  const canCreate = canMutateCollection(role, "corrections", "create");
  const chooseTarget = (key: string) => {
    const target = correctionTargets.find((item) => item.key === key);
    setTargetKey(key); setCorrectionFieldName(target?.fields[0] || ""); setProposedValue("");
  };
  const createCorrection = async (event: FormEvent) => {
    event.preventDefault();
    if (!selectedTarget || !correctionFieldName) return setCreateResult({ tone: "error", message: "Select an authorized target record and editable field." });
    const impacts = splitList(correctionImpact);
    if (!correctionEvidenceIds.length || !impacts.length) return setCreateResult({ tone: "error", message: "Select governed evidence and record at least one downstream impact." });
    const response = await actions.createRecord(role, "corrections", {
      targetCollection: selectedTarget.collection, targetId: selectedTarget.record.id, targetVersion: selectedTarget.record.version,
      fieldName: correctionFieldName, originalValue, proposedValue: proposedValue.trim(), reason: correctionReason.trim(),
      severity: correctionSeverity, evidenceVersionIds: correctionEvidenceIds, impact: impacts,
      scope: selectedTarget.record.scope
    });
    if (response.ok && response.value) navigateTo(recordHref("corrections", response.value, role));
    else setCreateResult(resultFrom(response, "Correction request created."));
  };
  const nowValue = Date.now();
  const visible = state.corrections.filter((item) => {
    const ageDays = Math.floor((nowValue - new Date(item.createdAt).getTime()) / 86_400_000);
    const approvalState = item.approvals.length >= (item.minimumApprovals || 1) ? "complete" : item.approvals.length ? "partial" : "pending";
    return (!query || [item.code, item.targetId, item.fieldName, item.reason].join(" ").toLowerCase().includes(query.toLowerCase()))
      && (scope === "all" || [item.scope.countryCode, item.scope.programmeId, item.scope.agencyId].includes(scope))
      && (severity === "all" || item.severity === severity)
      && (entity === "all" || item.targetCollection === entity)
      && (field === "all" || item.fieldName === field)
      && (age === "all" || (age === "overdue" ? correctionSlaState(item) === "Overdue" || correctionSlaState(item) === "Escalated" : ageDays >= Number(age)))
      && (source === "all" || item.source.system === source)
      && (approval === "all" || approvalState === approval)
      && (impact === "all" || item.impact.some((value) => value === impact))
      && (status === "all" || item.status === status);
  });
  const pageSize = 25;
  const pageCount = Math.max(1, Math.ceil(visible.length / pageSize));
  const activePage = Math.min(pageIndex, pageCount - 1);
  const pageRecords = visible.slice(activePage * pageSize, (activePage + 1) * pageSize);
  const setFilter = (setter: (value: string) => void) => (event: { target: { value: string } }) => { setter(event.target.value); setPageIndex(0); };
  const exportCorrections = () => {
    try {
      const manifest = correctionQueueExportManifest(state, role, visible, { query, scope, severity, entity, field, age, source, approval, impact, status });
      downloadText(`sgp-corrections-${new Date().toISOString().slice(0, 10)}.json`, "application/json", JSON.stringify(manifest, null, 2));
      setExportResult({ tone: "success", message: "Filtered correction queue, workflow trace and applied scope exported." });
    } catch (error) {
      setExportResult({ tone: "error", message: error instanceof Error ? error.message : "The correction queue export could not be generated." });
    }
  };
  return <div className="operational-workflow operations-directory" data-operations-page="corrections"><DirectoryHeader title="Administration and Corrections" intro="Policy-driven correction of protected values with evidence, separation of duties, downstream impact and source reconciliation." canCreate={canCreate} onCreate={() => setShowCreate((value) => !value)} />
    <OperationalSyncNotice />
    <CorrectionWorkflowContract role={role} />
    {showCreate && canCreate && (correctionTargets.length ? <form className="workflow-note-form operations-create-form" onSubmit={createCorrection} aria-label="Create correction request"><h3>Request governed correction</h3><p>Target identity, current version and protected original are resolved from the live authorized record. Policy, workflow class, requester, owner, SLA and approvals are assigned by the backend after submission.</p><label>Authorized target<select required value={targetKey} onChange={(event) => chooseTarget(event.target.value)}>{correctionTargets.map((target) => <option key={target.key} value={target.key}>{target.collectionLabel} · {target.label}</option>)}</select></label>{selectedTarget && <><div className="workflow-form-grid"><label>Editable field<select required value={correctionFieldName} onChange={(event) => { setCorrectionFieldName(event.target.value); setProposedValue(""); }}>{selectedTarget.fields.map((fieldName) => <option key={fieldName} value={fieldName}>{fieldName.replaceAll(/([A-Z])/g, " $1")}</option>)}</select></label><label>Frozen target version<input readOnly value={`v${selectedTarget.record.version}`} /></label></div><label>Protected original value<textarea readOnly rows={2} value={originalValue} /></label></>}<label>Proposed value<textarea required rows={2} value={proposedValue} onChange={(event) => setProposedValue(event.target.value)} /></label><div className="workflow-form-grid"><label>Reason<textarea required rows={3} value={correctionReason} onChange={(event) => setCorrectionReason(event.target.value)} /></label><label>Severity<select value={correctionSeverity} onChange={(event) => setCorrectionSeverity(event.target.value as CorrectionRequest["severity"])}><option>Low</option><option>Medium</option><option>High</option></select></label></div><label>Governed evidence versions<select multiple required value={correctionEvidenceIds} onChange={(event) => setCorrectionEvidenceIds(Array.from(event.currentTarget.selectedOptions, (option) => option.value))}>{evidenceOptions.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select><small>Select one or more immutable versions; withdrawn or unresolved versions are rejected by the backend.</small></label><label>Downstream impacts<textarea required rows={3} value={correctionImpact} onChange={(event) => setCorrectionImpact(event.target.value)} placeholder={'One per line, for example:\nAnnual report aggregation\nPortfolio export'} /></label><div className="boundary-callout"><ShieldCheck /><div><strong>Server-governed controls</strong><p>You do not choose the workflow class, policy, requester, owner, SLA, approvals or application authority. They are derived from target risk, active appointment and separation-of-duties rules.</p></div></div><div className="operations-action-bar"><button className="button button--primary" type="submit">Submit correction request</button><button className="button button--secondary" type="button" onClick={() => setShowCreate(false)}>Cancel</button></div><ResultMessage result={createResult} /></form> : <div className="boundary-callout"><AlertTriangle /><div><strong>No authorized scalar correction target</strong><p>The active assignment contains no live record and editable scalar field that can enter this workflow.</p></div></div>)}
    <div className="workflow-filters workflow-filters--wrap" aria-label="Correction queue filters">
      <label className="search-field"><Search /><span className="sr-only">Search correction queue</span><input value={query} onChange={setFilter(setQuery)} placeholder="Search code, target, field or reason" /></label>
      <label>Scope<select value={scope} onChange={setFilter(setScope)}><option value="all">All assigned scope</option>{[...new Set(state.corrections.flatMap((item) => [item.scope.countryCode, item.scope.programmeId, item.scope.agencyId]).filter(Boolean))].map((item) => <option key={item}>{item}</option>)}</select></label>
      <label>Severity<select value={severity} onChange={setFilter(setSeverity)}><option value="all">All severities</option>{["High", "Medium", "Low"].map((item) => <option key={item}>{item}</option>)}</select></label>
      <label>Entity<select value={entity} onChange={setFilter(setEntity)}><option value="all">All entities</option>{[...new Set(state.corrections.map((item) => item.targetCollection))].map((item) => <option key={item}>{item}</option>)}</select></label>
      <label>Field<select value={field} onChange={setFilter(setField)}><option value="all">All fields</option>{[...new Set(state.corrections.map((item) => item.fieldName))].map((item) => <option key={item}>{item}</option>)}</select></label>
      <label>Age / SLA<select value={age} onChange={setFilter(setAge)}><option value="all">Any age</option><option value="overdue">Overdue or escalated</option><option value="7">7+ days</option><option value="30">30+ days</option></select></label>
      <label>Source<select value={source} onChange={setFilter(setSource)}><option value="all">All sources</option>{[...new Set(state.corrections.map((item) => item.source.system))].map((item) => <option key={item}>{item}</option>)}</select></label>
      <label>Approval<select value={approval} onChange={setFilter(setApproval)}><option value="all">Any approval state</option><option value="pending">Pending</option><option value="partial">Partially approved</option><option value="complete">Approval complete</option></select></label>
      <label>Downstream impact<select value={impact} onChange={setFilter(setImpact)}><option value="all">Any downstream impact</option>{[...new Set(state.corrections.flatMap((item) => item.impact))].map((item) => <option key={item}>{item}</option>)}</select></label>
      <label>Status<select value={status} onChange={setFilter(setStatus)}><option value="all">All statuses</option>{[...new Set(state.corrections.map((item) => item.status))].map((item) => <option key={item}>{item}</option>)}</select></label>
    </div>
    <div className="operations-action-bar"><button className="button button--secondary" type="button" onClick={exportCorrections}><Download /> Export filtered correction queue</button></div>
    <ResultMessage result={exportResult} />
    {visible.length ? <><div className="workflow-record-list operations-record-list">{pageRecords.map((item) => <AppLink href={recordHref("corrections", item.id, role)} key={item.id}><span className="workflow-record-id">{item.code}</span><span><strong>{item.fieldName}</strong><small>{item.workflowClass} · {item.targetCollection} · {item.targetId} · {item.severity} risk</small></span><span className="workflow-stage-badge">{item.status}</span><span className="workflow-record-updated">{correctionSlaState(item)} · due {formatDate(item.dueAt)} · {item.impact.length} impact(s)</span><ArrowRight /></AppLink>)}</div><nav className="operations-pagination" aria-label="Correction queue pages"><button className="button button--secondary" type="button" disabled={activePage === 0} onClick={() => setPageIndex((value) => Math.max(0, value - 1))}>Previous</button><span>Page {activePage + 1} of {pageCount} · {visible.length} cases</span><button className="button button--secondary" type="button" disabled={activePage + 1 >= pageCount} onClick={() => setPageIndex((value) => Math.min(pageCount - 1, value + 1))}>Next</button></nav></> : <Empty title="No correction cases" body="No correction or reconciliation work matches the active assignment and filters." />}</div>;
}

function CorrectionDetail({ role, state, correction }: { role: Role; state: OperationalState; correction: CorrectionRequest }) {
  const [result, setResult] = useState<ResultState>(null);
  const [busy, setBusy] = useState(false);
  const [exportResult, setExportResult] = useState<ResultState>(null);
  const actions = useOperationalActions();
  const transition = async (status: string) => {
    if (busy) return;
    setBusy(true); setResult(null);
    try {
      setResult(resultFrom(await actions.transitionRecord(role, "corrections", correction.id, correction.version, status, `${correction.fieldName} correction moved to ${status}`), `Correction moved to ${status}, persisted and audited.`));
    } finally {
      setBusy(false);
    }
  };
  const exportCase = () => {
    try {
      const manifest = correctionRecordExportManifest(state, role, correction);
      downloadText(`${correction.code}-evidence.json`, "application/json", JSON.stringify(manifest, null, 2));
      setExportResult({ tone: "success", message: "Correction record, governed evidence, impact, reconciliation and audit trail exported." });
    } catch (error) {
      setExportResult({ tone: "error", message: error instanceof Error ? error.message : "The correction evidence export could not be generated." });
    }
  };
  const next = (CORRECTION_TRANSITIONS[correction.status as keyof typeof CORRECTION_TRANSITIONS] || [])
    .filter((status) => canTransitionOperationalRecord(role, "corrections", correction.status, status, correction.requester, authorizationContextForState(state, role)));
  const tabs: Tab[] = [
    { id: "summary", label: "Summary", content: <><KeyValues rows={[["Workflow class", correction.workflowClass], ["Target", `${correction.targetCollection} · ${correction.targetId} · version ${correction.targetVersion}`], ["Field", correction.fieldName], ["Severity", correction.severity], ["Requester", correction.requester], ["Requester appointment", correction.requesterAppointmentId || "Legacy source—verify authority"], ["Owner", correction.owner || "Unassigned"], ["Owner appointment", correction.ownerAppointmentId || "Unassigned"], ["SLA state", correctionSlaState(correction)], ["Due", formatDateTime(correction.dueAt)], ["Escalates", formatDateTime(correction.escalationAt)], ["Escalation recipients", correction.escalationRecipientAppointmentIds.join(", ")], ["Reason", correction.reason]]} /><div className="operations-action-bar">{next.map((status) => <button className={status === "Authorized" || status === "Applied" ? "button button--primary" : "button button--secondary"} type="button" key={status} disabled={busy} onClick={() => transition(status)}>{busy ? "Applying…" : status}</button>)}</div>{!next.length && (CORRECTION_TRANSITIONS[correction.status as keyof typeof CORRECTION_TRANSITIONS] || []).length > 0 && <div className="boundary-callout"><ShieldCheck /><div><strong>Read-only at this state</strong><p>The next correction handoff is assigned to another authority; evidence and history remain available.</p></div></div>}<ResultMessage result={result} /></> },
    { id: "change", label: "Before & proposed", content: <div className="operations-before-after"><article><span>Protected original</span><strong>{correction.originalValue}</strong><small>Preserved with target version {correction.targetVersion}</small></article><ArrowRight /><article><span>Proposed value</span><strong>{correction.proposedValue}</strong><small>Applied only after authorization</small></article></div> },
    { id: "evidence", label: "Evidence", content: <><LinkedDocumentsPanel role={role} state={state} hostCollection="corrections" hostId={correction.id} /><KeyValues rows={[["Required evidence versions", correction.evidenceVersionIds.join(", ")]]} /></> },
    { id: "approvals", label: "Review & approvals", content: correction.approvals.length ? <div className="operations-timeline">{correction.approvals.map((item) => <article key={`${item.actor}-${item.at}`}><ShieldCheck /><div><strong>{item.decision} by {item.actor}</strong><p>{item.reason}</p><small>{item.role} · {formatDateTime(item.at)}</small></div></article>)}</div> : <Empty title="No approval recorded" body="High-risk corrections require an approver other than the requester." /> },
    { id: "impact", label: "Downstream impact", content: <><div className="operations-issue-list">{correction.impact.map((item) => <article key={item}><RefreshCw /><span><strong>{item}</strong><small>Invalidated or recalculated after the authoritative value changes.</small></span></article>)}</div>{correction.impactManifest ? <><KeyValues rows={[["Correlation", correction.impactManifest.correlationId], ["Affected records", correction.impactManifest.affectedRecordIds.join(", ")], ...Object.entries(correction.impactManifest.affectedCounts).map(([key, value]) => [`Count · ${key}`, value] as [string, ReactNode])]} /><div className="operations-timeline">{correction.impactManifest.recalculationResults.map((item) => <article key={item.target}><RefreshCw /><div><strong>{item.target} · {item.status}</strong><p>{item.detail}</p></div></article>)}</div></> : <Empty title="Impact processing pending" body="The atomic application creates a manifest of updated, invalidated and queued artifacts." />}</> },
    { id: "reconciliation", label: "Reconciliation", content: correction.reconciliation.length ? <div className="operations-timeline">{correction.reconciliation.map((item) => <article key={item.system}><Link2 /><div><strong>{item.system} · {item.status}</strong><p>{item.detail || "Awaiting source acknowledgement."}</p><small>{formatDateTime(item.at)}</small></div></article>)}</div> : <Empty title="No reconciliation event" body="Source acknowledgements are created after the protected change and downstream impact processing complete." /> },
    { id: "history", label: "History", content: <><div className="operations-timeline">{correction.notificationEvents.map((event) => <article key={event.deduplicationKey}><CalendarClock /><div><strong>{event.type}</strong><p>{event.recipientAppointmentIds.join(", ") || "No active recipient"}</p><small>{formatDateTime(event.at)} · {event.deduplicationKey}</small></div></article>)}</div><AuditHistory events={state.auditEvents} collection="corrections" id={correction.id} /></> }
  ];
  return <div className="operational-workflow operations-detail" data-operations-detail="correction"><Header collection="corrections" record={correction} title={`${correction.fieldName} correction`} intro="Original value, evidence, approvals, atomic application, derived impacts and source reconciliation." role={role} /><OperationalSyncNotice /><CorrectionWorkflowContract role={role} correction={correction} /><div className="operations-action-bar"><button className="button button--secondary" type="button" onClick={exportCase}><Download /> Export case evidence</button></div><ResultMessage result={exportResult} /><Tabs tabs={tabs} initial="summary" /></div>;
}

export function ReportingCycleAdminWorkspace({ role, cycleId, reportId }: { role: Role; cycleId?: string; reportId?: string }) {
  const state = useScopedOperations(role);
  const actions = useOperationalActions();
  const [result, setResult] = useState<ResultState>(null);
  if (role !== "platform-admin") return <Empty title="Reporting-cycle administration unavailable" body="Only platform administration can configure or activate global reporting cycles." />;
  if (reportId) return <AmrWorkspace role={role} reportId={reportId} />;
  const createCycle = async () => {
    const source = [...state.reportingCycles].sort((left, right) => right.reportingYear - left.reportingYear)[0];
    const reportingYear = (source?.reportingYear || new Date().getUTCFullYear()) + 1;
    const response = await actions.createRecord(role, "reportingCycles", {
      status: "Draft", code: `AMR-${reportingYear}`, configurationVersion: 1, title: `Annual Monitoring Report ${reportingYear}`, reportingType: source?.reportingType || "AMR", reportingYear,
      periodStart: `${reportingYear}-01-01`, periodEnd: `${reportingYear}-12-31`, gefPhase: source?.gefPhase || "OP8", agencyId: source?.agencyId || "UNDP",
      programmeIds: source?.programmeIds || [], timezone: source?.timezone || "UTC", predecessorCycleId: source?.id,
      scopeCountries: source?.scopeCountries || [], opensAt: `${reportingYear}-07-01T00:00:00.000Z`, draftDueAt: `${reportingYear}-09-15T23:59:59.000Z`, endorsementDueAt: `${reportingYear}-09-30T23:59:59.000Z`, countryDueAt: `${reportingYear}-09-30T23:59:59.000Z`, validationDueAt: `${reportingYear}-10-31T23:59:59.000Z`, locksAt: `${reportingYear}-11-15T23:59:59.000Z`, closesAt: `${reportingYear}-12-15T23:59:59.000Z`,
      eligibilityRuleVersion: source?.eligibilityRuleVersion || "AMR-ELIG-DRAFT", indicatorSetVersion: source?.indicatorSetVersion || "SGP-IND-DRAFT", templateSetVersion: source?.templateSetVersion || "AMR-TPL-DRAFT", narrativeTemplateVersion: source?.narrativeTemplateVersion || "AMR-NAR-DRAFT", validationRuleVersion: source?.validationRuleVersion || "AMR-VAL-DRAFT", assignmentRuleVersion: source?.assignmentRuleVersion || "active-appointments-v1",
      reminderOffsetsDays: source?.reminderOffsetsDays || [30, 14, 7, 1], overrides: [], approvals: [],
      eligibilityContract: source?.eligibilityContract || { humanReadable: "Configure the eligible grant and result rules.", predicates: ["programmeId in cycle.programmeIds"], periodRule: "Reporting period matches cycle year", carryOverRule: "No duplicate carry-over", terminalStatusRule: "Cancelled excluded", initiativeExceptions: [] },
      sectionConfiguration: source?.sectionConfiguration || [{ sectionCode: "progress", required: true, guidanceVersion: "AMR-NAR-DRAFT", maxWords: 180 }],
      validationRules: source?.validationRules || [{ code: "AMR-DRAFT-RULE", severity: "Blocking", blocking: true, message: "Resolve required reporting evidence.", remediationTarget: "Country report", scope: "Cycle" }], assignmentExceptions: [],
      scope: { agencyId: source?.agencyId || "UNDP" }
    });
    if (response.ok && response.value) navigateTo(recordHref("reportingCycles", response.value, role));
    else setResult(resultFrom(response, "Reporting cycle created."));
  };
  if (!cycleId) {
    const activeCycle = [...state.reportingCycles].sort((left, right) => right.reportingYear - left.reportingYear || right.configurationVersion - left.configurationVersion)[0];
    const cycleReports = activeCycle ? state.countryReports.filter((report) => report.cycleId === activeCycle.id) : [];
    const coveredCountries = new Set(cycleReports.map((report) => report.scope.countryCode).filter(Boolean));
    const overdue = activeCycle ? cycleReports.filter((report) => new Date() > new Date(activeCycle.countryDueAt) && !["CPMT validated", "Locked", "Superseded"].includes(report.status)) : [];
    const blockers = cycleReports.reduce((total, report) => total + countryReportCoverageIssues(state, report).filter((issue) => issue.severity === "blocking").length, 0);
    const reopenRequests = cycleReports.filter((report) => report.status === "Returned" || report.events.some((event) => event.type === "Reopened"));
    const stageDistribution = [...new Set(cycleReports.map((report) => report.status))].map((status) => `${status}: ${cycleReports.filter((report) => report.status === status).length}`).join(" · ") || "No country reports";
    return <div className="operational-workflow operations-directory" data-operations-page="reporting-cycles"><DirectoryHeader title="Reporting-Cycle Administration" intro="Versioned scope, schedule, rules, indicators, templates and approvals resolved independently from country submissions." canCreate onCreate={createCycle} />
      <div className="workspace-summary" aria-label="Reporting-cycle operational dashboard"><div><span>Cycle coverage</span><strong>{activeCycle ? `${coveredCountries.size}/${activeCycle.scopeCountries.length}` : "0/0"}</strong></div><div><span>Overdue countries</span><strong>{overdue.length}</strong></div><div><span>Unresolved blockers</span><strong>{blockers}</strong></div><div><span>Reopen requests</span><strong>{reopenRequests.length}</strong></div></div>
      {activeCycle && <section className="workflow-panel"><div className="workflow-panel-head"><div><CalendarClock /><span><h3>Operational status · {activeCycle.title}</h3><p>Scoped totals reconcile directly to the country-report records below.</p></span></div><AppLink className="button button--secondary" href={recordHref("reportingCycles", activeCycle.id, role)}>Open configuration</AppLink></div><KeyValues rows={[["Stage distribution", stageDistribution], ["Last configuration change", `${formatDateTime(activeCycle.updatedAt)} · ${activeCycle.updatedBy} · v${activeCycle.configurationVersion}`], ["Country deadline", formatDateTime(activeCycle.countryDueAt)]]} />{cycleReports.length > 0 && <div className="operations-card-grid">{cycleReports.map((report) => <AppLink href={withDemoRole(`/platform-admin/reporting-cycles/${activeCycle.id}/reports/${report.id}`, role)} key={report.id}><FileCheck2 /><strong>{report.scope.countryCode || report.programmeId} · {report.status}</strong><small>{countryReportCoverageIssues(state, report).filter((issue) => issue.severity === "blocking").length} unresolved blocker(s) · drill down</small></AppLink>)}</div>}</section>}
      <ResultMessage result={result} />
      {state.reportingCycles.length ? <div className="workflow-record-list operations-record-list">{state.reportingCycles.map((item) => <AppLink href={recordHref("reportingCycles", item.id, role)} key={item.id}><span className="workflow-record-id">{item.code}</span><span><strong>{item.title}</strong><small>{item.scopeCountries.length} countries · {item.indicatorSetVersion} · {item.templateSetVersion}</small></span><span className="workflow-stage-badge">{item.status}</span><span className="workflow-record-updated">Country due {formatDate(item.countryDueAt)}</span><ArrowRight /></AppLink>)}</div> : <Empty title="No reporting cycles" body="Create or clone a cycle before annual reporting opens." />}</div>;
  }
  const cycle = state.reportingCycles.find((item) => item.id === cycleId);
  if (!cycle) return <Empty title="Reporting cycle unavailable" body="The requested configuration version does not exist." />;
  return <ReportingCycleDetail role={role} state={state} cycle={cycle} />;
}

function ReportingCycleDetail({ role, state, cycle }: { role: Role; state: OperationalState; cycle: ReportingCycle }) {
  const [result, setResult] = useState<ResultState>(null);
  const [approverId, setApproverId] = useState("");
  const [approvalReason, setApprovalReason] = useState("");
  const [showAmendment, setShowAmendment] = useState(false);
  const [amendmentApprover, setAmendmentApprover] = useState("");
  const [amendmentDecision, setAmendmentDecision] = useState("Supersede configuration");
  const [amendmentReason, setAmendmentReason] = useState("");
  const [draft, setDraft] = useState({
    title: cycle.title, scopeCountries: cycle.scopeCountries.join(", "), opensAt: cycle.opensAt.slice(0, 16), draftDueAt: cycle.draftDueAt.slice(0, 16), endorsementDueAt: cycle.endorsementDueAt.slice(0, 16), countryDueAt: cycle.countryDueAt.slice(0, 16),
    validationDueAt: cycle.validationDueAt.slice(0, 16), locksAt: cycle.locksAt.slice(0, 16), closesAt: cycle.closesAt.slice(0, 16), eligibilityRuleVersion: cycle.eligibilityRuleVersion,
    indicatorSetVersion: cycle.indicatorSetVersion, templateSetVersion: cycle.templateSetVersion, narrativeTemplateVersion: cycle.narrativeTemplateVersion,
    validationRuleVersion: cycle.validationRuleVersion, assignmentRuleVersion: cycle.assignmentRuleVersion
  });
  const actions = useOperationalActions();
  const possible = ["Draft", "Scheduled", "Open", "Review", "Locked", "Closed", "Archived"].filter((status) => canTransitionOperationalRecord(role, "reportingCycles", cycle.status, status, undefined, authorizationContextForState(state, role)));
  const transition = async (status: string) => setResult(resultFrom(await actions.transitionRecord(role, "reportingCycles", cycle.id, cycle.version, status, `Reporting cycle moved to ${status} after dependency review`), `Reporting cycle moved to ${status}.`));
  const recordApproval = async (event: FormEvent) => {
    event.preventDefault();
    const response = await actions.performAction(role, "reportingCycles", cycle.id, "approve-configuration", cycle.version, { approverId }, approvalReason);
    setResult(resultFrom(response, "Independent configuration approval recorded."));
    if (response.ok) { setApproverId(""); setApprovalReason(""); }
  };
  const cloneAmendment = async (event: FormEvent) => {
    event.preventDefault();
    const response = await actions.performAction(role, "reportingCycles", cycle.id, "clone-amendment", cycle.version, { secondApprover: amendmentApprover, decision: amendmentDecision }, amendmentReason);
    if (response.ok && response.value && typeof response.value === "object" && "id" in response.value) navigateTo(recordHref("reportingCycles", String(response.value.id), role));
    else setResult(resultFrom(response, "Material amendment created as a new configuration version."));
  };
  const saveConfiguration = async (event: FormEvent) => {
    event.preventDefault();
    const response = await actions.updateRecord(role, "reportingCycles", cycle.id, cycle.version, {
      ...draft,
      scopeCountries: draft.scopeCountries.split(",").map((item) => item.trim().toUpperCase()).filter(Boolean),
      opensAt: new Date(draft.opensAt).toISOString(), draftDueAt: new Date(draft.draftDueAt).toISOString(), endorsementDueAt: new Date(draft.endorsementDueAt).toISOString(), countryDueAt: new Date(draft.countryDueAt).toISOString(),
      validationDueAt: new Date(draft.validationDueAt).toISOString(), locksAt: new Date(draft.locksAt).toISOString(), closesAt: new Date(draft.closesAt).toISOString()
    }, "Draft reporting-cycle configuration updated");
    setResult(resultFrom(response, "Draft configuration saved as a new version."));
  };
  const assignments = reportingCycleAssignmentReadiness(state, cycle);
  const readiness = cycle.scopeCountries.map((countryCode) => {
    const programme = state.programmes.find((item) => item.countryCode === countryCode && item.status === "Active");
    const assignment = assignments.countries.find((item) => item.countryCode === countryCode);
    return { countryCode, programme, assignment, ready: Boolean(programme && programmeReadiness(state, programme.id).ready && assignment && !assignment.missing.length) };
  });
  const tabs: Tab[] = [
    { id: "overview", label: "Overview & status", content: <><KeyValues rows={[["Reporting type", cycle.reportingType], ["Reporting year", cycle.reportingYear], ["Period", `${formatDate(cycle.periodStart)}–${formatDate(cycle.periodEnd)}`], ["GEF phase", cycle.gefPhase], ["Responsible organization", cycle.agencyId], ["Timezone", cycle.timezone], ["Status", cycle.status], ["Countries in scope", cycle.scopeCountries.join(", ")], ["Configuration version", `v${cycle.configurationVersion} · record revision ${cycle.version}`], ["Predecessor", cycle.predecessorCycleId || "None"], ["Successor", cycle.successorCycleId || "None"], ["Approvals", cycle.approvals.map((item) => `${item.action} · ${item.actor} · ${formatDate(item.at)}`).join("; ") || "None recorded"]]} />{["Draft", "Scheduled"].includes(cycle.status) && <form className="workflow-note-form" onSubmit={recordApproval} aria-label="Record reporting-cycle approval"><h4>Record an independent configuration approval</h4><p>Opening requires approvals from two distinct Platform Administrator accounts. In this local build, enter the approving account identifier; an enterprise identity connector must verify it in production.</p><label>Approver account ID<input required value={approverId} onChange={(event) => setApproverId(event.target.value)} placeholder="firstname.lastname" /></label><label>Approval basis<textarea required rows={3} value={approvalReason} onChange={(event) => setApprovalReason(event.target.value)} /></label><button className="button button--primary" type="submit">Record approval</button></form>}<div className="operations-action-bar">{possible.map((status) => <button type="button" className="button button--primary" key={status} onClick={() => transition(status)}>{status}</button>)}{["Open", "Review", "Locked"].includes(cycle.status) && <button type="button" className="button button--secondary" onClick={() => setShowAmendment((value) => !value)}>Create material amendment</button>}</div>{showAmendment && <form className="workflow-note-form" onSubmit={cloneAmendment} aria-label="Create reporting-cycle amendment"><h4>Govern a material amendment</h4><p>The current configuration remains immutable. Record the impact decision and an independent second approver before cloning a successor.</p><label>Independent approver account ID<input required value={amendmentApprover} onChange={(event) => setAmendmentApprover(event.target.value)} /></label><label>Submission-impact decision<select value={amendmentDecision} onChange={(event) => setAmendmentDecision(event.target.value)}><option>No impact</option><option>Supersede configuration</option><option>Migrate drafts</option></select></label><label>Decision reason<textarea required rows={3} value={amendmentReason} onChange={(event) => setAmendmentReason(event.target.value)} /></label><div className="operations-action-bar"><button className="button button--primary" type="submit">Create governed successor</button><button className="button button--secondary" type="button" onClick={() => setShowAmendment(false)}>Cancel</button></div></form>}<ResultMessage result={result} /></> },
    { id: "scope", label: "Scope", content: <div className="operations-data-table"><table><thead><tr><th>Country</th><th>Programme</th><th>Preparer / endorser</th><th>Validator / escalation</th><th>Readiness</th></tr></thead><tbody>{readiness.map((item) => <tr key={item.countryCode}><td>{item.countryCode}</td><td>{item.programme?.code || "No active programme"}</td><td>{[...(item.assignment?.preparerAppointmentIds || []), ...(item.assignment?.endorserAppointmentIds || [])].join(", ") || "Missing"}</td><td>{[...(item.assignment?.validatorAppointmentIds || []), ...(item.assignment?.escalationAppointmentIds || [])].join(", ") || "Missing"}</td><td>{item.ready ? "Ready" : `Blocked · ${item.assignment?.missing.join(", ") || "Programme"}`}</td></tr>)}</tbody></table></div> },
    { id: "schedule", label: "Schedule & reminders", content: <KeyValues rows={[["Opens", formatDateTime(cycle.opensAt)], ["Draft due", formatDateTime(cycle.draftDueAt)], ["Endorsement due", formatDateTime(cycle.endorsementDueAt)], ["Country due", formatDateTime(cycle.countryDueAt)], ["Validation due", formatDateTime(cycle.validationDueAt)], ["Locks", formatDateTime(cycle.locksAt)], ["Closes", formatDateTime(cycle.closesAt)], ["Reminder offsets", cycle.reminderOffsetsDays.map((item) => `${item} days`).join(", ")], ["Country overrides", cycle.overrides.length ? cycle.overrides.map((item) => `${item.countryCode}: ${item.reason} · approved ${item.approvedBy} · expires ${formatDate(item.expiresAt)}`).join("; ") : "None"]]} /> },
    { id: "rules", label: "Eligibility & validation", content: <><KeyValues rows={[["Eligibility rules", cycle.eligibilityRuleVersion], ["Human-readable contract", cycle.eligibilityContract.humanReadable], ["Executable predicates", cycle.eligibilityContract.predicates.join(" · ")], ["Period / carry-over", `${cycle.eligibilityContract.periodRule} · ${cycle.eligibilityContract.carryOverRule}`], ["Terminal status", cycle.eligibilityContract.terminalStatusRule], ["Indicator set", cycle.indicatorSetVersion], ["Narrative template", cycle.narrativeTemplateVersion], ["Validation rules", cycle.validationRuleVersion], ["Assignment resolution", cycle.assignmentRuleVersion], ["Assignment exceptions", cycle.assignmentExceptions.length], ["Material-change rule", "After Open, clone a new immutable configuration version and record the submission-impact decision."]]} /><div className="operations-data-table"><table><thead><tr><th>Rule</th><th>Severity</th><th>Blocking</th><th>Message</th><th>Remediation</th></tr></thead><tbody>{cycle.validationRules.map((rule) => <tr key={rule.code}><td>{rule.code}</td><td>{rule.severity}</td><td>{rule.blocking ? "Yes" : "No"}</td><td>{rule.message}</td><td>{rule.remediationTarget}</td></tr>)}</tbody></table></div>{cycle.status === "Draft" && <form className="workflow-note-form" onSubmit={saveConfiguration}><h4>Edit draft configuration</h4><label>Title<input value={draft.title} onChange={(event) => setDraft((value) => ({ ...value, title: event.target.value }))} /></label><label>Countries (ISO3, comma-separated)<input value={draft.scopeCountries} onChange={(event) => setDraft((value) => ({ ...value, scopeCountries: event.target.value }))} /></label><div className="workflow-form-grid">{(["opensAt", "draftDueAt", "endorsementDueAt", "countryDueAt", "validationDueAt", "locksAt", "closesAt"] as const).map((key) => <label key={key}>{key.replaceAll(/([A-Z])/g, " $1")}<input type="datetime-local" value={draft[key]} onChange={(event) => setDraft((value) => ({ ...value, [key]: event.target.value }))} /></label>)}</div>{(["eligibilityRuleVersion", "indicatorSetVersion", "templateSetVersion", "narrativeTemplateVersion", "validationRuleVersion", "assignmentRuleVersion"] as const).map((key) => <label key={key}>{key.replaceAll(/([A-Z])/g, " $1")}<input value={draft[key]} onChange={(event) => setDraft((value) => ({ ...value, [key]: event.target.value }))} /></label>)}<button className="button button--primary" type="submit">Save draft configuration</button></form>}<ResultMessage result={result} /></> },
    { id: "templates", label: "Templates", content: <><KeyValues rows={[["Template set", cycle.templateSetVersion], ["Resolved governed templates", state.templates.filter((item) => item.status === "Active").length], ["Document coverage", `${new Set(state.templates.flatMap((item) => item.documentCodes)).size} of 31 D-codes`]]} /><LinkedDocumentsPanel role={role} state={state} hostCollection="reportingCycles" hostId={cycle.id} /></> },
    { id: "impact", label: "Impact preview", content: <><div className="workspace-summary"><div><span>Countries</span><strong>{cycle.scopeCountries.length}</strong></div><div><span>Ready</span><strong>{readiness.filter((item) => item.ready).length}</strong></div><div><span>Blocked</span><strong>{readiness.filter((item) => !item.ready).length}</strong></div><div><span>Existing reports</span><strong>{state.countryReports.filter((item) => item.cycleId === cycle.id).length}</strong></div></div><KeyValues rows={[["Affected templates", state.templates.filter((item) => item.status === "Active").map((item) => item.templateCode).join(", ")], ["Affected indicators", cycle.indicatorSetVersion], ["Due-date notifications", `${cycle.scopeCountries.length * cycle.reminderOffsetsDays.length} scheduled recipient-resolution events`], ["Recorded material-change decision", cycle.materialChangeImpact ? `${cycle.materialChangeImpact.decision}: ${cycle.materialChangeImpact.reason}` : cycle.status === "Draft" ? "Not required before first Open" : "No amendment is pending"]]} /></> },
    { id: "history", label: "Versions & audit", content: <AuditHistory events={state.auditEvents} collection="reportingCycles" id={cycle.id} /> }
  ];
  return <div className="operational-workflow operations-detail" data-operations-detail="reporting-cycle"><Header collection="reportingCycles" record={cycle} title={cycle.title} intro="Global, immutable-after-open reporting configuration resolved by operational AMR workspaces." role={role} /><Tabs tabs={tabs} /></div>;
}

export function ExportManifestButton({ role, state, collection, label }: { role: Role; state: OperationalState; collection: keyof OperationalState; label: string }) {
  const exportData = (event: FormEvent) => {
    event.preventDefault();
    const records = state[collection];
    const manifest = { schemaVersion: "sgp-klp-authorized-export-v1", exportedAt: new Date().toISOString(), requester: authorizationContextForState(state, role), collection, ruleVersion: "scope-policy-v2-active-appointments", recordCount: Array.isArray(records) ? records.length : 0, records };
    const href = URL.createObjectURL(new Blob([JSON.stringify(manifest, null, 2)], { type: "application/json" }));
    const anchor = document.createElement("a"); anchor.href = href; anchor.download = `sgp-${String(collection)}-${new Date().toISOString().slice(0, 10)}.json`; anchor.click(); URL.revokeObjectURL(href);
  };
  return <form onSubmit={exportData}><button className="button button--secondary" type="submit"><Download /> {label}</button></form>;
}
