// Real 3D's selection marks (docs/specs/008-canvas/3d-view.md "Editing in 3D"): the selection, marked in the scene while
// editing, and re-marked whenever the pieces (and so their boxes) are rebuilt.

import { useEffect, type RefObject } from 'react';
import type { useOptionalSelectionStore } from '@liveworkspace/workbench/hooks/canvas/useSelectionStore';
import { selectionIds } from '@liveworkspace/workbench/lib/selection-store';
import type { Element } from '@livehuddle/document';
import type { PieceBounds } from '@/lib/real-3d/piece-pick';
import { openingBounds } from '@/lib/real-3d/opening-bounds';
import { SelectionMarks, type Footprint } from './selection-marks';
import type { SceneState } from './real3d-scene-kit';
import type { Real3DEngine } from './useReal3DEngine';

export function useSceneSelection(
  engineRef: RefObject<Real3DEngine | null>,
  staticRef: RefObject<SceneState>,
  markSelectionRef: RefObject<() => void>,
  selectionStore: ReturnType<typeof useOptionalSelectionStore>,
  // The board, for a selected Room's or Corridor's box (it has walls, not a model box).
  elementsRef: RefObject<readonly Element[]>,
): void {
  // The selection, marked in the scene while editing (3d-view.md "Editing in 3D").
  useEffect(() => {
    const e = engineRef.current;
    if (!e || !selectionStore) return undefined;
    const marks = new SelectionMarks();
    e.scene.add(marks.group);
    const mark = () => {
      const s = staticRef.current;
      const { selectedId, multiSelectedIds } = selectionStore.get();
      const picked: PieceBounds[] = [];
      const ids = selectionIds(selectedId, multiSelectedIds);
      if (s)
        for (const id of ids) {
          const b = s.boundsById.get(id);
          if (b) picked.push(b);
        }
      const footprints: Footprint[] = [];
      for (const el of elementsRef.current ?? []) {
        if (!ids.has(el.id) || el.type !== 'shape') continue;
        // A Door or a Window is built into its wall, not as a piece with a model box: it is marked by the box of its
        // opening (lib/real-3d/opening-bounds.ts).
        const opening = s?.boundsById.has(el.id) ? null : openingBounds(el);
        if (opening) picked.push(opening);
        if (WALLED.has(el.shape))
          footprints.push({
            x: el.x,
            y: el.y,
            width: el.width,
            height: el.height,
            rotation: el.rotation ?? 0,
          });
      }
      marks.set(picked, footprints);
    };
    markSelectionRef.current = mark;
    mark();
    const unsubscribe = selectionStore.subscribe(mark);
    return () => {
      unsubscribe();
      markSelectionRef.current = () => {};
      e.scene.remove(marks.group);
      marks.dispose();
    };
  }, [engineRef, staticRef, markSelectionRef, selectionStore, elementsRef]);
}

/** The pieces whose walls stand over their box's edges, so their outline and grips are drawn in the scene. */
const WALLED: ReadonlySet<string> = new Set(['room', 'corridor']);
