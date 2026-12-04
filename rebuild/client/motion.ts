import { useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import './motion.css';

export const motionAllowed = () => typeof matchMedia !== 'undefined' && !matchMedia('(prefers-reduced-motion: reduce)').matches;
type ViewTransition = { finished: Promise<void>; ready: Promise<void>; skipTransition: () => void };
let activeTransition: ViewTransition | undefined;
let updating = false;
let navigationVersion = 0;
/** Snapshot only local navigation. Network requests and record writes never wait on motion. */
export function transitionView(update: () => void) {
  const host = document as Document & { startViewTransition?: (callback: () => void) => ViewTransition };
  if (updating) { update(); return; }
  const version = ++navigationVersion;
  activeTransition?.skipTransition();
  if (!motionAllowed() || !host.startViewTransition || document.querySelector('dialog[open]')) { update(); return; }
  const transition = host.startViewTransition(() => {
    if(version !== navigationVersion)return;
    updating = true;
    try { flushSync(update); } finally { updating = false; }
  });
  activeTransition = transition;
  void transition.ready.catch(() => {}); // A newer navigation can legitimately skip a snapshot.
  void transition.finished.catch(() => {}).finally(() => { if (activeTransition === transition) activeTransition = undefined; });
}

/** Keep closing popovers present, but inert, until their short exit has finished. */
export function useMotionPresence(visible: boolean) {
  const [present, setPresent] = useState(visible);
  useEffect(() => {
    if (visible) { setPresent(true); return; }
    const timer = window.setTimeout(() => setPresent(false), motionAllowed() ? 130 : 0);
    return () => clearTimeout(timer);
  }, [visible]);
  return { mounted: visible || present && motionAllowed(), props: { 'data-motion-state': visible ? 'open' : 'closing', 'aria-hidden': !visible ? true as const : undefined, ...(!visible ? { inert: '' } : {}) } };
}

/** Enhance native disclosures and keyed list reordering without replacing their semantics. */
export function usePlatformMotion() {
  useEffect(() => {
    const media = matchMedia('(prefers-reduced-motion: reduce)');
    const animations = new Map<Element, Animation>();
    const disclosures = new Map<HTMLDetailsElement, { target: boolean; overflow: string }>();
    let frame = 0;
    const finishDisclosure = (element: HTMLDetailsElement) => {
      const state = disclosures.get(element); if (!state) return;
      element.open = state.target; element.style.overflow = state.overflow;
      disclosures.delete(element); animations.get(element)?.cancel(); animations.delete(element);
    };
    const stop = () => {
      activeTransition?.skipTransition();
      for (const element of disclosures.keys()) finishDisclosure(element);
      for (const animation of animations.values()) animation.cancel();
      animations.clear();
    };
    const click = (event: MouseEvent) => {
      if (!motionAllowed() || event.defaultPrevented || event.button !== 0) return;
      const target = event.target as Element;
      const summary = target.closest('summary');
      const details = summary?.parentElement;
      if (!(details instanceof HTMLDetailsElement) || !details.closest('.core-app,.public-updates') || target.closest('button,a,input,select,textarea')) return;
      event.preventDefault();
      const previous = disclosures.get(details);
      const start = details.getBoundingClientRect().height;
      const next = !(previous?.target ?? details.open);
      animations.get(details)?.cancel();
      const overflow = previous?.overflow ?? details.style.overflow;
      details.open = next; const end = details.getBoundingClientRect().height;
      details.open = true; details.style.overflow = 'hidden';
      disclosures.set(details, { target: next, overflow });
      const animation = details.animate([{ height: `${start}px` }, { height: `${end}px` }], { duration: 200, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'both' });
      animations.set(details, animation);
      void animation.finished.then(() => { if (animations.get(details) === animation) finishDisclosure(details); }).catch(() => {});
    };
    // Each list keeps real DOM identity: focus, unsaved inputs and selection survive a move.
    const rectangles = new WeakMap<Element, { left: number; top: number }>();
    const knownLists = new WeakSet<Element>();
    const measure = () => {
      frame = 0;
      for (const list of document.querySelectorAll('.core-app .record-grid,.core-app .dashboard-customize,.core-app .newsletter-builder,.core-app .publication-list,.core-app .asset-grid,.core-app .search-results,.core-app tbody,.public-updates .public-update-grid')) {
        const known = knownLists.has(list); knownLists.add(list);
        for (const child of Array.from(list.children)) {
          if (list.classList.contains('newsletter-builder') && !child.classList.contains('newsletter-section')) continue;
          const previous = rectangles.get(child);
          animations.get(child)?.cancel(); animations.delete(child);
          const bounds = child.getBoundingClientRect(), parent = list.getBoundingClientRect();
          const current = { left: bounds.left-parent.left, top: bounds.top-parent.top }; rectangles.set(child, current);
          if (!known || !motionAllowed() || !bounds.width || !bounds.height) continue;
          const dx = previous ? previous.left - current.left : 0, dy = previous ? previous.top - current.top : 0;
          if (previous && Math.abs(dx) < 1 && Math.abs(dy) < 1) continue;
          const animation = child.animate(previous ? [{ transform: `translate(${dx}px,${dy}px)` }, { transform: 'translate(0,0)' }] : [{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: 'cubic-bezier(.2,.8,.2,1)' });
          animations.set(child, animation);
          void animation.finished.then(() => { if (animations.get(child) === animation) animations.delete(child); }).catch(() => {});
        }
      }
      for (const [element, animation] of animations) if (!element.isConnected) { animation.cancel(); animations.delete(element); }
    };
    const observer = new MutationObserver(() => { if (!frame) frame = requestAnimationFrame(measure); });
    observer.observe(document.body, { childList: true, subtree: true }); measure();
    document.addEventListener('click', click); media.addEventListener('change', stop);
    return () => { observer.disconnect(); cancelAnimationFrame(frame); document.removeEventListener('click', click); media.removeEventListener('change', stop); stop(); };
  }, []);
}
