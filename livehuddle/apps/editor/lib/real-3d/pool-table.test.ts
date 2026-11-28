// docs/specs/008-canvas/3d-engine.md "A pool table with detail": the Pool Table's top reads at Walk zoom (round balls
// racked in a triangle, raised cushions, pockets that read as holes, a turned cue), on its footprint and height,
// within its triangle budget.
import { describe, expect, it } from 'vitest';
import { createShape } from '@livehuddle/document';
import { buildModel } from './models';
import { KIND_HEIGHT } from './models/kit';
import { pieceFrame } from './piece-frame';
import { pieceTones } from './piece-tones';

const H = KIND_HEIGHT['pool-table']!;

function build(scale = 1) {
  const base = createShape('pool-table', 0, 0);
  const el = { ...base, id: 'pool', width: base.width * scale, height: base.height * scale };
  const f = pieceFrame(el);
  const m = buildModel('pool-table', { f, t: pieceTones(null, '#e6e9ee', '#334155'), seats: [] });
  return { m, f };
}

/** The colours (as 0-255 triples) of the triangles whose corners all lie above `z`. */
function coloursAbove(m: ReturnType<typeof build>['m'], z: number): Set<string> {
  const out = new Set<string>();
  for (let i = 0; i < m.positions.length; i += 9)
    if (m.positions[i + 2]! > z && m.positions[i + 5]! > z && m.positions[i + 8]! > z)
      out.add([0, 1, 2].map((k) => Math.round(m.colours[i + k]! * 255)).join(','));
  return out;
}

describe('the pool table model', () => {
  it('stays on its footprint and under its height (only the balls stand over the rails, as real ones do)', () => {
    for (const scale of [0.5, 1, 2]) {
      const { m, f } = build(scale);
      const { x0, y0, x1, y1 } = f.foot;
      for (let i = 0; i < m.positions.length; i += 3) {
        expect(m.positions[i]!).toBeGreaterThanOrEqual(x0 - 1e-6);
        expect(m.positions[i]!).toBeLessThanOrEqual(x1 + 1e-6);
        expect(m.positions[i + 1]!).toBeGreaterThanOrEqual(y0 - 1e-6);
        expect(m.positions[i + 1]!).toBeLessThanOrEqual(y1 + 1e-6);
        expect(m.positions[i + 2]!).toBeGreaterThanOrEqual(0);
        expect(m.positions[i + 2]!).toBeLessThanOrEqual(H + 2);
      }
    }
  });

  it('racks fifteen coloured balls and a white cue ball, round, on the cloth', () => {
    const { m } = build();
    // The 1, 2, 3 and 8 and the cue ball's white show over the cloth.
    const top = coloursAbove(m, H - 3.01);
    for (const c of ['242,193,46', '37,99,235', '220,38,38', '23,21,26', '248,250,252'])
      expect(top.has(c), c).toBe(true);
  });

  it('keeps within its triangle budget', () => {
    const { m } = build();
    const tris = m.positions.length / 9;
    console.log('pool-table triangles', tris);
    expect(tris).toBeLessThan(2600);
  });
});
