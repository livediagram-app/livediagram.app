import { describe, expect, it } from 'vitest';
import type { Element } from '@livediagram/document';
import { lintSummaryLine } from '@liveworkspace/diagram-lint/format';
import { arrow, box, lint, of, tabOf } from '../fixtures/build';
import { cpuBudgetMs, cpuLeastMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { prepareLintContext } from '../context';
import { edgeOverlap, sharedRun } from './edge-overlap';

// edge-overlap (docs/specs/024-agents/diagram-lint.md): two arrows drawn on top of each other read as one doubled
// line, which crossings and box overlaps never counted (an AWS diagram's two lines into RDS and Redis).

// Two L-shaped lines that both run down x = 400 between y = 30 and y = 230.
const doubled = (): Element[] => [
  box('a', 0, 0),
  box('b', 400, 200),
  box('c', 0, 400),
  box('d', 400, 0),
  arrow('p', 'a', 'b', ['e', 'w'], { arrowStyle: 'angled' }),
  arrow('q', 'c', 'd', ['e', 'w'], { arrowStyle: 'angled' }),
];

const free = (id: string, x1: number, y1: number, x2: number, y2: number): Element => ({
  id,
  type: 'arrow',
  from: { kind: 'free', x: x1, y: y1 },
  to: { kind: 'free', x: x2, y: y2 },
});

describe('edge-overlap', () => {
  it('names two lines that run on top of each other, with a line style that parts them', () => {
    const report = lint(tabOf(...doubled()));
    const [f] = of(report, 'edge-overlap');
    expect(f).toMatchObject({
      severity: 'warning',
      refs: ['p', 'q'],
      message: 'a→b and c→d run on top of each other for 200 px',
      fix: 'set c->d line=curved',
    });
    expect(report.measures.edgeOverlaps).toBe(1);
    expect(lintSummaryLine(report)).toContain(' · 1 doubled · ');
  });

  it('counts lines a few px apart and parallel, never ones further apart or merely meeting', () => {
    expect(
      of(lint(tabOf(free('x', 0, 100, 300, 100), free('y', 100, 103, 400, 103))), 'edge-overlap'),
    ).toHaveLength(1);
    expect(
      of(lint(tabOf(free('x', 0, 100, 300, 100), free('y', 100, 110, 400, 110))), 'edge-overlap'),
    ).toEqual([]);
    // A shared stretch shorter than the minimum is lines meeting.
    expect(
      of(lint(tabOf(free('x', 0, 100, 300, 100), free('y', 290, 100, 500, 100))), 'edge-overlap'),
    ).toEqual([]);
    // Crossing at right angles is a crossing, not an overlap.
    expect(
      of(lint(tabOf(free('x', 0, 100, 300, 100), free('y', 150, 0, 150, 300))), 'edge-overlap'),
    ).toEqual([]);
  });

  it('leaves a fork or a merge, a line drawn over by choice and a rule alone', () => {
    const fork = [
      box('hub', 0, 0),
      box('l', -200, 300),
      box('r', 200, 300),
      arrow('1', 'hub', 'l', ['s', 'n'], { arrowStyle: 'angled' }),
      arrow('2', 'hub', 'r', ['s', 'n'], { arrowStyle: 'angled' }),
    ];
    expect(of(lint(tabOf(...fork)), 'edge-overlap')).toEqual([]);
    const [p, q, ...rest] = doubled().reverse();
    expect(
      of(lint(tabOf(...rest, p!, { ...q!, routeBehind: false } as Element)), 'edge-overlap'),
    ).toEqual([]);
    const rule = { ...free('y', 100, 101, 400, 101), arrowEnds: 'none' } as Element;
    expect(of(lint(tabOf(free('x', 0, 100, 300, 100), rule)), 'edge-overlap')).toEqual([]);
  });

  it('moves a box across the run when no line style parts them', () => {
    // Four boxes in a row: a→b runs straight through c and on over c→d, and a straight line stays straight in
    // every style.
    const report = lint(
      tabOf(
        box('a', 0, 0),
        box('c', 200, 0),
        box('b', 600, 0),
        box('d', 800, 0),
        arrow('p', 'a', 'b'),
        arrow('q', 'c', 'd'),
      ),
    );
    expect(of(report, 'edge-overlap')[0]!.fix).toBe('move d by=0,32');
  });
});

describe('sharedRun', () => {
  it('measures the longest stretch two routes share, both ways round', () => {
    const p = [
      { x: 0, y: 0 },
      { x: 100, y: 0 },
    ];
    const q = [
      { x: 40, y: 2 },
      { x: 200, y: 2 },
    ];
    expect(sharedRun(p, q)?.length).toBeCloseTo(60);
    expect(sharedRun(q, p)?.length).toBeCloseTo(60);
    expect(sharedRun(p, [{ x: 0, y: 0 }])).toBeNull();
  });
});

// The worst case for the pair check: 300 elbowed arrows (the cap) over one small area, so every pair's bounds meet
// and 2,500 pairs share a run. Measured at 9.5 ms on a laptop core, fixes included (only the printed ten try
// re-routes); the whole tab's lint is far costlier, in its other checks.
describe('edge-overlap cost', () => {
  it('checks 300 arrows that all meet within budget', () => {
    const els: Element[] = [];
    for (let i = 0; i < 300; i++)
      els.push(box(`s${i}`, (i % 20) * 30, Math.floor(i / 20) * 30, { width: 20, height: 20 }));
    for (let i = 0; i < 300; i++)
      els.push(
        arrow(`a${i}`, `s${i}`, `s${(i * 7 + 13) % 300}`, ['e', 'w'], { arrowStyle: 'angled' }),
      );
    const ctx = prepareLintContext(tabOf(...els), { source: 'tab' });
    const input = { ...ctx, crossings: null, log: () => {} };
    expect(edgeOverlap(input).length).toBeGreaterThan(1000);
    expect(cpuLeastMsOf(() => edgeOverlap(input))).toBeLessThan(cpuBudgetMs(40));
  });
});

// Past the lines the report prints, no style is tried: the fix moves the second line's box, and a line with both ends
// free has no box, so the line itself moves.
describe('edge-overlap: free lines past the report', () => {
  it('moves the second line when it has no box to move', () => {
    const free = (id: string, x1: number, x2: number, y: number) =>
      ({
        id,
        type: 'arrow',
        from: { kind: 'free', x: x1, y },
        to: { kind: 'free', x: x2, y },
      }) as Element;
    const els = Array.from({ length: 11 }, (_, i) => [
      free(`a${i}`, 0, 400, i * 100),
      free(`b${i}`, 100, 300, i * 100),
    ]).flat();
    const found = of(lint(tabOf(...els)), 'edge-overlap');
    expect(found).toHaveLength(11);
    expect(found[10]!.fix).toBe('move b10 by=0,32');
  });
});
