import { useEffect, useState } from 'react';
import type { Bootstrap, Project } from '../shared/model';
import { api } from './api';

/** Search stays on the same scoped, alias-aware API used by export and direct queries. */
export function useProjectSearch(data: Bootstrap, query: string) {
  const key = `${data.account.id}:${data.revision}:${query}`;
  const [result, setResult] = useState<{ key: string; projects: Project[]; error: string } | null>(null);
  useEffect(() => {
    let active = true;
    api<Project[]>(`/projects${query ? `?${query}` : ''}`).then(projects => {
      if (active) setResult({ key, projects, error: '' });
    }).catch(error => {
      if (active) setResult({ key, projects: [], error: error instanceof Error ? error.message : 'Unable to search projects.' });
    });
    return () => { active = false; };
  }, [key, query]);
  // Never display a previous account/query result while the new request is pending.
  const visibleIds = new Set(data.projects.map(project => project.id));
  return { projects: result?.key === key ? result.projects.filter(project => visibleIds.has(project.id)) : [], error: result?.key === key ? result.error : '', loading: result?.key !== key };
}
