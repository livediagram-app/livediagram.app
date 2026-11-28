// docs/specs/008-canvas/sky-and-weather.md "Rooms are lit after dark": a ceiling light's pool in a grid across each room.
import { describe, expect, it } from 'vitest';
import { cpuBudgetMs, cpuLeastMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { CEILING_MAX, CEILING_POOL, CEILING_SPACING, ceilingLights } from './ceiling-lights';
import { indoorAt, type Box } from './indoor-boxes';

const box = (x0: number, y0: number, w: number, h: number): Box => ({
  x0,
  y0,
  x1: x0 + w,
  y1: y0 + h,
});

describe('the ceiling lights', () => {
  it('spreads a grid of pools across each room, inside it', () => {
    const room = box(0, 0, 900, 500);
    const spots = ceilingLights([room]);
    expect(spots.length).toBeGreaterThanOrEqual(6);
    for (const s of spots) {
      expect(indoorAt([room], s.x, s.y)).toBe(true);
      expect(s.r).toBeLessThanOrEqual(CEILING_POOL);
    }
    // Neighbours along a row are about a spacing apart.
    const row = spots.filter((s) => s.y === spots[0]!.y).map((s) => s.x);
    expect(row[1]! - row[0]!).toBeLessThan(CEILING_SPACING * 1.5);
  });

  it('gives a small pod one light in its middle and skips an empty box', () => {
    expect(ceilingLights([box(100, 100, 120, 100)])).toEqual([{ x: 160, y: 150, r: 50 }]);
    expect(ceilingLights([box(0, 0, 0, 100)])).toEqual([]);
  });

  it('stops at its cap, and builds for 100 rooms within its budget', () => {
    const rooms = Array.from({ length: 100 }, (_, i) =>
      box((i % 10) * 1000, Math.floor(i / 10) * 800, 900, 700),
    );
    expect(ceilingLights(rooms)).toHaveLength(CEILING_MAX);
    expect(ceilingLights(rooms, 10)).toHaveLength(10);
    expect(cpuLeastMsOf(() => ceilingLights(rooms))).toBeLessThan(cpuBudgetMs(3));
  });
});
