'use client';

// Whether a moment on this screen's clock is still ahead (docs/specs/009-elements/gathering-pieces.md): the Balloons'
// banner and Celebrate's ten seconds, the Team Garden's Watered just now. True until `until`, re-rendering the caller
// once as it passes, with one timer and nothing while it is behind.

import { useCallback, useSyncExternalStore } from 'react';

export function useWaitUntil(until: number): boolean {
  const subscribe = useCallback(
    (notify: () => void) => {
      const left = until - Date.now();
      if (left <= 0) return () => {};
      const t = setTimeout(notify, left + 20);
      return () => clearTimeout(t);
    },
    [until],
  );
  return useSyncExternalStore(
    subscribe,
    () => until > Date.now(),
    () => false,
  );
}
