import { describe, expect, test } from "vitest";
import runtimeSitemap from "../src/runtime-sitemap.json";
import sitemap from "../src/sitemap.json";
import { countRouteTreeLeaves, findRoute } from "../src/routing";

function concretePath(pattern: string) {
  return pattern.replace(/:([^/]+)/g, (_, parameter: string) => encodeURIComponent(`test-${parameter}`));
}

describe("lossless runtime route compaction", () => {
  test("represents signed-in destinations as two nested protected route trees", () => {
    const trees = runtimeSitemap.routes.filter((route) => route.tree);
    expect(sitemap.routes).toHaveLength(91);
    expect(runtimeSitemap.schemaVersion).toBe("sgp-browser-route-tree-v1");
    expect(runtimeSitemap.routes).toHaveLength(25);
    expect(trees.map((route) => [route.id, countRouteTreeLeaves(route.tree!)])).toEqual([
      ["workspace-route-tree", 57],
      ["platform-admin-route-tree", 11]
    ]);
  });

  test("resolves every canonical URL pattern to its original id, pattern and title", () => {
    for (const canonical of sitemap.routes) {
      if (canonical.path === "*") continue;
      const resolved = findRoute(runtimeSitemap.routes, concretePath(canonical.path));
      expect(resolved, canonical.path).toMatchObject({
        id: canonical.id,
        path: canonical.path,
        title: canonical.title,
        section: canonical.section,
        state: canonical.state,
        audiences: canonical.audiences
      });
    }
  });

  test("uses exact children before record parameters and rejects unknown branches", () => {
    for (const path of [
      "/workspace/not-a-workspace/record-1",
      "/workspace/not-a-workspace",
      "/platform-admin/data/not-a-record-type/record-1",
      "/platform-admin/not-an-admin-section"
    ]) {
      expect(findRoute(runtimeSitemap.routes, path)?.path, path).toBe("*");
    }
    expect(findRoute(runtimeSitemap.routes, "/workspace/results/audit")?.id).toBe("workspace-results-audit");
  });
});
