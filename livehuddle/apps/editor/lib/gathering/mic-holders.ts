'use client';

// Who holds each Karaoke Mic on the tab (docs/specs/009-elements/gathering-pieces.md "Karaoke Mic"): you, somebody
// else, or nobody, read from the coarse copy by the gathering layer and written here, so a mic's face re-renders only
// when its own holder changes and never with a step.

import { useCallback, useSyncExternalStore } from 'react';
import { createListeners } from '@liveworkspace/workbench/lib/listeners';

export type MicHolder = 'self' | 'other' | null;

let holders: ReadonlyMap<string, Exclude<MicHolder, null>> = new Map();
const listeners = createListeners();

/** Write every mic's holder (the gathering layer, and tests); notifies only on a change. */
export function setMicHolders(next: ReadonlyMap<string, Exclude<MicHolder, null>>): void {
  if (next.size === holders.size && [...next].every(([id, h]) => holders.get(id) === h)) return;
  holders = next;
  listeners.notify();
}

export function micHolder(id: string): MicHolder {
  return holders.get(id) ?? null;
}

export function useMicHolder(id: string): MicHolder {
  const get = useCallback(() => micHolder(id), [id]);
  return useSyncExternalStore(listeners.subscribe, get, () => null);
}
