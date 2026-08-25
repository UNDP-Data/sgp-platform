import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, test } from "vitest";
import { DOCUMENT_CODES, initialOperationalState, STAKEHOLDER_CODES } from "../src/operations/operationalData";
import { END_TO_END_WORKFLOWS } from "../src/workspace/endToEndWorkflows";
import {
  incomingWorkflowLinks, outgoingWorkflowLinks, WORKFLOW_ARTIFACT_LABELS, WORKFLOW_INTERSECTIONS,
  WORKFLOW_LINKS, workflowIntersection
} from "../src/workspace/workflowIntersections";

function hasPath(start: string, target: string) {
  const seen = new Set([start]);
  const queue = [start];
  while (queue.length) {
    const current = queue.shift()!;
    if (current === target) return true;
    for (const link of WORKFLOW_LINKS.filter((item) => item.from === current)) {
      if (!seen.has(link.to)) {
        seen.add(link.to);
        queue.push(link.to);
      }
    }
  }
  return false;
}

describe("workflow, document and stakeholder intersections", () => {
  test("maps every workflow actor to a complete RACI handoff and evidence boundary", () => {
    expect(WORKFLOW_INTERSECTIONS).toHaveLength(END_TO_END_WORKFLOWS.length);
    expect(new Set(WORKFLOW_INTERSECTIONS.map((item) => item.workflowId)).size).toBe(END_TO_END_WORKFLOWS.length);

    for (const workflow of END_TO_END_WORKFLOWS) {
      const intersection = workflowIntersection(workflow.id);
      expect(intersection, workflow.id).toBeDefined();
      expect(intersection!.lifecyclePhases.length, workflow.id).toBeGreaterThan(0);
      expect(intersection!.recordInputs.length, workflow.id).toBeGreaterThan(0);
      expect(intersection!.recordOutputs.length, workflow.id).toBeGreaterThan(0);
      expect(intersection!.evidenceGate, workflow.id).not.toBe("");
      expect(intersection!.separationRule, workflow.id).not.toBe("");
      expect(intersection!.stakeholders.some((item) => item.raci === "Accountable"), workflow.id).toBe(true);
      for (const actor of workflow.actors) {
        expect(intersection!.stakeholders.some((item) => item.participant === actor), `${workflow.id} ${actor}`).toBe(true);
      }
      for (const stakeholder of intersection!.stakeholders) {
        expect(stakeholder.stakeholderCodes.length, `${workflow.id} ${stakeholder.participant}`).toBeGreaterThan(0);
        expect(stakeholder.contribution, `${workflow.id} ${stakeholder.participant}`).not.toBe("");
        expect(stakeholder.handoff, `${workflow.id} ${stakeholder.participant}`).not.toBe("");
      }
    }
  });

  test("covers all D01-D31 document types and connects them to the governed template library", () => {
    const covered = new Set(WORKFLOW_INTERSECTIONS.flatMap((item) => [...item.documentInputs, ...item.documentOutputs]));
    expect(covered).toEqual(new Set(DOCUMENT_CODES));

    const state = initialOperationalState();
    for (const documentCode of DOCUMENT_CODES) {
      const templates = state.templates.filter((template) => template.documentCodes.includes(documentCode));
      expect(templates.length, documentCode).toBeGreaterThan(0);
      expect(templates.every((template) => template.documentVersionId && template.lifecyclePhases.length), documentCode).toBe(true);
      expect(WORKFLOW_INTERSECTIONS.some((item) => item.documentInputs.includes(documentCode) || item.documentOutputs.includes(documentCode)), documentCode).toBe(true);
    }
  });

  test("covers all ST01-ST21 stakeholder types without substituting affiliation for authority", () => {
    const covered = new Set(WORKFLOW_INTERSECTIONS.flatMap((item) => item.stakeholders.flatMap((stakeholder) => stakeholder.stakeholderCodes)));
    expect(covered).toEqual(new Set(STAKEHOLDER_CODES));
    const authority = workflowIntersection("WF-018")!;
    expect(authority.separationRule).toMatch(/People, user accounts, appointments, delegations and committee membership remain separate/i);
    expect(authority.stakeholders.find((item) => item.stakeholderCodes.includes("ST16"))?.handoff).toMatch(/No system role/i);
  });

  test("keeps WF-008 country endorsement separate from NSC oversight and CPMT validation", () => {
    const reporting = workflowIntersection("WF-008")!;
    const coordinator = reporting.stakeholders.find((item) => item.participant === "National Coordinator")!;
    const delegate = reporting.stakeholders.find((item) => item.participant === "Delegated Programme Assistant")!;
    const committee = reporting.stakeholders.find((item) => item.participant === "NSC oversight")!;
    const cpmt = reporting.stakeholders.find((item) => item.participant === "CPMT")!;

    expect(coordinator.contribution).toMatch(/owns country endorsement/i);
    expect(delegate.contribution).toMatch(/active report\.endorse delegation/i);
    expect(committee).toMatchObject({ raci: "Informed" });
    expect(`${committee.contribution} ${committee.handoff}`).toMatch(/reads?[\s\S]*oversight/i);
    expect(`${committee.contribution} ${committee.handoff}`).not.toMatch(/records? country endorsement/i);
    expect(cpmt.contribution).toMatch(/validates, locks and generates/i);
    expect(reporting.separationRule).toMatch(/read-only NSC oversight[\s\S]*independent CPMT validation/i);
  });

  test("validates every shared artifact at both sides of every cross-workflow handoff", () => {
    const workflows = new Map(WORKFLOW_INTERSECTIONS.map((item) => [item.workflowId, item]));
    const incident = new Map(WORKFLOW_INTERSECTIONS.map((item) => [item.workflowId, 0]));
    expect(WORKFLOW_LINKS.length).toBeGreaterThanOrEqual(60);

    for (const link of WORKFLOW_LINKS) {
      const source = workflows.get(link.from)!;
      const target = workflows.get(link.to)!;
      expect(source, `${link.from} source`).toBeDefined();
      expect(target, `${link.to} target`).toBeDefined();
      expect(source.recordOutputs, `${link.from} produces ${link.artifact}`).toContain(link.artifact);
      expect(target.recordInputs, `${link.to} consumes ${link.artifact}`).toContain(link.artifact);
      expect(WORKFLOW_ARTIFACT_LABELS[link.artifact], link.artifact).toBeTruthy();
      expect(link.handoff, `${link.from} -> ${link.to}`).not.toBe("");
      incident.set(link.from, incident.get(link.from)! + 1);
      incident.set(link.to, incident.get(link.to)! + 1);
    }
    expect([...incident.entries()].filter(([, count]) => count === 0)).toEqual([]);
  });

  test("classifies every graph edge without presenting topology as runtime enforcement", () => {
    const counts = Object.fromEntries(["runtime-enforced", "linked-read-model", "mapped-local", "external-integration"].map((status) => [
      status, WORKFLOW_LINKS.filter((link) => link.enforcement === status).length
    ]));
    expect(counts).toEqual({ "runtime-enforced": 8, "linked-read-model": 2, "mapped-local": 55, "external-integration": 1 });

    for (const link of WORKFLOW_LINKS) {
      expect(link.evidence.assertion, `${link.from} -> ${link.to}`).not.toBe("");
      if (link.enforcement === "runtime-enforced") expect(link.evidence.kind).toBe("executable-test");
      if (link.enforcement === "linked-read-model") expect(link.evidence.kind).toBe("read-model-test");
      if (link.enforcement === "mapped-local") expect(link.evidence.kind).toBe("topology-contract");
      if (link.enforcement === "external-integration") expect(link.evidence.kind).toBe("external-dependency");
      if (["runtime-enforced", "linked-read-model"].includes(link.enforcement)) {
        const evidencePath = resolve(link.evidence.file!);
        expect(existsSync(evidencePath), evidencePath).toBe(true);
        expect(readFileSync(evidencePath, "utf8"), `${evidencePath}: ${link.evidence.assertion}`).toContain(link.evidence.assertion);
      }
    }
  });

  test("keeps finance, exchange and personal account workflows outside Platform Admin authority", () => {
    expect(workflowIntersection("WF-014")!.stakeholders.map((item) => item.participant)).toEqual([
      "CPMT finance user", "UNDP finance source owner", "CPMT reporting reviewer"
    ]);
    expect(workflowIntersection("WF-016")!.stakeholders.map((item) => item.participant)).toEqual([
      "CPMT data-exchange user", "UNDP source-system owner"
    ]);
    for (const id of ["WF-020", "WF-021", "WF-022"]) {
      expect(workflowIntersection(id)!.stakeholders.flatMap((item) => item.stakeholderCodes), id).not.toContain("ST21");
    }
  });

  test("preserves one complete intake-to-official-report path and integrates all six GMS additions", () => {
    expect(hasPath("WF-001", "WF-031")).toBe(true);
    expect(hasPath("WF-016", "WF-031")).toBe(true);
    expect(hasPath("WF-026", "WF-008")).toBe(true);
    expect(hasPath("WF-028", "WF-008")).toBe(true);
    expect(hasPath("WF-030", "WF-011")).toBe(true);

    for (const id of ["WF-026", "WF-027", "WF-028", "WF-029", "WF-030", "WF-031"]) {
      expect(incomingWorkflowLinks(id).length, `${id} incoming`).toBeGreaterThan(0);
      expect(outgoingWorkflowLinks(id).length, `${id} outgoing`).toBeGreaterThan(0);
    }
  });

  test("resolves only explicitly applicable material children at workflow intersections", () => {
    for (const intersection of WORKFLOW_INTERSECTIONS) {
      const parentDocuments = new Set([...intersection.documentInputs, ...intersection.documentOutputs]);
      const parentStakeholders = new Set(intersection.stakeholders.flatMap((item) => item.stakeholderCodes));
      expect(intersection.workflowSubprocesses.map((item) => item.sequence), intersection.workflowId).toEqual(intersection.workflowSubprocesses.map((_, index) => index + 1));
      expect(intersection.workflowSubprocesses.every((item) => item.parentWorkflowId === intersection.workflowId && item.independentCharacteristics.length), intersection.workflowId).toBe(true);
      expect(intersection.phaseActivities.every((item) => intersection.lifecyclePhases.includes(item.parentCode) && item.workflowIds.includes(intersection.workflowId)), intersection.workflowId).toBe(true);
      expect(intersection.documentComponents.every((item) => parentDocuments.has(item.parentCode) && item.workflowIds.includes(intersection.workflowId) && item.directions.length > 0), intersection.workflowId).toBe(true);
      expect(intersection.stakeholderRoles.every((item) => parentStakeholders.has(item.parentCode) && item.workflowIds.includes(intersection.workflowId) && item.authorityBoundary), intersection.workflowId).toBe(true);
    }
    expect(workflowIntersection("WF-001")!.workflowSubprocesses).toEqual([]);
    expect(workflowIntersection("WF-008")!.workflowSubprocesses.map((item) => item.code)).toContain("WF-008-LOCK");
    expect(workflowIntersection("WF-018")!.documentComponents.map((item) => item.code)).toContain("D31-RECUSE");
    expect(workflowIntersection("WF-031")!.stakeholderRoles.map((item) => item.code)).toContain("ST11-REPORT");
  });
});
