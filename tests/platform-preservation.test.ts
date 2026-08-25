import { readFile } from "node:fs/promises";
import { describe, expect, test } from "vitest";
import { TEST_ROLES } from "../src/auth/roles";
import { WORKSPACE_SIGN_IN_ROLES } from "../src/components/WorkspaceSignIn";
import {
  PUBLIC_CAPABILITY_GUARDS,
  PUBLIC_EXPERIENCE_ROUTE_PATHS,
  PROTECTED_WORKSPACE_DESTINATIONS,
  SYSTEM_SIMPLIFICATION_INVARIANTS
} from "../src/platformPreservation";
import runtimeSitemap from "../src/runtime-sitemap.json";
import sitemap from "../src/sitemap.json";
import { GRANT_APPLICATION_SECTIONS } from "../src/workspace/grantApplicationModel";
import {
  CUMULATIVE_WORKSPACE_DESTINATION_INVENTORY,
  ROLE_NAVIGATION_INVENTORY,
  workspaceConfigForRole,
  workspacePathIsAvailable
} from "../src/workspace/workspaceConfig";

const EXPECTED_PUBLIC_EXPERIENCE_ROUTES = [
  "/",
  "/funding",
  "/funding/grants/:grantId",
  "/portfolio",
  "/knowledge",
  "/knowledge/studio",
  "/knowledge/library",
  "/knowledge/resources/:resourceId",
  "/knowledge/saved",
  "/stories",
  "/stories/:contentId",
  "/community",
  "/community/events/:eventId",
  "/help",
  "/help/applicants",
  "/help/faq",
  "/help/templates",
  "/help/contact",
  "/search",
  "/prototype-notice",
  "/privacy",
  "/accessibility"
] as const;

const EXPECTED_PRIMARY_NAVIGATION = [
  { label: "Grants", path: "/funding" },
  { label: "Dashboard", path: "/portfolio" },
  { label: "Knowledge", path: "/knowledge" },
  { label: "Impact", path: "/stories" },
  { label: "Events", path: "/community" },
  { label: "Help", path: "/help" }
] as const;

const EXPECTED_ROLE_NAVIGATION_COUNTS = {
  "programme-assistant": 18,
  reviewer: 10,
  nsc: 10,
  "national-coordinator": 22,
  cpmt: 26,
  "platform-admin": 6
} as const;

describe("simplification preservation boundaries", () => {
  test("keeps the complete public and shared experience route baseline", () => {
    expect(PUBLIC_EXPERIENCE_ROUTE_PATHS).toEqual(EXPECTED_PUBLIC_EXPERIENCE_ROUTES);
    expect(SYSTEM_SIMPLIFICATION_INVARIANTS.publicExperienceRoutes).toBe(22);
    expect(sitemap.primaryNavigation).toEqual(EXPECTED_PRIMARY_NAVIGATION);
    expect(runtimeSitemap.primaryNavigation).toEqual(EXPECTED_PRIMARY_NAVIGATION);

    const canonicalRoutes = new Map(sitemap.routes.map((route) => [route.path, route]));
    const runtimeRoutes = new Map(runtimeSitemap.routes.map((route) => [route.path, route]));
    for (const path of EXPECTED_PUBLIC_EXPERIENCE_ROUTES) {
      expect(canonicalRoutes.has(path), path).toBe(true);
      expect(runtimeRoutes.get(path), path).toEqual(canonicalRoutes.get(path));
      if (path !== "/knowledge/saved") expect(canonicalRoutes.get(path)?.audiences, path).toContain("public");
    }

    expect(PUBLIC_CAPABILITY_GUARDS).toEqual([
      { capability: "Open-grant discovery and grant visualization", routes: ["/funding", "/funding/grants/:grantId"] },
      { capability: "Portfolio visualization and public exports", routes: ["/portfolio"] },
      { capability: "AI Knowledge Studio", routes: ["/knowledge/studio"] },
      { capability: "Events and community calendar", routes: ["/community", "/community/events/:eventId"] },
      { capability: "Stories, library and public knowledge", routes: ["/stories", "/stories/:contentId", "/knowledge", "/knowledge/library"] }
    ]);
  });

  test("keeps all ten public portfolio export actions and their output formats", async () => {
    const source = await readFile(new URL("../src/PortfolioDashboard.tsx", import.meta.url), "utf8");
    for (const [kind, label] of [
      ["projects", "Filtered projects CSV"],
      ["cofinancing", "Filtered cofinancing CSV"],
      ["aggregate", "Current aggregates CSV"],
      ["zip", "Filtered data ZIP"],
      ["brief", "Briefing note Markdown"],
      ["svg", "Current chart SVG"],
      ["png", "Dashboard PNG"],
      ["pdf", "Dashboard PDF"],
      ["share", "Copy share link"],
      ["recipe", "Filter recipe JSON"]
    ]) expect(source).toContain(`["${kind}", "${label}"`);

    for (const filename of [
      "sgp-filtered-projects.csv",
      "sgp-filtered-cofinancing.csv",
      "sgp-current-country-aggregates.csv",
      "sgp-filtered-data-package.zip",
      "sgp-briefing-note.md",
      "sgp-current-visual.svg",
      "sgp-dashboard-view.png",
      "sgp-dashboard-summary.pdf",
      "sgp-filter-recipe.json"
    ]) expect(source).toContain(filename);
    expect(source).toContain("navigator.clipboard.writeText(window.location.href)");
  });

  test("keeps six genuinely role-specific signed-in navigation profiles", () => {
    expect(WORKSPACE_SIGN_IN_ROLES).toEqual(TEST_ROLES);
    expect(SYSTEM_SIMPLIFICATION_INVARIANTS.signedInRoleProfiles).toBe(6);

    const signatures = new Set<string>();
    for (const role of TEST_ROLES) {
      const navigationIds = workspaceConfigForRole(role).nav.map((item) => item.id);
      expect(navigationIds).toHaveLength(EXPECTED_ROLE_NAVIGATION_COUNTS[role]);
      expect(ROLE_NAVIGATION_INVENTORY[role].navigationIds).toEqual(navigationIds);
      signatures.add(JSON.stringify(navigationIds));
    }
    expect(signatures.size).toBe(6);

    // Ten is the focused NSC profile size, not the platform-wide workspace model.
    expect(ROLE_NAVIGATION_INVENTORY.nsc.counts.total).toBe(10);
    expect(CUMULATIVE_WORKSPACE_DESTINATION_INVENTORY.count).toBe(29);
    expect(PROTECTED_WORKSPACE_DESTINATIONS).toHaveLength(29);
    expect(new Set(PROTECTED_WORKSPACE_DESTINATIONS)).toEqual(new Set(CUMULATIVE_WORKSPACE_DESTINATION_INVENTORY.destinationIds));
  });

  test("keeps the mature grant application workbench, routes and role access", async () => {
    expect(GRANT_APPLICATION_SECTIONS.map((section) => section.id)).toEqual([
      "overview",
      "organization",
      "rationale",
      "results",
      "workplan",
      "budget",
      "safeguards",
      "monitoring",
      "documents",
      "review",
      "history"
    ]);

    expect(sitemap.routes.find((route) => route.path === "/workspace/proposals")).toMatchObject({
      id: "workspace-proposals",
      state: "local-functional",
      audiences: ["signed-in"]
    });
    expect(sitemap.routes.find((route) => route.path === "/workspace/proposals/:proposalId")).toMatchObject({
      id: "workspace-proposal-detail",
      state: "local-functional",
      audiences: ["signed-in"]
    });

    for (const role of ["programme-assistant", "reviewer", "national-coordinator", "cpmt"] as const) {
      expect(workspacePathIsAvailable(role, "/workspace/proposals/KEN-PRP-014"), role).toBe(true);
    }
    for (const role of ["nsc", "platform-admin"] as const) {
      expect(workspacePathIsAvailable(role, "/workspace/proposals/KEN-PRP-014"), role).toBe(false);
    }

    const workflowSource = await readFile(new URL("../src/workspace/OperationalWorkflow.tsx", import.meta.url), "utf8");
    const applicationSource = await readFile(new URL("../src/workspace/GrantApplicationWorkspace.tsx", import.meta.url), "utf8");
    expect(workflowSource).toContain('section === "proposals" && recordId && operatingRole === "national-coordinator"');
    expect(workflowSource).toContain("<GrantApplicationDetail recordId={recordId} />");
    expect(applicationSource).toContain('role="tablist" aria-label="Grant application sections"');
    expect(applicationSource).toContain('schemaVersion: "sgp-klp-grant-application-v2"');
    expect(applicationSource).toContain("Submit application for review");
    expect(applicationSource).toContain("Open controlled revision");
  });
});
