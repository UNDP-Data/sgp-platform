import type { OperationalRole, WorkflowSection, WorkflowValue } from "./workflowDefinitions";
import { workflowRecordChecksum, type WorkflowRecord } from "./workflowModel";

export type LifecycleAction = {
  kind: "edit" | "submit" | "review" | "approve" | "complete";
  label: string;
  completion: string;
};

const ADVANCE_ACTIONS: Partial<Record<WorkflowSection, LifecycleAction[]>> = {
  intake: [
    { kind: "review", label: "Organization matched to canonical record", completion: "The intake was linked to its canonical organization." },
    { kind: "review", label: "Validate programme fit", completion: "Programme, theme and completeness evidence were validated." },
    { kind: "submit", label: "Accept into country process", completion: "The complete intake entered the governed country process." }
  ],
  proposals: [
    { kind: "edit", label: "Mark application complete", completion: "Application completeness confirmed." },
    { kind: "submit", label: "Submit application for review", completion: "Application submitted for review." },
    { kind: "review", label: "Send to decision package", completion: "Application added to the decision package." }
  ],
  reviews: [
    { kind: "review", label: "Confirm conflict declaration", completion: "Conflict declaration confirmed." },
    { kind: "review", label: "Complete evidence assessment", completion: "Evidence assessment completed." },
    { kind: "submit", label: "Lock review recommendation", completion: "Review recommendation locked." }
  ],
  decisions: [
    { kind: "submit", label: "Send frozen pack to NSC", completion: "The frozen application and review pack was handed to the NSC for conflict, quorum and outcome controls." },
    { kind: "approve", label: "Record NSC decision", completion: "NSC decision recorded." },
    { kind: "approve", label: "Attest decision outcome", completion: "Decision outcome attested." }
  ],
  grants: [
    { kind: "review", label: "Open agreement preparation", completion: "Agreement preparation opened." }
  ],
  monitoring: [
    { kind: "submit", label: "Attest monitoring evidence", completion: "Monitoring evidence attested." },
    { kind: "review", label: "Assign required follow-up", completion: "Required follow-up assigned." },
    { kind: "complete", label: "Close monitoring record", completion: "Monitoring record closed." }
  ],
  results: [
    { kind: "submit", label: "Link governed evidence", completion: "Governed evidence linked." },
    { kind: "approve", label: "Validate country result", completion: "Country result validated." },
    { kind: "complete", label: "Mark result reporting-ready", completion: "Result marked reporting-ready." }
  ],
  amr: [
    { kind: "edit", label: "Aggregate selected projects", completion: "Selected projects aggregated." },
    { kind: "approve", label: "Record country endorsement", completion: "Country endorsement recorded." },
    { kind: "approve", label: "Validate AMR submission", completion: "AMR submission validated." }
  ],
  agreements: [
    { kind: "review", label: "Complete agreement assurance check", completion: "Decision, amount and agreement version verified." },
    { kind: "approve", label: "Confirm fully signed agreement", completion: "Signed version and signatory authority confirmed." },
    { kind: "complete", label: "Activate agreement", completion: "Agreement activated with its conditions and authority evidence." }
  ],
  "data-exchange": [
    { kind: "review", label: "Complete schema validation", completion: "Schema result and immutable source identity recorded." },
    { kind: "review", label: "Reconcile exchange rows", completion: "Row counts and exceptions reconciled." },
    { kind: "complete", label: "Record receiving acknowledgement", completion: "The reconciled exchange was acknowledged by the receiving system." }
  ],
  knowledge: [
    { kind: "submit", label: "Submit knowledge nomination", completion: "The immutable document version was nominated for rights review." },
    { kind: "review", label: "Record rights recommendation", completion: "Rights and consent evidence were recorded without changing the nomination." },
    { kind: "approve", label: "Record publication decision", completion: "The rights-compatible publication decision was recorded without changing prior evidence." },
    { kind: "complete", label: "Lock API and AI decisions", completion: "Separate API-exposure and AI-corpus decisions were frozen." }
  ],
  analytics: [
    { kind: "review", label: "Complete quality check", completion: "The source period and quality findings were recorded." },
    { kind: "review", label: "Apply scope and filters", completion: "The assignment scope and reproducible filter recipe were applied." },
    { kind: "approve", label: "Authorize and freeze export", completion: "The authorized analytical view was frozen for reproducible export." }
  ],
  finance: [
    { kind: "review", label: "Review calculated variance", completion: "The authoritative source and governed grant amount were matched." },
    { kind: "approve", label: "Resolve variance", completion: "The variance disposition and supporting explanation were recorded." },
    { kind: "complete", label: "Reconcile control totals", completion: "Independent authority, evidence and balanced control totals were frozen." }
  ],
  safeguards: [
    { kind: "review", label: "Assign safeguard condition", completion: "The consent-governed safeguard condition was assigned to an effective owner." },
    { kind: "review", label: "Review governed evidence", completion: "The action and governed safeguards evidence were reviewed." },
    { kind: "complete", label: "Independently close case", completion: "An independent CPMT verifier confirmed and froze the safeguards closure." }
  ]
};

export function lifecycleAdvanceAction(section: WorkflowSection, stageIndex: number, nextStage?: string): LifecycleAction {
  return ADVANCE_ACTIONS[section]?.[stageIndex] || {
    kind: "complete",
    label: `Advance to ${nextStage || "next stage"}`,
    completion: `Record advanced to ${nextStage || "the next stage"}.`
  };
}

export type LifecycleRow = Record<string, string | number | boolean> & { id: string };

export function parseLifecycleRows(value: WorkflowValue | undefined): LifecycleRow[] {
  if (typeof value !== "string" || !value.trim()) return [];
  try {
    const parsed = JSON.parse(value) as unknown;
    return Array.isArray(parsed)
      ? parsed.filter((item): item is LifecycleRow => Boolean(item) && typeof item === "object" && typeof (item as LifecycleRow).id === "string")
      : [];
  } catch {
    return [];
  }
}

export function relatedLifecycleRecords(records: WorkflowRecord[], grantId: string, section: "agreements" | "monitoring" | "results") {
  return records.filter((record) => record.section === section && record.links.some((link) => (
    link.collection === "workflowRecords" && link.id === grantId
    && link.relationship === (section === "agreements" ? "governed grant" : "grant delivery")
  )));
}

export function lifecycleRecordExport(
  record: WorkflowRecord,
  role: OperationalRole,
  exportedAt: string,
  view: string,
  draft?: Pick<WorkflowRecord, "title" | "summary" | "values">
) {
  const isDraft = Boolean(draft);
  return {
    schemaVersion: "sgp-klp-lifecycle-record-v1",
    manifest: {
      exportedAt,
      requester: `demo-${role}`,
      role,
      section: record.section,
      view,
      recordCount: 1,
      scope: record.scope,
      representation: isDraft ? "noncanonical-unsaved-draft" : "canonical-persisted-record",
      canonical: !isDraft,
      persistedBase: {
        version: record.version,
        updatedAt: record.updatedAt,
        checksum: workflowRecordChecksum(record)
      },
      warning: isDraft
        ? "The exported record contains unsaved browser edits over the identified persisted base; it is not canonical evidence until saved."
        : undefined
    },
    record: draft ? { ...record, ...draft } : record
  };
}
