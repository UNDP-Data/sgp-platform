import { createHash } from 'node:crypto';
import { createReviewState, REVIEW_DATASET_VERSION, REVIEW_DATE } from './dataset';
import { attachReviewAssets } from './assets';
import { assertReviewDataset } from './validate';
import { daysBetween, shiftDates } from '../shared/dates';

/** One reproducible source for the browsable workspace and end-to-end tests. */
/** The records are written around REVIEW_DATE. Given a later reference date, every date moves forward by the difference so the sample stays current. */
export function createReviewDataset(referenceDate: string = REVIEW_DATE) {
  const built = attachReviewAssets(createReviewState()), files = built.files;
  const checks = assertReviewDataset(built.state, files);
  const state = shiftDates(built.state, Math.max(0, daysBetween(REVIEW_DATE, referenceDate)));
  if (state !== built.state) {
    // Frozen records carry a checksum of their content, so those are taken again once the dates have moved.
    const sha = (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex'), renamed = new Map<string, string>();
    for (const report of state.reports) if (report.snapshot) { const snapshot = report.snapshot as typeof report.snapshot & { indicatorDefinitions?: unknown }, next = `sha256:${sha({ cutoff: report.cutoff, projects: snapshot.projects, indicatorDefinitions: snapshot.indicatorDefinitions })}`; renamed.set(snapshot.checksum, next); snapshot.checksum = next; }
    for (const publication of state.publications) if (publication.portfolio && renamed.has(publication.portfolio.sourceChecksum)) publication.portfolio.sourceChecksum = renamed.get(publication.portfolio.sourceChecksum)!;
    for (const batch of state.financeSourceFixtures || []) { const project = state.projects.find(p => p.id === batch.projectId), rows = [...batch.rows].sort((x, y) => x.sourceId.localeCompare(y.sourceId)); for (const item of project?.finance.imports || []) if (item.batchId === batch.id) item.checksum = sha({ projectId: batch.projectId, asOf: batch.asOf, rows }); }
    assertReviewDataset(state, files);
  }
  const distinct = (values: string[]) => [...new Set(values)].sort();
  const fileManifest = files.map(file => ({ id:file.id, name:file.name, mime:file.mime, bytes:file.bytes.length, sha256:createHash('sha256').update(file.bytes).digest('hex') }));
  const counts = {
    countries: new Set(state.projects.map(p => p.countryCode)).size,
    accounts:state.accounts.length, projects:state.projects.length, applications:state.applications.length,
    calls:state.calls.length, organizations:state.organizations.length,
    activities:state.projects.reduce((n,p) => n + p.activities.length,0),
    observations:state.projects.reduce((n,p) => n + p.indicators.reduce((m,i) => m + i.observations.length,0),0),
    transactions:state.projects.reduce((n,p) => n + p.finance.transactions.length,0),
    paymentRequests:state.projects.reduce((n,p) => n + p.paymentRequests.length,0),
    reports:state.reports.length, publications:state.publications.length,
    assets:state.assets.length, fileVersions:files.length, fileBytes:files.reduce((n,f) => n + f.bytes.length,0),
    visits:state.projects.reduce((n,p) => n + p.visits.length,0),
    changes:state.projects.reduce((n,p) => n + p.changes.length,0),
    supportRequests:state.support.length, subscriptions:state.subscriptions.length,
    strategies:state.strategies.length, indicatorDefinitions:state.indicators.length,
  };
  const manifest = {
    id:'sgp-complete-review', version:REVIEW_DATASET_VERSION, referenceDate, synthetic:true,
    sha256:createHash('sha256').update(JSON.stringify({state,files:fileManifest})).digest('hex'),
    counts,
    coverage:{
      roles:distinct(state.accounts.flatMap(a => a.assignments.map(r => r.role))),
      countries:distinct(state.projects.map(p => p.countryCode)), agencies:distinct(state.projects.map(p => p.agencyId)),
      currencies:distinct(state.projects.map(p => p.currency)),
      projectStages:distinct(state.projects.map(p => p.status)),applicationStages:distinct(state.applications.map(a => a.status)),
      activityStages:distinct(state.projects.flatMap(p => p.activities.map(a => a.status))),
      reportStages:distinct(state.reports.map(r => r.status)), reportTypes:distinct(state.reports.map(r => r.kind)),
      publicationStages:distinct(state.publications.map(p => p.status)),publicationTypes:distinct(state.publications.map(p => p.kind)),
      assetTypes:distinct(state.assets.map(a => a.kind)), availability:distinct(state.assets.map(a => a.availability)),
    },
    checks:checks.map(({name,passed}) => ({name,passed})), files:fileManifest,
  };
  return { state, files, manifest };
}
export type ReviewManifest = ReturnType<typeof createReviewDataset>['manifest'];
