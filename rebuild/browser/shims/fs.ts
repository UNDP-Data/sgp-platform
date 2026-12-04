import { BrowserBuffer } from './buffer';
/** Read-only files for the browser preview: the sample originals built into the bundle and anything fetched at start. Looked up by file name. */
const files = new Map<string, Uint8Array>();
const nameOf = (value: unknown) => String(value).replace(/\/+$/, '').split('/').pop() || '';
export function provideFile(name: string, bytes: Uint8Array) { files.set(nameOf(name), bytes); }
export function readFileSync(name: unknown, encoding?: unknown): any {
  const bytes = files.get(nameOf(name)); if (!bytes) throw Object.assign(new Error(`ENOENT: ${nameOf(name)} is not part of the browser preview.`), { code: 'ENOENT' });
  const buffer = BrowserBuffer.from(bytes); return encoding ? buffer.toString(typeof encoding === 'string' ? encoding : (encoding as { encoding?: string }).encoding) : buffer;
}
export function existsSync(name: unknown) { return files.has(nameOf(name)); }
export function statSync(name: unknown): never { throw Object.assign(new Error(`ENOENT: ${nameOf(name)}`), { code: 'ENOENT' }); }
export function mkdirSync() { /* nothing to create */ }
export function writeFileSync(): never { throw new Error('The browser preview does not write files.'); }
export function mkdtempSync(): never { throw new Error('The browser preview does not write files.'); }
export default { readFileSync, existsSync, statSync, mkdirSync, writeFileSync, mkdtempSync };
