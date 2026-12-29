// Shared motion primitives for the animated ("motion IS the encoding") charts
// Client-only hooks: they
// touch matchMedia / IntersectionObserver only inside effects, so importing this
// from a client entry is SSR-safe. Every motion chart gates its WAAPI animation
// on BOTH signals below — reduced-motion off, and on-screen — so an off-viewport
// or reduced-motion reader gets the static frame, never a running loop.
import { useEffect, useRef, useState, useSyncExternalStore, type RefObject } from "react";

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

const reducedMQ = (): MediaQueryList | null =>
  typeof matchMedia === "function" ? matchMedia(REDUCED_MOTION) : null;

function subscribeReducedMotion(onChange: () => void): () => void {
  const mq = reducedMQ();
  if (!mq) return () => {};
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}

/**
 * `true` when the user asked for reduced motion (live-updating).
 * Server snapshot stays `false`: there is no media query to ask.
 */
export function usePrefersReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribeReducedMotion,
    () => reducedMQ()?.matches ?? false,
    () => false,
  );
}

// One IntersectionObserver + one `visibilitychange` listener shared by every
// motion chart on the page (canon). Each observed element stores its own IO
// visibility in a closure so hiding the tab pauses every running loop (0
// background-tab CPU/timers) and returning restores only on-screen elements.
let sharedObserver: IntersectionObserver | null = null;
const watched = new Map<Element, (visible?: boolean) => void>();

/**
 * Ref + on-screen flag via the shared observer (also `false` while the tab is
 * hidden). Starts `true` so SSR and the first paint agree; the observer and
 * `visibilitychange` listener correct it on mount/scroll/tab-switch.
 */
export function useInViewport<T extends Element>(): [RefObject<T | null>, boolean] {
  const ref = useRef<T>(null);
  const [inView, setInView] = useState(true);
  useEffect(() => {
    const el = ref.current;
    if (!el || !globalThis.IntersectionObserver) return;
    if (!sharedObserver) {
      sharedObserver = new IntersectionObserver((es) => {
        for (const e of es) watched.get(e.target)?.(e.isIntersecting);
      });
      document.addEventListener("visibilitychange", () => watched.forEach((f) => f()));
    }
    let visible = true;
    watched.set(el, (next = visible) => {
      visible = next;
      setInView(!document.hidden && visible);
    });
    sharedObserver.observe(el);
    return () => {
      sharedObserver!.unobserve(el);
      watched.delete(el);
    };
  }, []);
  return [ref, inView];
}

/**
 * `true` for `ms` after `key` changes — the one-shot "the value just moved"
 * flash (Delta's numeral, TrendArrow's glyph), off on mount and off again once
 * the window passes. Derived during render; only expiry runs in an effect.
 */
export function usePulseOnChange(key: unknown, live: boolean, ms = 450): boolean {
  const [s, set] = useState<[unknown, number]>([key, 0]);
  if (!Object.is(s[0], key)) set([key, live ? s[1] + 1 : 0]);
  useEffect(() => {
    if (s[1]) {
      const t = setTimeout(() => set([s[0], 0]), ms);
      return () => clearTimeout(t);
    }
  }, [s, ms]);
  return s[1] > 0;
}
