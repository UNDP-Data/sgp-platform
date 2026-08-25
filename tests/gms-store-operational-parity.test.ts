import { beforeEach, describe, expect, test } from "vitest";
import { BackendDomain, HttpError } from "../server/domain";
import { initialBackendState, type BackendState } from "../server/state";
import { useGmsStore } from "../src/gms/gmsStore";
import { initialOperationalState, type OperationalState } from "../src/operations/operationalData";
import { useOperationalStore } from "../src/operations/operationalStore";

function memoryDomain(operations: OperationalState) {
  let backendState: BackendState = { ...initialBackendState(), operations: structuredClone(operations) };
  const database = {
    db: { exec: () => undefined },
    state: () => structuredClone(backendState),
    writeState: (next: BackendState) => {
      backendState = structuredClone(next);
      return { revision: 2, updatedAt: "2026-08-23T12:00:00.000Z" };
    },
    audit: () => undefined
  } as unknown as ConstructorParameters<typeof BackendDomain>[0];
  return new BackendDomain(database);
}

function backendError(run: () => unknown) {
  try {
    run();
  } catch (error) {
    expect(error).toBeInstanceOf(HttpError);
    return (error as HttpError).message;
  }
  throw new Error("Expected the connected domain mutation to be rejected.");
}

describe("offline GMS operational-reference parity", () => {
  test("denies direct GMS snapshots to roles without a GMS workspace", () => {
    const domain = memoryDomain(initialOperationalState());
    expect(() => domain.gmsSnapshot("platform-admin")).toThrow(/not available/i);
    expect(() => domain.gmsSnapshot("nsc")).toThrow(/not available/i);
    expect(domain.gmsSnapshot("programme-assistant").annualWorkPlans.length).toBeGreaterThan(0);
  });

  beforeEach(() => {
    useOperationalStore.getState().resetOperations();
    useGmsStore.getState().resetGms();
  });

  test("uses the current programme register for creation, matching the connected domain", () => {
    const operations = initialOperationalState();
    operations.programmes = operations.programmes.filter((programme) => programme.id !== "PRG-KEN-OP8");
    useOperationalStore.getState().replaceSnapshot(operations);
    const input = {
      collection: "annualWorkPlans" as const,
      role: "national-coordinator" as const,
      reason: "Create a plan against the current programme register",
      values: {
        code: "KEN-AWP-LIVE-REFERENCE", programmeId: "PRG-KEN-OP8", cycleId: "BUD-CYCLE-2027", planType: "ANNUAL", blockingQaIssueIds: [],
        lines: [{ id: "LINE-LIVE-1", activity: "Community monitoring", costCategory: "MONITORING", sgpAmount: 1000, cofinancingAmount: 100, priorApprovedAmount: 0, actualAmount: 0, explanation: "Live-reference parity test." }]
      }
    };

    const local = useGmsStore.getState().createRecord(input);
    const connected = backendError(() => memoryDomain(operations).createGms("national-coordinator", "annualWorkPlans", input));

    expect(local).toEqual({ ok: false, errors: [expect.stringMatching(/programme does not exist/i)] });
    expect(connected).toMatch(/programme does not exist/i);
  });

  test("uses the current document register for edits, matching the connected domain", () => {
    const operations = initialOperationalState();
    operations.documents = operations.documents.map((document) => ({
      ...document,
      versions: document.versions.filter((version) => version.id !== "DV-KEN-CPS-002")
    }));
    useOperationalStore.getState().replaceSnapshot(operations);
    const input = {
      collection: "allocationEvents" as const,
      id: "ALL-KEN-2026-01",
      expectedVersion: 1,
      role: "cpmt" as const,
      reason: "Recheck authority evidence against the current document register",
      values: { decisionAuthority: "Current authority reference check" }
    };

    const local = useGmsStore.getState().updateRecord(input);
    const connected = backendError(() => memoryDomain(operations).updateGms("cpmt", "allocationEvents", input.id, input));

    expect(local).toEqual({ ok: false, errors: [expect.stringMatching(/valid authority evidence/i)], conflict: false });
    expect(connected).toMatch(/valid authority evidence/i);
  });

  test("honors a live appointment revocation for transitions, matching the connected domain", () => {
    const operations = initialOperationalState();
    operations.appointments = operations.appointments.map((appointment) => appointment.id === "APT-KEN-NC-001"
      ? { ...appointment, status: "Revoked" }
      : appointment);
    useOperationalStore.getState().replaceSnapshot(operations);
    const input = {
      collection: "annualWorkPlans" as const,
      id: "AWP-KEN-2027",
      expectedVersion: 1,
      toStatus: "SUBMITTED",
      role: "national-coordinator" as const,
      reason: "Submit after the live appointment change"
    };

    const local = useGmsStore.getState().transitionRecord(input);
    const connected = backendError(() => memoryDomain(operations).transitionGms("national-coordinator", "annualWorkPlans", input.id, input));

    expect(local).toEqual({ ok: false, errors: [expect.stringMatching(/active assignment/i)], conflict: false });
    expect(connected).toMatch(/active assignment/i);
  });

  test("rejects an unlocked WF-008 country report as an official-period manifest in both offline and connected modes", () => {
    const operations = initialOperationalState();
    useOperationalStore.getState().replaceSnapshot(operations);
    const input = {
      collection: "reportingPeriods" as const,
      id: "RPT-PERIOD-2026-Q3",
      expectedVersion: 1,
      role: "cpmt" as const,
      reason: "Attempt to bind an unlocked country report to official publication",
      values: { countryReportSources: [{ countryReportId: "AMR-KEN-2026" }] }
    };

    const local = useGmsStore.getState().updateRecord(input);
    const connected = backendError(() => memoryDomain(operations).updateGms("cpmt", "reportingPeriods", input.id, input));

    expect(local).toEqual({ ok: false, errors: [expect.stringMatching(/must be Locked/i)], conflict: false });
    expect(connected).toMatch(/must be Locked/i);
  });
});
