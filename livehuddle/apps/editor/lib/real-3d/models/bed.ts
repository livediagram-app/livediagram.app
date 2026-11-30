// Real 3D's Bed (docs/specs/009-elements/bed.md "In 3D", DEFAULTS.md D312): the frame and headboard as boxes in the
// piece's own colour (an oak unstyled), a white mattress with softened edges, a pillow on a Single and two on a
// Double, and a soft blue duvet over the lower two thirds with its top folded back, all from the shared kit; no
// texture. Built in the model's frame (kit.ts): the headboard at the back (-y), the foot toward +y. Pure: no
// three.js, no DOM.

import { mix, type Rgb } from '../mesh-builder';
import { pillow, type PillowStep } from './pillow';
import type { Builder, ModelContext, ModelTable } from './kit';
import { hospitalBedModel } from './bed-hospital';

/** The bed's own colours (D312): the duvet and the white of its sheets and pillows. */
const DUVET = 0x8fa8c8;
const SHEET = 0xf5f3ee;

/** Heights as built (kit.ts RISE lifts them all): legs, the side rails' top, the mattress, the headboard. */
export const BED_Z = { leg: 4, rail: 9, mattress: 15, headboard: 34 } as const;
/** How deep the headboard is, from the back of the box. */
const HEAD_DEPTH = 6;

// A soft slab lying flat, `2hw` by `2hd` about (x, y), from z0 up `thick`, its edges rolled.
function slab(
  m: Builder,
  x: number,
  y: number,
  hw: number,
  hd: number,
  z0: number,
  thick: number,
  radius: number,
  colour: Rgb,
): void {
  const k = thick / 3;
  const steps: PillowStep[] = [
    { inset: 1.2 * k, c: 0 },
    { inset: 0.2 * k, c: 0.6 * k },
    { inset: 0, c: 1.4 * k },
    { inset: 0.4 * k, c: 2.4 * k },
    { inset: 1.4 * k, c: thick },
  ];
  const side = mix(colour, 0x000000, 0.1);
  pillow(
    m,
    { o: [x, y, z0], a: [1, 0, 0], b: [0, 1, 0], c: [0, 0, 1] },
    hw,
    hd,
    radius,
    steps,
    colour,
    { colours: [side, side, colour, colour], startFace: false, endFace: colour, corner: 3 },
  );
}

/** The Bed's model, for its box and its type. */
export function bedModel(m: Builder, c: ModelContext): void {
  // The Hospital Bed (care-pieces.md) is built by its own module: raised on castors, with its side rails.
  if (c.variant === 'hospital') {
    hospitalBedModel(m, c);
    return;
  }
  const { f, t, variant } = c;
  const W = f.W;
  const D = f.D;
  const x0 = -W / 2;
  const x1 = W / 2;
  const y0 = -D / 2;
  const y1 = D / 2;
  const wood = t.seat;
  const deep = mix(wood, 0x000000, 0.18);
  const top = mix(wood, 0xffffff, 0.06);
  // The legs, the frame's rails round the mattress, and its foot board.
  m.legs(x0 + 2, y0 + 2, x1 - 2, y1 - 2, BED_Z.leg, 5, deep);
  m.b(x0 + 2, y0 + HEAD_DEPTH, BED_Z.leg, x1 - 2, y1 - 2, BED_Z.rail, deep, { top });
  m.b(x0 + 2, y1 - 6, BED_Z.leg, x1 - 2, y1 - 2, BED_Z.rail + 4, deep, { top });
  // The headboard: a board standing at the head, higher than the mattress, a cap along its top and a panel seam.
  m.b(x0, y0, 0, x1, y0 + HEAD_DEPTH, BED_Z.headboard, deep, { top, front: wood });
  m.b(
    x0 - 1,
    y0 - 0.5,
    BED_Z.headboard,
    x1 + 1,
    y0 + HEAD_DEPTH + 0.5,
    BED_Z.headboard + 2.5,
    deep,
    {
      top,
    },
  );
  const panels = variant === 'double' ? 3 : 2;
  for (let i = 1; i < panels; i += 1) {
    const x = x0 + (W * i) / panels;
    m.b(
      x - 0.6,
      y0 + HEAD_DEPTH,
      BED_Z.rail + 4,
      x + 0.6,
      y0 + HEAD_DEPTH + 0.5,
      BED_Z.headboard - 4,
      deep,
      {
        bare: true,
      },
    );
  }
  // The mattress, inside the frame.
  const my0 = y0 + HEAD_DEPTH + 1;
  const my1 = y1 - 7;
  const mw = W / 2 - 6;
  const mattress = BED_Z.mattress - BED_Z.rail;
  slab(m, 0, (my0 + my1) / 2, mw, (my1 - my0) / 2, BED_Z.rail, mattress, 4, SHEET);
  // The pillows at its head, one on a Single and two on a Double.
  const ph = 10;
  const py = my0 + 4 + ph;
  const pillowsAt = variant === 'double' ? [-W / 4 + 1, W / 4 - 1] : [0];
  const pw = variant === 'double' ? W / 4 - 7 : W / 2 - 16;
  for (const x of pillowsAt) slab(m, x, py, pw, ph, BED_Z.mattress - 0.5, 5, 4, SHEET);
  // The duvet over the lower two thirds, a little over the mattress's sides and foot, its top edge folded back.
  const dy0 = my0 + (my1 - my0) / 3;
  const dy1 = my1 + 1.5;
  m.b(
    x0 + 5,
    dy0,
    BED_Z.mattress - 0.2,
    x1 - 5,
    dy1,
    BED_Z.mattress + 1.6,
    mix(DUVET, 0x000000, 0.08),
    {
      top: DUVET,
    },
  );
  m.b(x0 + 5, dy1 - 1.5, BED_Z.rail + 1, x1 - 5, dy1, BED_Z.mattress, mix(DUVET, 0x000000, 0.12), {
    bare: true,
  });
  m.b(
    x0 + 5,
    dy0 - 1,
    BED_Z.mattress + 1.6,
    x1 - 5,
    dy0 + 8,
    BED_Z.mattress + 2.8,
    mix(SHEET, 0x000000, 0.06),
    {
      top: SHEET,
    },
  );
}

export const BED_MODELS: ModelTable = { bed: bedModel };
