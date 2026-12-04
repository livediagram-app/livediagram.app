'use client';

// How a live embed's tab chip keeps a tab (liveworkspace/docs/specs/004-index/live-embeds.md "Choosing a tab"): each
// editor wraps its page once with its own history-committed write, and the Embed element's face reads it here, so no
// canvas layer between them carries it. The value is one stable function for the page's life (the latest write is read
// when it runs), so a face never draws again because the editor did. Absent (a read-only page, an export), the chip
// changes only the reader's own frame. The same provider carries the snapshot's redraw ("Kept fresh").
import {
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
  useMemo,
  useRef,
  type ReactNode,
} from 'react';
import type { LiveTab } from '@liveworkspace/element-model/live-item';

export type SetLiveTab = (elementId: string, tab: LiveTab | null, fixed: boolean) => void;
// A redrawn snapshot's write (live-embeds.md "Kept fresh"), outside undo history.
export type SetLivePoster = (elementId: string, poster: string) => void;

type Writes = { setTab: SetLiveTab; setPoster: SetLivePoster | null };

const LiveEmbedTabContext = createContext<Writes | null>(null);

export function LiveEmbedTabProvider({
  setTab,
  setPoster,
  children,
}: {
  // The editor's write, or undefined where nothing may be written (a read-only session).
  setTab: SetLiveTab | undefined;
  // The snapshot's quiet write, given with setTab (never where setTab is not).
  setPoster?: SetLivePoster | undefined;
  children: ReactNode;
}) {
  const ref = useRef({ setTab, setPoster });
  useLayoutEffect(() => {
    ref.current = { setTab, setPoster };
  });
  const stableTab = useCallback<SetLiveTab>(
    (id, tab, fixed) => ref.current.setTab?.(id, tab, fixed),
    [],
  );
  const stablePoster = useCallback<SetLivePoster>(
    (id, poster) => ref.current.setPoster?.(id, poster),
    [],
  );
  const canPoster = !!setPoster;
  const value = useMemo(
    () => ({ setTab: stableTab, setPoster: canPoster ? stablePoster : null }),
    [stableTab, stablePoster, canPoster],
  );
  return (
    <LiveEmbedTabContext.Provider value={setTab ? value : null}>
      {children}
    </LiveEmbedTabContext.Provider>
  );
}

/** The page's tab write, or null where the chip keeps nothing. */
export function useSetLiveTab(): SetLiveTab | null {
  return useContext(LiveEmbedTabContext)?.setTab ?? null;
}

/** The page's snapshot write, or null where nothing is redrawn. */
export function useSetLivePoster(): SetLivePoster | null {
  return useContext(LiveEmbedTabContext)?.setPoster ?? null;
}
