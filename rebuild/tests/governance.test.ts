import { beforeEach, describe, expect, it } from 'vitest';
import type { Account, CoreState } from '../shared/model';
import { createFixtures } from '../shared/fixtures';
import { can } from '../shared/policy';
import { canonicalOrganization, mergeOrganizations, organizationCandidates, reviseIndicator, reviseStrategy } from '../server/governance';
import { buildReportSnapshot } from '../server/reporting';

let state: CoreState;
const actor = (id: string): Account => state.accounts.find(item => item.id === id)!;
beforeEach(() => { state = createFixtures(); });

describe('organization identity review', () => {
  it('offers scoped evidence without automatically merging candidate records', () => {
    state.organizations[1].aliases.push(state.organizations[0].name);
    state.organizations[1].registrationId = state.organizations[0].registrationId;
    const candidates = organizationCandidates(state, actor('amina'), state.organizations[0].id);
    expect(candidates[0]).toMatchObject({ id: state.organizations[1].id, score: 4, reasons: ['Same registration identifier', 'Name or confirmed alias matches'] });
    expect(state.organizations.every(item => !item.mergedInto)).toBe(true);
    expect(() => organizationCandidates(state, actor('nino'), state.organizations[0].id)).toThrow(/assignment/);
  });
  it('keeps original links, source identifiers, audit, and grantee access unchanged after a confirmed merge', () => {
    const source = state.organizations[0], target = state.organizations[1];
    const originalProjects = state.projects.filter(project => can(actor('grantee'), 'project.read', project)).map(project => project.id);
    const originalAssignments = structuredClone(state.accounts);
    const args = { sourceId: source.id, targetId: target.id, reason: 'Registration and incorporation record confirmed.' };
    const preview = mergeOrganizations(state, actor('amina'), { ...args, mode: 'preview' });
    expect(preview.affected.projects).toBe(1); expect(source.mergedInto).toBeUndefined();
    const result = mergeOrganizations(state, actor('amina'), { ...args, mode: 'apply', previewChecksum: preview.previewChecksum });
    expect(result.mapping).toEqual({ sourceId: source.id, canonicalId: target.id });
    expect(state.projects[0].organizationId).toBe(source.id); expect(state.applications[0].organizationId).toBe(source.id);
    expect(canonicalOrganization(state, source.id)?.id).toBe(target.id);
    expect(target.sourceIds).toEqual(expect.arrayContaining([source.id, source.registrationId, target.id]));
    expect(target.aliases).toContain(source.name); expect(state.accounts).toEqual(originalAssignments);
    expect(state.projects.filter(project => can(actor('grantee'), 'project.read', project)).map(project => project.id)).toEqual(originalProjects);
    expect(state.audit.at(-1)?.summary).toContain('identity mapping');
  });
  it('rejects stale previews, cross-country merges, and unprivileged changes', () => {
    const args = { sourceId: state.organizations[0].id, targetId: state.organizations[1].id, reason: 'Verified identity', mode: 'preview' };
    const preview = mergeOrganizations(state, actor('amina'), args); state.projects[0].version++;
    expect(() => mergeOrganizations(state, actor('amina'), { ...args, mode: 'apply', previewChecksum: preview.previewChecksum })).toThrow(/fresh merge preview/);
    expect(() => mergeOrganizations(state, actor('admin'), { ...args, targetId: 'ORG-GEO-001' })).toThrow(/same agency and country/);
    expect(() => mergeOrganizations(state, actor('viewer'), args)).toThrow(/assignment/);
    expect(() => mergeOrganizations(state, actor('it'), args)).toThrow(/assignment/);
    expect(state.organizations[0].mergedInto).toBeUndefined();
  });
});

describe('versioned programme reference data', () => {
  it('creates a country indicator without changing the shared framework or historical reports', () => {
    const original = structuredClone(state.indicators[0]); const snapshot = buildReportSnapshot([state.projects[0]], '2026-10-21', undefined, state.indicators);
    const next = reviseIndicator(state, actor('amina'), original.id, { expectedVersion: 1, countryCode: 'KEN', name: 'Country restoration area', unit: 'square kilometres', aggregation: 'sum' });
    expect(next.id).not.toBe(original.id); expect(next.countryCode).toBe('KEN'); expect(next.sourceDefinitionId).toBe(original.id);
    expect(state.indicators[0]).toEqual(original); expect(state.projects[0].indicators[0].definitionId).toBe(original.id);
    expect(snapshot.indicatorDefinitions?.[0].unit).toBe('hectares'); expect(next.history?.[0].actorId).toBe('amina');
  });
  it('retains every country definition version and rejects stale or cross-scope edits', () => {
    const first = reviseIndicator(state, actor('amina'), 'IND-HA', { expectedVersion: 1, countryCode: 'KEN', unit: 'hectares' });
    const second = reviseIndicator(state, actor('amina'), first.id, { expectedVersion: 1, unit: 'square kilometres' });
    expect(second.version).toBe(2); expect(second.supersedesId).toBe(first.id);
    expect(state.indicators.find(item => item.id === first.id)?.unit).toBe('hectares'); expect(state.indicators.find(item => item.id === first.id)?.active).toBe(false);
    expect(() => reviseIndicator(state, actor('amina'), first.id, { expectedVersion: 1, unit: 'acres' })).toThrow(/latest/);
    expect(() => reviseIndicator(state, actor('nino'), second.id, { expectedVersion: 2, unit: 'acres' })).toThrow(/assignment/);
    expect(() => reviseIndicator(state, actor('amina'), second.id, { expectedVersion: 1, unit: 'acres' })).toThrow(/Reload/);
  });
  it('keeps historical strategy alignment while creating a separately selectable successor', () => {
    const original = structuredClone(state.strategies[0]); const next = reviseStrategy(state, actor('amina'), original.id, { expectedVersion: 1, title: 'Next country strategy', period: '2028–2031', priorities: ['Stewardship'] });
    expect(next.version).toBe(2); expect(next.supersedesId).toBe(original.id); expect(next.id).not.toBe(original.id);
    expect(state.strategies[0]).toEqual(original); expect(state.projects[0].strategyId).toBe(original.id);
    expect(() => reviseStrategy(state, actor('amina'), original.id, { expectedVersion: 1, title: 'Another concurrent successor' })).toThrow(/latest/);
    expect(() => reviseStrategy(state, actor('nino'), next.id, { expectedVersion: 2, title: 'Cross-country' })).toThrow(/assignment/);
  });
});
