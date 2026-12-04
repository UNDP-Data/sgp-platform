import type { Store } from '../server/store';
import { createReviewDataset } from './review';

/** Explicit reset for disposable test stores only. Never exposed by the application API. */
export function seedReviewStore(store: Store) {
  const dataset = createReviewDataset();
  store.db.exec('BEGIN IMMEDIATE');
  try {
    store.db.exec('DELETE FROM core_sessions; DELETE FROM core_files; DELETE FROM core_state; DELETE FROM core_dataset;');
    for (const file of dataset.files) store.putFile(file.id,file.bytes,file.mime,file.name);
    store.db.prepare('INSERT INTO core_state(id,value,revision) VALUES (1,?,1)').run(JSON.stringify(dataset.state));
    store.db.prepare('INSERT INTO core_dataset(id,manifest) VALUES (1,?)').run(JSON.stringify(dataset.manifest));
    store.db.exec('COMMIT'); return dataset.manifest;
  } catch(error) { store.db.exec('ROLLBACK'); throw error; }
}
