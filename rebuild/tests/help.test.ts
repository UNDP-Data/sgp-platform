import { describe, expect, it } from 'vitest';
import { createFixtures } from '../shared/fixtures';
import { availableHelpResources, DEFAULT_HELP_RESOURCES, safeHelpHref } from '../shared/help';

describe('versioned task resources', () => {
  it('finds current resources by task and identifies sample templates without approval claims', () => {
    const account = createFixtures().accounts.find(account => account.id === 'amina')!;
    const resources = availableHelpResources(account, 'budget', { task: 'application' });
    expect(resources).toHaveLength(1); expect(resources[0]).toMatchObject({ assurance: 'Sample', status: 'Current', owner: 'Programme administration', version: 1 });
    const history = availableHelpResources(account, 'previous', { includePrevious: true }); expect(history[0]).toMatchObject({ status: 'Superseded', href: null }); expect(history[0].supersededBy).toBeTruthy();
  });
  it('does not expose staff resources to public or expired accounts', () => {
    const accounts = createFixtures().accounts, publicAccount = accounts.find(account => account.id === 'public')!, editor = structuredClone(accounts[0]);
    editor.assignments[0].expiresAt = '2020-01-01T00:00:00Z';
    expect(availableHelpResources(publicAccount).every(resource => resource.visibility === 'Public')).toBe(true);
    expect(availableHelpResources(editor, 'brand')).toEqual([]);
  });
  it('disables malformed, retired or unsupported resource destinations without removing the owner', () => {
    for (const href of ['javascript:alert(1)', '//example.test', '/workspace/report', '/help/../workspace', 'https://user:pass@www.undp.org/x', 'https://other.example/x']) expect(safeHelpHref(href)).toBeNull();
    const resource = { ...DEFAULT_HELP_RESOURCES[0], href: 'javascript:alert(1)' };
    const result = availableHelpResources(createFixtures().accounts[0], '', {}, [resource])[0]; expect(result.status).toBe('Unavailable'); expect(result.href).toBeNull(); expect(result.owner).toBe(resource.owner);
  });
});
