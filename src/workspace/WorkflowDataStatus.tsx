import { AlertCircle, CloudOff, RefreshCw } from "lucide-react";
import { useWorkflowStore } from "./workflowStore";

export function WorkflowDataStatus() {
  const status = useWorkflowStore((state) => state.backendStatus);
  if (status.state === "ready") return null;
  const Icon = status.state === "loading" ? RefreshCw : status.state === "offline" ? CloudOff : AlertCircle;
  return <div
    className="boundary-callout"
    data-workflow-data-state={status.state}
    role={status.state === "error" ? "alert" : "status"}
    aria-live="polite"
  >
    <Icon />
    <div>
      <strong>{status.state === "loading" ? "Loading current records" : status.state === "offline" ? "Browser fallback active" : "Workflow synchronization issue"}</strong>
      <p>{status.message}</p>
    </div>
  </div>;
}
