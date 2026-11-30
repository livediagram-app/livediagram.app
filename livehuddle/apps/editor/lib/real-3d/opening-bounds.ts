import { ROOM_WALL, wallLineSegment, type Element } from '@livehuddle/document';
import {
  SPACE_DOOR_HEIGHT,
  SPACE_FENCE_HEIGHT,
  SPACE_WALL_HEIGHT,
} from '@/lib/space-3d/space-3d-walls';
import type { PieceBounds } from './piece-pick';
import { WINDOW_HEAD, WINDOW_SILL } from './scene-walls';

// A Door's and a Window's box in the scene (docs/specs/008-canvas/3d-view.md "Editing in 3D"). They are built into
// their wall rather than as pieces with a model box, so a press on one met nothing and fell through to the floor
// outside the room, and a selected one showed only a faint line on the floor (QA 2026-11-29). Their opening's box, door
// height or sill to head, is what a press meets and what the selection marks. A Fence and a Garden Fence stand as
// walls of their own the same way, and a press on one met nothing either: their box, floor to rail. A drawn Wall
// (room-builder.md "Wall") too: its run, a wall thick, floor to top, turned along its line whatever its angle.

/** The pieces built into a wall rather than as a model, and the height of their opening. */
const OPENINGS: Readonly<Record<string, { z0: number; z1: number }>> = {
  door: { z0: 0, z1: SPACE_DOOR_HEIGHT },
  window: { z0: WINDOW_SILL, z1: WINDOW_HEAD },
  fence: { z0: 0, z1: SPACE_FENCE_HEIGHT },
  'garden-fence': { z0: 0, z1: SPACE_FENCE_HEIGHT },
};

/** The box of a Door's or a Window's opening, or a fence's run, turned about its middle; null for any other element. */
export function openingBounds(el: Element): PieceBounds | null {
  if (el.type !== 'shape') return null;
  if (el.shape === 'wall') {
    const line = wallLineSegment(el);
    if (!line) return null;
    const half = Math.hypot(line.b.x - line.a.x, line.b.y - line.a.y) / 2;
    return {
      id: el.id,
      box: { x: el.x, y: el.y, width: el.width, height: el.height },
      f: {
        cx: (line.a.x + line.b.x) / 2,
        cy: (line.a.y + line.b.y) / 2,
        yaw: Math.atan2(line.b.y - line.a.y, line.b.x - line.a.x),
      },
      x0: -half,
      x1: half,
      y0: -ROOM_WALL / 2,
      y1: ROOM_WALL / 2,
      z0: 0,
      z1: SPACE_WALL_HEIGHT,
    };
  }
  const opening = OPENINGS[el.shape];
  if (!opening) return null;
  const w = el.width / 2;
  const h = el.height / 2;
  return {
    id: el.id,
    box: { x: el.x, y: el.y, width: el.width, height: el.height },
    f: { cx: el.x + w, cy: el.y + h, yaw: ((el.rotation ?? 0) * Math.PI) / 180 },
    x0: -w,
    x1: w,
    y0: -h,
    y1: h,
    z0: opening.z0,
    z1: opening.z1,
  };
}

let lastBoard: readonly Element[] | null = null;
let lastOpenings: readonly PieceBounds[] = [];

/** Every Door's and Window's opening box on a board, kept for the board it was found on (a press reads it each move). */
export function openingsOf(board: readonly Element[]): readonly PieceBounds[] {
  if (board === lastBoard) return lastOpenings;
  const found: PieceBounds[] = [];
  for (const el of board) {
    const b = openingBounds(el);
    if (b) found.push(b);
  }
  lastBoard = board;
  lastOpenings = found;
  return found;
}
