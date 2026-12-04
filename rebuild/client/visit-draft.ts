import type { Project, Visit } from '../shared/model';
export type VisitDraft = { requestId: string; expectedVersion: number; title: string; date: string; observations: string; followUp: string; contributor: string; consent: NonNullable<Visit['consent']>; evidenceIds: string[]; captions: Record<string, string>; location: Visit['location'] };
export const visitDraftKey = (accountId: string, projectId: string) => `sgp-visit-draft:${accountId}:${projectId}`;
export function newVisitDraft(project: Project): VisitDraft { return { requestId: crypto.randomUUID(), expectedVersion: project.version, title: '', date: new Date().toISOString().slice(0, 10), observations: '', followUp: '', contributor: '', consent: 'Not recorded', evidenceIds: [], captions: {}, location: {...project.location} }; }
export function readVisitDraft(storage: Pick<Storage,'getItem'>, key: string, project: Project): VisitDraft | null {
  try { const value=JSON.parse(storage.getItem(key)||'null'); if(!value || typeof value.requestId!=='string' || !Number.isInteger(value.expectedVersion) || !Array.isArray(value.evidenceIds) || !value.location || !['Granted','Not required','Not recorded'].includes(value.consent)) return null; return { ...newVisitDraft(project), ...value }; } catch { return null; }
}
