// The Bed's Hospital type (docs/specs/009-elements/care-pieces.md "The pieces", bed.md "Where it lives"): a raised
// mattress on a steel frame on four castors, a padded head board and a lower foot board, a steel side rail along each
// side of the mattress, white sheets and pillow and a pale hospital blue blanket. Its seats are the Bed's
// (@livehuddle/avatar's bed-seats.ts, the `hospital` type), so a seat and its mattress share one grid. The head and foot
// boards have no fill of their own, so they take the piece's colour (unstyled, a clinical blue-grey: piece-material.ts `bed:hospital`); the rest keep theirs.
// Pure: no React, no DOM.

import type { FurnitureArt, FurnitureDrawing, FurniturePart } from './seating';
import { ellipse, path, rect } from './furniture-parts';
import {
  BED_HEADBOARD_FOOT,
  bedSeatsBack,
  bedSeatsFront,
  bedSeatsSide,
  seatSpots,
  type SeatGrid,
} from '@livehuddle/avatar/seats';

/** The Hospital Bed's own colours: its blanket, sheets, steel and castors. */
export const HOSPITAL_BED_TONES = {
  blanket: '#b9d3e0',
  sheet: '#f5f3ee',
  steel: '#cbd5e1',
  steelDeep: '#8a96a8',
  castor: '#334155',
} as const;

const T = HOSPITAL_BED_TONES;
const H = 184;
const HB = BED_HEADBOARD_FOOT;

const gridOf = (grid: SeatGrid) => ({
  width: grid.width,
  height: grid.height,
  seats: grid.seats.map(({ u, v }) => ({ u, v })),
});

// A side rail from (x, y) `len` long down the bed, `t` thick: a steel bar with its uprights.
function railDown(x: number, y: number, len: number, t: number): FurniturePart[] {
  return [
    rect('panel', x, y, t, len, t / 2, T.steel),
    path('rail', `M${x} ${y + len / 3}h${t}M${x} ${y + (2 * len) / 3}h${t}`),
  ];
}

// A side rail from (x, y) `len` long across the drawing, `t` thick.
function railAcross(x: number, y: number, len: number, t: number): FurniturePart[] {
  return [
    rect('panel', x, y, len, t, t / 2, T.steel),
    path('rail', `M${x + len / 3} ${y}v${t}M${x + (2 * len) / 3} ${y}v${t}`),
  ];
}

const castor = (x: number, y: number): FurniturePart => ellipse('mark', x, y, 3.6, 3.6, T.castor);

function front(): FurnitureDrawing {
  const grid = gridOf(seatSpots(bedSeatsFront('hospital')));
  const w = grid.width;
  const parts: FurniturePart[] = [
    ellipse('shadow', w / 2, H - 6, w / 2 - 2, 5),
    // The legs down to their castors, under the steel frame.
    path('line', `M12 ${H - 28}v18M${w - 12} ${H - 28}v18`, T.steelDeep),
    castor(12, H - 7),
    castor(w - 12, H - 7),
    rect('panel', 8, 24, w - 16, H - 50, 6, T.steel),
    // The mattress, its pillow at the head, the blanket over its lower two thirds and the sheet folded back over it.
    rect('panel', 13, HB - 4, w - 26, H - HB - 32, 10, T.sheet),
    rect('panel', 28, HB + 4, w - 56, 22, 10, T.sheet),
    rect('panel', 11, 76, w - 22, H - 106, 9, T.blanket),
    rect('panel', 11, 72, w - 22, 14, 6, T.sheet),
    // The side rails along the mattress's upper half.
    ...railDown(3, 40, 74, 6),
    ...railDown(w - 9, 40, 74, 6),
    // The foot board, lower than the head board, and the padded head board at the head.
    rect('face', 7, H - 36, w - 14, 16, 5),
    rect('face', 4, 2, w - 8, HB, 8),
    rect('panel', 12, 8, w - 24, HB - 12, 6),
    path('glint', `M16 ${HB + 2}h${w - 32}M16 89h${w - 32}`),
  ];
  return { ...grid, parts };
}

// From behind: the head board's back nearest you at the bottom, the pillow just beyond it, the blanket up the far end.
function back(): FurnitureDrawing {
  const grid = gridOf(bedSeatsBack('hospital'));
  const w = grid.width;
  const parts: FurniturePart[] = [
    ellipse('shadow', w / 2, H - 6, w / 2 - 2, 5),
    path('line', `M12 ${H - 24}v14M${w - 12} ${H - 24}v14`, T.steelDeep),
    castor(12, H - 7),
    castor(w - 12, H - 7),
    rect('panel', 8, 8, w - 16, H - 40, 6, T.steel),
    rect('face', 7, 2, w - 14, 14, 5),
    rect('panel', 13, 14, w - 26, H - HB - 34, 10, T.sheet),
    rect('panel', 11, 14, w - 22, 90, 9, T.blanket),
    rect('panel', 11, 96, w - 22, 14, 6, T.sheet),
    rect('panel', 28, H - HB - 34, w - 56, 22, 10, T.sheet),
    ...railDown(3, 70, 74, 6),
    ...railDown(w - 9, 70, 74, 6),
    rect('face', 4, H - HB - 16, w - 8, HB + 6, 8),
    path('rail', `M${w / 2} ${H - HB - 10}V${H - 16}`),
  ];
  return { ...grid, parts };
}

// Facing left: the bed along the canvas, its head board at the right, the foot board at the left, the side rail and
// the frame on its castors nearest you.
function side(): FurnitureDrawing {
  const grid = gridOf(bedSeatsSide('hospital'));
  const d = grid.height;
  const parts: FurniturePart[] = [
    ellipse('shadow', H / 2, d - 5, H / 2 - 2, 5),
    path('line', `M16 ${d - 22}v14M${H - 36} ${d - 22}v14`, T.steelDeep),
    castor(16, d - 6),
    castor(H - 36, d - 6),
    rect('panel', 6, 8, H - 26, d - 28, 6, T.steel),
    rect('panel', 10, 12, H - HB - 24, d - 34, 10, T.sheet),
    rect('panel', H - HB - 30, 18, 24, d - 46, 10, T.sheet),
    rect('panel', 8, 10, H - 94, d - 30, 9, T.blanket),
    rect('panel', H - 102, 10, 14, d - 30, 6, T.sheet),
    ...railAcross(H - 116, d - 26, 76, 6),
    rect('face', 2, 6, 14, d - 22, 5),
    rect('face', H - HB - 2, 2, HB, d - 12, 8),
    path('glint', `M14 14h${H - 110}`),
  ];
  return { ...grid, parts };
}

/** The Hospital Bed's drawings, built once. */
export function hospitalBedArt(): FurnitureArt {
  return { front: front(), back: back(), side: side() };
}
