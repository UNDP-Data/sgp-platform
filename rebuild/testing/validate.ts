import { createHash } from 'node:crypto';
import type { CoreState, IndicatorDefinition } from '../shared/model';
import { CORE_ROLES } from '../shared/model';
import type { SeedFile } from '../server/store';

export type DatasetCheck = { name: string; passed: boolean; errors: string[] };
export function validateReviewDataset(state: CoreState, files: SeedFile[]): DatasetCheck[] {
  const checks: DatasetCheck[] = [];
  function check(name: string, run: (assert: (condition: unknown, message: string) => void) => void) {
    const errors: string[] = []; run((condition, message) => { if (!condition) errors.push(message); });
    checks.push({ name, passed: errors.length === 0, errors });
  }
  const projects = new Map(state.projects.map(p => [p.id, p]));
  const applications = new Map(state.applications.map(p => [p.id, p]));
  const assets = new Map(state.assets.map(p => [p.id, p]));
  const accounts = new Set(state.accounts.map(a => a.id));
  const organizations = new Map(state.organizations.map(o => [o.id, o]));
  const fileMap = new Map(files.map(f => [f.id, f]));
  const indicatorIds = new Set(state.indicators.map(i => i.id));
  const sha = (bytes: Buffer | string) => createHash('sha256').update(bytes).digest('hex');
  check('Unique identifiers and valid source identities', assert => {
    for (const [key, values] of Object.entries(state)) {
      if (!Array.isArray(values) || !values.length || typeof values[0] !== 'object' || !('id' in values[0])) continue;
      const ids = values.map(v => 'id' in v ? v.id : undefined); assert(ids.every(Boolean) && new Set(ids).size === ids.length, `${key}: duplicate or missing identifier`);
    }
    assert(new Set(files.map(f => f.id)).size === files.length, 'Duplicate binary-file identifier');
    for (const p of state.projects) {
      const o = organizations.get(p.organizationId); assert(o && o.countryCode === p.countryCode && o.agencyId === p.agencyId, `${p.id}: organization scope mismatch`);
      assert(p.sourceIds.length > 0, `${p.id}: missing legacy/source identifier`);
      assert(!p.strategyId || state.strategies.some(s => s.id === p.strategyId), `${p.id}: strategy missing`);
      assert(!p.plannedStart || !p.plannedEnd || p.plannedStart <= p.plannedEnd, `${p.id}: reversed plan dates`);
    }
  });
  check('Linked applications, decisions and project histories', assert => {
    for (const p of state.projects) if (p.applicationId) {
      const a = applications.get(p.applicationId); assert(a?.status === 'Approved' && a.projectId === p.id, `${p.id}: application award is not bidirectional`);
    }
    for (const a of state.applications) {
      assert(state.calls.some(c => c.id === a.callId && c.agencyId === a.agencyId && c.countryCode === a.countryCode), `${a.id}: call missing or wrong scope`);
      assert(organizations.has(a.organizationId), `${a.id}: organization missing`);
      assert(accounts.has(a.enteredBy), `${a.id}: entrant missing`);
      assert(a.reviewerIds.every(id => accounts.has(id)), `${a.id}: reviewer missing`);
      if (a.projectId) assert(a.status === 'Approved' && projects.get(a.projectId)?.applicationId === a.id, `${a.id}: project award is not bidirectional`);
      if (!['Draft', 'Withdrawn'].includes(a.status)) assert(a.submittedVersions.length > 0, `${a.id}: missing submitted history`);
      if (a.status === 'Approved' || a.status === 'Unsuccessful') assert(a.decisionNote.trim(), `${a.id}: decision has no rationale`);
      assert(a.submittedVersions.every(v => v.version <= a.version && v.at <= a.updatedAt), `${a.id}: invalid submitted chronology`);
    }
    assert(state.projects.some(p => !p.applicationId), 'No awarded legacy project without an artificial application');
    assert(state.applications.some(a => a.onBehalfOf && a.ownerId !== a.enteredBy), 'No assisted application with separate entrant');
  });
  check('Evidence and original file versions are retrievable', assert => {
    for (const a of state.assets) {
      const parent = projects.get(a.projectId) || applications.get(a.projectId);
      assert(parent && parent.countryCode === a.countryCode && parent.agencyId === a.agencyId, `${a.id}: parent scope mismatch`);
      if (a.activityId) assert(projects.get(a.projectId)?.activities.some(x => x.id === a.activityId), `${a.id}: activity missing`);
      if (a.availability === 'Available') assert(a.versions.length > 0, `${a.id}: available original has no version`);
      const versions = a.versions.map(v => v.version); assert(new Set(versions).size === versions.length, `${a.id}: duplicate version number`);
      for (const v of a.versions) {
        const f = v.fileKey && fileMap.get(v.fileKey);
        if (a.availability === 'Available') assert(f, `${a.id}/${v.id}: original bytes missing`);
        if (f) assert(f.bytes.length > 0 && f.bytes.length === v.bytes && sha(f.bytes) === v.checksum && f.mime === v.mime, `${a.id}/${v.id}: byte count, MIME or checksum mismatch`);
      }
      if (a.availability === 'External') assert(a.sourceUrl, `${a.id}: external source missing`);
    }
    for (const p of state.projects) {
      const references = [...p.activities.flatMap(a => a.evidenceIds), ...p.indicators.flatMap(i => i.observations.flatMap(o => o.evidenceIds)), ...p.visits.flatMap(v => v.evidenceIds), ...p.paymentRequests.flatMap(r => r.evidenceIds), ...p.cofinancing.flatMap(c => c.evidenceId ? [c.evidenceId] : [])];
      assert(references.every(id => assets.get(id)?.projectId === p.id), `${p.id}: evidence points outside the project`);
      for (const a of p.activities) if (a.status === 'Accepted') assert(a.acceptedVersion && (a.evidenceIds.length || a.evidenceRationale.trim()), `${a.id}: accepted work has no reviewed evidence or explanation`);
      for (const i of p.indicators) assert(indicatorIds.has(i.definitionId), `${i.id}: indicator definition missing`);
    }
  });
  check('Finance amounts reconcile and payment is separate from completion', assert => {
    const types = {commitment:'Commitment', obligation:'Obligation', expenditure:'Expenditure', payment:'Payment'} as const;
    for (const p of state.projects) {
      for (const [key, type] of Object.entries(types) as [keyof typeof types, string][]) {
        const value = p.finance[key]; const rows = p.finance.transactions.filter(t => t.type === type);
        if (value !== null) assert(rows.every(t => t.currency === p.currency) && Math.abs(rows.reduce((n, t) => n + t.amount, 0) - value) < 0.011, `${p.id}: ${key} differs from source rows`);
      }
      assert(p.finance.transactions.every(t => t.projectId === p.id && Boolean(t.sourceId)), `${p.id}: transaction source mismatch`);
      for (const r of p.paymentRequests) {
        assert(!r.instalmentId || p.instalments.some(i => i.id === r.instalmentId), `${r.id}: instalment missing`);
        const rows = r.transactionIds.map(id => p.finance.transactions.find(t => t.id === id));
        assert(rows.every(t => t && t.type === 'Payment'), `${r.id}: payment mapping invalid`);
        if (r.status === 'Matched') assert(rows.length && rows.every(t => t?.currency === r.currency) && Math.abs(rows.reduce((n,t) => n + (t?.amount || 0), 0) - r.amount) < 0.011, `${r.id}: matched request does not reconcile`);
      }
      if (p.status === 'Closed') assert(p.closure.closedAt && p.closure.technicalReportAccepted && p.closure.financialClearance && p.closure.assetsResolved, `${p.id}: closure incomplete`);
    }
    assert(state.projects.some(p => p.status !== 'Closed' && p.grantAmount && p.finance.payment === p.grantAmount && !p.closure.technicalReportAccepted), 'No fully paid project awaiting a technical report');
  });
  check('Frozen report snapshots and approved public versions', assert => {
    for (const r of state.reports) {
      assert(r.projectIds.every(id => projects.has(id)), `${r.id}: report source missing`);
      assert(r.snapshot, `${r.id}: missing frozen snapshot`);
      if (r.snapshot) {
        const snapshot = r.snapshot as NonNullable<typeof r.snapshot> & {cutoff?: string; indicatorDefinitions?: IndicatorDefinition[]};
        const expected = `sha256:${sha(JSON.stringify({cutoff:r.cutoff,projects:snapshot.projects,indicatorDefinitions:snapshot.indicatorDefinitions}))}`;
        assert(snapshot.checksum === expected, `${r.id}: frozen checksum mismatch`);
        assert(snapshot.projects.every(p => p.indicators.every(i => i.observations.every(o => o.date <= r.cutoff))), `${r.id}: observation beyond cutoff`);
      }
      if (r.status === 'Approved') assert(r.approvedBy && accounts.has(r.approvedBy) && r.submittedVersions.length, `${r.id}: approved report has no approver/submission`);
    }
    for (const p of state.publications) {
      assert(p.assetIds.every(id => assets.has(id)), `${p.id}: selected publication asset missing`);
      if (p.published) assert(p.projection && p.publishedAt, `${p.id}: missing public version`);
      for (const projection of [p.projection, p.approvedProjection]) if (projection) for (const a of projection.assets) {
        const asset = assets.get(a.id);
        assert(asset && asset.classification !== 'Restricted' && asset.rights === 'Cleared' && asset.consent !== 'Pending' && asset.credit && asset.versions.some(v => v.id === a.versionId && v.fileKey && fileMap.has(v.fileKey)), `${p.id}: invalid approved public asset ${a.id}`);
      }
      if (p.delivery) assert(p.delivery.sent === 0 && p.delivery.mode === 'Dry run', `${p.id}: synthetic delivery falsely claims a send`);
    }
  });
  check('Every supported workflow stage and role has a review record', assert => {
    const cover = (name:string, actual:string[], expected:readonly string[]) => { for (const value of expected) assert(actual.includes(value), `${name}: missing ${value}`); };
    cover('Roles',state.accounts.flatMap(a => a.assignments.map(x => x.role)),CORE_ROLES);
    cover('Projects',state.projects.map(p => p.status),['Starting','Active','On hold','Closing','Closed']);
    cover('Applications',state.applications.map(a => a.status),['Draft','Submitted','In review','Changes requested','Approved','Unsuccessful','Withdrawn']);
    cover('Calls',state.calls.map(c => c.status),['Draft','Open','Closed']);
    cover('Activities',state.projects.flatMap(p => p.activities.map(a => a.status)),['Draft','Submitted','Returned','Accepted']);
    cover('Payment requests',state.projects.flatMap(p => p.paymentRequests.map(r => r.status)),['Draft','Requested','Follow-up','Matched']);
    cover('Plan changes',state.projects.flatMap(p => p.changes.map(c => c.status)),['Proposed','Approved','Rejected']);
    cover('Finance sources',state.projects.map(p => p.finance.status),['Current','Stale','Unavailable']);
    cover('Reports',state.reports.map(r => r.status),['Draft','Submitted','Returned','Approved']);
    cover('Report forms',state.reports.map(r => r.kind),['Interim','Final','AMR','Donor','Factsheet']);
    cover('Publishing',state.publications.map(p => p.status),['Draft','In review','Returned','Approved','Published']);
    cover('Publication types',state.publications.map(p => p.kind),['Story','Country page','Newsletter','Resource']);
    cover('Files/media',state.assets.map(a => a.kind),['Document','Image','Audio','Video','Link']);
    cover('Original availability',state.assets.map(a => a.availability),['Available','Missing','External']);
    cover('File classification',state.assets.map(a => a.classification),['Internal','Restricted','Public']);
    cover('Support',state.support.map(s => s.status),['Open','Resolved']);
    assert(state.accounts.some(a => a.assignments.length > 1), 'No combined-role account');
    assert(state.accounts.some(a => a.assignments.some(r => !r.active)), 'No revoked-role account');
    assert(state.accounts.some(a => a.assignments.some(r => r.expiresAt)), 'No expired assignment scenario');
  });
  return checks;
}

export function assertReviewDataset(state: CoreState, files: SeedFile[]) {
  const checks = validateReviewDataset(state, files);
  const failures = checks.flatMap(c => c.errors.map(error => `${c.name}: ${error}`));
  if (failures.length) throw new Error(`Review dataset validation failed:\n${failures.join('\n')}`);
  return checks;
}
