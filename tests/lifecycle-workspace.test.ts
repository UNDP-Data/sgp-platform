import { describe, expect, test } from "vitest";
import { WORKFLOW_DEFINITIONS, WORKFLOW_SEEDS } from "../src/workspace/workflowDefinitions";
import {
  lifecycleAdvanceAction, lifecycleRecordExport, parseLifecycleRows, relatedLifecycleRecords
} from "../src/workspace/lifecycleWorkspaceModel";
import { useWorkflowStore, workflowRecordChecksum } from "../src/workspace/workflowStore";

describe("lifecycle workspace presentation contract", () => {
  test("uses actor-readable submit, review and approve actions", () => {
    expect(lifecycleAdvanceAction("proposals", 1, "In review")).toMatchObject({ kind: "submit", label: "Submit application for review" });
    expect(lifecycleAdvanceAction("reviews", 2, "Recommendation locked")).toMatchObject({ kind: "submit", label: "Lock review recommendation" });
    expect(lifecycleAdvanceAction("decisions", 1, "NSC decision")).toMatchObject({ kind: "approve", label: "Record NSC decision" });
    expect(lifecycleAdvanceAction("decisions", 0, "Conflict and quorum")).toMatchObject({ kind: "submit", label: "Send frozen pack to NSC" });
    expect(lifecycleAdvanceAction("results", 1, "Country validated")).toMatchObject({ kind: "approve", label: "Validate country result" });
    expect(lifecycleAdvanceAction("intake", 0, WORKFLOW_DEFINITIONS.intake.stages[1]).label).toContain("Organization matched");
  });

  test("never invents grant-delivery rows when stored workflow data is absent or malformed", () => {
    expect(parseLifecycleRows(undefined)).toEqual([]);
    expect(parseLifecycleRows("not-json")).toEqual([]);
    expect(parseLifecycleRows('[{"id":"party-1","role":"Grantee"}]')).toEqual([{ id: "party-1", role: "Grantee" }]);
  });

  test("resolves monitoring and result records through governed inverse links", () => {
    useWorkflowStore.getState().reset();
    const records = useWorkflowStore.getState().records;
    expect(relatedLifecycleRecords(records, "KEN-GRT-014", "monitoring").map((item) => item.id)).toEqual(["KEN-MON-014"]);
    expect(relatedLifecycleRecords(records, "KEN-GRT-014", "results").map((item) => item.id)).toEqual(["KEN-RES-014"]);
    expect(relatedLifecycleRecords(records, "missing", "results")).toEqual([]);
  });

  test("labels unsaved detail exports noncanonical and binds them to a deterministic persisted base", () => {
    const seed = WORKFLOW_SEEDS.find((item) => item.id === "KEN-GRT-014")!;
    const record = useWorkflowStore.getState().records.find((item) => item.id === seed.id)!;
    const payload = lifecycleRecordExport(record, "programme-assistant", "2026-08-23T00:00:00.000Z", "workplan", {
      title: record.title,
      summary: record.summary,
      values: { ...record.values, milestone: "Updated draft" }
    });
    expect(payload.manifest).toMatchObject({
      requester: "demo-programme-assistant", role: "programme-assistant", view: "workplan", recordCount: 1,
      representation: "noncanonical-unsaved-draft", canonical: false,
      persistedBase: { version: record.version, updatedAt: record.updatedAt, checksum: workflowRecordChecksum(record) }
    });
    expect(payload.manifest.warning).toMatch(/unsaved browser edits.*not canonical/i);
    expect(payload.record.values.milestone).toBe("Updated draft");
    expect(lifecycleRecordExport(record, "programme-assistant", "2026-08-23T00:00:00.000Z", "workplan", {
      title: record.title, summary: record.summary, values: { ...record.values, milestone: "A different draft" }
    }).manifest.persistedBase.checksum).toBe(payload.manifest.persistedBase.checksum);

    const canonical = lifecycleRecordExport(record, "programme-assistant", "2026-08-23T00:00:00.000Z", "workplan");
    expect(canonical.manifest).toMatchObject({ representation: "canonical-persisted-record", canonical: true });
    expect(canonical.manifest.warning).toBeUndefined();
  });
});
