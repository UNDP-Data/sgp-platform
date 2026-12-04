import type { Account, HelpResource } from './model';
import { activeAssignment } from './policy';

/** Maintained local link inventory. Sample templates are never labelled approved forms. */
export const DEFAULT_HELP_RESOURCES: readonly HelpResource[] = [
  { id: 'application-guidance-v1', title: 'Application guidance', kind: 'Guidance', href: '/help/applicants', owner: 'Programme administration', version: 1, status: 'Current', assurance: 'Reference', tags: ['application', 'call', 'eligibility', 'start-up'], updatedAt: '2026-10-21', visibility: 'Public' },
  { id: 'concept-template-v1', title: 'Project concept template', kind: 'Template', href: '/knowledge/resources/resource-concept-template', owner: 'Programme administration', version: 1, status: 'Current', assurance: 'Sample', tags: ['application', 'concept', 'proposal'], updatedAt: '2026-10-21', visibility: 'Public' },
  { id: 'budget-template-v1', title: 'Budget planning template', kind: 'Template', href: '/knowledge/resources/resource-budget-template', owner: 'Programme administration', version: 1, status: 'Current', assurance: 'Sample', tags: ['application', 'budget', 'finance', 'workplan'], updatedAt: '2026-10-21', visibility: 'Public' },
  { id: 'programme-resources-v1', title: 'Programme resources and learning', kind: 'Guidance', href: '/knowledge', owner: 'Knowledge and learning team', version: 1, status: 'Current', assurance: 'Reference', tags: ['project', 'report', 'evidence', 'learning'], updatedAt: '2026-10-21', visibility: 'Public' },
  { id: 'brand-mark-v1', title: 'UNDP brand mark', kind: 'Brand', href: '/brand/agencies/undp.svg', owner: 'Communications team', version: 1, status: 'Current', assurance: 'Reference', tags: ['brand', 'logo', 'publication'], updatedAt: '2026-10-21', visibility: 'Signed in' },
  { id: 'workspace-guide-v0', title: 'Previous workspace navigation', kind: 'Guidance', href: null, owner: 'Programme administration', version: 1, status: 'Superseded', assurance: 'Reference', tags: ['workspace', 'legacy', 'navigation'], updatedAt: '2026-10-21', supersededBy: 'application-guidance-v1', visibility: 'Signed in' }
];

export function safeHelpHref(href: string | null): string | null {
  if (!href) return null;
  if (href.startsWith('/') && !href.startsWith('//') && !/[\\\u0000-\u001f]/.test(href) && !/^\/(workspace|platform-admin)(\/|$)/.test(href) && !href.split(/[/?#]/).some(segment => ['.', '..', '%2e', '%2e%2e'].includes(segment.toLowerCase()))) return href;
  try { const url = new URL(href); return url.protocol === 'https:' && !url.username && !url.password && ['undp.org', 'www.undp.org', 'sgp.undp.org'].includes(url.hostname) ? url.toString() : null; } catch { return null; }
}

export function availableHelpResources(account: Account, query = '', options: { includePrevious?: boolean; task?: string } = {}, inventory: readonly HelpResource[] = DEFAULT_HELP_RESOURCES): HelpResource[] {
  const signedIn = account.assignments.some(assignment => activeAssignment(assignment) && assignment.role !== 'public');
  const search = query.trim().toLocaleLowerCase();
  return inventory.filter(resource => (resource.visibility === 'Public' || signedIn) && (options.includePrevious || resource.status === 'Current') && (!options.task || resource.tags.includes(options.task)) && (!search || `${resource.title} ${resource.owner} ${resource.kind} ${resource.tags.join(' ')}`.toLocaleLowerCase().includes(search))).map(resource => {
    const href = resource.status === 'Current' ? safeHelpHref(resource.href) : null;
    return { ...structuredClone(resource), href, status: resource.status === 'Current' && !href ? 'Unavailable' : resource.status };
  });
}
