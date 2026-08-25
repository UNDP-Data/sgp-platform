import { describe, expect, test } from "vitest";
import { TEST_ROLES, type Role } from "../src/auth/roles";
import { GMS_WORKSPACE_BY_SECTION, isGmsWorkspaceSection } from "../src/gms/gmsRegistry";
import { WORKFLOW_DEFINITIONS } from "../src/workspace/workflowDefinitions";
import {
  SIGNED_IN_WORKSPACE_DESTINATIONS, WORKSPACE_DESTINATION_IDS, workspaceConfigForRole,
  type WorkspaceDestinationId
} from "../src/workspace/workspaceConfig";
import { roleTabScope, WORKSPACE_TAB_CONTRACTS } from "../src/workspace/workspaceTabModel";
import { workflowCodeForRoute } from "../src/workspace/workflowRouteRegistry";

const programmeRoles = TEST_ROLES.filter((role): role is Exclude<Role, "public" | "platform-admin"> => role !== "platform-admin");

describe("role-scoped workspace tab product contract", () => {
  test("defines an outcome, record, workflow and completion gate for every workspace destination", () => {
    expect(Object.keys(WORKSPACE_TAB_CONTRACTS).sort()).toEqual([...WORKSPACE_DESTINATION_IDS].sort());
    for (const id of WORKSPACE_DESTINATION_IDS) {
      const contract = WORKSPACE_TAB_CONTRACTS[id];
      expect(contract.workflowId).toBe(workflowCodeForRoute(SIGNED_IN_WORKSPACE_DESTINATIONS[id].href));
      expect(contract.outcome.length, `${id}: outcome`).toBeGreaterThan(12);
      expect(contract.recordType.length, `${id}: record type`).toBeGreaterThan(5);
      expect(contract.completionEvidence.length, `${id}: completion`).toBeGreaterThan(20);
    }
  });

  test("keeps every visible work tab within the role authority of its implementation", () => {
    for (const role of programmeRoles) {
      for (const item of workspaceConfigForRole(role).nav.filter((candidate) => candidate.group === "work")) {
        const section = item.href.split("/")[2];
        if (section in WORKFLOW_DEFINITIONS) {
          expect(WORKFLOW_DEFINITIONS[section as keyof typeof WORKFLOW_DEFINITIONS].roles, `${role}:${section}`).toContain(role);
        } else if (isGmsWorkspaceSection(section)) {
          expect(GMS_WORKSPACE_BY_SECTION[section].roles, `${role}:${section}`).toContain(role);
        }
      }
    }
  });

  test("gives each visible programme tab explicit role task, handoff and completion guidance", () => {
    for (const role of programmeRoles) {
      const nav = workspaceConfigForRole(role).nav;
      for (const item of nav) {
        const id = item.href === "/workspace" ? "overview" : item.href.split("/")[2] as WorkspaceDestinationId;
        const scope = roleTabScope(role, id);
        expect(item.cluster, `${role}:${id} cluster`).toBeTruthy();
        expect(scope.modeLabel.length, `${role}:${id} mode`).toBeGreaterThan(2);
        expect(scope.task.length, `${role}:${id} task`).toBeGreaterThan(20);
        expect(scope.handoff.length, `${role}:${id} handoff`).toBeGreaterThan(20);
        expect(scope.completeWhen.length, `${role}:${id} complete`).toBeGreaterThan(20);
      }
    }
  });

  test("makes reviewer context read-only and keeps official publication with CPMT", () => {
    for (const id of ["proposals", "organizations", "people"] as const) {
      expect(roleTabScope("reviewer", id).mode).toBe("view");
    }
    expect(workspaceConfigForRole("nsc").nav.map((item) => item.id)).not.toContain("reporting");
    expect(workspaceConfigForRole("national-coordinator").nav.map((item) => item.id)).not.toContain("reporting");
    expect(workspaceConfigForRole("cpmt").nav.map((item) => item.id)).toContain("reporting");
    expect(roleTabScope("nsc", "amr")).toMatchObject({ mode: "view", modeLabel: "Read-only oversight" });
    expect(roleTabScope("nsc", "amr").handoff).toMatch(/no NSC act|no .*endorsement authority/iu);
  });

  test("defines Support as requester-owned case tracking without fabricated service-desk authority", () => {
    for (const role of TEST_ROLES) {
      const scope = roleTabScope(role, "support");
      expect(scope.modeLabel, role).toBe("Requester-owned support");
      expect(scope.task, role).toMatch(/create and track this account's support cases/iu);
      expect(scope.handoff, role).toMatch(/external service-desk escalation is outside local authority/iu);
      expect(scope.completeWhen, role).toMatch(/status history and final resolution note/iu);
    }
  });

  test("keeps navigation groups short enough to scan", () => {
    for (const role of TEST_ROLES) {
      const counts = new Map<string, number>();
      for (const item of workspaceConfigForRole(role).nav) counts.set(item.cluster || "Workspace", (counts.get(item.cluster || "Workspace") || 0) + 1);
      expect(Math.max(...counts.values()), role).toBeLessThanOrEqual(7);
    }
  });
});
