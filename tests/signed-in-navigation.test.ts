import { describe, expect, test } from "vitest";
import { resolveAdminRoute } from "../src/admin/adminConfig";
import { navigationHrefIsActive } from "../src/components/SignedInNavigation";

describe("shared signed-in navigation renderer", () => {
  test("uses segment-boundary matching for workspace and administration details", () => {
    expect(navigationHrefIsActive("/workspace/proposals", "/workspace/proposals/KEN-PRP-014")).toBe(true);
    expect(navigationHrefIsActive("/platform-admin/reporting-cycles", "/platform-admin/reporting-cycles/CYC-AMR-2026/reports/AMR-KEN-2026")).toBe(true);
    expect(navigationHrefIsActive("/platform-admin/data", "/platform-admin/database")).toBe(false);
    expect(navigationHrefIsActive("/workspace", "/workspace/proposals")).toBe(false);
  });

  test("declares descendant-owning admin sections in configuration rather than a route whitelist", () => {
    expect(resolveAdminRoute("/platform-admin/data/organizations/ORG-KEN-001", "platform-admin")?.section?.id).toBe("data");
    expect(resolveAdminRoute("/platform-admin/data/corrections/COR-KEN-014", "platform-admin")?.section?.id).toBe("data");
    expect(resolveAdminRoute("/platform-admin/reporting-cycles/CYC-AMR-2026/reports/AMR-KEN-2026", "platform-admin")?.section?.id).toBe("reporting-cycles");
  });
});
