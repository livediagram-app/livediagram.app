// livehuddle's docs/specs/009-elements/gathering-pieces.md "How each one walks", "Karaoke Mic".
import { describe, expect, it } from 'vitest';
import { seatPoints } from './seats';
import { isLecternShape, lecternAside, lecternSpot } from './lectern';
import { isStandingSeatShape, officeFootprint, seatsACharacter } from './office-geometry';
import { fenceReachFor } from './collision';

describe('the gathering pieces walk', () => {
  it('seats a player at each end of a Chess Table, facing the table', () => {
    const table = { x: 0, y: 0, width: 152, height: 104, shape: 'chess-table' as const };
    expect(seatsACharacter('chess-table')).toBe(true);
    const [left, right] = seatPoints(table);
    expect(left).toMatchObject({ x: 16, y: 66, facing: 'right' });
    expect(right).toMatchObject({ x: 136, y: 66, facing: 'left' });
  });

  it('holds the Karaoke Mic as a Podium: its singer stands behind it, facing down, clear of its base', () => {
    const mic = { x: 100, y: 200, width: 40, height: 88, shape: 'karaoke-mic' };
    expect(isLecternShape('karaoke-mic')).toBe(true);
    expect(isStandingSeatShape('karaoke-mic')).toBe(true);
    const spot = lecternSpot(mic);
    expect(spot).toMatchObject({ x: 120, y: 254, facing: 'down' });
    const base = officeFootprint(mic)!;
    // A Tall character's reach (scale 2.4) still leaves the spot outside the base.
    expect(base.y - spot.y).toBeGreaterThan(fenceReachFor(2.4));
    // Taken, you stop a step to the singer's side.
    expect(lecternAside(spot, { x: 0, y: 254 }).x).toBeLessThan(spot.x);
  });

  it("blocks at the balloons' weight and the garden's bed, not above them", () => {
    const balloons = officeFootprint({ x: 0, y: 0, width: 56, height: 104, shape: 'balloons' })!;
    expect(balloons.y).toBeGreaterThan(80);
    const bed = officeFootprint({ x: 0, y: 0, width: 176, height: 80, shape: 'garden-bed' })!;
    expect(bed.width).toBeGreaterThan(160);
  });
});
