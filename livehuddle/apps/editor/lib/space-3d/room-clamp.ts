// Furniture stays inside its room (docs/specs/009-elements/office.md "Furniture stays inside its room"): a piece let go
// after a drag, or nudged, with its centre on a rectangular Room's floor moves back in where its model's footprint
// crosses one of the room's walls, until it is flush with the wall's inner face. A piece with a known back is
// measured by it (document's model-back.ts), so one the wall snap set flush stays exactly there. Pure, canvas px.

import { ROOM_BACK_FACE, ROOM_WALL, officeFootprint } from '@livehuddle/avatar/office-geometry';
import {
  freeWallSpot,
  isGlassRoom,
  isLocked,
  isOutlinedRoom,
  modelBackInset,
  mountsOnWall,
  onFloorOf,
  type Element,
  type ElementId,
  type ShapeElement,
} from '@livehuddle/document';
import { snapsToWalls } from './wall-snap';

type Box = { x0: number; y0: number; x1: number; y1: number };

// Half how thick a room's wall stands, as the 3D view builds it (wall-snap.ts HALF): its inner face is this far in
// from the wall's centre line.
const HALF_WALL = ROOM_WALL / 2;
const HALF_GLASS = 2;

/** The rectangular, unturned Rooms a piece can be kept inside, smallest first (the innermost wins). */
function boxRooms(elements: readonly Element[]): ShapeElement[] {
  return elements
    .filter(
      (el): el is ShapeElement =>
        el.type === 'shape' && el.shape === 'room' && !isOutlinedRoom(el) && !el.rotation,
    )
    .sort((a, b) => a.width * a.height - b.width * b.height);
}

/** A room's floor inside its walls' inner faces. */
function innerFaces(room: ShapeElement): Box {
  const half = isGlassRoom(room) ? HALF_GLASS : HALF_WALL;
  return {
    x0: room.x + HALF_WALL + half,
    x1: room.x + room.width - HALF_WALL - half,
    y0: room.y + ROOM_BACK_FACE - HALF_WALL + half,
    y1: room.y + room.height - HALF_WALL - half,
  };
}

/** Where a piece's model stands, by edge: its known back where it has one, else its footprint, else its box. */
export function modelExtent(el: ShapeElement): Box {
  const foot = officeFootprint(el);
  const box = foot ?? el;
  const back = modelBackInset(el);
  return {
    x0: back.left > 0 ? el.x + back.left : box.x,
    x1: back.right > 0 ? el.x + el.width - back.right : box.x + box.width,
    y0: back.top > 0 ? el.y + back.top : box.y,
    y1: back.bottom > 0 ? el.y + el.height - back.bottom : box.y + box.height,
  };
}

// The move along one axis that brings [a0, a1] inside [f0, f1]: none when it is inside, or wider than the floor.
function inward(a0: number, a1: number, f0: number, f1: number): number {
  if (a1 - a0 > f1 - f0) return 0;
  if (a0 < f0) return f0 - a0;
  if (a1 > f1) return f1 - a1;
  return 0;
}

/** The move that keeps one piece of furniture inside the room whose floor holds its centre, or null for none. */
export function roomClampMove(
  el: Element,
  rooms: readonly ShapeElement[],
): { dx: number; dy: number } | null {
  if (!snapsToWalls(el) || el.type !== 'shape' || isLocked(el)) return null;
  const centre = { x: el.x + el.width / 2, y: el.y + el.height / 2 };
  const room = rooms.find((r) => r.id !== el.id && onFloorOf(r, centre));
  if (!room) return null;
  const f = innerFaces(room);
  const m = modelExtent(el);
  const dx = inward(m.x0, m.x1, f.x0, f.x1);
  const dy = inward(m.y0, m.y1, f.y0, f.y1);
  return dx === 0 && dy === 0 ? null : { dx, dy };
}

/** Each piece of furniture among `ids` kept inside its room. Same array when none moved. */
export function keepInRooms(elements: Element[], ids: ReadonlySet<ElementId>): Element[] {
  const rooms = boxRooms(elements);
  if (rooms.length === 0) return elements;
  let changed = false;
  const out = elements.map((el) => {
    if (!ids.has(el.id)) return el;
    const move = roomClampMove(el, rooms);
    if (!move || el.type !== 'shape') return el;
    changed = true;
    return { ...el, x: el.x + move.dx, y: el.y + move.dy };
  });
  return changed ? out : elements;
}

/**
 * Each wall piece among `ids` slid along its wall off any other hung there (wall-pieces.md "Never over another"). Run
 * on every frame of a drag as well as at its release, so a dragged Clock never sits inside a Room Sign out of sight
 * until it is let go (the owner, 2026-11-30). Same array when nothing moved.
 */
export function freeHungSpots(
  elements: Element[],
  ids: { has(id: ElementId): boolean },
): Element[] {
  let out = elements;
  for (let i = 0; i < out.length; i++) {
    const el = out[i]!;
    if (!ids.has(el.id) || el.type !== 'shape' || !mountsOnWall(el.shape, el.variant)) continue;
    const next = freeWallSpot(el, out);
    if (next === el) continue;
    if (out === elements) out = [...out];
    out[i] = next;
  }
  return out;
}

/**
 * What a drag's release settles (office.md "Furniture stays inside its room", wall-pieces.md "Never over another"):
 * each piece of furniture among `ids` kept inside its room, and each wall piece slid off any other hung on its wall.
 * Same array when nothing moved.
 */
export function settleReleased(elements: Element[], ids: ReadonlySet<ElementId>): Element[] {
  return freeHungSpots(keepInRooms(elements, ids), ids);
}
