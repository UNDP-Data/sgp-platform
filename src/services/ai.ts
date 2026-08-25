import type { Role } from "../auth/roles";
import { ensureBackendSession } from "./backend";
import { AI_API_BASE, TEMPORARY_BACKEND_ENABLED } from "./runtimeConfig";

export const AI_PRIVATE_SOURCES_ENABLED = TEMPORARY_BACKEND_ENABLED;
export { AI_API_BASE, AI_RUNTIME_ENABLED } from "./runtimeConfig";
export type AiDataSource = "innovation_library" | "projects" | "all";
export const AI_DATA_SOURCE: AiDataSource = "innovation_library";
export const AI_DATA_SOURCE_STORAGE_KEY = "sgp-klp-ai-source-v2";
export type AiUiLocale = "en" | "pt" | "fr" | "es" | "ru" | "zh" | "ar";

function apiEndpoint(path: string) {
  return new URL(`${AI_API_BASE}/${path}`, window.location.origin);
}

async function aiHeaders(role: Role | undefined, accept: string, contentType = false) {
  const headers = new Headers({ Accept: accept });
  if (contentType) headers.set("Content-Type", "application/json");
  if (TEMPORARY_BACKEND_ENABLED && role && role !== "public") {
    const session = await ensureBackendSession(role);
    if (session) headers.set("Authorization", `Bearer ${session.token}`);
  }
  return headers;
}

export type AiRole = "human" | "user" | "assistant";
export type AiMessage = { id: string; role: AiRole; content: string; createdAt: string };
export type AiSource = {
  title?: string;
  url?: string;
  summary?: string;
  language?: string;
  dataset?: string;
  corpus?: string;
  source?: string;
  source_id?: string;
  year?: number | string;
  document_id?: string;
};
export type RelevanceDocument = AiSource & {
  relevance?: number;
  document_type?: string;
  topics?: string[] | string;
  country_codes?: string[] | string;
  region_codes?: string[] | string;
};
export type StreamEvent = { content?: unknown; documents?: AiSource[]; ideas?: string[] };

async function apiError(response: Response) {
  const text = await response.text();
  try {
    const payload = JSON.parse(text) as { detail?: string; error?: string };
    return payload.detail || payload.error || response.statusText;
  } catch {
    return text || response.statusText;
  }
}

export function extractText(content: unknown): string {
  if (typeof content === "string") return content;
  if (Array.isArray(content)) return content.map(extractText).join("");
  if (content && typeof content === "object") {
    const value = content as { text?: unknown; content?: unknown };
    if (typeof value.text === "string") return value.text;
    if (value.text && typeof value.text === "object" && "value" in value.text) return String((value.text as { value: unknown }).value || "");
    if (value.content) return extractText(value.content);
  }
  return "";
}

export function decodeAiText(value: string): string {
  const named: Record<string, string> = { amp: "&", apos: "'", gt: ">", lt: "<", quot: '"' };
  return value.replace(/&(#x[0-9a-f]+|#\d+|amp|apos|gt|lt|quot);/gi, (entity, code: string) => {
    if (code[0] !== "#") return named[code.toLowerCase()] || entity;
    const numeric = code[1].toLowerCase() === "x" ? Number.parseInt(code.slice(2), 16) : Number.parseInt(code.slice(1), 10);
    return Number.isFinite(numeric) ? String.fromCodePoint(numeric) : entity;
  });
}

export async function getAiStatus(dataSource: AiDataSource = AI_DATA_SOURCE, signal?: AbortSignal, role?: Role) {
  const endpoint = apiEndpoint("status");
  endpoint.searchParams.set("data_source", dataSource);
  const response = await fetch(endpoint, { headers: await aiHeaders(role, "application/json"), signal });
  if (!response.ok) throw new Error(await apiError(response));
  return response.json() as Promise<{ corpus_ready: boolean; document_count: number }>;
}

export async function getRelevanceMap(query: string, dataSource: AiDataSource = AI_DATA_SOURCE, signal?: AbortSignal, role?: Role) {
  const endpoint = apiEndpoint("relevance-map");
  endpoint.searchParams.set("query", query);
  endpoint.searchParams.set("data_source", dataSource);
  const response = await fetch(endpoint, { headers: await aiHeaders(role, "application/json"), signal });
  if (!response.ok) throw new Error(await apiError(response));
  const payload = await response.json() as { documents?: RelevanceDocument[] };
  return payload.documents || [];
}

export async function streamAnswer(
  query: string,
  uiLocale: AiUiLocale,
  onEvent: (event: StreamEvent) => void,
  dataSource: AiDataSource = AI_DATA_SOURCE,
  signal?: AbortSignal,
  role?: Role
) {
  const endpoint = apiEndpoint("model");
  endpoint.searchParams.set("data_source", dataSource);
  endpoint.searchParams.set("ui_locale", uiLocale);
  const response = await fetch(endpoint, {
    method: "POST",
    headers: await aiHeaders(role, "application/x-ndjson", true),
    body: JSON.stringify([{ role: "human", content: query }]),
    signal
  });
  if (!response.ok) throw new Error(await apiError(response));
  if (!response.body) throw new Error("The AI service returned no response stream.");
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  while (true) {
    const { done, value } = await reader.read();
    buffer += decoder.decode(value || new Uint8Array(), { stream: !done });
    const lines = buffer.split("\n");
    buffer = lines.pop() || "";
    for (const line of lines) if (line.trim()) onEvent(JSON.parse(line) as StreamEvent);
    if (done) break;
  }
  if (buffer.trim()) onEvent(JSON.parse(buffer) as StreamEvent);
}
