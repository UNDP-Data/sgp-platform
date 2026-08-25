import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { Role } from "../auth/roles";
import { useOperationalStore } from "../operations/operationalStore";
import {
  createGmsRecord, initialGmsState, migrateGmsState, transitionGmsRecord, updateGmsRecord,
  type GmsCreateInput, type GmsState, type GmsTransitionInput, type GmsUpdateInput
} from "./gmsData";

export type GmsSyncState = {
  status: "idle" | "loading" | "connected" | "offline" | "error";
  message: string;
  lastSyncedAt?: string;
};

type GmsStore = GmsState & {
  syncState: GmsSyncState;
  setSyncState: (syncState: GmsSyncState) => void;
  replaceSnapshot: (snapshot: GmsState) => void;
  createRecord: (input: Omit<GmsCreateInput, "actor" | "correlationId"> & { role: Role }) => { ok: true; value: string } | { ok: false; errors: string[]; conflict?: boolean };
  updateRecord: (input: Omit<GmsUpdateInput, "actor" | "correlationId"> & { role: Role }) => { ok: true; value: string } | { ok: false; errors: string[]; conflict?: boolean };
  transitionRecord: (input: Omit<GmsTransitionInput, "actor" | "correlationId"> & { role: Role }) => { ok: true } | { ok: false; errors: string[]; conflict?: boolean };
  resetGms: () => void;
};

export const useGmsStore = create<GmsStore>()(persist((set, get) => ({
  ...initialGmsState(),
  syncState: { status: "idle", message: "Waiting to load the authorized GMS assignment." },
  setSyncState: (syncState) => set({ syncState }),
  replaceSnapshot: (snapshot) => set(migrateGmsState(snapshot)),
  createRecord: (input) => {
    try {
      const result = createGmsRecord(get(), useOperationalStore.getState(), {
        ...input, actor: `demo-${input.role}`, correlationId: crypto.randomUUID()
      });
      set(result.state);
      return { ok: true, value: result.record.id };
    } catch (error) {
      return { ok: false, errors: [error instanceof Error ? error.message : "The GMS record could not be created."] };
    }
  },
  updateRecord: (input) => {
    try {
      const result = updateGmsRecord(get(), useOperationalStore.getState(), {
        ...input, actor: `demo-${input.role}`, correlationId: crypto.randomUUID()
      });
      set(result.state);
      return { ok: true, value: result.record.id };
    } catch (error) {
      const message = error instanceof Error ? error.message : "The GMS record could not be updated.";
      return { ok: false, errors: [message], conflict: /Expected version/i.test(message) };
    }
  },
  transitionRecord: (input) => {
    try {
      const result = transitionGmsRecord(get(), useOperationalStore.getState(), {
        ...input,
        actor: `demo-${input.role}`,
        correlationId: crypto.randomUUID()
      });
      set(result.state);
      return { ok: true };
    } catch (error) {
      const message = error instanceof Error ? error.message : "The GMS transition could not be completed.";
      return { ok: false, errors: [message], conflict: /Expected version|idempotency/i.test(message) };
    }
  },
  resetGms: () => set(initialGmsState())
}), {
  name: "sgp-integrated-gms-v1",
  version: 2,
  storage: createJSONStorage(() => localStorage),
  migrate: (value) => migrateGmsState(value),
  partialize: (state) => ({
    schemaVersion: state.schemaVersion, packageVersion: state.packageVersion, sourceContracts: state.sourceContracts,
    fundingEnvelopes: state.fundingEnvelopes, allocationEvents: state.allocationEvents, importRuns: state.importRuns,
    budgetCycles: state.budgetCycles, annualWorkPlans: state.annualWorkPlans, qaRules: state.qaRules, qaIssues: state.qaIssues,
    transitionAssessments: state.transitionAssessments, reportingPeriods: state.reportingPeriods, projectionScenarios: state.projectionScenarios,
    savedViews: state.savedViews, auditEvents: state.auditEvents, idempotency: state.idempotency
  })
}));
