/**
 * Deliberate preservation boundaries for internal simplification work.
 *
 * These lists are not routing or authorization configuration. They are stable
 * acceptance baselines so a refactor cannot silently remove an established
 * public journey or a signed-in workspace destination.
 */
export const PUBLIC_EXPERIENCE_ROUTE_PATHS = [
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

export const PROTECTED_WORKSPACE_DESTINATIONS = [
  "agreements",
  "allocations",
  "amr",
  "analytics",
  "budgets",
  "committees",
  "corrections",
  "data-exchange",
  "decisions",
  "finance",
  "grants",
  "imports",
  "intake",
  "knowledge",
  "learning",
  "monitoring",
  "organizations",
  "people",
  "profile",
  "programmes",
  "proposals",
  "qa",
  "reporting",
  "results",
  "reviews",
  "safeguards",
  "saved",
  "support",
  "transitions"
] as const;

export const PUBLIC_CAPABILITY_GUARDS = [
  { capability: "Open-grant discovery and grant visualization", routes: ["/funding", "/funding/grants/:grantId"] },
  { capability: "Portfolio visualization and public exports", routes: ["/portfolio"] },
  { capability: "AI Knowledge Studio", routes: ["/knowledge/studio"] },
  { capability: "Events and community calendar", routes: ["/community", "/community/events/:eventId"] },
  { capability: "Stories, library and public knowledge", routes: ["/stories", "/stories/:contentId", "/knowledge", "/knowledge/library"] }
] as const;

export const SYSTEM_SIMPLIFICATION_INVARIANTS = {
  publicExperienceRoutes: PUBLIC_EXPERIENCE_ROUTE_PATHS.length,
  workspaceDestinations: PROTECTED_WORKSPACE_DESTINATIONS.length,
  signedInRoleProfiles: 6,
  endToEndWorkflows: 31,
  materialMetadataChildren: 177
} as const;
