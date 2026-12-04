import { useState, useSyncExternalStore } from 'react';

/**
 * True on the render where any of `deps` differs from the last render's (never on the first): the place to reset state
 * that belongs to the old inputs, in render, as React's "adjusting state when a prop changes" does, instead of an
 * effect's extra pass that first paints the stale state.
 */
export function useChanged(...deps: readonly unknown[]): boolean {
  const [seen, setSeen] = useState(deps);
  if (seen.length === deps.length && seen.every((d, i) => Object.is(d, deps[i]))) return false;
  setSeen(deps);
  return true;
}

const still = () => () => {};

/**
 * A value this browser keeps (localStorage, sessionStorage), read once the page is in the browser: `server` on the
 * server and in hydration, so a prerendered page and the browser agree, then `read()`. `read` must return the same
 * value for the same stored one (a string or a boolean, not a fresh object).
 */
export function useBrowserValue<T>(read: () => T, server: T): T {
  return useSyncExternalStore(still, read, () => server);
}
