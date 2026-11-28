// Walls ride a drag (docs/specs/008-canvas/3d-view.md "Dragging is smooth"): each frame of a move, the walls, doorways,
// doors, windows and roofs already built for the board the gesture started on slide by their element's move
// (wall-drag.ts), so a room's walls go with its floor as it goes, never rebuilt per pointer move.

import { useEffect, type RefObject } from 'react';
import { wallOwner, type Move } from '@/lib/real-3d/wall-drag';
import type { SpaceWall } from '@/lib/space-3d/space-3d-walls';
import type { SceneState } from './real3d-scene-kit';

/** Offsets every built wall and roof by its element's move in `moves` (none: back in place). */
export function useWallsFollowDrag(
  staticRef: RefObject<SceneState>,
  moves: ReadonlyMap<string, Move> | null,
  walls: readonly SpaceWall[],
): void {
  useEffect(() => {
    const st = staticRef.current;
    if (st) slideBuilt(st, moves, walls);
  }, [staticRef, moves, walls]);
}

// The scene's built walls and roofs, moved to their elements' offsets in place.
function slideBuilt(
  st: SceneState,
  moves: ReadonlyMap<string, Move> | null,
  walls: readonly SpaceWall[],
): void {
  for (const w of walls) {
    const built = st.walls.get(w.id);
    if (!built) continue;
    const m = moves?.get(wallOwner(w));
    built.group.position.set(m?.dx ?? 0, m?.dy ?? 0, built.group.position.z);
    built.low.position.set(m?.dx ?? 0, m?.dy ?? 0, built.low.position.z);
  }
  for (const [id, r] of st.roofs) {
    const m = moves?.get(id);
    r.group.position.set(m?.dx ?? 0, m?.dy ?? 0, r.group.position.z);
  }
}
