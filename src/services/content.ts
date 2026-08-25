import type { Role } from "../auth/roles";
import type { ProjectRecord } from "../lib/data/schema";
import { backendRequest, publicBackendRequest } from "./backend";

export type ArchiveItem = {
  id: string;
  title: string;
  kind: string;
  recordKind?: string | null;
  routeType?: string | null;
  status?: string | null;
  path?: string | null;
  sourceUrl?: string | null;
  summary?: string;
  contextTitle?: string | null;
  section?: string | null;
  source: string;
};

export type EditorialStory = {
  id: string; sourceKey: string; title: string; summary: string; body: string; canonicalUrl: string;
  publishedAt?: string | null; author?: string | null; imageUrl?: string | null; imageAlt?: string; imageCount: number;
  blocks?: Array<{ type: "paragraph" | "heading" | "quote" | "list_item"; text: string; level?: number }>;
};
export type EditorialVideo = {
  id: string; videoId: string; title: string; canonicalUrl: string; thumbnailUrl: string;
  isVoice: boolean; category: string; context?: string;
};
export type EditorialPublication = {
  id: string; title: string; canonicalUrl: string; downloadUrl: string; countries: string[];
  focalAreas: string[]; types: string[]; appearances: number;
};
export type EditorialPhoto = {
  id: string; title: string; imageUrl: string; alt: string; canonicalUrl: string; publishedAt?: string | null;
};
export type EditorialIndex = {
  generatedAt: string;
  counts: { stories: number; videos: number; voices: number; publications: number; photos: number };
  stories: EditorialStory[]; videos: EditorialVideo[]; publications: EditorialPublication[]; photos: EditorialPhoto[];
};

export type IndicatorAuditBreakdown = {
  country?: string;
  region?: string;
  phase?: string | number;
  status?: string;
  focal_area?: string;
  portfolio_projects: number;
  eligible_projects: number;
  projects_with_indicators: number;
  project_reporting_coverage_pct: number | null;
  target_due_projects: number;
  target_complete_projects: number;
  target_completeness_pct: number | null;
  achievement_due_projects: number;
  achievement_complete_projects: number;
  achievement_completeness_pct: number | null;
  fully_complete_projects: number;
  fully_complete_pct: number | null;
  quality_issue_count: number;
  eligible_grant_amount_usd: number;
};

export type IndicatorAuditPayload = {
  schemaVersion: "sgp-indicator-completeness-audit-v1";
  generatedAt: string;
  summary: {
    audit_date: string;
    policy: { name: string; version: number; formal_requirement_rule_count: number };
    source: {
      projects: number; indicator_rows_extracted: number; indicator_projects: number;
      indicator_rows_matched: number; indicator_rows_unmatched: number; indicator_join_rate_pct: number | null;
      audit_rows_after_denominator_join: number; kind: string; path: string; fields_exposed: Record<string, boolean>;
    };
    population: {
      portfolio_projects: number; eligible_projects: number; excluded_projects: number;
      exclusion_reasons: Record<string, number>; target_due_projects: number; achievement_due_projects: number;
    };
    completeness: {
      projects_with_indicator_reporting: number; project_reporting_coverage_pct: number | null;
      target_complete_projects: number; target_completeness_pct: number | null;
      achievement_complete_projects: number; achievement_completeness_pct: number | null;
      operationally_complete_projects: number; operational_completeness_pct: number | null;
      formal_requirements_status: "configured" | "not_configured";
      formal_requirements_assessable_projects: number; formal_requirements_complete_projects: number;
      formal_requirements_complete_pct: number | null;
    };
    field_quality: Record<string, string | number | null>;
    quality_issues: { total: number; by_severity: Record<string, number>; by_code: Record<string, number>; projects_with_issues: number };
    interpretation: Record<string, string>;
  };
  breakdowns: Record<"country" | "region" | "phase" | "status" | "focal_area", IndicatorAuditBreakdown[]>;
  topIssues: Array<{
    severity: string; code: string; message: string; project_number: string; project_title: string;
    country: string; region: string; phase: string | number; status: string; indicator_key: string; indicator_label: string;
  }>;
};

type CompactTable<T> = { fields: Array<keyof T>; rows: unknown[][] };

function asset(path: string) {
  const clean = path.replace(/^\/+/, "");
  const base = import.meta.env.BASE_URL || "/";
  return `${base.endsWith("/") ? base : `${base}/`}${clean}`;
}

async function fetchJson<T>(path: string): Promise<T> {
  const backendPath: Record<string, string> = {
    "generated/knowledge/archive-index.json": "/content/archive",
    "generated/knowledge/editorial-index.json": "/content/editorial",
    "generated/portfolio/data/projects.runtime.json": "/content/projects",
    "generated/provenance.json": "/content/provenance"
  };
  const backend = backendPath[path] ? await publicBackendRequest<T>(backendPath[path]) : null;
  if (backend) return backend;
  const response = await fetch(asset(path));
  if (!response.ok) throw new Error(`Unable to load ${path} (${response.status})`);
  return response.json() as Promise<T>;
}

export async function loadArchiveItems() {
  const payload = await fetchJson<{ items: ArchiveItem[] }>("generated/knowledge/archive-index.json");
  return payload.items;
}

export async function loadEditorialIndex() {
  return fetchJson<EditorialIndex>("generated/knowledge/editorial-index.json");
}

export async function loadProjects() {
  const table = await fetchJson<CompactTable<ProjectRecord>>("generated/portfolio/data/projects.runtime.json");
  return table.rows.map((row) => Object.fromEntries(table.fields.map((field, index) => [field, row[index] ?? null])) as ProjectRecord);
}

export async function loadProvenance() {
  return fetchJson<{ generatedAt: string; sources: Array<{ artifact: string; records: number; sha256: string }> }>("generated/provenance.json");
}

export async function loadIndicatorAudit(role: Role) {
  const payload = await backendRequest<{ audit: IndicatorAuditPayload }>(role, "/workspace/indicator-audit");
  if (!payload) throw new Error("The assignment-scoped indicator audit requires the connected local backend.");
  return payload.audit;
}

export function normalizedSearch(value: unknown) {
  return String(value || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}
