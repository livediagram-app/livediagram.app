// A print estimate as the model is built (docs/specs/032-model/model-pages.md "The print estimate"): how long it
// prints, the filament each colour takes and what it costs, worked out from the built meshes without slicing. A
// slicer's answer depends on its settings; this is the same order of magnitude, from a typical 0.4 mm nozzle at 0.2 mm
// layers: two walls and solid tops and bottoms (a shell 0.84 mm deep over the surface), the rest at the infill, the
// filament's density (PLA Basic's 1.26 g/cm³ by default), an average 3.2 mm³ a second through the nozzle (walls slow,
// infill fast), a second a layer to move between them, and a colour change (about 70 s and 0.25 g purged) each time a layer holds one more colour.
import type { BuiltModel } from '../build';
import type { Model } from '../model';
import { printedUnits } from './index';
import { DEFAULT_MATERIAL } from './materials';

export type EstimateSettings = {
  // The infill's share of the inside, 0 to 1.
  infill: number;
  // What a kilogram of filament costs, in the person's own currency.
  pricePerKg: number;
  // The filament's density, g/cm³ (PLA Basic's when absent).
  density?: number;
};

export const DEFAULT_ESTIMATE: EstimateSettings = {
  infill: 0.15,
  pricePerKg: DEFAULT_MATERIAL.gbpPerKg,
  density: DEFAULT_MATERIAL.density,
};

export type ColourEstimate = { colour: string; grams: number; cost: number };

export type PrintEstimate = {
  minutes: number;
  grams: number;
  cost: number;
  // Each colour's filament, most first.
  colours: ColourEstimate[];
  // Colour changes, and the filament they purge (counted in grams and cost).
  changes: number;
  purgeGrams: number;
  layers: number;
};

const SHELL_MM = 0.84;
const FLOW = 3.2; // mm³ a second, on average
const LAYER = 0.2;
const LAYER_SECONDS = 1;
const CHANGE_SECONDS = 70;
const PURGE_GRAMS = 0.25;
// Heating, levelling and the first layer's care, before the model starts.
const START_SECONDS = 180;

/** The estimate for what prints, or null when nothing does. */
export function estimatePrint(
  built: BuiltModel,
  model: Model,
  settings: EstimateSettings = DEFAULT_ESTIMATE,
): PrintEstimate | null {
  const units = printedUnits(built);
  if (!units.length) return null;
  const colourOf = new Map(model.parts.map((p) => [p.id, p.colour]));
  const per = new Map<string, { vol: number; area: number; lo: number; hi: number }>();
  let top = 0;
  for (const u of units) {
    const { positions: p, indices: ix, triPart, parts } = u.mesh;
    // Each triangle's signed volume against the unit's middle: summed per colour, the solid each colour's surface
    // bounds (exact for one colour, a fair split for several).
    let cx = 0;
    let cy = 0;
    let cz = 0;
    const n = p.length / 3;
    for (let i = 0; i < p.length; i += 3) {
      cx += p[i]!;
      cy += p[i + 1]!;
      cz += p[i + 2]!;
    }
    cx /= n;
    cy /= n;
    cz /= n;
    for (let t = 0; t < triPart.length; t++) {
      const a = ix[t * 3]! * 3;
      const b = ix[t * 3 + 1]! * 3;
      const c = ix[t * 3 + 2]! * 3;
      const ax = p[a]! - cx;
      const ay = p[a + 1]! - cy;
      const az = p[a + 2]! - cz;
      const bx = p[b]! - cx;
      const by = p[b + 1]! - cy;
      const bz = p[b + 2]! - cz;
      const qx = p[c]! - cx;
      const qy = p[c + 1]! - cy;
      const qz = p[c + 2]! - cz;
      const vol =
        (ax * (by * qz - bz * qy) - ay * (bx * qz - bz * qx) + az * (bx * qy - by * qx)) / 6;
      // The area from the edges b - a and c - a.
      const ux = bx - ax;
      const uy = by - ay;
      const uz = bz - az;
      const wx = qx - ax;
      const wy = qy - ay;
      const wz = qz - az;
      const area = Math.hypot(uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx) / 2;
      const colour = colourOf.get(parts[triPart[t]!]!) ?? '#9ca3af';
      let e = per.get(colour);
      if (!e) per.set(colour, (e = { vol: 0, area: 0, lo: Infinity, hi: -Infinity }));
      e.vol += vol;
      e.area += area;
      // No arrays here: a 300,000-triangle import runs this loop on every change.
      const lo = Math.min(p[a + 2]!, p[b + 2]!, p[c + 2]!);
      const hi = Math.max(p[a + 2]!, p[b + 2]!, p[c + 2]!);
      if (lo < e.lo) e.lo = lo;
      if (hi > e.hi) e.hi = hi;
      if (hi > top) top = hi;
    }
  }
  const infill = Math.min(1, Math.max(0, settings.infill));
  // g a mm³.
  const density = (settings.density ?? DEFAULT_MATERIAL.density) / 1000;
  let used = 0;
  const colours: ColourEstimate[] = [];
  for (const [colour, e] of per) {
    const vol = Math.max(0, e.vol);
    const shell = Math.min(vol, e.area * SHELL_MM);
    const mm3 = shell + (vol - shell) * infill;
    used += mm3;
    colours.push({ colour, grams: mm3 * density, cost: 0 });
  }
  const layers = Math.max(1, Math.ceil(top / LAYER));
  // A layer holding k colours changes filament k - 1 times, starting in the colour the last layer ended in when it
  // holds it, and once more when it does not (a colour stacked on another).
  let changes = 0;
  if (per.size > 1) {
    let last: string | null = null;
    for (let l = 0; l < layers; l++) {
      const z = (l + 0.5) * LAYER;
      const here: string[] = [];
      for (const [colour, e] of per) if (z >= e.lo && z <= e.hi) here.push(colour);
      if (!here.length) continue;
      const start: string = last !== null && here.includes(last) ? last : here[0]!;
      if (last !== null && start !== last) changes++;
      changes += here.length - 1;
      last = here.length > 1 ? here.find((c) => c !== start)! : start;
    }
  }
  const purgeGrams = changes * PURGE_GRAMS;
  const kg = settings.pricePerKg / 1000;
  for (const c of colours) c.cost = c.grams * kg;
  colours.sort((a, b) => b.grams - a.grams);
  const grams = used * density + purgeGrams;
  const seconds = START_SECONDS + used / FLOW + layers * LAYER_SECONDS + changes * CHANGE_SECONDS;
  return {
    minutes: seconds / 60,
    grams,
    cost: grams * kg,
    colours,
    changes,
    purgeGrams,
    layers,
  };
}
