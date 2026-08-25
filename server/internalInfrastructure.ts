import type { Role } from "../src/auth/roles";

export type LearningProgress = Record<string, string[]>;

export type LearningProgressRecord = {
  role: Exclude<Role, "public">;
  progress: LearningProgress;
  catalogueVersion: string;
  version: number;
  updatedAt: string;
};

const FIXTURE_TIME = "2026-08-03T09:00:00.000Z";

export function migrateLearningProgress(value: unknown): Partial<Record<Exclude<Role, "public">, LearningProgressRecord>> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return Object.fromEntries(Object.entries(value).flatMap(([role, record]) => {
    if (!record || typeof record !== "object" || role === "public") return [];
    const candidate = record as Partial<LearningProgressRecord>;
    const progress = candidate.progress && typeof candidate.progress === "object" && !Array.isArray(candidate.progress)
      ? Object.fromEntries(Object.entries(candidate.progress).map(([courseId, lessons]) => [
        courseId,
        Array.isArray(lessons) ? [...new Set(lessons.filter((lesson): lesson is string => typeof lesson === "string"))] : []
      ]))
      : {};
    return [[role, {
      role,
      progress,
      catalogueVersion: typeof candidate.catalogueVersion === "string" && candidate.catalogueVersion.trim() ? candidate.catalogueVersion : "legacy-unversioned",
      version: Number.isInteger(candidate.version) && Number(candidate.version) > 0 ? Number(candidate.version) : 1,
      updatedAt: typeof candidate.updatedAt === "string" ? candidate.updatedAt : FIXTURE_TIME
    }]];
  })) as Partial<Record<Exclude<Role, "public">, LearningProgressRecord>>;
}
