import type { Role } from "../auth/roles";
import type { OperationalRole } from "./workflowDefinitions";

export const OPERATIONAL_ROLES = [
  "programme-assistant",
  "reviewer",
  "nsc",
  "national-coordinator",
  "cpmt"
] as const satisfies readonly OperationalRole[];

const OPERATIONAL_ROLE_SET = new Set<string>(OPERATIONAL_ROLES);

export function isOperationalRole(value: unknown): value is OperationalRole {
  return typeof value === "string" && OPERATIONAL_ROLE_SET.has(value);
}

export function parseOperationalRole(value: unknown): OperationalRole | null {
  return isOperationalRole(value) ? value : null;
}

export function operationalRoleForAccount(role: Role): OperationalRole | null {
  return isOperationalRole(role) ? role : null;
}

export function accountRoleForOperationalRole(role: OperationalRole): Exclude<Role, "public"> {
  return role;
}
