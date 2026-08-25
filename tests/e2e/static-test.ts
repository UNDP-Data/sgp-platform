import { expect, test as base } from "@playwright/test";

const PUBLIC_AI_PATTERN = "https://sea-ai-api.azurewebsites.net/pages/sgp-ai/**";

export const test = base.extend<{ mockPublicAi: void }>({
  mockPublicAi: [async ({ page }, use) => {
    await page.route(PUBLIC_AI_PATTERN, async (route) => {
      const path = new URL(route.request().url()).pathname;
      if (path.endsWith("/status")) {
        await route.fulfill({ json: { corpus_ready: true, document_count: 29_384 } });
        return;
      }
      if (path.endsWith("/relevance-map")) {
        await route.fulfill({ json: { documents: [] } });
        return;
      }
      if (path.endsWith("/model")) {
        await route.fulfill({
          contentType: "application/x-ndjson",
          body: `${JSON.stringify({ content: "Deterministic browser-test response.", documents: [], ideas: [] })}\n`
        });
        return;
      }
      await route.fulfill({ status: 404, json: { error: "Unknown browser-test AI route." } });
    });
    await use();
  }, { auto: true }]
});

export { expect };
