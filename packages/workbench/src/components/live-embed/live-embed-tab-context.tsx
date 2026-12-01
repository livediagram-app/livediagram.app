'use client';

// How a live embed's tab chip keeps a tab (liveworkspace/docs/specs/004-index/live-embeds.md "Choosing a tab"): each
// editor wraps its page once with its own history-committed write, and the Embed element's face reads it here, so no
// canvas layer between them carries it. The value is one stable function for the page's life (the latest write is read
// when it runs), so a face never draws again because the editor did. Absent (a read-only page, an export), the chip
// changes only the reader's own frame.
import {
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
  useRef,
  type ReactNode,
} from 'react';
import type { LiveTab } from '@liveworkspace/element-model/live-item';

export type SetLiveTab = (elementId: string, tab: LiveTab | null, fixed: boolean) => void;

const LiveEmbedTabContext = createContext<SetLiveTab | null>(null);

export function LiveEmbedTabProvider({
  setTab,
  children,
}: {
  // The editor's write, or undefined where nothing may be written (a read-only session).
  setTab: SetLiveTab | undefined;
  children: ReactNode;
}) {
  const ref = useRef(setTab);
  useLayoutEffect(() => {
    ref.current = setTab;
  });
  const stable = useCallback<SetLiveTab>((id, tab, fixed) => ref.current?.(id, tab, fixed), []);
  return (
    <LiveEmbedTabContext.Provider value={setTab ? stable : null}>
      {children}
    </LiveEmbedTabContext.Provider>
  );
}

/** The page's tab write, or null where the chip keeps nothing. */
export function useSetLiveTab(): SetLiveTab | null {
  return useContext(LiveEmbedTabContext);
}
