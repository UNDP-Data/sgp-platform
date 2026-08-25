import { describe, expect, test } from "vitest";
import sitemap from "../src/sitemap.json";
import {
  DOCUMENT_COMPONENT_METADATA, PHASE_ACTIVITY_METADATA, STAKEHOLDER_ROLE_METADATA, WORKFLOW_SUBPROCESS_METADATA
} from "../src/workspace/metadataDisaggregation";
import { metadataDisaggregationPayload } from "../src/workspace/metadataCatalogues";
import {
  RUNTIME_METADATA_TRACE_SCHEMA_VERSION, workflowMetadataDisplay, workflowMetadataTrace
} from "../src/workspace/metadataTrace";
import { WORKFLOW_INTERSECTIONS } from "../src/workspace/workflowIntersections";
import { END_TO_END_WORKFLOWS } from "../src/workspace/endToEndWorkflows";
import {
  WORKFLOW_ROUTE_BINDINGS, workflowCodeForRoute, workflowCodesForRoute
} from "../src/workspace/workflowRouteRegistry";

describe("platform-wide child metadata use", () => {
  test("maps every signed-in route to its stable WF parent and optional material children", () => {
    const internalRoutes = sitemap.routes.filter((route) => ["workspace", "platform-admin"].includes(route.section));
    expect(internalRoutes.length).toBe(68);
    for (const route of internalRoutes) {
      const workflowId = workflowCodeForRoute(route.path);
      const trace = workflowMetadataTrace(workflowId);
      expect(workflowId, route.path).toMatch(/^WF-\d{3}$/);
      expect(trace?.workflowId, route.path).toBe(workflowId);
      expect(trace?.childCodes, route.path).toBeDefined();
    }
  });

  test("resolves exact and most-specific route prefixes from the canonical workflow registry", () => {
    expect(workflowCodeForRoute("/workspace/proposals")).toBe("WF-002");
    expect(workflowCodeForRoute("/workspace/proposals/SGP-KEN-001")).toBe("WF-002");
    expect(workflowCodeForRoute("/platform-admin/data/corrections/COR-001")).toBe("WF-012");
    expect(workflowCodeForRoute("/platform-admin/reporting-cycles/2027")).toBe("WF-019");
    expect(workflowCodeForRoute("/platform-admin/operations")).toBe("WF-024");
    expect(workflowCodeForRoute("/workspace")).toBe("WF-025");
  });

  test("keeps the compact route registry complete and reconciled to all rich workflow definitions", () => {
    expect(new Set(WORKFLOW_ROUTE_BINDINGS.map((item) => item.workflowId))).toEqual(new Set(END_TO_END_WORKFLOWS.map((item) => item.id)));
    expect(WORKFLOW_ROUTE_BINDINGS).toHaveLength(31);
    for (const binding of WORKFLOW_ROUTE_BINDINGS) {
      for (const prefix of binding.prefixes) expect(workflowCodesForRoute(prefix), prefix).toContain(binding.workflowId);
    }
  });

  test("reconciles every generated runtime trace to its canonical rich intersection", () => {
    expect(RUNTIME_METADATA_TRACE_SCHEMA_VERSION).toBe("sgp-klp-runtime-metadata-traces-v1");
    for (const intersection of WORKFLOW_INTERSECTIONS) {
      const trace = workflowMetadataTrace(intersection.workflowId)!;
      expect(trace.parentCodes).toEqual({
        phases: intersection.lifecyclePhases,
        documents: [...new Set([...intersection.documentInputs, ...intersection.documentOutputs])],
        stakeholders: [...new Set(intersection.stakeholders.flatMap((item) => item.stakeholderCodes))]
      });
      expect(trace.childCodes).toEqual({
        phaseActivities: intersection.phaseActivities.map((item) => item.code),
        documentComponents: intersection.documentComponents.map((item) => item.code),
        stakeholderRoles: [...new Set(intersection.stakeholderRoles.map((item) => item.code))],
        workflowSubprocesses: intersection.workflowSubprocesses.map((item) => item.code)
      });
      const display = workflowMetadataDisplay(intersection.workflowId)!;
      expect(display.evidenceGate).toBe(intersection.evidenceGate);
      expect(display.workflowSubprocesses.map((item) => item.label)).toEqual(intersection.workflowSubprocesses.map((item) => item.label));
    }
  });

  test("utilizes every controlled child in the workflow-intersection graph", () => {
    const used = {
      phase: new Set(WORKFLOW_INTERSECTIONS.flatMap((item) => item.phaseActivities.map((child) => child.code))),
      document: new Set(WORKFLOW_INTERSECTIONS.flatMap((item) => item.documentComponents.map((child) => child.code))),
      stakeholder: new Set(WORKFLOW_INTERSECTIONS.flatMap((item) => item.stakeholderRoles.map((child) => child.code))),
      workflow: new Set(WORKFLOW_INTERSECTIONS.flatMap((item) => item.workflowSubprocesses.map((child) => child.code)))
    };
    expect([...PHASE_ACTIVITY_METADATA].every((item) => used.phase.has(item.code))).toBe(true);
    expect([...DOCUMENT_COMPONENT_METADATA].every((item) => used.document.has(item.code))).toBe(true);
    expect([...STAKEHOLDER_ROLE_METADATA].every((item) => used.stakeholder.has(item.code))).toBe(true);
    expect([...WORKFLOW_SUBPROCESS_METADATA].every((item) => used.workflow.has(item.code))).toBe(true);
    for (const child of [...PHASE_ACTIVITY_METADATA, ...DOCUMENT_COMPONENT_METADATA, ...STAKEHOLDER_ROLE_METADATA]) {
      expect(child.independentCharacteristics.length, child.code).toBeGreaterThan(0);
      expect(child.workflowIds.length, child.code).toBeGreaterThan(0);
    }
  });

  test("publishes a backend-safe catalogue contract with optional workflow trace", () => {
    const payload = metadataDisaggregationPayload("WF-018");
    expect(payload.schemaVersion).toBe("sgp-klp-metadata-disaggregation-v2");
    expect(payload.compatibilityRule).toMatch(/Parent P, D, ST and WF codes remain stable/);
    expect(payload.materialityRule).toMatchObject({ model: "sparse-explicit", inclusionCriteria: expect.arrayContaining(["Different accountable authority or delegated role"]) });
    expect(payload.catalogues).toMatchObject({
      phaseActivities: expect.any(Array), documentComponents: expect.any(Array), stakeholderRoles: expect.any(Array), workflowSubprocesses: expect.any(Array)
    });
    expect(payload.workflowTrace?.childCodes.documentComponents).toContain("D31-RECUSE");
    expect(payload.catalogues.workflowSubprocesses.every((item) => item.code.startsWith("WF-"))).toBe(true);
  });
});
