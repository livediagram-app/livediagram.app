// Optimise Model (docs/specs/032-model/model-pages.md "The print estimate"): the changes that make a model quicker and
// cheaper to print without changing what it is, as one edit the person can undo.
//
// - Lay flat: a free-standing unit (a group, or a part alone, with no other unit over, under or touching it) is turned by a quarter or half turn
//   onto the side that prints lowest, so it takes fewer layers (and fewer colour changes), as long as no more of it
//   hangs over thin air. A unit over, under or touching another is part of an assembly and keeps its turn.
// - Onto the plate: a free-standing unit floating above the plate, or sunk below it, is set on it, so it needs no
//   supports under it and prints whole.
// - Fewer colours: colours so close the eye barely tells them apart become the one used most, saving a filament and
//   its colour changes.
//
// Nothing else changes: sizes, holes, the parts' look and where they stand on the plate stay as they were.
import type { BuiltModel } from '../build';
import { moveParts, turnParts } from '../edits';
import { apply3, turnMatrix } from '../geometry';
import type { Model, Vec3 } from '../model';
import {
  DEFAULT_ESTIMATE,
  estimatePrint,
  type EstimateSettings,
  type PrintEstimate,
} from './estimate';
import { printedUnits } from './index';

export type Optimised = {
  model: Model;
  // The estimate before: the caller builds the new model and estimates it, to say what was saved.
  before: PrintEstimate;
  // Units laid flatter, set on the plate (and not turned), and colours merged into another.
  turned: number;
  dropped: number;
  merged: number;
};

// The quarter and half turns that put each of a box's six sides down.
const TURNS: Vec3[] = [
  [90, 0, 0],
  [-90, 0, 0],
  [180, 0, 0],
  [0, 90, 0],
  [0, -90, 0],
];
// A face steeper than 45° below level, off the plate, needs support.
const OVERHANG = -Math.SQRT1_2;
// Two units this close (mm) touch.
const TOUCH = 0.3;
// Colours this close (RGB distance, 0 to 441) are the same filament to the eye.
const SAME_COLOUR = 28;

type Shape = { lo: Vec3; hi: Vec3; overhang: number };

// The unit's bounds and the area hanging over air once its points are turned by `m` about `pivot`.
function shapeOf(
  pos: Float32Array,
  ix: Uint32Array,
  m: ReturnType<typeof turnMatrix>,
  pivot: Vec3,
): Shape {
  const n = pos.length / 3;
  const out = new Float32Array(pos.length);
  const lo: Vec3 = [Infinity, Infinity, Infinity];
  const hi: Vec3 = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < n; i++) {
    const v = apply3(m, [
      pos[i * 3]! - pivot[0],
      pos[i * 3 + 1]! - pivot[1],
      pos[i * 3 + 2]! - pivot[2],
    ]);
    for (let k = 0; k < 3; k++) {
      const w = v[k]! + pivot[k]!;
      out[i * 3 + k] = w;
      if (w < lo[k]!) lo[k] = w;
      if (w > hi[k]!) hi[k] = w;
    }
  }
  let overhang = 0;
  for (let t = 0; t < ix.length; t += 3) {
    const a = ix[t]! * 3;
    const b = ix[t + 1]! * 3;
    const c = ix[t + 2]! * 3;
    if (Math.min(out[a + 2]!, out[b + 2]!, out[c + 2]!) < lo[2] + TOUCH) continue;
    const ux = out[b]! - out[a]!;
    const uy = out[b + 1]! - out[a + 1]!;
    const uz = out[b + 2]! - out[a + 2]!;
    const wx = out[c]! - out[a]!;
    const wy = out[c + 1]! - out[a + 1]!;
    const wz = out[c + 2]! - out[a + 2]!;
    const nx = uy * wz - uz * wy;
    const ny = uz * wx - ux * wz;
    const nz = ux * wy - uy * wx;
    const len = Math.hypot(nx, ny, nz);
    if (len > 0 && nz / len < OVERHANG) overhang += len / 2;
  }
  return { lo, hi, overhang };
}

// Whether two units overlap seen from above (any height): one stands on, over or in the other.
const sharesColumn = (a: Shape, b: Shape) =>
  [0, 1].every((k) => a.lo[k]! <= b.hi[k]! + TOUCH && b.lo[k]! <= a.hi[k]! + TOUCH);

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) || 0);

/** The optimised model and what changed, or null when nothing would. The model is laid flat and set on the plate
 *  from `built` (the model as it is now); the caller builds the result to show the estimate it makes. */
export function optimiseModel(
  built: BuiltModel,
  model: Model,
  settings: EstimateSettings = DEFAULT_ESTIMATE,
): Optimised | null {
  const before = estimatePrint(built, model, settings);
  if (!before) return null;
  const units = printedUnits(built).map((u) => {
    const ids = u.group ? model.parts.filter((p) => p.group === u.key).map((p) => p.id) : [u.key];
    const here = shapeOf(u.mesh.positions, u.mesh.indices, turnMatrix(undefined), [0, 0, 0]);
    return { u, ids, here };
  });
  let next = model;
  let turned = 0;
  let dropped = 0;
  for (const unit of units) {
    const { u, ids, here } = unit;
    // Free-standing: nothing else over or under it (text floating over a plaque is part of it, not a part to lay
    // down on the plate under it).
    if (units.some((o) => o !== unit && sharesColumn(o.here, here))) continue;
    const pivot: Vec3 = [0, 1, 2].map((k) => (here.lo[k]! + here.hi[k]!) / 2) as Vec3;
    const height = here.hi[2] - here.lo[2];
    let best: { turn: Vec3; shape: Shape } | null = null;
    for (const turn of TURNS) {
      const shape = shapeOf(u.mesh.positions, u.mesh.indices, turnMatrix(turn), pivot);
      const h = shape.hi[2] - shape.lo[2];
      // Lower by a tenth at least, with no more overhang than it has now.
      if (h > height * 0.9 || shape.overhang > here.overhang + 1) continue;
      if (!best || h < best.shape.hi[2] - best.shape.lo[2] - 0.01) best = { turn, shape };
    }
    let floor = here.lo[2];
    if (best) {
      next = turnParts(next, ids, best.turn, pivot);
      floor = best.shape.lo[2];
      turned++;
    }
    if (Math.abs(floor) > 0.01) {
      next = moveParts(next, ids, [0, 0, -floor]);
      if (!best) dropped++;
    }
  }
  // Near-identical colours of what prints become the one with the most filament.
  const used = before.colours.map((c) => c.colour.toLowerCase());
  const into = new Map<string, string>();
  for (let i = 0; i < used.length; i++) {
    if (into.has(used[i]!)) continue;
    const a = rgb(used[i]!);
    for (let j = i + 1; j < used.length; j++) {
      if (into.has(used[j]!)) continue;
      const b = rgb(used[j]!);
      if (Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!, a[2]! - b[2]!) < SAME_COLOUR)
        into.set(used[j]!, used[i]!);
    }
  }
  if (into.size)
    next = {
      ...next,
      parts: next.parts.map((p) => {
        const to = into.get(p.colour.toLowerCase());
        return to && !p.hole ? { ...p, colour: to } : p;
      }),
    };
  const merged = into.size;
  if (next === model) return null;
  return { model: next, before, turned, dropped, merged };
}
