import { createHash, randomBytes } from 'node:crypto';
import type { Account, CoreState } from '../shared/model';
import { effectiveProjectPlan } from '../shared/plan';

/**
 * The store of the browser preview. It keeps the same record as `server/store.ts` in memory in place of SQLite,
 * and reports what changed after each request so the worker can keep a copy in the browser's own storage.
 * The preview bundle uses this file wherever the service imports `./store`.
 */
export type SeedFile = { id: string; bytes: Uint8Array; mime: string; name: string };
export type StoreSeed = { state: CoreState; files: SeedFile[]; manifest?: unknown };
export type StoredFile = { id: string; bytes: Uint8Array; mime: string; name: string; checksum: string };
export type StoredSession = { hash: string; accountId: string; expiresAt: string };
export type StoreSnapshot = { value: string; revision: number; manifest?: unknown; sessions: StoredSession[]; files: StoredFile[] };
export type StoreChanges = { reset: boolean; state?: { value: string; revision: number; manifest?: unknown }; sessions?: StoredSession[]; files: StoredFile[] };

export class CoreError extends Error {
  constructor(public status: number, message: string, public code = 'INVALID_REQUEST', public details?: string[]) { super(message); }
}

export class Store {
  private value = ''; private current = 1; private manifest: unknown; private sessions = new Map<string, StoredSession>(); private files = new Map<string, StoredFile>();
  private changes: StoreChanges = { reset: false, files: [] };
  constructor(public databasePath: string = ':browser:', private readonly seed?: () => StoreSeed, snapshot?: StoreSnapshot) {
    if (snapshot) { this.value = snapshot.value; this.current = snapshot.revision; this.manifest = snapshot.manifest; for (const session of snapshot.sessions) this.sessions.set(session.hash, session); for (const file of snapshot.files) this.files.set(file.id, file); }
    else this.reseed();
  }
  /** Return to the starting data. Sessions and uploaded files are cleared too. */
  reseed() {
    if (!this.seed) throw new Error('The browser preview needs its starting data.');
    const initial = this.seed();
    this.sessions.clear(); this.files.clear(); this.changes = { reset: true, files: [], sessions: [] };
    for (const file of initial.files) this.putFile(file.id, file.bytes, file.mime, file.name);
    this.value = JSON.stringify(initial.state); this.current = 1; this.manifest = initial.manifest; this.touch();
  }
  private touch() { this.changes.state = { value: this.value, revision: this.current, manifest: this.manifest }; }
  /** What changed since the last call, for the worker to write to browser storage. */
  takeChanges(): StoreChanges | null { const changes = this.changes; if (!changes.reset && !changes.state && !changes.sessions && !changes.files.length) return null; this.changes = { reset: false, files: [] }; return changes; }
  snapshot(): StoreSnapshot { return { value: this.value, revision: this.current, manifest: this.manifest, sessions: [...this.sessions.values()], files: [...this.files.values()] }; }
  read(): CoreState { const state = JSON.parse(this.value) as CoreState; state.projects = state.projects.map(project => effectiveProjectPlan(project, new Date().toISOString().slice(0, 10))); return state; }
  revision(): number { return this.current; }
  mutate<T>(account: Account, action: string, target: string, fn: (state: CoreState) => T): T {
    const state = this.read(); const result = fn(state);
    const value = result as { history?: CoreState['audit']; project?: { history?: CoreState['audit'] }; application?: { history?: CoreState['audit'] } } | null; const event = value?.history?.at(-1) || value?.project?.history?.at(-1) || value?.application?.history?.at(-1);
    state.audit.push({ id: `AUD-${randomBytes(6).toString('hex')}`, at: new Date().toISOString(), actorId: account.id, actorName: account.name, assignmentId: event?.actorId === account.id ? event.assignmentId : account.assignments.length === 1 ? account.assignments[0].id : '', action, summary: action, target } as CoreState['audit'][number]);
    this.value = JSON.stringify(state); this.current += 1; this.touch(); return result;
  }
  createSession(accountId: string) {
    const account = this.read().accounts.find(a => a.id === accountId);
    if (!account) throw new CoreError(400, 'Choose an available local account.');
    const token = randomBytes(32).toString('hex'); const expires = new Date(Date.now() + 12 * 3600000).toISOString();
    this.sessions.set(this.hash(token), { hash: this.hash(token), accountId, expiresAt: expires }); this.changes.sessions = [...this.sessions.values()];
    return { token, account, expiresAt: expires };
  }
  account(token: string) {
    const session = this.sessions.get(this.hash(token));
    const account = session && session.expiresAt > new Date().toISOString() ? this.read().accounts.find(a => a.id === session.accountId) : undefined;
    if (!account) throw new CoreError(401, 'Sign in to continue.', 'SESSION_REQUIRED');
    return account;
  }
  deleteSession(token: string) { if (this.sessions.delete(this.hash(token))) this.changes.sessions = [...this.sessions.values()]; }
  sessionCount() { const now = new Date().toISOString(); return [...this.sessions.values()].filter(session => session.expiresAt > now).length; }
  putFile(id: string, bytes: Uint8Array, mime: string, name: string) {
    const checksum = createHash('sha256').update(bytes).digest('hex'); const file = { id, bytes, mime, name, checksum };
    this.files.set(id, file); this.changes.files.push(file); return checksum;
  }
  file(id: string) { const row = this.files.get(id); return row ? { ...row, bytes: Buffer.from(row.bytes) } : null; }
  storageBytes() { let total = 0; for (const file of this.files.values()) total += file.bytes.length; return total; }
  close() { /* nothing is held open */ }
  private hash(token: string) { return createHash('sha256').update(token).digest('hex'); }
}
