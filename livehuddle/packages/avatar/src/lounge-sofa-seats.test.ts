import { describe, expect, it } from 'vitest';
import { isFixedSeatShape, officeFootprint, seatsACharacter } from './office-geometry';
import { facingView, type SeatFacing } from './facing';
import { DEFAULT_SEATING_FACING, nearestSeat, SEAT_VIEWS, seatPoints } from './seats';

// livehuddle's chair.md "Lounge Sofa": Home's comfier sofa seats three side by side, each seat on its own cushion in
// every drawing, its sitters turned with it, and the one nearest where a character walks in is the one it takes.
const at = (chairFacing: SeatFacing) => {
  const { view } = facingView(chairFacing);
  const grid = SEAT_VIEWS['lounge-sofa'][view];
  return seatPoints({
    x: 0,
    y: 0,
    width: grid.width,
    height: grid.height,
    shape: 'lounge-sofa',
    chairFacing,
  });
};

describe('the Lounge Sofa', () => {
  it('is a fixed seat facing the reader, seating three, and never blocks a walk', () => {
    expect(isFixedSeatShape('lounge-sofa')).toBe(true);
    expect(seatsACharacter('lounge-sofa')).toBe(true);
    expect(DEFAULT_SEATING_FACING['lounge-sofa']).toBe('n');
    const seats = seatPoints({ x: 0, y: 0, width: 184, height: 88, shape: 'lounge-sofa' });
    expect(seats).toHaveLength(3);
    expect(seats.map((s) => s.facing)).toEqual(['down', 'down', 'down']);
    expect(seats.map((s) => Math.round(s.x))).toEqual([46, 92, 138]);
    expect(new Set(seats.map((s) => s.y)).size).toBe(1);
    expect(
      officeFootprint({ x: 0, y: 0, width: 184, height: 88, shape: 'lounge-sofa' }),
    ).toBeNull();
  });

  it('keeps each seat on its cushion at every facing, its sitters turned with it', () => {
    const left = at('e');
    expect(left.map((s) => s.facing)).toEqual(['left', 'left', 'left']);
    expect(left[0]!.y).toBeLessThan(left[1]!.y);
    expect(left[1]!.y).toBeLessThan(left[2]!.y);
    const right = at('w');
    expect(right.map((s) => s.facing)).toEqual(['right', 'right', 'right']);
    const back = at('s');
    expect(back.map((s) => s.facing)).toEqual(['up', 'up', 'up']);
    // From behind its left cushion is on the right.
    expect(back[0]!.x).toBeGreaterThan(back[2]!.x);
  });

  it('seats a character on the cushion nearest where it walked in', () => {
    const box = { x: 0, y: 0, width: 184, height: 88, shape: 'lounge-sofa' as const };
    expect(Math.round(nearestSeat(box, { x: -20, y: 60 }).x)).toBe(46);
    expect(Math.round(nearestSeat(box, { x: 92, y: 120 }).x)).toBe(92);
    expect(Math.round(nearestSeat(box, { x: 220, y: 60 }).x)).toBe(138);
  });
});
