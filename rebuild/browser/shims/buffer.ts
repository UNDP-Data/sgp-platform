/** The small part of Node's Buffer the service uses, for the browser preview. */
type Encoding = 'utf8' | 'utf-8' | 'hex' | 'base64' | 'latin1' | 'binary';
const encoder = new TextEncoder(), decoder = new TextDecoder();
export class BrowserBuffer extends Uint8Array {
  static from(value: unknown, encoding?: unknown): BrowserBuffer {
    if (typeof value === 'string') {
      const kind = (typeof encoding === 'string' ? encoding : 'utf8') as Encoding;
      if (kind === 'hex') { const out = new BrowserBuffer(value.length >> 1); for (let i = 0; i < out.length; i++) out[i] = parseInt(value.slice(i * 2, i * 2 + 2), 16); return out; }
      if (kind === 'base64') { const raw = atob(value.replace(/-/g, '+').replace(/_/g, '/')); const out = new BrowserBuffer(raw.length); for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i); return out; }
      if (kind === 'latin1' || kind === 'binary') { const out = new BrowserBuffer(value.length); for (let i = 0; i < value.length; i++) out[i] = value.charCodeAt(i) & 255; return out; }
      const bytes = encoder.encode(value); return new BrowserBuffer(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    }
    if (value instanceof ArrayBuffer) return new BrowserBuffer(value);
    if (ArrayBuffer.isView(value)) return new BrowserBuffer(value.buffer.slice(value.byteOffset, value.byteOffset + value.byteLength) as ArrayBuffer);
    const list = Array.from(value as ArrayLike<number>); const out = new BrowserBuffer(list.length); out.set(list); return out;
  }
  static alloc(size: number) { return new BrowserBuffer(size); }
  static allocUnsafe(size: number) { return new BrowserBuffer(size); }
  static isBuffer(value: unknown): value is BrowserBuffer { return value instanceof BrowserBuffer; }
  static byteLength(value: string | ArrayBufferView) { return typeof value === 'string' ? encoder.encode(value).length : value.byteLength; }
  static concat(parts: Uint8Array[], total = parts.reduce((sum, part) => sum + part.length, 0)) { const out = new BrowserBuffer(total); let at = 0; for (const part of parts) { out.set(part.subarray(0, Math.max(0, total - at)), at); at += part.length; } return out; }
  toString(encoding?: string): string {
    if (encoding === 'hex') { let out = ''; for (let i = 0; i < this.length; i++) out += this[i].toString(16).padStart(2, '0'); return out; }
    if (encoding === 'base64') { let raw = ''; for (let i = 0; i < this.length; i += 0x8000) raw += String.fromCharCode(...this.subarray(i, i + 0x8000)); return btoa(raw); }
    if (encoding === 'latin1' || encoding === 'binary') { let out = ''; for (let i = 0; i < this.length; i += 0x8000) out += String.fromCharCode(...this.subarray(i, i + 0x8000)); return out; }
    return decoder.decode(this);
  }
  equals(other: Uint8Array) { if (other.length !== this.length) return false; for (let i = 0; i < this.length; i++) if (this[i] !== other[i]) return false; return true; }
}
