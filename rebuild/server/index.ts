import path from 'node:path';
import { createCoreServer } from './app';
import { Store } from './store';
import { createReviewDataset } from '../testing/review';
import { prepareDemonstration } from '../testing/demonstration';
const port = Number(process.env.PORT || process.env.SGP_BACKEND_PORT || 8787);
const review = process.env.SGP_CORE_DATASET !== 'compact';
const store = new Store(process.env.SGP_CORE_DATABASE || path.resolve(review ? '.local/rebuild/review-complete-v1.sqlite' : '.local/rebuild/sgp-core.sqlite'),review ? () => { const dataset = createReviewDataset(process.env.SGP_REVIEW_DATE || new Date().toISOString().slice(0, 10)); prepareDemonstration(dataset.state); return dataset; } : undefined);
// The local demonstration starts from its seed data each time, so records written by an older version of the code are not carried into a newer one.
if (process.env.SGP_DEMO_RESET_ON_START === '1') { try { store.reseed(); console.log('Demonstration data reset at start.'); } catch (error) { console.error('Demonstration reset failed:', (error as Error).message); } }
const { server } = createCoreServer(store, { staticRoot: path.resolve('dist') });
// HOST=0.0.0.0 when the demonstration is hosted; the default stays local-only.
const host = process.env.HOST || '127.0.0.1';
server.listen(port, host, () => console.log(`SGP Core local workspace: http://${host}:${port}/core`));
// A hosted demonstration returns to its starting data on a schedule, so every reviewer finds the same records.
const resetHours = Number(process.env.SGP_DEMO_RESET_HOURS || 0);
if (resetHours > 0) setInterval(() => { try { store.reseed(); console.log('Demonstration data reset.'); } catch (error) { console.error('Demonstration reset failed:', (error as Error).message); } }, resetHours * 3600000).unref();
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.once(signal, () => server.close(() => { store.close(); process.exit(0); }));
