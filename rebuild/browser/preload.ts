import assets from 'sgp:assets';
import { BrowserBuffer } from './shims/buffer';
import { provideFile } from './shims/fs';

/** Runs before the service is loaded in the worker: the globals Node would provide, and the sample files the dataset reads. */
const scope = globalThis as unknown as { Buffer?: unknown; process?: unknown };
scope.Buffer ||= BrowserBuffer;
scope.process ||= { env: {}, argv: [] };
for (const [name, base64] of Object.entries(assets)) provideFile(name, BrowserBuffer.from(base64, 'base64'));
