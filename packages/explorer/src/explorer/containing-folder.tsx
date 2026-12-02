'use client';

// Open Containing Folder (liveworkspace/docs/specs/004-index/one-explorer.md "Open Containing Folder"): from an item
// shown away from its own folder (Home, Search, Recent, Archived, the Inbox, the panel), the place that holds it opens
// and the item is marked there, as an editor's door marks the open item (./arrived-item.ts), for a brief ring. The
// place comes from fields the row already holds, worked out only while its menu is open: nothing is read for it.

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { Item } from '@liveworkspace/index-client';
import { viewOfItem } from '../item-view';
import type { ExplorerView } from '../views';
import { ArrivedItemContext, useArrivedItem } from './arrived-item';
import { useExplorer } from './context';

/** How long the item wears its ring once its place is open. */
export const CONTAINING_RING_MS = 6_000;

type Placed = Pick<Item, 'ownerId' | 'teamId' | 'folderId' | 'trashedAt'> & {
  archivedAt?: number | null;
};

/** The place that holds `item` for this person, or null where Open Containing Folder is not theirs to offer: an item
 *  in the Trash, or one in a space they are not in (reached only through a link), whose folders they can't see. */
export function containingPlace(
  item: Placed,
  viewer: { id: string | null; teamIds: readonly string[] },
): ExplorerView | null {
  if (item.trashedAt !== null || viewer.id === null) return null;
  const place = viewOfItem(item, { id: viewer.id, teamIds: viewer.teamIds });
  return place.kind === 'shared' ? null : place;
}

type ContainingFolder = {
  // Whether `place` is what the host shows now (the row would do nothing).
  here: (place: ExplorerView) => boolean;
  show: (id: string, place: ExplorerView) => void;
};

const ContainingFolderContext = createContext<ContainingFolder | null>(null);

/**
 * The page's or the panel's Open Containing Folder: `show` goes to the place (the Explorer context's `navigate`) and
 * marks the item there until CONTAINING_RING_MS passes or the person leaves. `arrived` is the host's own arrival (an
 * editor's door), marked the same way and first. The marked id rides `ArrivedItemContext`, so a windowed list brings
 * the row into its window.
 */
export function ContainingFolderProvider({
  here,
  arrived = null,
  root,
  children,
}: {
  here: (place: ExplorerView) => boolean;
  arrived?: string | null;
  root?: string;
  children: ReactNode;
}) {
  const { navigate } = useExplorer();
  const [shown, setShown] = useState<{ id: string; place: ExplorerView } | null>(null);
  useEffect(() => {
    if (!shown) return;
    const timer = window.setTimeout(() => setShown(null), CONTAINING_RING_MS);
    return () => window.clearTimeout(timer);
  }, [shown]);
  const marked = arrived ?? (shown && here(shown.place) ? shown.id : null);
  useArrivedItem(marked, root);
  const show = useCallback(
    (id: string, place: ExplorerView) => {
      setShown({ id, place });
      navigate(place);
    },
    [navigate],
  );
  const value = useMemo(() => ({ here, show }), [here, show]);
  return (
    <ContainingFolderContext.Provider value={value}>
      <ArrivedItemContext.Provider value={marked}>{children}</ArrivedItemContext.Provider>
    </ContainingFolderContext.Provider>
  );
}

/** Open Containing Folder for item `id` at `place`: null where the row is hidden (no host to open it, no place the
 *  person may see, or that place already on show). */
export function useOpenContainingFolder(
  id: string,
  place: ExplorerView | null,
): (() => void) | null {
  const host = useContext(ContainingFolderContext);
  if (!host || !place || host.here(place)) return null;
  return () => host.show(id, place);
}

/** The person's own view of where an index item lives, for the menus. */
export function useContainingPlace(item: Placed): ExplorerView | null {
  const { viewerId, teams } = useExplorer();
  return containingPlace(item, { id: viewerId, teamIds: teams.map((t) => t.id) });
}
