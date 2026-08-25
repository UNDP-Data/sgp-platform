import { describe, expect, test } from "vitest";
import { TEST_ROLES, type Role } from "../src/auth/roles";
import sitemap from "../src/sitemap.json";
import {
  CUMULATIVE_WORKSPACE_DESTINATION_INVENTORY,
  ROLE_NAVIGATION_INVENTORY,
  SIGNED_IN_WORKSPACE_DESTINATIONS,
  WORKSPACE_DESTINATION_IDS,
  workspaceConfigForRole,
  workspaceEntitlementIdsForRole,
  workspacePathIsAvailable,
  type WorkspaceDestinationId
} from "../src/workspace/workspaceConfig";

const EXPECTED_NAVIGATION_IDS: Record<Exclude<Role, "public">, readonly string[]> = {
  "programme-assistant": [
    "overview", "programmes", "organizations", "people", "committees", "intake", "proposals", "grants", "monitoring",
    "results", "amr", "budgets", "corrections", "knowledge", "support", "learning", "saved", "profile"
  ],
  reviewer: ["overview", "reviews", "monitoring", "proposals", "organizations", "people", "support", "learning", "saved", "profile"],
  nsc: ["overview", "programmes", "committees", "decisions", "analytics", "amr", "support", "learning", "saved", "profile"],
  "national-coordinator": [
    "overview", "programmes", "organizations", "people", "committees", "intake", "proposals", "reviews", "decisions", "grants",
    "monitoring", "results", "amr", "budgets", "qa", "corrections", "knowledge", "analytics", "support", "learning", "saved", "profile"
  ],
  cpmt: [
    "overview", "programmes", "proposals", "grants", "agreements", "safeguards", "results", "amr", "reporting", "data-exchange", "analytics", "finance", "allocations", "budgets",
    "imports", "qa", "corrections", "transitions", "organizations", "people", "committees", "knowledge", "support", "learning", "saved", "profile"
  ],
  "platform-admin": ["access-overview", "access-reporting-cycles", "access-data", "access-access", "access-operations", "profile"],
};

const EXPECTED_COUNTS = {
  "programme-assistant": { total: 18, work: 15, access: 0, account: 3 },
  reviewer: { total: 10, work: 7, access: 0, account: 3 },
  nsc: { total: 10, work: 7, access: 0, account: 3 },
  "national-coordinator": { total: 22, work: 19, access: 0, account: 3 },
  cpmt: { total: 26, work: 23, access: 0, account: 3 },
  "platform-admin": { total: 6, work: 0, access: 5, account: 1 }
} as const;

describe("canonical signed-in navigation", () => {
  test("catalogues 29 cumulative non-overview workspace destinations exactly once", () => {
    expect(WORKSPACE_DESTINATION_IDS).toHaveLength(30);
    expect(new Set(WORKSPACE_DESTINATION_IDS).size).toBe(30);
    expect(CUMULATIVE_WORKSPACE_DESTINATION_INVENTORY.count).toBe(29);
    expect(CUMULATIVE_WORKSPACE_DESTINATION_INVENTORY.destinationIds).not.toContain("overview");
    expect(new Set(CUMULATIVE_WORKSPACE_DESTINATION_INVENTORY.hrefs).size).toBe(29);

    const canonicalPaths = new Set(sitemap.routes.map((route) => route.path));
    for (const id of WORKSPACE_DESTINATION_IDS) {
      const destination = SIGNED_IN_WORKSPACE_DESTINATIONS[id];
      expect(destination.id).toBe(id);
      expect(destination.href === "/workspace" || destination.href.startsWith("/workspace/")).toBe(true);
      expect(canonicalPaths.has(destination.href)).toBe(true);
    }

    const used = new Set(TEST_ROLES.flatMap((role) => ROLE_NAVIGATION_INVENTORY[role].workspaceEntitlementIds));
    expect([...used].filter((id) => id !== "overview").sort()).toEqual([...CUMULATIVE_WORKSPACE_DESTINATION_INVENTORY.destinationIds].sort());
  });

  test("preserves every role's exact navigation order and group counts", () => {
    for (const role of TEST_ROLES) {
      const workspace = workspaceConfigForRole(role);
      const inventory = ROLE_NAVIGATION_INVENTORY[role];
      expect(workspace.nav.map((item) => item.id)).toEqual(EXPECTED_NAVIGATION_IDS[role]);
      expect(inventory.navigationIds).toEqual(EXPECTED_NAVIGATION_IDS[role]);
      expect(inventory.navigationHrefs).toEqual(workspace.nav.map((item) => item.href));
      expect(inventory.counts).toEqual(EXPECTED_COUNTS[role]);
      expect(new Set(inventory.navigationHrefs).size).toBe(inventory.counts.total);
    }
  });

  test("keeps role-specific labels while sharing canonical destination identity", () => {
    const label = (role: Exclude<Role, "public">, id: string) => workspaceConfigForRole(role).nav.find((item) => item.id === id)?.label;
    expect(label("programme-assistant", "proposals")).toBe("Proposals");
    expect(label("reviewer", "proposals")).toBe("Application Evidence");
    expect(label("national-coordinator", "proposals")).toBe("Grant Applications");
    expect(label("cpmt", "proposals")).toBe("Proposals and Decisions");
    expect(label("cpmt", "imports")).toBe("Source Health");
    expect(label("platform-admin", "access-operations")).toBe("System Operations");
  });

  test("derives route access from entitlement IDs instead of visible rail composition", () => {
    expect(workspaceConfigForRole("platform-admin").nav.some((item) => item.id === "overview")).toBe(false);
    expect(workspaceEntitlementIdsForRole("platform-admin")).toContain("overview");
    expect(workspacePathIsAvailable("platform-admin", "/workspace")).toBe(true);

    for (const role of TEST_ROLES) {
      const entitled = new Set(workspaceEntitlementIdsForRole(role));
      for (const id of WORKSPACE_DESTINATION_IDS) {
        const href = SIGNED_IN_WORKSPACE_DESTINATIONS[id].href;
        const concretePath = id === "overview" ? href : `${href}/test-record`;
        expect(workspacePathIsAvailable(role, concretePath), `${role}:${id}`).toBe(entitled.has(id as WorkspaceDestinationId));
      }
      for (const item of workspaceConfigForRole(role).nav.filter((candidate) => candidate.href.startsWith("/workspace"))) {
        expect(entitled.has(item.id as WorkspaceDestinationId)).toBe(true);
      }
    }

    expect(workspaceEntitlementIdsForRole("public")).toEqual([]);
    expect(workspacePathIsAvailable("public", "/workspace/profile")).toBe(false);
    expect(workspacePathIsAvailable("national-coordinator", "/workspace/not-a-destination")).toBe(false);
  });
});
