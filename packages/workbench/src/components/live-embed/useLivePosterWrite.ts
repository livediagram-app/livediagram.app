// A live embed's redrawn snapshot, written outside undo history (liveworkspace/docs/specs/004-index/live-embeds.md
// "Kept fresh"): through the editor's tick, as a custom colour is, so autosave keeps it and collaborators get it, and
// no undo step is added. One tab-walk per write; a tab without the element, or an element already showing that
// picture, is handed back as it was, so nothing saves.
import { useCallback } from 'react';
import { isLivePoster } from '@liveworkspace/element-model/live-item';

type PosterElement = { id: string; type: string; embedProvider?: string; livePoster?: string };
type PosterTab = { elements: readonly PosterElement[] };

/** The tabs with `elementId`'s snapshot set to `poster`: the same array when nothing changes. */
export function withLivePosterIn<T extends PosterTab>(
  tabs: readonly T[],
  elementId: string,
  poster: string,
): T[] {
  if (!isLivePoster(poster)) return tabs as T[];
  let changed = false;
  const next = tabs.map((tab) => {
    const i = tab.elements.findIndex((el) => el.id === elementId);
    if (i < 0) return tab;
    const el = tab.elements[i]!;
    if (el.type !== 'video' || el.embedProvider !== 'live' || el.livePoster === poster) return tab;
    changed = true;
    const elements = tab.elements.slice();
    elements[i] = { ...el, livePoster: poster };
    return { ...tab, elements };
  });
  return changed ? next : (tabs as T[]);
}

/** The editor's quiet snapshot write for LiveEmbedTabProvider, or a no-op where the person may not edit. */
export function useLivePosterWrite<T extends PosterTab>(
  canEdit: boolean,
  tickTabs: (map: (ts: T[]) => T[]) => void,
): (elementId: string, poster: string) => void {
  return useCallback(
    (elementId: string, poster: string) => {
      if (!canEdit) return;
      tickTabs((ts) => withLivePosterIn(ts, elementId, poster));
    },
    [canEdit, tickTabs],
  );
}
