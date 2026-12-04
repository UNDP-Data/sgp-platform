import { useCallback, useEffect, useState } from 'react';
import type { StructureView } from '../server/structure';
import { api } from './api';

export type { StructureView };
/** The records behind the pages added with the seven areas, as the signed-in person may see them. */
export function useStructure(accountId: string, revision: number) {
  const [view, setView] = useState<StructureView | null>(null);
  const reload = useCallback(async () => { try { setView(await api<StructureView>('/structure')); } catch { setView(null); } }, [accountId]);
  useEffect(() => { void reload(); }, [reload, revision]);
  /** Runs a change, then reads the records again. Returns an error message, or nothing when it worked. */
  const act = useCallback(async (path: string, body: unknown = {}, method = 'POST') => { try { await api(`/structure/${path}`, method, body); await reload(); return ''; } catch (error) { return error instanceof Error ? error.message : 'That could not be saved. Try again.'; } }, [reload]);
  return { view, reload, act };
}
export const days = (from: string, to: string) => Math.round((Date.parse(`${to.slice(0, 10)}T00:00:00Z`) - Date.parse(`${from.slice(0, 10)}T00:00:00Z`)) / 86400000);
export const today = () => new Date().toISOString().slice(0, 10);
/** "in 12 days", "today", "5 days late". */
export function dueText(date: string) { const n = days(today(), date); return n === 0 ? 'today' : n > 0 ? `in ${n} ${n === 1 ? 'day' : 'days'}` : `${-n} ${n === -1 ? 'day' : 'days'} late`; }
