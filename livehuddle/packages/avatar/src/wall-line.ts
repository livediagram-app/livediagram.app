// A drawn Wall (docs/specs/009-elements/room-builder.md "Wall"): one straight interior wall, its centre line stored as
// two ends in 0..1 fractions of its box (`wallEnds`). The pure geometry the walk, the 3D view and the model share: the
// wall's line in canvas px. No React, no DOM.

import type { OutlineSegment } from './room-outline';

type WallBox = {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly rotation?: number;
  readonly wallEnds?: readonly { readonly x: number; readonly y: number }[];
};

/** Whether a stored `wallEnds` is usable: exactly two points. (Validation checks the 0..1 range.) */
function hasEnds(
  ends: WallBox['wallEnds'],
): ends is readonly [{ x: number; y: number }, { x: number; y: number }] {
  return Array.isArray(ends) && ends.length === 2;
}

/**
 * A Wall's centre line in canvas px: its two ends placed in its box, turned by its rotation about the box's middle; a
 * Wall with no `wallEnds` runs across the middle of its box along its longer side. Null when it has no length.
 */
export function wallLineSegment(el: WallBox): OutlineSegment | null {
  const ends = hasEnds(el.wallEnds)
    ? el.wallEnds
    : el.width >= el.height
      ? [
          { x: 0, y: 0.5 },
          { x: 1, y: 0.5 },
        ]
      : [
          { x: 0.5, y: 0 },
          { x: 0.5, y: 1 },
        ];
  let a = { x: el.x + ends[0].x * el.width, y: el.y + ends[0].y * el.height };
  let b = { x: el.x + ends[1].x * el.width, y: el.y + ends[1].y * el.height };
  if (a.x === b.x && a.y === b.y) return null;
  const turn = el.rotation ?? 0;
  if (Number.isFinite(turn) && turn % 360 !== 0) {
    const cx = el.x + el.width / 2;
    const cy = el.y + el.height / 2;
    const r = (turn * Math.PI) / 180;
    const cos = Math.cos(r);
    const sin = Math.sin(r);
    const spin = (p: { x: number; y: number }) => ({
      x: cx + (p.x - cx) * cos - (p.y - cy) * sin,
      y: cy + (p.x - cx) * sin + (p.y - cy) * cos,
    });
    a = spin(a);
    b = spin(b);
  }
  return { a, b };
}

/** A Wall's walls, as a room's are listed: its one centre line, or none for a Wall with no length. */
export function wallLineWalls(el: WallBox): OutlineSegment[] {
  const line = wallLineSegment(el);
  return line ? [line] : [];
}
