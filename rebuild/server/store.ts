import { randomBytes, createHash } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import type { DatabaseSync as DatabaseType } from 'node:sqlite';
const { DatabaseSync } = createRequire(import.meta.url)('node:sqlite') as typeof import('node:sqlite');
import type { Account, CoreState } from '../shared/model';
import { effectiveProjectPlan } from '../shared/plan';
import { createFixtures } from '../shared/fixtures';

export type SeedFile = { id: string; bytes: Buffer; mime: string; name: string };
export type StoreSeed = { state: CoreState; files: SeedFile[]; manifest?: unknown };

export class CoreError extends Error {
  constructor(public status: number, message: string, public code = 'INVALID_REQUEST', public details?: string[]) { super(message); }
}

export class Store {
  readonly db: DatabaseType;
  constructor(public databasePath: string = path.resolve('.local/rebuild/sgp-core.sqlite'), private readonly seed?: () => StoreSeed) {
    if (databasePath !== ':memory:') mkdirSync(path.dirname(databasePath), { recursive: true });
    this.db = new DatabaseSync(databasePath);
    this.db.exec(`PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;
      CREATE TABLE IF NOT EXISTS core_state(id INTEGER PRIMARY KEY CHECK(id=1), value TEXT NOT NULL, revision INTEGER NOT NULL DEFAULT 1);
      CREATE TABLE IF NOT EXISTS core_sessions(token_hash TEXT PRIMARY KEY, account_id TEXT NOT NULL, expires_at TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS core_files(id TEXT PRIMARY KEY, bytes BLOB NOT NULL, mime TEXT NOT NULL, name TEXT NOT NULL, checksum TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS core_dataset(id INTEGER PRIMARY KEY CHECK(id=1), manifest TEXT NOT NULL);
    `);
    this.seedIfEmpty();
  }
  /** Return the database to its starting data. Used by the demonstration reset; sessions and uploaded files are cleared too. */
  reseed() { this.db.exec('DELETE FROM core_state; DELETE FROM core_sessions; DELETE FROM core_files; DELETE FROM core_dataset;'); this.seedIfEmpty(); }
  private seedIfEmpty() {
    const seed = this.seed;
    if (!this.db.prepare('SELECT id FROM core_state WHERE id=1').get()) {
      if (seed) {
        const initial = seed();
        this.db.exec('BEGIN IMMEDIATE');
        try {
          for (const file of initial.files) this.putFile(file.id, file.bytes, file.mime, file.name);
          this.db.prepare('INSERT INTO core_state(id,value) VALUES (1,?)').run(JSON.stringify(initial.state));
          if (initial.manifest) this.db.prepare('INSERT INTO core_dataset(id,manifest) VALUES (1,?)').run(JSON.stringify(initial.manifest));
          this.db.exec('COMMIT');
        } catch (error) { this.db.exec('ROLLBACK'); this.db.close(); throw error; }
      } else {
      const initial = createFixtures();
      for (const asset of initial.assets) for (const version of asset.versions) {
        if (!version.fileKey) continue;
        const bytes = Buffer.from(`${asset.name}\n\nSynthetic field notes for local testing.\nCommunity observations: native seedlings established; northern plot follow-up due.\nNext visit: 28 October 2026.\n`);
        version.bytes = bytes.length; version.checksum = createHash('sha256').update(bytes).digest('hex');
        this.putFile(version.fileKey, bytes, version.mime, version.name);
      }
      this.db.prepare('INSERT INTO core_state(id,value) VALUES (1,?)').run(JSON.stringify(initial));
      }
    }
  }
  read(): CoreState { const state = JSON.parse((this.db.prepare('SELECT value FROM core_state WHERE id=1').get() as { value: string }).value) as CoreState; state.projects = state.projects.map(project => effectiveProjectPlan(project, new Date().toISOString().slice(0, 10))); return state; }
  revision(): number { return (this.db.prepare('SELECT revision FROM core_state WHERE id=1').get() as { revision: number }).revision; }
  mutate<T>(account: Account, action: string, target: string, fn: (state: CoreState) => T): T {
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const state = this.read(); const result = fn(state);
      const value = result as { history?: CoreState['audit']; project?: { history?: CoreState['audit'] }; application?: { history?: CoreState['audit'] } } | null; const event = value?.history?.at(-1) || value?.project?.history?.at(-1) || value?.application?.history?.at(-1);
      state.audit.push({ id: `AUD-${randomBytes(6).toString('hex')}`, at: new Date().toISOString(), actorId: account.id, actorName: account.name, assignmentId: event?.actorId === account.id ? event.assignmentId : account.assignments.length === 1 ? account.assignments[0].id : '', action, summary: action, target } as CoreState['audit'][number]);
      this.db.prepare('UPDATE core_state SET value=?,revision=revision+1 WHERE id=1').run(JSON.stringify(state));
      this.db.exec('COMMIT'); return result;
    } catch (error) { this.db.exec('ROLLBACK'); throw error; }
  }
  createSession(accountId: string) {
    const account = this.read().accounts.find(a => a.id === accountId);
    if (!account) throw new CoreError(400, 'Choose an available local account.');
    const token = randomBytes(32).toString('hex'); const expires = new Date(Date.now() + 12 * 3600000).toISOString();
    this.db.prepare('INSERT INTO core_sessions VALUES (?,?,?)').run(this.hash(token), accountId, expires);
    return { token, account, expiresAt: expires };
  }
  account(token: string) {
    const session = this.db.prepare('SELECT account_id FROM core_sessions WHERE token_hash=? AND expires_at>?').get(this.hash(token), new Date().toISOString()) as { account_id: string } | undefined;
    const account = session && this.read().accounts.find(a => a.id === session.account_id);
    if (!account) throw new CoreError(401, 'Sign in to continue.', 'SESSION_REQUIRED');
    return account;
  }
  deleteSession(token: string) { this.db.prepare('DELETE FROM core_sessions WHERE token_hash=?').run(this.hash(token)); }
  sessionCount() { return Number((this.db.prepare('SELECT COUNT(*) count FROM core_sessions WHERE expires_at>?').get(new Date().toISOString()) as { count: number }).count); }
  putFile(id: string, bytes: Buffer, mime: string, name: string) {
    const checksum = createHash('sha256').update(bytes).digest('hex');
    this.db.prepare('INSERT INTO core_files VALUES (?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET bytes=excluded.bytes,mime=excluded.mime,name=excluded.name,checksum=excluded.checksum').run(id, bytes, mime, name, checksum);
    return checksum;
  }
  file(id: string) { const row = this.db.prepare('SELECT * FROM core_files WHERE id=?').get(id) as { bytes: Uint8Array; mime: string; name: string; checksum: string } | undefined; return row ? { ...row, bytes: Buffer.from(row.bytes) } : null; }
  storageBytes() { return Number((this.db.prepare('SELECT COALESCE(SUM(length(bytes)),0) total FROM core_files').get() as { total: number }).total); }
  close() { this.db.close(); }
  private hash(token: string) { return createHash('sha256').update(token).digest('hex'); }
}
