import { describe, expect, it } from 'vitest';
import { seatsACharacter, isFixedSeatShape, isWallPieceShape } from './office-geometry';
import { pieceStatusOf } from './seat-status';
import {
  BED_SIZES,
  bedSeatViews,
  bedVariant,
  DEFAULT_SEATING_FACING,
  nearestSeat,
  seatPoints,
  type SeatedBox,
} from './seats';

// livehuddle's docs/specs/009-elements/bed.md "Lying on it" and DEFAULTS.md D310, D311.

const bed = (variant: string | undefined, facing: 'n' | 'e' | 's' | 'w' = 'n'): SeatedBox => {
  const { width, height } = BED_SIZES[bedVariant(variant)];
  const across = facing === 'e' || facing === 'w';
  return {
    shape: 'bed',
    x: 0,
    y: 0,
    width: across ? height : width,
    height: across ? width : height,
    chairFacing: facing,
    ...(variant ? { variant } : {}),
  };
};

describe('the Bed as a seat', () => {
  it('is a fixed seat that seats a character, sets no status and is no walked-past wall piece', () => {
    expect(isFixedSeatShape('bed')).toBe(true);
    expect(seatsACharacter('bed')).toBe(true);
    expect(pieceStatusOf('bed')).toBeNull();
    expect(isWallPieceShape('bed')).toBe(false);
    expect(DEFAULT_SEATING_FACING.bed).toBe('n');
  });

  it('reads an unknown or absent type as the Single', () => {
    expect(bedVariant(undefined)).toBe('single');
    expect(bedVariant('king')).toBe('single');
    expect(bedVariant('double')).toBe('double');
  });

  it('lays one down the middle of a Single, 40 px below the headboard, facing you', () => {
    const seats = seatPoints(bed(undefined));
    expect(seats).toEqual([{ x: 56, y: 70, facing: 'down' }]);
  });

  it('lays two on a Double, 28 px either side of its middle', () => {
    const seats = seatPoints(bed('double'));
    expect(seats.map((s) => [s.x, s.y])).toEqual([
      [56, 70],
      [112, 70],
    ]);
    expect(seats.every((s) => s.facing === 'down')).toBe(true);
  });

  it('keeps every seat 40 px from the headboard at each facing', () => {
    // Headboard at the bottom (facing 's'): 70 px up from the foot of the box.
    const back = seatPoints(bed('double', 's'));
    expect(back.map((s) => Math.round(184 - s.y))).toEqual([70, 70]);
    // Seat 0 is the same pillow, turned half round.
    expect(back[0]!.x).toBeCloseTo(112);
    // Headboard on the right (facing 'e') and on the left (facing 'w').
    const east = seatPoints(bed('double', 'e'));
    expect(east.map((s) => Math.round(184 - s.x))).toEqual([70, 70]);
    expect(east.map((s) => Math.round(s.y))).toEqual([56, 112]);
    const west = seatPoints(bed('double', 'w'));
    expect(west.map((s) => Math.round(s.x))).toEqual([70, 70]);
  });

  it('seats you on the side nearer where you walked in', () => {
    const el = bed('double');
    expect(nearestSeat(el, { x: 0, y: 100 }).x).toBe(56);
    expect(nearestSeat(el, { x: 168, y: 100 }).x).toBe(112);
  });

  it('builds each type views once', () => {
    expect(bedSeatViews('double')).toBe(bedSeatViews('double'));
    expect(bedSeatViews('single').front.seats).toHaveLength(1);
    expect(bedSeatViews('double').side.seats).toHaveLength(2);
  });
});
