import { useEffect } from "react";
import type { Role } from "../auth/roles";
import { BackendApiError, backendRequest } from "../services/backend";
import type { OperationalActionResult } from "../operations/operationalStore";
import type { GmsCollection, GmsRecord, GmsState } from "./gmsData";
import { GMS_WORKSPACE_REGISTRY } from "./gmsRegistry";
import { useGmsStore } from "./gmsStore";

type GmsMutation = { snapshot?: GmsState; result?: unknown };

function applySnapshot(snapshot?: GmsState) {
  if (snapshot) useGmsStore.getState().replaceSnapshot(snapshot);
}

function failure<T = unknown>(error: unknown): OperationalActionResult<T> {
  if (error instanceof BackendApiError) return { ok: false, errors: error.details.length ? error.details : [error.message], conflict: error.status === 409 };
  return { ok: false, errors: [error instanceof Error ? error.message : "The operational GMS service could not complete this action."] };
}

export function GmsBackendBridge({ role }: { role: Role }) {
  useEffect(() => {
    if (!GMS_WORKSPACE_REGISTRY.some((workspace) => workspace.roles.some((authorizedRole) => authorizedRole === role))) return;
    let active = true;
    useGmsStore.getState().setSyncState({ status: "loading", message: "Loading the authorized GMS assignment…" });
    backendRequest<{ snapshot: GmsState }>(role, "/gms/snapshot").then((payload) => {
      if (!active) return;
      if (payload?.snapshot) {
        applySnapshot(payload.snapshot);
        useGmsStore.getState().setSyncState({
          status: "connected",
          message: "Authorized records loaded from the temporary backend.",
          lastSyncedAt: new Date().toISOString()
        });
      } else {
        useGmsStore.getState().setSyncState({
          status: "offline",
          message: "The temporary backend is unavailable. This page is using its persisted local fallback."
        });
      }
    }).catch((error) => {
      if (!active) return;
      useGmsStore.getState().setSyncState({
        status: "error",
        message: error instanceof Error ? error.message : "The authorized GMS assignment could not be loaded."
      });
    });
    return () => { active = false; };
  }, [role]);
  return null;
}

export function useGmsActions() {
  const local = useGmsStore();
  return {
    createRecord: async (
      role: Role,
      collection: Exclude<GmsCollection, "projectionScenarios">,
      values: Record<string, unknown>,
      reason: string
    ): Promise<OperationalActionResult<string>> => {
      try {
        const payload = await backendRequest<GmsMutation>(role, `/gms/${collection}`, {
          method: "POST",
          headers: { "Content-Type": "application/json", "X-Correlation-Id": crypto.randomUUID() },
          body: JSON.stringify({ values, reason })
        });
        if (payload?.snapshot) {
          applySnapshot(payload.snapshot);
          return { ok: true, value: (payload.result as GmsRecord | undefined)?.id };
        }
        return local.createRecord({ collection, values, reason, role });
      } catch (error) {
        if (error instanceof BackendApiError && error.status !== 0) return failure(error);
        return local.createRecord({ collection, values, reason, role });
      }
    },
    updateRecord: async (
      role: Role,
      collection: Exclude<GmsCollection, "projectionScenarios">,
      id: string,
      expectedVersion: number,
      values: Record<string, unknown>,
      reason: string
    ): Promise<OperationalActionResult<string>> => {
      try {
        const payload = await backendRequest<GmsMutation>(role, `/gms/${collection}/${encodeURIComponent(id)}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json", "If-Match": `"${expectedVersion}"`, "X-Correlation-Id": crypto.randomUUID() },
          body: JSON.stringify({ expectedVersion, values, reason })
        });
        if (payload?.snapshot) {
          applySnapshot(payload.snapshot);
          return { ok: true, value: (payload.result as GmsRecord | undefined)?.id };
        }
        return local.updateRecord({ collection, id, expectedVersion, values, reason, role });
      } catch (error) {
        if (error instanceof BackendApiError && error.status !== 0) return failure(error);
        return local.updateRecord({ collection, id, expectedVersion, values, reason, role });
      }
    },
    transitionRecord: async (
      role: Role,
      collection: GmsCollection,
      id: string,
      expectedVersion: number,
      toStatus: string,
      reason: string,
      values: Record<string, unknown> = {}
    ): Promise<OperationalActionResult> => {
      const idempotencyKey = `${collection}:${id}:${expectedVersion}:${toStatus}`;
      try {
        const payload = await backendRequest<GmsMutation>(role, `/gms/${collection}/${encodeURIComponent(id)}/transition`, {
          method: "POST",
          headers: { "Content-Type": "application/json", "If-Match": `"${expectedVersion}"`, "Idempotency-Key": idempotencyKey, "X-Correlation-Id": crypto.randomUUID() },
          body: JSON.stringify({ expectedVersion, toStatus, reason, values })
        });
        if (payload?.snapshot) { applySnapshot(payload.snapshot); return { ok: true, value: payload.result }; }
        return local.transitionRecord({ collection, id, expectedVersion, toStatus, reason, role, idempotencyKey, values });
      } catch (error) {
        if (error instanceof BackendApiError && error.status !== 0) return failure(error);
        return local.transitionRecord({ collection, id, expectedVersion, toStatus, reason, role, idempotencyKey, values });
      }
    },
    exportCollection: async (role: Role, collection: GmsCollection, query = ""): Promise<Blob | null> => {
      try {
        return await backendRequest<Blob>(role, `/gms/${collection}/export${query}`);
      } catch {
        return null;
      }
    }
  };
}
