// The Bed (docs/specs/009-elements/bed.md "The piece", DEFAULTS.md D312): a low wooden frame on four short legs, a
// panelled headboard at its head, a white mattress, a pillow on a Single and two on a Double, and a soft blue duvet over
// the lower two thirds folded back at its top edge. Drawn in the furniture's vocabulary (seating.ts), upright from the
// room's camera, which both renderers paint (FurnitureView and svg-render-faces). The frame and headboard have no fill
// of their own, so they take the piece's colour (an oak unstyled, piece-material.ts); the duvet, sheets and pillows
// keep theirs. Its seats are @livehuddle/avatar's (bed-seats.ts), so a seat and its mattress share one grid.
// Pure: no React, no DOM.

import type { FurnitureArt, FurnitureDrawing, FurniturePart } from './seating';
import { ellipse, path, rect } from './furniture-parts';
import { hospitalBedArt } from './office-bed-hospital';
import {
  BED_HEADBOARD_FOOT,
  bedSeatsBack,
  bedSeatsFront,
  bedSeatsSide,
  bedVariant,
  seatSpots,
  type BedVariant,
  type SeatGrid,
} from '@livehuddle/avatar/seats';

/** The Bed's own colours (D312): what keeps its colour whatever the piece's. */
export const BED_TONES = {
  duvet: '#8fa8c8',
  sheet: '#f5f3ee',
  leg: '#7c4f2c',
} as const;

const T = BED_TONES;
const H = 184;
const HB = BED_HEADBOARD_FOOT;

const gridOf = (grid: SeatGrid) => ({
  width: grid.width,
  height: grid.height,
  seats: grid.seats.map(({ u, v }) => ({ u, v })),
});

// The pillows' spans across the mattress, from `x0` over `w`: one on a Single, two side by side on a Double.
function pillows(w: number, double: boolean): [number, number][] {
  if (!double) return [[22, w - 44]];
  const each = (w - 44) / 2;
  return [
    [18, each],
    [26 + each, each],
  ];
}

// The headboard's panel seams, evenly across it.
function seams(w: number, panels: number, y0: number, y1: number): string {
  let d = '';
  for (let i = 1; i < panels; i += 1) d += `M${Math.round((w * i) / panels)} ${y0}V${y1}`;
  return d;
}

function front(v: BedVariant): FurnitureDrawing {
  const grid = gridOf(seatSpots(bedSeatsFront(v)));
  const w = grid.width;
  const double = v === 'double';
  const parts: FurniturePart[] = [
    ellipse('shadow', w / 2, H - 6, w / 2 - 2, 5),
    path('line', `M10 ${H - 16}v10M${w - 10} ${H - 16}v10`, T.leg),
    // The frame round the mattress and its foot board's face.
    rect('panel', 4, 18, w - 8, H - 28, 8),
    // The mattress, the pillows at its head, the duvet over its lower two thirds and the sheet folded back over it.
    rect('panel', 10, HB - 4, w - 20, H - HB - 22, 10, T.sheet),
    ...pillows(w, double).map(([x, pw]) => rect('panel', x, HB + 4, pw, 24, 10, T.sheet)),
    rect('panel', 8, 76, w - 16, H - 92, 9, T.duvet),
    rect('panel', 8, 72, w - 16, 14, 6, T.sheet),
    rect('face', 4, H - 22, w - 8, 12, 4),
    // The headboard standing at its head, higher than the mattress, in panels.
    rect('face', 2, 2, w - 4, HB, 8),
    path('rail', seams(w, double ? 3 : 2, 8, HB - 4)),
    path('glint', `M14 ${HB + 2}h${w - 28}M14 89h${w - 28}`),
  ];
  return { ...grid, parts };
}

// From behind: the headboard's back nearest you at the bottom, the pillows just beyond it, and the duvet up the far
// end of the bed.
function back(v: BedVariant): FurnitureDrawing {
  const grid = gridOf(bedSeatsBack(v));
  const w = grid.width;
  const double = v === 'double';
  const parts: FurniturePart[] = [
    ellipse('shadow', w / 2, H - 6, w / 2 - 2, 5),
    path('line', `M10 ${H - 12}v8M${w - 10} ${H - 12}v8`, T.leg),
    rect('panel', 4, 6, w - 8, H - 30, 8),
    rect('panel', 10, 10, w - 20, H - HB - 22, 10, T.sheet),
    rect('panel', 8, 8, w - 16, 94, 9, T.duvet),
    rect('panel', 8, 96, w - 16, 14, 6, T.sheet),
    ...pillows(w, double).map(([x, pw]) => rect('panel', x, H - HB - 30, pw, 22, 10, T.sheet)),
    rect('face', 2, H - HB - 14, w - 4, HB + 6, 8),
    path('rail', seams(w, double ? 3 : 2, H - HB - 8, H - 14)),
    path('glint', `M14 10h${w - 28}`),
  ];
  return { ...grid, parts };
}

// Facing left: the bed along the canvas, its headboard at the right, its foot and the duvet at the left, the frame's
// long side nearest you.
function side(v: BedVariant): FurnitureDrawing {
  const grid = gridOf(bedSeatsSide(v));
  const d = grid.height;
  const double = v === 'double';
  const parts: FurniturePart[] = [
    ellipse('shadow', H / 2, d - 5, H / 2 - 2, 5),
    path('line', `M14 ${d - 14}v9M${H - 34} ${d - 14}v9`, T.leg),
    rect('panel', 4, 6, H - 22, d - 16, 8),
    rect('panel', 8, 10, H - HB - 22, d - 24, 10, T.sheet),
    ...pillows(d, double).map(([y, ph]) => rect('panel', H - HB - 28, y - 6, 24, ph, 10, T.sheet)),
    rect('panel', 6, 8, H - 92, d - 20, 9, T.duvet),
    rect('panel', H - 100, 8, 14, d - 20, 6, T.sheet),
    rect('face', 4, d - 18, H - 22, 10, 4),
    rect('face', H - HB - 2, 2, HB, d - 8, 8),
    path('glint', `M12 12h${H - 108}`),
  ];
  return { ...grid, parts };
}

function bedArtOf(v: BedVariant): FurnitureArt {
  return { front: front(v), back: back(v), side: side(v) };
}

/** Each type's drawings (bed.md "The piece"). */
export const BED_TYPE_ART: Readonly<Record<BedVariant, FurnitureArt>> = {
  single: bedArtOf('single'),
  double: bedArtOf('double'),
  // The Hospital Bed (care-pieces.md): drawn by its own module, raised on castors with its side rails.
  hospital: hospitalBedArt(),
};

/** The drawings a bed of `variant` draws: its type's, else the Single's. */
export function bedArt(variant: unknown): FurnitureArt {
  return BED_TYPE_ART[bedVariant(variant)];
}

/** The grid pieces this module draws, for OFFICE_ART: the Single, as an absent `variant` draws. */
export const OFFICE_BED_ART = { bed: BED_TYPE_ART.single } as const;
