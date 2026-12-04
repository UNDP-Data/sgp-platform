/** POSIX path helpers for the browser preview. */
const normalize = (value: string) => { const absolute = value.startsWith('/'), out: string[] = []; for (const part of value.split('/')) { if (!part || part === '.') continue; if (part === '..') out.pop(); else out.push(part); } return (absolute ? '/' : '') + out.join('/'); };
export const sep = '/';
export const join = (...parts: string[]) => normalize(parts.filter(Boolean).join('/')) || '.';
export const resolve = (...parts: string[]) => { let out = ''; for (const part of parts) out = part.startsWith('/') ? part : `${out}/${part}`; return normalize(out.startsWith('/') ? out : `/${out}`) || '/'; };
export const dirname = (value: string) => { const at = value.replace(/\/+$/, '').lastIndexOf('/'); return at < 0 ? '.' : at === 0 ? '/' : value.slice(0, at); };
export const basename = (value: string, suffix = '') => { const name = value.replace(/\/+$/, '').split('/').pop() || ''; return suffix && name.endsWith(suffix) ? name.slice(0, -suffix.length) : name; };
export const extname = (value: string) => { const name = basename(value), at = name.lastIndexOf('.'); return at > 0 ? name.slice(at) : ''; };
export default { sep, join, resolve, dirname, basename, extname };
