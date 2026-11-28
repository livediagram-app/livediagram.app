// livehuddle's River and Bridge (its docs/specs/009-elements/water-and-transport.md "River", "Bridge"): where a
// river's water lies (between its two banks, along its longer side), and how the bridges that cross it from bank to
// bank cut that water into the boxes a character cannot walk into, leaving a dry way across each bridge. Pure: no
// React, no DOM.

import type { Rect } from '@liveworkspace/model-core/geometry-primitives';

/** A river's bank along each long side, canvas px (a fifth of its width when that is less). */
export const RIVER_BANK = 14;

/** Which way a long piece runs (its longer side) and its two sizes. */
export function longRun(width: number, height: number) {
  const horizontal = width >= height;
  return { horizontal, length: horizontal ? width : height, across: horizontal ? height : width };
}

/** The bank's band on a river `across` wide. */
export function riverBank(across: number): number {
  return Math.min(RIVER_BANK, across / 5);
}

/** A river's water: its box less a bank along each long side. */
export function riverWater(r: Rect): Rect {
  const { horizontal, across } = longRun(r.width, r.height);
  const b = riverBank(across);
  return horizontal
    ? { x: r.x, y: r.y + b, width: r.width, height: Math.max(0, r.height - 2 * b) }
    : { x: r.x + b, y: r.y, width: Math.max(0, r.width - 2 * b), height: r.height };
}

/**
 * The river's water as the boxes a character cannot walk into: the water less every bridge that crosses it from bank
 * to bank (its box covers the water's whole width), each such bridge cutting the run along the river's length. A
 * bridge that reaches only part way across cuts nothing. In order along the river; none of zero length.
 */
export function riverWaterBoxes(river: Rect, bridges: readonly Rect[]): Rect[] {
  const w = riverWater(river);
  if (w.width <= 0 || w.height <= 0) return [];
  const horizontal = river.width >= river.height;
  const start = horizontal ? w.x : w.y;
  const end = start + (horizontal ? w.width : w.height);
  const a0 = horizontal ? w.y : w.x;
  const a1 = a0 + (horizontal ? w.height : w.width);
  const cuts: [number, number][] = [];
  for (const b of bridges) {
    const b0 = horizontal ? b.y : b.x;
    const b1 = b0 + (horizontal ? b.height : b.width);
    // From bank to bank: the bridge covers the water's whole width.
    if (b0 > a0 || b1 < a1) continue;
    const s0 = Math.max(start, horizontal ? b.x : b.y);
    const s1 = Math.min(end, horizontal ? b.x + b.width : b.y + b.height);
    if (s1 > s0) cuts.push([s0, s1]);
  }
  cuts.sort((p, q) => p[0] - q[0]);
  const out: Rect[] = [];
  let at = start;
  const push = (from: number, to: number) => {
    if (to - from <= 0) return;
    out.push(
      horizontal
        ? { x: from, y: w.y, width: to - from, height: w.height }
        : { x: w.x, y: from, width: w.width, height: to - from },
    );
  };
  for (const [s0, s1] of cuts) {
    push(at, s0);
    at = Math.max(at, s1);
  }
  push(at, end);
  return out;
}
