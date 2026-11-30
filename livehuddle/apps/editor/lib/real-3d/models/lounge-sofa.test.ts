// docs/specs/009-elements/chair.md "Lounge Sofa": its model whole inside its box under its height, and each of its
// three sitters sinking into their own cushion at every facing, never onto its back, an arm or a scatter cushion.
import { describe, expect, it } from 'vitest';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { createShape, type Element, type ShapeElement } from '@livehuddle/document';
import { seatPoints } from '@livehuddle/avatar/seats';
import { buildModel } from '.';
import { kindHeight, RISE, SEAT_Z } from './kit';
import { pieceFrame } from '../piece-frame';
import { pieceTones } from '../piece-tones';
import { piecesMesh } from '../scene-pieces';
import { seatSurface } from '../seat-surface';

const YAW: Record<string, number> = {
  down: 0,
  up: Math.PI,
  left: Math.PI / 2,
  right: -Math.PI / 2,
};

const sofa = (facing: 'n' | 'e' | 's' | 'w' = 'n'): ShapeElement => {
  const el = createShape('lounge-sofa', 200, 200);
  const across = facing === 'e' || facing === 'w';
  return {
    ...el,
    id: `lounge-sofa-${facing}`,
    width: across ? el.height : el.width,
    height: across ? el.width : el.height,
    chairFacing: facing,
  };
};

const build = (el: ShapeElement) =>
  buildModel('lounge-sofa', {
    f: pieceFrame(el),
    t: pieceTones(null, '#c0714f', '#334155'),
    seats: [],
  });

describe('the Lounge Sofa model', () => {
  it('is built whole, inside its box and under its height', () => {
    const el = sofa();
    const m = build(el);
    expect(m.positions.length).toBeGreaterThan(0);
    expect(m.positions.length % 9).toBe(0);
    let zMax = 0;
    for (let i = 0; i < m.positions.length; i += 3) {
      const [x, y, z] = [m.positions[i]!, m.positions[i + 1]!, m.positions[i + 2]!];
      expect(Number.isFinite(x + y + z)).toBe(true);
      expect(Math.abs(x)).toBeLessThanOrEqual(el.width / 2 + 1.5);
      expect(Math.abs(y)).toBeLessThanOrEqual(el.height / 2 + 1.5);
      expect(z).toBeGreaterThanOrEqual(0);
      zMax = Math.max(zMax, z);
    }
    expect(zMax).toBeLessThanOrEqual(kindHeight('lounge-sofa') + 3);
    expect(zMax).toBeGreaterThan(SEAT_Z + 12);
  });

  it.each(['n', 'e', 's', 'w'] as const)(
    'sits each of its three on their own cushion, facing %s',
    (facing) => {
      const el = sofa(facing) as unknown as Element;
      const mesh = piecesMesh([el]);
      const seats = seatPoints(el as never);
      expect(seats).toHaveLength(3);
      for (const seat of seats) {
        const found = seatSurface(
          mesh,
          mesh.bounds,
          () => 'lounge-sofa',
          seat,
          YAW[seat.facing] ?? 0,
          1.9,
          70,
        );
        expect(found?.lying).toBe(false);
        // The scene stands every piece RISE taller than it is built (kit.ts): the cushion's top, risen.
        expect(found?.height).toBeGreaterThan((SEAT_Z - 1) * RISE);
        expect(found?.height).toBeLessThan((SEAT_Z + 5) * RISE);
      }
    },
  );

  it('builds in a couple of milliseconds, once per change to the pieces, never per frame', () => {
    const el = sofa();
    build(el);
    const spent = cpuMsOf(() => {
      for (let i = 0; i < 50; i++) build(el);
    });
    // 50 builds; measured about 1.7 ms each on a loaded laptop at corner 4 (2026-11-30), less at corner 3.
    expect(spent).toBeLessThan(cpuBudgetMs(250));
  });
});
