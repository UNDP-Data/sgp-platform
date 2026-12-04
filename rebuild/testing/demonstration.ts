import type { CoreState } from '../shared/model';
import { nscAction } from '../server/integration/nsc';

/**
 * Work left part-way for the demonstration, so each user type signs in to something that is waiting for them.
 * The NSC has met on one Kenyan application and its decision waits for the chair. Tests start from the plain review dataset.
 */
export function prepareDemonstration(state: CoreState): CoreState {
  const application = state.applications.find(a => a.id === 'APP-KEN-003'), account = (id: string) => state.accounts.find(a => a.id === id);
  const chair = account('nsc-chair'), member = account('nsc-member'), coordinator = account('amina');
  if (!application || !chair || !member || !coordinator || application.status !== 'In review' || application.nscSessions?.length) return state;
  const held = new Date(Date.now() - 2 * 86400000).toISOString().slice(0, 10);
  const score = (who: typeof chair, scores: number[], comment: string) => nscAction(state, who, application.id, 'scorecard', undefined, { expectedVersion: application.version, recommendation: 'Support', comment, criteria: Object.fromEntries(['relevance', 'community', 'feasibility', 'inclusion', 'sustainability'].map((key, i) => [key, scores[i]])) });
  try {
    score(member, [4, 5, 3, 4, 4], 'Strong cooperative behind it. The equipment budget needs a second quotation before the agreement.');
    score(chair, [5, 4, 4, 4, 3], 'Fits the strategy’s energy priority. Maintenance after the grant should be written into the plan.');
    nscAction(state, coordinator, application.id, 'sessions', undefined, { expectedVersion: application.version, date: held, present: [chair.id, member.id], votes: { [chair.id]: 'Approve', [member.id]: 'Approve' }, chairId: chair.id, outcome: 'Approved', others: 'UNDP Country Office programme analyst', conditions: 'A second quotation for the processing equipment before the agreement is signed.', minutes: 'Both members present supported the proposal. The committee asked for a second equipment quotation and a maintenance arrangement in the plan, and approved the application subject to both.' });
  } catch { /* the dataset has moved on; the demonstration simply starts without the prepared session */ }
  return state;
}
