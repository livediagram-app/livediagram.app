import { describe, expect, it } from 'vitest';
import { toCamera } from '@/lib/space-3d/space-3d-turn';
import { screenFacings } from './screen-facings';

const PLAN = { n: { x: 0, y: 1 }, e: { x: -1, y: 0 }, s: { x: 0, y: -1 }, w: { x: 1, y: 0 } };
const SCREEN = {
  Down: { x: 0, y: 1 },
  Left: { x: -1, y: 0 },
  Up: { x: 0, y: -1 },
  Right: { x: 1, y: 0 },
};

describe('screenFacings', () => {
  it('is the plan’s own ways when the camera is not turned', () => {
    expect(screenFacings(0).map((t) => [t.way, t.facing])).toEqual([
      ['Down', 'n'],
      ['Left', 'e'],
      ['Up', 's'],
      ['Right', 'w'],
    ]);
  });

  it('points each tile’s facing its way on the screen at every quarter', () => {
    for (const q of [0, 1, 2, 3]) {
      const tiles = screenFacings(q);
      expect(new Set(tiles.map((t) => t.facing)).size).toBe(4);
      for (const t of tiles) {
        const seen = toCamera(PLAN[t.facing], q);
        expect([Math.round(seen.x) + 0, Math.round(seen.y) + 0]).toEqual([
          SCREEN[t.way].x,
          SCREEN[t.way].y,
        ]);
      }
    }
  });
});
