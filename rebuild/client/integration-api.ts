import { useCallback, useEffect, useState } from 'react';
import type { Bootstrap } from '../shared/model';
import { can } from '../shared/policy';
import type { GrantIntegration, IntegrationView } from '../server/integration/http';
import { api } from './api';

export type { GrantIntegration, IntegrationView };
/** The Integrations area is for programme staff: programme views, programme administration or technical operations. */
export function seesIntegrations(data: Bootstrap) { return can(data.account, 'programme.read') || can(data.account, 'account.manage') || can(data.account, 'system.read'); }

export function useIntegration(enabled: boolean, accountId: string) {
  const [view, setView] = useState<IntegrationView | null>(null); const [error, setError] = useState('');
  const reload = useCallback(async () => { if (!enabled) { setView(null); return; } try { setView(await api<IntegrationView>('/integrations')); setError(''); } catch (e) { setView(null); setError(e instanceof Error ? e.message : 'Integrations are unavailable.'); } }, [enabled, accountId]);
  useEffect(() => { void reload(); }, [reload]);
  return { view, error, reload };
}
export function useGrantIntegration(projectId: string, revision: number) {
  const [value, setValue] = useState<GrantIntegration | null>(null);
  useEffect(() => { let active = true; api<GrantIntegration>(`/gms/${encodeURIComponent(projectId)}`).then(v => { if (active) setValue(v); }).catch(() => { if (active) setValue(null); }); return () => { active = false; }; }, [projectId, revision]);
  return value;
}
