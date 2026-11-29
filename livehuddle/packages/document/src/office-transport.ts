// Water and transport (docs/specs/009-elements/water-and-transport.md): the River, the Bridge and the Train Line,
// drawn to their size along their longer side as the Road is, and the Bus Stop and the Food Truck, fixed drawings.
// Each drawing is a table of parts in the furniture's vocabulary, which both renderers paint (the editor's views and
// svg-render-faces). What moves on them (glints, leaves, trains, buses) is the 3D view's alone (apps/editor
// outdoor-motion). Pure: no React, no DOM.

import type { FurnitureDrawing, FurniturePart } from './seating';
import { allSides, ellipse, path, rect } from './furniture-parts';
import { longRun, riverBank } from '@livehuddle/avatar/water-crossing';

export {
  longRun,
  RIVER_BANK,
  riverBank,
  riverWater,
  riverWaterBoxes,
} from '@livehuddle/avatar/water-crossing';

/** A river's water when it has no fill of its own, and its deep twin on dark paper. */
export { RIVER_FILL, RIVER_FILL_DARK } from './river-fill';

/** The colours that keep whatever the theme. */
export const TRANSPORT_TONES = {
  bankGrass: '#7fae5a',
  bankEarth: '#8a6b4a',
  shallow: '#ffffff2e',
  deep: '#0000001f',
  ripple: '#ffffff73',
  plank: '#b0814f',
  plankSeam: '#00000033',
  rail: '#6b4a2e',
  footing: '#bdb6aa',
  ballast: '#9a958c',
  sleeper: '#7a5a3c',
  steel: '#c9ccd1',
  platform: '#d6d2ca',
  platformEdge: '#f2c94c',
  glass: '#cfe8f2',
  roof: '#3f6f73',
  pole: '#8a9099',
  sign: '#2f7fd9',
  truck: '#f1efe9',
  truckTrim: '#e85d4a',
  hatch: '#c9c4ba',
  menu: '#3a3f47',
  tyre: '#2b2b2b',
} as const;

const T = TRANSPORT_TONES;

/** A rect along a long piece: `from`/`to` along it, `a0`/`a1` across it, laid its way round. */
function along(
  horizontal: boolean,
  role: FurniturePart['role'],
  from: number,
  to: number,
  a0: number,
  a1: number,
  fill: string,
): FurniturePart {
  return horizontal
    ? rect(role, from, a0, to - from, a1 - a0, 0, fill)
    : rect(role, a0, from, a1 - a0, to - from, 0, fill);
}

/** A line along a long piece at `a` across it, as a path from `from` to `to`. */
function lineAlong(horizontal: boolean, from: number, to: number, a: number): string {
  const n = (v: number) => Math.round(v * 100) / 100;
  return horizontal ? `M${n(from)} ${n(a)}H${n(to)}` : `M${n(a)} ${n(from)}V${n(to)}`;
}

// --- River ----------------------------------------------------------------------------------------------------

/**
 * A river's drawing at its size: the water (the element's fill), lighter along each bank and darker down its middle,
 * a few ripple streaks along the flow, and a grassy earth bank along each long side.
 */
export function riverParts(width: number, height: number): FurniturePart[] {
  if (width <= 0 || height <= 0) return [];
  const { horizontal, length, across } = longRun(width, height);
  const bank = riverBank(across);
  const water = across - 2 * bank;
  const parts: FurniturePart[] = [rect('floor', 0, 0, width, height, 0)];
  const shallow = Math.min(10, water / 5);
  parts.push(along(horizontal, 'mark', 0, length, bank, bank + shallow, T.shallow));
  parts.push(
    along(horizontal, 'mark', 0, length, across - bank - shallow, across - bank, T.shallow),
  );
  parts.push(
    along(horizontal, 'mark', 0, length, across / 2 - water / 6, across / 2 + water / 6, T.deep),
  );
  // Ripples: short streaks along the flow, a fixed rhythm every 90 px, three lanes across.
  let d = '';
  for (let s = 20, i = 0; s + 30 < length; s += 90, i++) {
    const a = bank + water * [0.3, 0.62, 0.45][i % 3]!;
    d += lineAlong(horizontal, s, s + 26 + (i % 2) * 10, a);
  }
  if (d) parts.push(path('glint', d));
  // The banks: a green lip and an earth face down to the water.
  const lip = bank * 0.6;
  parts.push(along(horizontal, 'panel', 0, length, 0, lip, T.bankGrass));
  parts.push(along(horizontal, 'mark', 0, length, lip, bank, T.bankEarth));
  parts.push(along(horizontal, 'panel', 0, length, across - lip, across, T.bankGrass));
  parts.push(along(horizontal, 'mark', 0, length, across - bank, across - lip, T.bankEarth));
  return parts;
}

// --- Bridge ---------------------------------------------------------------------------------------------------

/** A bridge's rail along each long side and its stone footing at each end, canvas px. */
export const BRIDGE_RAIL = 6;
export const BRIDGE_FOOTING = 10;

/** A bridge's drawing at its size: planks across its span between two rails, a stone footing at each end. */
export function bridgeParts(width: number, height: number): FurniturePart[] {
  if (width <= 0 || height <= 0) return [];
  // The span runs along the longer side; the planks lie across it.
  const { horizontal, length, across } = longRun(width, height);
  const rail = Math.min(BRIDGE_RAIL, across / 8);
  const foot = Math.min(BRIDGE_FOOTING, length / 8);
  const parts: FurniturePart[] = [
    rect('shadow', 2, 3, width, height, 2),
    along(horizontal, 'panel', 0, length, 0, across, T.plank),
  ];
  let seams = '';
  for (let s = foot + 10; s < length - foot; s += 10)
    seams += horizontal ? `M${s} ${rail}V${across - rail}` : `M${rail} ${s}H${across - rail}`;
  if (seams) parts.push(path('rail', seams));
  parts.push(along(horizontal, 'panel', 0, foot, 0, across, T.footing));
  parts.push(along(horizontal, 'panel', length - foot, length, 0, across, T.footing));
  parts.push(along(horizontal, 'panel', 0, length, 0, rail, T.rail));
  parts.push(along(horizontal, 'panel', 0, length, across - rail, across, T.rail));
  return parts;
}

// --- Train Line -----------------------------------------------------------------------------------------------

/** The track's bed across a line, canvas px: the rest of a Train Platform's box is its platform. */
export const TRAIN_TRACK = 96;
/** The rails' gauge and the sleepers' pitch, canvas px. */
export const TRAIN_GAUGE = 44;
export const SLEEPER_EVERY = 20;

/** Where a line's track lies across it: the whole box, or on a platform the far side past the platform. */
export function trainTrack(across: number, platform: boolean): { a0: number; a1: number } {
  if (!platform || across <= TRAIN_TRACK) return { a0: 0, a1: across };
  return { a0: across - TRAIN_TRACK, a1: across };
}

/** A train line's drawing at its size: the gravel bed, sleepers, two rails and, on a platform, the platform. */
export function trainLineParts(width: number, height: number, platform = false): FurniturePart[] {
  if (width <= 0 || height <= 0) return [];
  const { horizontal, length, across } = longRun(width, height);
  const { a0, a1 } = trainTrack(across, platform);
  const mid = (a0 + a1) / 2;
  const gauge = Math.min(TRAIN_GAUGE, (a1 - a0) * 0.5);
  const parts: FurniturePart[] = [along(horizontal, 'floor', 0, length, a0, a1, T.ballast)];
  const sleeper = gauge + 20;
  for (let s = SLEEPER_EVERY / 2; s + 6 <= length; s += SLEEPER_EVERY)
    parts.push(
      along(horizontal, 'mark', s, s + 7, mid - sleeper / 2, mid + sleeper / 2, T.sleeper),
    );
  parts.push(
    along(horizontal, 'mark', 0, length, mid - gauge / 2 - 2, mid - gauge / 2 + 2, T.steel),
  );
  parts.push(
    along(horizontal, 'mark', 0, length, mid + gauge / 2 - 2, mid + gauge / 2 + 2, T.steel),
  );
  if (a0 > 0) {
    parts.push(along(horizontal, 'panel', 0, length, 0, a0, T.platform));
    parts.push(along(horizontal, 'mark', 0, length, a0 - 8, a0 - 4, T.platformEdge));
  }
  return parts;
}

// --- Bus Stop and Food Truck ----------------------------------------------------------------------------------

// A glass-backed shelter with a roof and a bench, a pole with a round bus sign beside it.
const BUS_STOP_VIEW: FurnitureDrawing = {
  width: 160,
  height: 96,
  parts: [
    ellipse('shadow', 76, 76, 72, 6),
    rect('panel', 10, 26, 112, 44, 2, T.glass),
    path('glint', 'M20 34l14 26M44 34l10 18'),
    rect('panel', 4, 14, 124, 14, 3, T.roof),
    rect('panel', 8, 26, 4, 46, 1, T.pole),
    rect('panel', 120, 26, 4, 46, 1, T.pole),
    rect('panel', 22, 58, 88, 8, 2, T.plank),
    rect('panel', 141, 18, 4, 66, 1, T.pole),
    ellipse('panel', 143, 18, 13, 13, T.sign),
    path('mark', 'M137 14h12M137 18h12M137 22h12', '#ffffff'),
  ],
  seats: [],
};

/** The Food Truck's hatch and menu board on its grid: the 3D view lights them while it is open. */
export const FOOD_TRUCK_HATCH = { x: 60, y: 34, w: 72, h: 30 } as const;
export const FOOD_TRUCK_MENU = { x: 140, y: 38, w: 30, h: 24 } as const;

// A boxy van side-on: a cab at the left, the hatch with its awning, the menu board, two wheels.
const FOOD_TRUCK_VIEW: FurnitureDrawing = {
  width: 192,
  height: 112,
  parts: [
    ellipse('shadow', 96, 98, 92, 7),
    rect('panel', 4, 20, 184, 70, 8, T.truck),
    rect('panel', 4, 70, 184, 12, 0, T.truckTrim),
    rect('panel', 10, 26, 36, 26, 4, T.glass),
    rect(
      'face',
      FOOD_TRUCK_HATCH.x,
      FOOD_TRUCK_HATCH.y,
      FOOD_TRUCK_HATCH.w,
      FOOD_TRUCK_HATCH.h,
      2,
      T.hatch,
    ),
    path('rail', 'M64 49h64'),
    rect('panel', 54, 26, 84, 8, 2, T.truckTrim),
    rect(
      'panel',
      FOOD_TRUCK_MENU.x,
      FOOD_TRUCK_MENU.y,
      FOOD_TRUCK_MENU.w,
      FOOD_TRUCK_MENU.h,
      2,
      T.menu,
    ),
    path('mark', 'M145 45h20M145 50h16M145 55h18', '#f6e7b4'),
    ellipse('panel', 40, 90, 12, 12, T.tyre),
    ellipse('panel', 152, 90, 12, 12, T.tyre),
    ellipse('mark', 40, 90, 5, 5, T.pole),
    ellipse('mark', 152, 90, 5, 5, T.pole),
  ],
  seats: [],
};

/** The grid pieces this module draws, for OFFICE_ART. */
export const OFFICE_TRANSPORT_ART = {
  'bus-stop': allSides(BUS_STOP_VIEW),
  'food-truck': allSides(FOOD_TRUCK_VIEW),
} as const;
