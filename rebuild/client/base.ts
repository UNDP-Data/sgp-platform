/**
 * The address the site is served under. The local server serves it at the root; the preview on GitHub Pages serves it
 * under /sgp-platform/. Pages keep writing paths from the root (/core/grants) and read them through `appLocation`,
 * so nothing else needs to know which of the two it is.
 */
const BASE = (import.meta.env ? import.meta.env.BASE_URL : '/').replace(/\/$/, '');
const based = (pathname: string) => pathname === BASE || pathname.startsWith(`${BASE}/`);
/** A root path as the browser must request it. */
export const withBase = (href: string) => BASE && href.startsWith('/') && !href.startsWith('//') && !based(href.split(/[?#]/)[0]) ? BASE + href : href;
/** A browser path as the pages know it. */
export const withoutBase = (pathname: string) => BASE && based(pathname) ? pathname.slice(BASE.length) || '/' : pathname;
function outward(value: string | URL) {
  const text = String(value); if (!BASE) return text;
  if (text.startsWith('/')) return withBase(text);
  if (!/^[a-z][a-z0-9+.-]*:/i.test(text)) return text;
  try { const url = new URL(text); if (url.origin !== location.origin || based(url.pathname)) return text; url.pathname = BASE + url.pathname; return url.href; } catch { return text; }
}
/** `location`, with the site's own address removed from paths read and added to paths written. */
export const appLocation = {
  get pathname() { return withoutBase(location.pathname); },
  get search() { return location.search; },
  get hash() { return location.hash; },
  get origin() { return location.origin; },
  get host() { return location.host; },
  get href() { return location.origin + withoutBase(location.pathname) + location.search + location.hash; },
  set href(value: string) { location.href = outward(value); },
  assign(value: string | URL) { location.assign(outward(value)); },
  replace(value: string | URL) { location.replace(outward(value)); },
  reload() { location.reload(); },
  toString() { return this.href; }
};
/** The path of a link as the pages know it, or '' when it leads off this site. */
export const linkPath = (anchor: HTMLAnchorElement) => anchor.origin === location.origin ? withoutBase(anchor.pathname) : '';

/** Under a sub-path, make history calls and links written from the root land on the site's own address. Does nothing at the root. */
export function installBase() {
  if (!BASE || (window as { __sgpBase?: boolean }).__sgpBase) return; (window as { __sgpBase?: boolean }).__sgpBase = true;
  for (const name of ['pushState', 'replaceState'] as const) { const native = history[name].bind(history); history[name] = (state: unknown, unused: string, url?: string | URL | null) => native(state, unused, url == null ? url : outward(url)); }
  // Links keep their root paths in the pages; the address a browser follows (new tab, copy link) gets the site's address added.
  const fix = (anchor: Element) => { const href = anchor.getAttribute('href'); if (href && href !== withBase(href)) anchor.setAttribute('href', withBase(href)); };
  const scan = (node: Node) => { if (!(node instanceof Element)) return; if (node.matches('a[href^="/"]')) fix(node); node.querySelectorAll('a[href^="/"]').forEach(fix); };
  new MutationObserver(records => { for (const record of records) { if (record.type === 'attributes') scan(record.target); else record.addedNodes.forEach(scan); } }).observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ['href'] });
  scan(document.documentElement);
}
