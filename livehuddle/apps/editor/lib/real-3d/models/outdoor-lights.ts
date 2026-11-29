// Real 3D's outdoor lights (docs/specs/009-elements/outdoor-lights.md): a heritage Lamppost with two globes, Festoon
// Lights strung between two poles and sagging between them, a Bollard Light, a Lantern and a Garden Torch, low poly in
// their own iron, bamboo and glass. Every glowing part (a globe, a bulb, a band, the candle, the flame) is built over-
// bright, so it reads lit from within and glows after dark (room-light.ts); the light it throws is drawn
// (lamp-lights.ts, sky-light.ts). Pure: no three.js, no DOM.

import { festoonBulbs, festoonSag, FESTOON_POLE_INSET } from '@livehuddle/document';
import type { Builder, ModelTable } from './kit';

const GREEN = 0x2d4a3e;
const GREEN_DEEP = 0x1e3329;
const CHARCOAL = 0x3b4045;
const IRON = 0x1f2326;
const GLOBE = 0xfff3d6;
const BULB = 0xffe7b0;
const BAMBOO = 0xc9a46a;
const BAMBOO_DEEP = 0x8f6b39;
const FLAME = 0xffb43d;
const FLAME_CORE = 0xffe9a8;

/** How much brighter than lit a glowing part is (as a lamp's shade, lamps.ts). */
const GLOW = 1.6;

/** Builds `draw`'s parts over-bright, so they read lit from within on every side. */
function glowing(m: Builder, draw: () => void, k = GLOW): void {
  const from = m.colours.length;
  draw();
  for (let i = from; i < m.colours.length; i++) m.colours[i]! *= k;
}

/** Each light's glowing middle as built (before the scene's rise), for its halo (lamp-lights.ts). */
export const OUTDOOR_LIGHT_Z = {
  lamppost: 103,
  'bollard-light': 18,
  lantern: 10,
  'garden-torch': 82,
} as const;
/** How far out each Lamppost globe hangs from the post, as built. */
export const LAMPPOST_ARM = 21;
/** How high the festoon's string meets each pole, as built. */
export const FESTOON_TOP = 76;
/** How far the bulbs hang under the string, as built. */
const BULB_DROP = 4;

/** Where a festoon's string is at `along` (0 to 1 of its span), how high and how far it has sagged. */
export function festoonStringZ(sag: number, u: number): number {
  return FESTOON_TOP - sag * 4 * u * (1 - u);
}

export const OUTDOOR_LIGHT_MODELS: ModelTable = {
  lamppost: (m, { f }) => {
    const { y0, y1 } = f.foot;
    const y = (y0 + y1) / 2;
    // The stepped base, square, and the fluted post rising from its collar.
    m.c(0, y, 16, 16, 0, 5, GREEN_DEEP);
    m.c(0, y, 12, 12, 5, 14, GREEN);
    m.cylinder(0, y, 14, 22, 3.6, 2.6, GREEN_DEEP, { segments: 12 });
    m.cylinder(0, y, 22, 108, 2.4, 1.8, GREEN, { segments: 10 });
    m.cylinder(0, y, 60, 62, 2.8, 2.8, GREEN_DEEP, { segments: 10 });
    // The crossbar, its scrolls under it, and an arm's cap over each globe.
    m.tube([-LAMPPOST_ARM - 2, y, 110], [LAMPPOST_ARM + 2, y, 110], 0.9, GREEN, { segments: 6 });
    for (const s of [-1, 1]) {
      m.tube([0, y, 100], [s * 9, y, 108], 0.6, GREEN, { segments: 5 });
      m.cylinder(s * LAMPPOST_ARM, y, 108, 111, 1.2, 2.6, GREEN_DEEP, { segments: 10 });
      glowing(m, () =>
        m.sphere(s * LAMPPOST_ARM, y, OUTDOOR_LIGHT_Z.lamppost, 5.6, 5.6, 5.8, GLOBE, {
          segments: 14,
          rings: 8,
        }),
      );
    }
    // The finial over the middle.
    m.cylinder(0, y, 108, 118, 1.6, 0.5, GREEN_DEEP, { segments: 8 });
    m.sphere(0, y, 119.5, 1.4, 1.4, 1.6, GREEN_DEEP, { segments: 8, rings: 5 });
  },

  'festoon-lights': (m, { f }) => {
    // Along the longer side, whichever way it is turned: a pole near each end and the string sagging between them.
    const { x0, y0, x1, y1 } = f.foot;
    const along = x1 - x0 >= y1 - y0;
    const length = along ? x1 - x0 : y1 - y0;
    const mid = along ? (y0 + y1) / 2 : (x0 + x1) / 2;
    const start = along ? x0 : y0;
    const at = (d: number, z: number): [number, number, number] =>
      along ? [start + d, mid, z] : [mid, start + d, z];
    const p0 = FESTOON_POLE_INSET;
    const p1 = length - FESTOON_POLE_INSET;
    const sag = Math.min(18, festoonSag(length, 96) * 0.5);
    for (const d of [p0, p1]) {
      const [px, py] = at(d, 0);
      m.cylinder(px, py, 0, 3, 3, 2.6, IRON, { segments: 10 });
      m.cylinder(px, py, 3, FESTOON_TOP + 3, 0.9, 0.75, IRON, { segments: 6 });
      m.sphere(px, py, FESTOON_TOP + 3.6, 1.2, 1.2, 1.2, IRON, { segments: 6, rings: 4 });
    }
    // The string, in short straight runs along its curve.
    const runs = Math.max(4, Math.min(24, Math.round((p1 - p0) / 24)));
    let prev = at(p0, FESTOON_TOP);
    for (let i = 1; i <= runs; i++) {
      const u = i / runs;
      const next = at(p0 + (p1 - p0) * u, festoonStringZ(sag, u));
      m.tube(prev, next, 0.35, IRON, { segments: 4 });
      prev = next;
    }
    // A bulb under the string every FESTOON_SPACING, hanging from a little holder.
    for (const b of festoonBulbs(length)) {
      const u = (b.at - p0) / (p1 - p0);
      const z = festoonStringZ(sag, u);
      const [bx, by] = at(b.at, 0);
      m.cylinder(bx, by, z - 1.6, z, 0.7, 0.7, IRON, { segments: 6 });
      glowing(m, () =>
        m.sphere(bx, by, z - BULB_DROP, 1.8, 1.8, 2.3, BULB, { segments: 8, rings: 5 }),
      );
    }
  },

  'bollard-light': (m, { f }) => {
    const { y0, y1 } = f.foot;
    const y = (y0 + y1) / 2;
    m.cylinder(0, y, 0, 15, 4.6, 4.4, CHARCOAL, { segments: 14 });
    glowing(m, () => m.cylinder(0, y, 15, 20, 4.2, 4.2, GLOBE, { segments: 14 }), 1.5);
    m.cylinder(0, y, 20, 21, 5.2, 5.2, CHARCOAL, { segments: 14 });
    m.sphere(0, y, 21, 5.2, 5.2, 1.8, CHARCOAL, { segments: 14, rings: 4, from: 0.5 });
  },

  lantern: (m, { f }) => {
    const { y0, y1 } = f.foot;
    const y = (y0 + y1) / 2;
    // A square foot, glass on four sides round a candle, iron at the corners, a peaked roof and a ring handle.
    m.c(0, y, 13, 13, 0, 2.5, IRON);
    glowing(m, () => m.c(0, y, 10, 10, 2.5, 15, GLOBE, { glass: true }), 1.3);
    m.cylinder(0, y, 2.5, 8, 1.8, 1.8, 0xfffaf0, { segments: 8 });
    glowing(m, () => m.sphere(0, y, 9.6, 1.1, 1.1, 1.8, FLAME, { segments: 8, rings: 5 }), 1.7);
    for (const [cx, cy] of [
      [-5, -5],
      [5, -5],
      [5, 5],
      [-5, 5],
    ] as const)
      m.c(cx, y + cy, 1.2, 1.2, 2.5, 15, IRON);
    m.cylinder(0, y, 15, 21, 8.6, 0.6, IRON, { segments: 4 });
    m.tube([-2.6, y, 21], [0, y, 24.5], 0.45, IRON, { segments: 4 });
    m.tube([0, y, 24.5], [2.6, y, 21], 0.45, IRON, { segments: 4 });
  },

  'garden-torch': (m, { f }) => {
    const { y0, y1 } = f.foot;
    const y = (y0 + y1) / 2;
    m.cylinder(0, y, 0, 70, 1.3, 1.1, BAMBOO, { segments: 8 });
    for (const z of [22, 46]) m.cylinder(0, y, z, z + 1.6, 1.5, 1.5, BAMBOO_DEEP, { segments: 8 });
    // The woven cup, wider at its top, and the wick.
    m.cylinder(0, y, 70, 78, 2.2, 4.4, BAMBOO_DEEP, { segments: 10 });
    m.cylinder(0, y, 78, 79.5, 0.6, 0.6, IRON, { segments: 6 });
    // The flame: a lick over the cup and its bright core.
    glowing(m, () => m.cylinder(0, y, 79, 90, 2.8, 0.2, FLAME, { segments: 8 }), 1.6);
    glowing(
      m,
      () => m.sphere(0, y, 81.5, 1.6, 1.6, 2.4, FLAME_CORE, { segments: 8, rings: 5 }),
      1.7,
    );
  },
};
