import { useCallback, useMemo } from 'react';
import { lockedElementIds, type Tab } from '@livehuddle/document';

// What the pointer may not pick for editing on the active tab: an element another participant holds (the
// concurrent-selection lock, docs/specs/007-editor/editor-app.md) or one that is locked
// (docs/specs/008-canvas/element-locking.md). Every selection path (a click, a shift-click, a marquee, Tab traversal,
// typing into it, editing its label) asks `pickBlocked`, so a locked element is never selected and so never moved,
// resized, turned or deleted. The locked ids are one pass over the tab, again only when its elements change.
export function usePickBlocked(
  tabs: readonly Tab[],
  activeId: string,
  lockedByOther: (id: string) => boolean,
) {
  const elements = tabs.find((t) => t.id === activeId)?.elements;
  const lockedIds = useMemo(() => lockedElementIds(elements ?? []), [elements]);
  const pickBlocked = useCallback(
    (id: string) => lockedIds.has(id) || lockedByOther(id),
    [lockedIds, lockedByOther],
  );
  return { lockedIds, pickBlocked };
}
