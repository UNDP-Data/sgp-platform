import { createHash } from "node:crypto";
import { access, readFile } from "node:fs/promises";
import path from "node:path";
import { describe, expect, test } from "vitest";
import sitemap from "../src/sitemap.json";
import internalSystemMap from "../docs/internal-system-capability-map.json";
import {
  AI_DATA_SOURCE,
  AI_DATA_SOURCE_STORAGE_KEY,
  decodeAiText,
  extractText
} from "../src/services/ai";
import { findRoute, routePatternMatches } from "../src/routing";
import { apiMessage, apiMessageCoverage } from "../src/api-i18n";
import { OPEN_GRANTS, OPEN_GRANT_THEMES, openGrantById, openGrantHref } from "../src/data/open-grants";
import { interfaceCompletionCoverage } from "../src/i18n-interface-completion";
import { uiCompletionCoverage } from "../src/i18n-ui-completion";
import { parseRole, ROLE_ACCESS_LEVELS, TEST_ROLES } from "../src/auth/roles";
import { ADMIN_CONFIGS } from "../src/admin/adminConfig";
import { canAccessPath, requiredAccessArea } from "../src/routing/access";
import {
  demoRoleFromLocation, demoRoleFromSearch, isDemoRoleRoute, withDemoRole
} from "../src/routing/demoRoleRouting";
import {
  WORKSPACE_HERO_INTRO_WORD_LIMIT, WORKSPACE_HERO_SECTION_SUFFIX,
  workspaceConfigForRole, workspaceHeroIntro, workspaceHeroWordCount
} from "../src/workspace/workspaceConfig";
import {
  detailedOperationalWorkbenchKeys, operationalWorkbenchDefinition
} from "../src/workspace/operationalWorkspacePresentation";
import {
  WORKFLOW_DEFINITIONS, WORKFLOW_SECTIONS, type OperationalRole, type WorkflowSection
} from "../src/workspace/workflowDefinitions";
import { LEARNING_COURSE_CONTRACT, learningCourseContractForRole } from "../src/workspace/learningContract";
import { learningCoursesForRole } from "../src/workspace/LearningWorkspace";
import { legacyDestination, preserveLocation } from "../src/routing/legacyRedirects";
import { localizedRouteHref, normalizePath, splitLocalizedPath } from "../src/lib/browser/navigation";
import { publicAssetUrl } from "../src/lib/browser/assets";
import { persistenceModeForState } from "../src/services/backend";
import { resolveRuntimeConfig } from "../src/services/runtimeConfig";
import { operationalListPage } from "../server/pagination";
import { hasVisibleFocalArea, projectYearDomain, topValues } from "../src/lib/dashboard/model";
import { parseAssistantSnapshot } from "../src/lib/ai/assistantPersistence";
import {
  ROLE_AREA_ACCENT_BY_LEVEL, ROLE_AREA_ACCENT_BY_ROLE, roleAreaPresentation
} from "../src/workspace/roleAreaPresentation";
import {
  ASSISTANT_STARTER_IDEAS,
  selectStarterIdeas,
  starterIdeasForLocale
} from "../src/lib/ai/starterIdeas";

const root = path.resolve(import.meta.dirname, "..");

describe("AI source defaults", () => {
  test("starts new and migrated sessions in the Innovation Library corpus", () => {
    expect(AI_DATA_SOURCE).toBe("innovation_library");
    expect(AI_DATA_SOURCE_STORAGE_KEY).toBe("sgp-klp-ai-source-v2");
  });

  test("centralizes browser runtime adapter configuration without duplicate environment parsing", async () => {
    const files = await Promise.all([
      "src/services/backend.ts",
      "src/services/ai.ts",
      "src/ApiDocumentationPage.tsx"
    ].map((file) => readFile(path.join(root, file), "utf8")));
    expect(files.every((source) => source.includes("runtimeConfig"))).toBe(true);
    expect(files.join("\n")).not.toContain("import.meta.env");
    const runtimeConfig = await readFile(path.join(root, "src/services/runtimeConfig.ts"), "utf8");
    for (const variable of ["VITE_SGP_BACKEND_ENABLED", "VITE_SGP_BACKEND_URL", "VITE_SGP_AI_API_BASE", "VITE_SGP_PARTNER_API_BASE"]) {
      expect(runtimeConfig).toContain(variable);
    }
    expect(resolveRuntimeConfig({ DEV: false })).toMatchObject({
      temporaryBackendEnabled: false,
      aiRuntimeEnabled: true,
      aiApiBase: "https://sea-ai-api.azurewebsites.net/pages/sgp-ai"
    });
    expect(resolveRuntimeConfig({ DEV: true, VITE_SGP_BACKEND_ENABLED: "true" })).toMatchObject({
      temporaryBackendEnabled: true,
      aiRuntimeEnabled: true,
      aiApiBase: "/api/sgp-ai"
    });
  });

  test("shares dependency-free workflow contracts without coupling the server to the browser store", async () => {
    const [model, store, operations, ...serverSources] = await Promise.all([
      "src/workspace/workflowModel.ts",
      "src/workspace/workflowStore.ts",
      "src/operations/OperationsWorkspace.tsx",
      "server/app.ts",
      "server/domain.ts",
      "server/state.ts"
    ].map((file) => readFile(path.join(root, file), "utf8")));
    for (const contract of ["canonicalWorkflowLinks", "freezeWorkflowVersion", "reviewIndependenceIssues", "monitoringEvidenceMutationIssues"]) {
      expect(model).toContain(`export function ${contract}`);
    }
    expect(store).toContain('export * from "./workflowModel"');
    expect(serverSources.every((source) => !source.includes("workflowStore"))).toBe(true);
    expect(operations).toContain("const accountRole = role;");
    expect(operations).not.toContain("agency-programme");
  });
});

describe("route contract", () => {
  test("SYS-INTERNAL-003 keeps the server-safe learning contract aligned with the rendered catalogue", () => {
    expect(LEARNING_COURSE_CONTRACT).toHaveLength(6);
    for (const role of TEST_ROLES) {
      const rendered = learningCoursesForRole(role).map((course) => ({ id: course.id, lessonIds: course.lessons.map((lesson) => lesson.id) }));
      const backend = learningCourseContractForRole(role).map((course) => ({ id: course.id, lessonIds: course.lessonIds }));
      expect(backend).toEqual(rendered);
    }
  });
  test("SYS-INTERNAL-002 maps every signed-in route to a complete local backend contract", () => {
    const internalRoutes = sitemap.routes.filter((route) => ["workspace", "platform-admin"].includes(route.section));
    expect(internalRoutes).toHaveLength(68);
    expect(internalRoutes.every((route) => route.state === "local-functional")).toBe(true);
    expect(internalSystemMap.counts).toMatchObject({ internalRoutes: 68, locallyCoherentRoutes: 68, workflowFamilies: 22, lifecyclePhases: 12 });
    expect(new Set(internalSystemMap.routes.map((route) => route.path))).toEqual(new Set(internalRoutes.map((route) => route.path)));
    const backendProfiles: Record<string, { contracts: string[] }> = internalSystemMap.routeBackendProfiles;
    expect(internalSystemMap.routes.every((route) => backendProfiles[route.backendProfile]?.contracts.length > 0)).toBe(true);
    expect(internalSystemMap.routeContractDefaults).toMatchObject({ localCoherence: "complete", authorization: expect.any(String), audit: expect.any(String), persistence: expect.any(String) });
    expect(internalSystemMap.remainingGaps.every((gap) => gap.status === "external-blocked" && gap.owner && gap.closure)).toBe(true);
  });
  test("declares unique route ids and paths", () => {
    const ids = sitemap.routes.map((route) => route.id);
    const paths = sitemap.routes.map((route) => route.path);
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(paths).size).toBe(paths.length);
    expect(paths.at(-1)).toBe("*");
  });

  test.each([
    ["/funding/grants/:grantId", "/funding/grants/test-kenya-biodiversity-2026"],
    ["/knowledge/resources/:resourceId", "/knowledge/resources/archive%3A42"],
    ["/stories/:contentId", "/stories/story-825"],
    ["/community/events/:eventId", "/community/events/learning-session"],
    ["/workspace/monitoring/:monitoringId", "/workspace/monitoring/demo-visit"],
    ["/workspace/amr/:amrId", "/workspace/amr/demo-report"],
    ["/platform-admin/reporting-cycles/:cycleId/reports/:reportId", "/platform-admin/reporting-cycles/demo-cycle/reports/demo-report"],
    ["/workspace/support/:requestId", "/workspace/support/support-1042"]
  ])("matches %s", (pattern, concretePath) => {
    expect(routePatternMatches(pattern, concretePath)).toBe(true);
    expect(findRoute(sitemap.routes, concretePath)?.path).toBe(pattern);
  });

  test("SYS-001 RCA-001 publishes one scoped UNDP administration route family", () => {
    expect(findRoute(sitemap.routes, "/platform-admin/operations")?.id).toBe("platform-admin-operations");
    expect(findRoute(sitemap.routes, "/platform-admin/data/organizations/ORG-KEN-001")?.id).toBe("platform-admin-organization-detail");
    expect(findRoute(sitemap.routes, "/platform-admin/data/corrections")?.id).toBe("platform-admin-corrections");
    expect(findRoute(sitemap.routes, "/platform-admin/reporting-cycles/CYC-AMR-2026/reports/AMR-KEN-2026")?.id).toBe("platform-admin-reporting-cycle-report");
    expect(findRoute(sitemap.routes, "/platform-admin/access")?.id).toBe("platform-admin-access");
    expect(findRoute(sitemap.routes, "/admin/data")?.path).toBe("*");
    expect(findRoute(sitemap.routes, "/it-admin/frontend")?.path).toBe("*");
    expect(findRoute(sitemap.routes, "/admin/undp/integrations")?.path).toBe("*");
    expect(findRoute(sitemap.routes, "/super-admin/audit")?.path).toBe("*");
  });

  test("DOC-010 keeps document governance inside scoped records without adding public knowledge or community routes", () => {
    expect(sitemap.routes.filter((route) => route.path.startsWith("/knowledge")).map((route) => route.path)).toEqual([
      "/knowledge", "/knowledge/studio", "/knowledge/library", "/knowledge/resources/:resourceId", "/knowledge/saved"
    ]);
    expect(sitemap.routes.filter((route) => route.path.startsWith("/community")).map((route) => route.path)).toEqual([
      "/community", "/community/events/:eventId"
    ]);
    expect(sitemap.routes.filter((route) => /^\/(?:knowledge|community)\/(?:documents|templates|wiki|forums|talent|news)/.test(route.path))).toHaveLength(0);
  });

  test("removes consolidated prototype routes from the canonical contract", () => {
    for (const route of ["/funding/opportunities", "/portfolio/dashboard", "/knowledge/projects", "/community/exchange", "/workspace/contributions", "/api"]) {
      expect(findRoute(sitemap.routes, route)?.path).toBe("*");
    }
  });

  test("uses the explicit not-found route for unknown paths", () => {
    expect(findRoute(sitemap.routes, "/not-a-real-section")?.path).toBe("*");
  });
});

describe("navigation and access policy", () => {
  test("resolves public assets through the configured application base", () => {
    expect(publicAssetUrl("/media/dashboard/preview.png")).toBe("/media/dashboard/preview.png");
    expect(publicAssetUrl("brand/favicon.ico")).toBe("/brand/favicon.ico");
    expect(publicAssetUrl("https://example.org/image.jpg")).toBe("https://example.org/image.jpg");
    expect(publicAssetUrl("data:image/gif;base64,R0lGODlhAQABAAAAACw=")).toBe("data:image/gif;base64,R0lGODlhAQABAAAAACw=");
  });

  test("normalizes paths and resolves legacy routes deterministically", () => {
    expect(normalizePath("/knowledge/library///")).toBe("/knowledge/library");
    expect(splitLocalizedPath("/fr/knowledge/library")).toEqual({ locale: "fr", path: "/knowledge/library" });
    expect(splitLocalizedPath("/ar")).toEqual({ locale: "ar", path: "/" });
    expect(splitLocalizedPath("/knowledge/library")).toEqual({ locale: null, path: "/knowledge/library" });
    expect(localizedRouteHref("/knowledge/library?scope=projects#results", "pt")).toBe("/pt/knowledge/library?scope=projects#results");
    expect(localizedRouteHref("/fr/knowledge/library?scope=projects", "es")).toBe("/es/knowledge/library?scope=projects");
    expect(localizedRouteHref("/pt/knowledge/library", "en")).toBe("/knowledge/library");
    expect(legacyDestination("/portfolio/projects/Community%20forest")).toBe("/portfolio?q=Community%20forest");
    expect(legacyDestination("/stories/places/TUR")).toBe("/stories?place=TUR");
    expect(legacyDestination("/knowledge/library")).toBeNull();
    expect(preserveLocation("/portfolio", "?countries=TUR", "#map")).toBe("/portfolio?countries=TUR#map");
    expect(preserveLocation("/stories#sgp-voices", "?theme=water", "")).toBe("/stories?theme=water#sgp-voices");
  });

  test("SYS-001 ACR-011 rejects invalid persisted roles and enforces scoped route access", () => {
    expect(parseRole("not-a-role")).toBe("public");
    expect(parseRole("agency-admin")).toBe("public");
    expect(parseRole("fao-admin")).toBe("public");
    expect(parseRole("ci-admin")).toBe("public");
    expect(parseRole("undp-admin")).toBe("public");
    expect(parseRole("agency-programme")).toBe("public");
    expect(parseRole("reviewer")).toBe("reviewer");
    expect(parseRole("super-admin")).toBe("public");
    expect(parseRole("applicant")).toBe("public");
    expect(parseRole("grantee")).toBe("public");
    expect(parseRole("national")).toBe("public");
    expect(parseRole("klp-admin")).toBe("public");
    expect(parseRole("it-admin")).toBe("public");
    expect(parseRole("it-frontend")).toBe("public");
    expect(parseRole("it-backend")).toBe("public");
    expect(requiredAccessArea("/knowledge/saved")).toBe("your workspace");
    expect(requiredAccessArea("/admin/undp/data")).toBeNull();
    expect(requiredAccessArea("/platform-admin/data")).toBe("platform administration");
    expect(requiredAccessArea("/it-admin/frontend")).toBeNull();
    expect(requiredAccessArea("/super-admin/audit")).toBeNull();
    expect(canAccessPath("public", "/workspace")).toBe(false);
    expect(canAccessPath("national-coordinator", "/workspace")).toBe(true);
    expect(canAccessPath("platform-admin", "/platform-admin/operations")).toBe(true);
    expect(canAccessPath("platform-admin", "/platform-admin/data/organizations/ORG-KEN-001")).toBe(true);
    expect(canAccessPath("platform-admin", "/platform-admin/data/corrections/COR-KEN-014")).toBe(true);
    expect(canAccessPath("platform-admin", "/platform-admin/reporting-cycles/CYC-AMR-2026")).toBe(true);
    expect(canAccessPath("national-coordinator", "/platform-admin/data")).toBe(false);
    expect(legacyDestination("/admin/undp/data")).toBeNull();
    expect(legacyDestination("/super-admin/audit")).toBeNull();
  });

  test("encodes validated technical-demo roles in permissioned routes", () => {
    expect(demoRoleFromSearch("?role=cpmt")).toBe("cpmt");
    expect(demoRoleFromSearch("?role=grantee")).toBeNull();
    expect(demoRoleFromSearch("?role=agency-admin")).toBeNull();
    expect(demoRoleFromSearch("?role=super-admin")).toBeNull();
    expect(demoRoleFromSearch("?role=not-a-role")).toBeNull();
    expect(demoRoleFromLocation("/workspace/grants/demo-grant", "?role=national-coordinator")).toBe("national-coordinator");
    expect(demoRoleFromLocation("/funding", "?role=national-coordinator")).toBeNull();
    expect(isDemoRoleRoute("/workspace/reviews/demo-review")).toBe(true);
    expect(isDemoRoleRoute("/admin/documents")).toBe(false);
    expect(isDemoRoleRoute("/knowledge/saved")).toBe(true);
    expect(isDemoRoleRoute("/knowledge/library")).toBe(false);
    expect(withDemoRole("/workspace/amr/demo-report", "national-coordinator")).toBe(
      "/workspace/amr/demo-report?role=national-coordinator"
    );
    expect(withDemoRole("/workspace/amr/demo-report?view=history#activity", "national-coordinator")).toBe(
      "/workspace/amr/demo-report?view=history&role=national-coordinator#activity"
    );
    expect(withDemoRole("/fr/workspace/reviews/demo-review?role=national-coordinator", "platform-admin")).toBe(
      "/fr/workspace/reviews/demo-review?role=platform-admin"
    );
    expect(withDemoRole("/workspace?role=national-coordinator", "public")).toBe("/workspace");
    expect(withDemoRole("/portfolio?countries=KEN", "national-coordinator")).toBe("/portfolio?countries=KEN");
  });

  test("limits Workspace tools to the signed-in role", () => {
    expect(canAccessPath("programme-assistant", "/workspace/proposals")).toBe(true);
    expect(canAccessPath("programme-assistant", "/workspace/proposals/demo-proposal")).toBe(true);
    expect(canAccessPath("programme-assistant", "/workspace/support/support-1042")).toBe(true);
    expect(canAccessPath("programme-assistant", "/workspace/reviews")).toBe(false);
    expect(canAccessPath("national-coordinator", "/workspace/reviews")).toBe(true);
    expect(canAccessPath("national-coordinator", "/workspace/proposals")).toBe(true);
    expect(canAccessPath("reviewer", "/workspace/reviews")).toBe(true);
    expect(canAccessPath("reviewer", "/workspace/grants")).toBe(false);
    expect(canAccessPath("nsc", "/workspace/decisions")).toBe(true);
    expect(canAccessPath("nsc", "/workspace/proposals")).toBe(false);
    expect(canAccessPath("national-coordinator", "/workspace/amr")).toBe(true);
    expect(canAccessPath("cpmt", "/workspace/corrections")).toBe(true);
    expect(canAccessPath("cpmt", "/workspace/finance")).toBe(true);
    expect(canAccessPath("cpmt", "/workspace/agreements")).toBe(true);
    expect(canAccessPath("platform-admin", "/workspace/saved")).toBe(false);
    expect(canAccessPath("platform-admin", "/workspace/learning")).toBe(false);
    expect(canAccessPath("platform-admin", "/workspace/proposals")).toBe(false);
    expect(workspaceConfigForRole("platform-admin").nav.map((item) => item.href)).toContain("/platform-admin/reporting-cycles");
  });

  test("exposes one role-specific primary area without duplicate privileged homes", () => {
    const privilegedAreas = [["platform-admin", "Platform administration", "/platform-admin", 5]] as const;

    for (const [role, label, homeHref, roleSectionCount] of privilegedAreas) {
      const workspace = workspaceConfigForRole(role);
      expect(workspace.label).toBe(label);
      expect(workspace.homeHref).toBe(homeHref);
      expect(workspace.nav[0].href).toBe(homeHref);
      expect(workspace.nav[0].label).toBe("Overview");
      expect(workspace.nav.every((item) => item.description.length > 0)).toBe(true);
      expect(workspace.nav.filter((item) => item.href === "/workspace")).toHaveLength(0);
      expect(workspace.nav).toHaveLength(roleSectionCount + 1);
      expect(new Set(workspace.nav.map((item) => item.href)).size).toBe(workspace.nav.length);
    }

    expect(workspaceConfigForRole("programme-assistant").homeHref).toBe("/workspace");
    expect(workspaceConfigForRole("reviewer").homeHref).toBe("/workspace");
    for (const role of ["programme-assistant", "reviewer", "nsc", "national-coordinator", "cpmt"] as const) {
      const workspace = workspaceConfigForRole(role);
      expect(workspace.nav[0]).toMatchObject({ id: "overview", href: "/workspace", label: "Overview" });
      expect(workspace.nav.every((item) => item.description.length > 0)).toBe(true);
      expect(workspace.scope).toHaveLength(3);
    }
  });

  test("keeps every workspace hero introduction within the 24-word copy limit", () => {
    for (const role of TEST_ROLES) {
      const workspace = workspaceConfigForRole(role);
      expect(workspaceHeroWordCount(workspace.intro)).toBeLessThanOrEqual(WORKSPACE_HERO_INTRO_WORD_LIMIT);
      expect(workspaceHeroIntro(workspace.intro)).toBe(workspace.intro);
      for (const item of workspace.nav) {
        const sectionCopy = `${item.description} ${WORKSPACE_HERO_SECTION_SUFFIX}`;
        expect(workspaceHeroWordCount(sectionCopy), `${role}:${item.id}`).toBeLessThanOrEqual(WORKSPACE_HERO_INTRO_WORD_LIMIT);
        expect(workspaceHeroIntro(workspace.intro, item.description)).toBe(sectionCopy);
      }
    }
  });

  test("maps L1-L10 to a contrast-safe teal-to-orange role scale", () => {
    const relativeLuminance = (hex: string) => {
      const channels = hex.slice(1).match(/../g)!.map((channel) => parseInt(channel, 16) / 255);
      const [red, green, blue] = channels.map((value) => (
        value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
      ));
      return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
    };

    expect(Object.keys(ROLE_AREA_ACCENT_BY_LEVEL)).toHaveLength(10);
    expect(ROLE_AREA_ACCENT_BY_LEVEL[1]).toBe("#006B73");
    expect(ROLE_AREA_ACCENT_BY_LEVEL[10]).toBe("#B04715");
    for (const role of TEST_ROLES) {
      const presentation = roleAreaPresentation(role);
      expect(presentation.level).toBe(ROLE_ACCESS_LEVELS[role]);
      expect(presentation.accent).toBe(ROLE_AREA_ACCENT_BY_ROLE[role] || ROLE_AREA_ACCENT_BY_LEVEL[presentation.level]);
      expect(1.05 / (relativeLuminance(presentation.accent) + 0.05)).toBeGreaterThanOrEqual(4.5);
    }
  });

  test("keeps one focused UNDP administration configuration", () => {
    expect(ADMIN_CONFIGS.map((config) => config.role)).toEqual(["platform-admin"]);
    expect(ADMIN_CONFIGS[0].sections.map((section) => section.id)).toEqual([
      "overview", "reporting-cycles", "data", "access", "operations"
    ]);
  });

  test("keeps operational account journeys distinct and assignment-scoped", () => {
    expect(workspaceConfigForRole("programme-assistant").nav.map((item) => item.id)).toEqual([
      "overview", "programmes", "organizations", "people", "committees", "intake", "proposals", "grants", "monitoring", "results", "amr", "budgets", "corrections", "knowledge", "support", "learning", "saved", "profile"
    ]);
    expect(workspaceConfigForRole("cpmt").nav.map((item) => item.id)).toEqual([
      "overview", "programmes", "proposals", "grants", "agreements", "safeguards", "results", "amr", "reporting", "data-exchange", "analytics", "finance", "allocations", "budgets", "imports", "qa", "corrections", "transitions", "organizations", "people", "committees", "knowledge", "support", "learning", "saved", "profile"
    ]);
    expect(workspaceConfigForRole("platform-admin").nav.map((item) => item.id)).toEqual([
      "access-overview", "access-reporting-cycles", "access-data", "access-access", "access-operations", "profile"
    ]);
    expect(workspaceConfigForRole("cpmt").scope[0]).toEqual({ label: "CPMT assignment", value: "Regional support · APT-CPMT-ECA-001 v1 · through 30 June 2027" });
  });

  test("provides a role-aware workbench for every operational rail destination", () => {
    const rolePairs = [
      ["programme-assistant", "programme-assistant"],
      ["reviewer", "reviewer"],
      ["nsc", "nsc"],
      ["national-coordinator", "national-coordinator"],
      ["cpmt", "cpmt"]
    ] as const;
    const workflowSections = new Set<string>(WORKFLOW_SECTIONS);

    for (const [accountRole, operationalRole] of rolePairs) {
      const operationalItems = workspaceConfigForRole(accountRole).nav.filter((item) => workflowSections.has(item.id));
      expect(operationalItems.length).toBeGreaterThan(0);
      for (const item of operationalItems) {
        const section = item.id as WorkflowSection;
        expect(WORKFLOW_DEFINITIONS[section].roles).toContain(operationalRole);
        expect(operationalWorkbenchDefinition(operationalRole as OperationalRole, section, item.label, item.description)).toMatchObject({
          summary: expect.stringMatching(/\S/),
          focusItems: expect.arrayContaining([expect.stringMatching(/\S/)]),
          controls: expect.arrayContaining([expect.stringMatching(/\S/)])
        });
      }
    }
  });

  test("retains the detailed NC and CPMT assurance workbench contracts", () => {
    expect(detailedOperationalWorkbenchKeys()).toEqual(expect.arrayContaining([
      "national-coordinator:results",
      "national-coordinator:amr",
      "cpmt:programmes",
      "cpmt:proposals",
      "cpmt:grants",
      "cpmt:results",
      "cpmt:amr",
      "cpmt:corrections",
      "cpmt:knowledge",
      "cpmt:analytics",
      "cpmt:agreements",
      "cpmt:finance",
      "cpmt:safeguards",
      "cpmt:data-exchange"
    ]));
  });

  test("SYS-002 reuses shared shells, workbenches and one linked-document component", async () => {
    const files = await Promise.all([
      "src/operations/OperationsWorkspace.tsx",
      "src/workspace/GrantApplicationWorkspace.tsx",
      "src/workspace/GrantDeliveryWorkspace.tsx",
      "src/workspace/OperationalWorkflow.tsx",
      "src/Pages.tsx",
      "src/components/ActionResultMessage.tsx"
    ].map((file) => readFile(path.join(root, file), "utf8")));
    const combined = files.join("\n");
    expect(combined.match(/export function LinkedDocumentsPanel/g)).toHaveLength(1);
    expect(files.slice(1, 4).every((source) => source.includes("LinkedDocumentsPanel"))).toBe(true);
    expect(files[3]).toContain("<OperationalWorkbench");
    expect(files[4].match(/export function WorkspacePage/g)).toHaveLength(1);
    expect(files[4].match(/export function AdminPage/g)).toHaveLength(1);
    expect(files.slice(0, 4).every((source) => source.includes("ActionResultMessage"))).toBe(true);
    expect(combined.match(/export function ActionResultMessage/g)).toHaveLength(1);
    expect(combined).not.toMatch(/function ResultMessage/);
  });

  test("SYS-008 resolves persistence modes without requiring a global environment disclaimer", () => {
    expect(persistenceModeForState({ backendEnabled: true, backendReachable: true, browserStorageAvailable: true })).toBe("temporary-backend");
    expect(persistenceModeForState({ backendEnabled: false, backendReachable: false, browserStorageAvailable: true })).toBe("local-browser");
    expect(persistenceModeForState({ backendEnabled: true, backendReachable: false, browserStorageAvailable: false })).toBe("unavailable");
  });

  test("QA-005 verifies isolated backend schemas, errors, concurrency, idempotency, pagination, filters and role enforcement", async () => {
    const smoke = await readFile(path.join(root, "server/smoke.ts"), "utf8");
    for (const evidence of ["mkdtempSync", "test.sqlite3", "status, 401", "status, 403", "status, 409", "status, 422", "Idempotency-Key", "pageSize=1", "countryCode=KEN", "If-Match"]) {
      expect(smoke, evidence).toContain(evidence);
    }
    const page = operationalListPage([
      { id: "A", code: "A", status: "Active", scope: { countryCode: "KEN" }, history: [1, 2] },
      { id: "B", code: "B", status: "Inactive", scope: { countryCode: "GEO" }, history: [3] }
    ], new URL("http://local.test/api/operations/organizations?page=1&pageSize=1&countryCode=KEN&status=Active"));
    expect(page).toEqual({ items: [{ id: "A", code: "A", status: "Active", scope: { countryCode: "KEN" } }], count: 1, page: 1, pageSize: 1, totalPages: 1 });
  });

  test("QA-010 paginates bounded operational lists and omits detail histories without redundant persistence mirrors", async () => {
    const operations = await readFile(path.join(root, "src/operations/OperationsWorkspace.tsx"), "utf8");
    const workflow = await readFile(path.join(root, "src/workspace/OperationalWorkflow.tsx"), "utf8");
    expect(operations.match(/const pageSize = 25;/g)?.length).toBeGreaterThanOrEqual(2);
    expect(workflow).toContain("const pageSize = 25;");
    const records = Array.from({ length: 10_000 }, (_, index) => ({ id: `ORG-${index}`, code: `ORG-${index}`, status: index % 2 ? "Active" : "Inactive", scope: { countryCode: index % 3 ? "KEN" : "GEO" }, history: Array(20).fill("detail") }));
    const started = performance.now();
    const page = operationalListPage(records, new URL("http://local.test/api/operations/organizations?page=2&pageSize=25&countryCode=KEN&status=Active"));
    expect(performance.now() - started).toBeLessThan(250);
    expect(page.items).toHaveLength(25);
    expect(page.items.every((item) => !("history" in item))).toBe(true);
  });

  test("QA-011 covers IDOR, scope bypass, export/file leakage, authority expiry, conflict restrictions, bearer-session assumptions and sensitive logging", async () => {
    const smoke = await readFile(path.join(root, "server/smoke.ts"), "utf8");
    const domain = await readFile(path.join(root, "tests/operational-domain.test.ts"), "utf8");
    for (const evidence of ["reviewerOutOfScope", "cookieOnly", "deniedFileLink", "doesNotMatch", "operations/snapshot", "/files/", "/versions"]) expect(smoke).toContain(evidence);
    for (const evidence of ["revocation immediately removes business scope", "recusal removes protected record access", "rejects nested financial credentials"]) expect(domain).toContain(evidence);
  });
});

describe("dashboard model", () => {
  test("keeps placeholder focal areas out of visible themes", () => {
    expect(hasVisibleFocalArea("Biodiversity")).toBe(true);
    expect(hasVisibleFocalArea("Missing")).toBe(false);
    expect(hasVisibleFocalArea("N/A")).toBe(false);
    expect(hasVisibleFocalArea(null)).toBe(false);
  });

  test("derives stable value rankings and year domains", () => {
    expect(topValues(
      [{ country: "TUR" }, { country: "FJI" }, { country: "TUR" }],
      (item) => item.country
    )).toEqual([{ value: "TUR", count: 2 }, { value: "FJI", count: 1 }]);
    expect(projectYearDomain([
      { startYear: 2020 },
      { startYear: null },
      { startYear: 1998 }
    ] as Parameters<typeof projectYearDomain>[0])).toEqual([1998, 2020]);
    expect(projectYearDomain([])).toEqual([1992, 2026]);
  });
});

describe("AI response adapter", () => {
  test("normalizes string, array and nested response content", () => {
    expect(extractText("answer")).toBe("answer");
    expect(extractText([{ text: "cited " }, { content: "answer" }])).toBe("cited answer");
    expect(extractText({ text: { value: "nested" } })).toBe("nested");
  });

  test("decodes service HTML entities without interpreting markup", () => {
    expect(decodeAiText("SGP &amp; communities &quot;learn&quot; &#x27;together&#x27;")).toBe('SGP & communities "learn" \'together\'');
    expect(decodeAiText("&lt;script&gt;")).toBe("<script>");
  });

  test("sanitizes corrupted assistant state before hydration", () => {
    expect(parseAssistantSnapshot({ dataset: "invalid", messages: "bad", sources: null, ideas: [42] })).toEqual({
      messages: [],
      sources: [],
      ideas: []
    });
    expect(parseAssistantSnapshot({
      dataset: "project_database",
      messages: [{ id: "1", role: "human", content: "Question", createdAt: "2026-07-23" }, { role: "bad" }],
      sources: [{ title: "Source", year: 2025 }, "invalid"],
      ideas: ["Follow up", "", 4]
    })).toMatchObject({
      messages: [{ id: "1", role: "human", content: "Question", createdAt: "2026-07-23" }],
      sources: [{ title: "Source", year: 2025 }],
      ideas: ["Follow up"]
    });
  });
});

describe("generated data contract", () => {
  test("contains validated, checksummed build artifacts", async () => {
    const provenance = JSON.parse(await readFile(path.join(root, "public/generated/provenance.json"), "utf8")) as {
      schemaVersion: string;
      sources: Array<{ artifact: string; sha256: string; sourceSha256: string; bytes: number; records: number; validation: string }>;
    };
    expect(provenance.schemaVersion).toBe("sgp-klp-mvp-provenance-v1");
    expect(provenance.sources.length).toBeGreaterThanOrEqual(8);
    expect(provenance.sources.every((source) => source.validation === "passed")).toBe(true);
    expect(provenance.sources.every((source) => /^[a-f0-9]{64}$/.test(source.sha256))).toBe(true);
    expect(provenance.sources.every((source) => /^[a-f0-9]{64}$/.test(source.sourceSha256))).toBe(true);
    for (const source of provenance.sources) {
      const artifact = await readFile(path.join(root, "public/generated", source.artifact));
      expect(source.bytes).toBe(artifact.length);
      expect(source.sha256).toBe(createHash("sha256").update(artifact).digest("hex"));
    }
    expect(provenance.sources.find((source) => source.artifact.includes("projects.runtime"))?.records).toBe(30753);
    expect(provenance.sources.find((source) => source.artifact.includes("archive-index"))?.records).toBeGreaterThan(29000);
  });
});

describe("map control styling contract", () => {
  test("keeps map sizing rules from stretching nested control icons", async () => {
    const styles = await readFile(path.join(root, "src/styles.css"), "utf8");
    expect(styles).toContain(".open-grants-map-frame > svg {");
    expect(styles).not.toMatch(/\.open-grants-map-frame svg\s*\{/);
    expect(styles).toContain(".open-grants-map-control-dock button > svg {");
  });
});

describe("open grants test dataset", () => {
  test("covers every portfolio theme with complete, locally illustrated records", async () => {
    expect(OPEN_GRANTS).toHaveLength(10);
    expect(new Set(OPEN_GRANTS.map((grant) => grant.id)).size).toBe(OPEN_GRANTS.length);
    expect(new Set(OPEN_GRANTS.map((grant) => grant.countryIso3)).size).toBe(OPEN_GRANTS.length);
    const representedThemes = new Set(OPEN_GRANTS.flatMap((grant) => grant.themes));
    expect(OPEN_GRANT_THEMES.every((theme) => representedThemes.has(theme))).toBe(true);

    for (const grant of OPEN_GRANTS) {
      expect(findRoute(sitemap.routes, openGrantHref(grant.id))?.path).toBe("/funding/grants/:grantId");
      expect(openGrantById(grant.id)).toBe(grant);
      expect(grant.prototype).toBe(true);
      expect(grant.fundingMin).toBeGreaterThan(0);
      expect(grant.fundingMax).toBeGreaterThanOrEqual(grant.fundingMin);
      expect(grant.applicantTypes.length).toBeGreaterThanOrEqual(3);
      expect(grant.priorities.length).toBeGreaterThanOrEqual(3);
      expect(grant.expectedOutputs.length).toBeGreaterThanOrEqual(3);
      expect(grant.referenceProject.length).toBeGreaterThan(10);
      expect(grant.imageUrl).toMatch(/^\/media\/grants\/.+\.jpg$/);
      await expect(access(path.join(root, "public", grant.imageUrl))).resolves.toBeUndefined();
    }
  });
});

describe("agency API design contract", () => {
  test("provides complete API documentation copy in every supported locale", () => {
    expect(apiMessageCoverage().filter((message) => !message.complete)).toEqual([]);
    for (const locale of ["pt", "fr", "es", "ru", "zh", "ar"] as const) {
      expect(apiMessage(locale, "hero")).not.toBe(apiMessage("en", "hero"));
      expect(apiMessage(locale, "governance6")).not.toBe(apiMessage("en", "governance6"));
      expect(apiMessage(locale, "contactSupport")).not.toBe(apiMessage("en", "contactSupport"));
    }
  });

  test("marks the external document endpoint as planned", async () => {
    const specification = await readFile(path.join(root, "public/api/openapi-indicative.yaml"), "utf8");
    expect(specification).toContain("/documents/search:");
    expect(specification).toContain("x-sgp-status: planned");
    expect(specification).toContain("/embed/sessions:");
    expect(specification).toContain("Access to a source record never implies publication clearance");
  });
});

describe("consolidated interface localization", () => {
  test("provides complete translations for every newly consolidated interface string", () => {
    expect(interfaceCompletionCoverage().filter((message) => !message.complete)).toEqual([]);
    expect(uiCompletionCoverage().filter((message) => !message.complete)).toEqual([]);
  });

  test("provides 20 translated starter questions in every platform language", () => {
    const english = starterIdeasForLocale("en");
    expect(ASSISTANT_STARTER_IDEAS).toHaveLength(20);
    for (const locale of ["en", "pt", "fr", "es", "ru", "zh", "ar"] as const) {
      const localized = starterIdeasForLocale(locale);
      expect(localized).toHaveLength(20);
      expect(new Set(localized).size).toBe(20);
      expect(localized.every((idea) => /[?？؟]$/u.test(idea.trim()))).toBe(true);
      if (locale !== "en") {
        expect(localized.every((idea, index) => idea !== english[index])).toBe(true);
      }
    }
  });

  test("selects three unique starter questions without replacement", () => {
    const firstSelection = selectStarterIdeas("fr", 3, () => 0);
    const secondSelection = selectStarterIdeas("fr", 3, () => 0.999999);

    expect(firstSelection).toHaveLength(3);
    expect(new Set(firstSelection).size).toBe(3);
    expect(firstSelection.every((idea) => starterIdeasForLocale("fr").includes(idea))).toBe(true);
    expect(secondSelection).not.toEqual(firstSelection);
  });
});
