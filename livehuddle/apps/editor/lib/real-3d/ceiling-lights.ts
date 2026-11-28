// Where a room's ceiling lights fall (docs/specs/008-canvas/sky-and-weather.md "Rooms are lit after dark"): a soft
// warm pool on the floor under each light, in a grid across every Room, Corridor and Office Pod, so a lit room's floor
// reads lit from above at night. Pure: no three.js, no DOM.

import type { Box } from './indoor-boxes';

/** How far apart the lights hang, and how far in from the walls the first row is, canvas px. */
export const CEILING_SPACING = 220;
const INSET = 70;
/** How wide a light's pool is (its radius), canvas px. */
export const CEILING_POOL = 120;
/** At most this many pools on a board: a tower of a hundred rooms keeps its cost. */
export const CEILING_MAX = 600;

export type CeilingSpot = { x: number; y: number; r: number };

/** Every pool's middle and radius, in board order, at most CEILING_MAX. */
export function ceilingLights(boxes: readonly Box[], max = CEILING_MAX): CeilingSpot[] {
  const out: CeilingSpot[] = [];
  for (const b of boxes) {
    const w = b.x1 - b.x0;
    const h = b.y1 - b.y0;
    if (!(w > 0 && h > 0)) continue;
    // As many lights as fit across and down, at least one, spread evenly between the insets.
    const nx = Math.max(1, Math.round((w - 2 * INSET) / CEILING_SPACING) + 1);
    const ny = Math.max(1, Math.round((h - 2 * INSET) / CEILING_SPACING) + 1);
    const r = Math.min(CEILING_POOL, Math.max(40, Math.min(w, h) / 2));
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) {
        if (out.length >= max) return out;
        const x = nx === 1 ? (b.x0 + b.x1) / 2 : b.x0 + INSET + ((w - 2 * INSET) * i) / (nx - 1);
        const y = ny === 1 ? (b.y0 + b.y1) / 2 : b.y0 + INSET + ((h - 2 * INSET) * j) / (ny - 1);
        out.push({ x, y, r });
      }
  }
  return out;
}
