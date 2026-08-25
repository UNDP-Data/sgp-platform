import { createHash, randomBytes, randomUUID } from "node:crypto";
import { createReadStream, existsSync, mkdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import path from "node:path";
import { pipeline } from "node:stream/promises";
import { ROLE_ACCESS_LEVELS, ROLE_LABELS, type Role } from "../src/auth/roles";
import type { WorkflowAttachment } from "../src/workspace/workflowModel";
import { metadataDisaggregationPayload } from "../src/workspace/metadataCatalogues";
import { scopeIndicatorAudit } from "../src/workspace/indicatorAuditScope";
import type { WorkflowCode } from "../src/workspace/lifecycleMetadata";
import type { BackendConfig } from "./config";
import { ContentRepository } from "./content";
import { BackendDatabase } from "./database";
import { BackendDomain, HttpError, requireAccessLevel, requireRole } from "./domain";
import { operationalListPage } from "./pagination";

type Session = { token: string; role: Role; displayName: string; createdAt: string; expiresAt: string };
type ApiContext = { role: Role; tier: "public" | "authenticated" | "controlled"; session?: Session };

const JSON_LIMIT = 2 * 1024 * 1024;

function json(response: ServerResponse, status: number, body: unknown, extraHeaders: Record<string, string> = {}) {
  const payload = JSON.stringify(body);
  response.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Content-Length": Buffer.byteLength(payload), ...extraHeaders });
  response.end(payload);
}

function noContent(response: ServerResponse) {
  response.writeHead(204);
  response.end();
}

async function readBody(request: IncomingMessage, limit = JSON_LIMIT) {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += buffer.length;
    if (size > limit) throw new HttpError(413, "Request body is too large.");
    chunks.push(buffer);
  }
  return Buffer.concat(chunks);
}

async function readJson(request: IncomingMessage, limit = JSON_LIMIT) {
  const body = await readBody(request, limit);
  if (!body.length) return {};
  try {
    return JSON.parse(body.toString("utf8")) as unknown;
  } catch {
    throw new HttpError(400, "Request body must be valid JSON.");
  }
}

function bearer(request: IncomingMessage) {
  const value = request.headers.authorization || "";
  return value.toLowerCase().startsWith("bearer ") ? value.slice(7).trim() : "";
}

function sessionFor(request: IncomingMessage, database: BackendDatabase): Session {
  const session = database.session(bearer(request));
  if (!session) throw new HttpError(401, "A current temporary backend session is required.");
  return session;
}

function partnerContext(request: IncomingMessage, database: BackendDatabase): ApiContext {
  const session = database.session(bearer(request));
  if (session) return { role: session.role, tier: ROLE_ACCESS_LEVELS[session.role] >= 9 ? "controlled" : "authenticated", session };
  const key = String(request.headers["x-api-key"] || "");
  const configured = [
    { key: process.env.SGP_PUBLIC_API_KEY || "sgp-public-dev", tier: "public" as const, role: "public" as const },
    { key: process.env.SGP_AGENCY_API_KEY || "sgp-agency-dev", tier: "authenticated" as const, role: "cpmt" as const },
    { key: process.env.SGP_CONTROLLED_API_KEY || "sgp-controlled-dev", tier: "controlled" as const, role: "platform-admin" as const }
  ];
  const match = configured.find((item) => item.key && item.key === key);
  if (!match) throw new HttpError(401, "A valid temporary API key or session is required.");
  return { role: match.role, tier: match.tier };
}

function positiveInteger(value: string | null, fallback: number, maximum: number) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 0 ? Math.min(parsed, maximum) : fallback;
}

function workflowResponse(domain: BackendDomain, role: Role, mutation: { result: unknown; revision: number; updatedAt: string }, extra: Record<string, unknown> = {}) {
  return { ok: true, ...extra, result: mutation.result, revision: mutation.revision, updatedAt: mutation.updatedAt, snapshot: domain.snapshot(role) };
}

const OPERATIONAL_COLLECTIONS = new Set([
  "programmes", "calls", "organizations", "organizationRelationships", "people", "appointments", "delegations", "committees", "memberships", "conflictDeclarations", "reportingCycles",
  "countryReports", "corrections", "documents", "templates", "recordLinks", "auditEvents"
]);

const GMS_COLLECTIONS = new Set([
  "allocationEvents", "importRuns", "annualWorkPlans", "qaIssues", "transitionAssessments", "reportingPeriods", "projectionScenarios"
]);
const MUTABLE_GMS_COLLECTIONS = new Set([
  "allocationEvents", "importRuns", "annualWorkPlans", "qaIssues", "transitionAssessments", "reportingPeriods"
]);

const OPERATIONAL_COMPATIBILITY_ALIASES: ReadonlyArray<readonly [RegExp, string]> = [
  [/^\/api\/master-data\/organizations(?=\/|$)/, "/api/operations/organizations"],
  [/^\/api\/master-data\/people(?=\/|$)/, "/api/operations/people"],
  [/^\/api\/master-data\/appointments(?=\/|$)/, "/api/operations/appointments"],
  [/^\/api\/master-data\/committees(?=\/|$)/, "/api/operations/committees"],
  [/^\/api\/programmes(?=\/|$)/, "/api/operations/programmes"],
  [/^\/api\/reporting-cycles(?=\/|$)/, "/api/operations/reportingCycles"],
  [/^\/api\/country-reports(?=\/|$)/, "/api/operations/countryReports"],
  [/^\/api\/corrections(?=\/|$)/, "/api/operations/corrections"],
  [/^\/api\/documents(?=\/|$)/, "/api/operations/documents"],
  [/^\/api\/templates(?=\/|$)/, "/api/operations/templates"],
  [/^\/api\/record-links(?=\/|$)/, "/api/operations/recordLinks"]
];

function operationalPath(pathname: string) {
  const alias = OPERATIONAL_COMPATIBILITY_ALIASES.find(([pattern]) => pattern.test(pathname));
  const normalized = alias ? pathname.replace(alias[0], alias[1]) : pathname;
  const match = /^\/api\/operations\/([^/]+)(?:\/([^/]+))?(?:\/([^/]+))?$/.exec(normalized);
  if (!match || !OPERATIONAL_COLLECTIONS.has(match[1])) return null;
  return { collection: match[1], id: match[2] ? decodeURIComponent(match[2]) : undefined, action: match[3] ? decodeURIComponent(match[3]) : undefined };
}

function sourceFromQuery(url: URL) {
  const requested = url.searchParams.get("data_source") || url.searchParams.get("source") || "innovation_library";
  if (requested === "project_database") return "projects";
  return ["innovation_library", "projects", "all"].includes(requested) ? requested : "innovation_library";
}

function requireAssistantSourceAccess(request: IncomingMessage, database: BackendDatabase, source: string) {
  if (source === "innovation_library") return;
  sessionFor(request, database);
}

async function proxyAssistantRequest(
  response: ServerResponse,
  config: BackendConfig,
  pathName: "status" | "relevance-map" | "model",
  sourceUrl: URL,
  body?: unknown
) {
  const target = new URL(`${config.aiBackendBase}/internal/sgp-ai/${pathName}`);
  for (const [key, value] of sourceUrl.searchParams) target.searchParams.set(key, value);
  target.searchParams.set("data_source", sourceFromQuery(sourceUrl));
  const upstream = await fetch(target, {
    method: body === undefined ? "GET" : "POST",
    headers: {
      Accept: pathName === "model" ? "application/x-ndjson" : "application/json",
      "Content-Type": "application/json",
      "X-Api-Key": config.aiBackendKey
    },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  const contentType = upstream.headers.get("content-type") || "application/json; charset=utf-8";
  response.writeHead(upstream.status, { "Content-Type": contentType });
  if (!upstream.body) return response.end();
  const reader = upstream.body.getReader();
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    response.write(Buffer.from(value));
  }
  response.end();
}

function queryFromAssistantBody(value: unknown) {
  if (Array.isArray(value)) {
    const last = [...value].reverse().find((item) => item && typeof item === "object" && "content" in item) as { content?: unknown } | undefined;
    return typeof last?.content === "string" ? last.content.trim() : "";
  }
  if (value && typeof value === "object") {
    const body = value as { query?: unknown; messages?: unknown };
    if (typeof body.query === "string") return body.query.trim();
    if (Array.isArray(body.messages)) return queryFromAssistantBody(body.messages);
  }
  return "";
}

function openApiDocument() {
  return {
    openapi: "3.1.0",
    info: { title: "SGP KLP Temporary Backend", version: "0.2.0", description: "Local integration backend for product validation. Not a production security boundary." },
    servers: [{ url: "http://127.0.0.1:8787" }],
    paths: {
      "/api/health": { get: { summary: "Backend and prepared-data health" } },
      "/api/auth/session": { post: { summary: "Create a temporary role session" } },
      "/api/workspace/snapshot": { get: { summary: "Read the active operational assignment" } },
      "/api/learning/progress": { get: { summary: "Read role-scoped learning progress" }, put: { summary: "Optimistically save validated learning progress" } },
      "/api/account/preferences": { get: { summary: "Read signed-in account preferences" }, put: { summary: "Save signed-in account preferences" } },
      "/api/workflows": { post: { summary: "Create an authorized workflow record" } },
      "/api/workflows/{id}": { patch: { summary: "Save an owned lifecycle stage" } },
      "/api/workflows/{id}/advance": { post: { summary: "Advance a validated record" } },
      "/api/workflows/{id}/attest": { post: { summary: "Attest a recorded NSC outcome without rewriting it" } },
      "/api/workflows/{id}/return": { post: { summary: "Return a record with a reason" } },
      "/api/workflows/{id}/convert-to-grant": { post: { summary: "Idempotently convert an attested approved decision to a grant" } },
      "/api/workflows/{id}/convert-to-application": { post: { summary: "Idempotently convert an accepted intake to a grant application" } },
      "/api/workflows/{id}/transition": { post: { summary: "Perform an authorized non-linear grant transition" } },
      "/api/operations/snapshot": { get: { summary: "Read assignment-scoped canonical operational records" } },
      "/api/workspace/indicator-audit": { get: { summary: "Read an assignment-scoped indicator completeness projection" } },
      "/api/gms/snapshot": { get: { summary: "Read the integrated allocation, finance, budget, QA, transition and reporting domain" } },
      "/api/gms/{collection}": { post: { summary: "Create a role-scoped structured GMS record in its safe initial state" } },
      "/api/gms/{collection}/{id}": { patch: { summary: "Optimistically edit a structured GMS record while its workflow state permits" } },
      "/api/metadata/disaggregation": { get: { summary: "Read controlled phase, document, stakeholder and workflow child catalogues" } },
      "/api/gms/{collection}/{id}/transition": { post: { summary: "Perform a governed GMS workflow transition with optimistic concurrency and idempotency" } },
      "/api/gms/{collection}/export": { get: { summary: "Download a scope-filtered dataset with a lineage manifest" } },
      "/api/master-data/organizations": { get: { summary: "List scoped canonical organizations" }, post: { summary: "Create a scoped organization" } },
      "/api/master-data/organizations/{id}": { get: { summary: "Read an organization" }, patch: { summary: "Optimistically update an organization" } },
      "/api/master-data/organizations/{id}/eligibility": { get: { summary: "Read eligibility history" }, post: { summary: "Append an evidence-linked eligibility assessment" } },
      "/api/master-data/organizations/{id}/merge": { post: { summary: "Merge a confirmed duplicate into a canonical survivor" } },
      "/api/master-data/people": { get: { summary: "List scoped people" }, post: { summary: "Create a person without credentials" } },
      "/api/master-data/appointments": { get: { summary: "List effective appointments" }, post: { summary: "Create an appointment" } },
      "/api/master-data/appointments/{id}/approve": { post: { summary: "Approve appointment authority" } },
      "/api/master-data/appointments/{id}/revoke": { post: { summary: "Revoke appointment authority" } },
      "/api/master-data/committees": { get: { summary: "List scoped committees" }, post: { summary: "Create a committee" } },
      "/api/master-data/committees/{id}/members": { get: { summary: "Read effective membership" }, post: { summary: "Prepare or create governed membership" } },
      "/api/operations/memberships/{id}/activate": { post: { summary: "Activate a prepared committee membership" } },
      "/api/operations/memberships/{id}/revoke": { post: { summary: "Revoke committee membership authority" } },
      "/api/programmes": { get: { summary: "List canonical country programmes" }, post: { summary: "Create a country programme" } },
      "/api/programmes/{id}/strategy-versions": { get: { summary: "Read the current strategy version" }, post: { summary: "Create a governed strategy version" } },
      "/api/reporting-cycles": { get: { summary: "List reporting-cycle configurations" }, post: { summary: "Create a reporting-cycle configuration" } },
      "/api/reporting-cycles/{id}/approve-configuration": { post: { summary: "Record an independent configuration approval" } },
      "/api/reporting-cycles/{id}/transition": { post: { summary: "Transition a reporting cycle after dependency checks" } },
      "/api/country-reports": { get: { summary: "List scoped country reports" }, post: { summary: "Create a report from a cycle" } },
      "/api/country-reports/{id}/snapshot": { post: { summary: "Idempotently freeze deterministic source aggregation" } },
      "/api/country-reports/{id}/outputs/{outputId}/content": { get: { summary: "Download a generated output from its locked snapshot" } },
      "/api/country-reports/{id}/{action}": { post: { summary: "Endorse, validate, return or lock a country report" } },
      "/api/corrections": { get: { summary: "List governed correction requests" }, post: { summary: "Create a correction request" } },
      "/api/corrections/{id}/{action}": { post: { summary: "Verify, authorize, apply, recalculate or reconcile a correction" } },
      "/api/documents": { get: { summary: "List governed document metadata" }, post: { summary: "Create document metadata" } },
      "/api/documents/{id}/versions": { get: { summary: "List immutable file versions" }, post: { summary: "Append an immutable file version" } },
      "/api/templates": { get: { summary: "List effective template versions" }, post: { summary: "Create a template version" } },
      "/api/record-links": { get: { summary: "List precise document-to-record links" }, post: { summary: "Create a precise document-version link" } },
      "/api/admin/overview": { get: { summary: "Read actual platform and governed-data counts" } },
      "/api/admin/diagnostics": { get: { summary: "Read actual local database, file, content, retrieval and session diagnostics" } },
      "/api/admin/audit": { get: { summary: "Read the retained administrative and governed-domain audit trail" } },
      "/api/v1/documents/search": { post: { summary: "Search sanitized prepared resources" } },
      "/api/v1/projects": { get: { summary: "Query prepared project records" } },
      "/api/v1/assistant/query": { post: { summary: "Retrieve a grounded temporary answer" } }
    }
  };
}

export function createBackendApp(config: BackendConfig) {
  const database = new BackendDatabase(config);
  const domain = new BackendDomain(database);
  const content = new ContentRepository(config);
  const startedAt = Date.now();

  const server = createServer(async (request, response) => {
    const method = request.method || "GET";
    const url = new URL(request.url || "/", `http://${request.headers.host || `${config.host}:${config.port}`}`);
    const requestId = randomUUID();
    response.setHeader("Access-Control-Allow-Origin", request.headers.origin || "*");
    response.setHeader("Access-Control-Allow-Headers", "Authorization, Content-Type, X-API-Key, X-File-Name, X-File-Id, X-Correlation-Id, Idempotency-Key, If-Match");
    response.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS");
    response.setHeader("X-Content-Type-Options", "nosniff");
    response.setHeader("Cache-Control", "no-store");
    response.setHeader("X-Request-Id", requestId);
    if (method === "OPTIONS") return noContent(response);

    try {
      if (method === "GET" && url.pathname === "/api/health") {
        const revision = database.revision();
        return json(response, 200, {
          status: "ok", mode: "temporary-local-backend", uptimeSeconds: Math.floor((Date.now() - startedAt) / 1000),
          database: { journalMode: "wal", ...revision }, files: database.fileStats(), sessions: database.sessionCount(), content: content.stats()
        });
      }
      if (method === "GET" && ["/api/openapi.json", "/api/v1/openapi.json"].includes(url.pathname)) return json(response, 200, openApiDocument());

      if (method === "POST" && url.pathname === "/api/auth/session") {
        const body = await readJson(request) as { role?: unknown; displayName?: unknown };
        const role = requireRole(body.role);
        const createdAt = new Date().toISOString();
        const expiresAt = new Date(Date.now() + config.sessionHours * 60 * 60 * 1000).toISOString();
        const item: Session = {
          token: randomBytes(32).toString("base64url"), role,
          displayName: typeof body.displayName === "string" && body.displayName.trim() ? body.displayName.trim() : ROLE_LABELS[role],
          createdAt, expiresAt
        };
        database.createSession(item);
        database.audit(role, "session.create", role, "Temporary development session created");
        return json(response, 201, { session: item, warning: "Development-only role selector. Replace with enterprise identity before production." });
      }
      if (method === "GET" && url.pathname === "/api/auth/session") return json(response, 200, { session: sessionFor(request, database) });
      if (method === "DELETE" && url.pathname === "/api/auth/session") {
        const session = sessionFor(request, database);
        database.deleteSession(session.token);
        database.audit(session.role, "session.delete", session.role, "Temporary development session ended");
        return noContent(response);
      }

      if (method === "GET" && url.pathname === "/api/workspace/snapshot") {
        const session = sessionFor(request, database);
        return json(response, 200, { snapshot: domain.snapshot(session.role), ...database.revision() });
      }
      if (method === "GET" && url.pathname === "/api/operations/snapshot") {
        const session = sessionFor(request, database);
        return json(response, 200, { snapshot: domain.operationsSnapshot(session.role), ...database.revision() });
      }
      if (method === "GET" && url.pathname === "/api/workspace/indicator-audit") {
        const session = sessionFor(request, database);
        if (!["programme-assistant", "national-coordinator", "cpmt"].includes(session.role)) {
          throw new HttpError(403, "The indicator audit is available only to an assigned results workspace.");
        }
        const operations = domain.operationsSnapshot(session.role);
        const countryNames = [...new Set(operations.programmes.map((programme) => programme.countryName))];
        return json(response, 200, {
          audit: scopeIndicatorAudit(content.indicatorAuditPayload(), countryNames),
          scope: { countryCodes: operations.programmes.map((programme) => programme.countryCode), countryNames }
        });
      }
      if (method === "GET" && url.pathname === "/api/gms/snapshot") {
        const session = sessionFor(request, database);
        return json(response, 200, { snapshot: domain.gmsSnapshot(session.role), ...database.revision() });
      }
      if (method === "GET" && url.pathname === "/api/metadata/disaggregation") {
        sessionFor(request, database);
        const requested = url.searchParams.get("workflow");
        const workflowId = requested && /^WF-\d{3}$/.test(requested) ? requested as WorkflowCode : undefined;
        const payload = metadataDisaggregationPayload(workflowId);
        if (workflowId && !payload.workflowTrace) throw new HttpError(404, "Workflow metadata trace was not found.");
        return json(response, 200, payload);
      }
      const gmsExportMatch = /^\/api\/gms\/([^/]+)\/export$/.exec(url.pathname);
      if (gmsExportMatch && method === "GET") {
        const session = sessionFor(request, database);
        const collection = decodeURIComponent(gmsExportMatch[1]);
        if (!GMS_COLLECTIONS.has(collection)) throw new HttpError(404, "Integrated GMS collection not found.");
        const manifest = domain.gmsExport(session.role, collection as Parameters<BackendDomain["gmsExport"]>[1], Object.fromEntries(url.searchParams));
        const bytes = Buffer.from(JSON.stringify(manifest, null, 2));
        database.audit(session.role, "gms.export", collection, `Exported ${manifest.recordCount} authorized ${collection} records with lineage manifest`);
        response.writeHead(200, {
          "Content-Type": "application/octet-stream", "Content-Length": bytes.length,
          "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(`sgp-${collection}-${new Date().toISOString().slice(0, 10)}.json`)}`
        });
        return response.end(bytes);
      }
      const gmsCreateMatch = /^\/api\/gms\/([^/]+)$/.exec(url.pathname);
      if (gmsCreateMatch && method === "POST") {
        const session = sessionFor(request, database);
        const collection = decodeURIComponent(gmsCreateMatch[1]);
        if (!MUTABLE_GMS_COLLECTIONS.has(collection)) throw new HttpError(404, "Editable integrated GMS collection not found.");
        const mutation = domain.createGms(
          session.role,
          collection as Parameters<BackendDomain["createGms"]>[1],
          await readJson(request),
          String(request.headers["x-correlation-id"] || requestId)
        );
        return json(response, 201, { ok: true, result: mutation.result, snapshot: domain.gmsSnapshot(session.role), revision: mutation.revision, updatedAt: mutation.updatedAt });
      }
      const gmsUpdateMatch = /^\/api\/gms\/([^/]+)\/([^/]+)$/.exec(url.pathname);
      if (gmsUpdateMatch && method === "PATCH") {
        const session = sessionFor(request, database);
        const collection = decodeURIComponent(gmsUpdateMatch[1]);
        const id = decodeURIComponent(gmsUpdateMatch[2]);
        if (!MUTABLE_GMS_COLLECTIONS.has(collection)) throw new HttpError(404, "Editable integrated GMS collection not found.");
        const mutation = domain.updateGms(
          session.role,
          collection as Parameters<BackendDomain["updateGms"]>[1],
          id,
          await readJson(request),
          String(request.headers["x-correlation-id"] || requestId)
        );
        return json(response, 200, { ok: true, result: mutation.result, snapshot: domain.gmsSnapshot(session.role), revision: mutation.revision, updatedAt: mutation.updatedAt });
      }
      const gmsTransitionMatch = /^\/api\/gms\/([^/]+)\/([^/]+)\/transition$/.exec(url.pathname);
      if (gmsTransitionMatch && method === "POST") {
        const session = sessionFor(request, database);
        const collection = decodeURIComponent(gmsTransitionMatch[1]);
        const id = decodeURIComponent(gmsTransitionMatch[2]);
        if (!GMS_COLLECTIONS.has(collection)) throw new HttpError(404, "Integrated GMS collection not found.");
        const mutation = domain.transitionGms(
          session.role,
          collection as Parameters<BackendDomain["transitionGms"]>[1],
          id,
          await readJson(request),
          String(request.headers["x-correlation-id"] || requestId),
          String(request.headers["idempotency-key"] || "")
        );
        return json(response, 200, { ok: true, result: mutation.result, snapshot: domain.gmsSnapshot(session.role), revision: mutation.revision, updatedAt: mutation.updatedAt });
      }
      if (method === "GET" && url.pathname === "/api/learning/progress") {
        const session = sessionFor(request, database);
        return json(response, 200, { record: domain.learningProgress(session.role), ...database.revision() });
      }
      if (method === "PUT" && url.pathname === "/api/learning/progress") {
        const session = sessionFor(request, database);
        const mutation = domain.saveLearningProgress(session.role, await readJson(request));
        return json(response, 200, { record: mutation.result, revision: mutation.revision, updatedAt: mutation.updatedAt });
      }
      if (method === "GET" && url.pathname === "/api/account/preferences") {
        const session = sessionFor(request, database);
        return json(response, 200, { preferences: domain.accountPreferences(session.role) });
      }
      if (method === "PUT" && url.pathname === "/api/account/preferences") {
        const session = sessionFor(request, database);
        const mutation = domain.saveAccountPreferences(session.role, await readJson(request));
        return json(response, 200, { preferences: mutation.result, revision: mutation.revision, updatedAt: mutation.updatedAt });
      }
      const reportOutputMatch = /^\/api\/operations\/countryReports\/([^/]+)\/outputs\/([^/]+)\/content$/.exec(url.pathname);
      if (reportOutputMatch && method === "GET") {
        const session = sessionFor(request, database);
        const snapshot = domain.operationsSnapshot(session.role);
        const report = snapshot.countryReports.find((item) => item.id === decodeURIComponent(reportOutputMatch[1]));
        if (!report) throw new HttpError(404, "Country report output is outside the active assignment.");
        const output = report.outputVersions.find((item) => item.id === decodeURIComponent(reportOutputMatch[2]));
        if (!output) throw new HttpError(404, "Generated output version was not found.");
        const file = database.reportOutput(output.id);
        if (!file || file.reportId !== report.id) throw new HttpError(404, "The immutable generated output content is unavailable.");
        const checksum = `sha256:${createHash("sha256").update(file.content).digest("hex")}`;
        if (checksum !== output.checksum || checksum !== file.checksum || file.size !== file.content.length) {
          throw new HttpError(500, "The stored generated output failed its checksum or size verification.");
        }
        database.audit(session.role, "operations.countryReports.output.download", `${report.id}:${output.id}`, `Authorized ${output.format.toUpperCase()} output downloaded`);
        response.writeHead(200, {
          "Content-Type": file.type, "Content-Length": file.content.length,
          "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(file.name)}`
        });
        return response.end(file.content);
      }
      const documentContentMatch = /^\/api\/operations\/documents\/([^/]+)\/versions\/([^/]+)\/content$/.exec(url.pathname);
      if (documentContentMatch && method === "GET") {
        const session = sessionFor(request, database);
        const documentId = decodeURIComponent(documentContentMatch[1]);
        const versionId = decodeURIComponent(documentContentMatch[2]);
        domain.assertDocumentVersionRead(session.role, documentId, versionId);
        const file = database.file(versionId);
        if (!file || file.recordId !== documentId || !existsSync(file.path)) throw new HttpError(404, "Governed document content is unavailable for this version.");
        database.audit(session.role, "operations.documents.download", `${documentId}:${versionId}`, "Authorized governed document version downloaded");
        response.writeHead(200, {
          "Content-Type": file.type,
          "Content-Length": file.size,
          "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(file.name)}`
        });
        return pipeline(createReadStream(file.path), response);
      }
      const operationRoute = operationalPath(url.pathname);
      if (operationRoute) {
        const session = sessionFor(request, database);
        const correlationId = String(request.headers["x-correlation-id"] || requestId);
        const collection = operationRoute.collection as Parameters<BackendDomain["createOperationalRecord"]>[1];
        const snapshot = domain.operationsSnapshot(session.role);
        if (method === "POST" && operationRoute.collection === "documents" && operationRoute.id && operationRoute.action === "content") {
          const documentId = operationRoute.id;
          const expectedVersion = Number(String(request.headers["if-match"] || "").replace(/^W\/|\"/g, "").replace(/\"$/, ""));
          const fileName = decodeURIComponent(String(request.headers["x-file-name"] || "governed-document"));
          const versionLabel = decodeURIComponent(String(request.headers["x-version-label"] || "New version"));
          const reason = decodeURIComponent(String(request.headers["x-change-reason"] || "Governed document version uploaded"));
          const mimeType = String(request.headers["content-type"] || "application/octet-stream");
          const bytes = await readBody(request, config.maxFileBytes);
          if (!bytes.length) throw new HttpError(422, "The governed document file is empty.");
          const checksum = `sha256:${createHash("sha256").update(bytes).digest("hex")}`;
          const safeId = createHash("sha256").update(`${documentId}:${checksum}:${fileName}`).digest("hex");
          const filePath = path.join(config.filesDir, safeId);
          const temporaryPath = `${filePath}.${randomUUID()}.tmp`;
          mkdirSync(config.filesDir, { recursive: true });
          writeFileSync(temporaryPath, bytes, { flag: "wx" });
          try {
            const mutation = domain.performOperationalAction(session.role, collection, documentId, "versions", {
              expectedVersion, reason, fileName, versionLabel, mimeType, size: bytes.length, checksum, storageLocator: `managed://evidence/${safeId}`
            }, correlationId);
            const document = mutation.result as { versions: Array<{ id: string }> };
            const versionId = document.versions.at(-1)?.id;
            if (!versionId) throw new HttpError(500, "Document version metadata was not created.");
            renameSync(temporaryPath, filePath);
            database.putFile({ id: versionId, recordId: documentId, name: fileName, type: mimeType, size: bytes.length, path: filePath, storedBy: session.role, storedAt: new Date().toISOString() });
            return json(response, 201, { ok: true, versionId, record: document, snapshot: domain.operationsSnapshot(session.role), revision: mutation.revision, updatedAt: mutation.updatedAt });
          } catch (error) {
            rmSync(temporaryPath, { force: true });
            throw error;
          }
        }
        if (method === "GET") {
          const records = snapshot[operationRoute.collection as keyof typeof snapshot];
          if (!Array.isArray(records)) throw new HttpError(404, "Operational collection not found.");
          if (!operationRoute.id) return json(response, 200, { ...operationalListPage(records, url), revision: database.revision(), filters: Object.fromEntries(url.searchParams) });
          const record = records.find((item: { id: string }) => item.id === operationRoute.id);
          if (!record) throw new HttpError(404, "Record not found in the active assignment.");
          if (operationRoute.action === "eligibility" && operationRoute.collection === "organizations") return json(response, 200, { items: (record as { eligibility: unknown[] }).eligibility, revision: database.revision() });
          if (operationRoute.action === "members" && operationRoute.collection === "committees") return json(response, 200, { items: snapshot.memberships.filter((item) => item.committeeId === operationRoute.id), revision: database.revision() });
          if (operationRoute.action === "strategy-versions" && operationRoute.collection === "programmes") return json(response, 200, { strategy: (record as { strategy: unknown }).strategy, revision: database.revision() });
          if (operationRoute.action === "versions" && operationRoute.collection === "documents") return json(response, 200, { items: (record as { versions: unknown[] }).versions, revision: database.revision() });
          if (operationRoute.action) throw new HttpError(404, "Operational subresource not found.");
          return json(response, 200, { record, revision: database.revision() });
        }
        if (method === "POST" && !operationRoute.id) {
          if (operationRoute.collection === "auditEvents") throw new HttpError(405, "Audit events are append-only system records.");
          const mutation = domain.createOperationalRecord(session.role, collection, await readJson(request), correlationId);
          return json(response, 201, { ok: true, record: mutation.result, snapshot: domain.operationsSnapshot(session.role), revision: mutation.revision, updatedAt: mutation.updatedAt });
        }
        if (method === "PATCH" && operationRoute.id && !operationRoute.action) {
          const body = await readJson(request) as Record<string, unknown>;
          const ifMatch = Number(String(request.headers["if-match"] || "").replace(/^W\/|\"/g, "").replace(/\"$/, ""));
          if (!body.expectedVersion && Number.isInteger(ifMatch)) body.expectedVersion = ifMatch;
          const mutation = domain.updateOperationalRecord(session.role, collection, operationRoute.id, body, correlationId);
          return json(response, 200, { ok: true, record: mutation.result, snapshot: domain.operationsSnapshot(session.role), revision: mutation.revision, updatedAt: mutation.updatedAt });
        }
        if (method === "POST" && operationRoute.id && operationRoute.collection === "countryReports" && operationRoute.action === "sources") {
          const mutation = domain.syncCountryReportSources(
            session.role,
            operationRoute.id,
            await readJson(request),
            correlationId,
            String(request.headers["idempotency-key"] || "")
          );
          return json(response, 200, { ok: true, record: mutation.result, snapshot: domain.operationsSnapshot(session.role), revision: mutation.revision, updatedAt: mutation.updatedAt });
        }
        if (method === "POST" && operationRoute.id && operationRoute.collection === "countryReports" && operationRoute.action === "snapshot") {
          const mutation = domain.freezeCountryReport(session.role, operationRoute.id, await readJson(request), String(request.headers["idempotency-key"] || ""));
          return json(response, 200, { ok: true, record: mutation.result, snapshot: domain.operationsSnapshot(session.role), revision: mutation.revision, updatedAt: mutation.updatedAt });
        }
        if (method === "POST" && operationRoute.id && operationRoute.collection === "countryReports" && operationRoute.action === "outputs") {
          const body = await readJson(request) as Record<string, unknown>;
          if (!body.idempotencyKey && request.headers["idempotency-key"]) body.idempotencyKey = String(request.headers["idempotency-key"]);
          const mutation = await domain.generateCountryReportOutputs(session.role, operationRoute.id, body, correlationId);
          return json(response, 200, { ok: true, result: mutation.result, snapshot: domain.operationsSnapshot(session.role), revision: mutation.revision, updatedAt: mutation.updatedAt });
        }
        if (method === "POST" && operationRoute.id && operationRoute.action && ["open", "close", "cancel", "eligibility", "merge", "approve", "approve-configuration", "activate", "revoke", "members", "strategy-versions", "versions", "adjustments", "reopen", "clone-amendment"].includes(operationRoute.action)) {
          const mutation = domain.performOperationalAction(session.role, collection, operationRoute.id, operationRoute.action, await readJson(request), correlationId);
          return json(response, 200, { ok: true, result: mutation.result, snapshot: domain.operationsSnapshot(session.role), revision: mutation.revision, updatedAt: mutation.updatedAt });
        }
        if (method === "POST" && operationRoute.id && operationRoute.action) {
          const body = await readJson(request) as Record<string, unknown>;
          const actionStatuses: Record<string, string> = {
            endorse: "Country endorsed", return: operationRoute.collection === "countryReports" ? "Returned" : "Aggregated", validate: "CPMT validated", lock: "Locked",
            verify: "Evidence verified", authorize: "Authorized", apply: "Applied", "retry-recalculation": "Recalculation pending",
            reconcile: "Reconciled", reject: "Rejected", withdraw: "Withdrawn"
          };
          const status = String(body.status || actionStatuses[operationRoute.action] || "");
          if (!["reportingCycles", "countryReports", "corrections"].includes(operationRoute.collection)) throw new HttpError(404, "This record type has no state transition at that path.");
          const mutation = domain.transitionOperationalRecord(
            session.role,
            operationRoute.collection as "reportingCycles" | "countryReports" | "corrections",
            operationRoute.id,
            { ...body, status },
            correlationId,
            String(request.headers["idempotency-key"] || "")
          );
          return json(response, 200, { ok: true, record: mutation.result, snapshot: domain.operationsSnapshot(session.role), revision: mutation.revision, updatedAt: mutation.updatedAt });
        }
      }
      if (method === "POST" && url.pathname === "/api/workflows") {
        const session = sessionFor(request, database);
        const body = await readJson(request) as { section?: unknown; programmeId?: unknown };
        const mutation = domain.createRecord(session.role, body.section, body.programmeId);
        return json(response, 201, workflowResponse(domain, session.role, mutation, { id: (mutation.result as { id: string }).id }));
      }
      const workflowMatch = /^\/api\/workflows\/([^/]+)$/.exec(url.pathname);
      if (workflowMatch && method === "PATCH") {
        const session = sessionFor(request, database);
        const mutation = domain.updateRecord(session.role, decodeURIComponent(workflowMatch[1]), await readJson(request));
        return json(response, 200, workflowResponse(domain, session.role, mutation));
      }
      const workflowAction = /^\/api\/workflows\/([^/]+)\/(advance|attest|return|notes|convert-to-application|convert-to-grant|transition)$/.exec(url.pathname);
      if (workflowAction && method === "POST") {
        const session = sessionFor(request, database);
        const id = decodeURIComponent(workflowAction[1]);
        const body = await readJson(request) as { reason?: unknown; body?: unknown; idempotencyKey?: unknown; status?: unknown };
        const mutation = workflowAction[2] === "advance" ? domain.advanceRecord(session.role, id)
          : workflowAction[2] === "attest" ? domain.attestDecision(session.role, id, body)
          : workflowAction[2] === "return" ? domain.returnRecord(session.role, id, body.reason)
            : workflowAction[2] === "notes" ? domain.addNote(session.role, id, body.body)
              : workflowAction[2] === "transition" ? domain.transitionGrantRecord(session.role, id, body.status, body.reason)
                : workflowAction[2] === "convert-to-application" ? domain.createApplicationFromIntake(session.role, id, String(request.headers["idempotency-key"] || body.idempotencyKey || ""))
                  : domain.createGrantFromDecision(session.role, id, String(request.headers["idempotency-key"] || body.idempotencyKey || ""));
        return json(response, 200, workflowResponse(domain, session.role, mutation));
      }

      const fileMatch = /^\/api\/workflows\/([^/]+)\/files(?:\/([^/]+))?$/.exec(url.pathname);
      if (fileMatch && method === "POST" && !fileMatch[2]) {
        const session = sessionFor(request, database);
        const recordId = decodeURIComponent(fileMatch[1]);
        const filename = decodeURIComponent(String(request.headers["x-file-name"] || "evidence-file"));
        const fileId = String(request.headers["x-file-id"] || `${recordId}-${Date.now()}`);
        const type = String(request.headers["content-type"] || "application/octet-stream");
        const body = await readBody(request, config.maxFileBytes);
        if (!body.length) throw new HttpError(422, "The evidence file is empty.");
        domain.assertFileWrite(session.role, recordId);
        const existing = database.file(fileId);
        if (existing && existing.recordId !== recordId) throw new HttpError(409, "This evidence file identifier belongs to another record.");
        const safeId = createHash("sha256").update(fileId).digest("hex");
        const filePath = path.join(config.filesDir, safeId);
        const temporaryPath = `${filePath}.${randomUUID()}.tmp`;
        mkdirSync(config.filesDir, { recursive: true });
        writeFileSync(temporaryPath, body, { flag: "wx" });
        const storedAt = new Date().toISOString();
        const attachment: WorkflowAttachment = { id: fileId, name: filename, size: body.length, type, storedAt, storedBy: session.role as WorkflowAttachment["storedBy"] };
        try {
          const mutation = domain.addAttachment(session.role, recordId, attachment);
          renameSync(temporaryPath, filePath);
          database.putFile({ ...attachment, recordId, path: filePath });
          return json(response, 201, workflowResponse(domain, session.role, mutation, { attachment }));
        } catch (error) {
          rmSync(temporaryPath, { force: true });
          throw error;
        }
      }
      if (fileMatch && fileMatch[2] && method === "GET") {
        const session = sessionFor(request, database);
        const recordId = decodeURIComponent(fileMatch[1]);
        const fileId = decodeURIComponent(fileMatch[2]);
        domain.assertFileRead(session.role, recordId, fileId);
        const file = database.file(fileId);
        if (!file || file.recordId !== recordId || !existsSync(file.path)) throw new HttpError(404, "Evidence file content is unavailable.");
        response.writeHead(200, {
          "Content-Type": file.type, "Content-Length": file.size,
          "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(file.name)}`
        });
        return pipeline(createReadStream(file.path), response);
      }
      if (fileMatch && fileMatch[2] && method === "DELETE") {
        const session = sessionFor(request, database);
        const recordId = decodeURIComponent(fileMatch[1]);
        const fileId = decodeURIComponent(fileMatch[2]);
        const file = database.file(fileId);
        const mutation = domain.removeAttachment(session.role, recordId, fileId);
        if (file) rmSync(file.path, { force: true });
        database.deleteFile(fileId);
        return json(response, 200, workflowResponse(domain, session.role, mutation));
      }

      if (method === "POST" && url.pathname === "/api/support/cases") {
        const session = sessionFor(request, database);
        const mutation = domain.createSupport(session.role, await readJson(request));
        return json(response, 201, workflowResponse(domain, session.role, mutation, { id: (mutation.result as { id: string }).id }));
      }
      const supportMatch = /^\/api\/support\/cases\/([^/]+)$/.exec(url.pathname);
      if (supportMatch && method === "PATCH") {
        const session = sessionFor(request, database);
        const mutation = domain.updateSupport(session.role, decodeURIComponent(supportMatch[1]), await readJson(request));
        return json(response, 200, workflowResponse(domain, session.role, mutation));
      }
      if (method === "PUT" && url.pathname === "/api/preferences") {
        const session = sessionFor(request, database);
        const mutation = domain.savePreferences(session.role, await readJson(request));
        return json(response, 200, workflowResponse(domain, session.role, mutation));
      }
      if (method === "GET" && url.pathname === "/api/saved") {
        const session = sessionFor(request, database);
        return json(response, 200, { items: domain.savedItems(session.role) });
      }
      if (method === "POST" && url.pathname === "/api/saved/toggle") {
        const session = sessionFor(request, database);
        const body = await readJson(request) as { id?: unknown };
        const mutation = domain.toggleSaved(session.role, body.id);
        return json(response, 200, { items: mutation.result, revision: mutation.revision, updatedAt: mutation.updatedAt });
      }
      if (method === "GET" && url.pathname === "/api/assistant/history") {
        const session = sessionFor(request, database);
        const scope = url.searchParams.get("scope") || `workspace:${session.role}`;
        return json(response, 200, { snapshot: domain.assistantSnapshot(session.role, scope) });
      }
      if (method === "PUT" && url.pathname === "/api/assistant/history") {
        const session = sessionFor(request, database);
        const scope = url.searchParams.get("scope") || `workspace:${session.role}`;
        const mutation = domain.saveAssistantSnapshot(session.role, scope, await readJson(request));
        return json(response, 200, { snapshot: mutation.result, revision: mutation.revision, updatedAt: mutation.updatedAt });
      }

      if (method === "POST" && url.pathname === "/api/public/support") {
        const body = await readJson(request) as Record<string, unknown>;
        const item = {
          id: `SGP-${new Date().toISOString().slice(0, 10).replaceAll("-", "")}-${randomUUID().slice(0, 6).toUpperCase()}`,
          name: String(body.name || "").trim(), email: String(body.email || "").trim(),
          requestType: String(body.requestType || body.category || "General support").trim(),
          description: String(body.description || "").trim(), status: "Open", createdAt: new Date().toISOString()
        };
        if (!item.name || !/^\S+@\S+\.\S+$/.test(item.email) || !item.description) throw new HttpError(422, "Name, a valid email address and description are required.");
        database.addPublicSupport(item);
        database.audit("public", "support.public.create", item.id, `Public ${item.requestType} request opened`);
        return json(response, 201, { request: item });
      }
      if (method === "GET" && url.pathname === "/api/public/support") {
        const email = url.searchParams.get("email") || "";
        if (!email) throw new HttpError(422, "Email is required to retrieve requests from this browser.");
        return json(response, 200, { requests: database.publicSupport(email) });
      }

      if (method === "GET" && url.pathname === "/api/content/archive") return json(response, 200, content.archivePayload());
      if (method === "GET" && url.pathname === "/api/content/editorial") return json(response, 200, content.editorialPayload());
      if (method === "GET" && url.pathname === "/api/content/projects") return json(response, 200, content.projectsPayload());
      if (method === "GET" && url.pathname === "/api/content/provenance") return json(response, 200, content.provenancePayload());
      if (method === "GET" && url.pathname === "/api/content/open-grants") return json(response, 200, content.grantsPayload());

      if (method === "GET" && url.pathname === "/api/sgp-ai/status") {
        const source = sourceFromQuery(url);
        requireAssistantSourceAccess(request, database, source);
        if (config.aiBackendBase && config.aiBackendKey) {
          return proxyAssistantRequest(response, config, "status", url);
        }
        const stats = content.stats();
        const documentCount = source === "innovation_library" ? stats.archiveRecords
          : source === "projects" ? stats.projects : stats.archiveRecords + stats.projects;
        return json(response, 200, { corpus_ready: documentCount > 0, document_count: documentCount, data_source: source, mode: "local-retrieval" });
      }
      if (method === "GET" && url.pathname === "/api/sgp-ai/relevance-map") {
        const query = url.searchParams.get("query") || "";
        const source = sourceFromQuery(url);
        requireAssistantSourceAccess(request, database, source);
        if (config.aiBackendBase && config.aiBackendKey) {
          return proxyAssistantRequest(response, config, "relevance-map", url);
        }
        return json(response, 200, { data_source: source, documents: content.assistantSearch(query, source, 20) });
      }
      if (method === "POST" && url.pathname === "/api/sgp-ai/model") {
        const source = sourceFromQuery(url);
        requireAssistantSourceAccess(request, database, source);
        const requestBody = await readJson(request);
        const query = queryFromAssistantBody(requestBody);
        if (query.length < 2) throw new HttpError(422, "Enter a question with at least two characters.");
        if (config.aiBackendBase && config.aiBackendKey) {
          return proxyAssistantRequest(response, config, "model", url, requestBody);
        }
        const result = content.answer(query, source);
        response.writeHead(200, { "Content-Type": "application/x-ndjson; charset=utf-8", "Transfer-Encoding": "chunked" });
        const chunks = result.text.match(/.{1,180}(?:\s|$)/g) || [result.text];
        for (const chunk of chunks) response.write(`${JSON.stringify({ content: chunk })}\n`);
        response.write(`${JSON.stringify({ documents: result.documents, ideas: result.ideas })}\n`);
        return response.end();
      }

      if (url.pathname.startsWith("/api/v1/")) {
        const context = partnerContext(request, database);
        if (method === "GET" && url.pathname === "/api/v1/resources/search") {
          const items = content.searchResources(url.searchParams.get("q") || "", positiveInteger(url.searchParams.get("limit"), 20, 100));
          return json(response, 200, { tier: context.tier, total: items.length, items });
        }
        if (method === "POST" && url.pathname === "/api/v1/documents/search") {
          const body = await readJson(request) as { query?: unknown; limit?: unknown };
          const items = content.searchResources(String(body.query || ""), positiveInteger(String(body.limit || 20), 20, 100));
          return json(response, 200, { tier: context.tier, sanitized: true, total: items.length, items });
        }
        if (method === "GET" && url.pathname === "/api/v1/projects") {
          const result = content.searchProjects(url.searchParams.get("q") || "", positiveInteger(url.searchParams.get("limit"), 20, 100), positiveInteger(url.searchParams.get("offset"), 0, 100000));
          return json(response, 200, { tier: context.tier, ...result });
        }
        if (method === "POST" && url.pathname === "/api/v1/assistant/query") {
          const body = await readJson(request) as { query?: unknown; source?: unknown };
          const query = String(body.query || "").trim();
          if (query.length < 2) throw new HttpError(422, "Query is required.");
          return json(response, 200, { tier: context.tier, ...content.answer(query, String(body.source || "all")) });
        }
        if (method === "POST" && url.pathname === "/api/v1/embed/sessions") {
          return json(response, 201, { sessionId: randomUUID(), tier: context.tier, expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(), allowedOrigins: [String(request.headers.origin || "local")] });
        }
        if (method === "GET" && url.pathname === "/api/v1/datasets") return json(response, 200, { tier: context.tier, datasets: [content.stats(), database.revision()] });
      }

      if (url.pathname.startsWith("/api/admin")) {
        const session = sessionFor(request, database);
        requireAccessLevel(session.role, 6);
        if (method === "GET" && url.pathname === "/api/admin/overview") {
          const state = database.state();
          const operations = state.operations;
          return json(response, 200, {
            role: session.role, accessLevel: ROLE_ACCESS_LEVELS[session.role], revision: database.revision(),
            records: state.records.length, supportCases: state.supportCases.length, publicSupport: database.publicSupport().length,
            files: database.fileStats(), sessions: database.sessionCount(), content: content.stats(), recentActivity: database.recentAudit(12),
            operations: {
              programmes: operations.programmes.length,
              reportingCycles: operations.reportingCycles.length,
              countryReports: operations.countryReports.length,
              organizations: operations.organizations.length,
              people: operations.people.length,
              activeAppointments: operations.appointments.filter((item) => item.status === "Active" && item.approved).length,
              committees: operations.committees.length,
              activeMemberships: operations.memberships.filter((item) => item.status === "Active").length,
              openCorrections: operations.corrections.filter((item) => !["Reconciled", "Rejected"].includes(item.status)).length,
              documents: operations.documents.length,
              documentVersions: operations.documents.reduce((total, item) => total + item.versions.length, 0)
            }
          });
        }
        if (method === "GET" && url.pathname === "/api/admin/audit") return json(response, 200, { events: database.recentAudit(positiveInteger(url.searchParams.get("limit"), 50, 500)) });
        if (method === "GET" && url.pathname === "/api/admin/diagnostics") {
          const state = database.state();
          const operations = state.operations;
          const revision = database.revision();
          const fileStats = database.fileStats();
          const contentStats = content.stats();
          const preparedCount = contentStats.projects + contentStats.archiveRecords;
          return json(response, 200, {
            checkedAt: new Date().toISOString(), uptimeSeconds: Math.floor((Date.now() - startedAt) / 1000), revision,
            activeSessions: database.sessionCount(),
            activeAppointments: operations.appointments.filter((item) => item.status === "Active" && item.approved).length,
            activeMemberships: operations.memberships.filter((item) => item.status === "Active").length,
            services: [
              { id: "local-database", label: "Local database", status: "healthy", value: `Revision ${revision.revision}`, detail: `Updated ${revision.updatedAt}` },
              { id: "managed-evidence", label: "Managed evidence storage", status: "healthy", value: `${fileStats.count} files`, detail: `${fileStats.bytes} bytes retained` },
              { id: "prepared-content", label: "Prepared content", status: preparedCount > 0 ? "healthy" : "attention", value: `${preparedCount} records`, detail: `${contentStats.projects} projects and ${contentStats.archiveRecords} archive records` },
              { id: "local-retrieval", label: "Local retrieval", status: preparedCount > 0 ? "healthy" : "attention", value: "Local mode", detail: "Reads the prepared project and archive indexes" }
            ]
          });
        }
      }

      throw new HttpError(404, "API route not found.");
    } catch (error) {
      const status = error instanceof HttpError ? error.status : 500;
      if (status >= 500) console.error(error);
      return json(response, status, {
        error: error instanceof Error ? error.message : "Unexpected backend error.",
        details: error instanceof HttpError ? error.details : undefined,
        requestId
      });
    }
  });

  return { server, database, domain, content };
}
