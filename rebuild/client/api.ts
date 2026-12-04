import { useState } from 'react';
const SESSION_KEY = 'sgp-core-session';
export function sessionToken() { return localStorage.getItem(SESSION_KEY) || ''; }
export function setSessionToken(token: string) { localStorage.setItem(SESSION_KEY, token); }
export class ApiError extends Error { constructor(message: string, public status: number, public details?: unknown, public code?: string) { super(message); } }
export async function api<T = any>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const response = await fetch(`/api/core${path}`, {method, headers: {'Content-Type': 'application/json', ...(sessionToken() ? {Authorization: `Bearer ${sessionToken()}`} : {})}, ...(body === undefined ? {} : {body: JSON.stringify(body)})});
  const value = await response.json().catch(() => ({}));
  if (!response.ok) throw new ApiError(value.code === 'SESSION_REQUIRED' ? 'The demonstration was restarted. Reload the page to carry on.' : value.error || 'Unable to save. Please try again.', response.status, value.details, value.code);
  return value as T;
}
export function useAction(refresh: () => Promise<void>) {
  const [busy, setBusy] = useState(false); const [error,setError] = useState('');
  async function run<T = any>(path: string, method = 'POST', body?: unknown): Promise<T | undefined> {
    setBusy(true); setError('');
    try { const value = await api<T>(path,method,body); await refresh(); return value; }
    catch (error) { setError(error instanceof Error ? error.message : 'Unable to save. Please try again.'); return undefined; }
    finally { setBusy(false); }
  }
  return {run,busy,error,setError};
}
export async function download(path: string, filename: string) {
 const r=await fetch(`/api/core${path}`,{headers:{Authorization:`Bearer ${sessionToken()}`}});
 if(!r.ok) {const e=await r.json().catch(()=>({}));throw new Error(e.error||'Download unavailable');}
 const url=URL.createObjectURL(await r.blob());const a=document.createElement('a');a.href=url;a.download=filename;a.click();URL.revokeObjectURL(url);
}
