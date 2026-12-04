/** Core route transition contract. This module contains no data access or authorization grant. */
export type CoreProjectTab = "overview" | "plan" | "progress" | "finance" | "documents" | "history";
export const CORE_PROJECT_TABS: readonly CoreProjectTab[] = ["overview", "plan", "progress", "finance", "documents", "history"];
export const CORE_ROUTES = [
  {
    "path": "/core/work",
    "title": "My work"
  },
  {
    "path": "/core/projects",
    "title": "Projects"
  },
  {
    "path": "/core/projects/:id",
    "title": "Project"
  },
  {
    "path": "/core/applications",
    "title": "Applications"
  },
  {
    "path": "/core/applications/:id",
    "title": "Application"
  },
  {
    "path": "/core/portfolio",
    "title": "Portfolio and reports"
  },
  {
    "path": "/core/documents",
    "title": "Documents and media"
  },
  {
    "path": "/core/setup",
    "title": "Programme setup"
  },
  {
    "path": "/core/publishing",
    "title": "Publishing"
  },
  {
    "path": "/core/admin",
    "title": "Programme administration"
  },
  {
    "path": "/core/operations",
    "title": "IT operations"
  },
  {
    "path": "/core/help",
    "title": "Help"
  }
] as const;

/** Null destinations require an explicit unavailable view, never the legacy signed-in App. */
export const LEGACY_ROUTE_METADATA = [
  {
    "pattern": "/",
    "disposition": "retain-public",
    "destination": "/",
    "reason": "Retain approved public/KLP surface; never expand source eligibility."
  },
  {
    "pattern": "/funding",
    "disposition": "retain-public",
    "destination": "/funding",
    "reason": "Retain approved public/KLP surface; never expand source eligibility."
  },
  {
    "pattern": "/funding/grants/:grantId",
    "disposition": "retain-public",
    "destination": "/funding/grants/:grantId",
    "reason": "Retain approved public/KLP surface; never expand source eligibility."
  },
  {
    "pattern": "/portfolio",
    "disposition": "retain-public",
    "destination": "/portfolio",
    "reason": "Retain approved public/KLP surface; never expand source eligibility."
  },
  {
    "pattern": "/knowledge",
    "disposition": "retain-public",
    "destination": "/knowledge",
    "reason": "Retain approved public/KLP surface; never expand source eligibility."
  },
  {
    "pattern": "/knowledge/studio",
    "disposition": "retain-public",
    "destination": "/knowledge/studio",
    "reason": "Retain approved public/KLP surface; never expand source eligibility."
  },
  {
    "pattern": "/knowledge/library",
    "disposition": "retain-public",
    "destination": "/knowledge/library",
    "reason": "Retain approved public/KLP surface; never expand source eligibility."
  },
  {
    "pattern": "/knowledge/resources/:resourceId",
    "disposition": "retain-public",
    "destination": "/knowledge/resources/:resourceId",
    "reason": "Retain approved public/KLP surface; never expand source eligibility."
  },
  {
    "pattern": "/knowledge/saved",
    "disposition": "retain-klp-account-unverified",
    "destination": "/knowledge/saved",
    "reason": "Retained KLP capability requires an isolated account boundary; never mount old operational App."
  },
  {
    "pattern": "/stories",
    "disposition": "retain-public",
    "destination": "/stories",
    "reason": "Retain approved public/KLP surface; never expand source eligibility."
  },
  {
    "pattern": "/stories/:contentId",
    "disposition": "retain-public",
    "destination": "/stories/:contentId",
    "reason": "Retain approved public/KLP surface; never expand source eligibility."
  },
  {
    "pattern": "/community",
    "disposition": "retain-public",
    "destination": "/community",
    "reason": "Retain approved public/KLP surface; never expand source eligibility."
  },
  {
    "pattern": "/community/events/:eventId",
    "disposition": "retain-public",
    "destination": "/community/events/:eventId",
    "reason": "Retain approved public/KLP surface; never expand source eligibility."
  },
  {
    "pattern": "/help",
    "disposition": "retain-public",
    "destination": "/help",
    "reason": "Retain approved public/KLP surface; never expand source eligibility."
  },
  {
    "pattern": "/help/applicants",
    "disposition": "retain-public",
    "destination": "/help/applicants",
    "reason": "Retain approved public/KLP surface; never expand source eligibility."
  },
  {
    "pattern": "/help/faq",
    "disposition": "retain-public",
    "destination": "/help/faq",
    "reason": "Retain approved public/KLP surface; never expand source eligibility."
  },
  {
    "pattern": "/help/templates",
    "disposition": "retain-public",
    "destination": "/help/templates",
    "reason": "Retain approved public/KLP surface; never expand source eligibility."
  },
  {
    "pattern": "/help/contact",
    "disposition": "retain-public",
    "destination": "/help/contact",
    "reason": "Retain approved public/KLP surface; never expand source eligibility."
  },
  {
    "pattern": "/workspace",
    "disposition": "redirect",
    "destination": "/core/work",
    "reason": "Consolidated scoped view; target server independently authorizes data and actions."
  },
  {
    "pattern": "/workspace/intake",
    "disposition": "redirect",
    "destination": "/core/applications",
    "reason": "Consolidated scoped view; target server independently authorizes data and actions."
  },
  {
    "pattern": "/workspace/intake/:intakeId",
    "disposition": "unavailable",
    "destination": null,
    "reason": "Record relationship or alias must be resolved through an authorized server lookup before navigation; no guessed project ID or list fallback."
  },
  {
    "pattern": "/workspace/proposals",
    "disposition": "redirect",
    "destination": "/core/applications",
    "reason": "Consolidated scoped view; target server independently authorizes data and actions."
  },
  {
    "pattern": "/workspace/proposals/:proposalId",
    "disposition": "record-redirect",
    "destination": "/core/applications/:proposalId",
    "reason": "Preserve identifier only for the same record type; unknown or unauthorized IDs remain unavailable."
  },
  {
    "pattern": "/workspace/reviews",
    "disposition": "redirect",
    "destination": "/core/applications?view=reviews",
    "reason": "Consolidated scoped view; target server independently authorizes data and actions."
  },
  {
    "pattern": "/workspace/reviews/:reviewId",
    "disposition": "unavailable",
    "destination": null,
    "reason": "Record relationship or alias must be resolved through an authorized server lookup before navigation; no guessed project ID or list fallback."
  },
  {
    "pattern": "/workspace/decisions",
    "disposition": "redirect",
    "destination": "/core/applications?view=decisions",
    "reason": "Consolidated scoped view; target server independently authorizes data and actions."
  },
  {
    "pattern": "/workspace/decisions/:decisionId",
    "disposition": "unavailable",
    "destination": null,
    "reason": "Record relationship or alias must be resolved through an authorized server lookup before navigation; no guessed project ID or list fallback."
  },
  {
    "pattern": "/workspace/grants",
    "disposition": "redirect",
    "destination": "/core/projects",
    "reason": "Consolidated scoped view; target server independently authorizes data and actions."
  },
  {
    "pattern": "/workspace/grants/:grantId",
    "disposition": "record-redirect",
    "destination": "/core/projects/:grantId",
    "reason": "Preserve identifier only for the same record type; unknown or unauthorized IDs remain unavailable."
  },
  {
    "pattern": "/workspace/monitoring",
    "disposition": "redirect",
    "destination": "/core/projects?tab=progress",
    "reason": "Consolidated scoped view; target server independently authorizes data and actions."
  },
  {
    "pattern": "/workspace/monitoring/:monitoringId",
    "disposition": "unavailable",
    "destination": null,
    "reason": "Record relationship or alias must be resolved through an authorized server lookup before navigation; no guessed project ID or list fallback."
  },
  {
    "pattern": "/workspace/results",
    "disposition": "redirect",
    "destination": "/core/projects?tab=progress",
    "reason": "Consolidated scoped view; target server independently authorizes data and actions."
  },
  {
    "pattern": "/workspace/results/audit",
    "disposition": "redirect",
    "destination": "/core/portfolio?view=quality",
    "reason": "Consolidated scoped view; target server independently authorizes data and actions."
  },
  {
    "pattern": "/workspace/results/:resultId",
    "disposition": "unavailable",
    "destination": null,
    "reason": "Record relationship or alias must be resolved through an authorized server lookup before navigation; no guessed project ID or list fallback."
  },
  {
    "pattern": "/workspace/amr",
    "disposition": "redirect",
    "destination": "/core/portfolio?view=reports",
    "reason": "Consolidated scoped view; target server independently authorizes data and actions."
  },
  {
    "pattern": "/workspace/amr/:amrId",
    "disposition": "unavailable",
    "destination": null,
    "reason": "Record relationship or alias must be resolved through an authorized server lookup before navigation; no guessed project ID or list fallback."
  },
  {
    "pattern": "/workspace/knowledge",
    "disposition": "redirect",
    "destination": "/core/documents",
    "reason": "Consolidated scoped view; target server independently authorizes data and actions."
  },
  {
    "pattern": "/workspace/knowledge/:documentId",
    "disposition": "unavailable",
    "destination": null,
    "reason": "Record relationship or alias must be resolved through an authorized server lookup before navigation; no guessed project ID or list fallback."
  },
  {
    "pattern": "/workspace/analytics",
    "disposition": "redirect",
    "destination": "/core/portfolio",
    "reason": "Consolidated scoped view; target server independently authorizes data and actions."
  },
  {
    "pattern": "/workspace/analytics/:viewId",
    "disposition": "unavailable",
    "destination": null,
    "reason": "Record relationship or alias must be resolved through an authorized server lookup before navigation; no guessed project ID or list fallback."
  },
  {
    "pattern": "/workspace/programmes",
    "disposition": "redirect",
    "destination": "/core/setup?view=strategy",
    "reason": "Consolidated scoped view; target server independently authorizes data and actions."
  },
  {
    "pattern": "/workspace/programmes/:programmeId",
    "disposition": "unavailable",
    "destination": null,
    "reason": "Record relationship or alias must be resolved through an authorized server lookup before navigation; no guessed project ID or list fallback."
  },
  {
    "pattern": "/workspace/organizations",
    "disposition": "redirect",
    "destination": "/core/setup?view=organizations",
    "reason": "Consolidated scoped view; target server independently authorizes data and actions."
  },
  {
    "pattern": "/workspace/organizations/:organizationId",
    "disposition": "unavailable",
    "destination": null,
    "reason": "Record relationship or alias must be resolved through an authorized server lookup before navigation; no guessed project ID or list fallback."
  },
  {
    "pattern": "/workspace/people",
    "disposition": "redirect",
    "destination": "/core/setup?view=directory",
    "reason": "Consolidated scoped view; target server independently authorizes data and actions."
  },
  {
    "pattern": "/workspace/people/:personId",
    "disposition": "unavailable",
    "destination": null,
    "reason": "Record relationship or alias must be resolved through an authorized server lookup before navigation; no guessed project ID or list fallback."
  },
  {
    "pattern": "/workspace/committees",
    "disposition": "redirect",
    "destination": "/core/setup?view=directory",
    "reason": "Consolidated scoped view; target server independently authorizes data and actions."
  },
  {
    "pattern": "/workspace/committees/:committeeId",
    "disposition": "unavailable",
    "destination": null,
    "reason": "Record relationship or alias must be resolved through an authorized server lookup before navigation; no guessed project ID or list fallback."
  },
  {
    "pattern": "/workspace/corrections",
    "disposition": "redirect",
    "destination": "/core/portfolio?view=quality",
    "reason": "Consolidated scoped view; target server independently authorizes data and actions."
  },
  {
    "pattern": "/workspace/corrections/:correctionId",
    "disposition": "unavailable",
    "destination": null,
    "reason": "Record relationship or alias must be resolved through an authorized server lookup before navigation; no guessed project ID or list fallback."
  },
  {
    "pattern": "/workspace/allocations",
    "disposition": "redirect",
    "destination": "/core/portfolio?view=finance",
    "reason": "Consolidated scoped view; target server independently authorizes data and actions."
  },
  {
    "pattern": "/workspace/allocations/:allocationId",
    "disposition": "unavailable",
    "destination": null,
    "reason": "Record relationship or alias must be resolved through an authorized server lookup before navigation; no guessed project ID or list fallback."
  },
  {
    "pattern": "/workspace/imports",
    "disposition": "redirect",
    "destination": "/core/operations?view=integrations",
    "reason": "Consolidated scoped view; target server independently authorizes data and actions."
  },
  {
    "pattern": "/workspace/imports/:importId",
    "disposition": "unavailable",
    "destination": null,
    "reason": "Record relationship or alias must be resolved through an authorized server lookup before navigation; no guessed project ID or list fallback."
  },
  {
    "pattern": "/workspace/budgets",
    "disposition": "unavailable",
    "destination": null,
    "reason": "Country operating budgets are outside the registered Core scope."
  },
  {
    "pattern": "/workspace/budgets/:planId",
    "disposition": "unavailable",
    "destination": null,
    "reason": "Record relationship or alias must be resolved through an authorized server lookup before navigation; no guessed project ID or list fallback."
  },
  {
    "pattern": "/workspace/qa",
    "disposition": "redirect",
    "destination": "/core/portfolio?view=quality",
    "reason": "Consolidated scoped view; target server independently authorizes data and actions."
  },
  {
    "pattern": "/workspace/qa/:issueId",
    "disposition": "unavailable",
    "destination": null,
    "reason": "Record relationship or alias must be resolved through an authorized server lookup before navigation; no guessed project ID or list fallback."
  },
  {
    "pattern": "/workspace/transitions",
    "disposition": "unavailable",
    "destination": null,
    "reason": "Programme transition assessments are outside the registered Core scope."
  },
  {
    "pattern": "/workspace/transitions/:assessmentId",
    "disposition": "unavailable",
    "destination": null,
    "reason": "Record relationship or alias must be resolved through an authorized server lookup before navigation; no guessed project ID or list fallback."
  },
  {
    "pattern": "/workspace/reporting",
    "disposition": "redirect",
    "destination": "/core/portfolio?view=reports",
    "reason": "Consolidated scoped view; target server independently authorizes data and actions."
  },
  {
    "pattern": "/workspace/reporting/:periodId",
    "disposition": "unavailable",
    "destination": null,
    "reason": "Record relationship or alias must be resolved through an authorized server lookup before navigation; no guessed project ID or list fallback."
  },
  {
    "pattern": "/workspace/agreements",
    "disposition": "redirect",
    "destination": "/core/projects",
    "reason": "Consolidated scoped view; target server independently authorizes data and actions."
  },
  {
    "pattern": "/workspace/agreements/:agreementId",
    "disposition": "unavailable",
    "destination": null,
    "reason": "Record relationship or alias must be resolved through an authorized server lookup before navigation; no guessed project ID or list fallback."
  },
  {
    "pattern": "/workspace/finance",
    "disposition": "redirect",
    "destination": "/core/portfolio?view=finance",
    "reason": "Consolidated scoped view; target server independently authorizes data and actions."
  },
  {
    "pattern": "/workspace/finance/:financeId",
    "disposition": "unavailable",
    "destination": null,
    "reason": "Record relationship or alias must be resolved through an authorized server lookup before navigation; no guessed project ID or list fallback."
  },
  {
    "pattern": "/workspace/safeguards",
    "disposition": "redirect",
    "destination": "/core/projects?view=follow-up",
    "reason": "Consolidated scoped view; target server independently authorizes data and actions."
  },
  {
    "pattern": "/workspace/safeguards/:caseId",
    "disposition": "unavailable",
    "destination": null,
    "reason": "Record relationship or alias must be resolved through an authorized server lookup before navigation; no guessed project ID or list fallback."
  },
  {
    "pattern": "/workspace/data-exchange",
    "disposition": "redirect",
    "destination": "/core/operations?view=integrations",
    "reason": "Consolidated scoped view; target server independently authorizes data and actions."
  },
  {
    "pattern": "/workspace/data-exchange/:exchangeId",
    "disposition": "unavailable",
    "destination": null,
    "reason": "Record relationship or alias must be resolved through an authorized server lookup before navigation; no guessed project ID or list fallback."
  },
  {
    "pattern": "/workspace/support",
    "disposition": "redirect",
    "destination": "/core/help",
    "reason": "Consolidated scoped view; target server independently authorizes data and actions."
  },
  {
    "pattern": "/workspace/support/:requestId",
    "disposition": "unavailable",
    "destination": null,
    "reason": "Record relationship or alias must be resolved through an authorized server lookup before navigation; no guessed project ID or list fallback."
  },
  {
    "pattern": "/workspace/learning",
    "disposition": "unavailable",
    "destination": null,
    "reason": "Retain useful learning separately in KLP; the old signed-in workbench must not mount."
  },
  {
    "pattern": "/workspace/saved",
    "disposition": "unavailable",
    "destination": null,
    "reason": "Saved knowledge/AI history belong to isolated KLP account functionality."
  },
  {
    "pattern": "/workspace/profile",
    "disposition": "unavailable",
    "destination": null,
    "reason": "Account preferences move into the Core utility; no generic destination should discard this context."
  },
  {
    "pattern": "/platform-admin",
    "disposition": "redirect",
    "destination": "/core/admin",
    "reason": "Consolidated scoped view; target server independently authorizes data and actions."
  },
  {
    "pattern": "/platform-admin/reporting-cycles",
    "disposition": "redirect",
    "destination": "/core/admin?view=reporting",
    "reason": "Consolidated scoped view; target server independently authorizes data and actions."
  },
  {
    "pattern": "/platform-admin/reporting-cycles/:cycleId",
    "disposition": "unavailable",
    "destination": null,
    "reason": "Record relationship or alias must be resolved through an authorized server lookup before navigation; no guessed project ID or list fallback."
  },
  {
    "pattern": "/platform-admin/reporting-cycles/:cycleId/reports/:reportId",
    "disposition": "unavailable",
    "destination": null,
    "reason": "Record relationship or alias must be resolved through an authorized server lookup before navigation; no guessed project ID or list fallback."
  },
  {
    "pattern": "/platform-admin/data",
    "disposition": "redirect",
    "destination": "/core/portfolio?view=quality",
    "reason": "Consolidated scoped view; target server independently authorizes data and actions."
  },
  {
    "pattern": "/platform-admin/data/organizations",
    "disposition": "redirect",
    "destination": "/core/setup?view=organizations",
    "reason": "Consolidated scoped view; target server independently authorizes data and actions."
  },
  {
    "pattern": "/platform-admin/data/organizations/:organizationId",
    "disposition": "unavailable",
    "destination": null,
    "reason": "Record relationship or alias must be resolved through an authorized server lookup before navigation; no guessed project ID or list fallback."
  },
  {
    "pattern": "/platform-admin/data/corrections",
    "disposition": "redirect",
    "destination": "/core/portfolio?view=quality",
    "reason": "Consolidated scoped view; target server independently authorizes data and actions."
  },
  {
    "pattern": "/platform-admin/data/corrections/:correctionId",
    "disposition": "unavailable",
    "destination": null,
    "reason": "Record relationship or alias must be resolved through an authorized server lookup before navigation; no guessed project ID or list fallback."
  },
  {
    "pattern": "/platform-admin/access",
    "disposition": "redirect",
    "destination": "/core/admin?view=access",
    "reason": "Consolidated scoped view; target server independently authorizes data and actions."
  },
  {
    "pattern": "/platform-admin/operations",
    "disposition": "redirect",
    "destination": "/core/operations",
    "reason": "Consolidated scoped view; target server independently authorizes data and actions."
  },
  {
    "pattern": "/search",
    "disposition": "retain-public",
    "destination": "/search",
    "reason": "Retain approved public/KLP surface; never expand source eligibility."
  },
  {
    "pattern": "/prototype-notice",
    "disposition": "retain-public",
    "destination": "/prototype-notice",
    "reason": "Retain approved public/KLP surface; never expand source eligibility."
  },
  {
    "pattern": "/privacy",
    "disposition": "retain-public",
    "destination": "/privacy",
    "reason": "Retain approved public/KLP surface; never expand source eligibility."
  },
  {
    "pattern": "/accessibility",
    "disposition": "retain-public",
    "destination": "/accessibility",
    "reason": "Retain approved public/KLP surface; never expand source eligibility."
  },
  {
    "pattern": "*",
    "disposition": "not-found",
    "destination": null,
    "reason": "Unknown routes do not resolve to a broader list."
  },
  {
    "pattern": "/funding/opportunities",
    "disposition": "redirect",
    "destination": "/funding",
    "reason": "Known alias mapped directly to current scoped equivalent."
  },
  {
    "pattern": "/funding/how-it-works",
    "disposition": "redirect",
    "destination": "/help/applicants",
    "reason": "Known alias mapped directly to current scoped equivalent."
  },
  {
    "pattern": "/funding/eligibility",
    "disposition": "redirect",
    "destination": "/help/applicants",
    "reason": "Known alias mapped directly to current scoped equivalent."
  },
  {
    "pattern": "/funding/resources",
    "disposition": "redirect",
    "destination": "/help/templates",
    "reason": "Known alias mapped directly to current scoped equivalent."
  },
  {
    "pattern": "/portfolio/dashboard",
    "disposition": "redirect",
    "destination": "/portfolio",
    "reason": "Known alias mapped directly to current scoped equivalent."
  },
  {
    "pattern": "/portfolio/projects",
    "disposition": "redirect",
    "destination": "/portfolio",
    "reason": "Known alias mapped directly to current scoped equivalent."
  },
  {
    "pattern": "/portfolio/countries",
    "disposition": "redirect",
    "destination": "/portfolio",
    "reason": "Known alias mapped directly to current scoped equivalent."
  },
  {
    "pattern": "/portfolio/themes",
    "disposition": "redirect",
    "destination": "/portfolio",
    "reason": "Known alias mapped directly to current scoped equivalent."
  },
  {
    "pattern": "/knowledge/projects",
    "disposition": "redirect",
    "destination": "/knowledge/library?scope=projects",
    "reason": "Known alias mapped directly to current scoped equivalent."
  },
  {
    "pattern": "/knowledge/search",
    "disposition": "redirect",
    "destination": "/knowledge/library",
    "reason": "Known alias mapped directly to current scoped equivalent."
  },
  {
    "pattern": "/knowledge/templates",
    "disposition": "redirect",
    "destination": "/help/templates",
    "reason": "Known alias mapped directly to current scoped equivalent."
  },
  {
    "pattern": "/stories/voices",
    "disposition": "redirect",
    "destination": "/stories#sgp-voices",
    "reason": "Known alias mapped directly to current scoped equivalent."
  },
  {
    "pattern": "/community/events",
    "disposition": "redirect",
    "destination": "/community",
    "reason": "Known alias mapped directly to current scoped equivalent."
  },
  {
    "pattern": "/community/exchange",
    "disposition": "redirect",
    "destination": "/community",
    "reason": "Known alias mapped directly to current scoped equivalent."
  },
  {
    "pattern": "/community/contribute",
    "disposition": "redirect",
    "destination": "/community",
    "reason": "Known alias mapped directly to current scoped equivalent."
  },
  {
    "pattern": "/help/getting-started",
    "disposition": "redirect",
    "destination": "/help",
    "reason": "Known alias mapped directly to current scoped equivalent."
  },
  {
    "pattern": "/help/reviewers",
    "disposition": "redirect",
    "destination": "/core/help",
    "reason": "Known alias mapped directly to current scoped equivalent."
  },
  {
    "pattern": "/help/support",
    "disposition": "redirect",
    "destination": "/help/contact",
    "reason": "Known alias mapped directly to current scoped equivalent."
  },
  {
    "pattern": "/help/accessibility-language",
    "disposition": "redirect",
    "destination": "/help/contact",
    "reason": "Known alias mapped directly to current scoped equivalent."
  },
  {
    "pattern": "/workspace/contributions",
    "disposition": "redirect",
    "destination": "/core/work",
    "reason": "Known alias mapped directly to current scoped equivalent."
  },
  {
    "pattern": "/workspace/applications",
    "disposition": "redirect",
    "destination": "/core/applications",
    "reason": "Known alias mapped directly to current scoped equivalent."
  },
  {
    "pattern": "/workspace/visits",
    "disposition": "redirect",
    "destination": "/core/projects?tab=progress",
    "reason": "Known alias mapped directly to current scoped equivalent."
  },
  {
    "pattern": "/workspace/reports",
    "disposition": "redirect",
    "destination": "/core/projects?tab=progress",
    "reason": "Known alias mapped directly to current scoped equivalent."
  },
  {
    "pattern": "/workspace/notifications",
    "disposition": "redirect",
    "destination": "/core/work",
    "reason": "Known alias mapped directly to current scoped equivalent."
  },
  {
    "pattern": "/workspace/assistant-history",
    "disposition": "unavailable",
    "destination": null,
    "reason": "AI history belongs to isolated KLP account functionality."
  },
  {
    "pattern": "/workspace/ai-chat-history",
    "disposition": "unavailable",
    "destination": null,
    "reason": "AI history belongs to isolated KLP account functionality."
  },
  {
    "pattern": "/funding/opportunities/:id",
    "disposition": "record-redirect",
    "destination": "/funding/grants/:id",
    "reason": "Single safe path segment retained; no nested prefix catch-all."
  },
  {
    "pattern": "/portfolio/projects/:id",
    "disposition": "unavailable",
    "destination": null,
    "reason": "A child/source record ID cannot be guessed as another record type or discarded into a broad list."
  },
  {
    "pattern": "/portfolio/countries/:id",
    "disposition": "filter-redirect",
    "destination": "/portfolio?countries=:id",
    "reason": "Single safe path segment retained; no nested prefix catch-all."
  },
  {
    "pattern": "/portfolio/themes/:id",
    "disposition": "filter-redirect",
    "destination": "/portfolio?focalAreas=:id",
    "reason": "Single safe path segment retained; no nested prefix catch-all."
  },
  {
    "pattern": "/stories/themes/:id",
    "disposition": "filter-redirect",
    "destination": "/stories?theme=:id",
    "reason": "Single safe path segment retained; no nested prefix catch-all."
  },
  {
    "pattern": "/stories/places/:id",
    "disposition": "filter-redirect",
    "destination": "/stories?place=:id",
    "reason": "Single safe path segment retained; no nested prefix catch-all."
  },
  {
    "pattern": "/workspace/applications/:id",
    "disposition": "record-redirect",
    "destination": "/core/applications/:id",
    "reason": "Single safe path segment retained; no nested prefix catch-all."
  },
  {
    "pattern": "/workspace/visits/:id",
    "disposition": "unavailable",
    "destination": null,
    "reason": "A child/source record ID cannot be guessed as another record type or discarded into a broad list."
  },
  {
    "pattern": "/workspace/reports/:id",
    "disposition": "unavailable",
    "destination": null,
    "reason": "A child/source record ID cannot be guessed as another record type or discarded into a broad list."
  }
] as const;

const EXACT_REDIRECTS: Readonly<Record<string, string>> = {
  "/workspace": "/core/work",
  "/workspace/intake": "/core/applications",
  "/workspace/proposals": "/core/applications",
  "/workspace/reviews": "/core/applications?view=reviews",
  "/workspace/decisions": "/core/applications?view=decisions",
  "/workspace/grants": "/core/projects",
  "/workspace/monitoring": "/core/projects?tab=progress",
  "/workspace/results": "/core/projects?tab=progress",
  "/workspace/results/audit": "/core/portfolio?view=quality",
  "/workspace/amr": "/core/portfolio?view=reports",
  "/workspace/knowledge": "/core/documents",
  "/workspace/analytics": "/core/portfolio",
  "/workspace/programmes": "/core/setup?view=strategy",
  "/workspace/organizations": "/core/setup?view=organizations",
  "/workspace/people": "/core/setup?view=directory",
  "/workspace/committees": "/core/setup?view=directory",
  "/workspace/corrections": "/core/portfolio?view=quality",
  "/workspace/allocations": "/core/portfolio?view=finance",
  "/workspace/imports": "/core/operations?view=integrations",
  "/workspace/qa": "/core/portfolio?view=quality",
  "/workspace/reporting": "/core/portfolio?view=reports",
  "/workspace/agreements": "/core/projects",
  "/workspace/finance": "/core/portfolio?view=finance",
  "/workspace/safeguards": "/core/projects?view=follow-up",
  "/workspace/data-exchange": "/core/operations?view=integrations",
  "/workspace/support": "/core/help",
  "/platform-admin": "/core/admin",
  "/platform-admin/reporting-cycles": "/core/admin?view=reporting",
  "/platform-admin/data": "/core/portfolio?view=quality",
  "/platform-admin/data/organizations": "/core/setup?view=organizations",
  "/platform-admin/data/corrections": "/core/portfolio?view=quality",
  "/platform-admin/access": "/core/admin?view=access",
  "/platform-admin/operations": "/core/operations",
  "/workspace/contributions": "/core/work",
  "/workspace/applications": "/core/applications",
  "/workspace/visits": "/core/projects?tab=progress",
  "/workspace/reports": "/core/projects?tab=progress",
  "/workspace/notifications": "/core/work",
  "/help/reviewers": "/core/help",
  "/funding/opportunities": "/funding",
  "/funding/how-it-works": "/help/applicants",
  "/funding/eligibility": "/help/applicants",
  "/funding/resources": "/help/templates",
  "/portfolio/dashboard": "/portfolio",
  "/portfolio/projects": "/portfolio",
  "/portfolio/countries": "/portfolio",
  "/portfolio/themes": "/portfolio",
  "/knowledge/projects": "/knowledge/library?scope=projects",
  "/knowledge/search": "/knowledge/library",
  "/knowledge/templates": "/help/templates",
  "/stories/voices": "/stories#sgp-voices",
  "/community/events": "/community",
  "/community/exchange": "/community",
  "/community/contribute": "/community",
  "/help/getting-started": "/help",
  "/help/support": "/help/contact",
  "/help/accessibility-language": "/help/contact"
};
const ID_REDIRECTS: ReadonlyArray<readonly [string, string]> = [
  [
    "/workspace/grants",
    "/core/projects"
  ],
  [
    "/workspace/proposals",
    "/core/applications"
  ],
  [
    "/workspace/applications",
    "/core/applications"
  ],
  [
    "/funding/opportunities",
    "/funding/grants"
  ]
];
const FILTER_REDIRECTS: ReadonlyArray<readonly [string, string, string]> = [
  [
    "/portfolio/countries",
    "/portfolio",
    "countries"
  ],
  [
    "/portfolio/themes",
    "/portfolio",
    "focalAreas"
  ],
  [
    "/stories/themes",
    "/stories",
    "theme"
  ],
  [
    "/stories/places",
    "/stories",
    "place"
  ]
];

const LOCALES = new Set(["en", "pt", "fr", "es", "ru", "zh", "ar"]);
const RETAINED_QUERY_KEYS = new Set(["q", "search", "country", "countries", "from", "to", "status", "sort", "theme", "focalAreas", "lang"]);

function safeSegment(value: string): string | null {
  try {
    const decoded = decodeURIComponent(value);
    if (!decoded || decoded === "." || decoded === ".." || /[/\\?#\u0000-\u001f]/.test(decoded)) return null;
    return encodeURIComponent(decoded);
  } catch { return null; }
}

/**
 * Resolve known legacy navigation only. The destination must still perform a scoped
 * server record lookup. Unknown IDs must show unavailable, not fall back to a list.
 * `null` means no safe redirect; public/KLP routes can remain with their public router,
 * while retired operational routes must render an explicit unavailable state.
 * Pass an app-relative path (base path already removed). Absolute URLs are rejected.
 */
export function resolveLegacyRoute(path: string): string | null {
  if (!path.startsWith("/") || path.startsWith("//") || path.includes("\\")) return null;
  const [beforeHash, hash = ""] = path.split("#", 2);
  const question = beforeHash.indexOf("?");
  let pathname = question < 0 ? beforeHash : beforeHash.slice(0, question);
  const search = new URLSearchParams(question < 0 ? "" : beforeHash.slice(question + 1));
  if (pathname.length > 1 && pathname.endsWith("/")) pathname = pathname.slice(0, -1);
  const segments = pathname.split("/");
  const locale = LOCALES.has(segments[1]) ? segments[1] : null;
  if (locale) pathname = "/" + segments.slice(2).join("/");
  if (pathname.split("/").slice(1).some((segment) => safeSegment(segment) === null)) return null;

  let destination = EXACT_REDIRECTS[pathname] || null;
  if (!destination) {
    for (const [prefix, target] of ID_REDIRECTS) {
      if (!pathname.startsWith(prefix + "/")) continue;
      const id = safeSegment(pathname.slice(prefix.length + 1));
      if (id !== null) destination = target + "/" + id;
      break;
    }
  }
  if (!destination) {
    for (const [prefix, target, key] of FILTER_REDIRECTS) {
      if (!pathname.startsWith(prefix + "/")) continue;
      const value = safeSegment(pathname.slice(prefix.length + 1));
      if (value !== null) destination = target + "?" + key + "=" + value;
      break;
    }
  }
  if (!destination) return null;

  const [targetBeforeHash, targetHash = ""] = destination.split("#", 2);
  const [targetPath, targetSearch = ""] = targetBeforeHash.split("?", 2);
  const merged = new URLSearchParams(targetSearch);
  for (const [key, value] of search) if (RETAINED_QUERY_KEYS.has(key) && !merged.has(key)) merged.append(key, value);
  if (locale && !merged.has("lang")) merged.set("lang", locale);
  const query = merged.toString();
  // A fragment is display context only, never an authority or a record fallback.
  const fragment = targetHash || (hash && !/[\u0000-\u001f]/.test(hash) ? hash : "");
  return targetPath + (query ? "?" + query : "") + (fragment ? "#" + fragment : "");
}
