import type { Account, CoreState } from '../../shared/model';
import { CoreError, type Store } from '../store';

/**
 * Sign-in behind one interface. The local directory lets a person pick one of the sample accounts.
 * The live build supplies an Entra ID provider that validates the token and maps its object ID to an account;
 * sessions, roles and scopes are unchanged.
 */
export interface IdentityProvider { name: string; kind: 'Local directory' | 'Entra ID'; accounts(state: CoreState): Account[]; resolve(state: CoreState, credential: Record<string, unknown>): Account }
export const localDirectory: IdentityProvider = {
  name: 'Local sample directory', kind: 'Local directory',
  accounts: state => state.accounts,
  resolve(state, credential) { const account = state.accounts.find(a => a.id === String(credential.accountId || '')); if (!account) throw new CoreError(400, 'Choose an available local account.'); return account; }
};
/** Placeholder for the Entra ID provider: it shows where the token check goes and refuses every sign-in. */
export const entraPlaceholder: IdentityProvider = {
  name: 'Microsoft Entra ID (not connected)', kind: 'Entra ID', accounts: () => [],
  resolve() { throw new CoreError(501, 'Sign-in through Entra ID is part of the Azure deployment and is not connected in this build.', 'IDENTITY_NOT_CONNECTED'); }
};
export const identityProvider = (): IdentityProvider => process.env.SGP_IDENTITY === 'entra' ? entraPlaceholder : localDirectory;
export function signIn(store: Store, credential: Record<string, unknown>) { const account = identityProvider().resolve(store.read(), credential); return { ...store.createSession(account.id), provider: identityProvider().name }; }
