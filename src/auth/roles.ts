export const ROLES = [
  "public",
  "programme-assistant",
  "reviewer",
  "nsc",
  "national-coordinator",
  "cpmt",
  "platform-admin"
] as const;

export type Role = (typeof ROLES)[number];
export const PRIVILEGED_ROLES = [
  "platform-admin"
] as const satisfies readonly Role[];
export type PrivilegedRole = (typeof PRIVILEGED_ROLES)[number];
export type StandardRole =
  | "programme-assistant"
  | "reviewer"
  | "nsc"
  | "national-coordinator"
  | "cpmt";

export const ROLE_LABELS: Record<Role, string> = {
  public: "Public visitor",
  "programme-assistant": "Programme Assistant",
  reviewer: "TAG Reviewer",
  nsc: "NSC Member / Chair",
  "national-coordinator": "National Coordinator",
  cpmt: "CPMT programme user",
  "platform-admin": "Platform administrator"
};

const ROLE_SET = new Set<string>(ROLES);
const PRIVILEGED_ROLE_SET = new Set<string>(PRIVILEGED_ROLES);
export const TEST_ROLES = [
  "programme-assistant",
  "reviewer",
  "nsc",
  "national-coordinator",
  "cpmt",
  "platform-admin"
] as const satisfies readonly Exclude<Role, "public">[];

export function isRole(value: unknown): value is Role {
  return typeof value === "string" && ROLE_SET.has(value);
}

export function parseRole(value: unknown): Role {
  if (isRole(value)) return value;
  return "public";
}

export function isSignedIn(role: Role) {
  return role !== "public";
}

export function isPlatformAdmin(role: Role) {
  return role === "platform-admin";
}

export function isPrivilegedRole(role: Role): role is PrivilegedRole {
  return PRIVILEGED_ROLE_SET.has(role);
}

export const ROLE_ACCESS_LEVELS: Record<Role, number> = {
  public: 0,
  "programme-assistant": 1,
  reviewer: 2,
  nsc: 3,
  "national-coordinator": 4,
  cpmt: 5,
  "platform-admin": 10
};

export const ROLE_ACCESS_SUMMARIES: Record<Role, string> = {
  public: "Public platform access",
  "programme-assistant": "Delegated country records, documents and reporting support",
  reviewer: "Assigned application reviews, protected evidence and independent recommendations",
  nsc: "Country committee meetings, decisions and oversight",
  "national-coordinator": "Country grant applications, reviews, programme operations, results and reporting",
  cpmt: "Assignment-scoped regional, global, M&E or knowledge work",
  "platform-admin": "UNDP administration, reporting-cycle control, access, data stewardship and system operations"
};
