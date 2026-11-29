// The night floor (docs/specs/008-canvas/sky-and-weather.md "The floor and the horizon"): the floor is the page's,
// so the evening and the night are a see-through wash laid over it in the scene. Indoors it is lit: the wash there is
// fainter and warm. The region is cut along every room's edges into cells, each wholly outdoors or wholly indoors,
// and a row's neighbouring cells of one kind join, so the two meshes meet exactly at the walls. Pure.

import type { Box } from './indoor-boxes';

/** How far the wash reaches past the rooms (and round the board's origin), in canvas px: past any view's horizon. */
export const WASH_REACH = 40_000;

export type Wash = {
  /** Triangles (x, y pairs) of the floor outdoors. */
  outdoor: Float32Array;
  /** Triangles of the floor inside rooms. */
  indoor: Float32Array;
};

function sortedUnique(values: number[]): number[] {
  values.sort((a, b) => a - b);
  const out: number[] = [];
  for (const v of values) if (out.length === 0 || v - out[out.length - 1]! > 1e-6) out.push(v);
  return out;
}

/** The wash's two meshes over the region round the boxes (and the origin). */
export function nightWash(boxes: readonly Box[]): Wash {
  let rx0 = -WASH_REACH;
  let ry0 = -WASH_REACH;
  let rx1 = WASH_REACH;
  let ry1 = WASH_REACH;
  for (const b of boxes) {
    rx0 = Math.min(rx0, b.x0 - WASH_REACH);
    ry0 = Math.min(ry0, b.y0 - WASH_REACH);
    rx1 = Math.max(rx1, b.x1 + WASH_REACH);
    ry1 = Math.max(ry1, b.y1 + WASH_REACH);
  }
  const xs = sortedUnique([rx0, rx1, ...boxes.flatMap((b) => [b.x0, b.x1])]);
  const ys = sortedUnique([ry0, ry1, ...boxes.flatMap((b) => [b.y0, b.y1])]);
  const outdoor: number[] = [];
  const indoor: number[] = [];
  const quad = (to: number[], x0: number, y0: number, x1: number, y1: number) =>
    to.push(x0, y0, x1, y0, x1, y1, x0, y0, x1, y1, x0, y1);
  for (let j = 0; j + 1 < ys.length; j++) {
    const y0 = ys[j]!;
    const y1 = ys[j + 1]!;
    const my = (y0 + y1) / 2;
    // The boxes this row crosses, once per row.
    const row = boxes.filter((b) => b.y0 <= my && b.y1 >= my);
    let runFrom = xs[0]!;
    let runIn: boolean | null = null;
    for (let i = 0; i + 1 < xs.length; i++) {
      const mx = (xs[i]! + xs[i + 1]!) / 2;
      const inside = row.some((b) => b.x0 <= mx && b.x1 >= mx);
      if (runIn === null) runIn = inside;
      else if (inside !== runIn) {
        quad(runIn ? indoor : outdoor, runFrom, y0, xs[i]!, y1);
        runFrom = xs[i]!;
        runIn = inside;
      }
    }
    if (runIn !== null) quad(runIn ? indoor : outdoor, runFrom, y0, xs[xs.length - 1]!, y1);
  }
  return { outdoor: new Float32Array(outdoor), indoor: new Float32Array(indoor) };
}
