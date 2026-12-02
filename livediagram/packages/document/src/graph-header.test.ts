import { describe, expect, it } from 'vitest';
import { keySpot } from './graph-header';

// docs/specs/015-api/mcp-server.md §4.7 "The graph look": the key sits in a free spot of the drawing, else beside it.

const block = { x: 0, y: 0, width: 1200, height: 800 };
const rect = (x: number, y: number, width: number, height: number) => ({ x, y, width, height });

describe('keySpot', () => {
  it('takes the top right corner when nothing is near it', () => {
    expect(keySpot(block, [rect(0, 0, 200, 60)], 300)).toEqual({ x: 950, y: 0 });
  });

  it('slides down the right edge past what stands in its top corner', () => {
    const spot = keySpot(block, [rect(1000, 0, 200, 60)], 300);
    expect(spot.x).toBe(950);
    expect(spot.y).toBeGreaterThanOrEqual(60 + 32);
  });

  it('goes beside the drawing when no edge is free, or the drawing is too small to hold it', () => {
    const everywhere = [
      rect(0, 0, 1200, 60),
      rect(0, 740, 1200, 60),
      rect(0, 0, 60, 800),
      rect(1140, 0, 60, 800),
    ];
    expect(keySpot(block, everywhere, 300)).toEqual({ x: 1272, y: 0 });
    expect(keySpot(rect(0, 0, 200, 200), [], 300)).toEqual({ x: 272, y: 0 });
  });
});
