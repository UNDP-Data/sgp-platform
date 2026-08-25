import { readFileSync } from "node:fs";
import { csvParse } from "d3-dsv";
import { describe, expect, test } from "vitest";
import {
  correctionOriginalValue, decisionScopedRosterCsv, editableCorrectionScalarFields, editableWorkflowCorrectionFields
} from "../src/operations/OperationsWorkspace";
import { documentVersionContentAvailable, initialOperationalState } from "../src/operations/operationalData";
import { WORKFLOW_SEEDS } from "../src/workspace/workflowDefinitions";
import type { WorkflowRecord } from "../src/workspace/workflowStore";

const source = readFileSync(new URL("../src/operations/OperationsWorkspace.tsx", import.meta.url), "utf8");

describe("completed operational record tabs", () => {
  test("limits correction targets to editable scalar fields and preserves the live original representation", () => {
    const organization = initialOperationalState().organizations[0];
    const fields = editableCorrectionScalarFields("organizations", organization as unknown as Record<string, unknown>);

    expect(fields).toContain("legalName");
    expect(fields).toContain("displayName");
    expect(fields).not.toContain("identityProvenance");
    expect(fields).not.toContain("legacyIds");
    expect(fields).not.toContain("addresses");
    expect(correctionOriginalValue("Active")).toBe("Active");
    expect(correctionOriginalValue(120)).toBe("120");
    expect(correctionOriginalValue(true)).toBe("true");
  });

  test("allows governed workflow-value corrections without exposing record control fields", () => {
    const seed = WORKFLOW_SEEDS.find((item) => item.id === "KEN-GRT-014")!;
    const record = { ...seed, assignedRoles: [], version: 3, scope: {}, links: [], frozenVersions: [], notes: [], attachments: [], history: [], createdAt: "", updatedAt: "" } as WorkflowRecord;
    const fields = editableWorkflowCorrectionFields(record);

    expect(fields).toContain("grantCode");
    expect(fields).toContain("amount");
    expect(fields).toContain("activationConditionsConfirmed");
    expect(fields).not.toContain("version");
    expect(fields).not.toContain("stageIndex");
    expect(fields).not.toContain("assignedRoles");
  });

  test("renders all five maintenance contracts and has no fabricated committee decision fallback", () => {
    for (const contract of [
      'aria-label="Maintain organization identity"',
      'aria-label="Create governed delegation"',
      'aria-label="Record conflict declaration"',
      'aria-label="Add representative example"',
      'aria-label="Create correction request"'
    ]) expect(source).toContain(contract);

    expect(source).not.toMatch(/decisionRecordId\s*=.*KEN-DEC-2026-08/);
    expect(source).toContain("Select an actual decision record");
    expect(source).toContain("targetVersion: selectedTarget.record.version");
    expect(source).toContain("originalValue, proposedValue");
    expect(source).toContain("Policy, workflow class, requester, owner, SLA and approvals are assigned by the backend");
    expect(source).toContain("Remove from report examples");
    expect(source).toContain("report.representativeExampleDetails.filter");
    expect(source).toContain('{ representativeExampleDetails }, "Erroneously selected representative example removed before report freeze"');
  });

  test("keeps immutable organization identity provenance visible but outside editable patches", () => {
    expect(source).toContain("organization.identityProvenance");
    expect(source).toContain("organization.legacyIds.join");
    expect(source).toContain("Edits retain the immutable ID and source provenance");
    expect(source).not.toMatch(/identityProvenance:\s*identityDraft/);
    expect(source).not.toMatch(/legacyIds:\s*identityDraft/);
  });

  test("disables download affordances for metadata-only external document versions", () => {
    const external = initialOperationalState().documents[0].versions[0];
    expect(external.storageLocator).toMatch(/^external:\/\//);
    expect(documentVersionContentAvailable(external)).toBe(false);
    expect(documentVersionContentAvailable({ storageLocator: "managed://evidence/verified-file" })).toBe(true);
    expect(source).toContain("disabled={!contentAvailable}");
    expect(source).toContain("disabled={!citedContentAvailable}");
    expect(source).toContain("Metadata only; external file content is not loaded.");
    expect(source).toContain("External file content is not loaded in this demonstration environment.");
  });

  test("exports the effective decision-date roster with conflict eligibility and reproducible quorum evidence", () => {
    const state = initialOperationalState();
    state.memberships = state.memberships.map((membership) => membership.personId === "PER-KEN-006" ? {
      ...membership, status: "Revoked", endDate: "2026-08-21"
    } : membership);
    state.memberships.push({
      ...state.memberships[0], id: "MEM-KEN-LATE", code: "KEN-NSC-LATE", personId: "PER-KEN-003",
      status: "Active", startDate: "2026-08-21", endDate: "2027-06-30"
    });
    state.conflictDeclarations = state.conflictDeclarations.map((declaration) => declaration.personId === "PER-KEN-006" ? {
      ...declaration, status: "Resolved", resolvedAt: "2026-08-22T10:00:00.000Z", resolvedBy: "USR-KEN-NC-001"
    } : declaration);
    const seed = WORKFLOW_SEEDS.find((item) => item.id === "KEN-DEC-2026-08")!;
    const decision = {
      ...seed, assignedRoles: [], version: 1, scope: {}, links: [], frozenVersions: [], notes: [], attachments: [],
      history: [], createdAt: "2026-08-03T09:00:00.000Z", updatedAt: "2026-08-03T09:00:00.000Z"
    } as WorkflowRecord;
    state.committees[0] = {
      ...state.committees[0],
      quorumRule: { version: "KEN-NSC-Q2", minimum: 4, basis: "eligible-active-voting" }
    };

    const rows = csvParse(decisionScopedRosterCsv(state, "COM-KEN-NSC", decision));
    expect(rows).toHaveLength(5);
    expect(rows.map((row) => row.person_id)).toEqual(["PER-KEN-001", "PER-KEN-002", "PER-KEN-004", "PER-KEN-005", "PER-KEN-006"]);
    expect(rows.some((row) => row.person_id === "PER-KEN-003")).toBe(false);

    const noConflict = rows.find((row) => row.person_id === "PER-KEN-001")!;
    expect(noConflict.conflict_declaration).toBe("No conflict");
    expect(noConflict.conflict_status_at_decision).toBe("Active");
    expect(noConflict.quorum_eligible).toBe("true");
    expect(noConflict.eligibility_reason).toContain("no conflict declared");

    const nonVoting = rows.find((row) => row.person_id === "PER-KEN-002")!;
    expect(nonVoting.voting).toBe("false");
    expect(nonVoting.quorum_eligible).toBe("false");
    expect(nonVoting.eligibility_reason).toContain("non-voting");

    const eligibleNsc = rows.find((row) => row.person_id === "PER-KEN-004")!;
    expect(eligibleNsc.conflict_declaration).toBe("No conflict");
    expect(eligibleNsc.quorum_eligible).toBe("true");

    const recused = rows.find((row) => row.person_id === "PER-KEN-006")!;
    expect(recused.membership_status_at_decision).toBe("Effective");
    expect(recused.conflict_declaration).toBe("Recused");
    expect(recused.conflict_status_at_decision).toBe("Active");
    expect(recused.recused_at_decision).toBe("true");
    expect(recused.quorum_eligible).toBe("false");
    expect(recused.eligibility_reason).toContain("recused");

    for (const row of rows) {
      expect(row.decision_record_id).toBe("KEN-DEC-2026-08");
      expect(row.decision_meeting_date).toBe("2026-08-20");
      expect(row.quorum_outcome).toBe("Met");
      expect(row.quorum_numerator).toBe("3");
      expect(row.quorum_denominator).toBe("4");
      expect(row.quorum_minimum).toBe("3");
      expect(row.quorum_rule_version).toBe("KEN-NSC-Q1");
      expect(row.quorum_rule_basis).toBe("eligible-active-voting");
      expect(row.quorum_excluded_person_ids).toBe("PER-KEN-006");
    }

    const legacyValues = { ...decision.values };
    delete legacyValues.quorumRuleMinimum;
    delete legacyValues.quorumRuleBasis;
    expect(() => decisionScopedRosterCsv(state, "COM-KEN-NSC", { ...decision, values: legacyValues })).toThrow(/no longer matches current rule/);
  });
});
