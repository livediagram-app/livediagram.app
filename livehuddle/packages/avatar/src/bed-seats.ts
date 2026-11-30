// livehuddle's Bed (its docs/specs/009-elements/bed.md "Lying on it", DEFAULTS.md D310, D311): where whoever lies on a
// bed lies, on each of its drawings. A Single and a Hospital Bed (its care-pieces.md) take one, down the middle of the
// mattress; a Double two, 28 px either side of its middle. Each lies on the mattress's middle line 40 px below the headboard's foot, head to the headboard.
// The front has the headboard at the top (facing 'n'), the back at the bottom, and the side (facing 'e') at the right;
// facing 'w' is the side mirrored. Seat 0 is the same spot in every view, so a claim keeps its place through a turn.
// Pure: no React, no DOM.

import type { FixedSeatGrid, SeatGrid } from './seats';

/** A Bed's types (bed.md "Where it lives"), the first the one an absent `variant` draws. */
export const BED_VARIANTS = ['single', 'double', 'hospital'] as const;
export type BedVariant = (typeof BED_VARIANTS)[number];

/** Each type's size on the canvas (D310): its width across the mattress, its length head to foot. */
export const BED_SIZES: Readonly<Record<BedVariant, { width: number; height: number }>> = {
  single: { width: 112, height: 184 },
  double: { width: 168, height: 184 },
  // The Hospital Bed (care-pieces.md): a Single's length, a little wider for its side rails.
  hospital: { width: 124, height: 184 },
};

/** How tall the headboard is drawn at the head of the front drawing: its foot is this far down the grid. */
export const BED_HEADBOARD_FOOT = 30;
/** How far below the headboard's foot a seat lies (D310). */
export const BED_SEAT_BELOW = 40;
/** How far either side of the middle a Double's two seats lie (D310). */
export const BED_DOUBLE_OFFSET = 28;

/** A bed's type: its stored `variant` when it is one, else the Single. */
export function bedVariant(variant: unknown): BedVariant {
  return variant === 'double' || variant === 'hospital' ? variant : 'single';
}

// The seats across the front drawing's width, in px from its left.
function seatXs(v: BedVariant): number[] {
  const mid = BED_SIZES[v].width / 2;
  return v === 'double' ? [mid - BED_DOUBLE_OFFSET, mid + BED_DOUBLE_OFFSET] : [mid];
}

/** The front drawing's grid (headboard at the top): every sitter faces you, lying head up the canvas. */
export function bedSeatsFront(v: BedVariant): FixedSeatGrid {
  const { width, height } = BED_SIZES[v];
  const y = (BED_HEADBOARD_FOOT + BED_SEAT_BELOW) / height;
  return { width, height, seats: seatXs(v).map((x) => ({ u: x / width, v: y, facing: 'down' })) };
}

/** Its back drawing (headboard at the bottom): a half turn, so each seat is the front's turned about the middle. */
export function bedSeatsBack(v: BedVariant): SeatGrid {
  const front = bedSeatsFront(v);
  return {
    width: front.width,
    height: front.height,
    seats: front.seats.map((s) => ({ u: 1 - s.u, v: 1 - s.v })),
  };
}

/** Its side drawing (headboard at the right): the front turned a quarter clockwise, its box swapped. */
export function bedSeatsSide(v: BedVariant): SeatGrid {
  const front = bedSeatsFront(v);
  return {
    width: front.height,
    height: front.width,
    seats: front.seats.map((s) => ({ u: 1 - s.v, v: s.u })),
  };
}
