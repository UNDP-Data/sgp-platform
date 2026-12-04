/** Disposable visual-review service. No application or persisted review-store configuration is read. */
import { createServer, type RequestListener } from 'node:http';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createCoreServer } from '../server/app';
import { Store } from '../server/store';
import { seedReviewStore } from '../testing/load';

const NativeDate = Date;
const reviewTime = NativeDate.parse('2026-10-21T12:00:00.000Z');
globalThis.Date = new Proxy(NativeDate, {
  construct(target, args) { return Reflect.construct(target, args.length ? args : [reviewTime]); },
  get(target, key, receiver) { return key === 'now' ? () => reviewTime : Reflect.get(target, key, receiver); },
});
const directory = mkdtempSync(path.join(tmpdir(), 'sgp-visual-review-'));
const database = path.join(directory, 'visual.sqlite');
let store: Store;
let application: RequestListener;
async function reset() {
  store?.close();
  for (const suffix of ['', '-wal', '-shm']) rmSync(database + suffix, { force: true });
  store = new Store(database);
  await seedReviewStore(store);
  application = createCoreServer(store).server.listeners('request')[0] as RequestListener;
}
await reset();
const server = createServer(async (req, res) => {
  if (new URL(req.url || '/', 'http://127.0.0.1').pathname === '/api/core/__visual/reset') {
    if (req.method !== 'POST' || req.headers['x-sgp-visual'] !== 'disposable-visual-review') { res.writeHead(403).end(); return; }
    try { await reset(); res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify({ ok: true, storage: 'temporary-file-backed-sqlite' })); }
    catch (error) { console.error(error); res.writeHead(500).end('Visual fixture reset failed'); }
    return;
  }
  application(req, res);
});
server.listen(8794, '127.0.0.1');
let closing = false;
function close() {
  if (closing) return;
  closing = true;
  server.close(() => { store.close(); rmSync(directory, { recursive: true, force: true }); process.exit(0); });
}
process.once('SIGTERM', close);
process.once('SIGINT', close);
