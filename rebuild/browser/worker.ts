import './preload';
import { provideFile } from './shims/fs';
import { createBackend, type BackendRequest, type BackendResponse } from './backend';
import type { StoreChanges, StoreSnapshot, StoredFile, StoredSession } from './store';

/**
 * The worker of the static preview. It answers the interface's requests with the same service code the Node server runs,
 * and keeps the record in this browser's storage so a reload carries on where the person left off.
 * The record returns to its starting data when a new version is published, after a week, or when someone resets it.
 */
const BUILD = __SGP_BUILD__, DATABASE = 'sgp-backend-preview', KEEP_DAYS = 7;
type Meta = { build: string; revision: number; manifest?: unknown; seededAt: number };
const scope = self as unknown as { postMessage(message: unknown, transfer?: Transferable[]): void; onmessage: ((event: MessageEvent) => void) | null; location: Location };

const settle = (transaction: IDBTransaction) => new Promise<void>((resolve, reject) => { transaction.oncomplete = () => resolve(); transaction.onerror = transaction.onabort = () => reject(transaction.error); });
const read = <T>(request: IDBRequest<T>) => new Promise<T>((resolve, reject) => { request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); });
function openDatabase() { return new Promise<IDBDatabase>((resolve, reject) => { const request = indexedDB.open(DATABASE, 1); request.onupgradeneeded = () => { request.result.createObjectStore('kv'); request.result.createObjectStore('files', { keyPath: 'id' }); }; request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); }); }
async function load(database: IDBDatabase): Promise<{ snapshot: StoreSnapshot; meta: Meta } | null> {
  const transaction = database.transaction(['kv', 'files'], 'readonly'), kv = transaction.objectStore('kv');
  const [meta, value, sessions, files] = await Promise.all([read(kv.get('meta')) as Promise<Meta | undefined>, read(kv.get('state')) as Promise<string | undefined>, read(kv.get('sessions')) as Promise<StoredSession[] | undefined>, read(transaction.objectStore('files').getAll()) as Promise<StoredFile[]>]);
  if (!meta || !value || meta.build !== BUILD || Date.now() - meta.seededAt > KEEP_DAYS * 86400000) return null;
  return { snapshot: { value, revision: meta.revision, manifest: meta.manifest, sessions: sessions || [], files }, meta };
}
async function save(database: IDBDatabase, changes: StoreChanges, seededAt: number) {
  const transaction = database.transaction(['kv', 'files'], 'readwrite'), kv = transaction.objectStore('kv'), files = transaction.objectStore('files');
  if (changes.reset) files.clear();
  if (changes.state) { kv.put(changes.state.value, 'state'); kv.put({ build: BUILD, revision: changes.state.revision, manifest: changes.state.manifest, seededAt } satisfies Meta, 'meta'); }
  if (changes.sessions) kv.put(changes.sessions, 'sessions');
  for (const file of changes.files) files.put(file);
  await settle(transaction);
}

let database: IDBDatabase | null = null, backend: ReturnType<typeof createBackend> | undefined, seededAt = Date.now(), stale = false;
// Another tab of the same preview has saved something: read the record again before answering the next request.
const channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(DATABASE);
if (channel) channel.onmessage = () => { stale = true; };

async function open() {
  let kept: Awaited<ReturnType<typeof load>> = null;
  try { database ||= await openDatabase(); kept = await load(database); } catch { database = null; }
  backend = createBackend({ snapshot: kept?.snapshot }); seededAt = kept?.meta.seededAt || Date.now(); stale = false;
  await persist(false);
}
async function persist(announce = true) {
  const changes = backend?.store.takeChanges(); if (!changes) return;
  if (changes.reset) seededAt = Date.now();
  if (!database) return;
  try { await save(database, changes, seededAt); if (announce) channel?.postMessage(changes.state?.revision || 0); } catch { /* storage is full or blocked: carry on in memory */ }
}
// The country outlines used to check coordinates are large, so they are fetched once the preview is running.
function fetchOutlines() { fetch(new URL('generated/portfolio/geo/world-countries.geojson', new URL('.', scope.location.href))).then(response => response.ok ? response.arrayBuffer() : null).then(bytes => { if (bytes) provideFile('world-countries.geojson', new Uint8Array(bytes)); }).catch(() => undefined); }

const unavailable = (message: string): BackendResponse => ({ status: 503, headers: { 'content-type': 'application/json; charset=utf-8' }, body: new TextEncoder().encode(JSON.stringify({ error: message, code: 'PREVIEW_UNAVAILABLE' })) });
let queue: Promise<unknown> = open().then(fetchOutlines).catch(() => undefined);
scope.onmessage = event => {
  const { id, request, control } = event.data as { id: number; request: BackendRequest; control?: 'reset' };
  queue = queue.then(async () => {
    let response: BackendResponse;
    try { if (stale || !backend) await open(); if (control === 'reset') { backend!.store.reseed(); response = { status: 200, headers: {}, body: null }; } else response = await backend!.answer(request); await persist(); }
    catch (error) { response = unavailable(`The preview could not answer in this browser. ${(error as Error).message || ''}`.trim()); }
    const body = response.body ? response.body.slice().buffer : null;
    scope.postMessage({ id, response: { status: response.status, headers: response.headers, body } }, body ? [body] : []);
  });
};
