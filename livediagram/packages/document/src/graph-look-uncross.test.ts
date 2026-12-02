import { describe, expect, it } from 'vitest';
import { arrowRoutePoints } from '@liveworkspace/element-model/arrow-label-layout';
import { applyRoutes, type Routes } from './graph-look-routes';
import { runsCross, sharedLength, uncrossLines } from './graph-look-uncross';
import type { ArrowElement, Element } from './index';
import { runsOf } from './orthogonal-router';

// docs/specs/015-api/mcp-server.md §4.7 "Loops go round the outside": a plain elbow that crosses other lines is
// searched for again, and goes round where that crosses fewer.

const box = (id: string, x: number, y: number, width = 200, height = 60): Element => ({
  id,
  type: 'shape',
  shape: 'square',
  x,
  y,
  width,
  height,
});
const line = (id: string, from: string, fa: string, to: string, ta: string): Element =>
  ({
    id,
    type: 'arrow',
    from: { kind: 'pinned', elementId: from, anchor: fa },
    to: { kind: 'pinned', elementId: to, anchor: ta },
    arrowStyle: 'angled',
  }) as Element;

// a over b, joined straight down; c to the left and a small d just right, joined straight across that line's middle:
// round d is a short way.
const crossed = () => [
  box('a', 0, 0),
  box('b', 0, 400),
  box('c', -260, 200),
  box('d', 230, 210, 40, 40),
  line('down', 'a', 's', 'b', 'n'),
  line('across', 'c', 'e', 'd', 'w'),
];

// Whether the two lines, as drawn, cross.
const cross = (els: Element[]) => {
  const [p, q] = ['down', 'across'].map((id) =>
    runsOf(arrowRoutePoints(els.find((e) => e.id === id) as ArrowElement, els)),
  );
  return runsCross(p!, q!);
};

describe('uncrossLines', () => {
  it('takes a way round where it crosses fewer lines', () => {
    const els = crossed();
    expect(cross(els)).toBe(true);
    const routes: Routes = new Map();
    const out = uncrossLines(els, routes);
    expect(routes.size).toBe(1);
    expect(cross(applyRoutes(out, routes))).toBe(false);
  });

  it('leaves a line another pass routed, and a drawing with no crossing, as they are', () => {
    const els = crossed();
    const routes: Routes = new Map([
      ['down', { kind: 'path', corners: [] }],
      ['across', { kind: 'path', corners: [] }],
    ]);
    expect(uncrossLines(els, routes)).toBe(els);
    const clear = [box('a', 0, 0), box('b', 0, 400), line('down', 'a', 's', 'b', 'n')];
    expect(uncrossLines(clear, new Map())).toBe(clear);
  });
});

describe('runs', () => {
  const h = (at: number, lo: number, hi: number) => ({ horizontal: true, at, lo, hi });
  const v = (at: number, lo: number, hi: number) => ({ horizontal: false, at, lo, hi });

  it('cross only strictly inside both, never at a touch', () => {
    expect(runsCross([h(50, 0, 100)], [v(50, 0, 100)])).toBe(true);
    expect(runsCross([h(50, 0, 100)], [v(100, 0, 100)])).toBe(false);
    expect(runsCross([h(50, 0, 100)], [h(50, 0, 100)])).toBe(false);
  });

  it('share the length they run alongside each other', () => {
    expect(sharedLength([h(50, 0, 100)], [h(52, 60, 200)])).toBe(40);
    expect(sharedLength([h(50, 0, 100)], [h(300, 0, 100), v(50, 0, 100)])).toBe(0);
  });
});
