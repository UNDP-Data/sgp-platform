import { describe, expect, test } from "vitest";
import { END_TO_END_WORKFLOWS } from "../src/workspace/endToEndWorkflows";

describe("release-candidate workflow completion evidence", () => {
  test("requires domain and browser evidence, robust negative paths and tested advertised exports for all 31 workflows", () => {
    expect(END_TO_END_WORKFLOWS).toHaveLength(31);
    for (const workflow of END_TO_END_WORKFLOWS) {
      const levels = new Set(workflow.evidence.map((item) => item.level));
      expect(levels.has("domain") || levels.has("contract"), `${workflow.id} domain/contract evidence`).toBe(true);
      expect(levels.has("browser"), `${workflow.id} browser evidence`).toBe(true);
      expect(workflow.failurePaths.length, `${workflow.id} negative paths`).toBeGreaterThanOrEqual(2);
      expect(workflow.evidence.every((item) => item.assertion.includes(workflow.id)), `${workflow.id} evidence identity`).toBe(true);
      if (workflow.exportArtifacts.length) {
        expect(
          workflow.evidence.some((item) => /(export|download|file|manifest|output|bytes)/i.test(item.assertion)),
          `${workflow.id} advertised export evidence`
        ).toBe(true);
      }
    }
  });
});
