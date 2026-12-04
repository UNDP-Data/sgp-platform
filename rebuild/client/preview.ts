import { withBase, withoutBase } from './base';

/**
 * The static preview. When the built site carries the browser service (scripts/build-browser-backend.mjs),
 * requests to the service are answered by a worker in this browser instead of a server.
 * Nothing leaves the browser: the record is kept in its storage and belongs to this visitor alone.
 */
declare global { interface Window { __SGP_BACKEND__?: string } }
type Reply = { status: number; headers: Record<string, string>; body: ArrayBuffer | null };
export const previewService = () => typeof window !== 'undefined' && window.__SGP_BACKEND__ || '';
/** True when this page is the static preview, with the service running in the browser. */
export const isPreview = () => Boolean(previewService());
const servicePath = (url: URL) => { if (url.origin !== location.origin) return ''; const path = withoutBase(url.pathname); return path.startsWith('/api/core/') || path === '/api/data/v1' || path.startsWith('/api/data/v1/') || path === '/mcp' ? path + url.search : ''; };

let started: Promise<void> | undefined, control: (name: 'reset') => Promise<void> = () => Promise.reject(new Error('The preview is not running.'));
/** Return this browser's copy of the sample data to its starting point. */
export const resetPreview = () => control('reset');
export function startPreview() { return started ||= start(); }
async function start() {
  const worker = new Worker(withBase(`/${previewService()}`)), waiting = new Map<number, { resolve(reply: Reply): void; reject(error: Error): void }>(); let next = 1;
  worker.onmessage = event => { const { id, response } = event.data as { id: number; response: Reply }; waiting.get(id)?.resolve(response); waiting.delete(id); };
  worker.onerror = () => { for (const entry of waiting.values()) entry.reject(new Error('The preview service stopped. Reload the page to start it again.')); waiting.clear(); };
  control = name => new Promise<void>((resolve, reject) => { const id = next++; waiting.set(id, { resolve: reply => reply.status === 200 ? resolve() : reject(new Error('The preview could not be reset.')), reject }); worker.postMessage({ id, control: name }); });
  const native = window.fetch.bind(window);
  const ask = async (request: Request, path: string) => {
    const body = request.method === 'GET' || request.method === 'HEAD' ? null : new Uint8Array(await request.arrayBuffer());
    if (request.signal.aborted) throw new DOMException('The request was cancelled.', 'AbortError');
    const id = next++, reply = await new Promise<Reply>((resolve, reject) => { waiting.set(id, { resolve, reject }); worker.postMessage({ id, request: { method: request.method, url: path, headers: Object.fromEntries(request.headers), body } }); });
    if (request.signal.aborted) throw new DOMException('The request was cancelled.', 'AbortError');
    return new Response([101, 204, 205, 304].includes(reply.status) ? null : reply.body, { status: reply.status, headers: reply.headers });
  };
  window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
    let request: Request; try { request = new Request(input, init); } catch { return native(input, init); }
    const path = servicePath(new URL(request.url)); return path ? ask(request, path) : native(input, init);
  };
  // File uploads use XMLHttpRequest for their progress bar; requests to the service are answered by the worker here as well.
  const NativeRequest = window.XMLHttpRequest;
  window.XMLHttpRequest = class extends NativeRequest {
    #path = ''; #method = 'GET'; #headers: Record<string, string> = {}; #reply: Reply | null = null; #stopped = false;
    open(method: string, url: string | URL, ...rest: unknown[]) { this.#path = servicePath(new URL(String(url), location.href)); this.#method = method; if (!this.#path) (super.open as (...args: unknown[]) => void)(method, url, ...rest); }
    setRequestHeader(name: string, value: string) { if (this.#path) this.#headers[name] = value; else super.setRequestHeader(name, value); }
    send(body?: Document | XMLHttpRequestBodyInit | null) {
      if (!this.#path) { super.send(body); return; }
      const size = body instanceof Blob ? body.size : 0;
      window.fetch(this.#path, { method: this.#method, headers: this.#headers, body: body as BodyInit | null | undefined }).then(async response => {
        if (this.#stopped) return; this.#reply = { status: response.status, headers: Object.fromEntries(response.headers), body: await response.arrayBuffer() };
        this.upload.dispatchEvent(new ProgressEvent('progress', { lengthComputable: size > 0, loaded: size, total: size })); this.dispatchEvent(new ProgressEvent('load')); this.dispatchEvent(new ProgressEvent('loadend'));
      }, () => { if (!this.#stopped) { this.dispatchEvent(new ProgressEvent('error')); this.dispatchEvent(new ProgressEvent('loadend')); } });
    }
    abort() { if (!this.#path) { super.abort(); return; } if (this.#stopped || this.#reply) return; this.#stopped = true; this.dispatchEvent(new ProgressEvent('abort')); this.dispatchEvent(new ProgressEvent('loadend')); }
    get status() { return this.#path ? this.#reply?.status || 0 : super.status; }
    get readyState() { return this.#path ? this.#reply ? 4 : 1 : super.readyState; }
    get responseText() { return this.#path ? this.#reply?.body ? new TextDecoder().decode(this.#reply.body) : '' : super.responseText; }
    get response() { return this.#path ? this.responseText : super.response; }
    getResponseHeader(name: string) { return this.#path ? this.#reply?.headers[name.toLowerCase()] ?? null : super.getResponseHeader(name); }
  };
  // Links that point the browser straight at the service (public downloads, the API description) are answered here too.
  document.addEventListener('click', event => {
    const anchor = (event.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null; if (!anchor || event.defaultPrevented) return;
    const path = servicePath(new URL(anchor.href)); if (!path) return;
    event.preventDefault();
    // A link that opens in a new tab is given the answer as a document of its own; anything else is saved as a file.
    if (anchor.target === '_blank' && !anchor.download) { const opened = window.open('', '_blank'); window.fetch(path).then(response => response.blob()).then(blob => { if (opened) opened.location.href = URL.createObjectURL(blob); }).catch(() => opened?.close()); return; }
    window.fetch(path).then(async response => { if (!response.ok) throw new Error('Unavailable'); const url = URL.createObjectURL(await response.blob()), link = document.createElement('a'); link.href = url; link.download = anchor.download || /filename\*?=(?:UTF-8'')?"?([^";]+)/i.exec(response.headers.get('content-disposition') || '')?.[1] || 'download'; link.click(); setTimeout(() => URL.revokeObjectURL(url), 10000); }).catch(() => undefined);
  });
  // Ask once before the pages load, so a browser that cannot run the service says so on the opening screen.
  const health = await window.fetch('/api/core/health'); if (!health.ok) throw new Error((await health.json().catch(() => ({}))).error || 'The preview could not start in this browser.');
}
