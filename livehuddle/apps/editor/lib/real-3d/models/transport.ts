// Real 3D's water and transport pieces (docs/specs/009-elements/water-and-transport.md): the River's banks shelving
// to water below the lawn, the Bridge's deck, steps and rails (low, or a footbridge over traffic), the Train Line's
// sleepers and rails (and its platform), the Bus Stop's shelter and the Food Truck. The Food Truck's hatch and menu
// board, and everything that moves, are drawn by the motion layer (outdoor-motion-mesh.ts) on the places this file
// exports. Pure: no three.js, no DOM.
import {
  BRIDGE_RAIL,
  FOOD_TRUCK_HATCH,
  FOOD_TRUCK_MENU,
  longRun,
  RIVER_FILL,
  riverBank,
  TRAIN_GAUGE,
  SLEEPER_EVERY,
  trainTrack,
} from '@livehuddle/document';
import { faceNormal, mix, parseColour, shade, type Rgb, type Vec3 } from '../mesh-builder';
import { BRIDGE_DECK_THICK, bridgeProfile } from '../bridge-geometry';
import type { Builder, ModelTable } from './kit';

/** How far below the lawn a river's water lies, as built (risen by RISE in the scene). */
export const RIVER_WATER_Z = -2.6;

const GRASS = 0x7fae5a;
const EARTH = 0x7a5c3e;
const REED = 0x5f8f3a;
const PLANK = 0xb0814f;
const PLANK_DARK = 0x96693d;
const RAIL_WOOD = 0x6b4a2e;
const STONE = 0xbdb6aa;
const STEEL = 0x9aa1aa;
const SLEEPER = 0x6e5136;
const RAIL = 0xb9bec6;
const CONCRETE = 0xd6d2ca;
const EDGE_YELLOW = 0xf2c94c;
const ROOF = 0x3f6f73;
const POLE = 0x8a9099;
const SIGN = 0x2f7fd9;
const TRUCK = 0xf1efe9;
const TRUCK_TRIM = 0xe85d4a;
const TYRE = 0x2b2b2b;
const GLASS = 0xcfe8f2;
const HATCH_DARK = 0x3b2f2a;

/** A quad on a frame laid along a long piece: `s` along it, `a` across it, at heights per corner, lit from above. */
function upQuad(m: Builder, a: Vec3, b: Vec3, c: Vec3, d: Vec3, colour: Rgb): void {
  let n = faceNormal(a, b, c);
  if (n[2] < 0) n = [-n[0], -n[1], -n[2]];
  const rgb = shade(colour, 1);
  m.tri(a, b, c, n, n, n, rgb);
  m.tri(a, c, d, n, n, n, rgb);
}

/** A long piece's frame: its run and a point at (`s` along, `a` across) in the model's frame. */
function runOf(f: { foot: { x0: number; y0: number; x1: number; y1: number } }) {
  const { x0, y0, x1, y1 } = f.foot;
  const { horizontal, length, across } = longRun(x1 - x0, y1 - y0);
  const at = (s: number, a: number): [number, number] =>
    horizontal ? [x0 + s, y0 + a] : [x0 + a, y0 + s];
  /** A box from (s0, a0) to (s1, a1) on the plan, z0 to z1. */
  const box = (
    m: Builder,
    s0: number,
    s1: number,
    a0: number,
    a1: number,
    z0: number,
    z1: number,
    colour: Rgb,
    o: { top?: Rgb; bare?: boolean } = {},
  ) => {
    const [p, q] = at(s0, a0);
    const [r, t] = at(s1, a1);
    m.b(p, q, z0, r, t, z1, colour, o);
  };
  return { horizontal, length, across, at, box };
}

/** The Food Truck's hatch and menu board in its model's frame: x from and to, z from and to (as built). */
export function truckPlaces(W: number): {
  hatch: { x0: number; x1: number; z0: number; z1: number };
  menu: { x0: number; x1: number; z0: number; z1: number };
} {
  const gx = (g: number) => (g / 192 - 0.5) * W;
  return {
    hatch: {
      x0: gx(FOOD_TRUCK_HATCH.x),
      x1: gx(FOOD_TRUCK_HATCH.x + FOOD_TRUCK_HATCH.w),
      z0: 22,
      z1: 38,
    },
    menu: {
      x0: gx(FOOD_TRUCK_MENU.x),
      x1: gx(FOOD_TRUCK_MENU.x + FOOD_TRUCK_MENU.w),
      z0: 18,
      z1: 36,
    },
  };
}

export const TRANSPORT_MODELS: ModelTable = {
  river: (m, { f, fill }) => {
    const r = runOf(f);
    const bank = riverBank(r.across);
    const water = parseColour(fill ?? RIVER_FILL);
    const z = RIVER_WATER_Z;
    const L = r.length;
    const A = r.across;
    const p = (s: number, a: number, h: number): Vec3 => [...r.at(s, a), h];
    // The water: lighter shallows along each bank, a deeper channel down the middle.
    const shallow = Math.min(12, (A - 2 * bank) / 4);
    const strip = (a0: number, a1: number, c: Rgb) =>
      upQuad(m, p(0, a0, z), p(L, a0, z), p(L, a1, z), p(0, a1, z), c);
    strip(bank, bank + shallow, mix(water, 0xffffff, 0.22));
    strip(bank + shallow, A - bank - shallow, mix(water, 0x0b2a3a, 0.18));
    strip(A - bank - shallow, A - bank, mix(water, 0xffffff, 0.22));
    // Each bank: a grassy lip, then earth shelving down to the water.
    const lip = bank * 0.55;
    for (const [outer, inner, edge] of [
      [0, lip, bank],
      [A, A - lip, A - bank],
    ] as const) {
      upQuad(m, p(0, outer, 0.5), p(L, outer, 0.5), p(L, inner, 0.5), p(0, inner, 0.5), GRASS);
      upQuad(m, p(0, inner, 0.5), p(L, inner, 0.5), p(L, edge, z), p(0, edge, z), EARTH);
    }
    // A few clumps of reeds along the banks, a fixed rhythm.
    for (let s = 60, i = 0; s < L - 20; s += 170, i++) {
      const a = i % 2 === 0 ? bank - 1.5 : A - bank + 1.5;
      for (let k = 0; k < 3; k++) {
        const [x, y] = r.at(s + k * 3, a + (k - 1) * 1.2);
        m.c(x, y, 1.2, 1.2, z, 8 + k * 2, REED, { bare: true });
      }
    }
  },

  bridge: (m, { f, high }) => {
    const r = runOf(f);
    const A = r.across;
    const rail = Math.min(BRIDGE_RAIL, A / 8);
    const steps = bridgeProfile(r.length, high === true);
    for (const st of steps) {
      const deck = st.s1 - st.s0 > 40;
      const z0 = high && deck ? st.z - BRIDGE_DECK_THICK : high ? 0 : st.z - BRIDGE_DECK_THICK;
      if (!deck) {
        r.box(m, st.s0, st.s1, 0, A, Math.min(0, z0), st.z, STONE, {
          top: PLANK,
        });
        continue;
      }
      // The deck: planks across it, alternately shaded.
      r.box(m, st.s0, st.s1, 0, A, z0, st.z - 0.6, PLANK_DARK);
      for (let s = st.s0, i = 0; s < st.s1; s += 10, i++)
        r.box(
          m,
          s,
          Math.min(st.s1, s + 9.4),
          rail,
          A - rail,
          st.z - 0.6,
          st.z,
          i % 2 ? PLANK : PLANK_DARK,
          {
            bare: true,
          },
        );
      // A footbridge's legs at each end of its deck.
      if (high)
        for (const s of [st.s0, st.s1 - 4])
          for (const a of [0, A - 4]) r.box(m, s, s + 4, a, a + 4, 0, z0, STEEL);
    }
    // The rails: a post every 24 px and a top rail, each side, following the steps.
    for (const st of steps) {
      const zTop = st.z + 12;
      for (const a0 of [0, A - rail]) {
        r.box(m, st.s0, st.s1, a0, a0 + rail, zTop - 1.6, zTop, RAIL_WOOD);
        for (let s = st.s0; s <= st.s1 - 2; s += 24)
          r.box(m, s, s + 2, a0 + rail / 2 - 1, a0 + rail / 2 + 1, st.z, zTop - 1.6, RAIL_WOOD, {
            bare: true,
          });
      }
    }
  },

  'train-line': (m, { f, variant }) => {
    const r = runOf(f);
    const platform = variant === 'platform';
    const { a0, a1 } = trainTrack(r.across, platform);
    const mid = (a0 + a1) / 2;
    const gauge = Math.min(TRAIN_GAUGE, (a1 - a0) * 0.5);
    const sleeper = gauge + 20;
    for (let s = SLEEPER_EVERY / 2; s + 6 <= r.length; s += SLEEPER_EVERY)
      r.box(m, s, s + 7, mid - sleeper / 2, mid + sleeper / 2, 0, 0.9, SLEEPER, { bare: true });
    for (const a of [mid - gauge / 2, mid + gauge / 2])
      r.box(m, 0, r.length, a - 1.6, a + 1.6, 0.9, 2.4, STEEL, { top: RAIL });
    if (a0 > 0) {
      r.box(m, 0, r.length, 0, a0, 0, 2.4, CONCRETE);
      r.box(m, 0, r.length, a0 - 8, a0 - 4, 2.4, 2.6, EDGE_YELLOW, { bare: true });
    }
  },

  'bus-stop': (m, { f }) => {
    const { y0, y1 } = f.foot;
    const W = f.W;
    const left = -W / 2 + 8;
    const right = W / 2 - 36;
    // The back panel of glass between two posts, the roof over it, a bench inside.
    m.b(left, y0, 4, right, y0 + 1.5, 46, GLASS, { glass: true });
    for (const x of [left - 2, right]) m.b(x, y0, 0, x + 2.5, y0 + 2.5, 50, POLE);
    m.b(left - 4, y0 - 2, 50, right + 4, y1 + 10, 53, ROOF, { top: mix(ROOF, 0xffffff, 0.12) });
    m.b(left + 10, y0 + 3, 14, right - 10, y0 + 12, 16, PLANK, { top: mix(PLANK, 0xffffff, 0.1) });
    for (const x of [left + 14, right - 16])
      m.b(x, y0 + 5, 0, x + 2, y0 + 10, 14, POLE, { bare: true });
    // The sign on its pole.
    const px = W / 2 - 16;
    const py = y1 - 6;
    m.cylinder(px, py, 0, 70, 1.4, 1.4, POLE, { segments: 10 });
    m.cylinder(px, py, 66, 82, 7, 7, SIGN, { segments: 18, sx: 1, sy: 0.18, top: SIGN });
    m.b(px - 4.5, py + 1.4, 73, px + 4.5, py + 1.8, 75, 0xffffff, { bare: true });
  },

  'food-truck': (m, { f }) => {
    const { y0, y1 } = f.foot;
    const W = f.W;
    const x0 = -W / 2 + 4;
    const x1 = W / 2 - 4;
    const { hatch } = truckPlaces(W);
    // The body on its wheels, a red band low round it, the cab's windscreen at the left.
    m.rounded(x0, y0, 7, x1, y1, 48, TRUCK, 2.4, { top: mix(TRUCK, 0xffffff, 0.2) });
    m.b(x0 - 0.2, y0 - 0.2, 9, x1 + 0.2, y1 + 0.2, 14, TRUCK_TRIM, { bare: true });
    m.b(x0 + 4, y1, 26, x0 + 34, y1 + 0.5, 42, GLASS, { glass: true });
    for (const x of [x0 + 26, x1 - 26])
      for (const y of [y0 + 1, y1 - 7]) m.rounded(x - 8, y, 0, x + 8, y + 6, 14, TYRE, 2);
    // The hatch's opening (its flap is the motion layer's), the counter under it, the awning's bar over it.
    m.b(hatch.x0, y1, hatch.z0, hatch.x1, y1 + 0.4, hatch.z1, HATCH_DARK, { bare: true });
    m.b(hatch.x0 - 2, y1, hatch.z0 - 2, hatch.x1 + 2, y1 + 6, hatch.z0, mix(TRUCK, 0x000000, 0.08));
    m.b(hatch.x0 - 4, y1, hatch.z1, hatch.x1 + 4, y1 + 1.2, hatch.z1 + 3, TRUCK_TRIM);
  },
};
