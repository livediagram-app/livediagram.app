'use client';

// Which fires' light pools flicker on dark paper (FireLight.tsx): an SVG opacity loop repaints its whole pool every
// frame, and a pool is about 300 x 250 canvas px, so a board of many fires would repaint a lot. Only the first
// FIRE_LIGHT_ANIMATED_MAX fires shown (in the order they appeared) flicker; the rest glow steady, lit. A fire joins on
// mount and leaves on unmount, so this changes only when a fire comes or goes on dark paper, never per frame.
import { useEffect, useSyncExternalStore } from 'react';

/** At most this many fire pools flicker at once. */
export const FIRE_LIGHT_ANIMATED_MAX = 6;

const order: string[] = [];
const listeners = new Set<() => void>();

function changed(): void {
  for (const l of listeners) l();
}

/** A fire's pool showing (`key` unique per piece and drawing); returns its leave. */
export function joinFireLight(key: string): () => void {
  order.push(key);
  changed();
  return () => {
    const i = order.indexOf(key);
    if (i >= 0) order.splice(i, 1);
    changed();
  };
}

/** Whether `key`'s pool is among those that flicker. */
export function fireLightAnimated(key: string): boolean {
  const i = order.indexOf(key);
  return i >= 0 && i < FIRE_LIGHT_ANIMATED_MAX;
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};
/**
 * Joins while `key` is set, and answers whether its pool flickers. The answer is the store's snapshot itself, not a
 * value worked out beside it: the editor's React Compiler memoises a plain call on `key` alone, so a pool that joined
 * after its first render stayed steady for good.
 */
export function useFireLightAnimated(key: string | null): boolean {
  useEffect(() => (key ? joinFireLight(key) : undefined), [key]);
  const animated = () => (key ? fireLightAnimated(key) : false);
  return useSyncExternalStore(subscribe, animated, animated);
}
