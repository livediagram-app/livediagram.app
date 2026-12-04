// The outdoor lights (docs/specs/009-elements/outdoor-lights.md): a Lamppost, a Bollard Light, a Lantern and a Garden
// Torch, fixed drawings in the furniture's vocabulary (seating.ts) upright from the room's camera, and Festoon Lights,
// drawn to its size along its longer side as the Road is. Each glowing part is a warm cream lit from within, and a
// soft warm pool lies round its foot (a `dye` part, half seen through). Their colours are their own; none takes the
// theme. The light after dark is the 3D scene's (sky-and-weather.md). Pure: no React, no DOM.

import type { FurnitureDrawing, FurniturePart } from './seating';
import { allSides, ellipse, path, rect } from './furniture-parts';
import { longRun } from '@livehuddle/avatar/water-crossing';
import { LAMP_TONES } from './office-lamps';

/** The colours that keep whatever the theme. */
export const OUTDOOR_LIGHT_TONES = {
  /** The Lamppost's heritage green iron and its deeper shade. */
  green: '#2d4a3e',
  greenDeep: '#1e3329',
  /** The Bollard's charcoal and the Lantern's and the poles' black iron. */
  charcoal: '#3b4045',
  iron: '#1f2326',
  /** The glowing glass and bulbs, and the pool they throw (the lamps' own). */
  globe: '#fff6dc',
  lit: LAMP_TONES.lit,
  pool: LAMP_TONES.pool,
  /** The torch's bamboo, its bindings and its flame. */
  bamboo: '#c9a46a',
  bambooDeep: '#8f6b39',
  flame: '#ffb43d',
  flameCore: '#ffe9a8',
  /** The festoon's wire. */
  wire: '#2a2a2a',
} as const;

const T = OUTDOOR_LIGHT_TONES;

// A heritage lamppost: a stepped square base, a fluted post, a scrolled crossbar near its top with an arm each side,
// each holding a round globe, and a finial over the middle; a warm pool on the ground round its foot.
const LAMPPOST_VIEW: FurnitureDrawing = {
  width: 72,
  height: 184,
  parts: [
    ellipse('dye', 36, 178, 34, 5.5, T.pool),
    ellipse('shadow', 36, 179, 13, 2.2),
    rect('panel', 25, 168, 22, 12, 1.5, T.green),
    rect('panel', 28, 158, 16, 11, 1.2, T.greenDeep),
    path('panel', 'M31 158L32.5 52H39.5L41 158Z', T.green),
    path('rail', 'M34.5 60V150M37.5 60V150'),
    rect('panel', 30, 100, 12, 4, 1, T.greenDeep),
    rect('panel', 30.5, 46, 11, 7, 1.5, T.greenDeep),
    // The crossbar and its scrolls, out to each arm.
    path('panel', 'M8 40H64V44H8Z', T.green),
    path('rail', 'M36 52C28 52 22 48 22 44M36 52C44 52 50 48 50 44'),
    // The globes, hanging under each end, lit from within, and their caps.
    rect('panel', 9, 30, 8, 10, 1, T.greenDeep),
    rect('panel', 55, 30, 8, 10, 1, T.greenDeep),
    ellipse('panel', 13, 22, 9, 10, T.globe),
    ellipse('panel', 59, 22, 9, 10, T.globe),
    ellipse('mark', 13, 22, 5, 6, T.lit),
    ellipse('mark', 59, 22, 5, 6, T.lit),
    path('glint', 'M8.5 18C9.5 15 11 14 12.5 13.5M54.5 18C55.5 15 57 14 58.5 13.5'),
    rect('panel', 9, 10, 8, 3, 1, T.greenDeep),
    rect('panel', 55, 10, 8, 3, 1, T.greenDeep),
    // The finial over the middle.
    rect('panel', 34, 32, 4, 8, 1, T.green),
    path('panel', 'M32 32H40L36 22Z', T.greenDeep),
    ellipse('mark', 36, 20.5, 2, 2, T.greenDeep),
  ],
  seats: [],
};

// A low round bollard in charcoal with a band of frosted glass lit under its cap, and a small pool round its foot.
const BOLLARD_LIGHT_VIEW: FurnitureDrawing = {
  width: 24,
  height: 48,
  parts: [
    ellipse('dye', 12, 44, 12, 3, T.pool),
    ellipse('shadow', 12, 45, 7, 1.6),
    path('panel', 'M5 45V16H19V45Z', T.charcoal),
    path('glint', 'M7.5 18V42'),
    rect('panel', 5, 9, 14, 7, 0.5, T.globe),
    rect('mark', 6, 10.5, 12, 4, 0, T.lit),
    path('panel', 'M3.5 9C3.5 5 7 3 12 3C17 3 20.5 5 20.5 9Z', T.charcoal),
  ],
  seats: [],
};

// A black iron lantern on the ground: a square foot, four glass sides round a lit candle, a peaked roof, a ring handle.
const LANTERN_VIEW: FurnitureDrawing = {
  width: 32,
  height: 52,
  parts: [
    ellipse('dye', 16, 48, 15, 3.2, T.pool),
    ellipse('shadow', 16, 49, 9, 1.8),
    rect('panel', 6, 43, 20, 6, 1, T.iron),
    rect('panel', 8, 22, 16, 21, 0.5, T.globe),
    rect('mark', 13.5, 32, 5, 10, 1, '#fffaf0'),
    path('mark', 'M16 24C14 27 14 29.5 16 31C18 29.5 18 27 16 24Z', T.flame),
    path('rail', 'M8 22V43M24 22V43M16 22V24'),
    path('glint', 'M10 25L10.8 40'),
    path('panel', 'M5 22H27L16 11Z', T.iron),
    path('rail', 'M12.5 11C12.5 5 19.5 5 19.5 11'),
  ],
  seats: [],
};

// A tall bamboo garden torch: a pole bound twice, a woven cup at its top and a flame over it.
const GARDEN_TORCH_VIEW: FurnitureDrawing = {
  width: 24,
  height: 120,
  parts: [
    ellipse('dye', 12, 115, 12, 3.2, T.pool),
    ellipse('shadow', 12, 116, 5, 1.4),
    rect('panel', 10, 34, 4, 82, 1.5, T.bamboo),
    path('rail', 'M10 60H14M10 88H14'),
    rect('panel', 9.2, 46, 5.6, 3, 1, T.bambooDeep),
    rect('panel', 9.2, 74, 5.6, 3, 1, T.bambooDeep),
    path('panel', 'M5 22H19L16 36H8Z', T.bambooDeep),
    path('rail', 'M6 27H18M7 31.5H17'),
    rect('panel', 11, 18, 2, 4, 0.5, T.iron),
    path('mark', 'M12 2C7 9 6.5 14 8 18.5C9.5 21 14.5 21 16 18.5C17.5 14 17 9 12 2Z', T.flame),
    path(
      'mark',
      'M12 9C10 12.5 10 15.5 11 18C11.6 19 12.4 19 13 18C14 15.5 14 12.5 12 9Z',
      T.flameCore,
    ),
  ],
  seats: [],
};

/** The outdoor lights drawn from a fixed grid, for OFFICE_ART. Each reads the same from every side and does not turn. */
export const OFFICE_OUTDOOR_LIGHT_ART = {
  lamppost: allSides(LAMPPOST_VIEW),
  'bollard-light': allSides(BOLLARD_LIGHT_VIEW),
  lantern: allSides(LANTERN_VIEW),
  'garden-torch': allSides(GARDEN_TORCH_VIEW),
} as const;

// --- Festoon Lights -------------------------------------------------------------------------------------------

/** A bulb every this many canvas px along the string, and the poles' inset from each end. */
export const FESTOON_SPACING = 32;
export const FESTOON_POLE_INSET = 6;

/** How far the string sags at its middle for a run `length` long, `across` deep, canvas px. */
export function festoonSag(length: number, across: number): number {
  return Math.min(across * 0.45, 8 + length * 0.06);
}

/** Where each bulb hangs along a run `length` long: its distance from the start and how far it has sagged (0 to 1). */
export function festoonBulbs(length: number): { at: number; sag: number }[] {
  const from = FESTOON_POLE_INSET;
  const span = length - 2 * from;
  if (span <= 0) return [];
  const n = Math.max(1, Math.floor(span / FESTOON_SPACING));
  const out: { at: number; sag: number }[] = [];
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n;
    // The string hangs as a parabola: no sag at the poles, the most at its middle.
    out.push({ at: from + span * u, sag: 4 * u * (1 - u) });
  }
  return out;
}

/**
 * Festoon Lights at their size: along a wide run, seen from the front, a slim pole at each end and the string sagging
 * between them with its bulbs hanging from it; down a tall run (turned), seen from above, a pole's foot at each end
 * and the string straight between them with its bulbs along it.
 */
export function festoonParts(width: number, height: number): FurniturePart[] {
  if (width <= 0 || height <= 0) return [];
  const { horizontal, length, across } = longRun(width, height);
  const n = (v: number) => Math.round(v * 100) / 100;
  const parts: FurniturePart[] = [];
  const bulbs = festoonBulbs(length);
  const p0 = FESTOON_POLE_INSET;
  const p1 = length - FESTOON_POLE_INSET;
  if (horizontal) {
    const top = Math.min(10, across * 0.15);
    const sag = festoonSag(length, across);
    // The pools on the ground under the string, then the poles, the wire and its bulbs.
    for (const b of bulbs) parts.push(ellipse('dye', n(b.at), n(across - 3), 9, 2.2, T.pool));
    parts.push(rect('panel', p0 - 1.5, top, 3, across - top - 2, 1, T.iron));
    parts.push(rect('panel', p1 - 1.5, top, 3, across - top - 2, 1, T.iron));
    const mid = (p0 + p1) / 2;
    parts.push(
      path(
        'rail',
        `M${n(p0)} ${n(top + 2)}Q${n(mid)} ${n(top + 2 + 2 * sag)} ${n(p1)} ${n(top + 2)}`,
      ),
    );
    for (const b of bulbs) {
      const y = top + 2 + b.sag * sag;
      parts.push(rect('panel', n(b.at - 1), n(y), 2, 2.5, 0.4, T.iron));
      parts.push(ellipse('panel', n(b.at), n(y + 5.5), 3.2, 3.6, T.globe));
      parts.push(ellipse('mark', n(b.at), n(y + 5.5), 1.6, 1.8, T.lit));
    }
    return parts;
  }
  // Down the canvas, from above: the poles' feet at each end, the string between them, the bulbs along it.
  const a = across / 2;
  parts.push(ellipse('panel', n(a), n(p0), 3, 3, T.iron));
  parts.push(ellipse('panel', n(a), n(p1), 3, 3, T.iron));
  parts.push(path('rail', `M${n(a)} ${n(p0)}V${n(p1)}`));
  for (const b of bulbs) {
    parts.push(ellipse('dye', n(a), n(b.at), Math.min(across / 2, 9), 6, T.pool));
    parts.push(ellipse('panel', n(a), n(b.at), 3.2, 3.2, T.globe));
    parts.push(ellipse('mark', n(a), n(b.at), 1.6, 1.6, T.lit));
  }
  return parts;
}
