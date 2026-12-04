// docs/specs/009-elements/social-pieces.md "Jukebox" "In 3D": a deep cabinet in its own footprint and height, its
// arched top, a window under glass, lit parts, and a bounded count of triangles.
import { describe, expect, it } from 'vitest';
import { createShape } from '@livehuddle/document';
import { buildModel } from '.';
import { pieceFrame } from '../piece-frame';
import { pieceTones } from '../piece-tones';
import { KIND_HEIGHT } from './kit';

const build = (scale = 1) => {
  const base = createShape('jukebox', 0, 0);
  const el = { ...base, id: 'jb', width: base.width * scale, height: base.height * scale };
  const f = pieceFrame(el);
  return {
    f,
    m: buildModel('jukebox', { f, t: pieceTones(null, '#e6e9ee', '#334155'), seats: [] }),
  };
};

function bounds(p: readonly number[]) {
  const b = {
    x0: Infinity,
    x1: -Infinity,
    y0: Infinity,
    y1: -Infinity,
    z0: Infinity,
    z1: -Infinity,
  };
  for (let i = 0; i < p.length; i += 3) {
    b.x0 = Math.min(b.x0, p[i]!);
    b.x1 = Math.max(b.x1, p[i]!);
    b.y0 = Math.min(b.y0, p[i + 1]!);
    b.y1 = Math.max(b.y1, p[i + 1]!);
    b.z0 = Math.min(b.z0, p[i + 2]!);
    b.z1 = Math.max(b.z1, p[i + 2]!);
  }
  return b;
}

describe('the 3D jukebox', () => {
  it('stands in its footprint at its height, its top a round arch', () => {
    for (const scale of [0.5, 1, 2]) {
      const { f, m } = build(scale);
      const b = bounds(m.positions);
      expect(b.z0).toBeCloseTo(0, 6);
      expect(b.z1).toBeCloseTo(KIND_HEIGHT.jukebox!, 6);
      expect(b.x0).toBeGreaterThanOrEqual(f.foot.x0 - 0.01);
      expect(b.x1).toBeLessThanOrEqual(f.foot.x1 + 0.01);
      expect(b.y0).toBeGreaterThanOrEqual(f.foot.y0 - 0.01);
      expect(b.y1).toBeLessThanOrEqual(f.foot.y1 + 0.01);
    }
    // Round, not stepped: near the top the cabinet narrows smoothly, so many heights carry a corner there.
    const { m } = build();
    const tops = new Set<number>();
    for (let i = 2; i < m.positions.length; i += 3)
      if (m.positions[i]! > 50) tops.add(Math.round(m.positions[i]! * 10));
    expect(tops.size).toBeGreaterThan(12);
  });

  it('has a window under glass, lit parts, and its triangles bounded', () => {
    const { m } = build();
    expect(m.glassPositions.length / 9).toBeGreaterThan(10);
    // Lit from within: over-bright colours (the tubes, the grille).
    expect(Array.from(m.colours).some((v) => v > 1.05)).toBe(true);
    const tris = m.positions.length / 9;
    expect(tris).toBeGreaterThan(456);
    expect(tris).toBeLessThan(1600);
  });
});
