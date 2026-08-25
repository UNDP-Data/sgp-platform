import {
  ArrowRight, CalendarDays, Database, FileCheck2, FileText, RefreshCw, ServerCog, ShieldCheck, TriangleAlert, Users
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import type { PrivilegedRole } from "../auth/roles";
import { AppLink } from "../components/AppLink";
import { Empty, Loading } from "../components/PagePrimitives";
import { backendRequest } from "../services/backend";
import type { AdminConfig } from "./adminConfig";

type AuditEvent = { actorRole: string; action: string; target: string; summary: string; at: string };

type AdminOverviewPayload = {
  records: number;
  files: { count: number; bytes: number };
  sessions: number;
  content: { projects: number; archiveRecords: number };
  operations: {
    programmes: number;
    reportingCycles: number;
    countryReports: number;
    organizations: number;
    people: number;
    activeAppointments: number;
    committees: number;
    activeMemberships: number;
    openCorrections: number;
    documents: number;
    documentVersions: number;
  };
  recentActivity: AuditEvent[];
};

type DiagnosticService = {
  id: string;
  label: string;
  status: "healthy" | "attention";
  value: string;
  detail: string;
};

type AdminDiagnosticsPayload = {
  checkedAt: string;
  uptimeSeconds: number;
  revision: { revision: number; updatedAt: string };
  activeSessions: number;
  activeAppointments: number;
  activeMemberships: number;
  services: DiagnosticService[];
};

type LoadState = "loading" | "ready" | "offline" | "error";

function formatDateTime(value?: string) {
  if (!value) return "Not yet recorded";
  const timestamp = new Date(value);
  if (Number.isNaN(timestamp.getTime())) return value;
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(timestamp);
}

function errorMessage(error: unknown, fallback: string) {
  return error instanceof Error && error.message ? error.message : fallback;
}

function useAdminEndpoint<T>(role: PrivilegedRole, path: string, fallback: string) {
  const [payload, setPayload] = useState<T | null>(null);
  const [state, setState] = useState<LoadState>("loading");
  const [error, setError] = useState("");
  const refresh = useCallback(async () => {
    setState("loading");
    setError("");
    try {
      const next = await backendRequest<T>(role, path);
      if (!next) { setState("offline"); return; }
      setPayload(next);
      setState("ready");
    } catch (reason) {
      setError(errorMessage(reason, fallback));
      setState("error");
    }
  }, [fallback, path, role]);
  useEffect(() => { void refresh(); }, [refresh]);
  return { payload, state, error, refresh };
}

function LoadNotice({ state, error, loadingLabel }: { state: LoadState; error: string; loadingLabel: string }) {
  if (state === "loading") return <Loading label={loadingLabel} />;
  if (state === "offline") return <div className="admin-inline-message admin-inline-message--warning" role="status"><TriangleAlert aria-hidden="true" /><p>The temporary backend is offline. No live administration data is shown.</p></div>;
  if (state === "error") return <div className="admin-inline-message admin-inline-message--error" role="alert"><TriangleAlert aria-hidden="true" /><p>{error}</p></div>;
  return null;
}

function AdminBoundary({ config }: { config: AdminConfig }) {
  return <div className="boundary-callout"><ShieldCheck aria-hidden="true" /><div><strong>{config.boundaryTitle}</strong><p>{config.boundaryBody}</p></div></div>;
}

function AdminAuditTrail({ role, limit = 50 }: { role: PrivilegedRole; limit?: number }) {
  const endpoint = useAdminEndpoint<{ events: AuditEvent[] }>(role, `/admin/audit?limit=${limit}`, "Administrative history could not be loaded.");
  return <section className="workflow-panel admin-recent-activity" aria-labelledby="admin-audit-heading">
    <div className="workflow-panel-head"><div><FileText aria-hidden="true" /><span><h3 id="admin-audit-heading">Retained administrative audit</h3><p>Actual backend and governed-domain events are shown as recorded. This view does not create a second review decision.</p></span></div><button type="button" className="button button--secondary" onClick={() => void endpoint.refresh()} disabled={endpoint.state === "loading"}><RefreshCw aria-hidden="true" /> Refresh audit</button></div>
    {!endpoint.payload && <LoadNotice state={endpoint.state} error={endpoint.error} loadingLabel="Loading administrative audit" />}
    {endpoint.payload?.events.length ? <ol className="workflow-history">{endpoint.payload.events.map((event, index) => <li key={`${event.at}-${event.target}-${index}`}><i /><span><strong>{event.summary}</strong><small>{event.actorRole} · {event.action} · {event.target} · {formatDateTime(event.at)}</small></span></li>)}</ol> : endpoint.state === "ready" ? <Empty title="No retained events" body="Administrative and governed-domain activity will appear here after an actual persisted action." /> : null}
  </section>;
}

export function AdminOverviewWorkspace({ role, config }: { role: PrivilegedRole; config: AdminConfig }) {
  const endpoint = useAdminEndpoint<AdminOverviewPayload>(role, "/admin/overview", "Administration status could not be loaded.");
  const metrics = endpoint.payload ? [
    { label: "Workflow records", value: endpoint.payload.records.toLocaleString() },
    { label: "Prepared projects", value: endpoint.payload.content.projects.toLocaleString() },
    { label: "Reporting cycles", value: endpoint.payload.operations.reportingCycles.toLocaleString() },
    { label: "Open corrections", value: endpoint.payload.operations.openCorrections.toLocaleString() },
    { label: "Governed file versions", value: endpoint.payload.operations.documentVersions.toLocaleString() },
    { label: "Active sessions", value: endpoint.payload.sessions.toLocaleString() }
  ] : [];

  return <>
    <div className="admin-refresh-row"><span>{endpoint.state === "ready" ? "Live administration status" : "Administration status unavailable"}</span><button type="button" className="button button--secondary" onClick={() => void endpoint.refresh()} disabled={endpoint.state === "loading"}><RefreshCw aria-hidden="true" /> Refresh status</button></div>
    {!endpoint.payload && <LoadNotice state={endpoint.state} error={endpoint.error} loadingLabel="Loading administration status" />}
    {metrics.length > 0 && <section className="admin-status" aria-label="Administration status">{metrics.map((metric) => <div key={metric.label}><span>{metric.label}</span><strong>{metric.value}</strong></div>)}</section>}
    <div className="admin-dashboard-grid">{config.overviewPanels.map((panel) => <article key={panel.title}><h2>{panel.title}</h2><p>{panel.body}</p><AppLink href={`${config.basePath}/${panel.section}`}>{panel.action} <ArrowRight aria-hidden="true" /></AppLink></article>)}</div>
    {endpoint.payload?.recentActivity.length ? <section className="workflow-panel admin-recent-activity"><div className="workflow-panel-head"><div><FileText aria-hidden="true" /><span><h3>Recent administrative activity</h3><p>The newest actual backend and governed-domain audit events.</p></span></div></div><ol className="workflow-history">{endpoint.payload.recentActivity.slice(0, 6).map((event, index) => <li key={`${event.at}-${event.target}-${index}`}><i /><span><strong>{event.summary}</strong><small>{event.actorRole} · {formatDateTime(event.at)}</small></span></li>)}</ol></section> : null}
    <AdminBoundary config={config} />
  </>;
}

export function AdminDataWorkspace({ role, config }: { role: PrivilegedRole; config: AdminConfig }) {
  const endpoint = useAdminEndpoint<AdminOverviewPayload>(role, "/admin/overview", "Governed data status could not be loaded.");
  const operations = endpoint.payload?.operations;
  return <>
    <div className="operational-workflow operations-directory admin-data-directory" data-operations-page="governed-admin-hub">
      <div className="workspace-section-head"><div><h2>Governed data administration</h2><p>Open the canonical record workspace for every actual change. This hub does not maintain a duplicate queue or approval state.</p></div><button type="button" className="button button--secondary" onClick={() => void endpoint.refresh()} disabled={endpoint.state === "loading"}><RefreshCw aria-hidden="true" /> Refresh counts</button></div>
      {!endpoint.payload && <LoadNotice state={endpoint.state} error={endpoint.error} loadingLabel="Loading governed data counts" />}
      {operations && <section className="admin-status" aria-label="Governed data status"><div><span>Programmes</span><strong>{operations.programmes}</strong></div><div><span>Organizations</span><strong>{operations.organizations}</strong></div><div><span>Document versions</span><strong>{operations.documentVersions}</strong></div><div><span>Open corrections</span><strong>{operations.openCorrections}</strong></div></section>}
      <div className="operations-card-grid">
        <AppLink href="/workspace/programmes"><CalendarDays /><strong>Country programmes and documents</strong><small>Maintain canonical programme periods, readiness, strategy versions, templates and precisely linked document versions.</small></AppLink>
        <AppLink href="/workspace/people"><Users /><strong>People and appointments</strong><small>Review real appointment evidence, activate bounded authority and revoke invalid or expired appointments.</small></AppLink>
        <AppLink href="/workspace/committees"><Users /><strong>Committees and memberships</strong><small>Maintain effective rosters, terms, declarations and independent membership activation.</small></AppLink>
        <AppLink href="/platform-admin/data/organizations"><Database /><strong>Organization quality and duplicates</strong><small>Review canonical identity, relationships, duplicate candidates and reversible merge manifests.</small></AppLink>
        <AppLink href="/platform-admin/data/corrections"><ShieldCheck /><strong>Corrections and downstream impact</strong><small>Inspect evidence, approvals, atomic application and reconciliation for protected-field cases.</small></AppLink>
        <AppLink href="/platform-admin/reporting-cycles"><FileCheck2 /><strong>Reporting cycles and locked reports</strong><small>Manage cycle configuration, country-report governance and immutable output history.</small></AppLink>
      </div>
    </div>
    <AdminAuditTrail role={role} limit={30} />
    <AdminBoundary config={config} />
  </>;
}

export function AdminAccessWorkspace({ role, config }: { role: PrivilegedRole; config: AdminConfig }) {
  const endpoint = useAdminEndpoint<AdminDiagnosticsPayload>(role, "/admin/diagnostics", "Access diagnostics could not be loaded.");
  return <>
    <section className="admin-diagnostics" aria-labelledby="access-diagnostics-heading">
      <div className="workspace-section-head"><div><h2 id="access-diagnostics-heading">Access boundary</h2><p>Authority is governed through effective appointments and committee memberships. Temporary local sessions are diagnostic only; this build does not claim an enterprise invitation, MFA or identity-management service.</p></div><button type="button" className="button button--secondary" onClick={() => void endpoint.refresh()} disabled={endpoint.state === "loading"}><RefreshCw aria-hidden="true" /> Refresh access status</button></div>
      {!endpoint.payload && <LoadNotice state={endpoint.state} error={endpoint.error} loadingLabel="Loading access diagnostics" />}
      {endpoint.payload && <section className="admin-status" aria-label="Access diagnostics"><div><span>Active appointments</span><strong>{endpoint.payload.activeAppointments}</strong></div><div><span>Active memberships</span><strong>{endpoint.payload.activeMemberships}</strong></div><div><span>Temporary local sessions</span><strong>{endpoint.payload.activeSessions}</strong></div></section>}
      <div className="operations-card-grid"><AppLink href="/workspace/people"><Users /><strong>People and appointments</strong><small>Create and govern the appointment records that confer bounded operational authority.</small></AppLink><AppLink href="/workspace/committees"><ShieldCheck /><strong>Committees and memberships</strong><small>Maintain effective membership, terms, conflicts and quorum evidence.</small></AppLink></div>
    </section>
    <AdminAuditTrail role={role} />
    <AdminBoundary config={config} />
  </>;
}

export function AdminOperationsWorkspace({ role, config }: { role: PrivilegedRole; config: AdminConfig }) {
  const endpoint = useAdminEndpoint<AdminDiagnosticsPayload>(role, "/admin/diagnostics", "System diagnostics could not be loaded.");
  return <>
    <section className="admin-diagnostics" aria-labelledby="service-diagnostics-heading">
      <div className="workspace-section-head"><div><h2 id="service-diagnostics-heading">Service diagnostics</h2><p>These read-only checks report the local services that actually exist. Incident, job, release and deployment controls are not represented without a connected authoritative system.</p></div><button type="button" className="button button--secondary" onClick={() => void endpoint.refresh()} disabled={endpoint.state === "loading"}><RefreshCw aria-hidden="true" /> Refresh diagnostics</button></div>
      {!endpoint.payload && <LoadNotice state={endpoint.state} error={endpoint.error} loadingLabel="Loading service diagnostics" />}
      {endpoint.payload && <><div className="admin-refresh-row"><span>Checked {formatDateTime(endpoint.payload.checkedAt)} · revision {endpoint.payload.revision.revision} · uptime {endpoint.payload.uptimeSeconds.toLocaleString()} seconds</span></div><div className="admin-diagnostic-grid">{endpoint.payload.services.map((service) => <article key={service.id}><ServerCog aria-hidden="true" /><span><strong>{service.label}</strong><small>{service.value} · {service.detail}</small></span><span className={`badge admin-health admin-health--${service.status}`}>{service.status}</span></article>)}</div></>}
    </section>
    <AdminAuditTrail role={role} />
    <AdminBoundary config={config} />
  </>;
}
