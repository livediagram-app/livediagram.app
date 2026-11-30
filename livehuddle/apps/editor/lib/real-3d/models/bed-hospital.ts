// Real 3D's Hospital Bed (docs/specs/009-elements/care-pieces.md "The pieces"), the Bed's `hospital` type: a steel
// frame on four castors, the mattress raised higher than a Single's, a padded head board and a lower foot board in the
// piece's own colour (unstyled, a clinical blue-grey), a steel side rail along each side of the mattress's upper half, white
// sheets and pillow and a pale blue blanket folded back at its top. Built in the Bed's frame (bed.ts): the head board at
// the back (-y), the foot toward +y. Pure: no three.js, no DOM.

import { mix } from '../mesh-builder';
import { pillow, type PillowStep } from './pillow';
import type { Builder, ModelContext } from './kit';

const SHEET = 0xf5f3ee;
const BLANKET = 0xb9d3e0;
const STEEL = 0xcbd5e1;
const STEEL_DEEP = 0x8a96a8;
const TYRE = 0x1f2937;

/** Heights as built (kit.ts RISE lifts them all): the frame, the mattress's top, the rails', the boards'. */
export const HOSPITAL_BED_Z = {
  frame: 8,
  deck: 12,
  mattress: 21,
  rail: 27,
  foot: 28,
  head: 38,
} as const;
const Z = HOSPITAL_BED_Z;
/** How deep the head and foot boards are. */
const BOARD = 4;

// A soft slab lying flat about (x, y), as the Bed's mattress and pillows are (bed.ts slab).
function slab(
  m: Builder,
  x: number,
  y: number,
  hw: number,
  hd: number,
  z0: number,
  thick: number,
  colour: number,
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
  pillow(m, { o: [x, y, z0], a: [1, 0, 0], b: [0, 1, 0], c: [0, 0, 1] }, hw, hd, 4, steps, colour, {
    colours: [side, side, colour, colour],
    startFace: false,
    endFace: colour,
    corner: 3,
  });
}

/** The Hospital Bed's model, for its box. */
export function hospitalBedModel(m: Builder, { f, t }: ModelContext): void {
  const W = f.W;
  const D = f.D;
  const x0 = -W / 2;
  const x1 = W / 2;
  const y0 = -D / 2;
  const y1 = D / 2;
  const board = t.seat;
  const boardDeep = mix(board, 0x000000, 0.18);
  // The castors at the four corners, their legs up to the frame, and the steel frame under the mattress's deck.
  for (const x of [x0 + 9, x1 - 9])
    for (const y of [y0 + 12, y1 - 12]) {
      m.tube([x - 1, y, 2], [x + 1, y, 2], 2, TYRE, { segments: 10 });
      m.tube([x, y, 2], [x, y, Z.frame], 0.9, STEEL_DEEP, { segments: 6 });
    }
  m.b(x0 + 6, y0 + BOARD, Z.frame, x1 - 6, y1 - BOARD, Z.frame + 2, STEEL_DEEP);
  m.b(x0 + 5, y0 + BOARD, Z.frame + 2, x1 - 5, y1 - BOARD, Z.deck, STEEL, { top: STEEL });
  // The head board, padded in the piece's colour on a steel post each side, and the lower foot board.
  m.b(x0 + 2, y0, Z.frame, x1 - 2, y0 + BOARD, Z.head, boardDeep, { front: board, top: board });
  m.b(x0 + 7, y0 + BOARD, Z.mattress + 2, x1 - 7, y0 + BOARD + 1, Z.head - 4, board, {
    bare: true,
  });
  m.b(x0 + 2, y1 - BOARD, Z.frame, x1 - 2, y1, Z.foot, boardDeep, { top: board });
  for (const x of [x0 + 2, x1 - 2]) {
    m.tube([x, y0 + BOARD / 2, Z.frame], [x, y0 + BOARD / 2, Z.head + 1], 1.2, STEEL);
    m.tube([x, y1 - BOARD / 2, Z.frame], [x, y1 - BOARD / 2, Z.foot + 1], 1.2, STEEL);
  }
  // The mattress, raised on its deck, and the pillow at its head.
  const my0 = y0 + BOARD + 1;
  const my1 = y1 - BOARD - 1;
  const mw = W / 2 - 8;
  slab(m, 0, (my0 + my1) / 2, mw, (my1 - my0) / 2, Z.deck, Z.mattress - Z.deck, SHEET);
  const ph = 10;
  slab(m, 0, my0 + 4 + ph, W / 2 - 20, ph, Z.mattress - 0.5, 5, SHEET);
  // The blanket over the lower two thirds, its top edge folded back.
  const by0 = my0 + (my1 - my0) / 3;
  m.b(
    x0 + 7,
    by0,
    Z.mattress - 0.2,
    x1 - 7,
    my1 + 1,
    Z.mattress + 1.4,
    mix(BLANKET, 0x000000, 0.08),
    {
      top: BLANKET,
    },
  );
  m.b(
    x0 + 7,
    by0 - 1,
    Z.mattress + 1.4,
    x1 - 7,
    by0 + 8,
    Z.mattress + 2.6,
    mix(SHEET, 0x000000, 0.06),
    {
      top: SHEET,
    },
  );
  // A steel side rail along each side of the mattress's upper half: a top bar over two bars, on three uprights.
  const ry0 = my0 + 6;
  const ry1 = my0 + (my1 - my0) * 0.55;
  for (const x of [x0 + 3, x1 - 3]) {
    for (const z of [Z.deck + 4, Z.rail - 3]) m.tube([x, ry0, z], [x, ry1, z], 0.5, STEEL);
    m.tube([x, ry0, Z.rail], [x, ry1, Z.rail], 0.9, STEEL);
    for (const y of [ry0, (ry0 + ry1) / 2, ry1]) m.tube([x, y, Z.deck], [x, y, Z.rail], 0.6, STEEL);
  }
}
