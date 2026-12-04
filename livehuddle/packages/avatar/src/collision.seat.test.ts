// Seats are solid (docs/specs/009-elements/chair.md "Seats are solid", "Standing up puts you just outside the piece"):
// which pieces block as seats, and where a sitter stands up to.
import { describe, expect, it } from 'vitest';
import {
  FENCE_REACH,
  fenceSegments,
  fenceStep,
  seatSolidBox,
  seatSolidSegments,
  standOffSeat,
} from './collision';

const piece = (shape: string, id = shape, x = 0, y = 0, width = 100, height = 60) => ({
  id,
  type: 'shape',
  shape,
  x,
  y,
  width,
  height,
});

describe('seatSolidSegments', () => {
  it('blocks every piece that seats a character, each edge naming its piece', () => {
    for (const kind of [
      'chair',
      'desk',
      'sofa',
      'lounge-sofa',
      'meeting-table',
      'bench',
      'picnic-table',
      'bar-stool',
      'bean-bag',
      'reading-nook',
      'hammock',
      'bed',
      'chess-table',
      'ping-pong-table',
      'treadmill',
    ]) {
      const segs = seatSolidSegments([piece(kind)]);
      expect(segs, kind).toHaveLength(4);
      expect(segs.every((s) => s.seat === kind && s.solid)).toBe(true);
    }
  });

  it('leaves out the pieces you walk into, scenery seats, other pieces and boxless or empty ones', () => {
    expect(seatSolidSegments([piece('office-pod'), piece('phone-booth')])).toEqual([]);
    // The Podium and the Karaoke Mic already block with a footprint of their own.
    expect(seatSolidSegments([piece('podium'), piece('karaoke-mic')])).toEqual([]);
    expect(seatSolidSegments([piece('plant'), piece('room')])).toEqual([]);
    expect(seatSolidSegments([piece('chair', 'flat', 0, 0, 0, 60)])).toEqual([]);
    expect(seatSolidSegments([{ id: 'line', type: 'line' }])).toEqual([]);
  });

  it('finds a seat’s box by its piece', () => {
    const segs = seatSolidSegments([piece('sofa', 's', 10, 20, 100, 60)]);
    expect(seatSolidBox(segs, 's')).toEqual({ x: 10, y: 20, width: 100, height: 60 });
    expect(seatSolidBox(segs, 'other')).toBeNull();
  });

  it('refuses a step into a seat, and lets the feet inside one step out', () => {
    const segs = seatSolidSegments([piece('sofa', 's', 0, 0, 100, 60)]);
    expect(fenceStep({ x: 50, y: 90 }, { x: 50, y: 70 }, segs, FENCE_REACH).blocked).toBe(true);
    expect(fenceStep({ x: 50, y: 50 }, { x: 50, y: 55 }, segs, FENCE_REACH).blocked).toBe(false);
  });
});

describe('standOffSeat', () => {
  const box = { x: 0, y: 0, width: 100, height: 60 };

  it('steps off the edge nearest the feet, a reach and a pixel clear', () => {
    expect(standOffSeat(box, { x: 50, y: 50 }, [], FENCE_REACH)).toEqual({
      x: 50,
      y: 60 + FENCE_REACH + 1,
    });
    expect(standOffSeat(box, { x: 5, y: 30 }, [], FENCE_REACH)).toEqual({
      x: -FENCE_REACH - 1,
      y: 30,
    });
  });

  it('skips a side another piece or a wall holds, for the next nearest free one', () => {
    // A sofa beside it under the front: the front is taken, so the feet go out the left.
    const walls = [
      ...seatSolidSegments([piece('sofa', 'front', 0, 61, 100, 60)]),
      ...fenceSegments([]),
    ];
    const at = standOffSeat(box, { x: 20, y: 50 }, walls, FENCE_REACH);
    expect(at).toEqual({ x: -FENCE_REACH - 1, y: 50 });
  });

  it('with no side free, takes the nearest side, nudged clear of the walls', () => {
    const around = seatSolidSegments([
      piece('sofa', 'n', 0, -80, 100, 79),
      piece('sofa', 's', 0, 61, 100, 79),
      piece('sofa', 'w', -120, 0, 119, 60),
      piece('sofa', 'e', 101, 0, 119, 60),
    ]);
    const at = standOffSeat(box, { x: 50, y: 50 }, around, FENCE_REACH);
    expect(at.x).toBeCloseTo(50);
  });
});
