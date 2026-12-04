import { describe, expect, it } from 'vitest';
import { CORE_PROJECT_TABS, CORE_ROUTES, LEGACY_ROUTE_METADATA, resolveLegacyRoute } from '../shared/routes';

describe('legacy navigation preserves record identity and the new permission boundary', () => {
  it('redirects known collections to the new consolidated workspace', () => {
    expect(resolveLegacyRoute('/workspace')).toBe('/core/work');
    expect(resolveLegacyRoute('/workspace/grants?country=KEN&role=it-administrator')).toBe('/core/projects?country=KEN');
    expect(resolveLegacyRoute('/workspace/amr')).toBe('/core/portfolio?view=reports');
    expect(resolveLegacyRoute('/platform-admin/operations')).toBe('/core/operations');
  });
  it('retains the exact project or application identifier for a server-scoped lookup', () => {
    expect(resolveLegacyRoute('/workspace/grants/KEN-001')).toBe('/core/projects/KEN-001');
    expect(resolveLegacyRoute('/workspace/proposals/APP-KEN-001')).toBe('/core/applications/APP-KEN-001');
    expect(resolveLegacyRoute('/workspace/applications/unknown-project')).toBe('/core/applications/unknown-project');
    expect(resolveLegacyRoute('/workspace/grants/a%20b')).toBe('/core/projects/a%20b');
  });
  it('does not discard or invent parent IDs for retired child records', () => {
    for (const path of ['/workspace/intake/INT-1', '/workspace/visits/VISIT-1', '/workspace/reports/REPORT-1', '/workspace/reviews/REVIEW-1', '/workspace/grants/KEN-001/finance', '/workspace/unknown']) expect(resolveLegacyRoute(path)).toBeNull();
  });
  it('retains safe public filters and language context without adding workspace access', () => {
    expect(resolveLegacyRoute('/fr/workspace/grants/KEN-001?country=KEN&role=programme-editor')).toBe('/core/projects/KEN-001?country=KEN&lang=fr');
    expect(resolveLegacyRoute('/portfolio/countries/KEN')).toBe('/portfolio?countries=KEN');
    expect(resolveLegacyRoute('/funding/opportunities/CALL-1')).toBe('/funding/grants/CALL-1');
    expect(resolveLegacyRoute('/knowledge/library')).toBeNull();
    expect(resolveLegacyRoute('/stories')).toBeNull();
  });
  it('rejects external targets and malformed or nested encoded identifiers', () => {
    for (const path of ['https://example.test/workspace', '//example.test/workspace', '/workspace/grants/..', '/workspace/grants/%2e%2e', '/workspace/grants/%2fsecret', '/workspace/grants/%5csecret', '/workspace/grants/%GG', '/workspace/grants/a/b', '/workspace\\grants\\KEN-001']) expect(resolveLegacyRoute(path)).toBeNull();
  });
  it('keeps project tabs finite and every retained old operational record explicitly classified', () => {
    expect(CORE_PROJECT_TABS).toEqual(['overview', 'plan', 'progress', 'finance', 'documents', 'history']);
    expect(CORE_ROUTES.every(route => route.path.startsWith('/core/'))).toBe(true);
    expect(LEGACY_ROUTE_METADATA.filter(route => route.pattern.startsWith('/workspace/')).every(route => ['redirect', 'record-redirect', 'unavailable'].includes(route.disposition))).toBe(true);
  });
});
