import { useEffect } from "react";
import type { Role } from "../auth/roles";
import { authorizationContextForState, type OperationalState } from "../operations/operationalData";
import { useOperationalStore } from "../operations/operationalStore";
import { BackendApiError, backendRequest } from "../services/backend";
import { readWorkflowFile, removeWorkflowFile, storeWorkflowFile } from "./workflowFiles";
import type { OperationalRole, WorkflowSection, WorkflowValue } from "./workflowDefinitions";
import type { GrantState } from "./workflowDefinitions";
import {
  accountRoleForOperationalRole, operationalRole, reviewerAssignedApplicationVersionId, useWorkflowStore, workflowRecordForRoleView, type SupportCase, type WorkflowAttachment, type WorkflowRecord, type WorkspacePreferences
} from "./workflowStore";

type ActionResult = { ok: true; value?: string } | { ok: false; errors: string[] };
type Snapshot = Pick<ReturnType<typeof useWorkflowStore.getState>, "records" | "supportCases" | "preferences">;
type MutationPayload = { snapshot: Snapshot; id?: string; result?: { id?: string } };

function actionError(error: unknown): ActionResult {
  if (error instanceof BackendApiError) return { ok: false, errors: error.details.length ? error.details : [error.message] };
  return { ok: false, errors: [error instanceof Error ? error.message : "The backend operation failed."] };
}

function applySnapshot(snapshot: Snapshot, role: OperationalRole) {
  const response = useWorkflowStore.getState().hydrateSnapshot(snapshot, role);
  if (!response.ok) throw new Error(response.errors.join(" "));
}

async function mutation(role: OperationalRole, path: string, init: RequestInit) {
  const payload = await backendRequest<MutationPayload>(accountRoleForOperationalRole(role), path, init);
  if (payload?.snapshot) applySnapshot(payload.snapshot, role);
  return payload;
}

export function BackendWorkspaceBridge({ role }: { role: Role }) {
  useEffect(() => {
    if (!["programme-assistant", "reviewer", "nsc", "national-coordinator", "cpmt"].includes(role)) return;
    let active = true;
    useWorkflowStore.getState().setBackendStatus({ state: "loading", message: "Loading the current workflow snapshot." });
    backendRequest<{ snapshot: Snapshot }>(role, "/workspace/snapshot").then(async (payload) => {
      if (!active) return;
      if (payload?.snapshot) {
        try {
          applySnapshot(payload.snapshot, operationalRole(role)!);
        } catch (initialError) {
          // Role switches can complete the workflow request before the parallel
          // operational-assignment request. Reconcile once against the same
          // backend's role-scoped authority snapshot, then re-run the boundary
          // check; never accept a workflow snapshot against stale role context.
          const assignment = await backendRequest<{ snapshot: OperationalState }>(role, "/operations/snapshot");
          if (!active) return;
          if (!assignment?.snapshot) throw initialError;
          useOperationalStore.getState().replaceSnapshot(assignment.snapshot);
          applySnapshot(payload.snapshot, operationalRole(role)!);
        }
        useWorkflowStore.getState().setBackendStatus({ state: "ready", message: "Workflow records are synchronized with the temporary backend." });
      } else {
        useWorkflowStore.getState().setBackendStatus({ state: "offline", message: "The temporary backend is unavailable; verified browser records remain available." });
      }
    }).catch((error) => {
      if (active) useWorkflowStore.getState().setBackendStatus({
        state: "error",
        message: error instanceof Error ? error.message : "The current workflow snapshot could not be loaded."
      });
    });
    return () => { active = false; };
  }, [role]);
  return null;
}

export function useWorkflowActions() {
  const local = useWorkflowStore();
  return {
    createRecord: async (section: WorkflowSection, role: OperationalRole, programmeId?: string) => {
      try {
        const payload = await mutation(role, "/workflows", {
          method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ section, programmeId })
        });
        return payload?.id || local.createRecord(section, role, programmeId);
      } catch {
        return "";
      }
    },
    updateRecord: async (id: string, role: OperationalRole, patch: { title: string; summary: string; values: Record<string, WorkflowValue>; expectedVersion?: number }): Promise<ActionResult> => {
      try {
        const payload = await mutation(role, `/workflows/${encodeURIComponent(id)}`, {
          method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(patch)
        });
        return payload ? { ok: true } : local.updateRecord(id, role, patch);
      } catch (error) { return actionError(error); }
    },
    advanceRecord: async (id: string, role: OperationalRole): Promise<ActionResult> => {
      try {
        const payload = await mutation(role, `/workflows/${encodeURIComponent(id)}/advance`, { method: "POST" });
        return payload ? { ok: true } : local.advanceRecord(id, role);
      } catch (error) { return actionError(error); }
    },
    attestDecision: async (id: string, role: OperationalRole, attestation: string, expectedVersion?: number): Promise<ActionResult> => {
      try {
        const payload = await mutation(role, `/workflows/${encodeURIComponent(id)}/attest`, {
          method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ attestation, expectedVersion })
        });
        return payload ? { ok: true } : local.attestDecision(id, role, attestation, expectedVersion);
      } catch (error) { return actionError(error); }
    },
    transitionGrantRecord: async (id: string, role: OperationalRole, status: GrantState, reason: string): Promise<ActionResult> => {
      try {
        const payload = await mutation(role, `/workflows/${encodeURIComponent(id)}/transition`, {
          method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status, reason })
        });
        return payload ? { ok: true } : local.transitionGrantRecord(id, role, status, reason);
      } catch (error) { return actionError(error); }
    },
    returnRecord: async (id: string, role: OperationalRole, reason: string): Promise<ActionResult> => {
      try {
        const payload = await mutation(role, `/workflows/${encodeURIComponent(id)}/return`, {
          method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ reason })
        });
        return payload ? { ok: true } : local.returnRecord(id, role, reason);
      } catch (error) { return actionError(error); }
    },
    convertDecisionToGrant: async (id: string, role: OperationalRole, idempotencyKey: string): Promise<ActionResult> => {
      try {
        const payload = await mutation(role, `/workflows/${encodeURIComponent(id)}/convert-to-grant`, {
          method: "POST", headers: { "Content-Type": "application/json", "Idempotency-Key": idempotencyKey }, body: JSON.stringify({ idempotencyKey })
        });
        return payload?.result?.id ? { ok: true, value: payload.result.id } : { ok: false, errors: ["Decision-to-grant conversion requires the temporary backend."] };
      } catch (error) { return actionError(error); }
    },
    convertIntakeToApplication: async (id: string, role: OperationalRole, idempotencyKey: string): Promise<ActionResult> => {
      try {
        const payload = await mutation(role, `/workflows/${encodeURIComponent(id)}/convert-to-application`, {
          method: "POST", headers: { "Content-Type": "application/json", "Idempotency-Key": idempotencyKey }, body: JSON.stringify({ idempotencyKey })
        });
        if (payload?.result?.id) return { ok: true, value: payload.result.id };
        const local = useWorkflowStore.getState().convertIntakeToApplication(id, role);
        return local.ok ? { ok: true, value: local.value } : local;
      } catch (error) { return actionError(error); }
    },
    addNote: async (id: string, role: OperationalRole, body: string): Promise<ActionResult> => {
      try {
        const payload = await mutation(role, `/workflows/${encodeURIComponent(id)}/notes`, {
          method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ body })
        });
        return payload ? { ok: true } : local.addNote(id, role, body);
      } catch (error) { return actionError(error); }
    },
    uploadEvidence: async (record: WorkflowRecord, role: OperationalRole, file: File, attachment: WorkflowAttachment): Promise<ActionResult> => {
      try {
        const payload = await mutation(role, `/workflows/${encodeURIComponent(record.id)}/files`, {
          method: "POST",
          headers: { "Content-Type": file.type || "application/octet-stream", "X-File-Name": encodeURIComponent(file.name), "X-File-Id": attachment.id },
          body: file
        });
        if (payload) return { ok: true };
        await storeWorkflowFile(attachment.id, file);
        const result = local.addAttachment(record.id, role, attachment);
        if (!result.ok) await removeWorkflowFile(attachment.id);
        return result;
      } catch (error) { return actionError(error); }
    },
    downloadEvidence: async (record: WorkflowRecord, role: OperationalRole, attachment: WorkflowAttachment) => {
      const workflowRecords = useWorkflowStore.getState().records;
      const operations = useOperationalStore.getState();
      const context = authorizationContextForState(operations, accountRoleForOperationalRole(role));
      const assignedVersionId = role === "reviewer"
        ? reviewerAssignedApplicationVersionId(workflowRecords, record.id, context.personId, operations)
        : undefined;
      if (record.section === "proposals" && role === "reviewer"
        && !workflowRecordForRoleView(record, role, assignedVersionId).attachments.some((item) => item.id === attachment.id)) return null;
      const backend = await backendRequest<Blob>(accountRoleForOperationalRole(role), `/workflows/${encodeURIComponent(record.id)}/files/${encodeURIComponent(attachment.id)}`);
      return backend || readWorkflowFile(attachment.id);
    },
    removeEvidence: async (record: WorkflowRecord, role: OperationalRole, attachment: WorkflowAttachment): Promise<ActionResult> => {
      try {
        const payload = await mutation(role, `/workflows/${encodeURIComponent(record.id)}/files/${encodeURIComponent(attachment.id)}`, { method: "DELETE" });
        if (payload) return { ok: true };
        const result = local.removeAttachment(record.id, role, attachment.id);
        if (result.ok) await removeWorkflowFile(attachment.id);
        return result;
      } catch (error) { return actionError(error); }
    },
    createSupportCase: async (role: OperationalRole, category: string, subject: string, description: string) => {
      try {
        const payload = await mutation(role, "/support/cases", {
          method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ category, subject, description })
        });
        return payload?.id || local.createSupportCase(role, category, subject, description);
      } catch { return ""; }
    },
    updateSupportCase: async (id: string, role: OperationalRole, status: SupportCase["status"], note: string): Promise<ActionResult> => {
      try {
        const payload = await mutation(role, `/support/cases/${encodeURIComponent(id)}`, {
          method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status, note })
        });
        return payload ? { ok: true } : local.updateSupportCase(id, role, status, note);
      } catch (error) { return actionError(error); }
    },
    savePreferences: async (role: OperationalRole, preferences: WorkspacePreferences): Promise<ActionResult> => {
      try {
        const payload = await mutation(role, "/preferences", {
          method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(preferences)
        });
        if (!payload) local.savePreferences(role, preferences);
        return { ok: true };
      } catch (error) { return actionError(error); }
    },
  };
}
