import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { ADMIN_CONFIGS, adminSectionHref, resolveAdminRoute } from "../src/admin/adminConfig";

describe("focused platform administration contract", () => {
  const config = ADMIN_CONFIGS[0];
  const workspaceSource = readFileSync(new URL("../src/admin/AdminControlWorkspace.tsx", import.meta.url), "utf8");

  test("keeps exactly five coherent destinations without synthetic queues", () => {
    expect(ADMIN_CONFIGS).toHaveLength(1);
    expect(config.sections.map((section) => section.id)).toEqual([
      "overview", "reporting-cycles", "data", "access", "operations"
    ]);
    expect(config.sections.every((section) => section.completion.length > 40)).toBe(true);
    expect(config.overviewPanels.map((panel) => panel.section)).toEqual([
      "reporting-cycles", "data", "access", "operations"
    ]);
    expect(JSON.stringify(config)).not.toMatch(/38 open|9 due|pending invitations|active incidents|jobs and data pipelines|current release/i);
  });

  test("routes changes to canonical workbenches and keeps diagnostics and audit read-only", () => {
    for (const href of [
      "/workspace/programmes", "/workspace/people", "/workspace/committees",
      "/platform-admin/data/organizations", "/platform-admin/data/corrections", "/platform-admin/reporting-cycles"
    ]) expect(workspaceSource).toContain(`href=\"${href}\"`);
    expect(workspaceSource).toContain('"/admin/overview"');
    expect(workspaceSource).toContain('"/admin/diagnostics"');
    expect(workspaceSource).toContain('`/admin/audit?limit=${limit}`');
    expect(workspaceSource).not.toMatch(/\/admin\/(?:actions|sections|settings|integrations|users|content)/);
    expect(workspaceSource).not.toMatch(/Confirm inspect|Save configuration|Reopen this control/i);
  });

  test("resolves list and record routes to their owning destination", () => {
    expect(adminSectionHref(config, "overview")).toBe("/platform-admin");
    expect(resolveAdminRoute("/platform-admin/data/organizations/ORG-KEN-001", "platform-admin")?.section?.id).toBe("data");
    expect(resolveAdminRoute("/platform-admin/reporting-cycles/CYC-AMR-2026/reports/AMR-KEN-2026", "platform-admin")?.section?.id).toBe("reporting-cycles");
  });
});
