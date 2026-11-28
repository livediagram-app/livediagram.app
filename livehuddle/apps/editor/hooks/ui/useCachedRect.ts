'use client';

// An element's box, measured when it moves or resizes rather than on every pointer move (docs/specs/008-canvas/
// 3d-engine.md "Performance"): measuring in a pointer handler forces a layout of the whole page each move, which cost
// a turning camera about 6 ms a move (measured 2026-11-28).

import { useCallback, useEffect, useRef, type Ref } from 'react';

/** Reads the element's client rect, cached until it (or the page) resizes or anything scrolls. */
export function useCachedRect(ref: Ref<HTMLElement | null>): () => DOMRect | null {
  const rectRef = useRef<DOMRect | null>(null);
  useEffect(() => {
    const el = ref && 'current' in ref ? ref.current : null;
    if (!el) return;
    const stale = () => {
      rectRef.current = null;
    };
    stale();
    const ro = new ResizeObserver(stale);
    ro.observe(el);
    ro.observe(document.documentElement);
    window.addEventListener('scroll', stale, { capture: true, passive: true });
    window.addEventListener('resize', stale);
    return () => {
      ro.disconnect();
      window.removeEventListener('scroll', stale, { capture: true });
      window.removeEventListener('resize', stale);
    };
  }, [ref]);
  // A callback ref has no element to read: it measures nothing.
  return useCallback(
    () =>
      (rectRef.current ??=
        (ref && 'current' in ref ? ref.current : null)?.getBoundingClientRect() ?? null),
    [ref],
  );
}
