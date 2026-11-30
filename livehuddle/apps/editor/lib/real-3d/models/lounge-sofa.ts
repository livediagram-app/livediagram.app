// Real 3D's Lounge Sofa (docs/specs/009-elements/chair.md "Lounge Sofa"): Home's comfier three-seater, every soft
// part a rounded cushion rather than a box (3d-engine.md "No blocky soft goods"). A low plinth on short tapered wooden
// legs, three deep seat cushions at a sitter's height, three plump back cushions leaning on a padded back, thick
// rolled arms, and a mustard and a cream scatter cushion in its corners. The fabric is the piece's colour (a
// terracotta unstyled, piece-material.ts). Built in the model's frame (kit.ts): its back at -y, its front toward +y,
// laid out on its 184 x 88 drawing and stretched with its box. Pure: no three.js, no DOM.

import { mix, type Rgb, type Vec3 } from '../mesh-builder';
import { pillow, type PillowStep } from './pillow';
import { SEAT_Z, type Builder, type ModelContext, type ModelTable } from './kit';

/** The Lounge Sofa's own colours (office-lounge-sofa.ts LOUNGE_SOFA_TONES): its legs and its scatter cushions. */
const LEG = 0x7c4f2c;
const MUSTARD = 0xe0a943;
const CREAM = 0xf1e6d2;

/** Heights as built (kit.ts RISE lifts them all): the legs, the plinth's top, the arms' and the back's tops. */
export const LOUNGE_SOFA_Z = { leg: 5, plinth: 10, arm: 25, back: 32 } as const;

/** Its drawing's grid (packages/avatar piece-seats.ts LOUNGE_SOFA_SEATS). */
const GRID_W = 184;
const GRID_D = 88;

// A cushion, `2hw` by `2hd` about its back face's middle `o`, `thick` through along `c`, its edges rolled.
function cushion(
  m: Builder,
  o: Vec3,
  b: Vec3,
  c: Vec3,
  hw: number,
  hd: number,
  thick: number,
  radius: number,
  colour: Rgb,
): void {
  const k = thick / 3;
  const steps: PillowStep[] = [
    { inset: 1.3 * k, c: 0 },
    { inset: 0.25 * k, c: 0.6 * k },
    { inset: 0, c: 1.4 * k },
    { inset: 0.35 * k, c: 2.4 * k },
    { inset: 1.3 * k, c: thick },
  ];
  const side = mix(colour, 0x000000, 0.1);
  pillow(m, { o, a: [1, 0, 0], b, c }, hw, hd, radius, steps, colour, {
    colours: [side, side, colour, colour],
    startFace: side,
    endFace: colour,
    corner: 3,
  });
}

const FLAT_B: Vec3 = [0, 1, 0];
const UP: Vec3 = [0, 0, 1];

/** The Lounge Sofa's model, for its box. */
export function loungeSofaModel(m: Builder, { f, t }: ModelContext): void {
  const sx = f.W / GRID_W;
  const sy = f.D / GRID_D;
  const X = (x: number) => x * sx;
  const Y = (y: number) => y * sy;
  const fab = t.seat;
  const deep = mix(fab, 0x000000, 0.2);
  const soft = mix(fab, 0xffffff, 0.08);
  const Z = LOUNGE_SOFA_Z;
  // Four short tapered legs, each a wider block over a narrower foot.
  for (const x of [X(-86), X(80)])
    for (const y of [Y(-40), Y(34)]) {
      m.b(x, y, 2, x + 6, y + 6, Z.leg, LEG, { bare: true });
      m.b(x + 1, y + 1, 0, x + 5, y + 5, 2, LEG, { bare: true });
    }
  // The plinth the cushions rest on, and the padded back behind them.
  m.b(X(-88), Y(-42), Z.leg, X(88), Y(40), Z.plinth, deep, { top: fab });
  m.b(X(-84), Y(-44), Z.plinth, X(84), Y(-32), Z.back - 6, deep, { top: soft });
  // Three deep seat cushions, their tops a sitter's height.
  const seatTop = SEAT_Z + 1;
  for (const x of [-46, 0, 46])
    cushion(m, [X(x), Y(5), Z.plinth], FLAT_B, UP, X(22.5), Y(32), seatTop - Z.plinth, 7, soft);
  // Three plump back cushions, leaning back a little against the padded back.
  const lean = 0.22;
  const back: Vec3 = [0, -lean, Math.sqrt(1 - lean * lean)];
  const out: Vec3 = [0, Math.sqrt(1 - lean * lean), lean];
  const backHalf = (Z.back - seatTop) / 2 + 1;
  for (const x of [-46, 0, 46])
    cushion(m, [X(x), Y(-37), seatTop + backHalf - 1], back, out, X(22), backHalf, 9, 7, fab);
  // Thick rolled arms either end, over the plinth.
  for (const x of [-79, 79])
    cushion(m, [X(x), Y(-2), Z.leg], FLAT_B, UP, X(13), Y(41), Z.arm - Z.leg, 9, fab);
  // A scatter cushion in each corner, leaning on the back cushions, clear of the sitters' seats.
  const tilt: Vec3 = [0, -0.45, 0.89];
  const face: Vec3 = [0, 0.89, 0.45];
  cushion(m, [X(-61), Y(-26), seatTop + 7], tilt, face, X(8.5), 9, 5, 4, MUSTARD);
  cushion(m, [X(61), Y(-26), seatTop + 7], tilt, face, X(8.5), 9, 5, 4, CREAM);
}

export const LOUNGE_SOFA_MODELS: ModelTable = { 'lounge-sofa': loungeSofaModel };
