import { describe, expect, test } from "vitest";
import { ADMIN_CONFIGS } from "../src/admin/adminConfig";
import { ROLE_LABELS, TEST_ROLES, parseRole } from "../src/auth/roles";
import { OPEN_GRANTS } from "../src/data/open-grants";
import { GMS_WORKSPACE_REGISTRY } from "../src/gms/gmsRegistry";
import { INTERNAL_PRODUCT_SCOPE } from "../src/internalProductScope";
import { END_TO_END_WORKFLOWS } from "../src/workspace/endToEndWorkflows";
import { STAKEHOLDER_METADATA, WORKFLOW_METADATA } from "../src/workspace/lifecycleMetadata";
import { STAKEHOLDER_ROLE_METADATA } from "../src/workspace/metadataDisaggregation";
import { WORKFLOW_INTERSECTIONS } from "../src/workspace/workflowIntersections";
import { SIGNED_IN_WORKSPACE_DESTINATIONS } from "../src/workspace/workspaceConfig";
import { WORKSPACE_TAB_CONTRACTS } from "../src/workspace/workspaceTabModel";

const RETIRED_INTERNAL_VOCABULARY = /multi[- ]agency|cross[- ]agency|implementing agency|agency admin(?:istrator)?|agency programme user|agency safeguards|agency finance|fao|conservation international/i;

describe("UNDP-only internal product boundary", () => {
  test("declares one delivery organization and exactly the canonical account roles", () => {
    expect(INTERNAL_PRODUCT_SCOPE.deliveryOrganizationId).toBe("UNDP");
    expect(INTERNAL_PRODUCT_SCOPE.sourceLineageField).toBe("agencyId");
    expect(INTERNAL_PRODUCT_SCOPE.accountRoles).toEqual(TEST_ROLES);
    expect(Object.values(ROLE_LABELS).join(" ")).not.toMatch(RETIRED_INTERNAL_VOCABULARY);
  });

  test("fails closed for every retired role family instead of aliasing authority", () => {
    for (const value of [
      "applicant", "grantee", "national", "agency-programme", "agency-admin",
      "fao-admin", "ci-admin", "undp-admin", "klp-admin", "super-admin",
      "it-admin", "it-frontend", "it-backend"
    ]) expect(parseRole(value)).toBe("public");
  });

  test("keeps canonical internal metadata, workspaces and controls UNDP-specific", () => {
    const internalContract = JSON.stringify({
      stakeholders: STAKEHOLDER_METADATA,
      stakeholderRoles: STAKEHOLDER_ROLE_METADATA,
      workflows: WORKFLOW_METADATA,
      journeys: END_TO_END_WORKFLOWS,
      intersections: WORKFLOW_INTERSECTIONS,
      gms: GMS_WORKSPACE_REGISTRY,
      administration: ADMIN_CONFIGS,
      destinations: SIGNED_IN_WORKSPACE_DESTINATIONS,
      tabs: WORKSPACE_TAB_CONTRACTS
    });

    expect(internalContract).not.toMatch(RETIRED_INTERNAL_VOCABULARY);
    expect(STAKEHOLDER_METADATA.find((item) => item.code === "ST07")?.canonicalLabel).toContain("UNDP");
    expect(STAKEHOLDER_METADATA.find((item) => item.code === "ST12")?.canonicalLabel).toContain("UNDP");
    expect(STAKEHOLDER_METADATA.flatMap((item) => item.scopeDimensions)).not.toContain("agency");
    expect(WORKFLOW_METADATA.flatMap((item) => item.scopeLevels)).not.toContain("agency");
  });

  test("preserves the separate public multi-institution opportunity catalogue", () => {
    expect(new Set(OPEN_GRANTS.map((item) => item.managingAgency))).toEqual(new Set(["UNDP", "FAO", "CI"]));
  });
});

