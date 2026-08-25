import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { WORKFLOW_SEEDS } from "../src/workspace/workflowDefinitions";
import { createBackendApp } from "./app";
import { backendConfig } from "./config";
import { BackendDatabase } from "./database";
import { BACKEND_SCHEMA_VERSION } from "./state";

const temp = mkdtempSync(path.join(tmpdir(), "sgp-platform-backend-"));
const app = createBackendApp(backendConfig({ dataDir: temp, databasePath: path.join(temp, "test.sqlite3"), filesDir: path.join(temp, "evidence") }));
await new Promise<void>((resolve) => app.server.listen(0, "127.0.0.1", resolve));
const base = `http://127.0.0.1:${(app.server.address() as AddressInfo).port}`;

async function session(role: string) {
  const response = await fetch(`${base}/api/auth/session`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ role })
  });
  assert.equal(response.status, 201);
  return (await response.json() as { session: { token: string } }).session.token;
}

const auth = (token: string, extra: Record<string, string> = {}) => ({ Authorization: `Bearer ${token}`, ...extra });

const REMOVED_DATABASE_TABLES = [
  "settings", "settings_legacy_v9", "setting_versions", "content_overrides", "operational_record_index", "operational_record_links",
  "operational_document_versions", "operational_idempotency", "control_plane_item_index",
  "learning_progress_index", "migration_batches", "migration_exceptions"
];

function tableNames(database: BackendDatabase) {
  return (database.db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name").all() as Array<{ name: string }>)
    .map((row) => row.name);
}

function assertSimplifiedTables(database: BackendDatabase) {
  const tables = tableNames(database);
  for (const table of REMOVED_DATABASE_TABLES) assert.ok(!tables.includes(table), `${table} should not remain in the simplified schema`);
}

function assertLegacyDatabaseMigration() {
  const legacyTemp = mkdtempSync(path.join(tmpdir(), "sgp-platform-legacy-backend-"));
  const config = backendConfig({ dataDir: legacyTemp, databasePath: path.join(legacyTemp, "legacy.sqlite3"), filesDir: path.join(legacyTemp, "evidence") });
  const legacy = new DatabaseSync(config.databasePath);
  legacy.exec(`
    CREATE TABLE settings (namespace TEXT PRIMARY KEY, value_json TEXT NOT NULL, updated_by TEXT NOT NULL, updated_at TEXT NOT NULL);
    INSERT INTO settings VALUES ('platform-admin:documents', '{"retentionDays":90}', 'platform-admin', '2026-08-21T12:00:00.000Z');
    CREATE TABLE setting_versions (namespace TEXT, version INTEGER, value_json TEXT, updated_by TEXT, updated_at TEXT);
    INSERT INTO setting_versions VALUES ('platform-admin:operations', 1, '{"note":"retired"}', 'platform-admin', '2026-08-21T12:00:00.000Z');
    CREATE TABLE content_overrides (id TEXT PRIMARY KEY, kind TEXT, value_json TEXT, updated_by TEXT, updated_at TEXT);
    INSERT INTO content_overrides VALUES ('legacy-banner', 'banner', '{"title":"retired"}', 'platform-admin', '2026-08-21T12:00:00.000Z');
    CREATE TABLE operational_record_index (record_id TEXT PRIMARY KEY);
    INSERT INTO operational_record_index VALUES ('derived-copy');
    CREATE TABLE migration_batches (id TEXT PRIMARY KEY);
    CREATE TABLE migration_exceptions (id TEXT PRIMARY KEY, batch_id TEXT);
  `);
  legacy.close();

  let database: BackendDatabase | undefined;
  try {
    database = new BackendDatabase(config);
    assertSimplifiedTables(database);
    assert.equal(database.state().schemaVersion, BACKEND_SCHEMA_VERSION);
    database.close();
    database = undefined;

    database = new BackendDatabase(config);
    assertSimplifiedTables(database);
    assert.equal(database.state().schemaVersion, BACKEND_SCHEMA_VERSION);
  } finally {
    database?.close();
    rmSync(legacyTemp, { recursive: true, force: true });
  }
}

try {
  assert.equal(app.database.state().schemaVersion, BACKEND_SCHEMA_VERSION);
  assert.equal("controlPlaneOverrides" in app.database.state(), false);
  assertSimplifiedTables(app.database);
  assertLegacyDatabaseMigration();
  const health = await fetch(`${base}/api/health`);
  assert.equal(health.status, 200);
  assert.ok(health.headers.get("x-request-id"));
  const healthPayload = await health.json() as Record<string, any>;
  assert.equal(healthPayload.database.journalMode, "wal");
  assert.equal(healthPayload.content.archiveRecords, 29384);
  assert.equal(healthPayload.content.projects, 30753);
  const openApiResponse = await fetch(`${base}/api/openapi.json`);
  assert.equal(openApiResponse.status, 200);
  const openApi = await openApiResponse.json() as { paths: Record<string, unknown> };
  // WF-023 exposes role-scoped evidence export only; authoritative lifecycle
  // restore is deliberately absent until a signed production backup service exists.
  assert.equal("/api/workspace/import" in openApi.paths, false);

  const committee = await session("nsc");
  const denied = await fetch(`${base}/api/workflows`, {
    method: "POST", headers: auth(committee, { "Content-Type": "application/json" }), body: JSON.stringify({ section: "proposals" })
  });
  assert.equal(denied.status, 403);

  const coordinator = await session("national-coordinator");
  const beforeImportAttemptResponse = await fetch(`${base}/api/workspace/snapshot`, { headers: auth(coordinator) });
  assert.equal(beforeImportAttemptResponse.status, 200);
  const beforeImportAttempt = (await beforeImportAttemptResponse.json() as Record<string, any>).snapshot;
  const protectedApplication = beforeImportAttempt.records.find((record: Record<string, any>) => record.id === "KEN-PRP-014");
  assert.ok(protectedApplication);
  const removedImport = await fetch(`${base}/api/workspace/import`, {
    method: "POST", headers: auth(coordinator, { "Content-Type": "application/json" }),
    body: JSON.stringify({
      schemaVersion: "sgp-klp-lifecycle-evidence-export-v1",
      role: "national-coordinator",
      records: [{ ...protectedApplication, title: "Forged imported title", stageIndex: 99, version: 999 }],
      supportCases: [], preferences: {}, storedFiles: []
    })
  });
  assert.equal(removedImport.status, 404);
  const afterImportAttemptResponse = await fetch(`${base}/api/workspace/snapshot`, { headers: auth(coordinator) });
  assert.equal(afterImportAttemptResponse.status, 200);
  const afterImportAttempt = (await afterImportAttemptResponse.json() as Record<string, any>).snapshot;
  assert.deepEqual(afterImportAttempt.records.find((record: Record<string, any>) => record.id === "KEN-PRP-014"), protectedApplication);
  assert.equal((await fetch(`${base}/api/metadata/disaggregation`)).status, 401);
  assert.equal((await fetch(`${base}/api/workspace/indicator-audit`)).status, 401);
  const indicatorAuditResponse = await fetch(`${base}/api/workspace/indicator-audit`, { headers: auth(coordinator) });
  assert.equal(indicatorAuditResponse.status, 200);
  const indicatorAudit = await indicatorAuditResponse.json() as {
    audit: { breakdowns: Record<string, Array<Record<string, unknown>>>; topIssues: unknown[]; summary: { population: { portfolio_projects: number }; interpretation: { assignment_scope?: string } } };
    scope: { countryCodes: string[]; countryNames: string[] };
  };
  assert.deepEqual(indicatorAudit.scope.countryCodes, ["KEN"]);
  assert.deepEqual(indicatorAudit.scope.countryNames, ["Kenya"]);
  assert.deepEqual(indicatorAudit.audit.breakdowns.country.map((row) => row.country), ["KENYA"]);
  assert.equal(indicatorAudit.audit.breakdowns.region.length, 0);
  assert.equal(indicatorAudit.audit.breakdowns.phase.length, 0);
  assert.equal(indicatorAudit.audit.topIssues.length, 0);
  assert.ok(indicatorAudit.audit.summary.population.portfolio_projects > 0);
  assert.match(indicatorAudit.audit.summary.interpretation.assignment_scope || "", /KENYA/);
  const reviewerIndicatorAudit = await fetch(`${base}/api/workspace/indicator-audit`, { headers: auth(await session("reviewer")) });
  assert.equal(reviewerIndicatorAudit.status, 403);
  const metadataResponse = await fetch(`${base}/api/metadata/disaggregation?workflow=WF-008`, { headers: auth(coordinator) });
  assert.equal(metadataResponse.status, 200);
  const metadataPayload = await metadataResponse.json() as Record<string, any>;
  assert.equal(metadataPayload.schemaVersion, "sgp-klp-metadata-disaggregation-v2");
  assert.ok(metadataPayload.catalogues.phaseActivities.length > 12);
  assert.ok(metadataPayload.catalogues.documentComponents.some((item: Record<string, any>) => item.code === "D31-RECUSE"));
  assert.ok(metadataPayload.workflowTrace.childCodes.workflowSubprocesses.includes("WF-008-LOCK"));
  const programmeAssistant = await session("programme-assistant");
  const tagReviewer = await session("reviewer");
  const staleReviewerOrganizations = await fetch(`${base}/api/master-data/organizations?page=1&pageSize=10&countryCode=KEN`, { headers: auth(tagReviewer) });
  assert.equal(staleReviewerOrganizations.status, 200);
  assert.deepEqual((await staleReviewerOrganizations.json() as Record<string, any>).items, []);
  const createdResponse = await fetch(`${base}/api/workflows`, {
    method: "POST", headers: auth(coordinator, { "Content-Type": "application/json" }), body: JSON.stringify({ section: "proposals" })
  });
  assert.equal(createdResponse.status, 201);
  const created = await createdResponse.json() as Record<string, any>;
  const id = String(created.id);
  const blocked = await fetch(`${base}/api/workflows/${id}/advance`, { method: "POST", headers: auth(coordinator) });
  assert.equal(blocked.status, 422);
  assert.ok((await blocked.json() as Record<string, any>).details.length > 0);
  const saved = await fetch(`${base}/api/workflows/${id}`, {
    method: "PATCH", headers: auth(coordinator, { "Content-Type": "application/json" }),
    body: JSON.stringify({
      title: "Backend integration proposal", summary: "Complete and ready for review.",
      values: { ...created.values, ...WORKFLOW_SEEDS.find((item) => item.id === "KEN-PRP-014")!.values, proposalCode: "SGP-KEN-TEMP-001" }
    })
  });
  assert.equal(saved.status, 200);
  const advanced = await fetch(`${base}/api/workflows/${id}/advance`, { method: "POST", headers: auth(coordinator) });
  assert.equal(advanced.status, 200);
  assert.equal((await advanced.json() as Record<string, any>).result.stageIndex, 1);
  const submittedApplication = await fetch(`${base}/api/workflows/${id}/advance`, { method: "POST", headers: auth(coordinator) });
  assert.equal(submittedApplication.status, 200);
  const submittedApplicationRecord = (await submittedApplication.json() as Record<string, any>).result;
  assert.equal(submittedApplicationRecord.stageIndex, 2);
  const controlledApplicationVersion = submittedApplicationRecord.frozenVersions.at(-1);
  assert.ok(controlledApplicationVersion?.id && controlledApplicationVersion?.checksum);
  const assignedReview = await fetch(`${base}/api/workflows/KEN-REV-014`, {
    method: "PATCH", headers: auth(coordinator, { "Content-Type": "application/json" }),
    body: JSON.stringify({
      title: WORKFLOW_SEEDS.find((item) => item.id === "KEN-REV-014")!.title,
      summary: WORKFLOW_SEEDS.find((item) => item.id === "KEN-REV-014")!.summary,
      values: {
        ...WORKFLOW_SEEDS.find((item) => item.id === "KEN-REV-014")!.values,
        applicationRecordId: id,
        applicationVersionId: controlledApplicationVersion.id,
        applicationVersionChecksum: controlledApplicationVersion.checksum
      }
    })
  });
  assert.equal(assignedReview.status, 200, await assignedReview.clone().text());

  const evidence = Buffer.from("temporary evidence content", "utf8");
  const upload = await fetch(`${base}/api/workflows/KEN-REV-014/files`, {
    method: "POST", headers: auth(tagReviewer, {
      "Content-Type": "text/plain", "X-File-Name": encodeURIComponent("review evidence.txt"), "X-File-Id": "TEST-EVIDENCE-001"
    }), body: evidence
  });
  assert.equal(upload.status, 201);
  const download = await fetch(`${base}/api/workflows/KEN-REV-014/files/TEST-EVIDENCE-001`, { headers: auth(tagReviewer) });
  assert.equal(await download.text(), evidence.toString("utf8"));
  const replacementEvidence = Buffer.from("restored replacement evidence", "utf8");
  const replaced = await fetch(`${base}/api/workflows/KEN-REV-014/files`, {
    method: "POST", headers: auth(tagReviewer, {
      "Content-Type": "text/plain", "X-File-Name": encodeURIComponent("review evidence.txt"), "X-File-Id": "TEST-EVIDENCE-001"
    }), body: replacementEvidence
  });
  assert.equal(replaced.status, 201);
  assert.deepEqual(app.database.fileStats(), { count: 1, bytes: replacementEvidence.length });
  const replacementDownload = await fetch(`${base}/api/workflows/KEN-REV-014/files/TEST-EVIDENCE-001`, { headers: auth(tagReviewer) });
  assert.equal(await replacementDownload.text(), replacementEvidence.toString("utf8"));
  const deniedFileLink = await fetch(`${base}/api/workflows/KEN-REV-014/files/TEST-EVIDENCE-001`, { headers: auth(programmeAssistant) });
  assert.equal(deniedFileLink.status, 404);
  assert.doesNotMatch(await deniedFileLink.text(), /restored replacement evidence/);
  const removed = await fetch(`${base}/api/workflows/KEN-REV-014/files/TEST-EVIDENCE-001`, { method: "DELETE", headers: auth(tagReviewer) });
  assert.equal(removed.status, 200);
  assert.deepEqual(app.database.fileStats(), { count: 0, bytes: 0 });

  const savedItem = await fetch(`${base}/api/saved/toggle`, {
    method: "POST", headers: auth(coordinator, { "Content-Type": "application/json" }), body: JSON.stringify({ id: "node-test" })
  });
  assert.deepEqual((await savedItem.json() as Record<string, any>).items, ["node-test"]);
  const history = { messages: [{ id: "1", role: "human", content: "Kenya", createdAt: new Date().toISOString() }], sources: [], ideas: [] };
  assert.equal((await fetch(`${base}/api/assistant/history?scope=workspace%3Anational-coordinator`, {
    method: "PUT", headers: auth(coordinator, { "Content-Type": "application/json" }), body: JSON.stringify(history)
  })).status, 200);
  const restored = await fetch(`${base}/api/assistant/history?scope=workspace%3Anational-coordinator`, { headers: auth(coordinator) });
  assert.equal((await restored.json() as Record<string, any>).snapshot.messages[0].content, "Kenya");
  const isolatedHistory = await fetch(`${base}/api/assistant/history?scope=workspace%3Anational-coordinator`, { headers: auth(tagReviewer) });
  assert.deepEqual((await isolatedHistory.json() as Record<string, any>).snapshot.messages, []);

  const support = await fetch(`${base}/api/public/support`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: "James K.", email: "james@example.org", requestType: "Accessibility", description: "Keyboard review" })
  });
  assert.equal(support.status, 201);
  const supportList = await fetch(`${base}/api/public/support?email=james%40example.org`);
  assert.equal((await supportList.json() as Record<string, any>).requests[0].requestType, "Accessibility");

  const search = await fetch(`${base}/api/v1/resources/search?q=mangrove&limit=3`, { headers: { "X-API-Key": "sgp-public-dev" } });
  assert.equal(search.status, 200);
  const searchPayload = await search.json() as Record<string, any>;
  assert.equal(searchPayload.tier, "public");
  assert.ok(searchPayload.items.length > 0);
  assert.equal((await fetch(`${base}/api/v1/resources/search?q=mangrove`, { headers: { "X-API-Key": "invalid" } })).status, 401);
  const cpmt = await session("cpmt");
  const assistantStatus = await fetch(`${base}/api/sgp-ai/status?data_source=all`, { headers: auth(cpmt) });
  assert.equal((await assistantStatus.json() as Record<string, any>).corpus_ready, true);
  const answer = await fetch(`${base}/api/sgp-ai/model?data_source=projects`, {
    method: "POST", headers: { ...auth(cpmt), "Content-Type": "application/json" }, body: JSON.stringify({ query: "Turkey biodiversity projects" })
  });
  assert.equal(answer.status, 200);
  const answerText = await answer.text();
  assert.match(answerText, /Prepared SGP project database/);
  assert.match(answerText, /TÜRKIYE|TURKIYE/i);

  const cpmtWorkspace = await fetch(`${base}/api/workspace/snapshot`, { headers: auth(cpmt) });
  assert.equal(cpmtWorkspace.status, 200);
  assert.ok((await cpmtWorkspace.json() as Record<string, any>).snapshot.records.some((record: Record<string, any>) => record.section === "agreements"));
  assert.equal((await fetch(`${base}/api/admin/overview`, { headers: auth(cpmt) })).status, 403);
  const platform = await session("platform-admin");

  const reviewerGms = await fetch(`${base}/api/gms/snapshot`, { headers: auth(tagReviewer) });
  assert.equal(reviewerGms.status, 403);
  const gmsSnapshot = await fetch(`${base}/api/gms/snapshot`, { headers: auth(cpmt) });
  const gmsPayload = await gmsSnapshot.json() as Record<string, any>;
  assert.equal(gmsPayload.snapshot.packageVersion, "1.1.0");
  assert.equal(gmsPayload.snapshot.allocationEvents[0].status, "DRAFT");
  const allocationSubmitHeaders = auth(cpmt, { "Content-Type": "application/json", "Idempotency-Key": "SMOKE-GMS-ALLOCATION-SUBMIT", "X-Correlation-Id": "SMOKE-GMS-ALLOCATION-SUBMIT" });
  const submittedAllocation = await fetch(`${base}/api/gms/allocationEvents/ALL-KEN-2026-01/transition`, {
    method: "POST", headers: allocationSubmitHeaders,
    body: JSON.stringify({ expectedVersion: 1, toStatus: "PENDING_REVIEW", reason: "Complete allocation evidence submitted for independent review" })
  });
  assert.equal(submittedAllocation.status, 200);
  assert.equal((await submittedAllocation.json() as Record<string, any>).result.version, 2);
  const retriedAllocation = await fetch(`${base}/api/gms/allocationEvents/ALL-KEN-2026-01/transition`, {
    method: "POST", headers: allocationSubmitHeaders,
    body: JSON.stringify({ expectedVersion: 1, toStatus: "PENDING_REVIEW", reason: "Complete allocation evidence submitted for independent review" })
  });
  assert.equal(retriedAllocation.status, 200);
  assert.equal((await retriedAllocation.json() as Record<string, any>).result.version, 2);
  const forbiddenAdminApproval = await fetch(`${base}/api/gms/allocationEvents/ALL-KEN-2026-01/transition`, {
    method: "POST", headers: auth(platform, { "Content-Type": "application/json" }),
    body: JSON.stringify({ expectedVersion: 2, toStatus: "APPROVED", reason: "Independent allocation authority and evidence review complete" })
  });
  assert.equal(forbiddenAdminApproval.status, 403);
  const approvedAllocation = await fetch(`${base}/api/gms/allocationEvents/ALL-KEN-2026-01/transition`, {
    method: "POST", headers: auth(cpmt, { "Content-Type": "application/json" }),
    body: JSON.stringify({ expectedVersion: 2, toStatus: "APPROVED", reason: "Independent allocation authority and evidence review complete" })
  });
  assert.equal(approvedAllocation.status, 200);
  assert.equal((await approvedAllocation.json() as Record<string, any>).result.status, "APPROVED");
  const allocationExport = await fetch(`${base}/api/gms/allocationEvents/export?status=APPROVED&q=KEN-OP8`, { headers: auth(cpmt) });
  assert.equal(allocationExport.status, 200);
  assert.match(allocationExport.headers.get("content-disposition") || "", /sgp-allocationEvents/);
  const allocationManifest = JSON.parse(await allocationExport.text());
  assert.deepEqual({ schemaVersion: allocationManifest.schemaVersion, recordCount: allocationManifest.recordCount, status: allocationManifest.records[0].status }, { schemaVersion: "sgp-gms-export-v2", recordCount: 1, status: "APPROVED" });
  assert.ok(allocationManifest.metadataTrace.childCodes.workflowSubprocesses.includes("WF-026-ALLOCATE"));

  const cookieOnly = await fetch(`${base}/api/operations/snapshot`, { headers: { Cookie: `session=${coordinator}` } });
  assert.equal(cookieOnly.status, 401);
  const coordinatorOperations = await fetch(`${base}/api/operations/snapshot`, { headers: auth(coordinator) });
  const coordinatorSnapshot = (await coordinatorOperations.json() as Record<string, any>).snapshot;
  assert.ok(coordinatorSnapshot.organizations.length >= 2);
  assert.ok(coordinatorSnapshot.organizations.every((organization: { scope: { countryCode?: string } }) => organization.scope.countryCode === "KEN"));
  assert.equal(coordinatorSnapshot.templates.length, 31);
  assert.equal((await fetch(`${base}/api/operations/calls`, { headers: auth(coordinator) })).status, 200);
  assert.equal((await fetch(`${base}/api/calls`, { headers: auth(coordinator) })).status, 404);
  const learning = await fetch(`${base}/api/learning/progress`, { headers: auth(coordinator) });
  const learningRecord = (await learning.json() as Record<string, any>).record;
  assert.equal(learningRecord.version, 0);
  const savedLearning = await fetch(`${base}/api/learning/progress`, {
    method: "PUT", headers: auth(coordinator, { "Content-Type": "application/json" }),
    body: JSON.stringify({ expectedVersion: 0, progress: { "workspace-essentials": ["understand-scope"] } })
  });
  assert.equal((await savedLearning.json() as Record<string, any>).record.version, 1);
  const staleLearning = await fetch(`${base}/api/learning/progress`, {
    method: "PUT", headers: auth(coordinator, { "Content-Type": "application/json" }),
    body: JSON.stringify({ expectedVersion: 0, progress: {} })
  });
  assert.equal(staleLearning.status, 409);
  const reviewerOrganizations = await fetch(`${base}/api/master-data/organizations?page=1&pageSize=1&countryCode=KEN&status=Active%20grantee&q=coastal`, { headers: auth(tagReviewer) });
  const reviewerOrganizationPayload = await reviewerOrganizations.json() as Record<string, any>;
  assert.deepEqual(reviewerOrganizationPayload.items.map((item: Record<string, any>) => item.id), ["ORG-KEN-001"]);
  assert.deepEqual({ count: reviewerOrganizationPayload.count, page: reviewerOrganizationPayload.page, pageSize: reviewerOrganizationPayload.pageSize, totalPages: reviewerOrganizationPayload.totalPages }, { count: 1, page: 1, pageSize: 1, totalPages: 1 });
  assert.equal("eligibility" in reviewerOrganizationPayload.items[0], false);
  const reviewerOutOfScope = await fetch(`${base}/api/master-data/organizations/ORG-KEN-002`, { headers: auth(tagReviewer) });
  assert.equal(reviewerOutOfScope.status, 404);
  assert.doesNotMatch(await reviewerOutOfScope.text(), /Coastal Conservation Network Trust/);
  const malformedOrganization = await fetch(`${base}/api/master-data/organizations`, {
    method: "POST", headers: auth(coordinator, { "Content-Type": "application/json" }), body: JSON.stringify({ legalName: "Missing governed fields" })
  });
  assert.equal(malformedOrganization.status, 422);

  const sourceCycle = app.database.state().operations.reportingCycles[0];
  const reportingCycleCreate = await fetch(`${base}/api/reporting-cycles`, {
    method: "POST", headers: auth(platform, { "Content-Type": "application/json" }),
    body: JSON.stringify({
      ...sourceCycle, code: "AMR-2027-SMOKE", status: "Open", reportingYear: 2027,
      periodStart: "2027-01-01", periodEnd: "2027-12-31", opensAt: "2027-07-01T00:00:00.000Z",
      draftDueAt: "2027-09-15T23:59:59.000Z", endorsementDueAt: "2027-09-30T23:59:59.000Z",
      countryDueAt: "2027-10-15T23:59:59.000Z", validationDueAt: "2027-10-31T23:59:59.000Z",
      locksAt: "2027-11-15T23:59:59.000Z", closesAt: "2027-12-15T23:59:59.000Z",
      programmeIds: ["PRG-KEN-OP8"], scopeCountries: ["KEN"], approvals: [{ actor: "forged", at: "2027-01-01T00:00:00.000Z", action: "Configuration approved" }],
      scope: { agencyId: "UNDP" }
    })
  });
  assert.equal(reportingCycleCreate.status, 201, await reportingCycleCreate.clone().text());
  const createdCycle = (await reportingCycleCreate.json() as Record<string, any>).record;
  assert.equal(createdCycle.status, "Draft");
  assert.deepEqual(createdCycle.approvals, []);
  const cycleApproval = await fetch(`${base}/api/reporting-cycles/${createdCycle.id}/approve-configuration`, {
    method: "POST", headers: auth(platform, { "Content-Type": "application/json" }),
    body: JSON.stringify({ expectedVersion: createdCycle.version, approverId: "smoke.independent.admin", reason: "Independent reporting configuration review" })
  });
  assert.equal(cycleApproval.status, 200, await cycleApproval.clone().text());
  assert.equal((await cycleApproval.json() as Record<string, any>).result.approvals[0].actor, "smoke.independent.admin");

  const hostileAppointment = await fetch(`${base}/api/master-data/appointments`, {
    method: "POST", headers: auth(programmeAssistant, { "Content-Type": "application/json" }),
    body: JSON.stringify({
      status: "Active", approved: true, personId: "PER-KEN-003", roleCode: "PA", authority: ["application.prepare"],
      startDate: "2026-08-23", endDate: "2027-06-30", appointingBody: "UNDP Country Office", evidenceVersionId: "DV-KEN-REG-001",
      scope: { countryCode: "KEN", programmeId: "PRG-KEN-OP8", agencyId: "UNDP", recordIds: ["PER-KEN-003"] }
    })
  });
  assert.equal(hostileAppointment.status, 201, await hostileAppointment.clone().text());
  const pendingAppointment = (await hostileAppointment.json() as Record<string, any>).record;
  assert.deepEqual({ status: pendingAppointment.status, approved: pendingAppointment.approved }, { status: "Pending approval", approved: false });
  const approvedAppointment = await fetch(`${base}/api/master-data/appointments/${pendingAppointment.id}/approve`, {
    method: "POST", headers: auth(platform, { "Content-Type": "application/json" }),
    body: JSON.stringify({ expectedVersion: pendingAppointment.version, reason: "Independent appointment authority review" })
  });
  assert.equal(approvedAppointment.status, 200, await approvedAppointment.clone().text());
  assert.deepEqual({ status: (await approvedAppointment.json() as Record<string, any>).result.status }, { status: "Active" });

  const preparedMembership = await fetch(`${base}/api/master-data/committees/COM-KEN-NSC/members`, {
    method: "POST", headers: auth(programmeAssistant, { "Content-Type": "application/json" }),
    body: JSON.stringify({
      expectedVersion: 1, reason: "Prepare an evidence-backed country committee term", personId: "PER-KEN-003",
      seat: "Community observer", representation: "Civil society", expertise: ["Community engagement"], voting: false,
      functions: ["Observer"], startDate: "2026-08-23", endDate: "2027-06-30", evidenceVersionId: "DV-KEN-MEM-001"
    })
  });
  assert.equal(preparedMembership.status, 200, await preparedMembership.clone().text());
  const preparedMembershipRecord = (await preparedMembership.json() as Record<string, any>).result;
  assert.equal(preparedMembershipRecord.status, "Draft");
  const activatedMembership = await fetch(`${base}/api/operations/memberships/${preparedMembershipRecord.id}/activate`, {
    method: "POST", headers: auth(coordinator, { "Content-Type": "application/json" }),
    body: JSON.stringify({ expectedVersion: preparedMembershipRecord.version, reason: "National Coordinator verified term authority" })
  });
  assert.equal(activatedMembership.status, 200, await activatedMembership.clone().text());
  assert.equal((await activatedMembership.json() as Record<string, any>).result.status, "Active");

  const eligibility = await fetch(`${base}/api/master-data/organizations/ORG-KEN-001/eligibility`, {
    method: "POST", headers: auth(coordinator, { "Content-Type": "application/json", "X-Correlation-Id": "SMOKE-ELIGIBILITY" }),
    body: JSON.stringify({ expectedVersion: 1, reason: "Current registration and mandate evidence verified", status: "Eligible", ruleVersion: "KEN-OP8-ELIG-2", evidenceVersionIds: ["DV-KEN-REG-001"], reasons: ["Current evidence verified"] })
  });
  assert.equal(eligibility.status, 200);
  assert.equal((await eligibility.json() as Record<string, any>).result.version, 2);
  const staleOrganization = await fetch(`${base}/api/master-data/organizations/ORG-KEN-001`, {
    method: "PATCH", headers: auth(coordinator, { "Content-Type": "application/json", "If-Match": '"1"' }),
    body: JSON.stringify({ patch: { status: "Inactive" }, reason: "Stale mutation check" })
  });
  assert.equal(staleOrganization.status, 409);

  const freezeHeaders = auth(coordinator, { "Content-Type": "application/json", "Idempotency-Key": "SMOKE-AMR-SNAPSHOT", "X-Correlation-Id": "SMOKE-AMR-SNAPSHOT" });
  const frozenReport = await fetch(`${base}/api/country-reports/AMR-KEN-2026/snapshot`, { method: "POST", headers: freezeHeaders, body: JSON.stringify({ expectedVersion: 1 }) });
  assert.equal(frozenReport.status, 200);
  assert.equal((await frozenReport.json() as Record<string, any>).record.snapshot.projectCount, 1);
  const retriedFreeze = await fetch(`${base}/api/country-reports/AMR-KEN-2026/snapshot`, { method: "POST", headers: freezeHeaders, body: JSON.stringify({ expectedVersion: 1 }) });
  assert.equal(retriedFreeze.status, 200);
  assert.equal((await retriedFreeze.json() as Record<string, any>).record.version, 2);
  const endorsed = await fetch(`${base}/api/country-reports/AMR-KEN-2026/endorse`, {
    method: "POST", headers: auth(coordinator, { "Content-Type": "application/json" }), body: JSON.stringify({ expectedVersion: 2, reason: "Country results and evidence endorsed" })
  });
  assert.equal(endorsed.status, 200);
  const wrongValidator = await fetch(`${base}/api/country-reports/AMR-KEN-2026/validate`, {
    method: "POST", headers: auth(coordinator, { "Content-Type": "application/json" }), body: JSON.stringify({ expectedVersion: 3, reason: "Attempted self-validation" })
  });
  assert.equal(wrongValidator.status, 403);
  const validated = await fetch(`${base}/api/country-reports/AMR-KEN-2026/validate`, {
    method: "POST", headers: auth(cpmt, { "Content-Type": "application/json" }), body: JSON.stringify({ expectedVersion: 3, reason: "Independent CPMT validation completed" })
  });
  assert.equal(validated.status, 200);
  const locked = await fetch(`${base}/api/country-reports/AMR-KEN-2026/lock`, {
    method: "POST", headers: auth(cpmt, { "Content-Type": "application/json" }), body: JSON.stringify({ expectedVersion: 4, reason: "Validated snapshot locked for output" })
  });
  assert.equal(locked.status, 200);
  const outputs = await fetch(`${base}/api/country-reports/AMR-KEN-2026/outputs`, {
    method: "POST", headers: auth(cpmt, { "Content-Type": "application/json" }), body: JSON.stringify({ expectedVersion: 5, reason: "Generate the reconciled annual-report output set" })
  });
  assert.equal(outputs.status, 200);
  const outputPayload = await outputs.json() as Record<string, any>;
  assert.deepEqual(outputPayload.result.manifest.outputs.map((item: Record<string, any>) => item.format), ["docx", "xlsx", "pdf", "json"]);
  assert.equal(outputPayload.result.manifest.reconciliation.projectCount, 1);
  const retainedOutputBytes = new Map<string, Buffer>();
  for (const output of outputPayload.result.manifest.outputs) {
    const download = await fetch(`${base}/api/operations/countryReports/AMR-KEN-2026/outputs/${output.id}/content`, { headers: auth(cpmt) });
    assert.equal(download.status, 200, await download.clone().text());
    const bytes = Buffer.from(await download.arrayBuffer());
    retainedOutputBytes.set(output.id, bytes);
    assert.equal(`sha256:${createHash("sha256").update(bytes).digest("hex")}`, output.checksum);
    assert.equal(bytes.length, output.size);
    if (output.format === "docx" || output.format === "xlsx") assert.equal(bytes.subarray(0, 4).toString("hex"), "504b0304");
    if (output.format === "pdf") assert.equal(bytes.subarray(0, 4).toString(), "%PDF");
    if (output.format === "json") assert.equal(JSON.parse(bytes.toString()).snapshot.id, outputPayload.result.manifest.snapshotId);
    const repeated = await fetch(`${base}/api/operations/countryReports/AMR-KEN-2026/outputs/${output.id}/content`, { headers: auth(cpmt) });
    assert.equal(repeated.status, 200, await repeated.clone().text());
    assert.deepEqual(Buffer.from(await repeated.arrayBuffer()), bytes);
  }
  const reopened = await fetch(`${base}/api/country-reports/AMR-KEN-2026/reopen`, {
    method: "POST", headers: auth(platform, { "Content-Type": "application/json" }),
    body: JSON.stringify({ expectedVersion: outputPayload.result.report.version, reason: "Verify retained immutable outputs through governed report supersession" })
  });
  assert.equal(reopened.status, 200, await reopened.clone().text());
  for (const output of outputPayload.result.manifest.outputs) {
    const retained = await fetch(`${base}/api/operations/countryReports/AMR-KEN-2026/outputs/${output.id}/content`, { headers: auth(cpmt) });
    assert.equal(retained.status, 200, await retained.clone().text());
    assert.deepEqual(Buffer.from(await retained.arrayBuffer()), retainedOutputBytes.get(output.id));
  }

  const selfCorrection = await fetch(`${base}/api/corrections/COR-KEN-014/authorize`, {
    method: "POST", headers: auth(coordinator, { "Content-Type": "application/json" }), body: JSON.stringify({ expectedVersion: 1, reason: "Attempted requester approval" })
  });
  assert.equal(selfCorrection.status, 403);
  const firstCorrectionApproval = await fetch(`${base}/api/corrections/COR-KEN-014/authorize`, {
    method: "POST", headers: auth(cpmt, { "Content-Type": "application/json" }), body: JSON.stringify({ expectedVersion: 1, reason: "Independent evidence and impact review complete" })
  });
  assert.equal(firstCorrectionApproval.status, 200);
  assert.equal((await firstCorrectionApproval.json() as Record<string, any>).record.status, "Evidence verified");
  const authorizedCorrection = await fetch(`${base}/api/corrections/COR-KEN-014/authorize`, {
    method: "POST", headers: auth(platform, { "Content-Type": "application/json" }), body: JSON.stringify({ expectedVersion: 2, reason: "Second independent high-risk approval" })
  });
  assert.equal(authorizedCorrection.status, 200);
  assert.equal((await authorizedCorrection.json() as Record<string, any>).record.status, "Authorized");
  const appliedCorrection = await fetch(`${base}/api/corrections/COR-KEN-014/apply`, {
    method: "POST", headers: auth(platform, { "Content-Type": "application/json" }), body: JSON.stringify({ expectedVersion: 3, reason: "Apply the authorized protected-field change atomically" })
  });
  assert.equal(appliedCorrection.status, 200);
  assert.equal((await appliedCorrection.json() as Record<string, any>).record.appliedTargetVersion, 2);
  const correctedWorkspace = await fetch(`${base}/api/workspace/snapshot`, { headers: auth(coordinator) });
  const correctedGrant = (await correctedWorkspace.json() as Record<string, any>).snapshot.records.find((item: Record<string, any>) => item.id === "KEN-GRT-014");
  assert.equal(correctedGrant.values.project_status, "Completed");
  assert.equal(correctedGrant.version, 2);

  const documentVersion = await fetch(`${base}/api/documents/DOC-KEN-CPS/versions`, {
    method: "POST", headers: auth(coordinator, { "Content-Type": "application/json" }),
    body: JSON.stringify({ expectedVersion: 1, reason: "Approved strategy errata retained as a new file version", fileName: "Kenya_OP8_CPS_errata.pdf", mimeType: "application/pdf", size: 420000, checksum: "sha256:ken-cps-v2-errata", storageLocator: "external://documents/KEN/D01/v2-errata" })
  });
  assert.equal(documentVersion.status, 200);

  const merged = await fetch(`${base}/api/master-data/organizations/ORG-KEN-001/merge`, {
    method: "POST", headers: auth(platform, { "Content-Type": "application/json" }), body: JSON.stringify({ expectedVersion: 2, duplicateId: "ORG-KEN-002", reason: "Human-confirmed canonical organization match" })
  });
  assert.equal(merged.status, 200);
  assert.equal((await merged.json() as Record<string, any>).result.retired.status, "Merged");
  assert.equal((await fetch(`${base}/api/operations/auditEvents`, { method: "POST", headers: auth(platform, { "Content-Type": "application/json" }), body: "{}" })).status, 405);

  // WF-024 exposes truthful Platform Admin status/diagnostics and no parallel action queue.
  const adminOverview = await fetch(`${base}/api/admin/overview`, { headers: auth(platform) });
  assert.equal(adminOverview.status, 200);
  const adminOverviewPayload = await adminOverview.json() as Record<string, any>;
  assert.ok(adminOverviewPayload.operations.reportingCycles >= 1);
  assert.ok(adminOverviewPayload.operations.organizations >= 1);
  assert.ok(adminOverviewPayload.operations.documentVersions >= 1);
  assert.equal("items" in adminOverviewPayload, false);

  const diagnostics = await fetch(`${base}/api/admin/diagnostics`, { headers: auth(platform) });
  assert.equal(diagnostics.status, 200);
  const diagnosticsPayload = await diagnostics.json() as Record<string, any>;
  assert.deepEqual(diagnosticsPayload.services.map((service: Record<string, any>) => service.id), [
    "local-database", "managed-evidence", "prepared-content", "local-retrieval"
  ]);
  assert.doesNotMatch(JSON.stringify(diagnosticsPayload), /enterprise.?identity|incident|deployment|release.?job/i);
  assert.equal((await fetch(`${base}/api/admin/diagnostics`, { headers: auth(cpmt) })).status, 403);
  for (const retiredPath of [
    "/api/admin/actions", "/api/admin/sections/operations", "/api/admin/settings/platform-admin%3Aoperations", "/api/admin/content"
  ]) assert.equal((await fetch(`${base}${retiredPath}`, { headers: auth(platform) })).status, 404);
  const accountPreferences = await fetch(`${base}/api/account/preferences`, {
    method: "PUT", headers: auth(platform, { "Content-Type": "application/json" }),
    body: JSON.stringify({ language: "English", deadlineEmails: true, serviceUpdates: false })
  });
  assert.equal((await accountPreferences.json() as Record<string, any>).preferences.serviceUpdates, false);
  const audit = await fetch(`${base}/api/admin/audit?limit=20`, { headers: auth(platform) });
  const auditPayload = await audit.json() as Record<string, any>;
  assert.ok(auditPayload.events.length > 0);
  assert.doesNotMatch(JSON.stringify(auditPayload), /password|bank.?account|routing.?number|credential/i);

  console.log("Temporary backend smoke test passed: health, scoped authorization, workflow/version controls, integrated GMS transitions and parsed exports, master data, AMR, corrections, governed documents, learning, support, AI, real platform diagnostics and retained audit.");
} finally {
  await new Promise<void>((resolve) => app.server.close(() => resolve()));
  app.database.close();
  rmSync(temp, { recursive: true, force: true });
}
