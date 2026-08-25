import { CheckCircle2, TriangleAlert } from "lucide-react";

export type ActionResultState = {
  tone: "success" | "error";
  message?: string;
  messages?: readonly string[];
} | null;

export function ActionResultMessage({ result, className = "workflow-result" }: { result: ActionResultState; className?: string }) {
  if (!result) return null;
  const messages = result.messages?.length ? result.messages : result.message ? [result.message] : [];
  return <div className={`${className} ${className}--${result.tone}`} role={result.tone === "error" ? "alert" : "status"}>
    {result.tone === "success" ? <CheckCircle2 aria-hidden="true" /> : <TriangleAlert aria-hidden="true" />}
    <div className="action-result-copy">{messages.map((message) => <p key={message}>{message}</p>)}</div>
  </div>;
}
