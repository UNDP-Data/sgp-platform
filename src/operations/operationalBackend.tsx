import { useEffect, useState } from "react";
import type { Role } from "../auth/roles";
import { BackendApiError, backendBlobRequest, backendRequest } from "../services/backend";
import type { CountryReport, OperationalState, RecordCollection } from "./operationalData";
import { useOperationalStore, type OperationalActionResult } from "./operationalStore";
import type { WorkflowRecord } from "../workspace/workflowModel";

type MutableCollection = Exclude<RecordCollection, "auditEvents">;
type LocalMutableCollection = Exclude<MutableCollection, "recordLinks">;
type BackendMutation = { snapshot: OperationalState; record?: { id: string }; result?: unknown; versionId?: string };

function operationError(error: unknown): OperationalActionResult {
  if (error instanceof BackendApiError) return { ok: false, errors: error.details.length ? error.details : [error.message], conflict: error.status === 409 };
  return { ok: false, errors: [error instanceof Error ? error.message : "The operational service could not complete this action."] };
}

function applySnapshot(snapshot: OperationalState) {
  useOperationalStore.getState().replaceSnapshot(snapshot);
}

type CountryReportDraftConflict = { id: string; local: CountryReport; server: CountryReport };

export function countryReportDraftConflicts(local: OperationalState, server: OperationalState): CountryReportDraftConflict[] {
  const editable = new Set(["Projects selected", "Aggregated", "Returned"]);
  return local.countryReports.flatMap((localReport) => {
    const serverReport = server.countryReports.find((item) => item.id === localReport.id);
    if (!serverReport || !editable.has(localReport.status) || !editable.has(serverReport.status)) return [];
    const localDraft = JSON.stringify({ narratives: localReport.narratives, representativeExamples: localReport.representativeExamples, representativeExampleDetails: localReport.representativeExampleDetails });
    const serverDraft = JSON.stringify({ narratives: serverReport.narratives, representativeExamples: serverReport.representativeExamples, representativeExampleDetails: serverReport.representativeExampleDetails });
    return localDraft !== serverDraft && localReport.updatedAt !== serverReport.updatedAt ? [{ id: localReport.id, local: localReport, server: serverReport }] : [];
  });
}

export function OperationalBackendBridge({ role }: { role: Role }) {
  const [pending, setPending] = useState<{ snapshot: OperationalState; conflicts: CountryReportDraftConflict[] } | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    if (role === "public") return;
    let active = true;
    useOperationalStore.getState().setSyncState({ status: "loading", message: "Loading the authorized operational assignment…" });
    backendRequest<{ snapshot: OperationalState }>(role, "/operations/snapshot").then((payload) => {
      if (!active) return;
      if (!payload?.snapshot) {
        useOperationalStore.getState().setSyncState({ status: "offline", message: "The temporary backend is unavailable. This page is using its persisted local fallback." });
        return;
      }
      const conflicts = role === "national-coordinator"
        ? countryReportDraftConflicts(useOperationalStore.getState(), payload.snapshot)
        : [];
      if (conflicts.length) {
        setPending({ snapshot: payload.snapshot, conflicts });
        useOperationalStore.getState().setSyncState({ status: "conflict", message: "A recovered local AMR draft must be reconciled with the backend snapshot." });
      } else {
        applySnapshot(payload.snapshot);
        useOperationalStore.getState().setSyncState({ status: "connected", message: "Authorized records loaded from the temporary backend.", lastSyncedAt: new Date().toISOString() });
      }
    }).catch((caught) => {
      if (!active) return;
      useOperationalStore.getState().setSyncState({ status: "error", message: caught instanceof Error ? caught.message : "The authorized operational assignment could not be loaded." });
    });
    return () => { active = false; };
  }, [role]);
  const useServer = () => {
    if (pending) applySnapshot(pending.snapshot);
    setPending(null); setError("");
    useOperationalStore.getState().setSyncState({ status: "connected", message: "The backend version was selected after conflict review.", lastSyncedAt: new Date().toISOString() });
  };
  const keepLocal = async () => {
    if (!pending) return;
    try {
      let latest = pending.snapshot;
      for (const conflict of pending.conflicts) {
        const payload = await backendRequest<BackendMutation>(role, `/operations/countryReports/${encodeURIComponent(conflict.id)}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json", "If-Match": `"${conflict.server.version}"`, "X-Correlation-Id": crypto.randomUUID() },
          body: JSON.stringify({ expectedVersion: conflict.server.version, patch: { narratives: conflict.local.narratives, representativeExamples: conflict.local.representativeExamples, representativeExampleDetails: conflict.local.representativeExampleDetails }, reason: "Explicitly retained recovered offline AMR draft after version comparison" })
        });
        if (!payload?.snapshot) throw new Error("The server did not return the reconciled reporting snapshot.");
        latest = payload.snapshot;
      }
      applySnapshot(latest); setPending(null); setError("");
      useOperationalStore.getState().setSyncState({ status: "connected", message: "The recovered local draft was explicitly reconciled to the backend.", lastSyncedAt: new Date().toISOString() });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The offline draft conflict could not be resolved.");
      useOperationalStore.getState().setSyncState({ status: "error", message: caught instanceof Error ? caught.message : "The offline draft conflict could not be resolved." });
    }
  };
  if (!pending) return null;
  return <section className="operational-sync-conflict" role="alertdialog" aria-labelledby="operational-sync-conflict-title" aria-describedby="operational-sync-conflict-body">
    <strong id="operational-sync-conflict-title">Recovered AMR draft differs from the server</strong>
    <p id="operational-sync-conflict-body">{pending.conflicts.length} report draft{pending.conflicts.length === 1 ? "" : "s"} changed offline. Compare versions and choose which copy becomes authoritative; no silent overwrite will occur.</p>
    <div><button className="button button--secondary" type="button" onClick={useServer}>Use server version</button><button className="button button--primary" type="button" onClick={keepLocal}>Keep recovered local draft</button></div>
    {error && <p role="alert">{error}</p>}
  </section>;
}

async function mutate(role: Role, path: string, init: RequestInit) {
  const payload = await backendRequest<BackendMutation>(role, path, init);
  if (payload?.snapshot) applySnapshot(payload.snapshot);
  return payload;
}

export function useOperationalActions() {
  const local = useOperationalStore();
  return {
    createRecord: async (role: Role, collection: MutableCollection, value: Record<string, unknown>): Promise<OperationalActionResult<string>> => {
      try {
        const payload = await mutate(role, `/operations/${collection}`, {
          method: "POST", headers: { "Content-Type": "application/json", "X-Correlation-Id": crypto.randomUUID() }, body: JSON.stringify(value)
        });
        if (payload?.record?.id) return { ok: true, value: payload.record.id };
        return { ok: false, errors: ["Offline creation is intentionally disabled for canonical master data; reconnect to the temporary backend."] };
      } catch (error) { return operationError(error) as OperationalActionResult<string>; }
    },
    updateRecord: async (role: Role, collection: MutableCollection, id: string, expectedVersion: number, patch: Record<string, unknown>, reason: string): Promise<OperationalActionResult> => {
      try {
        const payload = await mutate(role, `/operations/${collection}/${encodeURIComponent(id)}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json", "If-Match": `\"${expectedVersion}\"`, "X-Correlation-Id": crypto.randomUUID() },
          body: JSON.stringify({ expectedVersion, patch, reason })
        });
        return payload ? { ok: true } : collection === "recordLinks"
          ? { ok: false, errors: ["Governed record links require the temporary backend."] }
          : local.updateRecord(role, collection as LocalMutableCollection, id, expectedVersion, patch, reason);
      } catch (error) { return operationError(error); }
    },
    performAction: async (role: Role, collection: MutableCollection, id: string, action: string, expectedVersion: number, values: Record<string, unknown>, reason: string): Promise<OperationalActionResult> => {
      try {
        const payload = await mutate(role, `/operations/${collection}/${encodeURIComponent(id)}/${encodeURIComponent(action)}`, {
          method: "POST", headers: { "Content-Type": "application/json", "X-Correlation-Id": crypto.randomUUID() },
          body: JSON.stringify({ ...values, expectedVersion, reason })
        });
        return payload ? { ok: true, value: payload.result } : { ok: false, errors: ["This governed action requires the temporary backend."] };
      } catch (error) { return operationError(error); }
    },
    uploadDocumentVersion: async (role: Role, documentId: string, expectedVersion: number, file: File, versionLabel: string, reason: string): Promise<OperationalActionResult<string>> => {
      try {
        const payload = await mutate(role, `/operations/documents/${encodeURIComponent(documentId)}/content`, {
          method: "POST",
          headers: {
            "Content-Type": file.type || "application/octet-stream", "If-Match": `"${expectedVersion}"`,
            "X-File-Name": encodeURIComponent(file.name), "X-Version-Label": encodeURIComponent(versionLabel),
            "X-Change-Reason": encodeURIComponent(reason), "X-Correlation-Id": crypto.randomUUID()
          },
          body: file
        });
        return payload?.versionId ? { ok: true, value: payload.versionId } : { ok: false, errors: ["The document service is unavailable; the file was not uploaded."] };
      } catch (error) { return operationError(error) as OperationalActionResult<string>; }
    },
    downloadDocumentVersion: async (role: Role, documentId: string, versionId: string, fileName: string): Promise<OperationalActionResult> => {
      try {
        const blob = await backendBlobRequest(role, `/operations/documents/${encodeURIComponent(documentId)}/versions/${encodeURIComponent(versionId)}/content`);
        if (!blob) return { ok: false, errors: ["The governed file content is unavailable."] };
        const href = URL.createObjectURL(blob);
        const anchor = document.createElement("a"); anchor.href = href; anchor.download = fileName; anchor.click(); URL.revokeObjectURL(href);
        return { ok: true };
      } catch (error) { return operationError(error); }
    },
    downloadCountryReportOutput: async (role: Role, report: CountryReport, outputId: string, fileName: string): Promise<OperationalActionResult> => {
      try {
        const blob = await backendBlobRequest(role, `/operations/countryReports/${encodeURIComponent(report.id)}/outputs/${encodeURIComponent(outputId)}/content`);
        if (!blob) return { ok: false, errors: ["Generated output content requires the temporary backend."] };
        const href = URL.createObjectURL(blob);
        const anchor = document.createElement("a"); anchor.href = href; anchor.download = fileName; anchor.click(); URL.revokeObjectURL(href);
        return { ok: true };
      } catch (error) { return operationError(error); }
    },
    transitionRecord: async (role: Role, collection: "reportingCycles" | "countryReports" | "corrections", id: string, expectedVersion: number, status: string, reason: string): Promise<OperationalActionResult> => {
      const idempotencyKey = `transition:${collection}:${id}:${expectedVersion}:${status}`;
      try {
        const payload = await mutate(role, `/operations/${collection}/${encodeURIComponent(id)}/transition`, {
          method: "POST", headers: { "Content-Type": "application/json", "Idempotency-Key": idempotencyKey, "X-Correlation-Id": crypto.randomUUID() },
          body: JSON.stringify({ expectedVersion, status, reason })
        });
        return payload ? { ok: true } : local.transitionRecord(role, collection, id, expectedVersion, status, reason, idempotencyKey);
      } catch (error) { return operationError(error); }
    },
    syncCountryReportSources: async (
      role: Role,
      report: CountryReport,
      resultVersionIds: string[],
      workflowRecords: WorkflowRecord[]
    ): Promise<OperationalActionResult> => {
      const idempotencyKey = crypto.randomUUID();
      try {
        const payload = await mutate(role, `/operations/countryReports/${encodeURIComponent(report.id)}/sources`, {
          method: "POST",
          headers: { "Content-Type": "application/json", "Idempotency-Key": idempotencyKey, "X-Correlation-Id": idempotencyKey },
          body: JSON.stringify({
            expectedVersion: report.version,
            resultVersionIds,
            reason: "Add or refresh exact frozen result versions in the annual-report basket"
          })
        });
        return payload ? { ok: true } : local.syncCountryReportSources(role, report.id, report.version, resultVersionIds, workflowRecords, idempotencyKey);
      } catch (error) { return operationError(error); }
    },
    freezeCountryReport: async (role: Role, report: CountryReport, workflowRecords: WorkflowRecord[] = []): Promise<OperationalActionResult> => {
      const idempotencyKey = crypto.randomUUID();
      try {
        const payload = await mutate(role, `/operations/countryReports/${encodeURIComponent(report.id)}/snapshot`, {
          method: "POST", headers: { "Content-Type": "application/json", "Idempotency-Key": idempotencyKey, "X-Correlation-Id": idempotencyKey },
          body: JSON.stringify({ expectedVersion: report.version })
        });
        return payload ? { ok: true } : local.freezeCountryReport(role, report.id, report.version, idempotencyKey, workflowRecords);
      } catch (error) { return operationError(error); }
    }
  };
}
