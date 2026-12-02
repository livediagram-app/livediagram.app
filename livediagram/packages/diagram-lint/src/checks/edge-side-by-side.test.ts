import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { graphFromMermaid, type GraphInput } from '@livediagram/document';
import { arrow, box, lint, of, tabOf } from '../fixtures/build';
import { lintGraph } from '../index';

// docs/specs/024-agents/diagram-lint.md `edge-overlap`: two lines a fan's breadth apart down a long run, as run 07's
// "writes" and "receives" rode into REVIEWS.
const doc = (name: string) =>
  readFileSync(new URL(`../../../document/src/fixtures/${name}`, import.meta.url), 'utf8');

describe('edge-overlap: lines side by side', () => {
  // Two tables above-left and above-right of a third, both lines fanned into its top: two long uprights 14 px apart.
  const els = [
    box('u', 0, 0),
    box('p', 400, 120),
    box('r', 0, 400, { width: 160 }),
    arrow('w', 'u', 'r', ['s', 'n'], {
      arrowStyle: 'angled',
      label: 'writes',
      curvePoints: [
        { dx: -6.5, dy: 0 },
        { dx: 6.5, dy: 0 },
      ],
    }),
    arrow('v', 'p', 'r', ['w', 'n'], {
      arrowStyle: 'angled',
      label: 'receives',
      curvePoints: [{ dx: -156.5, dy: -125 }],
    }),
  ];

  it('fires on two lines fanned into one anchor down a long run', () => {
    const [f] = of(lint(tabOf(...els)), 'edge-overlap');
    expect(f?.message).toMatch(/^u→r and p→r run side by side for \d+ px$/);
  });

  it('is quiet once each takes its own anchor, on a dotted tether, and on a fork', () => {
    const spread = [
      ...els.slice(0, 3),
      arrow('w', 'u', 'r', ['s', 'nnw'], { arrowStyle: 'angled', exactEnd: true }),
      arrow('v', 'p', 'r', ['w', 'nne'], { arrowStyle: 'angled', exactEnd: true }),
    ];
    expect(of(lint(tabOf(...spread)), 'edge-overlap')).toEqual([]);
    const dotted = els.map((e) => (e.type === 'arrow' ? { ...e, strokeStyle: 'dotted' } : e));
    expect(of(lint(tabOf(...(dotted as never[]))), 'edge-overlap')).toEqual([]);
  });

  it('finds nothing side by side in the real ER and tiers once laid out', () => {
    const er = graphFromMermaid(doc('er-shop-run07.mmd'));
    if (!er.ok) throw new Error(er.error);
    for (const g of [er.graph, JSON.parse(doc('saas-run20.json')) as GraphInput])
      expect(lintGraph(g).report.findings.filter((f) => f.code === 'edge-overlap')).toEqual([]);
  });

  // A restyle that takes the second line off the first is offered only when it also leaves its side: here its straight
  // route runs far from it, so the style is the fix.
  it('offers a style that parts a side-by-side pair', () => {
    const pair = [
      box('a', 0, 0),
      box('b', 0, 600),
      box('c', 300, 0),
      box('d', 300, 600),
      arrow('p', 'a', 'b', ['s', 'n'], { arrowStyle: 'angled' }),
      arrow('q', 'c', 'd', ['w', 'w'], {
        arrowStyle: 'angled',
        curvePoints: [
          { dx: -230, dy: 0 },
          { dx: -230, dy: 600 },
        ],
      }),
    ];
    const [f] = of(lint(tabOf(...pair)), 'edge-overlap');
    expect(f).toMatchObject({
      message: expect.stringMatching(/side by side/),
      fix: 'set c->d line=curved',
    });
  });
});
