import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { calculateAmrSnapshot } from "../src/operations/operationalData";
import { createBackendApp } from "./app";
import { backendConfig } from "./config";

const directory = mkdtempSync(path.join(tmpdir(), "sgp-amr-output-http-"));
const app = createBackendApp(backendConfig({
  dataDir: directory,
  databasePath: path.join(directory, "test.sqlite3"),
  filesDir: path.join(directory, "evidence")
}));

async function session(base: string, role: string) {
  const response = await fetch(`${base}/api/auth/session`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ role })
  });
  assert.equal(response.status, 201);
  return (await response.json() as { session: { token: string } }).session.token;
}

const authorization = (token: string, extra: Record<string, string> = {}) => ({ Authorization: `Bearer ${token}`, ...extra });
const outputMime: Record<string, string> = {
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  pdf: "application/pdf",
  json: "application/json"
};

try {
  const state = app.database.state();
  const reportIndex = state.operations.countryReports.findIndex((report) => report.id === "AMR-KEN-2026");
  const report = state.operations.countryReports[reportIndex];
  const cycle = state.operations.reportingCycles.find((item) => item.id === report.cycleId)!;
  state.operations.countryReports[reportIndex] = {
    ...report,
    status: "Locked",
    snapshot: calculateAmrSnapshot(report, "2026-08-22T10:00:00.000Z", cycle)
  };
  app.database.writeState(state);

  await new Promise<void>((resolve) => app.server.listen(0, "127.0.0.1", resolve));
  const base = `http://127.0.0.1:${(app.server.address() as AddressInfo).port}`;
  const cpmt = await session(base, "cpmt");
  const platform = await session(base, "platform-admin");
  const outputResponse = await fetch(`${base}/api/operations/countryReports/${report.id}/outputs`, {
    method: "POST",
    headers: authorization(cpmt, {
      "Content-Type": "application/json",
      "Idempotency-Key": "HTTP-AMR-IMMUTABLE-OUTPUTS"
    }),
    body: JSON.stringify({ expectedVersion: report.version, reason: "Generate persisted HTTP output artifacts" })
  });
  assert.equal(outputResponse.status, 200, await outputResponse.clone().text());
  const generated = await outputResponse.json() as Record<string, any>;
  const outputs = generated.result.manifest.outputs as Array<Record<string, any>>;
  assert.deepEqual(outputs.map((output) => output.format), ["docx", "xlsx", "pdf", "json"]);

  const retained = new Map<string, Buffer>();
  for (const output of outputs) {
    const url = `${base}/api/operations/countryReports/${report.id}/outputs/${output.id}/content`;
    const first = await fetch(url, { headers: authorization(cpmt) });
    assert.equal(first.status, 200, await first.clone().text());
    assert.match(first.headers.get("content-type") || "", new RegExp(`^${outputMime[output.format].replaceAll("+", "\\+")}`));
    const firstBytes = Buffer.from(await first.arrayBuffer());
    assert.equal(firstBytes.length, output.size);
    assert.equal(`sha256:${createHash("sha256").update(firstBytes).digest("hex")}`, output.checksum);
    retained.set(output.id, firstBytes);

    const second = await fetch(url, { headers: authorization(cpmt) });
    assert.equal(second.status, 200, await second.clone().text());
    assert.deepEqual(Buffer.from(await second.arrayBuffer()), firstBytes);
  }

  const reopen = await fetch(`${base}/api/operations/countryReports/${report.id}/reopen`, {
    method: "POST",
    headers: authorization(platform, { "Content-Type": "application/json" }),
    body: JSON.stringify({
      expectedVersion: generated.result.report.version,
      reason: "Create a governed successor while retaining immutable output artifacts"
    })
  });
  assert.equal(reopen.status, 200, await reopen.clone().text());

  for (const output of outputs) {
    const response = await fetch(`${base}/api/operations/countryReports/${report.id}/outputs/${output.id}/content`, { headers: authorization(cpmt) });
    assert.equal(response.status, 200, await response.clone().text());
    assert.deepEqual(Buffer.from(await response.arrayBuffer()), retained.get(output.id));
  }

  console.log("AMR output HTTP smoke passed: actual-byte checksum, JSON-as-file MIME, repeat download and retained post-supersession download.");
} finally {
  await new Promise<void>((resolve) => app.server.close(() => resolve()));
  app.database.close();
  rmSync(directory, { recursive: true, force: true });
}
