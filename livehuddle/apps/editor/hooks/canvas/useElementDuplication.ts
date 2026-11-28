// The selection's duplicate family, lifted out of
// useElementSelectionActions into a sibling hook: the single-element
// duplicate and the marquee-cluster duplicate (duplicateElements). The host mounts this and
// folds the two handlers into its return, so callers are unchanged.

import type { Selection } from '@liveworkspace/workbench/lib/selection-store';
import {
  duplicateElements,
  freshCopyFields,
  isBoxed,
  snapMovedDoors,
  snapMovedWallPieces,
  type BoxedElement,
  type Element,
  withRoomContents,
  type Tab,
} from '@livehuddle/document';
import {
  duplicateWithWallPieces,
  groupDuplicateOffset,
  isWalled,
  placeDuplicate,
} from '@/lib/duplicate-placement';
import { trackDuplicated } from '@/lib/element-telemetry';
import { noteDuplicate } from '@/lib/duplicate-origin';

export function useElementDuplication(deps: {
  // Read when a duplicate runs (docs/specs/008-canvas/blueprints/selection-store.md).
  readSelection: () => Selection;
  activeTab: Tab;
  commit: (mapElements: (els: Element[]) => Element[]) => void;
  setSelectedId: (id: string | null) => void;
  setMultiSelectedIds: (ids: Set<string>) => void;
}) {
  const { readSelection, activeTab, commit, setSelectedId, setMultiSelectedIds } = deps;

  // Multi-select duplicate (Cmd+D on a marquee, the command palette): the same duplicateElements paste and quick-add
  // use, moved as one group to the nearest free spot beside the selection (lib/duplicate-placement.ts). A Door or a
  // Window whose Room was not copied snaps onto the nearest wall there; one riding a copied Room is already on its wall.
  const duplicateMultiSelected = () => {
    const { multiSelectedIds } = readSelection();
    if (multiSelectedIds.size === 0) return;
    // A Room, Corridor or Office Pod in it brings what a move of it takes (office.md "A copy brings them too").
    const taken = withRoomContents(activeTab.elements, multiSelectedIds);
    const { dx, dy } = groupDuplicateOffset(activeTab.elements, taken);
    const { newElements, idMap } = duplicateElements(activeTab.elements, taken, dx, dy);
    const merged = [...activeTab.elements, ...newElements];
    const ids = new Set(newElements.map((c) => c.id));
    // What rode a copied room is on that room's walls already: only the selection's own wall pieces snap.
    const own = new Set([...multiSelectedIds].flatMap((id) => idMap.get(id) ?? []));
    const copies = snapMovedWallPieces(snapMovedDoors(merged, ids), own).slice(
      activeTab.elements.length,
    );
    if (copies.length === 0) return;
    commit((els) => [...els, ...copies]);
    trackDuplicated(copies);
    // The copies of the selection are selected, not the contents that came with them.
    const picked = copies.filter((c) => own.has(c.id)).map((c) => c.id);
    // The toolbar over the copies keeps off the originals (duplicate-origin.ts, Work Tracker 849).
    noteDuplicate([...multiSelectedIds], picked);
    setMultiSelectedIds(new Set(picked));
  };

  const duplicateSelected = () => {
    const { selectedId } = readSelection();
    if (!selectedId) return;
    const source = activeTab.elements.find((el) => el.id === selectedId);
    if (!source) return;
    // Element-only duplicate: clones just this element into the nearest free spot beside the original, so the copy is
    // plainly there (lib/duplicate-placement.ts). A retired arrow is never copied (docs/specs/002-project-scope/
    // blueprints/element-engine.md D21).
    if (!isBoxed(source)) return;
    // A Room, a Corridor or an Office Pod brings the Doors and Windows on its walls and what it carries, all in the one
    // commit, so one Undo removes the copy and its contents together (Work Tracker 1452). Only the room's copy is
    // selected.
    if (isWalled(source)) {
      const copies = duplicateWithWallPieces(source, activeTab.elements);
      const room = copies[0];
      if (!room) return;
      commit((els) => [...els, ...copies]);
      trackDuplicated(copies);
      noteDuplicate([source.id], [room.id]);
      setSelectedId(room.id);
      return;
    }
    const copy: BoxedElement = placeDuplicate(
      source,
      {
        ...source,
        id: crypto.randomUUID(),
        // Whatever a copy regenerates rather than inherits.
        ...freshCopyFields(source),
      },
      activeTab.elements,
    );
    commit((els) => [...els, copy]);
    trackDuplicated([copy]);
    noteDuplicate([source.id], [copy.id]);
    setSelectedId(copy.id);
  };

  return { duplicateSelected, duplicateMultiSelected };
}
