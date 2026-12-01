'use client';

// Where Home's movable widgets sit, and Edit Layout (one-explorer.md "Edit layout"). Signed in, the layout is the
// account's (`PUT /home-layout`, read back in Home's one read), so it follows the person to every device; as a guest it
// is kept in this browser. While editing, moves change a draft only: Done saves it, Escape (Cancel) drops it, and Reset
// puts the default in the draft.

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  HOME_LAYOUT_DEFAULT,
  normaliseHomeLayout,
  type HomeLayout,
} from '@liveworkspace/index-client';
import { readStored, writeStored } from '../../ui/storage';
import { useExplorer } from '../context';
import { useExtras } from '../extras';
import { sameLayout } from './dashboard';

export const HOME_LAYOUT_KEY = 'liveworkspace:explorer-home-layout';

export type HomeLayoutState = {
  /** What Home draws: the draft while editing, else the saved layout. */
  layout: HomeLayout;
  editing: boolean;
  start: () => void;
  /** Lays a moved draft in place (Edit Layout's buttons and drags). */
  change: (next: HomeLayout) => void;
  done: () => void;
  cancel: () => void;
  reset: () => void;
  /** Whether the draft is the default already (Reset has nothing to do). */
  isDefault: boolean;
};

function readLocal(): HomeLayout | null {
  const raw = readStored(HOME_LAYOUT_KEY);
  if (!raw) return null;
  try {
    return normaliseHomeLayout(JSON.parse(raw));
  } catch {
    return null;
  }
}

/** `saved`: the account's layout from Home's read (null for none), once it has answered. */
export function useHomeLayout(saved: HomeLayout | null, answered: boolean): HomeLayoutState {
  const { client, toast } = useExplorer();
  const { signedIn } = useExtras();
  // A guest's own, from this browser.
  const [local, setLocal] = useState<HomeLayout | null>(null);
  useEffect(() => {
    if (!signedIn) setLocal(readLocal());
  }, [signedIn]);
  // What this page saved last: shown at once, before (and whatever) the next read says.
  const [mine, setMine] = useState<HomeLayout | null>(null);
  const settled = useMemo(() => {
    if (mine) return mine;
    if (!signedIn) return local ?? HOME_LAYOUT_DEFAULT;
    return answered && saved ? normaliseHomeLayout(saved) : HOME_LAYOUT_DEFAULT;
  }, [mine, signedIn, local, answered, saved]);
  const [draft, setDraft] = useState<HomeLayout | null>(null);
  const editing = draft !== null;

  const start = useCallback(() => setDraft(settled), [settled]);
  const cancel = useCallback(() => setDraft(null), []);
  const reset = useCallback(() => setDraft({ ...HOME_LAYOUT_DEFAULT }), []);
  const change = useCallback((next: HomeLayout) => setDraft(next), []);
  const done = useCallback(() => {
    if (!draft) return;
    setDraft(null);
    if (sameLayout(draft, settled)) return;
    setMine(draft);
    if (!signedIn) {
      writeStored(HOME_LAYOUT_KEY, JSON.stringify(draft));
      return;
    }
    const write = sameLayout(draft, HOME_LAYOUT_DEFAULT)
      ? client.resetHomeLayout()
      : client.saveHomeLayout(draft);
    write.catch(() => toast.error('Couldn’t save your Home layout. It is kept on this page.'));
  }, [draft, settled, signedIn, client, toast]);

  const layout = draft ?? settled;
  return {
    layout,
    editing,
    start,
    change,
    done,
    cancel,
    reset,
    isDefault: sameLayout(layout, HOME_LAYOUT_DEFAULT),
  };
}
