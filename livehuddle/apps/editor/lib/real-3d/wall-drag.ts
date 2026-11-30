// Walls ride a drag (docs/specs/008-canvas/3d-view.md "Dragging is smooth"): while a room, a corridor, a pod, a fence,
// a door or a window is moved, its walls, doorways, doors, windows and roof already built slide by the move each frame
// instead of being built again, and are built once where they land. Pure: no three.js, no DOM.

import type { Element } from '@livehuddle/document';
import type { SpaceWall } from '@/lib/space-3d/space-3d-walls';

export type Move = { dx: number; dy: number };

// The kinds whose walls the 3D view stands up (spaceWalls).
const WALL_KINDS = new Set([
  'room',
  'corridor',
  'office-pod',
  'fence',
  'garden-fence',
  'door',
  'window',
  // A drawn Wall (room-builder.md "Wall").
  'wall',
  'stage',
  'grass',
]);

// The kinds that stand in another wall's run and cut their gap in it.
const CUTS_A_WALL = new Set(['door', 'window']);

type Boxed = { id: string; x: number; y: number; width: number; height: number; rotation?: number };

const boxed = (el: Element): Boxed | null => (el.type === 'shape' ? el : null);

/**
 * How each wall-standing element moved from `before` (the board the gesture started on) to `now`, by id; null when one
 * of them changed some other way (a resize, a turn, one added or gone), so the walls must be built from `now`. Only
 * the elements that differ are compared, so a frame costs the changed ones.
 */
export function wallMoves(
  before: readonly Element[],
  now: readonly Element[],
): ReadonlyMap<string, Move> | null {
  const was = new Map(before.map((el) => [el.id, el] as const));
  const out = new Map<string, Move>();
  let seen = 0;
  let cutterMoved = false;
  let hostMoved = false;
  for (const el of now) {
    const old = was.get(el.id);
    if (old) seen++;
    if (old === el) continue;
    const isWall = el.type === 'shape' && WALL_KINDS.has(el.shape);
    const wasWall = old?.type === 'shape' && WALL_KINDS.has(old.shape);
    if (!isWall && !wasWall) continue;
    const a = old ? boxed(old) : null;
    const b = boxed(el);
    if (!a || !b) return null;
    const same =
      a.width === b.width &&
      a.height === b.height &&
      (a.rotation ?? 0) === (b.rotation ?? 0) &&
      wallShapeKey(old!) === wallShapeKey(el);
    if (!same) return null;
    if (a.x !== b.x || a.y !== b.y) {
      out.set(el.id, { dx: b.x - a.x, dy: b.y - a.y });
      if (el.type === 'shape' && CUTS_A_WALL.has(el.shape)) cutterMoved = true;
      else hostMoved = true;
    }
  }
  // A door or a window moved on its own (not carried by its room) cuts its gap somewhere new: slid, its frame went with
  // the drag but the gap stayed where it started until the drop (the owner, 2026-11-30). Build from now instead.
  if (cutterMoved && !hostMoved) return null;
  // An element gone mid-gesture: build from now. (One added is a wall kind only if compared above.)
  if (seen !== before.length) {
    const ids = new Set(now.map((el) => el.id));
    if (before.some((el) => !ids.has(el.id) && el.type === 'shape' && WALL_KINDS.has(el.shape)))
      return null;
  }
  return out;
}

// What else shapes a wall besides its box: a room's door side and outline, a drawn Wall's ends, a corridor's and a door's type, a glass
// room's walls, a pod's facing and door.
function wallShapeKey(el: Element): string {
  const s = el as unknown as Record<string, unknown>;
  return JSON.stringify([
    s.roomDoor,
    s.roomOutline,
    s.wallEnds,
    s.variant,
    s.chairFacing,
    s.podClosed,
    s.shape,
  ]);
}

/** The element a wall belongs to: a doorway's Door, a window's Window, else the element whose id leads its own. */
export function wallOwner(wall: Pick<SpaceWall, 'id' | 'doorId' | 'windowId'>): string {
  return wall.doorId ?? wall.windowId ?? wall.id.slice(0, wall.id.lastIndexOf(':'));
}
