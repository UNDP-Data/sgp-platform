import { describe, expect, test } from "vitest";
import { TEST_ROLES } from "../src/auth/roles";
import { findRoute } from "../src/routing";
import { canAccessPath } from "../src/routing/access";
import {
  ROLE_PORTAL_PROFILES, SIGNED_IN_DESTINATION_REGISTRY, destinationForHref
} from "../src/routing/destinationRegistry";
import { legacyDestination } from "../src/routing/legacyRedirects";
import sitemap from "../src/sitemap.json";
import {
  ROLE_NAVIGATION_INVENTORY, WORKSPACE_DESTINATION_IDS, workspaceConfigForRole, type WorkspaceDestinationId
} from "../src/workspace/workspaceConfig";
import { roleTabScope, workspaceTabContract } from "../src/workspace/workspaceTabModel";
import { workflowCodeForRoute } from "../src/workspace/workflowRouteRegistry";
import {
  ADMIN_SURFACE_ACCEPTANCE, PLATFORM_ADMIN_DEEP_LINK_ACCEPTANCE, WORKSPACE_SURFACE_ACCEPTANCE
} from "./fixtures/role-tab-acceptance";

describe("six-role first-level destination acceptance contract", () => {
  test("covers every specialized workspace and focused Platform Admin surface", () => {
    expect(Object.keys(WORKSPACE_SURFACE_ACCEPTANCE).sort()).toEqual([...WORKSPACE_DESTINATION_IDS].sort());
    expect(Object.keys(ADMIN_SURFACE_ACCEPTANCE).sort()).toEqual([
      "access-access", "access-data", "access-operations", "access-overview", "access-reporting-cycles"
    ]);
  });

  test("makes every visible role destination canonical, entitled and non-legacy", () => {
    const visibleDestinations = TEST_ROLES.flatMap((role) => workspaceConfigForRole(role).nav.map((item) => ({ role, item })));
    const inventoryTotal = TEST_ROLES.reduce((total, role) => total + ROLE_NAVIGATION_INVENTORY[role].counts.total, 0);
    expect(visibleDestinations).toHaveLength(inventoryTotal);

    for (const { role, item } of visibleDestinations) {
      const profile = ROLE_PORTAL_PROFILES[role];
      const destination = destinationForHref(item.href);
      expect(destination, `${role}:${item.id} registry`).toBeDefined();
      expect(profile.destinationIds, `${role}:${item.id} profile`).toContain(destination!.id);
      expect(canAccessPath(role, item.href), `${role}:${item.id} entitlement`).toBe(true);
      expect(legacyDestination(item.href), `${role}:${item.id} legacy redirect`).toBeNull();
      expect(findRoute(sitemap.routes, item.href)?.path, `${role}:${item.id} canonical route`).not.toBe("*");

      if (item.href.startsWith("/workspace")) {
        const workspaceId = destination!.navigationId as WorkspaceDestinationId;
        expect(WORKSPACE_SURFACE_ACCEPTANCE[workspaceId], `${role}:${item.id} specialized surface`).toBeDefined();
        expect(workspaceTabContract(workspaceId).workflowId, `${role}:${item.id} WF code`).toBe(workflowCodeForRoute(item.href));
        const scope = roleTabScope(role, workspaceId);
        expect(scope.task.trim().length, `${role}:${item.id} task`).toBeGreaterThan(20);
        expect(scope.handoff.trim().length, `${role}:${item.id} handoff`).toBeGreaterThan(20);
        expect(scope.completeWhen.trim().length, `${role}:${item.id} completion`).toBeGreaterThan(20);
      } else {
        expect(role, item.href).toBe("platform-admin");
        expect(ADMIN_SURFACE_ACCEPTANCE[item.id], `${role}:${item.id} specialized surface`).toBeDefined();
        expect(workflowCodeForRoute(item.href), `${role}:${item.id} WF code`).toMatch(/^WF-\d{3}$/u);
      }
    }
  });

  test("keeps role profiles as ordered, duplicate-free references to the registry", () => {
    for (const role of TEST_ROLES) {
      const profile = ROLE_PORTAL_PROFILES[role];
      const workspace = workspaceConfigForRole(role);
      expect(new Set(profile.destinationIds).size, role).toBe(profile.destinationIds.length);
      expect(profile.destinationIds.map((id) => SIGNED_IN_DESTINATION_REGISTRY[id].href), role).toEqual(
        workspace.nav.map((item) => item.href)
      );
    }
  });

  test("entitles Platform Admin to governed master-data deep links without adding rail tabs", () => {
    const role = "platform-admin" as const;
    const railHrefs = workspaceConfigForRole(role).nav.map((item) => item.href);
    const portalDestinations = ROLE_PORTAL_PROFILES[role].destinationIds;

    for (const deepLink of PLATFORM_ADMIN_DEEP_LINK_ACCEPTANCE) {
      const destination = destinationForHref(deepLink.href);
      expect(destination, deepLink.id).toBeDefined();
      expect(destination!.navigationId).toBe(deepLink.id);
      expect(canAccessPath(role, deepLink.href), deepLink.id).toBe(true);
      expect(railHrefs, `${deepLink.id} stays off the admin rail`).not.toContain(deepLink.href);
      expect(portalDestinations, `${deepLink.id} stays outside visible portal destinations`).not.toContain(destination!.id);
      expect(WORKSPACE_SURFACE_ACCEPTANCE[deepLink.id], `${deepLink.id} specialized surface`).toBeDefined();
      expect(workspaceTabContract(deepLink.id).workflowId).toBe(workflowCodeForRoute(deepLink.href));
      expect(roleTabScope(role, deepLink.id).mode).toBe("administer");
      expect(legacyDestination(deepLink.href)).toBeNull();
    }
  });

  test("keeps learning, saved items and profile in account mode for every role", () => {
    const accountDestinations = ["learning", "saved", "profile"] as const;
    const businessAuthorityHandoff = /(?:send|return|advance|submit).*(?:national coordinator|reviewer|NSC|CPMT|country owner|committee)/iu;

    for (const role of TEST_ROLES) {
      for (const destinationId of accountDestinations) {
        const contract = workspaceTabContract(destinationId);
        const scope = roleTabScope(role, destinationId);
        expect(contract.surface, `${role}:${destinationId} surface`).toBe("account");
        expect(scope.mode, `${role}:${destinationId} mode`).toBe("account");
        expect(scope.handoff, `${role}:${destinationId} account boundary`).toMatch(
          /no business record|no workflow authority|access or assignment change/iu
        );
        expect(scope.handoff, `${role}:${destinationId} no business handoff`).not.toMatch(businessAuthorityHandoff);
      }
    }
  });
});
