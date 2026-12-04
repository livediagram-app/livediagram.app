// A resized Room's wall pieces ride its walls (docs/specs/009-elements/wall-pieces.md "It rides its wall"): a Screen,
// a Poster, a Clock or a Bookshelf on a wall that a resize moves goes with that wall, keeping its place along it as a
// fraction of the wall's length, so it never stands in the middle of the room where the wall was (QA 2026-11-29).
// Derived, not stored: a piece is on a wall when it stands against it. Pure: no React, no DOM.
import type { Element, ShapeElement } from './index';
import { mountedFace, mountsOnWall, type MountedFace } from './wall-mounted';

/** How far a face's line may stand from a room's edge and still be that edge's wall, canvas px. */
const EDGE_REACH = 48;

type Box = { x: number; y: number; width: number; height: number };

// A plain box room (no drawn outline, not turned): the ones whose walls are its box's edges.
const boxRoom = (el: Element): el is ShapeElement =>
  el.type === 'shape' &&
  el.shape === 'room' &&
  !(el as { roomOutline?: unknown }).roomOutline &&
  (el.rotation ?? 0) === 0;

/** The edge of `from` a face runs along (its across coordinate in `from` and in `to`), or null for none. */
function edgeOf(
  face: MountedFace,
  from: Box,
  to: Box,
): { was: number; now: number; lo: [number, number]; len: [number, number] } | null {
  const [a0, a1, b0, b1] = face.vertical
    ? [from.x, from.x + from.width, to.x, to.x + to.width]
    : [from.y, from.y + from.height, to.y, to.y + to.height];
  const lo: [number, number] = face.vertical ? [from.y, to.y] : [from.x, to.x];
  const len: [number, number] = face.vertical ? [from.height, to.height] : [from.width, to.width];
  // The face's span must lie along this room's side, not a neighbour's that shares its line.
  if (face.hi <= lo[0] || face.lo >= lo[0] + len[0]) return null;
  const near = Math.abs(face.line - a0) <= Math.abs(face.line - a1);
  const was = near ? a0 : a1;
  if (Math.abs(face.line - was) > EDGE_REACH) return null;
  return { was, now: near ? b0 : b1, lo, len };
}

/**
 * Each wall piece standing on a wall of a box Room that changed size between `before` and `after`, carried with that
 * wall: across by the wall's own move, along at the same fraction of the wall's length, kept inside it. A piece the
 * change already moved (a Room's move carries its pieces) is left as it is. `after` unchanged (the same array) when
 * nothing moved.
 */
export function hungPiecesFollowRooms(before: readonly Element[], after: Element[]): Element[] {
  const was = new Map<string, Element>();
  for (const el of before) if (boxRoom(el)) was.set(el.id, el);
  const changed: { from: ShapeElement; to: ShapeElement }[] = [];
  for (const el of after) {
    if (!boxRoom(el)) continue;
    const from = was.get(el.id) as ShapeElement | undefined;
    if (from && from !== el && (from.width !== el.width || from.height !== el.height))
      changed.push({ from, to: el });
  }
  if (changed.length === 0) return after;
  const prior = new Map(before.map((el) => [el.id, el] as const));
  let out: Element[] | null = null;
  for (const [i, el] of after.entries()) {
    if (el.type !== 'shape' || !mountsOnWall(el.shape, el.variant) || prior.get(el.id) !== el)
      continue;
    const face = mountedFace(el, before);
    if (!face) continue;
    for (const { from, to } of changed) {
      const edge = edgeOf(face, from, to);
      if (!edge) continue;
      const moved = carried(el, face, edge);
      if (moved !== el) (out ??= [...after])[i] = moved;
      break;
    }
  }
  return out ?? after;
}

// The piece moved across with its wall and along at its fraction of the wall's length, inside the wall's run.
function carried(
  el: ShapeElement,
  face: MountedFace,
  edge: NonNullable<ReturnType<typeof edgeOf>>,
): ShapeElement {
  const v = face.vertical;
  const size = v ? el.height : el.width;
  const mid = (v ? el.y : el.x) + size / 2;
  const t = (mid - edge.lo[0]) / (edge.len[0] || 1);
  const from = edge.lo[1];
  const room = edge.len[1];
  const start =
    room > size
      ? Math.max(from, Math.min(from + room - size, from + t * room - size / 2))
      : from + (room - size) / 2;
  const shift = edge.now - edge.was;
  const x = v ? el.x + shift : start;
  const y = v ? start : el.y + shift;
  return x === el.x && y === el.y ? el : { ...el, x, y };
}
