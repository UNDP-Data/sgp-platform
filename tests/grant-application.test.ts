import { describe, expect, test } from "vitest";
import {
  DEFAULT_BUDGET_ROWS, GRANT_APPLICATION_SECTIONS, grantApplicationBudgetTotals, grantApplicationProgress, parseStructuredRows,
  seedStructuredApplicationValues, serializeStructuredRows, validateGrantApplication, type BudgetRow, type ResultRow, type RiskRow
} from "../src/workspace/grantApplicationModel";
import { WORKFLOW_SEEDS, type WorkflowValue } from "../src/workspace/workflowDefinitions";

describe("National Coordinator grant application model", () => {
  test("covers every editable application area and validates the representative record", () => {
    expect(GRANT_APPLICATION_SECTIONS.map((section) => section.id)).toEqual([
      "overview", "organization", "rationale", "results", "workplan", "budget",
      "safeguards", "monitoring", "documents", "review", "history"
    ]);
    const seed = WORKFLOW_SEEDS.find((item) => item.id === "KEN-PRP-014")!;
    expect(validateGrantApplication(seed.values, seed.title, seed.summary)).toEqual([]);
    expect(grantApplicationProgress(seed.values, seed.title, seed.summary)).toBe(100);
  });

  test("GPD-007 validates unique structured indicators and required measurement fields", () => {
    const seed = WORKFLOW_SEEDS.find((item) => item.id === "KEN-PRP-014")!;
    const rows = parseStructuredRows<ResultRow>(seed.values.resultsRows, []);
    const invalid = { ...seed.values, resultsRows: serializeStructuredRows([{ ...rows[0], baseline: "", indicatorCode: rows[1].indicatorCode }, rows[1]]) };
    expect(validateGrantApplication(invalid, seed.title, seed.summary)).toEqual(expect.arrayContaining([
      expect.objectContaining({ sectionId: "results", message: expect.stringContaining("Complete at least one valid") })
    ]));
  });

  test("GPD-008 reconciles requested, committed and actual amounts independently by currency", () => {
    const totals = grantApplicationBudgetTotals([
      { ...DEFAULT_BUDGET_ROWS[0], currency: "USD", requestedAmount: 10, cofinancingAmount: 4, actualAmount: 1 },
      { ...DEFAULT_BUDGET_ROWS[1], currency: "EUR", requestedAmount: 8, cofinancingAmount: 3, actualAmount: 2 }
    ]);
    expect(totals).toEqual({ USD: { requested: 10, committed: 4, actual: 1 }, EUR: { requested: 8, committed: 3, actual: 2 } });
    expect(totals.USD.committed).not.toBe(totals.USD.actual);
  });

  test("GPD-009 blocks unresolved safeguard conditions and pending specialist review", () => {
    const seed = WORKFLOW_SEEDS.find((item) => item.id === "KEN-PRP-014")!;
    const risks = parseStructuredRows<RiskRow>(seed.values.riskRows, []);
    const invalidRisk: RiskRow = { ...risks[0], blocking: true, status: "Open", specialistReview: "Pending", evidenceVersionId: "" };
    const messages = validateGrantApplication({ ...seed.values, riskRows: serializeStructuredRows([invalidRisk]) }, seed.title, seed.summary).map((issue) => issue.message);
    expect(messages).toEqual(expect.arrayContaining([expect.stringContaining("governed evidence"), expect.stringContaining("blocking condition"), expect.stringContaining("pending specialist review")]));
  });

  test("reports incomplete sections instead of accepting a shallow application", () => {
    const values = seedStructuredApplicationValues({
      proposalCode: "SGP-KEN-DRAFT", requestedAmount: 48000, submissionAttested: false
    });
    const issues = validateGrantApplication(values, "Draft project", "Draft application requiring completion");
    expect(new Set(issues.map((issue) => issue.sectionId))).toEqual(new Set([
      "overview", "organization", "rationale", "results", "workplan", "budget",
      "safeguards", "monitoring", "documents", "review"
    ]));
    expect(grantApplicationProgress(values, "Draft project", "Draft application requiring completion")).toBe(0);
  });

  test("preserves structured rows and detects a requested-budget mismatch", () => {
    const seed = WORKFLOW_SEEDS.find((item) => item.id === "KEN-PRP-014")!;
    const rows = parseStructuredRows<BudgetRow>(seed.values.budgetRows, []);
    expect(rows).toHaveLength(3);
    expect(rows.reduce((sum, row) => sum + row.requestedAmount, 0)).toBe(48000);
    expect(parseStructuredRows<BudgetRow>(serializeStructuredRows(rows), [])).toEqual(rows);

    const mismatched: Record<string, WorkflowValue> = {
      ...seed.values,
      budgetRows: serializeStructuredRows(DEFAULT_BUDGET_ROWS.map((row, index) => index === 0 ? { ...row, requestedAmount: row.requestedAmount + 1 } : row))
    };
    expect(validateGrantApplication(mismatched, seed.title, seed.summary).some((issue) => (
      issue.sectionId === "budget" && issue.message.includes("must equal")
    ))).toBe(true);
  });
});
