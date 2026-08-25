import { Info, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { Role } from "../auth/roles";
import { useI18n } from "../i18n";
import type { WorkflowCode } from "./lifecycleMetadata";
import { MetadataTracePanel } from "./MetadataTracePanel";
import { WorkspaceTaskScope } from "./WorkspaceTaskScope";
import type { WorkspaceDestinationId } from "./workspaceConfig";

type WorkspaceInfoButtonProps = {
  workflowId: WorkflowCode;
  scope?: {
    role: Exclude<Role, "public">;
    destinationId: WorkspaceDestinationId;
  };
};

export function WorkspaceInfoButton({ workflowId, scope }: WorkspaceInfoButtonProps) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const dialogRef = useRef<HTMLElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const titleId = useId();
  const dialogId = useId();

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    const focusTimer = window.setTimeout(() => {
      dialogRef.current?.querySelector<HTMLButtonElement>(".workspace-info-dialog__close")?.focus();
    }, 0);
    const keydown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        return;
      }
      if (event.key !== "Tab" || !dialogRef.current) return;
      const focusable = [...dialogRef.current.querySelectorAll<HTMLElement>(
        'button,[href],input,select,textarea,[tabindex]:not([tabindex="-1"])'
      )];
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable.at(-1)!;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", keydown);
    return () => {
      window.clearTimeout(focusTimer);
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", keydown);
      triggerRef.current?.focus();
    };
  }, [open]);

  const dialog = open && typeof document !== "undefined"
    ? createPortal(
      <div className="workspace-info-backdrop" onMouseDown={(event) => event.target === event.currentTarget && setOpen(false)}>
        <section
          ref={dialogRef}
          id={dialogId}
          className="workspace-info-dialog"
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          data-workspace-info-dialog
        >
          <header className="workspace-info-dialog__head">
            <div>
              <span className="workspace-info-dialog__eyebrow"><Info size={15} /> {t("Workflow information")}</span>
              <h2 id={titleId}>{workflowId}</h2>
            </div>
            <button
              type="button"
              className="icon-button workspace-info-dialog__close"
              onClick={() => setOpen(false)}
              aria-label={t("Close workflow information")}
            >
              <X size={19} />
            </button>
          </header>
          <div className="workspace-info-dialog__body">
            {scope && <WorkspaceTaskScope role={scope.role} destinationId={scope.destinationId} embedded />}
            <MetadataTracePanel workflowId={workflowId} embedded />
          </div>
        </section>
      </div>,
      document.body
    )
    : null;

  return <>
    <button
      ref={triggerRef}
      type="button"
      className="workspace-info-trigger"
      onClick={() => setOpen(true)}
      aria-label={`${t("Open workflow information")} ${workflowId}`}
      aria-haspopup="dialog"
      aria-expanded={open}
      aria-controls={dialogId}
      title={t("Workflow information")}
      data-workspace-info-trigger
    >
      <Info size={20} aria-hidden="true" />
      <span className="sr-only">{t("Workflow information")}</span>
    </button>
    {dialog}
  </>;
}
