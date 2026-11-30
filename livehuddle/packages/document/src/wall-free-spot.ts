// A wall piece never lands over another (docs/specs/009-elements/wall-pieces.md "Never over another"), nor over a Door
// or a Window: one placed or let go where another already hangs on the same wall face slides along that face to the
// nearest free spot, as Add
// Another Room Sign passes over a taken spot (room-sign-place.ts). Pure: no React, no DOM.
import type { Element, ShapeElement } from './index';
import { mountedFace, mountsOnWall, type MountedFace } from './wall-mounted';

/** The gap a piece slid off another keeps from it along the wall, canvas px. */
export const WALL_SPOT_GAP = 12;

type Box = { x: number; y: number; width: number; height: number };

const overlaps = (a: Box, b: Box) =>
  a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;

const sameFace = (a: MountedFace, b: MountedFace) =>
  a.vertical === b.vertical && a.dir === b.dir && Math.abs(a.line - b.line) < 0.5;

// Whether two boxes share some of the axis across the face (so one slid along the face can meet the other).
const across = (a: Box, b: Box, vertical: boolean) =>
  vertical
    ? a.x < b.x + b.width && a.x + a.width > b.x
    : a.y < b.y + b.height && a.y + a.height > b.y;

/** The other wall pieces hung on the same wall face as `piece` that a slide along the face could meet. */
function faceMates(piece: ShapeElement, face: MountedFace, elements: readonly Element[]): Box[] {
  const out: Box[] = [];
  for (const o of elements) {
    if (o.type !== 'shape' || o.id === piece.id || !mountsOnWall(o.shape, o.variant)) continue;
    if (!across(piece, o, face.vertical)) continue;
    const f = mountedFace(o, elements);
    if (f && sameFace(f, face)) out.push(o);
  }
  // A Door or a Window in the same wall takes its stretch of both of the wall's faces: a piece hung over it would
  // hide the doorway or the glass (QA 2026-11-29: a Screen dropped on a back wall hung over the room's door).
  for (const o of elements) {
    if (o.type !== 'shape' || (o.shape !== 'door' && o.shape !== 'window')) continue;
    const quarter = Math.round(((((o.rotation ?? 0) % 360) + 360) % 360) / 90) % 2 === 1;
    const cx = o.x + o.width / 2;
    const cy = o.y + o.height / 2;
    // The opening runs along its width; turned a quarter, it runs the other way about its middle.
    if (quarter !== face.vertical) continue;
    if (Math.abs((face.vertical ? cx : cy) - face.line) > OPENING_ON_LINE) continue;
    const half = o.width / 2;
    out.push(
      face.vertical
        ? { x: piece.x, y: cy - half, width: piece.width, height: o.width }
        : { x: cx - half, y: piece.y, width: o.width, height: piece.height },
    );
  }
  return out;
}

/** How far a Door's or a Window's middle may stand off a face's wall line and still be in that wall, canvas px. */
const OPENING_ON_LINE = 4;

/** Whether `piece` overlaps another wall piece hung on the same wall face. */
export function overHungPiece(piece: ShapeElement, elements: readonly Element[]): boolean {
  if (!mountsOnWall(piece.shape, piece.variant)) return false;
  const face = mountedFace(piece, elements);
  return !!face && faceMates(piece, face, elements).some((o) => overlaps(piece, o));
}

/**
 * `piece` (already on a wall face) slid along that face to the nearest spot where it overlaps no other wall piece on
 * it: the spots tried are just past each one there (WALL_SPOT_GAP), inside the wall's run, and the nearest to where it
 * stands wins. The same piece when it overlaps nothing, stands on no wall, is not a wall piece, or no spot is free.
 */
export function freeWallSpot(piece: ShapeElement, elements: readonly Element[]): ShapeElement {
  if (!mountsOnWall(piece.shape, piece.variant)) return piece;
  const face = mountedFace(piece, elements);
  if (!face) return piece;
  const mates = faceMates(piece, face, elements);
  if (!mates.some((o) => overlaps(piece, o))) return piece;
  const v = face.vertical;
  const at = v ? piece.y : piece.x;
  const len = v ? piece.height : piece.width;
  const lo = face.lo;
  const hi = face.hi - len;
  if (hi < lo) return piece;
  const spans = mates.map((o): [number, number] =>
    v ? [o.y, o.y + o.height] : [o.x, o.x + o.width],
  );
  const free = (c: number) => spans.every(([a, b]) => c >= b || c + len <= a);
  let best: number | null = null;
  for (const [a, b] of spans) {
    for (const c of [a - len - WALL_SPOT_GAP, b + WALL_SPOT_GAP]) {
      if (c < lo || c > hi || !free(c)) continue;
      if (best === null || Math.abs(c - at) < Math.abs(best - at)) best = c;
    }
  }
  if (best === null) return piece;
  return v ? { ...piece, y: best } : { ...piece, x: best };
}
