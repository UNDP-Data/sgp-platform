import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { TEST_ROLES } from "../src/auth/roles";
import {
  PUBLIC_EXPERIENCE_ROUTE_PATHS, PROTECTED_WORKSPACE_DESTINATIONS, SYSTEM_SIMPLIFICATION_INVARIANTS
} from "../src/platformPreservation";
import runtimeSitemap from "../src/runtime-sitemap.json";
import { findRoute } from "../src/routing";
import sitemap from "../src/sitemap.json";
import { workspaceConfigForRole, workspacePathIsAvailable } from "../src/workspace/workspaceConfig";

const root = fileURLToPath(new URL("..", import.meta.url));
const artifact = JSON.parse(readFileSync(`${root}/docs/system-simplification-evidence.json`, "utf8")) as Record<string, any>;
const errors: string[] = [];
const internalAreas = new Set(["workspace", "platform-admin"]);
const publicPaths = sitemap.routes.filter((route) => !internalAreas.has(route.section) && route.path !== "*").map((route) => route.path);
const workspacePatterns = sitemap.routes.filter((route) => route.section === "workspace");

function sameValues(actual: readonly string[], expected: readonly string[]) {
  return actual.length === expected.length && actual.every((value, index) => value === expected[index]);
}

function concretePath(pattern: string) {
  return pattern.replace(/:([^/]+)/g, (_, parameter: string) => encodeURIComponent(`contract-${parameter}`));
}

if (artifact.schemaVersion !== "sgp-klp-system-simplification-v1") errors.push("Unexpected simplification artifact schema.");
if (!sameValues(publicPaths, PUBLIC_EXPERIENCE_ROUTE_PATHS)) errors.push("The canonical public route set or order changed outside the preservation contract.");
if (publicPaths.length !== SYSTEM_SIMPLIFICATION_INVARIANTS.publicExperienceRoutes) errors.push("The public route baseline no longer reconciles.");
if (sitemap.routes.length !== 91 || workspacePatterns.length !== 57) errors.push("The focused canonical or workspace route pattern count changed.");
if (runtimeSitemap.schemaVersion !== "sgp-browser-route-tree-v1" || runtimeSitemap.routes.length !== 25 || runtimeSitemap.routes.filter((route) => "tree" in route).length !== 2) errors.push("The protected route-tree baseline changed.");
for (const canonical of sitemap.routes.filter((route) => route.path !== "*")) {
  const resolved = findRoute(runtimeSitemap.routes, concretePath(canonical.path));
  if (!resolved || resolved.id !== canonical.id || resolved.path !== canonical.path || resolved.title !== canonical.title) {
    errors.push(`Runtime routing no longer resolves canonical pattern ${canonical.path}.`);
  }
}

const expectedCounts: Record<string, { work: number; access: number; account: number; total: number }> = {
  "programme-assistant": { work: 15, access: 0, account: 3, total: 18 },
  reviewer: { work: 7, access: 0, account: 3, total: 10 },
  nsc: { work: 7, access: 0, account: 3, total: 10 },
  "national-coordinator": { work: 19, access: 0, account: 3, total: 22 },
  cpmt: { work: 23, access: 0, account: 3, total: 26 },
  "platform-admin": { work: 0, access: 5, account: 1, total: 6 }
};

const roleProfiles = TEST_ROLES.map((role) => {
  const nav = workspaceConfigForRole(role).nav;
  const counts = {
    work: nav.filter((item) => item.group === "work").length,
    access: nav.filter((item) => item.group === "access").length,
    account: nav.filter((item) => item.group === "account").length,
    total: nav.length
  };
  if (JSON.stringify(counts) !== JSON.stringify(expectedCounts[role])) errors.push(`${role} navigation changed from its role-specific baseline.`);
  if (new Set(nav.map((item) => item.href)).size !== nav.length) errors.push(`${role} navigation contains duplicate destinations.`);
  for (const item of nav.filter((candidate) => candidate.href.startsWith("/workspace/"))) {
    if (!workspacePathIsAvailable(role, item.href)) errors.push(`${role} displays ${item.href} without a matching workspace entitlement.`);
  }
  return { role, nav };
});

if (roleProfiles.length !== SYSTEM_SIMPLIFICATION_INVARIANTS.signedInRoleProfiles) errors.push("The signed-in role-profile count changed.");
if (new Set(roleProfiles.map((profile) => profile.nav.map((item) => item.href).join("|"))).size !== roleProfiles.length) errors.push("Role-specific navigation profiles were flattened or duplicated.");

const workspaceSections = [...new Set(roleProfiles.flatMap((profile) => profile.nav
  .map((item) => item.href)
  .filter((href) => href.startsWith("/workspace/") && href.split("/").length === 3)
  .map((href) => href.split("/")[2])))].sort();
if (!sameValues(workspaceSections, PROTECTED_WORKSPACE_DESTINATIONS)) errors.push("A protected workspace destination was removed or an unreviewed destination was added.");
for (const section of PROTECTED_WORKSPACE_DESTINATIONS) {
  const path = `/workspace/${section}`;
  if (!workspacePatterns.some((route) => route.path === path)) errors.push(`Missing protected workspace list route: ${path}`);
  if (!roleProfiles.some((profile) => workspacePathIsAvailable(profile.role, path))) errors.push(`No role retains access to protected workspace destination: ${path}`);
}

if (artifact.preservation?.navigationModel !== "role-specific" || artifact.preservation?.universalWorkspaceMenu !== false) errors.push("The evidence artifact incorrectly models a universal workspace menu.");
if (artifact.preservation?.maturePagesRemoved !== 0) errors.push("The simplification contract must not remove mature workspace pages.");
if (artifact.counts?.cumulativeWorkspaceDestinations !== PROTECTED_WORKSPACE_DESTINATIONS.length) errors.push("The evidence artifact does not report all 29 cumulative workspace destinations.");
if (artifact.counts?.cumulativeSignedInFirstLevelDestinations !== 35) errors.push("The cumulative role-navigation inventory no longer reports 35 signed-in first-level URLs.");
if (artifact.signedInDestinationRegistry?.inventory?.total !== 35 || artifact.signedInDestinationRegistry?.destinations?.length !== 35) errors.push("The canonical signed-in destination registry is incomplete.");
if (artifact.counts?.runtimeRouteObjects !== 25 || artifact.counts?.runtimeRouteTrees !== 2 || artifact.counts?.runtimeRouteTreeLeaves !== 68 || artifact.counts?.runtimeInternalRouteObjects !== 2) errors.push("The evidence artifact does not report the protected route-tree inventory.");
if (!Array.isArray(artifact.simplifications) || artifact.simplifications.length < 10) errors.push("The implemented simplification decision register is incomplete.");
if (artifact.simplifications?.some((item: Record<string, unknown>) => item.status !== "implemented")) errors.push("Every registered simplification must be implemented before the contract is valid.");
const requiredSimplifications = ["SIM-ROUTE-001", "SIM-ROUTE-002", "SIM-META-003", "SIM-PERF-001", "SIM-I18N-001", "SIM-CLEAN-001", "SIM-DEV-001", "SIM-QUALITY-001"];
const implementedIds = new Set((artifact.simplifications || []).map((item: Record<string, unknown>) => item.id));
if (requiredSimplifications.some((id) => !implementedIds.has(id))) errors.push("The second-pass simplification decisions are not fully registered.");
if (artifact.optimizationMetrics?.runtimeRoutes?.afterObjects !== 25 || artifact.optimizationMetrics?.browserMetadataDependency?.afterBytes !== 28706) errors.push("The measured runtime reduction evidence is incomplete.");
if (!Array.isArray(artifact.reviewedAndRetained) || artifact.reviewedAndRetained.length < 5 || artifact.reviewedAndRetained.some((item: Record<string, unknown>) => !item.area || !item.decision || !item.reason)) errors.push("The reviewed-but-retained complexity decisions are incomplete.");
if (!artifact.deliberatelyNotSimplified?.some((item: string) => /grant application editor/i.test(item))) errors.push("The full grant application editor is not explicitly protected.");

if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}
console.log(`System simplification contract valid: ${publicPaths.length} public routes, ${workspaceSections.length} workspace destinations and ${roleProfiles.length} distinct role profiles are preserved.`);
