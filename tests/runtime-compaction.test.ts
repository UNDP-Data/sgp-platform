import { access, readFile } from "node:fs/promises";
import path from "node:path";
import { describe, expect, test } from "vitest";

const root = path.resolve(process.cwd());
const source = (file: string) => readFile(path.join(root, file), "utf8");

describe("lossless runtime compaction", () => {
  test("keeps signed-in stores and workspaces out of the public page module", async () => {
    const [app, pages] = await Promise.all([source("src/App.tsx"), source("src/Pages.tsx")]);
    expect(app).toContain('lazy(() => import("./workspace/workflowBackend")');
    expect(app).toContain('lazy(() => import("./operations/operationalBackend")');
    expect(app).toContain('lazy(() => import("./gms/gmsBackend")');
    expect(pages).toContain('lazy(() => import("./SignedInPages")');
    for (const eagerInternalImport of [
      'from "./workspace/OperationalWorkflow"',
      'from "./operations/OperationsWorkspace"',
      'from "./gms/GmsWorkspace"'
    ]) expect(pages).not.toContain(eagerInternalImport);
  });

  test("loads only the active locale projection for translated sessions", async () => {
    const i18n = await source("src/i18n.tsx");
    for (const locale of ["pt", "fr", "es", "ru", "zh", "ar"]) {
      expect(i18n).toContain(`import("./generated/i18n/${locale}.json")`);
    }
    for (const eagerCatalogue of [
      "GLOSSARY_TRANSLATION_ROWS",
      "OPERATIONAL_WORKSPACE_TRANSLATION_ROWS",
      "FUNCTIONAL_WORKFLOW_TRANSLATION_ROWS",
      "GRANT_WORKBENCH_TRANSLATION_ROWS"
    ]) expect(i18n).not.toContain(`import { ${eagerCatalogue} }`);
    expect(i18n).toContain('if (locale !== "en")');
  });

  test("removes abandoned runtime code and its unused dependency", async () => {
    const packageJson = JSON.parse(await source("package.json")) as { dependencies: Record<string, string> };
    expect(packageJson.dependencies).not.toHaveProperty("fuse.js");
    await expect(access(path.join(root, "src/components/ColorSchemeSelect.tsx"))).rejects.toThrow();
    await expect(access(path.join(root, "src/lib/ai/insights.ts"))).rejects.toThrow();
  });

  test("does not probe the AI service until the studio or assistant is opened", async () => {
    const assistant = await source("src/contexts/AssistantContext.tsx");
    expect(assistant).toContain("active = false");
    expect(assistant).toContain("if (!active && !dockOpen) return;");
  });
});
