// Where a press starts a Wall, measured as the walls are seen (docs/specs/009-elements/room-builder.md "The Wall tool":
// "It starts on a wall", within WALL_START_REACH_PX screen px): on the flat plan by its zoom, in Real 3D through the
// camera the scene drew with, against the wall's whole standing face. Runs on a press, never per frame.

import {
  WALL_START_REACH_PX,
  wallLineStart,
  wallsOf,
  type Element,
  type WallStart,
} from '@livehuddle/document';
import { real3DDrawing, real3DScreenAt } from '@/lib/real-3d/real-3d-pick';
import { WALL_RISE } from '@/lib/real-3d/models/kit';
import { SPACE_WALL_HEIGHT } from '@/lib/space-3d/space-3d-walls';

type Pt = { x: number; y: number };

// The heights (as the scene draws them) a press on a standing wall is tested at: its foot to its top.
const FACE_HEIGHTS = [0, 0.25, 0.5, 0.75, 1].map((k) => k * SPACE_WALL_HEIGHT * WALL_RISE);

// Screen distance from `p` to the canvas point `t` along a-b at height z, or Infinity off screen.
function seenAt(a: Pt, b: Pt, t: number, z: number, p: Pt): number {
  const s = real3DScreenAt(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, z);
  return s ? Math.hypot(s.x - p.x, s.y - p.y) : Infinity;
}

// The nearest point to `p` along a-b at height z, as seen: a projected line is still a line, so the distance along it
// falls then rises and a ternary search finds its bottom.
function nearestSeen(a: Pt, b: Pt, z: number, p: Pt): { t: number; dist: number } {
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 24; i++) {
    const m1 = lo + (hi - lo) / 3;
    const m2 = hi - (hi - lo) / 3;
    if (seenAt(a, b, m1, z, p) <= seenAt(a, b, m2, z, p)) hi = m2;
    else lo = m1;
  }
  const t = (lo + hi) / 2;
  return { t, dist: seenAt(a, b, t, z, p) };
}

/**
 * The Wall a press starts, or null when it lands on no wall: on the flat plan the nearest point of any wall's centre
 * line within WALL_START_REACH_PX of the press (`raw`, canvas px) at `zoom`; in Real 3D the wall whose standing face is
 * seen nearest the press (`client`, screen px), within the same reach, at the point along it under the press.
 */
export function wallLineStartAt(
  elements: readonly Element[],
  raw: Pt,
  client: Pt,
  zoom: number,
): WallStart | null {
  if (!real3DDrawing()) return wallLineStart(raw, elements, WALL_START_REACH_PX / zoom);
  let best: { start: WallStart; dist: number } | null = null;
  for (const w of wallsOf(elements)) {
    for (const z of FACE_HEIGHTS) {
      const hit = nearestSeen(w.a, w.b, z, client);
      if (hit.dist > WALL_START_REACH_PX || (best && hit.dist >= best.dist)) continue;
      const at = { x: w.a.x + (w.b.x - w.a.x) * hit.t, y: w.a.y + (w.b.y - w.a.y) * hit.t };
      best = { start: { at, wall: { a: w.a, b: w.b }, from: w.room }, dist: hit.dist };
    }
  }
  return best?.start ?? null;
}

/**
 * How many canvas px WALL_START_REACH_PX screen px stand for at `at`: by the zoom on the flat plan, in Real 3D by how
 * far one canvas px there is seen to run.
 */
export function wallReachAt(at: Pt, zoom: number): number {
  const a = real3DScreenAt(at.x, at.y);
  const b = real3DScreenAt(at.x + 1, at.y);
  const scale = a && b ? Math.hypot(b.x - a.x, b.y - a.y) : 0;
  return WALL_START_REACH_PX / (scale > 0 ? scale : zoom);
}
