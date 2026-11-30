// A moved Room carries what is in it (docs/specs/009-elements/office.md "A Room carries what is in it"): dragging or
// nudging a Room, a Corridor or an Office Pod moves what stands on its floor, what hangs on its walls and its signs
// with it, worked out as the gesture starts, never stored. A piece that only overlaps the edge stays put, and so does
// the Grass under everything.

import { ROOM_WALL } from '@livehuddle/avatar/office-geometry';
import type { Element, ElementId, ShapeElement } from './index';
import { isBoxed } from './index';
import { onFloorOf, wallsOf, withAttachedDoors } from './room-builder';
import { mountedFace } from './wall-mounted';

/** The kinds that carry what is in them; a drawn Wall (room-builder.md "Wall") carries what hangs on it. */
const CARRIERS: ReadonlySet<string> = new Set(['room', 'corridor', 'office-pod', 'wall']);

/** Whether an element carries what is in it when it moves. */
export function carriesContents(el: Element): el is ShapeElement {
  return el.type === 'shape' && CARRIERS.has(el.shape);
}

type Point = { x: number; y: number };

// Whether `p` is on a carrier's floor: a room's or a corridor's inside its walls, a pod's box, each turned with it.
function onCarrierFloor(carrier: ShapeElement, p: Point): boolean {
  if (carrier.shape !== 'office-pod') return onFloorOf(carrier, p);
  const turn = (-(carrier.rotation ?? 0) * Math.PI) / 180;
  const cx = carrier.x + carrier.width / 2;
  const cy = carrier.y + carrier.height / 2;
  const dx = p.x - cx;
  const dy = p.y - cy;
  const lx = dx * Math.cos(turn) - dy * Math.sin(turn);
  const ly = dx * Math.sin(turn) + dy * Math.cos(turn);
  return Math.abs(lx) < carrier.width / 2 && Math.abs(ly) < carrier.height / 2;
}

const centreOf = (el: { x: number; y: number; width: number; height: number }): Point => ({
  x: el.x + el.width / 2,
  y: el.y + el.height / 2,
});

// The rooms and corridors whose wall a wall piece hangs on (the wall its mounted face is on). A wall two rooms share
// is the room's on the side the piece hangs on: the one whose floor holds its middle, or the spot just off the wall on
// the face's side (a back wall's band hangs over its own room).
function wallOwners(piece: ShapeElement, elements: readonly Element[]): ShapeElement[] {
  const face = mountedFace(piece, elements);
  if (!face) return [];
  const out: ShapeElement[] = [];
  for (const { room, a, b } of wallsOf(elements)) {
    const line = face.vertical ? a.x : a.y;
    const other = face.vertical ? b.x : b.y;
    if (Math.abs(line - face.line) >= 0.5 || Math.abs(other - face.line) >= 0.5) continue;
    const [lo, hi] = face.vertical ? [a.y, b.y] : [a.x, b.x];
    if (Math.abs(Math.min(lo, hi) - face.lo) < 0.5 && Math.abs(Math.max(lo, hi) - face.hi) < 0.5)
      out.push(room);
  }
  if (out.length < 2) return out;
  const c = centreOf(piece);
  const off = face.line + face.dir * ROOM_WALL;
  const beside = face.vertical ? { x: off, y: c.y } : { x: c.x, y: off };
  const side = out.filter((r) => onFloorOf(r, c) || onFloorOf(r, beside));
  return side.length ? side : out;
}

/**
 * `ids` and what the carriers among them carry (office.md "A Room carries what is in it"), with the carried ones apart
 * (`carried`, never in `ids`), so a drag moves them without snapping them onto another wall. `ids` itself comes back
 * when nothing is carried. A carried room or pod carries what is its own in turn.
 */
export function withCarriedContents(
  elements: readonly Element[],
  ids: ReadonlySet<ElementId>,
): { ids: ReadonlySet<ElementId>; carried: ReadonlySet<ElementId> } {
  const none = { ids, carried: new Set<ElementId>() };
  if (!elements.some((el) => ids.has(el.id) && carriesContents(el))) return none;
  const carriers = elements.filter(carriesContents);
  // Each candidate's owners: the carriers it belongs to, worked out once.
  const owners = new Map<ElementId, readonly string[]>();
  for (const el of elements) {
    // Grass is the ground the plan stands on, never a room's: a room on a lawn moves over it, not with it.
    if (ids.has(el.id) || !isBoxed(el) || (el.type === 'shape' && el.shape === 'grass')) continue;
    const c = centreOf(el);
    const sign = el.type === 'shape' && el.shape === 'room-sign';
    const walled = el.type === 'shape' ? wallOwners(el, elements).map((r) => r.id) : [];
    // A Room Sign is its wall's room's, wherever it hangs.
    if (sign && walled.length) {
      owners.set(el.id, walled);
      continue;
    }
    const floors = carriers.filter((k) => k.id !== el.id && onCarrierFloor(k, c)).map((k) => k.id);
    // On a floor it is that floor's; on none, a wall piece is its wall's. A piece hung on a drawn Wall is the Wall's
    // too, so it rides the Wall as well as the room the Wall stands in.
    const drawn = walled.filter((id) => carriers.some((k) => k.id === id && k.shape === 'wall'));
    const own = floors.length ? [...floors, ...drawn] : walled;
    if (own.length) owners.set(el.id, own);
  }
  const moving = new Set(ids);
  const carried = new Set<ElementId>();
  // A carried room carries what is its own in turn: repeat until nothing more joins.
  for (let grew = true; grew;) {
    grew = false;
    for (const [id, own] of owners) {
      if (moving.has(id) || !own.some((o) => moving.has(o))) continue;
      moving.add(id);
      carried.add(id);
      grew = true;
    }
  }
  return carried.size ? { ids: moving, carried } : none;
}

/**
 * `ids` and everything a move of them takes: the Doors and Windows on their walls (`withAttachedDoors`) and what the
 * carriers among them carry (`withCarriedContents`). A copy of a room brings the same set (office.md "A copy brings
 * them too"): Duplicate, a multi-selection's duplicate and Copy all copy it.
 */
export function withRoomContents(
  elements: readonly Element[],
  ids: ReadonlySet<ElementId>,
): ReadonlySet<ElementId> {
  return withCarriedContents(elements, withAttachedDoors(elements, ids)).ids;
}

/**
 * Of `ids`, the ones some carrier among them carries (a pasted or duplicated room's contents, Doors and Windows), so a
 * caller selects the rest: the copies of what was picked, not what came with them.
 */
export function carriedAmong(
  elements: readonly Element[],
  ids: ReadonlySet<ElementId>,
): ReadonlySet<ElementId> {
  const carriers = new Set(
    elements.filter((el) => ids.has(el.id) && carriesContents(el)).map((el) => el.id),
  );
  if (carriers.size === 0) return new Set();
  const all = withRoomContents(elements, carriers);
  const out = new Set<ElementId>();
  for (const id of all) if (!carriers.has(id) && ids.has(id)) out.add(id);
  return out;
}
