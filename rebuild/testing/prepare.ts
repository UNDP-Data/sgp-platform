import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { Store } from '../server/store';
import { createReviewDataset } from './review';

const output = path.resolve(process.argv[2] || '.local/rebuild/review-complete-v1.sqlite');
const dataset = createReviewDataset();
if (existsSync(output)) {
  console.error(`Existing database preserved: ${output}\nUse a new output filename to prepare another clean dataset.`);
  process.exitCode = 1;
} else {
  mkdirSync(path.dirname(output),{recursive:true});
  const store = new Store(output,() => dataset); store.close();
  const manifest = `${output}.manifest.json`;
  writeFileSync(manifest,JSON.stringify(dataset.manifest,null,2)+'\n');
  console.log(JSON.stringify({database:output,manifest,version:dataset.manifest.version,sha256:dataset.manifest.sha256,counts:dataset.manifest.counts},null,2));
}
