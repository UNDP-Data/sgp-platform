import { describe, expect, it } from 'vitest';
import { createBackend, type BackendResponse } from '../browser/backend';
import { Store as BrowserStore } from '../browser/store';
import { BrowserBuffer } from '../browser/shims/buffer';
import { createHash as browserHash, randomBytes as browserRandom, timingSafeEqual as browserEqual } from '../browser/shims/crypto';
import browserPath from '../browser/shims/path';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { Store } from '../server/store';
import { memorySummary, relationalSummary } from '../server/relational';
import { createReviewDataset } from '../testing/review';
import { prepareDemonstration } from '../testing/demonstration';

const json = (response: BackendResponse) => JSON.parse(new TextDecoder().decode(response.body!));
const DATE = '2026-12-03';
function open(snapshot?: ReturnType<BrowserStore['snapshot']>) {
  const backend = createBackend({ date: DATE, snapshot }); const tokens: Record<string, string> = {};
  const call = async (account: string, url: string, method = 'GET', body?: unknown) => {
    tokens[account] ||= json(await backend.answer({ method: 'POST', url: '/api/core/session', headers: { 'Content-Type': 'application/json' }, body: new TextEncoder().encode(JSON.stringify({ accountId: account })) })).token;
    return backend.answer({ method, url: `/api/core${url}`, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokens[account]}` }, body: body === undefined ? null : new TextEncoder().encode(JSON.stringify(body)) });
  };
  return { ...backend, call, tokens };
}

describe('the service inside the browser', () => {
  it('answers the same requests as the server, from the same starting data', async () => {
    const { store, answer, call } = open();
    const health = await answer({ method: 'GET', url: '/api/core/health' }); expect(health.status).toBe(200); expect(json(health).status).toBe('ok');
    const accounts = json(await answer({ method: 'GET', url: '/api/core/session' })); expect((accounts.accounts || accounts).length).toBeGreaterThan(10);
    const boot = json(await call('amina', '/bootstrap')); expect(boot.account.id).toBe('amina'); expect(boot.projects.length).toBeGreaterThan(3);
    // The local server on the same date starts from the same record.
    const server = new Store(':memory:', () => { const dataset = createReviewDataset(DATE); prepareDemonstration(dataset.state); return dataset; });
    try { const strip = (state: ReturnType<Store['read']>) => JSON.stringify(state).replace(/"(at|createdAt|updatedAt|generatedAt)":"[^"]*"/g, '"$1":""'); expect(strip(store.read() as never).length).toBe(strip(server.read()).length); expect(store.storageBytes()).toBe(server.storageBytes()); expect(memorySummary(store as never)).toEqual({ ...relationalSummary(server), rebuilt: true }); }
    finally { server.close(); }
    const summary = json(await answer({ method: 'GET', url: '/api/core/public/summary' })); expect(summary).toMatchObject({ grants: store.read().projects.length, countries: 6 }); expect(summary.approvedUsd).toBeGreaterThan(100000);
    expect((await answer({ method: 'GET', url: '/api/core/bootstrap' })).status).toBe(401);
    expect((await answer({ method: 'GET', url: '/api/unknown' })).status).toBe(404);
  });

  it('saves a change, records it in the audit trail and reports it for browser storage', async () => {
    const { store, call } = open(); store.takeChanges();
    const before = store.revision(), audit = store.read().audit.length;
    const saved = await call('amina', '/structure/enquiries', 'POST', { countryCode: 'KEN', channel: 'Phone', organizationName: 'Lamu Beach Wardens', summary: 'Asked about turtle nesting patrols.' });
    expect(saved.status, new TextDecoder().decode(saved.body!)).toBe(200);
    expect(store.revision()).toBe(before + 1); expect(store.read().audit.length).toBe(audit + 1);
    const changes = store.takeChanges()!; expect(changes.reset).toBe(false); expect(changes.state!.revision).toBe(before + 1); expect(changes.sessions!.length).toBe(1); expect(store.takeChanges()).toBeNull();
    // A refused request changes nothing.
    const refused = await call('viewer', '/structure/enquiries', 'POST', { countryCode: 'KEN', channel: 'Phone', organizationName: 'x', summary: 'y' }); expect(refused.status).toBeGreaterThanOrEqual(400); expect(store.revision()).toBe(before + 1);
  });

  it('carries on from what the browser kept, and returns to the starting data on reset', async () => {
    const first = open();
    await first.call('amina', '/structure/enquiries', 'POST', { countryCode: 'KEN', channel: 'Phone', organizationName: 'Lamu Beach Wardens', summary: 'Asked about turtle nesting patrols.' });
    const kept = first.store.snapshot(), again = createBackend({ snapshot: structuredClone(kept) });
    expect(again.store.revision()).toBe(first.store.revision());
    const boot = await again.answer({ method: 'GET', url: '/api/core/bootstrap', headers: { Authorization: `Bearer ${first.tokens.amina}` } }); expect(boot.status).toBe(200);
    const reset = await first.call('admin', '/demo/reset', 'POST', {}); expect(reset.status, new TextDecoder().decode(reset.body!)).toBe(200);
    expect(first.store.revision()).toBe(1); const changes = first.store.takeChanges()!; expect(changes.reset).toBe(true); expect(changes.files.length).toBeGreaterThan(20);
    expect((await first.answer({ method: 'GET', url: '/api/core/bootstrap', headers: { Authorization: `Bearer ${first.tokens.amina}` } })).status).toBe(401);
  });

  it('serves files, exports, the data API and the MCP endpoint', async () => {
    const { store, answer, call, tokens } = open();
    const boot = json(await call('amina', '/bootstrap')); const asset = boot.assets.find((a: { versions: unknown[] }) => a.versions.length);
    const file = await call('amina', `/assets/${asset.id}/download`); expect(file.status).toBe(200); expect(file.body!.length).toBeGreaterThan(10); expect(file.headers['content-disposition']).toContain('attachment');
    const zip = await call('amina', `/projects/${boot.projects[0].id}/export`); expect(zip.status).toBe(200); expect(String.fromCharCode(...zip.body!.subarray(0, 2))).toBe('PK');
    const upload = await answer({ method: 'POST', url: `/api/core/assets?projectId=${boot.projects[0].id}`, headers: { Authorization: `Bearer ${tokens.amina}`, 'Content-Type': 'text/plain', 'X-File-Name': 'note.txt' }, body: new TextEncoder().encode('Field note') });
    expect([200, 201, 400, 415, 422]).toContain(upload.status);
    const data = await answer({ method: 'GET', url: '/api/data/v1' }); expect([200, 401]).toContain(data.status);
    const mcp = await answer({ method: 'POST', url: '/mcp', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokens.amina}` }, body: new TextEncoder().encode(JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' })) });
    expect(mcp.status).toBe(200); expect(json(mcp).result.tools.length).toBeGreaterThan(2);
    const tables = json(await call('it', '/admin/tables')); expect(tables.tables.find((t: { name: string }) => t.name === 'rel_project').rows).toBe(store.read().projects.length);
  });
});

describe('the stand-ins for Node modules in the browser bundle', () => {
  it('hashes, encodes and joins paths as Node does', () => {
    for (const text of ['', 'abc', 'Karibu — SGP Kenya', 'x'.repeat(55), 'y'.repeat(56), 'z'.repeat(1000)]) expect(browserHash('sha256').update(text).digest('hex')).toBe(createHash('sha256').update(text).digest('hex'));
    const bytes = new Uint8Array(70000).map((_, i) => (i * 31) % 256);
    expect(browserHash('sha256').update(bytes).digest('hex')).toBe(createHash('sha256').update(bytes).digest('hex'));
    expect(browserHash('sha256').update('a').update('b').digest('hex')).toBe(createHash('sha256').update('ab').digest('hex'));
    expect(BrowserBuffer.from(bytes).toString('base64')).toBe(Buffer.from(bytes).toString('base64')); expect(BrowserBuffer.from(bytes).toString('hex')).toBe(Buffer.from(bytes).toString('hex'));
    expect([...BrowserBuffer.from(Buffer.from(bytes).toString('base64'), 'base64')]).toEqual([...bytes]); expect([...BrowserBuffer.from('00ff10', 'hex')]).toEqual([0, 255, 16]);
    expect(BrowserBuffer.from('Sénégal ✓').toString()).toBe('Sénégal ✓'); expect(BrowserBuffer.from('Sénégal').toString('latin1')).toBe(Buffer.from('Sénégal').toString('latin1'));
    expect(BrowserBuffer.concat([BrowserBuffer.from('ab'), BrowserBuffer.from('cd')]).toString()).toBe('abcd'); expect((BrowserBuffer.from('abcdef').subarray(1, 3) as BrowserBuffer).toString('latin1')).toBe('bc');
    expect(browserRandom(6).toString('hex')).toMatch(/^[0-9a-f]{12}$/); expect(browserEqual(BrowserBuffer.from('abc'), BrowserBuffer.from('abc'))).toBe(true); expect(browserEqual(BrowserBuffer.from('abc'), BrowserBuffer.from('abd'))).toBe(false);
    for (const parts of [['a', 'b', '../c'], ['/x/y', './z.pdf'], ['public/generated', 'geo.json']]) { expect(browserPath.join(...parts)).toBe(path.posix.join(...parts)); }
    expect(browserPath.resolve('/root', './a/b')).toBe(path.posix.resolve('/root', './a/b')); expect(browserPath.basename('/a/b/report v2.pdf')).toBe('report v2.pdf'); expect(browserPath.extname('a/b.tar.gz')).toBe('.gz'); expect(browserPath.dirname('/a/b/c.txt')).toBe('/a/b');
  });
});
