// Where each lamp's light is (docs/specs/008-canvas/sky-and-weather.md "After dark the lights come on"): the halo
// round its shade or lantern and the pool it throws on the floor or the desk, on the canvas, at the heights its model
// stands them (models/lamps.ts, models/street-lamp.ts). The glow is drawn (sky-light.ts), never a light in the scene.
// Pure: no three.js, no DOM.

import { LAMP_DESK_Z, LAMP_SHADE_Z } from './models/lamps';
import { STREET_LAMP_LANTERN_Z } from './models/street-lamp';
import { RISE } from './models/kit';
import { frameToCanvas, pieceFrame, type PieceBox } from './piece-frame';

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
  pool: number;
};

type Spot = {
  /** In the model's frame: the halo's place, and the pool's offset from it. */
  at: (foot: PieceBoxFoot) => { x: number; y: number };
  poolAt?: { dx: number; dy: number };
  z: number;
  halo: number;
  poolZ: number;
  pool: number;
};
type PieceBoxFoot = { y0: number; y1: number };

const footMiddle = (f: PieceBoxFoot) => ({ x: 0, y: (f.y0 + f.y1) / 2 });

/** Each lamp kind's light, by its model's own numbers. */
export const LAMP_SPOTS: Readonly<Record<string, Spot>> = {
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
  'street-lamp': {
    at: footMiddle,
    z: STREET_LAMP_LANTERN_Z * RISE,
    halo: 36,
    poolZ: 0.6,
    pool: 120,
  },
};

/** Whether a kind glows after dark. */
export function isLamp(kind: string): boolean {
  return kind in LAMP_SPOTS;
}

/** Every lamp's light on the board, in board order. */
export function lampLights(
  elements: readonly ({ type: string } & Partial<PieceBox>)[],
): LampLight[] {
  const out: LampLight[] = [];
  for (const el of elements) {
    if (el.type !== 'shape' || !el.shape || !isLamp(el.shape)) continue;
    const spot = LAMP_SPOTS[el.shape]!;
    const f = pieceFrame(el as PieceBox);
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
    });
  }
  return out;
}
