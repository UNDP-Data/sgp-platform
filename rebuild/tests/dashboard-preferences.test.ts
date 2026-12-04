import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { Bootstrap } from '../shared/model';
import { bootstrap } from '../server/domain';
import { Store } from '../server/store';
import { createReviewState } from '../testing/dataset';
import { scopeBootstrap, resolveWorkspaceScope } from '../client/workspace-scope';
import { dashboardModel } from '../client/dashboard-model';
import { DASHBOARD_SHORTCUT_LIMIT, readDashboardVisits, readShortcuts, rememberDashboardVisit, resetShortcuts, saveShortcuts, selectedShortcuts, visibleDashboardVisits, type DashboardVisit } from '../client/dashboard-preferences';

function memoryStorage() {
  const values = new Map<string, string>();
  return {
    values,
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); },
    removeItem: (key: string) => { values.delete(key); },
  };
}
const shortcutKey = (account: string, level: string) => `sgp-dashboard-shortcuts:v1:${account}:${level}`;
const visitKey = (account: string) => `sgp-dashboard-visits:v1:${account}`;
let store: Store;
const originalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
beforeAll(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-10-21T12:00:00.000Z'));
  store = new Store(':memory:', () => ({ state: createReviewState(), files: [] }));
});
afterEach(() => {
  if (originalStorage) Object.defineProperty(globalThis, 'localStorage', originalStorage);
  else Reflect.deleteProperty(globalThis, 'localStorage');
});
afterAll(() => { store.close(); vi.useRealTimers(); });
function dataFor(id: string): Bootstrap { return bootstrap(store, store.read().accounts.find(account => account.id === id)!); }

describe('dashboard shortcut preferences', () => {
  it('keeps accounts and workspace levels independent while sharing a country-level preference', () => {
    const storage = memoryStorage();
    expect(saveShortcuts('amina', 'country', ['reports', 'grants'], storage)).toBe(true);
    saveShortcuts('amina', 'project', ['progress', 'documents'], storage);
    saveShortcuts('viewer', 'country', ['library', 'finance'], storage);
    expect(readShortcuts('amina', 'country', storage)).toEqual(['reports', 'grants']);
    expect(readShortcuts('amina', 'project', storage)).toEqual(['progress', 'documents']);
    expect(readShortcuts('viewer', 'country', storage)).toEqual(['library', 'finance']);
    expect(readShortcuts('amina', 'region', storage)).toBeNull();
    expect(readShortcuts('amina', 'all', storage)).toBeNull();
    expect(storage.values.size).toBe(3);
    expect(resetShortcuts('amina', 'country', storage)).toBe(true);
    expect(readShortcuts('amina', 'country', storage)).toBeNull();
    expect(readShortcuts('amina', 'project', storage)).toEqual(['progress', 'documents']);
    expect(readShortcuts('viewer', 'country', storage)).toEqual(['library', 'finance']);
  });

  it('preserves the chosen order, removes duplicate IDs and caps both writes and loaded data at six', () => {
    const storage = memoryStorage(), ordered = ['reports', 'grants', 'reports', 'finance', 'library', 'people', 'strategy', 'help'];
    expect(DASHBOARD_SHORTCUT_LIMIT).toBe(6);
    saveShortcuts('viewer', 'all', ordered, storage);
    expect(readShortcuts('viewer', 'all', storage)).toEqual(['reports', 'grants', 'finance', 'library', 'people', 'strategy']);
    storage.setItem(shortcutKey('viewer', 'all'), JSON.stringify(ordered));
    expect(readShortcuts('viewer', 'all', storage)).toEqual(['reports', 'grants', 'finance', 'library', 'people', 'strategy']);
    expect(selectedShortcuts(ordered, ['grants', 'reports', 'finance', 'library', 'people', 'strategy', 'help'], ['help'])).toEqual(['reports', 'grants', 'finance', 'library', 'people', 'strategy']);
  });

  it('treats malformed JSON and incorrect saved shapes as absent preferences', () => {
    const storage = memoryStorage();
    for (const invalid of ['{', 'null', 'false', '42', '"grants"', '{}', '["grants",5]', '[null]']) {
      storage.setItem(shortcutKey('viewer', 'country'), invalid);
      expect(readShortcuts('viewer', 'country', storage)).toBeNull();
      expect(selectedShortcuts(readShortcuts('viewer', 'country', storage), ['grants', 'reports'], ['reports', 'grants'])).toEqual(['reports', 'grants']);
    }
  });

  it('filters stored selections against the current country without deleting choices for another country', () => {
    const storage = memoryStorage(), original = dataFor('combined');
    saveShortcuts('combined', 'country', ['stories', 'newsletters', 'grants', 'library'], storage);
    const saved = readShortcuts('combined', 'country', storage)!;
    const selected = (code: string) => {
      const scope = resolveWorkspaceScope(original, `country:${code}`);
      const model = dashboardModel(scopeBootstrap(original, scope.id), scope);
      return selectedShortcuts(saved, model.destinations.map(destination => destination.id), model.defaults);
    };
    expect(selected('KEN')).toEqual(['stories', 'newsletters', 'grants', 'library']);
    expect(selected('GEO')).toEqual(['grants', 'library']);
    expect(readShortcuts('combined', 'country', storage)).toEqual(saved);
    expect(selected('KEN')).toEqual(['stories', 'newsletters', 'grants', 'library']);
  });

  it('falls back to authorized defaults when saved choices are absent, empty or no longer available', () => {
    for (const saved of [null, [], ['access', 'operations']]) expect(selectedShortcuts(saved, ['grants', 'reports', 'help'], ['grants', 'reports', 'finance'])).toEqual(['grants', 'reports']);
    expect(selectedShortcuts(['operations'], [], ['help'])).toEqual([]);
    expect(selectedShortcuts(['library', 'access', 'library'], ['library', 'help'], ['help'])).toEqual(['library']);
  });

  it('continues without preferences when browser storage is unavailable or access throws', () => {
    for (const setup of [
      () => Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: undefined }),
      () => Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { throw new Error('Storage access denied'); } }),
    ]) {
      setup();
      expect(readShortcuts('viewer', 'all')).toBeNull();
      expect(saveShortcuts('viewer', 'all', ['grants'])).toBe(false);
      expect(resetShortcuts('viewer', 'all')).toBe(false);
      expect(readDashboardVisits('viewer')).toEqual([]);
      expect(() => rememberDashboardVisit(dataFor('viewer'), '/core/projects/KEN-001')).not.toThrow();
    }
  });

  it('reports failed writes while leaving the previous saved order available', () => {
    const storage = memoryStorage();
    saveShortcuts('viewer', 'all', ['reports', 'grants'], storage);
    const full = { ...storage, setItem() { throw new Error('Quota exceeded'); }, removeItem() { throw new Error('Read only'); } };
    expect(saveShortcuts('viewer', 'all', ['finance'], full)).toBe(false);
    expect(resetShortcuts('viewer', 'all', full)).toBe(false);
    expect(readShortcuts('viewer', 'all', storage)).toEqual(['reports', 'grants']);
    const unreadable = { ...storage, getItem() { throw new Error('Storage disabled'); } };
    expect(readShortcuts('viewer', 'all', unreadable)).toBeNull();
    expect(readDashboardVisits('viewer', unreadable)).toEqual([]);
  });
});

describe('real recently opened records', () => {
  it('records only an existing visited record and looks up its current title and status', () => {
    const storage = memoryStorage(), data = dataFor('amina');
    expect(readDashboardVisits(data.account.id, storage)).toEqual([]);
    rememberDashboardVisit(data, '/core/grants', storage);
    rememberDashboardVisit(data, '/core/work', storage);
    expect(readDashboardVisits(data.account.id, storage)).toEqual([]);
    rememberDashboardVisit(data, '/core/projects/KEN-001?tab=finance&scope=country%3AKEN', storage);
    expect(readDashboardVisits(data.account.id, storage)).toEqual([{ kind: 'project', id: 'KEN-001' }]);
    expect(JSON.parse(storage.getItem(visitKey(data.account.id))!)).toEqual([{ kind: 'project', id: 'KEN-001' }]);
    const project = data.projects.find(project => project.id === 'KEN-001')!;
    project.title = 'Current grant title'; project.status = 'On hold';
    expect(visibleDashboardVisits(data, readDashboardVisits(data.account.id, storage))).toEqual([{ kind: 'project', id: 'KEN-001', title: 'Current grant title', status: 'On hold', href: '/core/projects/KEN-001' }]);
    expect(storage.getItem(visitKey(data.account.id))).not.toContain('Current grant title');
  });

  it('moves a reopened record to the front and keeps application and publication destinations distinct', () => {
    const storage = memoryStorage(), data = dataFor('combined');
    rememberDashboardVisit(data, '/core/projects/KEN-001', storage);
    rememberDashboardVisit(data, '/core/applications/APP-KEN-002?section=plan', storage);
    rememberDashboardVisit(data, '/core/publishing?item=PUB-KEN-STORY-PUBLISHED&kind=Story', storage);
    rememberDashboardVisit(data, '/core/projects/KEN-001?tab=progress', storage);
    const visits = readDashboardVisits(data.account.id, storage);
    expect(visits).toEqual([{ kind: 'project', id: 'KEN-001' }, { kind: 'publication', id: 'PUB-KEN-STORY-PUBLISHED' }, { kind: 'application', id: 'APP-KEN-002' }]);
    expect(visibleDashboardVisits(data, visits).map(visit => visit.href)).toEqual(['/core/projects/KEN-001', '/core/publishing?item=PUB-KEN-STORY-PUBLISHED', '/core/applications/APP-KEN-002']);
    const other = dataFor('viewer');
    expect(readDashboardVisits(other.account.id, storage)).toEqual([]);
    rememberDashboardVisit(other, '/core/projects/GEO-001', storage);
    expect(readDashboardVisits(other.account.id, storage)).toEqual([{ kind: 'project', id: 'GEO-001' }]);
    expect(readDashboardVisits(data.account.id, storage)).toEqual(visits);
  });

  it('retains twelve actual visits but displays only four matching the current country or grant', () => {
    const storage = memoryStorage(), data = dataFor('viewer');
    for (const project of data.projects.slice(0, 15)) rememberDashboardVisit(data, `/core/projects/${project.id}`, storage);
    const visits = readDashboardVisits(data.account.id, storage);
    expect(visits).toHaveLength(12);
    expect(visits.map(visit => visit.id)).toEqual(data.projects.slice(3, 15).reverse().map(project => project.id));
    expect(visibleDashboardVisits(data, visits)).toHaveLength(4);
    const country = scopeBootstrap(data, 'country:KEN');
    expect(visibleDashboardVisits(country, visits).map(visit => visit.id)).toEqual(['KEN-005', 'KEN-004']);
    const grant = scopeBootstrap(data, 'project:KEN-004');
    expect(visibleDashboardVisits(grant, visits).map(visit => visit.id)).toEqual(['KEN-004']);
    expect(readDashboardVisits(data.account.id, storage)).toEqual(visits);
  });

  it('does not record or display an unavailable, unauthorized or outside-selected-scope record', () => {
    const storage = memoryStorage(), kenya = scopeBootstrap(dataFor('amina'), 'country:KEN');
    const untrusted: DashboardVisit[] = [{ kind: 'project', id: 'GEO-001' }, { kind: 'publication', id: 'PUB-KEN-STORY-PUBLISHED' }, { kind: 'application', id: 'APP-GEO-002' }, { kind: 'project', id: 'MISSING' }];
    for (const url of ['/core/projects/GEO-001', '/core/publishing?item=PUB-KEN-STORY-PUBLISHED', '/core/applications/APP-GEO-002', '/core/projects/MISSING']) rememberDashboardVisit(kenya, url, storage);
    expect(readDashboardVisits(kenya.account.id, storage)).toEqual([]);
    expect(visibleDashboardVisits(kenya, untrusted)).toEqual([]);
    const grantee = dataFor('grantee');
    rememberDashboardVisit(grantee, '/core/projects/KEN-002', storage);
    expect(readDashboardVisits(grantee.account.id, storage)).toEqual([]);
    expect(visibleDashboardVisits(grantee, [{ kind: 'project', id: 'KEN-002' }])).toEqual([]);
  });

  it('filters missing or withdrawn access before choosing the four visible recent records', () => {
    const data = dataFor('viewer');
    const visits: DashboardVisit[] = [
      ...Array.from({ length: 6 }, (_, i) => ({ kind: 'project' as const, id: `NOT-AVAILABLE-${i}` })),
      ...data.projects.slice(0, 5).map(project => ({ kind: 'project' as const, id: project.id })),
    ];
    expect(visibleDashboardVisits(data, visits).map(visit => visit.id)).toEqual(data.projects.slice(0, 4).map(project => project.id));
    const restricted = dataFor('expired');
    expect(visibleDashboardVisits(restricted, visits)).toEqual([]);
    expect(visibleDashboardVisits(dataFor('it'), visits)).toEqual([]);
  });

  it('ignores corrupt visit shapes and supports IDs containing URL-reserved characters', () => {
    const storage = memoryStorage(), data = dataFor('amina');
    for (const invalid of ['{', '{}', 'null', '12', '"project"']) {
      storage.setItem(visitKey(data.account.id), invalid);
      expect(readDashboardVisits(data.account.id, storage)).toEqual([]);
    }
    storage.setItem(visitKey(data.account.id), JSON.stringify([null, 42, {}, { kind: 'project', id: 12 }, { kind: 'unknown', id: 'KEN-001' }, { kind: 'project', id: 'KEN-001' }]));
    expect(readDashboardVisits(data.account.id, storage)).toEqual([{ kind: 'project', id: 'KEN-001' }]);
    const project = structuredClone(data.projects[0]); project.id = 'LEGACY/KEN #1'; data.projects.push(project);
    rememberDashboardVisit(data, `/core/projects/${encodeURIComponent(project.id)}`, storage);
    expect(readDashboardVisits(data.account.id, storage)[0]).toEqual({ kind: 'project', id: project.id });
    expect(visibleDashboardVisits(data, readDashboardVisits(data.account.id, storage))[0].href).toBe('/core/projects/LEGACY%2FKEN%20%231');
    expect(() => rememberDashboardVisit(data, '/core/projects/%invalid', storage)).not.toThrow();
  });

  it('leaves existing recent records intact when a visit cannot be persisted', () => {
    const storage = memoryStorage(), data = dataFor('amina');
    rememberDashboardVisit(data, '/core/projects/KEN-001', storage);
    const blocked = { ...storage, setItem() { throw new Error('Quota exceeded'); } };
    expect(() => rememberDashboardVisit(data, '/core/projects/KEN-002', blocked)).not.toThrow();
    expect(readDashboardVisits(data.account.id, storage)).toEqual([{ kind: 'project', id: 'KEN-001' }]);
  });
});
