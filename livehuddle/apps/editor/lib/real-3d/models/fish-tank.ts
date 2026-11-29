// Real 3D's Fish Tank (docs/specs/009-elements/fish-tank.md): a wooden stand with two doors, a glass tank on it in a
// thin dark frame, its water a clear aqua tint (glass, so the fish show from every side) in front of a deep blue
// backdrop, sand, pebbles and a rock on its floor, a lid with a strip light. The fish, bubbles and plants are the
// scene's own, instanced (fish-tank-life.ts). Pure: no three.js, no DOM.
import { mix, RISE, type ModelTable } from './kit';
import type { PieceFrame } from '../piece-frame';

const FRAME = 0x2f3640;
const WATER = 0x7fd3dc;
const BACKDROP = 0x2f7f96;
const SAND = 0xe8d6a8;
const PEBBLES = [0xa89f91, 0xc9c1b4, 0x8c857a] as const;
const ROCK = 0x7d7f86;
const LIGHT = 0xfff7d6;

/** The stand's top, the tank's floor and its lid (built, before RISE). */
export const STAND_Z = 24;
export const TANK_TOP_Z = 58;
const LID = 4;
/** How far in from the stand's edge the tank's glass stands, and how thick its sand lies (built). */
const TANK_IN = 2;
const SAND_Z = 3;

/** The water a tank's fish swim in, in its frame (x across, y front to back) and the scene's height (risen). */
export function fishTankWater(f: PieceFrame): {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  z0: number;
  z1: number;
} {
  const { x0, x1, y0, y1 } = f.foot;
  return {
    x0: x0 + TANK_IN + 2,
    x1: x1 - TANK_IN - 2,
    y0: y0 + TANK_IN + 2,
    y1: y1 - TANK_IN - 2,
    z0: (STAND_Z + SAND_Z) * RISE,
    z1: (TANK_TOP_Z - 2) * RISE,
  };
}

export const FISH_TANK_MODELS: ModelTable = {
  'fish-tank': (m, c) => {
    const { x0, x1, y0, y1 } = c.f.foot;
    const wood = c.t.top;
    // The stand: a cabinet with two doors, its top lipped, on a plinth.
    m.rounded(x0, y0, 2, x1, y1, STAND_Z, wood, 1.2);
    m.b(x0 + 1, y0 + 1, 0, x1 - 1, y1 - 1, 2, mix(wood, 0x000000, 0.35));
    const mid = (x0 + x1) / 2;
    m.b(x0 + 3, y1, 5, mid - 0.6, y1 + 0.6, STAND_Z - 3, mix(wood, 0xffffff, 0.08), { bare: true });
    m.b(mid + 0.6, y1, 5, x1 - 3, y1 + 0.6, STAND_Z - 3, mix(wood, 0xffffff, 0.08), { bare: true });
    m.b(mid - 3, y1 + 0.6, 12, mid - 2, y1 + 1.2, 16, FRAME, { bare: true, sharp: true });
    m.b(mid + 2, y1 + 0.6, 12, mid + 3, y1 + 1.2, 16, FRAME, { bare: true, sharp: true });
    // The tank's frame: a base rim, four corner posts and the lid.
    const tx0 = x0 + TANK_IN;
    const tx1 = x1 - TANK_IN;
    const ty0 = y0 + TANK_IN;
    const ty1 = y1 - TANK_IN;
    m.b(tx0, ty0, STAND_Z, tx1, ty1, STAND_Z + 1.4, FRAME);
    for (const [px, py] of [
      [tx0, ty0],
      [tx1 - 1.2, ty0],
      [tx0, ty1 - 1.2],
      [tx1 - 1.2, ty1 - 1.2],
    ] as const)
      m.b(px, py, STAND_Z, px + 1.2, py + 1.2, TANK_TOP_Z, FRAME, { sharp: true });
    m.b(tx0 - 0.6, ty0 - 0.6, TANK_TOP_Z, tx1 + 0.6, ty1 + 0.6, TANK_TOP_Z + LID, FRAME, {
      top: mix(FRAME, 0xffffff, 0.12),
    });
    // The lid's strip light, along its front.
    m.b(tx0 + 4, ty1 - 0.2, TANK_TOP_Z + 0.8, tx1 - 4, ty1 + 0.8, TANK_TOP_Z + LID - 0.8, LIGHT, {
      bare: true,
      sharp: true,
    });
    // A backdrop on its back wall, the sand, pebbles and a rock.
    m.b(tx0 + 1.2, ty0 + 0.2, STAND_Z + 1.4, tx1 - 1.2, ty0 + 1, TANK_TOP_Z, BACKDROP, {
      bare: true,
    });
    m.b(tx0 + 1.2, ty0 + 1, STAND_Z + 1.4, tx1 - 1.2, ty1 - 1.2, STAND_Z + SAND_Z, SAND, {
      bare: true,
    });
    const w = tx1 - tx0;
    const d = ty1 - ty0;
    PEBBLES.forEach((p, i) => {
      const px = tx0 + w * [0.24, 0.62, 0.8][i]!;
      const py = ty0 + d * [0.6, 0.75, 0.4][i]!;
      m.sphere(px, py, STAND_Z + SAND_Z, 1.8, 1.4, 1, p, { segments: 7, rings: 4 });
    });
    m.sphere(tx0 + w * 0.55, ty0 + d * 0.35, STAND_Z + SAND_Z, 5, 4, 5, ROCK, {
      segments: 8,
      rings: 5,
    });
    // The water: a clear aqua tint, glass on every side, so the fish show through it.
    m.b(tx0 + 1.2, ty0 + 1, STAND_Z + 1.4, tx1 - 1.2, ty1 - 1.2, TANK_TOP_Z - 1.5, WATER, {
      glass: true,
      bare: true,
      sharp: true,
    });
  },
};
