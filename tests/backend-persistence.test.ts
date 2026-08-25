import { describe, expect, test } from "vitest";
import {
  accountRoleForOperationalRole, isOperationalRole, operationalRoleForAccount, parseOperationalRole
} from "../src/workspace/operationalRoles";
import {
  BACKEND_SCHEMA_VERSION, CANONICAL_GENERIC_WORKFLOW_SEEDS, initialBackendState, migrateBackendState,
  workflowSeedIntegrityIssues
} from "../server/state";

describe("temporary backend state simplification", () => {
  test("safely strips retired synthetic administration state from an older database", () => {
    const migrated = migrateBackendState({
      ...initialBackendState(),
      schemaVersion: 9,
      controlPlaneItems: [{ id: "CTL-LEGACY", name: "Synthetic incident", state: "Monitoring" }],
      controlPlaneOverrides: { "CTL-LEGACY": { version: 3, history: [{ note: "Retired note" }] } }
    });

    expect(migrated.schemaVersion).toBe(BACKEND_SCHEMA_VERSION);
    expect("controlPlaneItems" in migrated).toBe(false);
    expect("controlPlaneOverrides" in migrated).toBe(false);
    expect(migrated.operations).toBeDefined();
    expect(migrated.learningProgress).toEqual({});
  });

  test("uses one account-to-operational role contract in browser and server code", () => {
    expect(isOperationalRole("national-coordinator")).toBe(true);
    expect(parseOperationalRole("platform-admin")).toBeNull();
    expect(operationalRoleForAccount("platform-admin")).toBeNull();
    expect(parseOperationalRole("agency-programme")).toBeNull();
    expect(accountRoleForOperationalRole("reviewer")).toBe("reviewer");
  });

  test("deduplicates compatible preference stores while retaining divergent legacy values for explicit resolution", () => {
    const preference = { language: "English", deadlineEmails: true, serviceUpdates: false };
    const accountOnly = migrateBackendState({
      ...initialBackendState(), schemaVersion: 10, preferences: {}, accountPreferences: { "national-coordinator": preference }
    });
    expect(accountOnly.preferences["national-coordinator"]).toEqual(preference);
    expect(accountOnly.accountPreferences["national-coordinator"]).toBeUndefined();

    const duplicate = migrateBackendState({
      ...initialBackendState(), schemaVersion: 10, preferences: { reviewer: preference }, accountPreferences: { reviewer: { ...preference } }
    });
    expect(duplicate.preferences.reviewer).toEqual(preference);
    expect(duplicate.accountPreferences.reviewer).toBeUndefined();

    const divergent = migrateBackendState({
      ...initialBackendState(), schemaVersion: 10, preferences: { reviewer: preference },
      accountPreferences: { reviewer: { ...preference, language: "Francais" } }
    });
    expect(divergent.preferences.reviewer?.language).toBe("English");
    expect(divergent.accountPreferences.reviewer?.language).toBe("Francais");
  });

  test("derives backend-doctor workflow integrity from canonical generic seeds without rejecting valid added records", () => {
    const state = initialBackendState();
    expect(state.records).toHaveLength(CANONICAL_GENERIC_WORKFLOW_SEEDS.length);
    expect(workflowSeedIntegrityIssues(state.records)).toEqual([]);

    const added = structuredClone(state.records[0]);
    added.id = "KEN-INT-ADDED";
    expect(workflowSeedIntegrityIssues([...state.records, added])).toEqual([]);

    expect(workflowSeedIntegrityIssues(state.records.slice(1))).toContain("Canonical workflow seed KEN-INT-001 is missing.");

    const wrongFamily = structuredClone(state.records);
    wrongFamily[0].section = "amr";
    expect(workflowSeedIntegrityIssues(wrongFamily)).toEqual(expect.arrayContaining([
      "Workflow KEN-INT-001 duplicates specialized amr runtime state.",
      "Canonical workflow seed KEN-INT-001 must use intake, found amr."
    ]));

    expect(workflowSeedIntegrityIssues([...state.records, structuredClone(state.records[0])]))
      .toContain("Workflow ID KEN-INT-001 occurs 2 times.");
  });
});
