import { ArrowRight, BookOpen, CheckCircle2, FileText, LayoutDashboard, Sparkles } from "lucide-react";
import { lazy, Suspense, type CSSProperties, type ReactNode, useMemo, useState } from "react";
import {
  AdminAccessWorkspace, AdminDataWorkspace, AdminOperationsWorkspace, AdminOverviewWorkspace
} from "./admin/AdminControlWorkspace";
import { adminConfigForRole, resolveAdminRoute } from "./admin/adminConfig";
import { isPrivilegedRole, type Role } from "./auth/roles";
import { AppLink } from "./components/AppLink";
import { Empty, Loading, PageHero } from "./components/PagePrimitives";
import { navigationHrefIsActive, SignedInNavigation } from "./components/SignedInNavigation";
import { useAssistant } from "./contexts/AssistantContext";
import { GmsWorkspace } from "./gms/GmsWorkspace";
import { isGmsWorkspaceSection } from "./gms/gmsRegistry";
import { useGmsStore } from "./gms/gmsStore";
import {
  AmrWorkspace, CommitteeDirectory, CorrectionWorkspace, CountryProgrammeWorkspace, OrganizationDirectory,
  PeopleDirectory, ReportingCycleAdminWorkspace
} from "./operations/OperationsWorkspace";
import { useOperationalStore } from "./operations/operationalStore";
import sitemap from "./runtime-sitemap.json";
import { findRoute } from "./routing";
import { WorkspaceInfoButton } from "./workspace/WorkspaceInfoButton";
import { AccountProfileWorkspace, ProfileWorkspace, SupportWorkspace, WorkflowRoute } from "./workspace/OperationalWorkflow";
import { roleAreaPresentation } from "./workspace/roleAreaPresentation";
import { WORKFLOW_DEFINITIONS, type WorkflowSection } from "./workspace/workflowDefinitions";
import { projectWorkspaceActions } from "./workspace/workspaceActionProjection";
import { operationalRole, useWorkflowStore } from "./workspace/workflowStore";
import { workflowCodeForRoute } from "./workspace/workflowRouteRegistry";
import {
  WORKSPACE_DESTINATION_IDS, workspaceConfigForRole, workspaceHeroIntro,
  type WorkspaceConfig, type WorkspaceDestinationId
} from "./workspace/workspaceConfig";

const LearningWorkspace = lazy(() => import("./workspace/LearningWorkspace").then((module) => ({ default: module.LearningWorkspace })));
const IndicatorAuditWorkspace = lazy(() => import("./workspace/IndicatorAuditWorkspace").then((module) => ({ default: module.IndicatorAuditWorkspace })));

function SignedInNotFoundPage() {
  return <><PageHero eyebrow="404" title="Page not found" intro="The requested route is not available in this MVP." compact /><div className="content-width"><AppLink href="/" className="button button--primary">Return home</AppLink></div></>;
}

function WorkspaceDirectory({ workspace }: { workspace: WorkspaceConfig }) {
  const groupLabels = { work: "Work", access: "Administration", account: "Account" };
  const destinations = workspace.nav.filter((item) => item.href !== workspace.homeHref);
  return <div className="workspace-directory-grid">
    {destinations.map((item) => <AppLink href={item.href} key={item.id}>
      <span className="badge">{groupLabels[item.group]}</span>
      <h3>{item.label}</h3>
      <p>{item.description}</p>
      <strong>Open page <ArrowRight /></strong>
    </AppLink>)}
  </div>;
}

export function SignedInHomeDashboard({ role, savedCount }: { role: Exclude<Role, "public">; savedCount: number }) {
  const workspace = workspaceConfigForRole(role);
  const roleArea = roleAreaPresentation(role);
  const roleAreaStyle = { "--role-accent": roleArea.accent } as CSSProperties;
  const operatingRole = operationalRole(role);
  const allRecords = useWorkflowStore((state) => state.records);
  const allSupportCases = useWorkflowStore((state) => state.supportCases);
  const operations = useOperationalStore();
  const gms = useGmsStore();
  const workItems = useMemo(() => projectWorkspaceActions({ role, workflowRecords: allRecords, supportCases: allSupportCases, operations, gms }), [allRecords, allSupportCases, gms, operations, role]);
  const actions = useMemo(() => workItems.filter((item) => item.actionable), [workItems]);
  const adminDestinations = workspace.nav.filter((item) => item.group === "access" && item.href !== workspace.homeHref);
  const workDestinations = workspace.nav.filter((item) => item.group === "work" && item.href !== workspace.homeHref);
  const primaryRecord = operatingRole ? actions[0] || workItems[0] : undefined;
  const primaryDestination = operatingRole ? workDestinations[0] : adminDestinations[0];
  const secondaryDestination = (operatingRole ? workDestinations : adminDestinations)[1] || primaryDestination;
  const hasPriorities = operatingRole ? actions.length > 0 : adminDestinations.length > 0;

  return <section className={`user-dashboard-band role-area role-area--l${roleArea.level}`} style={roleAreaStyle} data-access-level={`L${roleArea.level}`} data-role={role}>
    <div className="content-width">
      <header className="user-dashboard-head"><div><p className="eyebrow">{workspace.label}</p><h2>Welcome back</h2><p>{workspace.intro}</p></div><AppLink href={workspace.homeHref} className="button button--secondary">Open workspace <ArrowRight size={16} /></AppLink></header>
      <div className="user-dashboard-grid">
        <section className="active-work">
          <div className="section-heading"><div><span>Current access</span><h3>{primaryRecord?.title || primaryDestination?.label || workspace.label}</h3></div><strong>{primaryRecord?.status || "Role scoped"}</strong></div>
          <AppLink className="active-work-row" href={primaryRecord?.href || primaryDestination?.href || workspace.homeHref}><FileText /><span><strong>{primaryRecord ? primaryRecord.title : primaryDestination?.label || "Open workspace"}</strong><small>{primaryRecord ? `${primaryRecord.summary} · ${primaryRecord.source} record` : primaryDestination?.description || workspace.intro}</small></span><span className="badge badge--status">{primaryRecord?.actionable ? "Action" : "Open"}</span><ArrowRight /></AppLink>
          <div className="active-work-empty"><CheckCircle2 /><span><strong>{secondaryDestination?.label || "Assignment scope"}</strong><small>{secondaryDestination?.description || "Only pages authorized for this account are available."}</small></span></div>
        </section>
        <section className="priority-queue">
          <div className="section-heading"><div><span>{operatingRole ? "Priority queue" : "Core administration"}</span><h3>{operatingRole ? `${actions.length} current ${actions.length === 1 ? "action" : "actions"}` : `${adminDestinations.length} governed areas`}</h3></div></div>
          {hasPriorities ? operatingRole
            ? actions.slice(0, 4).map((record) => <AppLink href={record.href} key={record.key}><span><strong>{record.title}</strong><small>{record.status} · {record.summary}</small></span><ArrowRight /></AppLink>)
            : adminDestinations.map((destination) => <AppLink href={destination.href} key={destination.id}><span><strong>{destination.label}</strong><small>{destination.description}</small></span><ArrowRight /></AppLink>)
            : <div className="active-work-empty"><CheckCircle2 /><span><strong>No current-stage actions</strong><small>Read-only context and completed records remain available in the workspace.</small></span></div>}
        </section>
        <aside className="workspace-glance"><h3>At a glance</h3><AppLink href={workspace.homeHref}><LayoutDashboard /><span><strong>{operatingRole ? workItems.length : adminDestinations.length}</strong><small>{operatingRole ? "Assigned work items" : "Core administration areas"}</small></span></AppLink><AppLink href="/knowledge/saved"><BookOpen /><span><strong>{savedCount}</strong><small>Saved knowledge items</small></span></AppLink></aside>
      </div>
    </div>
  </section>;
}

export function SignedInWorkspacePage({ path, role, saved }: { path: string; role: Role; saved: string[] }) {
  const section = path.split("/")[2] || "overview";
  const recordId = path.split("/")[3];
  const assistant = useAssistant();
  const [savedTab, setSavedTab] = useState<"items" | "ai">(() => (
    new URLSearchParams(window.location.search).get("tab") === "ai-history" ? "ai" : "items"
  ));
  const workspace = workspaceConfigForRole(role);
  const isDetail = path.split("/").length > 3;
  const activeNavItem = workspace.nav.find((item) => navigationHrefIsActive(item.href, path));
  const routeTitle = findRoute(sitemap.routes, path)?.title;
  const title = section === "overview" ? "Overview" : isDetail ? routeTitle || activeNavItem?.label || section.replace(/-/g, " ") : activeNavItem?.label || routeTitle || section.replace(/-/g, " ");
  const operatingRole = operationalRole(role);
  const allRoleRecords = useWorkflowStore((state) => state.records);
  const allSupportCases = useWorkflowStore((state) => state.supportCases);
  const operations = useOperationalStore();
  const gms = useGmsStore();
  const workItems = useMemo(() => role === "public" ? [] : projectWorkspaceActions({ role, workflowRecords: allRoleRecords, supportCases: allSupportCases, operations, gms }), [allRoleRecords, allSupportCases, gms, operations, role]);
  const supportCases = useMemo(() => operatingRole ? allSupportCases.filter((item) => item.requesterRole === operatingRole) : [], [allSupportCases, operatingRole]);
  const intro = workspaceHeroIntro(
    workspace.intro,
    section === "overview" ? undefined : activeNavItem?.description || workspace.intro
  );
  const definition = WORKFLOW_DEFINITIONS[section as WorkflowSection];
  let content: ReactNode;
  if (section === "organizations") content = <OrganizationDirectory role={role} organizationId={isDetail ? recordId : undefined} />;
  else if (section === "people") content = <PeopleDirectory role={role} personId={isDetail ? recordId : undefined} />;
  else if (section === "committees") content = <CommitteeDirectory role={role} committeeId={isDetail ? recordId : undefined} />;
  else if (section === "programmes") content = <CountryProgrammeWorkspace role={role} programmeId={isDetail ? recordId : undefined} />;
  else if (section === "amr") content = <AmrWorkspace role={role} reportId={isDetail ? recordId : undefined} />;
  else if (section === "corrections") content = <CorrectionWorkspace role={role} correctionId={isDetail ? recordId : undefined} />;
  else if (isGmsWorkspaceSection(section)) content = <GmsWorkspace role={role} section={section} recordId={isDetail ? recordId : undefined} />;
  else if (section === "results" && recordId === "audit") content = <Suspense fallback={<Loading label="Loading indicator audit" />}><IndicatorAuditWorkspace role={role} /></Suspense>;
  else if (definition) content = <WorkflowRoute section={section as WorkflowSection} recordId={isDetail ? recordId : undefined} role={role} pageLabel={activeNavItem?.label} pageDescription={activeNavItem?.description} />;
  else if (section === "support" && operatingRole) content = <SupportWorkspace role={operatingRole} requestId={isDetail ? recordId : undefined} />;
  else if (section === "learning") content = <Suspense fallback={<Loading label="Loading learning courses" />}><LearningWorkspace key={role} role={role} /></Suspense>;
  else if (section === "saved") content = <><div className="workspace-section-head"><h2>Saved and AI History</h2><p>Saved platform items and permitted conversations share one account area while retaining separate tabs.</p></div><div className="admin-tool-tabs" role="tablist" aria-label="Saved and AI History views"><button className={savedTab === "items" ? "active" : ""} type="button" role="tab" aria-selected={savedTab === "items"} onClick={() => setSavedTab("items")}>Saved items</button><button className={savedTab === "ai" ? "active" : ""} type="button" role="tab" aria-selected={savedTab === "ai"} onClick={() => setSavedTab("ai")}>AI Chat History</button></div>{savedTab === "items" ? <><div className="workspace-summary"><div><span>Saved knowledge resources</span><strong>{saved.length}</strong></div></div><AppLink href="/knowledge/saved" className="button button--secondary">Open saved knowledge</AppLink></> : assistant.messages.length ? <div className="chat-history-list"><article><Sparkles /><div><strong>Current Ask SGP conversation</strong><p>{assistant.messages.filter((item) => item.role === "human" || (item.role as string) === "user").at(-1)?.content || "Cited SGP knowledge conversation"}</p><small>{assistant.messages.length} messages · filtered to the active account scope</small></div><AppLink href="/knowledge/studio">Reopen</AppLink></article></div> : <Empty title="No saved conversations yet" body="Questions asked in AI Knowledge Studio will appear here when permitted by the active account scope." />}</>;
  else if (section === "profile" && operatingRole) content = <ProfileWorkspace role={operatingRole} scope={workspace.scope} />;
  else if (section === "profile" && role !== "public") content = <AccountProfileWorkspace role={role} scope={workspace.scope} />;
  else {
    const completeCount = workItems.filter((record) => record.complete).length;
    const actionRecords = workItems.filter((record) => record.actionable);
    const readOnlyOpenCount = workItems.filter((record) => !record.complete && !record.actionable).length;
    const recentItems = workItems.slice(0, 2);
    content = <><div className="workspace-scope-grid">{workspace.scope.map((item) => <div key={item.label}><span>{item.label}</span><strong>{item.value}</strong></div>)}</div><div className="workspace-summary"><div><span>Assigned work items</span><strong>{workItems.length}</strong></div><div><span>Actions remaining</span><strong>{actionRecords.length}</strong></div><div><span>Read-only context</span><strong>{readOnlyOpenCount}</strong></div><div><span>Completed workflows</span><strong>{completeCount}</strong></div><div><span>Open support cases</span><strong>{supportCases.filter((item) => item.status !== "Resolved").length}</strong></div></div><div className="workspace-section-head workspace-section-head--spaced"><h2>Current action queue</h2><p>Actionable records from lifecycle, operational and GMS workspaces appear here only when both assignment scope and destination entitlement allow access.</p></div>{actionRecords.length ? <div className="workspace-role-priorities">{actionRecords.slice(0, 5).map((record) => <AppLink className="list-row" href={record.href} key={record.key}><CheckCircle2 /><span><strong>{record.title}</strong><small>{record.status} · {record.summary}</small></span><span className="badge">Action</span></AppLink>)}</div> : <Empty title="No actions waiting" body={readOnlyOpenCount ? "No current actions are assigned to this role; read-only records remain available in their source workspace." : "All assigned workflows are complete."} />}{recentItems.length > 0 && <div className="workspace-notice-strip">{recentItems.map((item) => <span key={item.key}><strong>{item.title}</strong>{item.status} · {item.summary}</span>)}</div>}<div className="workspace-section-head workspace-section-head--spaced"><h2>Available pages</h2><p>This directory is generated from the active role and assignment.</p></div><WorkspaceDirectory workspace={workspace} /></>;
  }

  const privilegedAdmin = isPrivilegedRole(role) ? adminConfigForRole(role) : null;
  const roleArea = roleAreaPresentation(role);
  const roleAreaStyle = { "--role-accent": roleArea.accent } as CSSProperties;
  const areaClassName = `role-area role-area--l${roleArea.level}${privilegedAdmin ? ` admin-workspace admin-workspace--${privilegedAdmin.kind}` : ""}`;
  const heroClassName = privilegedAdmin ? "workspace-page-hero admin-page-hero" : "workspace-page-hero";
  const layoutClassName = privilegedAdmin ? "content-width admin-workspace-layout" : "content-width workspace-layout";
  const navigationClassName = privilegedAdmin ? "admin-nav" : "workspace-nav";
  const contentClassName = privilegedAdmin ? "admin-main" : "workspace-main";
  const destinationId = WORKSPACE_DESTINATION_IDS.includes(section as WorkspaceDestinationId)
    ? section as WorkspaceDestinationId
    : null;
  const workflowId = workflowCodeForRoute(path);
  const workflowInfo = <WorkspaceInfoButton
    workflowId={workflowId}
    scope={destinationId && role !== "public" ? { role, destinationId } : undefined}
  />;

  return <div className={areaClassName} style={roleAreaStyle} data-access-level={`L${roleArea.level}`} data-role={role}>
    <PageHero eyebrow={workspace.label} title={title} intro={intro} actions={workflowInfo} compact className={heroClassName} />
    <div className={layoutClassName}>
      <SignedInNavigation workspace={workspace} path={path} className={navigationClassName} />
      <section className={contentClassName}>
        {content}
      </section>
    </div>
  </div>;
}

export function SignedInAdminPage({ path, role }: { path: string; role: Role }) {
  if (!isPrivilegedRole(role)) return <SignedInNotFoundPage />;
  const resolved = resolveAdminRoute(path, role);
  if (!resolved?.section) return <SignedInNotFoundPage />;

  const { config, section } = resolved;
  const workspace = workspaceConfigForRole(config.role);
  const reportingCycleId = section.id === "reporting-cycles" ? path.split("/")[3] : undefined;
  const reportingCycleReportId = section.id === "reporting-cycles" && path.split("/")[4] === "reports" ? path.split("/")[5] : undefined;
  const operationalAdminSection = section.id === "data" ? path.split("/")[3] : undefined;
  const operationalAdminRecordId = operationalAdminSection ? path.split("/")[4] : undefined;
  const operationalAdminContent = operationalAdminSection === "organizations"
    ? <OrganizationDirectory role={role} organizationId={operationalAdminRecordId} />
    : operationalAdminSection === "corrections"
      ? <CorrectionWorkspace role={role} correctionId={operationalAdminRecordId} />
      : null;
  const overview = <><AdminOverviewWorkspace role={role} config={config} /><div className="workspace-section-head workspace-section-head--spaced"><h2>All available pages</h2><p>Use this directory to reach every administrative and account page available to this role.</p></div><WorkspaceDirectory workspace={workspace} /></>;
  const content = section.id === "overview"
    ? overview
    : section.id === "reporting-cycles"
      ? <ReportingCycleAdminWorkspace role={role} cycleId={reportingCycleId} reportId={reportingCycleReportId} />
      : operationalAdminContent
        || (section.id === "data"
          ? <AdminDataWorkspace role={role} config={config} />
          : section.id === "access"
            ? <AdminAccessWorkspace role={role} config={config} />
            : <AdminOperationsWorkspace role={role} config={config} />);
  const roleArea = roleAreaPresentation(config.role);
  const roleAreaStyle = { "--role-accent": roleArea.accent } as CSSProperties;
  const workflowId = workflowCodeForRoute(path);
  return <div className={`role-area role-area--l${roleArea.level} admin-workspace admin-workspace--${config.kind}`} style={roleAreaStyle} data-access-level={`L${roleArea.level}`} data-role={config.role}><PageHero eyebrow={workspace.label} title={section.label} intro={workspaceHeroIntro(section.description || config.description)} actions={<WorkspaceInfoButton workflowId={workflowId} />} compact className="workspace-page-hero admin-page-hero" /><div className="content-width admin-workspace-layout"><SignedInNavigation workspace={workspace} path={path} className="admin-nav" /><section className="admin-main">{content}</section></div></div>;
}
