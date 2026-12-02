import { describe, expect, it } from 'vitest';
import { foldCrossings, foldJudged } from './graph-fold-guard';
import type { Element } from './index';

// docs/specs/015-api/mcp-server.md §4.7 "Long flows wrap to the screen": a drawn fold wins only with its crossings
// clear of boxes and labels (lines sharing a trunk crossing once), at most six, opening 1.4 times larger.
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
const cross = (x: number, label?: string) => [
  line('h', [x - 40, 100], [x + 40, 100], label),
  line('v', [x, 60], [x, 140]),
];

describe('a drawn fold', () => {
  it('counts its lines crossing in the open', () => {
    expect(foldCrossings(cross(150))).toBe(1);
    expect(foldCrossings([])).toBe(0);
  });

  it('counts lines sharing one trunk as crossing once', () => {
    const trunk = [0, 1, 2].map((i) => line(`h${i}`, [100, 100], [200 + i * 10, 100]));
    expect(foldCrossings([...trunk, line('v', [150, 60], [150, 140])])).toBe(1);
  });

  it('may not cross over a box or a label', () => {
    expect(foldCrossings([...cross(150), box('b', 130, 80, 40, 40)])).toBeNull();
    expect(foldCrossings(cross(150, 'a long label here'))).toBeNull();
  });

  it('may cross no more than its cap', () => {
    const many = [0, 1, 2].map((i) => line(`v${i}`, [140 + i * 10, 60], [140 + i * 10, 140]));
    const els = [line('h', [110, 100], [190, 100]), ...many];
    expect(foldCrossings(els, 3)).toBe(3);
    expect(foldCrossings(els, 2)).toBeNull();
  });

  it('is judged only opening 1.4 times larger than the flow unfolded', () => {
    expect(foldJudged(cross(150), 0.7, 0.5)).toBe(1);
    expect(foldJudged(cross(150), 0.69, 0.5)).toBeNull();
  });
});
