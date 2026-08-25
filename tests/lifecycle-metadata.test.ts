import { describe, expect, test } from "vitest";
import { DOCUMENT_CODES, LIFECYCLE_PHASES, STAKEHOLDER_CODES } from "../src/operations/operationalData";
import { END_TO_END_WORKFLOWS } from "../src/workspace/endToEndWorkflows";
import {
  DOCUMENT_METADATA, DOCUMENT_METADATA_BY_CODE, LIFECYCLE_PHASE_METADATA, STAKEHOLDER_METADATA,
  STAKEHOLDER_METADATA_BY_CODE, WORKFLOW_METADATA
} from "../src/workspace/lifecycleMetadata";
import { WORKFLOW_INTERSECTIONS, workflowIntersection } from "../src/workspace/workflowIntersections";
import {
  DOCUMENT_COMPONENT_METADATA, DOCUMENT_COMPONENTS_BY_PARENT, PHASE_ACTIVITIES_BY_PARENT, PHASE_ACTIVITY_METADATA,
  STAKEHOLDER_ROLE_METADATA, STAKEHOLDER_ROLES_BY_PARENT, WORKFLOW_SUBPROCESS_METADATA, WORKFLOW_SUBPROCESSES_BY_PARENT
} from "../src/workspace/metadataDisaggregation";

describe("controlled lifecycle metadata", () => {
  test("keeps stable P, D, ST and WF codes while defining every nuance catalogue exactly once", () => {
    expect(new Set(LIFECYCLE_PHASE_METADATA.map((item) => item.code))).toEqual(new Set(LIFECYCLE_PHASES));
    expect(new Set(DOCUMENT_METADATA.map((item) => item.code))).toEqual(new Set(DOCUMENT_CODES));
    expect(new Set(STAKEHOLDER_METADATA.map((item) => item.code))).toEqual(new Set(STAKEHOLDER_CODES));
    expect(new Set(WORKFLOW_METADATA.map((item) => item.id))).toEqual(new Set(END_TO_END_WORKFLOWS.map((item) => item.id)));
  });

  test("distinguishes phase unit, cadence, gate, re-entry and accountable stakeholder types", () => {
    for (const phase of LIFECYCLE_PHASE_METADATA) {
      expect(phase.unitOfWork, phase.code).not.toBe("");
      expect(phase.cadence, phase.code).not.toBe("");
      expect(phase.gateType, phase.code).not.toBe("");
      expect(phase.reentryPolicy, phase.code).not.toBe("");
      expect(phase.accountableStakeholderCodes.length, phase.code).toBeGreaterThan(0);
      expect(phase.accountableStakeholderCodes.every((code) => STAKEHOLDER_CODES.includes(code)), phase.code).toBe(true);
      expect(phase.sourceWorkbookRange, phase.code).toMatch(/^Grant Lifecycle!/);
    }
  });

  test("separates business document packages from technical entities and generic audit records", () => {
    for (const document of DOCUMENT_METADATA) {
      expect(document.businessPackage, document.code).not.toBe("");
      expect(document.artifactForm, document.code).not.toBe("");
      expect(document.recordMode, document.code).not.toBe("");
      expect(document.phaseCodes.length, document.code).toBeGreaterThan(0);
      expect(document.versionPolicy, document.code).not.toBe("");
      expect(document.sourceWorkbookRange, document.code).toMatch(/^Documents and Records!/);
    }
    expect(DOCUMENT_METADATA_BY_CODE.D25).toMatchObject({ artifactForm: "knowledge-product", businessPackage: "Knowledge Product / KM Product Package" });
    expect(DOCUMENT_METADATA_BY_CODE.D26).toMatchObject({ artifactForm: "uptake-evidence", businessPackage: "Policy Uptake and Replication Evidence Record" });
    expect(DOCUMENT_METADATA_BY_CODE.D29).toMatchObject({ artifactForm: "evaluation-audit-package", businessPackage: "Evaluation and Audit Evidence Package" });
    expect(DOCUMENT_METADATA_BY_CODE.D07.phaseCodes).toEqual(["P08", "P09", "P10"]);
  });

  test("distinguishes stakeholder category, identity, authority, access, scope and lifecycle label", () => {
    for (const stakeholder of STAKEHOLDER_METADATA) {
      expect(stakeholder.canonicalLabel, stakeholder.code).not.toBe("");
      expect(stakeholder.stakeholderKind, stakeholder.code).not.toBe("");
      expect(stakeholder.identityMode, stakeholder.code).not.toBe("");
      expect(stakeholder.authorityBasis, stakeholder.code).not.toBe("");
      expect(stakeholder.scopeDimensions.length, stakeholder.code).toBeGreaterThan(0);
      expect(stakeholder.phaseCodes.length, stakeholder.code).toBeGreaterThan(0);
      expect(stakeholder.sourceWorkbookRange, stakeholder.code).toMatch(/^Stakeholder Map!/);
    }
    expect(STAKEHOLDER_METADATA_BY_CODE.ST01.lifecycleLabels.map((item) => item.label)).toEqual(["Project proponent", "Grantee partner"]);
    expect(STAKEHOLDER_METADATA_BY_CODE.ST16.authorityBasis).toMatch(/Affiliation supplies context only/i);
    expect(STAKEHOLDER_METADATA_BY_CODE.ST17.identityMode).toMatch(/time-bound/i);
    expect(STAKEHOLDER_METADATA_BY_CODE.ST20.defaultAccess).toBe("Public");
    expect(STAKEHOLDER_METADATA_BY_CODE.ST21.stakeholderKind).toBe("system-owner");
  });

  test("classifies every workflow by phase use, control, completion, rework and sensitivity", () => {
    for (const intersection of WORKFLOW_INTERSECTIONS) {
      const metadata = intersection.workflowMetadata;
      expect(metadata.id).toBe(intersection.workflowId);
      expect(metadata.scopeLevels.length, intersection.workflowId).toBeGreaterThan(0);
      expect(metadata.completionSemantics, intersection.workflowId).not.toBe("");
      expect(metadata.reworkPolicy, intersection.workflowId).not.toBe("");
      expect(new Set(metadata.phaseUses.map((item) => item.phaseCode)), intersection.workflowId).toEqual(new Set(intersection.lifecyclePhases));
      expect(metadata.phaseUses.some((item) => item.role === "primary" || item.role === "cross-cutting-control"), intersection.workflowId).toBe(true);
      expect(intersection.phaseEngagements.every((item) => item.title && item.gateType && item.unitOfWork), intersection.workflowId).toBe(true);
    }
  });

  test("assigns every document and stakeholder use a compatible semantic role", () => {
    for (const intersection of WORKFLOW_INTERSECTIONS) {
      expect(new Set(intersection.documentUses.map((item) => item.code)), intersection.workflowId).toEqual(new Set([...intersection.documentInputs, ...intersection.documentOutputs]));
      for (const use of intersection.documentUses) {
        expect(use.phaseRelationship, `${intersection.workflowId} ${use.code}`).not.toBe("unmatched");
        expect(use.phaseRelationship, `${intersection.workflowId} ${use.code}`).not.toBe("future-phase-reference");
        if (use.directions.includes("input")) expect(use.inputRole, `${intersection.workflowId} ${use.code}`).toBeTruthy();
        if (use.directions.includes("output")) expect(use.outputRole, `${intersection.workflowId} ${use.code}`).toBeTruthy();
      }
      for (const engagement of intersection.stakeholders) {
        const profiles = engagement.stakeholderCodes.map((code) => STAKEHOLDER_METADATA_BY_CODE[code]);
        expect(profiles.every((profile) => profile.identityMode && profile.authorityBasis && profile.scopeDimensions.length), `${intersection.workflowId} ${engagement.participant}`).toBe(true);
      }
    }
    expect(workflowIntersection("WF-002")!.documentInputs).not.toContain("D07");
    expect(workflowIntersection("WF-003")!.documentOutputs).not.toContain("D29");
    expect(workflowIntersection("WF-004")!.documentOutputs).not.toContain("D29");
    expect(workflowIntersection("WF-009")!.documentOutputs).toContain("D26");
  });

  test("retains only materially independent children without replacing stable parent codes", () => {
    expect({
      phaseActivities: PHASE_ACTIVITY_METADATA.length,
      documentComponents: DOCUMENT_COMPONENT_METADATA.length,
      stakeholderRoles: STAKEHOLDER_ROLE_METADATA.length,
      workflowSubprocesses: WORKFLOW_SUBPROCESS_METADATA.length
    }).toEqual({ phaseActivities: 37, documentComponents: 46, stakeholderRoles: 31, workflowSubprocesses: 63 });
    const catalogues = [PHASE_ACTIVITY_METADATA, DOCUMENT_COMPONENT_METADATA, STAKEHOLDER_ROLE_METADATA, WORKFLOW_SUBPROCESS_METADATA];
    for (const catalogue of catalogues) {
      expect(new Set(catalogue.map((item) => item.code)).size).toBe(catalogue.length);
      expect(catalogue.every((item) => item.independentCharacteristics.length > 0)).toBe(true);
    }
    for (const child of [...PHASE_ACTIVITY_METADATA, ...DOCUMENT_COMPONENT_METADATA, ...STAKEHOLDER_ROLE_METADATA]) {
      expect(child.workflowIds.length, child.code).toBeGreaterThan(0);
    }
    expect(DOCUMENT_COMPONENTS_BY_PARENT.D01).toBeUndefined();
    expect(STAKEHOLDER_ROLES_BY_PARENT.ST01).toBeUndefined();
    expect(WORKFLOW_SUBPROCESSES_BY_PARENT["WF-001"]).toBeUndefined();
    expect(PHASE_ACTIVITIES_BY_PARENT.P05?.map((item) => item.code)).toEqual(["P05-TECH", "P05-GOV", "P05-REVISE"]);
    expect(DOCUMENT_COMPONENTS_BY_PARENT.D20?.map((item) => item.code)).toEqual(["D20-VISIT", "D20-ACTION", "D20-VERIFY"]);
    expect(STAKEHOLDER_ROLES_BY_PARENT.ST17?.map((item) => item.code)).toEqual(["ST17-EVALUATOR", "ST17-AUDITOR", "ST17-MONITOR"]);
    expect(WORKFLOW_SUBPROCESSES_BY_PARENT["WF-005"]?.map((item) => item.code)).toContain("WF-005-ACTIVATE");
    expect(WORKFLOW_SUBPROCESS_METADATA.every((item) => item.code.startsWith("WF-"))).toBe(true);
  });
});
