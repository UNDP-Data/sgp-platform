import type { Role } from "../auth/roles";

type SignedInRole = Exclude<Role, "public">;

/** Stable evidence version stored with every saved learning-progress record. */
export const LEARNING_CATALOGUE_VERSION = "learning-catalogue-2026.08.1";

const ALL_SIGNED_IN_ROLES: SignedInRole[] = [
  "programme-assistant", "reviewer", "nsc", "national-coordinator", "cpmt", "platform-admin"
];

export type LearningCourseContract = {
  id: string;
  roles: SignedInRole[];
  lessonIds: string[];
};

export const LEARNING_COURSE_CONTRACT: LearningCourseContract[] = [
  { id: "workspace-essentials", roles: ALL_SIGNED_IN_ROLES, lessonIds: ["understand-scope", "work-with-evidence", "recover-drafts"] },
  { id: "complete-application", roles: ["programme-assistant", "national-coordinator"], lessonIds: ["call-eligibility", "organization-basics", "project-design", "results-workplan", "budget-cofinancing", "risk-documents", "validate-submit"] },
  { id: "review-decide", roles: ["reviewer", "nsc", "national-coordinator", "cpmt"], lessonIds: ["conflict-independence", "criteria-evidence", "recommend-decision"] },
  { id: "deliver-report", roles: ["programme-assistant", "reviewer", "nsc", "national-coordinator", "cpmt"], lessonIds: ["agreement-startup", "monitor-evidence", "report-results", "close-learn"] },
  { id: "publish-learning", roles: ["programme-assistant", "national-coordinator", "cpmt", "platform-admin"], lessonIds: ["select-material", "rights-classification", "publish-discover"] },
  { id: "govern-platform", roles: ["platform-admin"], lessonIds: ["identity-access", "configuration-change", "integration-audit"] }
];

export function learningCourseContractForRole(role: Role) {
  if (role === "public") return [];
  return LEARNING_COURSE_CONTRACT.filter((course) => course.roles.includes(role));
}
