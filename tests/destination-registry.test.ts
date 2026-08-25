import { describe, expect, test } from "vitest";
import { TEST_ROLES } from "../src/auth/roles";
import { BACKEND_CAPABILITY_REGISTRY, backendCapabilityForPath } from "../src/routing/backendCapabilityRegistry";
import {
  ROLE_PORTAL_PROFILES, SIGNED_IN_DESTINATION_INVENTORY, SIGNED_IN_DESTINATION_REGISTRY, destinationForHref
} from "../src/routing/destinationRegistry";
import { workspaceConfigForRole } from "../src/workspace/workspaceConfig";
import sitemap from "../src/sitemap.json";

describe("canonical signed-in destination registry", () => {
  test("defines every destination once across workspace and administration", () => {
    expect(SIGNED_IN_DESTINATION_INVENTORY).toEqual({
      total: 35,
      work: 27,
      access: 5,
      account: 3,
      areas: { workspace: 30, platformAdmin: 5 }
    });
    const destinations = Object.values(SIGNED_IN_DESTINATION_REGISTRY);
    expect(new Set(destinations.map((destination) => destination.id)).size).toBe(35);
    expect(new Set(destinations.map((destination) => destination.href)).size).toBe(35);
  });

  test("makes all six role portals ordered references to canonical destinations", () => {
    expect(Object.keys(ROLE_PORTAL_PROFILES)).toEqual(TEST_ROLES);
    for (const role of TEST_ROLES) {
      const workspace = workspaceConfigForRole(role);
      const profile = ROLE_PORTAL_PROFILES[role];
      expect(profile.homeHref).toBe(workspace.homeHref);
      expect(profile.destinationIds.map((id) => SIGNED_IN_DESTINATION_REGISTRY[id].href)).toEqual(
        workspace.nav.map((item) => item.href)
      );
      expect(profile.destinationIds.every((id) => Boolean(SIGNED_IN_DESTINATION_REGISTRY[id]))).toBe(true);
    }
  });

  test("keeps one focused UNDP administration portal", () => {
    const profile = ROLE_PORTAL_PROFILES["platform-admin"];
    const paths = profile.destinationIds.map((id) => SIGNED_IN_DESTINATION_REGISTRY[id].href);
    expect(paths).toEqual(["/platform-admin", "/platform-admin/reporting-cycles", "/platform-admin/data", "/platform-admin/access", "/platform-admin/operations", "/workspace/profile"]);
    expect(destinationForHref("/platform-admin/operations")?.id).toBe("platform-admin:operations");
  });

  test("maps every signed-in path to one canonical backend capability", () => {
    const internalSections = new Set(["workspace", "platform-admin"]);
    const internalRoutes = sitemap.routes.filter((route) => internalSections.has(route.section));
    expect(internalRoutes).toHaveLength(68);
    for (const route of internalRoutes) {
      expect(BACKEND_CAPABILITY_REGISTRY[backendCapabilityForPath(route.path)], route.path).toBeDefined();
    }
  });
});
