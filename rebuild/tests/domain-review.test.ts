import { beforeEach, describe, expect, it } from 'vitest';
import { createApplication, createProject, filteredProjects, mutateProjectSection, updateProject } from '../server/domain';
import { publicProjection } from '../server/publishing';
import type { Comment, CoreState } from '../shared/model';
import { createReviewState } from '../testing/dataset';

let state: CoreState;
beforeEach(() => { state = createReviewState(); });
const actor = (id: string) => state.accounts.find(account => account.id === id)!;

describe('closed review projects', () => {
  it('blocks general edits until an authorized reopening preserves the closure history', () => {
    const p=state.projects.find(p=>p.id==='KEN-005')!,before=structuredClone(p);
    expect(()=>updateProject(state,actor('amina'),p.id,{expectedVersion:p.version,title:'Bypass closure'})).toThrow(/Reopen this project/);
    expect(p).toEqual(before);
    mutateProjectSection(state,actor('amina'),p.id,'reopen',undefined,undefined,{expectedVersion:p.version,note:'Approved follow-up work requires reopening.'});
    expect(p.status).toBe('Active');expect(p.closureHistory?.at(-1)?.closure).toEqual(before.closure);
    updateProject(state,actor('amina'),p.id,{expectedVersion:p.version,title:'Authorized follow-up work'});
    expect(p.title).toBe('Authorized follow-up work');
  });
});

describe('project creation from the review portfolio', () => {
  it.each([
    ['NPL', 'Nepal', 'npl-editor'],
    ['PER', 'Peru', 'per-editor'],
    ['SEN', 'Senegal', 'sen-editor'],
    ['FJI', 'Fiji', 'fji-editor'],
  ])('keeps the country label and entered source reference for %s', (countryCode, countryName, accountId) => {
    const sourceId = `${countryCode}/OP8/2026/NEW`;
    const project = createProject(state, actor(accountId), {
      organizationId: `ORG-${countryCode}-001`, countryCode, title: 'New community agreement', sourceId,
    });
    expect(project).toMatchObject({ countryCode, countryName, programme: `${countryName} · OP8`, sourceIds: [sourceId] });
    expect(filteredProjects(state, actor(accountId), new URLSearchParams({ q: sourceId })).map(record => record.id)).toEqual([project.id]);
  });

  it('retains both source-reference forms without duplicate identifiers', () => {
    const project = createProject(state, actor('amina'), {
      organizationId: 'ORG-KEN-001', title: 'Migrated agreement', sourceIds: [' IMPORT-1 ', 'LEGACY-2'], sourceId: ' LEGACY-2 ',
    });
    expect(project.sourceIds).toEqual(['IMPORT-1', 'LEGACY-2']);
  });

  it('keeps selected strategies within the project agency as well as its country', () => {
    const p=state.projects.find(p=>p.id==='FJI-001')!,before=structuredClone(p);
    const otherAgencyStrategy=state.strategies.find(s=>s.countryCode==='FJI'&&s.agencyId==='UNOPS')!;
    expect(()=>updateProject(state,actor('fji-editor'),p.id,{expectedVersion:p.version,strategyId:otherAgencyStrategy.id})).toThrow(/country and agency/);
    expect(p).toEqual(before);
    const added=createProject(state,actor('fji-editor'),{organizationId:'ORG-FJI-001',title:'New island grant'});
    expect(state.strategies.find(s=>s.id===added.strategyId)?.agencyId).toBe('UNDP');
  });

  it('rejects a selected country that disagrees with the organization without changing state', () => {
    const before = structuredClone(state);
    expect(() => createProject(state, actor('admin'), {
      organizationId: 'ORG-NPL-001', countryCode: 'KEN', title: 'Mismatched country',
    })).toThrow(/organization in the selected country/);
    expect(state).toEqual(before);
  });
});

describe('application call and organization scope', () => {
  it('rejects a Fiji organization paired with another agency’s Fiji call before account permissions', () => {
    const otherAgencyCall = state.calls.find(call => call.id === 'CALL-FJI-2023')!;
    otherAgencyCall.status = 'Open';
    const before = structuredClone(state);
    const body = { organizationId: 'ORG-FJI-001', callId: otherAgencyCall.id, title: 'Cross-agency application' };
    expect(() => createApplication(state, actor('fji-editor'), body)).toThrow(/same country and agency/);
    expect(() => createApplication(state, actor('it'), body)).toThrow(/same country and agency/);
    expect(state).toEqual(before);
  });

  it('creates a draft when the Fiji call and organization share the permitted agency', () => {
    const application = createApplication(state, actor('fji-editor'), {
      organizationId: 'ORG-FJI-001', callId: 'CALL-FJI-2026', title: 'Community reuse proposal',
    });
    expect(application).toMatchObject({ agencyId: 'UNDP', countryCode: 'FJI', organizationId: 'ORG-FJI-001', status: 'Draft', currency: 'USD' });
    expect(state.applications.at(-1)).toBe(application);
  });
});

describe('review application comment history', () => {
  it('places every seeded revision thread in a visible application section', () => {
    const sectionIds = ['about', 'organization', 'plan', 'results', 'budget', 'documents', 'submit'];
    const returned = state.applications.filter(application => application.status === 'Changes requested');
    expect(returned).toHaveLength(6);
    for (const application of returned) {
      expect(application.comments.filter(comment => comment.section === 'plan')).toHaveLength(2);
      for (const comment of application.comments) expect(sectionIds).toContain(comment.section);
      expect(application.comments[1].replyTo).toBe(application.comments[0].id);
    }
  });

  it('retains later review comments only in the live record, never an earlier submission', () => {
    const returned = state.applications.filter(application => application.status === 'Changes requested');
    for (const application of returned) {
      expect(application.comments.some(comment => comment.at > application.submittedVersions[0].at)).toBe(true);
      expect(application.submittedVersions[0].data.comments).toEqual([]);
    }
    for (const application of state.applications) for (const submission of application.submittedVersions) {
      const comments = submission.data.comments as Comment[];
      expect(comments.every(comment => comment.at <= submission.at), application.id).toBe(true);
      expect(String(submission.data.updatedAt) <= submission.at, application.id).toBe(true);
      for (const collection of ['reviews', 'meetings', 'history', 'recusals']) {
        const records = (submission.data[collection] || []) as { at: string }[];
        expect(records.every(record => record.at <= submission.at), `${application.id}: ${collection}`).toBe(true);
      }
    }
  });
});

describe('review lifecycle and public metadata', () => {
  it('preserves the reviewed submission version before the acceptance transition', () => {
    const accepted = state.projects.flatMap(project => project.activities).filter(activity => activity.status === 'Accepted');
    expect(accepted.length).toBeGreaterThan(0);
    for (const activity of accepted) expect(activity.acceptedVersion, activity.id).toBe(activity.version - 1);
  });

  it('links every project to a strategy in its own country and agency', () => {
    for (const project of state.projects) {
      const strategy = state.strategies.find(record => record.id === project.strategyId);
      expect(strategy, project.id).toMatchObject({ countryCode: project.countryCode, agencyId: project.agencyId });
    }
    expect(state.projects.find(project => project.id === 'FJI-005')?.strategyId).toBe('STR-FJI-UNOPS-V0');
  });

  it('approves final reports before closing each completed project', () => {
    const closed = state.projects.filter(project => project.status === 'Closed');
    expect(closed).toHaveLength(6);
    for (const project of closed) {
      const report = state.reports.find(record => record.kind === 'Final' && record.projectIds.includes(project.id))!;
      const submission = report.submittedVersions[0];
      const approval = report.history.find(record => record.action === 'report.approve')!;
      expect(report.createdAt <= submission.at, project.id).toBe(true);
      expect(report.cutoff < report.createdAt, project.id).toBe(true);
      expect(report.snapshot!.generatedAt <= submission.at, project.id).toBe(true);
      expect(submission.at < approval.at && approval.at < project.closure.closedAt!, project.id).toBe(true);
      expect(report.updatedAt).toBe(approval.at);
      expect(report.snapshot!.projects[0]).toMatchObject({ status: 'Closing', closure: { technicalReportAccepted: false, closedAt: null } });
    }
  });

  it('publishes approved discovery metadata while retaining the previous live draft metadata', () => {
    const released = publicProjection(state);
    expect(released.every(record => Boolean(record.tags?.length))).toBe(true);
    expect(released.find(record => record.id === 'PUB-KEN-STORY-PUBLISHED')).toMatchObject({ tags: ['Biodiversity'], featured: true });
    expect(released.find(record => record.id === 'PUB-KEN-PORTFOLIO')).toMatchObject({ keyResource: true });
    const draft = state.publications.find(record => record.id === 'PUB-KEN-LIVE-DRAFT')!;
    expect(released.find(record => record.id === draft.id)?.title).not.toBe(released.find(record => record.id === 'PUB-KEN-STORY-PUBLISHED')?.title);
    expect(draft).toMatchObject({ tags: ['Draft monitoring update'], featured: false });
    expect(released.find(record => record.id === draft.id)).toMatchObject({ tags: ['Biodiversity'], featured: true });
    for (const record of state.publications.filter(record => record.approvedProjection)) {
      expect(record.approvedProjection).toMatchObject({ tags: record.tags, featured: record.featured, keyResource: record.keyResource });
    }
  });
});
