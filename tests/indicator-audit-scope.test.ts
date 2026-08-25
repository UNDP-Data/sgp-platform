import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import type { IndicatorAuditPayload } from "../src/services/content";
import { scopeIndicatorAudit } from "../src/workspace/indicatorAuditScope";

const source = JSON.parse(readFileSync("public/generated/audits/indicator-completeness.json", "utf8")) as IndicatorAuditPayload;

describe("assignment-scoped indicator audit", () => {
  test("keeps only exact assigned countries and suppresses unsafe aggregate dimensions", () => {
    const audit = scopeIndicatorAudit(source, ["Kenya"]);
    expect(audit.breakdowns.country.map((row) => row.country)).toEqual(["KENYA"]);
    expect(audit.breakdowns.country.some((row) => row.country === "GEORGIA")).toBe(false);
    expect(audit.breakdowns.region).toEqual([]);
    expect(audit.breakdowns.phase).toEqual([]);
    expect(audit.breakdowns.status).toEqual([]);
    expect(audit.breakdowns.focal_area).toEqual([]);
    expect(audit.topIssues).toEqual([]);
    expect(audit.summary.population.portfolio_projects).toBe(audit.breakdowns.country[0].portfolio_projects);
    expect(audit.summary.interpretation.assignment_scope).toContain("KENYA");
  });

  test("does not ship project-level issue rows in the public generated package", () => {
    expect(source.topIssues).toEqual([]);
  });
});
