// Where rain, its rings and snow fall (docs/specs/008-canvas/sky-and-weather.md "Weather"): the floor is cut into
// cells, each with its own drops at places worked out from the cell alone, and only the cells round the middle of the
// view are filled, so the cost never grows with the board and a drop stays put as the view moves. No drop lies inside
// a room. Pure: the GPU moves them (weather-mesh.ts), from the time alone.

import type { Box } from './indoor-boxes';

/** A cell of the field, in canvas px. */
export const CELL = 256;
/** How many cells the field reaches each way from the middle's cell: 21 x 21 cells (D157). */
export const FIELD_CELLS = 10;
/** Drops (or flakes, or rings) per cell, by what falls (D157). */
export const PER_CELL = { rain: 7, ring: 2, snow: 6 } as const;
export type FieldKind = keyof typeof PER_CELL;

const SIDE = FIELD_CELLS * 2 + 1;
/** The most drops of a kind the field can hold: three floats each (x, y, phase 0 to 1). */
export function fieldCapacity(kind: FieldKind): number {
  return SIDE * SIDE * PER_CELL[kind];
}

/** A cell's place in the field: the cell a point is in. */
export function cellOf(x: number, y: number): { cx: number; cy: number } {
  return { cx: Math.floor(x / CELL), cy: Math.floor(y / CELL) };
}

/** A small integer hash to 0..1, the same on every device. */
function rand(a: number, b: number, c: number): number {
  let h = Math.imul(a, 0x27d4eb2d) ^ Math.imul(b, 0x165667b1) ^ Math.imul(c + 0x9e37, 0x85ebca6b);
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d);
  h ^= h >>> 12;
  h = Math.imul(h, 0x297a2d39);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

const SALT: Record<FieldKind, number> = { rain: 11, ring: 23, snow: 37 };

/**
 * Writes the field's drops round the focus's cell into `out` (x, y, phase each) and returns how many it wrote. A drop
 * inside any box is left out.
 */
export function precipField(
  focus: { x: number; y: number },
  boxes: readonly Box[],
  kind: FieldKind,
  out: Float32Array,
): number {
  const { cx, cy } = cellOf(focus.x, focus.y);
  const x0 = (cx - FIELD_CELLS) * CELL;
  const y0 = (cy - FIELD_CELLS) * CELL;
  const x1 = (cx + FIELD_CELLS + 1) * CELL;
  const y1 = (cy + FIELD_CELLS + 1) * CELL;
  // Only the boxes over the field are tested.
  const near = boxes.filter((b) => b.x1 >= x0 && b.x0 <= x1 && b.y1 >= y0 && b.y0 <= y1);
  const per = PER_CELL[kind];
  const salt = SALT[kind];
  let n = 0;
  const cap = Math.floor(out.length / 3);
  for (let j = cy - FIELD_CELLS; j <= cy + FIELD_CELLS; j++) {
    for (let i = cx - FIELD_CELLS; i <= cx + FIELD_CELLS; i++) {
      for (let k = 0; k < per && n < cap; k++) {
        const x = (i + rand(i, j, salt + k * 3)) * CELL;
        const y = (j + rand(i, j, salt + k * 3 + 1)) * CELL;
        let inside = false;
        for (const b of near)
          if (x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1) {
            inside = true;
            break;
          }
        if (inside) continue;
        out[n * 3] = x;
        out[n * 3 + 1] = y;
        out[n * 3 + 2] = rand(i, j, salt + k * 3 + 2);
        n++;
      }
    }
  }
  return n;
}
