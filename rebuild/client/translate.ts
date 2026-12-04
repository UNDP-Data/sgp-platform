import { currentLanguage, tx } from '../shared/i18n';

/**
 * Shows the interface in the chosen language. Texts are matched whole against the dictionary and replaced in place,
 * so a page needs no change to be translated and an untranslated text stays in English. Names, titles and other
 * content entered by people are left as written.
 */
const ATTRIBUTES = ['placeholder', 'aria-label', 'title'];
const skipped = (node: Node) => { const parent = node.parentElement; return !parent || Boolean(parent.closest('script,style,textarea,[contenteditable="true"],[data-no-translate]')) || parent.tagName === 'OPTION' && !parent.hasAttribute('value'); };
function translateText(node: Text) { const raw = node.nodeValue || '', key = raw.trim(); if (!key || skipped(node)) return; const next = tx(key); if (next !== key) node.nodeValue = raw.replace(key, next); }
function translateElement(element: Element) { for (const name of ATTRIBUTES) { const value = element.getAttribute(name); if (!value) continue; const next = tx(value.trim()); if (next !== value.trim()) element.setAttribute(name, next); } }
function translateTree(root: Node) {
  if (root.nodeType === Node.TEXT_NODE) { translateText(root as Text); return; }
  if (root.nodeType !== Node.ELEMENT_NODE) return;
  translateElement(root as Element); for (const element of (root as Element).querySelectorAll('[placeholder],[aria-label],[title]')) translateElement(element);
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let node: Node | null; while ((node = walker.nextNode())) translateText(node as Text);
}
let observer: MutationObserver | null = null;
export function startTranslation(enabled: boolean) {
  observer?.disconnect(); observer = null;
  document.documentElement.lang = enabled ? currentLanguage() : 'en';
  if (!enabled || currentLanguage() === 'en') return;
  translateTree(document.body);
  observer = new MutationObserver(records => { for (const record of records) { if (record.type === 'childList') record.addedNodes.forEach(translateTree); else if (record.type === 'characterData') translateText(record.target as Text); else if (record.target.nodeType === Node.ELEMENT_NODE) translateElement(record.target as Element); } });
  observer.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRIBUTES });
}
