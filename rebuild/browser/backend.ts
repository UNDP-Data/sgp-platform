import { createCoreHandler } from '../server/app';
import type { Store as ServiceStore } from '../server/store';
import { createReviewDataset } from '../testing/review';
import { prepareDemonstration } from '../testing/demonstration';
import { Store, type StoreSnapshot } from './store';

/**
 * The service as a function: the same request handler the Node server uses, answering from the browser store.
 * The static preview on GitHub Pages runs this inside a web worker, so every page works without a server.
 */
export type BackendRequest = { method: string; url: string; headers?: Record<string, string>; body?: Uint8Array | null };
export type BackendResponse = { status: number; headers: Record<string, string>; body: Uint8Array | null };
const encoder = new TextEncoder();
const today = () => new Date().toISOString().slice(0, 10);

export function createBackend(options: { snapshot?: StoreSnapshot; date?: string } = {}) {
  // The same starting data as the local server: the review dataset with the demonstration's prepared records.
  const store = new Store(':browser:', () => { const dataset = createReviewDataset(options.date || today()); prepareDemonstration(dataset.state); return dataset; }, options.snapshot);
  const handler = createCoreHandler(store as unknown as ServiceStore);
  function answer(input: BackendRequest): Promise<BackendResponse> {
    return new Promise(resolve => {
      const headers: Record<string, string> = { host: 'preview.local' }; for (const [key, value] of Object.entries(input.headers || {})) headers[key.toLowerCase()] = value;
      delete headers.origin;
      const request = { method: input.method.toUpperCase(), url: input.url, headers, async *[Symbol.asyncIterator]() { if (input.body?.length) yield Buffer.from(input.body); } };
      let status = 200, sent: Record<string, string> = {}, done = false;
      const finish = (body: unknown) => { if (done) return; done = true; resolve({ status, headers: sent, body: body == null ? null : typeof body === 'string' ? encoder.encode(body) : body as Uint8Array }); };
      const response = {
        headersSent: false,
        setHeader(name: string, value: unknown) { sent[name.toLowerCase()] = String(value); return response; },
        writeHead(code: number, values?: Record<string, unknown>) { status = code; for (const [name, value] of Object.entries(values || {})) sent[name.toLowerCase()] = Array.isArray(value) ? value.join(', ') : String(value); response.headersSent = true; return response; },
        end(body?: unknown) { finish(body); return response; }
      };
      handler(request as never, response as never).then(() => { if (!done) { status = 500; finish(JSON.stringify({ error: 'Unable to complete this request.', code: 'INTERNAL_ERROR' })); } },
        () => { status = 500; sent = { 'content-type': 'application/json; charset=utf-8' }; finish(JSON.stringify({ error: 'Unable to complete this request.', code: 'INTERNAL_ERROR' })); });
    });
  }
  return { store, answer };
}
