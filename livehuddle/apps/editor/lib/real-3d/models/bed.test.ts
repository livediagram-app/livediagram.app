// docs/specs/009-elements/bed.md "In 3D" and "Lying on it": the Bed's model at each type and facing, and a sitter
// lying on it head to the headboard, one on a Single and two side by side on a Double.
import { describe, expect, it } from 'vitest';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import {
  applyShapeVariant,
  createShape,
  type Element,
  type ShapeElement,
} from '@livehuddle/document';
import { seatPoints } from '@livehuddle/avatar/seats';
import { buildModel } from '.';
import { kindHeight } from './kit';
import { BED_Z } from './bed';
import { pieceFrame } from '../piece-frame';
import { pieceTones } from '../piece-tones';
import { piecesMesh } from '../scene-pieces';
import { seatSurface } from '../seat-surface';

const bed = (variant?: string, facing: 'n' | 'e' | 's' | 'w' = 'n'): ShapeElement => {
  const el = applyShapeVariant(createShape('bed', 200, 200), variant);
  const across = facing === 'e' || facing === 'w';
  return {
    ...el,
    id: `bed-${variant ?? 'single'}-${facing}`,
    width: across ? el.height : el.width,
    height: across ? el.width : el.height,
    chairFacing: facing,
  };
};

const build = (el: ShapeElement) =>
  buildModel('bed', {
    f: pieceFrame(el),
    t: pieceTones(null, '#b98352', '#334155'),
    seats: [],
    variant: el.variant ?? 'single',
  });

describe('the Bed model', () => {
  it.each(['single', 'double'])('builds a %s, whole and inside its box, under its height', (v) => {
    const el = bed(v === 'single' ? undefined : v);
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
    expect(zMax).toBeLessThanOrEqual(kindHeight('bed') + 3);
    expect(zMax).toBeGreaterThan(BED_Z.mattress + 10);
  });

  it('builds a Double with more than a Single (a second pillow, a wider headboard)', () => {
    expect(build(bed('double')).positions.length).toBeGreaterThan(build(bed()).positions.length);
  });

  it('builds a bed in about a millisecond, once per change to the pieces, never per frame', () => {
    const els = [bed(), bed('double')];
    for (const el of els) build(el);
    const spent = cpuMsOf(() => {
      for (let i = 0; i < 50; i++) for (const el of els) build(el);
    });
    // 100 builds; measured about 60 ms warm on a laptop (2026-11-29).
    expect(spent).toBeLessThan(cpuBudgetMs(250));
  });
});

describe('lying on a Bed', () => {
  it.each(['n', 'e', 's', 'w'] as const)(
    'lays each sitter of a Double on the mattress, head to the headboard, facing %s',
    (facing) => {
      const el = bed('double', facing) as unknown as Element;
      const mesh = piecesMesh([el]);
      const seats = seatPoints(el as never);
      expect(seats).toHaveLength(2);
      const yaw = pieceFrame(el as never).yaw;
      const lain = seats.map((s) => seatSurface(mesh, mesh.bounds, () => 'bed', s, yaw, 1, 70));
      for (const found of lain) {
        expect(found?.lying).toBe(true);
        // On the mattress or a pillow, under the headboard's top.
        expect(found!.height).toBeGreaterThan(BED_Z.rail);
        expect(found!.height).toBeLessThan(kindHeight('bed') * 1.4);
        // Along the bed: its length runs along the frame's y, a quarter from the hammock's x.
        expect(found!.bed!.yaw).toBeCloseTo(yaw + Math.PI / 2);
      }
      // Side by side, not on one spot, and nearer the headboard than the foot.
      const [a, b] = [lain[0]!.bed!, lain[1]!.bed!];
      expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(40);
      const f = pieceFrame(el as never);
      const along = (p: { x: number; y: number }) =>
        -(p.x - f.cx) * Math.sin(f.yaw) + (p.y - f.cy) * Math.cos(f.yaw);
      expect(along(a)).toBeLessThan(0);
    },
  );

  it('lays one down the middle of a Single', () => {
    const box = bed();
    const mesh = piecesMesh([box]);
    const [seat] = seatPoints(box as never);
    const found = seatSurface(mesh, mesh.bounds, () => 'bed', seat!, 0, 1, 70);
    expect(found?.bed?.x).toBeCloseTo(box.x + box.width / 2);
  });
});
