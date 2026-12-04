// Where each lamp's light is (docs/specs/008-canvas/sky-and-weather.md "After dark the lights come on"): the halo
// round its shade, lantern, globe, bulb or flame and the pool it throws on the floor, the ground or the desk, on the
// canvas, at the heights its model stands them (models/lamps.ts, models/street-lamp.ts, models/outdoor-lights.ts),
// and whether it flickers (a candle, a flame). A Campfire and a Fireplace light the dark the same way, flickering. The glow is drawn (sky-light.ts), never a light in the scene.
// Pure: no three.js, no DOM.

import { festoonBulbs, festoonSag, FESTOON_POLE_INSET } from '@livehuddle/document';
import { LAMP_DESK_Z, LAMP_SHADE_Z } from './models/lamps';
import { STREET_LAMP_LANTERN_Z } from './models/street-lamp';
import { festoonStringZ, LAMPPOST_ARM, OUTDOOR_LIGHT_Z } from './models/outdoor-lights';
import { RISE } from './models/kit';
import { frameToCanvas, pieceFrame, type PieceBox, type PieceFrame } from './piece-frame';

/** At most this many lights on a board (a long festoon is a light a bulb), so their cost stays bounded. */
export const LAMP_LIGHT_MAX = 1500;

export type LampLight = {
  /** The halo's middle on the canvas and its height. */
  x: number;
  y: number;
  z: number;
  /** The halo's radius. */
  halo: number;
  /** The pool's middle, height and radius. */
  px: number;
  py: number;
  poolZ: number;
  /** The pool's radius; 0 throws none. */
  pool: number;
  /** Its flicker's phase, 0 to 1 (0 is steady). */
  flicker?: number;
};

type Spot = {
  /** In the model's frame: the halo's place, and the pool's offset from it. */
  at: (foot: PieceBoxFoot) => { x: number; y: number };
  /** Whether it flickers (a candle, a flame). */
  flicker?: boolean;
  poolAt?: { dx: number; dy: number };
  z: number;
  halo: number;
  poolZ: number;
  pool: number;
};
type PieceBoxFoot = { y0: number; y1: number };

const footMiddle = (f: PieceBoxFoot) => ({ x: 0, y: (f.y0 + f.y1) / 2 });

/** The heart of a Campfire's and a Fireplace's flames, as built (models/rounded.ts campfire, models/outdoor.ts
 *  fireplace), before the rise. */
export const CAMPFIRE_LIGHT_Z = 14;
export const FIREPLACE_LIGHT_Z = 15;

/** Each lamp kind's light, by its model's own numbers. */
const LAMP_SPOTS: Readonly<Record<string, Spot>> = {
  'floor-lamp': {
    at: footMiddle,
    z: LAMP_SHADE_Z['floor-lamp']! * RISE,
    halo: 26,
    poolZ: 0.6,
    pool: 64,
  },
  'table-lamp': {
    at: () => ({ x: 0, y: 0 }),
    z: LAMP_SHADE_Z['table-lamp']! * RISE,
    halo: 18,
    poolZ: (LAMP_DESK_Z + 0.4) * RISE,
    pool: 26,
  },
  'desk-lamp': {
    // The head over the desk, its pool where it points (models/lamps.ts desk-lamp).
    at: () => ({ x: 7.7, y: 2.7 }),
    poolAt: { dx: 3.4, dy: 3.4 },
    z: (LAMP_DESK_Z + 10.4) * RISE,
    halo: 13,
    poolZ: (LAMP_DESK_Z + 0.4) * RISE,
    pool: 22,
  },
  // The measure every outdoor light is lit to (the owner, 2026-11-28: "not very bright at night"): a strong halo and a
  // wide pool on the ground round it.
  'street-lamp': {
    at: footMiddle,
    z: STREET_LAMP_LANTERN_Z * RISE,
    halo: 52,
    poolZ: 0.6,
    pool: 190,
  },
  // The outdoor lights (docs/specs/009-elements/outdoor-lights.md); the Lamppost's two globes and the Festoon's bulbs
  // are worked out apart (lampLights).
  'bollard-light': {
    at: footMiddle,
    z: OUTDOOR_LIGHT_Z['bollard-light'] * RISE,
    halo: 16,
    poolZ: 0.6,
    pool: 70,
  },
  lantern: {
    at: footMiddle,
    z: OUTDOOR_LIGHT_Z.lantern * RISE,
    halo: 18,
    poolZ: 0.6,
    pool: 80,
    flicker: true,
  },
  'garden-torch': {
    at: footMiddle,
    z: OUTDOOR_LIGHT_Z['garden-torch'] * RISE,
    halo: 30,
    poolZ: 0.6,
    pool: 130,
    flicker: true,
  },
  // A fire lights the dark round it as a lamp does (the owner, 2026-11-30: "Bonfire element seems to emit no light in
  // the dark"): a warm flickering halo round its flames and a wide pool on the ground, the Campfire's as wide as a
  // Garden Torch's and more, the Fireplace's thrown forward onto the floor in front of its hearth.
  campfire: {
    at: footMiddle,
    z: CAMPFIRE_LIGHT_Z * RISE,
    halo: 40,
    poolZ: 0.6,
    pool: 170,
    flicker: true,
  },
  fireplace: {
    // The fire sits at the firebox's mouth (models/outdoor.ts fireplace, `y1 - 6`); its light falls on the floor in
    // front of the hearth.
    at: (f) => ({ x: 0, y: f.y1 - 6 }),
    poolAt: { dx: 0, dy: 40 },
    z: FIREPLACE_LIGHT_Z * RISE,
    halo: 28,
    poolZ: 0.6,
    pool: 110,
    flicker: true,
  },
};

/** The kinds with lights of their own shape: the Lamppost's two globes, the Festoon's bulbs. */
const MANY_LIGHT_KINDS = new Set(['lamppost', 'festoon-lights']);

/** Whether a kind glows after dark. */
function isLamp(kind: string): boolean {
  return kind in LAMP_SPOTS || MANY_LIGHT_KINDS.has(kind);
}

/** A steady phase from a piece's place, so each flame flickers to its own rhythm, the same for every viewer. */
export function flickerPhase(x: number, y: number): number {
  const v = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
  return 0.05 + 0.95 * (v - Math.floor(v));
}

/** The Lamppost's two globes: each a halo, one wide pool on the ground between them. */
function lamppostLights(f: PieceFrame, out: LampLight[]): void {
  const y = (f.foot.y0 + f.foot.y1) / 2;
  const z = OUTDOOR_LIGHT_Z.lamppost * RISE;
  const foot = frameToCanvas(f, 0, y);
  [-1, 1].forEach((s, i) => {
    const c = frameToCanvas(f, s * LAMPPOST_ARM, y);
    out.push({
      x: c.x,
      y: c.y,
      z,
      halo: 34,
      px: foot.x,
      py: foot.y,
      poolZ: 0.6,
      pool: i === 0 ? 210 : 0,
    });
  });
}

/** The Festoon's bulbs along its string: each a small halo, every other one a pool on the ground under it. */
function festoonLights(f: PieceFrame, out: LampLight[]): void {
  const { x0, y0, x1, y1 } = f.foot;
  const along = x1 - x0 >= y1 - y0;
  const length = along ? x1 - x0 : y1 - y0;
  const mid = along ? (y0 + y1) / 2 : (x0 + x1) / 2;
  const start = along ? x0 : y0;
  const p0 = FESTOON_POLE_INSET;
  const p1 = length - FESTOON_POLE_INSET;
  if (p1 <= p0) return;
  const sag = Math.min(18, festoonSag(length, 96) * 0.5);
  festoonBulbs(length).forEach((b, i) => {
    if (out.length >= LAMP_LIGHT_MAX) return;
    const u = (b.at - p0) / (p1 - p0);
    const c = along ? frameToCanvas(f, start + b.at, mid) : frameToCanvas(f, mid, start + b.at);
    const z = (festoonStringZ(sag, u) - 4) * RISE;
    out.push({
      x: c.x,
      y: c.y,
      z,
      halo: 9,
      px: c.x,
      py: c.y,
      poolZ: 0.6,
      pool: i % 2 === 0 ? 46 : 0,
    });
  });
}

/** Every lamp's light on the board, in board order. */
export function lampLights(
  elements: readonly ({ type: string } & Partial<PieceBox>)[],
): LampLight[] {
  const out: LampLight[] = [];
  for (const el of elements) {
    if (out.length >= LAMP_LIGHT_MAX) break;
    if (el.type !== 'shape' || !el.shape || !isLamp(el.shape)) continue;
    const f = pieceFrame(el as PieceBox);
    if (el.shape === 'lamppost') {
      lamppostLights(f, out);
      continue;
    }
    if (el.shape === 'festoon-lights') {
      festoonLights(f, out);
      continue;
    }
    const spot = LAMP_SPOTS[el.shape]!;
    const at = spot.at(f.foot);
    const c = frameToCanvas(f, at.x, at.y);
    const p = spot.poolAt ? frameToCanvas(f, at.x + spot.poolAt.dx, at.y + spot.poolAt.dy) : c;
    out.push({
      x: c.x,
      y: c.y,
      z: spot.z,
      halo: spot.halo,
      px: p.x,
      py: p.y,
      poolZ: spot.poolZ,
      pool: spot.pool,
      ...(spot.flicker ? { flicker: flickerPhase(c.x, c.y) } : {}),
    });
  }
  return out.length > LAMP_LIGHT_MAX ? out.slice(0, LAMP_LIGHT_MAX) : out;
}
