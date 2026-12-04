export type ProjectListFilters = { q: string; country: string; status: string };

export function projectListFilters(search: string): ProjectListFilters {
  const params = new URLSearchParams(search);
  return { q: params.get('q') || '', country: params.get('country') || '', status: params.get('status') || '' };
}

export function projectListQuery(filters: ProjectListFilters): string {
  const params = new URLSearchParams();
  for (const key of ['q', 'country', 'status'] as const) if (filters[key]) params.set(key, filters[key]);
  return params.toString();
}

export function projectListUrl(filters: ProjectListFilters): string {
  const query = projectListQuery(filters);
  return `/core/projects${query ? `?${query}` : ''}`;
}

const key = (accountId: string) => `sgp-project-list:${accountId}`;
export function rememberProjectList(accountId: string, search: string) {
  try { sessionStorage.setItem(key(accountId), projectListQuery(projectListFilters(search))); } catch { /* URL state remains usable when storage is disabled. */ }
}
export function rememberedProjectList(accountId?: string): string {
  try { return projectListUrl(projectListFilters(accountId ? sessionStorage.getItem(key(accountId)) || '' : '')); }
  catch { return '/core/projects'; }
}
