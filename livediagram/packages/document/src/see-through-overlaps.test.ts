import { describe, expect, it } from 'vitest';
import { OVERLAP_OPACITY, seeThroughOverlaps } from './see-through-overlaps';
import type { Element } from './index';

// docs/specs/015-api/mcp-server.md §4.7 "Overlapping circles are see-through".
const circle = (id: string, x: number, y = 0, size = 400, extra = {}) =>
  ({
    id,
    type: 'shape',
    shape: 'circle',
    x,
    y,
    width: size,
    height: size,
    label: '',
    ...extra,
  }) as Element;
const opacityOf = (els: Element[], id: string) =>
  (els.find((e) => e.id === id) as { opacity?: number }).opacity;

describe('seeThroughOverlaps', () => {
  it('makes crossing circles see-through, keeping an opacity given', () => {
    const out = seeThroughOverlaps([
      circle('a', 0),
      circle('b', 260),
      circle('c', 130, 220, 400, { opacity: 0.8 }),
    ]);
    expect(opacityOf(out, 'a')).toBe(OVERLAP_OPACITY);
    expect(opacityOf(out, 'b')).toBe(OVERLAP_OPACITY);
    expect(opacityOf(out, 'c')).toBe(0.8);
  });

  it('leaves circles apart, grazing, one inside another, and squares as they are', () => {
    const els = [
      circle('apart', 0),
      circle('far', 1000),
      circle('graze', 1395),
      circle('ring', 3000),
      circle('dot', 3100, 100, 50),
      { ...circle('sq', 100), shape: 'square' } as Element,
    ];
    expect(seeThroughOverlaps(els)).toEqual(els);
  });

  it('changes only the fresh ones when told which', () => {
    const out = seeThroughOverlaps([circle('a', 0), circle('b', 260)], new Set(['b']));
    expect(opacityOf(out, 'a')).toBeUndefined();
    expect(opacityOf(out, 'b')).toBe(OVERLAP_OPACITY);
  });
});
