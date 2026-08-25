import { ArrowRight, CheckCircle2, ShieldCheck } from "lucide-react";
import type { Role } from "../auth/roles";
import type { WorkspaceDestinationId } from "./workspaceConfig";
import { roleTabScope, workspaceTabContract } from "./workspaceTabModel";

export function WorkspaceTaskScope({
  role,
  destinationId,
  embedded = false
}: {
  role: Exclude<Role, "public">;
  destinationId: WorkspaceDestinationId;
  embedded?: boolean;
}) {
  const contract = workspaceTabContract(destinationId);
  const scope = roleTabScope(role, destinationId);

  return <section className="workspace-task-scope" aria-label="Your role in this workflow">
    <header>
      <div>
        {!embedded && <span className="badge">{contract.workflowId}</span>}
        <span className="workspace-task-scope__mode">{scope.modeLabel}</span>
      </div>
      <strong>{contract.outcome}</strong>
      <small>{contract.recordType}</small>
    </header>
    <div className="workspace-task-scope__steps">
      <article><ShieldCheck /><span><strong>Your task</strong><p>{scope.task}</p></span></article>
      <article><ArrowRight /><span><strong>Handoff</strong><p>{scope.handoff}</p></span></article>
      <article><CheckCircle2 /><span><strong>Complete when</strong><p>{scope.completeWhen}</p></span></article>
    </div>
  </section>;
}
