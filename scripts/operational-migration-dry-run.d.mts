export type MigrationSourceRow = {
  source: string;
  id: string;
  type: "programme" | "organization" | "person" | "committee" | "membership" | "grant" | "document";
  [key: string]: unknown;
};

export type StagedMigrationRow = {
  id: string;
  collection: string;
  sourceCreatedAt?: string;
  [key: string]: unknown;
};

export const GOLDEN_SOURCE: MigrationSourceRow[];
export const SOURCE_FIELD_MAP: Record<string, { target: string; transformation: string; disposition: string }>;
export function digest(value: unknown): string;
export function transform(rows: MigrationSourceRow[]): {
  staged: StagedMigrationRow[];
  aliases: Record<string, string>;
  duplicates: Array<Record<string, unknown>>;
  exceptions: Array<Record<string, unknown>>;
};
export function buildManifest(rows: MigrationSourceRow[], options?: Record<string, unknown>): any;
export function runCli(argv?: string[]): any;
