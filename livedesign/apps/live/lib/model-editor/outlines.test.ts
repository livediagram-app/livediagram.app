import { describe, expect, it } from 'vitest';
import { makeShapeOutline, MAKE_SHAPES, outlineOfAlpha, smoothRing, traceAlpha } from './outlines';

// A w x h mask from rows of '#' (filled) and '.'.
const mask = (rows: string[]) => {
  const w = rows[0]!.length;
  const a = new Uint8Array(w * rows.length);
  rows.forEach((r, y) => [...r].forEach((c, x) => (a[y * w + x] = c === '#' ? 255 : 0)));
  return { a, w, h: rows.length };
};

describe('traceAlpha', () => {
  it('rings a filled square along its pixel edges', () => {
    const { a, w, h } = mask(['....', '.##.', '.##.', '....']);
    const rings = traceAlpha(a, w, h);
    expect(rings).toHaveLength(1);
    const xs = rings[0]!.map((p) => p[0]);
    const ys = rings[0]!.map((p) => p[1]);
    expect([Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]).toEqual([
      1, 3, 1, 3,
    ]);
  });

  it('rings a hole inside a shape, and two shapes apart', () => {
    const ring = mask(['#####', '#...#', '#...#', '#####']);
    expect(traceAlpha(ring.a, ring.w, ring.h)).toHaveLength(2);
    const two = mask(['##..##', '##..##']);
    expect(traceAlpha(two.a, two.w, two.h)).toHaveLength(2);
  });

  it('finds nothing in an empty mask', () => {
    const { a, w, h } = mask(['...', '...']);
    expect(traceAlpha(a, w, h)).toEqual([]);
    expect(outlineOfAlpha(a, w, h)).toBeNull();
  });
});

describe('smoothRing', () => {
  it('drops the stair steps of a straight edge', () => {
    const square: [number, number][] = [];
    for (let x = 0; x < 10; x++) square.push([x, 0]);
    for (let y = 0; y < 10; y++) square.push([10, y]);
    for (let x = 10; x > 0; x--) square.push([x, 10]);
    for (let y = 10; y > 0; y--) square.push([0, y]);
    expect(smoothRing(square).length).toBeLessThanOrEqual(8);
  });
});

describe('outlineOfAlpha', () => {
  it('outlines a filled shape in the unit square with its aspect', () => {
    const { a, w, h } = mask(['######', '######', '######']);
    const made = outlineOfAlpha(a, w, h)!;
    expect(made.aspect).toBeCloseTo(2, 1);
    for (const ring of made.outline.contours)
      for (const [x, y] of ring) {
        expect(x).toBeGreaterThanOrEqual(0);
        expect(y).toBeLessThanOrEqual(1);
      }
  });
});

describe('makeShapeOutline', () => {
  it('outlines every Symbols shape', () => {
    for (const shape of Object.keys(MAKE_SHAPES) as (keyof typeof MAKE_SHAPES)[]) {
      const made = makeShapeOutline(shape)!;
      expect(made.outline.contours.length).toBeGreaterThan(0);
      // Tall ones (Exclamation, Note) are narrow, none a sliver.
      expect(made.aspect).toBeGreaterThan(0.2);
    }
  });
});
