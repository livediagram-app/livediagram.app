// A gesture that only moves pieces slides the models already built for them (docs/specs/008-canvas/3d-view.md "Dragging
// is smooth"): when every piece a drag changes differs from where it started only by the same move, the scene builds
// them once, where they started, and slides them by the move each frame instead of building them again per pointer
// move (a room carrying its pieces rebuilt every one of them each move). Pure: no three.js, no DOM.

import type { Element } from '@livehuddle/document';
import type { PieceBounds } from './piece-pick';

export type Shift = { dx: number; dy: number };

// Whether `now` is `was` moved and nothing else changed (the same fields, each the same value but x and y).
function onlyMoved(was: Element, now: Element): Shift | null {
  const a = was as unknown as Record<string, unknown>;
  const b = now as unknown as Record<string, unknown>;
  if (typeof a.x !== 'number' || typeof b.x !== 'number') return null;
  const keys = Object.keys(b);
  if (keys.length !== Object.keys(a).length) return null;
  for (const k of keys) if (k !== 'x' && k !== 'y' && a[k] !== b[k]) return null;
  return { dx: b.x - a.x, dy: (b.y as number) - (a.y as number) };
}

/**
 * The one move every changed piece made from where the gesture found it (`before`), or null when any changed in some
 * other way (a resize, a turn, a restyle) or two moved differently, so they must be built as they are now.
 */
export function sharedShift(
  changed: readonly Element[],
  before: ReadonlyMap<string, Element>,
): Shift | null {
  let shift: Shift | null = null;
  for (const el of changed) {
    const was = before.get(el.id);
    const s = was ? onlyMoved(was, el) : null;
    if (!s) return null;
    if (shift && (Math.abs(s.dx - shift.dx) > 1e-9 || Math.abs(s.dy - shift.dy) > 1e-9))
      return null;
    shift = s;
  }
  return shift;
}

/** Flat x, y, z corners (a poster's picture, a screen's face) moved by `s`. */
export function shiftCorners(
  places: ReadonlyMap<string, readonly number[]>,
  s: Shift,
): Map<string, readonly number[]> {
  const out = new Map<string, readonly number[]>();
  for (const [id, c] of places)
    out.set(
      id,
      c.map((v, i) => (i % 3 === 0 ? v + s.dx : i % 3 === 1 ? v + s.dy : v)),
    );
  return out;
}

/** A piece's pick bounds moved by `s`: its box and its frame's centre (the extents are in its frame). */
export function shiftBounds(b: PieceBounds, s: Shift): PieceBounds {
  return {
    ...b,
    box: { ...b.box, x: b.box.x + s.dx, y: b.box.y + s.dy },
    f: { ...b.f, cx: b.f.cx + s.dx, cy: b.f.cy + s.dy },
  };
}

/**
 * Puts the lifted pieces' frozen bounds back as a gesture ends, but only where the frozen geometry still stands: an
 * entry that is no longer the one the gesture placed was rebuilt from the board (with the pieces' new places) when the
 * gesture ended, and putting the saved one back would leave the selection box and the press targets where the pieces
 * started. A rebuild makes a new bounds map, so `boundsById` not being `placedIn` (the map the gesture placed them in)
 * means it was rebuilt, even where the rebuild handed back the very bounds the gesture placed (the pieces' build
 * reuses an unchanged element's bounds: a dragged Large Screen's outline went back to where it started, 2026-12-01).
 */
export function restoreLiftedBounds(
  boundsById: Map<string, PieceBounds>,
  placedIn: ReadonlyMap<string, PieceBounds> | null,
  saved: ReadonlyMap<string, PieceBounds | undefined>,
  placed: ReadonlyMap<string, PieceBounds>,
): void {
  if (boundsById !== placedIn) return;
  for (const [id, b] of saved)
    if (b && boundsById.get(id) === placed.get(id)) boundsById.set(id, b);
}
