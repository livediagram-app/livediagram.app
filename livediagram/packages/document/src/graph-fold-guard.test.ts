import { describe, expect, it } from 'vitest';
import { foldCrossingsClear, foldWins } from './graph-fold-guard';
import type { Element } from './index';

// docs/specs/015-api/mcp-server.md §4.7 "Long flows wrap to the screen": a drawn fold wins only with its crossings in
// the gaps between folds, clear of boxes and labels, at most six, opening 1.4 times larger.
const box = (id: string, x: number, y: number, width = 100, height = 50): Element => ({
  id,
  type: 'shape',
  shape: 'square',
  x,
  y,
  width,
  height,
});
// A straight line between two boxes by their ids, its ends free so its route is the two points given.
const line = (id: string, a: [number, number], b: [number, number], label?: string): Element => ({
  id,
  type: 'arrow',
  arrowStyle: 'straight',
  from: { kind: 'free', x: a[0], y: a[1] },
  to: { kind: 'free', x: b[0], y: b[1] },
  ...(label ? { label } : {}),
});
// Two folds down the page: one across x 0..100, the next across x 200..300; the gap between is x 100..200.
const spans: [number, number][] = [
  [0, 100],
  [200, 300],
];
const cross = (x: number, label?: string) => [
  line('h', [x - 40, 100], [x + 40, 100], label),
  line('v', [x, 60], [x, 140]),
];

describe('a drawn fold', () => {
  it('may cross its lines in the gap between folds', () => {
    expect(foldCrossingsClear(cross(150), spans, 'TB')).toBe(true);
    expect(foldCrossingsClear([], spans, 'LR')).toBe(true);
  });

  it('may not cross them inside a fold, over a box or over a label', () => {
    expect(foldCrossingsClear(cross(50), spans, 'TB')).toBe(false);
    expect(foldCrossingsClear([...cross(150), box('b', 130, 80, 40, 40)], spans, 'TB')).toBe(false);
    expect(foldCrossingsClear(cross(150, 'a long label here'), spans, 'TB')).toBe(false);
  });

  it('may cross no more than its cap', () => {
    const many = [0, 1, 2].map((i) => line(`v${i}`, [140 + i * 10, 60], [140 + i * 10, 140]));
    const els = [line('h', [110, 100], [190, 100]), ...many];
    expect(foldCrossingsClear(els, spans, 'TB', 3)).toBe(true);
    expect(foldCrossingsClear(els, spans, 'TB', 2)).toBe(false);
  });

  it('wins only opening 1.4 times larger than the flow unfolded', () => {
    expect(foldWins(cross(150), 0.7, { plainFit: 0.5, spans }, 'TB')).toBe(true);
    expect(foldWins(cross(150), 0.69, { plainFit: 0.5, spans }, 'TB')).toBe(false);
  });
});
