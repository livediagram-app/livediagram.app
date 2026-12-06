// Split into Shapes and Combine Shapes (docs/specs/008-canvas/split-and-combine.md): each lands its new boxes, its
// removed ones and every arrow change in ONE commit of the active tab, so it is one undo step and reaches
// collaborators as one change, with no arrow ever pinned to a box that is not there yet.
import type { Element, ElementId } from '@livediagram/document';
import type { Selection } from '@liveworkspace/workbench/lib/selection-store';
import { combineShapes } from '@/lib/split-combine/combine-shapes';
import { splitShape, type Held } from '@/lib/split-combine/split-shape';
import { debugLog } from '@liveworkspace/workbench/lib/debug-log';
import { track } from '@/lib/telemetry';

export type SplitCombine = ReturnType<typeof useSplitCombine>;

export function useSplitCombine({
  elements,
  readSelection,
  commit,
  structureBlocked,
  layerLockedIds,
  lockedByOther,
  setSelectedId,
  setMultiSelectedIds,
  newId = () => crypto.randomUUID(),
}: {
  // The active tab's elements now.
  elements: () => Element[];
  readSelection: () => Selection;
  // History-aware commit of the active tab's elements: one call, one undo step.
  commit: (mapElements: (els: Element[]) => Element[]) => void;
  // Both reshape the board: an Editor's alone (a Participant's and a Viewer's session is blocked here).
  structureBlocked: boolean;
  layerLockedIds: ReadonlySet<string>;
  lockedByOther: (id: string) => boolean;
  setSelectedId: (id: string | null) => void;
  setMultiSelectedIds: (ids: Set<string>) => void;
  newId?: () => string;
}) {
  // What neither may touch: a locked layer's elements, and any a collaborator holds.
  const held: Held = { has: (id: ElementId) => layerLockedIds.has(id) || lockedByOther(id) };

  const splitShapeOf = (id: ElementId) => {
    if (structureBlocked) return;
    // The commit maps the tab as it is when it lands (a peer's op may have arrived since), and may map it more than
    // once: every run draws its new ids from one pool, so each names the same boxes the selection is given.
    const pool: string[] = [];
    const ids = () => {
      let i = 0;
      return () => {
        pool[i] ??= newId();
        return pool[i++]!;
      };
    };
    const result = splitShape(elements(), id, held, ids());
    if (!result) return;
    commit((els) => splitShape(els, id, held, ids())?.elements ?? els);
    setSelectedId(null);
    setMultiSelectedIds(new Set(result.ids));
    debugLog(`[split] id=${id} into=${result.ids.length}`);
    track('Element', 'Changed', 'SplitShapes');
  };

  const combineSelected = () => {
    if (structureBlocked) return;
    const { multiSelectedIds } = readSelection();
    const result = combineShapes(elements(), multiSelectedIds, held);
    if (!result) return;
    commit((els) => combineShapes(els, multiSelectedIds, held)?.elements ?? els);
    setMultiSelectedIds(new Set());
    setSelectedId(result.id);
    debugLog(`[combine] ids=${multiSelectedIds.size} into=${result.id}`);
    track('Element', 'Changed', 'CombineShapes');
  };

  return { held, splitShapeOf, combineSelected };
}
