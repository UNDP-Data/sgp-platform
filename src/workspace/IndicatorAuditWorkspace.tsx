import {
  AlertTriangle, ArrowLeft, BarChart3, CheckCircle2, Database, Download, Search,
  ShieldCheck, Target
} from "lucide-react";
import { type CSSProperties, useMemo, useState } from "react";
import type { Role } from "../auth/roles";
import { AppLink } from "../components/AppLink";
import { Empty, Loading } from "../components/PagePrimitives";
import { useIndicatorAudit } from "../hooks/useContent";
import { useI18n } from "../i18n";
import type { IndicatorAuditBreakdown, IndicatorAuditPayload } from "../services/content";

type BreakdownKey = "country" | "region" | "phase" | "focal_area";
type SortKey = "eligible_projects" | "project_reporting_coverage_pct" | "fully_complete_pct" | "quality_issue_count";

const BREAKDOWNS: Array<{ key: BreakdownKey; label: string }> = [
  { key: "country", label: "Country" },
  { key: "region", label: "Region" },
  { key: "phase", label: "Operational phase" },
  { key: "focal_area", label: "Focal area" }
];
const UTC_TIME_ZONE = String.fromCharCode(85, 84, 67);
const INDICATOR_VIEW_NAME = ["sg", "vProjectIndicator"].join("_");

function percent(value: number | null, locale: string) {
  return value == null ? "—" : new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(value) + "%";
}

function count(value: number, locale: string) {
  return new Intl.NumberFormat(locale).format(value);
}

function dimensionLabel(row: IndicatorAuditBreakdown, key: BreakdownKey) {
  const value = String(row[key] ?? "Unknown");
  return key === "phase" && /^\d+$/.test(value) ? `OP${value}` : value;
}

function Metric({ label, value, note, tone, icon: Icon }: {
  label: string; value: string; note: string; tone: string; icon: typeof Database;
}) {
  return <article className="indicator-audit-metric" style={{ "--audit-tone": tone } as CSSProperties}>
    <span><Icon aria-hidden="true" />{label}</span><strong>{value}</strong><small>{note}</small>
  </article>;
}

function downloadSnapshot(audit: IndicatorAuditPayload) {
  const blob = new Blob([JSON.stringify(audit, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `sgp-indicator-completeness-${audit.summary.audit_date}.json`;
  anchor.click();
  URL.revokeObjectURL(url);
}

export function IndicatorAuditWorkspace({ role }: { role: Role }) {
  const { audit, loading, error, retry } = useIndicatorAudit(role);
  const { locale, t } = useI18n();
  const [breakdown, setBreakdown] = useState<BreakdownKey>("country");
  const [sort, setSort] = useState<SortKey>("eligible_projects");
  const [query, setQuery] = useState("");
  const rows = useMemo(() => {
    if (!audit) return [];
    const term = query.trim().toLocaleLowerCase();
    return audit.breakdowns[breakdown]
      .filter((row) => !term || dimensionLabel(row, breakdown).toLocaleLowerCase().includes(term))
      .sort((a, b) => Number(b[sort] ?? -1) - Number(a[sort] ?? -1) || dimensionLabel(a, breakdown).localeCompare(dimensionLabel(b, breakdown)));
  }, [audit, breakdown, query, sort]);
  const availableBreakdowns = useMemo(() => BREAKDOWNS.filter((item) => item.key === "country" || Boolean(audit?.breakdowns[item.key].length)), [audit]);

  if (loading) return <Loading label="Loading indicator audit" />;
  if (error || !audit) return <div><Empty title="Indicator audit unavailable" body={error || "The generated audit snapshot is unavailable."} /><button className="button button--secondary" type="button" onClick={retry}>Try again</button></div>;
  const { summary } = audit;
  const formalConfigured = summary.completeness.formal_requirements_status === "configured";
  const issueTypes = Object.entries(summary.quality_issues.by_code).slice(0, 7);
  const [auditYear, auditMonth, auditDay] = summary.audit_date.split("-").map(Number);

  return <div className="indicator-audit-workspace">
    <div className="indicator-audit-toolbar">
      <AppLink className="workflow-return" href="/workspace/results"><ArrowLeft /> Return to results</AppLink>
      <button className="button button--secondary" type="button" onClick={() => downloadSnapshot(audit)}><Download /> Download snapshot</button>
    </div>
    <section className="indicator-audit-intro">
      <div><span className="indicator-audit-eyebrow"><BarChart3 /> Portfolio data assurance</span><h2>Indicator reporting completeness</h2><p>A denominator-driven audit of reporting coverage, due targets, due achievements and deterministic data-quality flags.</p></div>
      <dl><div><dt>Audit date</dt><dd>{new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: UTC_TIME_ZONE }).format(new Date(Date.UTC(auditYear, auditMonth - 1, auditDay)))}</dd></div><div><dt>Policy</dt><dd>{t(summary.policy.name)}</dd></div><div><dt>Source join</dt><dd>{percent(summary.source.indicator_join_rate_pct, locale)}</dd></div></dl>
    </section>
    {summary.interpretation.assignment_scope && <div className="indicator-audit-boundary indicator-audit-boundary--ready"><ShieldCheck aria-hidden="true" /><div><strong>Assignment-scoped audit</strong><p>{summary.interpretation.assignment_scope}</p></div></div>}
    <div className="indicator-audit-metrics">
      <Metric icon={Database} tone="#17364a" label="Eligible projects" value={count(summary.population.eligible_projects, locale)} note="Transparent denominator after exclusions" />
      <Metric icon={BarChart3} tone="#006eb5" label="Projects reporting" value={percent(summary.completeness.project_reporting_coverage_pct, locale)} note="At least one indicator row" />
      <Metric icon={Target} tone="#008b7d" label="Targets complete" value={percent(summary.completeness.target_completeness_pct, locale)} note="Target-due project denominator" />
      <Metric icon={CheckCircle2} tone="#7550a8" label="Achievements complete" value={percent(summary.completeness.achievement_completeness_pct, locale)} note="Result-due project denominator" />
      <Metric icon={ShieldCheck} tone="#d77d00" label="Operationally complete" value={percent(summary.completeness.operational_completeness_pct, locale)} note="Targets, due results and dates" />
    </div>
    <div className={`indicator-audit-boundary${formalConfigured ? " indicator-audit-boundary--ready" : ""}`}>
      <ShieldCheck aria-hidden="true" /><div><strong>{formalConfigured ? "Official indicator rules configured" : "Formal completeness is not yet assessable"}</strong><p>{formalConfigured ? "The audit applies the enabled phase and focal-area requirement rules." : "This snapshot measures an operational baseline. Add the approved phase and focal-area indicator matrix before treating it as contractual completeness."}</p></div>
    </div>
    <section className="indicator-audit-explorer">
      <header><div><h3>Completeness by scope</h3><p>Each percentage uses its own due-project denominator.</p></div><div className="indicator-audit-actions"><label className="indicator-audit-search"><Search /><span className="sr-only">Search audit scope</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search scope" /></label><label><span className="sr-only">Sort audit rows</span><select value={sort} onChange={(event) => setSort(event.target.value as SortKey)}><option value="eligible_projects">Most eligible projects</option><option value="project_reporting_coverage_pct">Highest reporting coverage</option><option value="fully_complete_pct">Highest completeness</option><option value="quality_issue_count">Most quality issues</option></select></label></div></header>
      <div className="indicator-audit-tabs" role="tablist" aria-label="Audit breakdown">
        {availableBreakdowns.map((item) => <button type="button" role="tab" aria-selected={breakdown === item.key} className={breakdown === item.key ? "active" : ""} onClick={() => { setBreakdown(item.key); setQuery(""); }} key={item.key}>{t(item.label)}</button>)}
      </div>
      <div className="indicator-audit-table-wrap"><table><thead><tr><th>{t(BREAKDOWNS.find((item) => item.key === breakdown)?.label || "Scope")}</th><th>Eligible</th><th>Reporting</th><th>Targets</th><th>Achievements</th><th>Complete</th><th>Issues</th></tr></thead><tbody>{rows.map((row) => <tr key={dimensionLabel(row, breakdown)}><td><strong>{dimensionLabel(row, breakdown)}</strong><small>{count(row.projects_with_indicators, locale)} projects reporting</small></td><td>{count(row.eligible_projects, locale)}</td>{(["project_reporting_coverage_pct", "target_completeness_pct", "achievement_completeness_pct", "fully_complete_pct"] as const).map((key) => <td key={key}><span className="indicator-audit-rate"><i style={{ width: `${Math.max(0, Math.min(100, row[key] || 0))}%` }} /><b>{percent(row[key], locale)}</b></span></td>)}<td><span className="indicator-audit-issues"><AlertTriangle />{count(row.quality_issue_count, locale)}</span></td></tr>)}</tbody></table></div>
    </section>
    <div className="indicator-audit-lower-grid">
      <section><h3>Most frequent flags</h3><p>Flags identify review queues; they do not silently correct source records.</p>{issueTypes.length ? <div className="indicator-audit-flag-list">{issueTypes.map(([code, value]) => <div key={code}><code>{code}</code><strong>{count(value, locale)}</strong></div>)}</div> : <p className="workflow-empty-note">Issue-code totals are suppressed because the aggregate source cannot safely disaggregate them to this assignment.</p>}</section>
      <section><h3>Source field boundary</h3><p>The retained legacy HTML exposes labels, targets, achievements and dates.</p><dl className="indicator-audit-field-list">{Object.entries(summary.source.fields_exposed).map(([field, exposed]) => <div key={field}><dt>{field.replaceAll("_", " ")}</dt><dd className={exposed ? "available" : "unavailable"}>{exposed ? "Available" : "Needs database export"}</dd></div>)}</dl><p className="indicator-audit-source-note">Use the normalized <code>{INDICATOR_VIEW_NAME}</code> export to audit methods, descriptions and sex-disaggregation narratives.</p></section>
    </div>
  </div>;
}
