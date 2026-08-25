import { Braces, ChevronDown } from "lucide-react";
import { useI18n } from "../i18n";
import type { WorkflowCode } from "./lifecycleMetadata";
import { workflowMetadataDisplay } from "./metadataTrace";

function CodeList({ items, limit = 10 }: { items: Array<{ code: string; label: string }>; limit?: number }) {
  const visible = items.slice(0, limit);
  return <div className="metadata-trace__codes">
    {visible.map((item) => <span key={item.code} title={item.label}><strong>{item.code}</strong>{item.label}</span>)}
    {items.length > limit && <span className="metadata-trace__more">+{items.length - limit} more</span>}
  </div>;
}

export function MetadataTracePanel({ workflowId, embedded = false }: { workflowId: WorkflowCode; embedded?: boolean }) {
  const { t } = useI18n();
  const trace = workflowMetadataDisplay(workflowId);
  if (!trace) return null;
  const { phaseActivities, documentComponents, stakeholderRoles, workflowSubprocesses: subprocesses } = trace;
  const hasChildren = subprocesses.length + phaseActivities.length + documentComponents.length + stakeholderRoles.length > 0;
  const summary = <><span><Braces /> {t("Metadata trace")} {!embedded && <strong>{workflowId}</strong>}</span><small>{subprocesses.length} {t("subprocesses")} · {phaseActivities.length} {t("phase activities")} · {documentComponents.length} {t("document components")} · {stakeholderRoles.length} {t("stakeholder roles")}</small></>;
  const body = <>
    <div className="metadata-trace__grid">
      {subprocesses.length > 0 && <section><h3>{t("workflow subprocesses")}</h3><CodeList items={subprocesses} limit={12} /></section>}
      {phaseActivities.length > 0 && <section><h3>{t("phase activities")}</h3><CodeList items={phaseActivities} /></section>}
      {documentComponents.length > 0 && <section><h3>{t("document components")}</h3><CodeList items={documentComponents} /></section>}
      {stakeholderRoles.length > 0 && <section><h3>{t("stakeholder roles")}</h3><CodeList items={stakeholderRoles} /></section>}
      {!hasChildren && <p>{t("No independent child split is required for this workflow.")}</p>}
    </div>
    <p><strong>{t("Evidence gate")}:</strong> {trace.evidenceGate}</p>
  </>;
  if (embedded) return <section className="metadata-trace metadata-trace--embedded" data-workflow-code={workflowId} aria-label={`${t("Metadata trace")} ${workflowId}`}>
    <header className="metadata-trace__summary">{summary}</header>
    {body}
  </section>;
  return <details className="metadata-trace" data-workflow-code={workflowId}>
    <summary>{summary}<ChevronDown /></summary>
    {body}
  </details>;
}
