import { describe, expect, it } from 'vitest';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import b12 from './fixtures/b12-game-backend.json';
import { through, type Pt } from './graph-look-routes';
import { runsOffBoxes } from './graph-runs-off-boxes';
import { arrowRoutePoints, isBoxed, layoutGraph } from './index';
import type { ArrowElement, Element, GraphInput } from './index';

// Everything drawn level (TB false) or turned a quarter, x for y (true), so both ways are tried alike.
const turn = (on: boolean) => (p: Pt) => (on ? { x: p.y, y: p.x } : p);
const box = (id: string, x: number, y: number, w: number, h: number, turned = false): Element => {
  const at = turn(turned)({ x, y });
  const size = turn(turned)({ x: w, y: h });
  return {
    id,
    type: 'shape',
    shape: 'square',
    x: at.x,
    y: at.y,
    width: size.x,
    height: size.y,
  };
};
// A routed line from A's side out over C and down under it, its run along C's foot at `at` (18 px below it).
function scene(turned = false, more: Element[] = [], bends?: Pt[], bY = 0): Element[] {
  const t = turn(turned);
  const base = [
    box('a', 0, 0, 100, 60, turned),
    box('b', 500, bY, 100, 60, turned),
    box('c', 200, 100, 200, 62, turned),
    // Far below, so the drawing reaches past the run.
    box('far', 1000, 400, 100, 60, turned),
    ...more,
  ];
  const plain: ArrowElement = {
    id: 'l',
    type: 'arrow',
    arrowStyle: 'angled',
    from: { kind: 'pinned', elementId: 'a', anchor: turned ? 's' : 'e' },
    to: { kind: 'pinned', elementId: 'b', anchor: turned ? 'n' : 'w' },
  };
  const pts = (
    bends ?? [
      { x: 150, y: 30 },
      { x: 150, y: 180 },
      { x: 450, y: 180 },
      { x: 450, y: 30 },
    ]
  ).map(t);
  return [...base, through(plain, pts, [...base, plain])];
}
// Where the line's inner run lies, across it.
const runAt = (els: Element[], turned = false) => {
  const pts = arrowRoutePoints(els.find((el) => el.id === 'l') as ArrowElement, els);
  return turned ? pts[2]!.x : pts[2]!.y;
};

describe('runsOffBoxes', () => {
  for (const turned of [false, true])
    it(`moves a run tracing a box's side out into the room beyond (${turned ? 'upright' : 'level'})`, () => {
      const els = scene(turned);
      expect(runAt(els, turned)).toBeCloseTo(180, 5);
      // At most 40 px from C's foot (162).
      expect(runAt(runsOffBoxes(els), turned)).toBeCloseTo(202, 5);
    });

  it('moves a run over a box out above it', () => {
    // A and B below, the line up over C's top (150) at 132; something far above so the drawing reaches past it.
    const base = [
      box('a', 0, 300, 100, 60),
      box('b', 500, 300, 100, 60),
      box('c', 200, 150, 200, 62),
      box('far', 1000, -300, 100, 60),
    ];
    const plain: ArrowElement = {
      id: 'l',
      type: 'arrow',
      arrowStyle: 'angled',
      from: { kind: 'pinned', elementId: 'a', anchor: 'e' },
      to: { kind: 'pinned', elementId: 'b', anchor: 'w' },
    };
    const els = [
      ...base,
      through(
        plain,
        [
          { x: 150, y: 330 },
          { x: 150, y: 132 },
          { x: 450, y: 132 },
          { x: 450, y: 330 },
        ],
        [...base, plain],
      ),
    ];
    expect(runAt(runsOffBoxes(els))).toBeCloseTo(110, 5);
  });

  it('stops at the middle of the room a box or another line leaves', () => {
    expect(runAt(runsOffBoxes(scene(false, [box('d', 200, 222, 200, 40)])))).toBeCloseTo(192, 5);
    // Another line running level under it, at 220: kept 28 px from it.
    const under: ArrowElement = {
      id: 'u',
      type: 'arrow',
      arrowStyle: 'straight',
      from: { kind: 'free', x: 100, y: 220 },
      to: { kind: 'free', x: 500, y: 220 },
    };
    expect(runAt(runsOffBoxes(scene(false, [under])))).toBeCloseTo(192, 5);
  });

  it('leaves a run with too little room, or none in the drawing', () => {
    const tight = scene(false, [box('d', 200, 195, 200, 40)]);
    expect(runsOffBoxes(tight)).toBe(tight);
    // Nothing below the run: moved out it would grow the drawing.
    const edge = scene().filter((el) => el.id !== 'far');
    expect(runsOffBoxes(edge)).toBe(edge);
  });

  it('leaves a run whose neighbour would turn back, and one that would cross a line', () => {
    // The point after the run lies 10 px below it (B lower, its side at 190): moved 22 px down, that leg would turn back.
    const zag = scene(
      false,
      [],
      [
        { x: 150, y: 30 },
        { x: 150, y: 180 },
        { x: 450, y: 180 },
        { x: 450, y: 190 },
      ],
      160,
    );
    expect(runAt(runsOffBoxes(zag))).toBeCloseTo(180, 5);
    // A short upright from 190 to 260 under C: the run at 180 misses it, at 202 it would cross.
    const upright: ArrowElement = {
      id: 'v',
      type: 'arrow',
      arrowStyle: 'straight',
      from: { kind: 'free', x: 300, y: 190 },
      to: { kind: 'free', x: 300, y: 260 },
    };
    const crossed = scene(false, [upright]);
    expect(runsOffBoxes(crossed)).toBe(crossed);
  });

  it('leaves a tab with no routed line, a run clear of every box and a box only touched at its corner', () => {
    const none = scene().filter((el) => el.id !== 'l');
    expect(runsOffBoxes(none)).toBe(none);
    const clear = scene().map((el) => (el.id === 'c' ? { ...el, y: 50, height: 60 } : el));
    expect(runsOffBoxes(clear)).toBe(clear);
    // C off to the side: alongside the run for under 10 px.
    const corner = scene().map((el) => (el.id === 'c' ? { ...el, x: 445 } : el));
    expect(runsOffBoxes(corner)).toBe(corner);
  });

  it('leaves a curved line, and one whose bends are not square', () => {
    for (const change of [
      { arrowStyle: 'curved' as const },
      {
        arrowStyle: 'straight' as const,
        curvePoints: [
          { dx: -100, dy: 0 },
          { dx: 40, dy: 90 },
        ],
      },
    ]) {
      const els = scene().map((el) => (el.id === 'l' ? { ...el, ...change } : el));
      expect(runsOffBoxes(els)).toBe(els);
    }
  });

  it('passes over an inner run that is not square (an elbow whose stored bends run diagonally)', () => {
    const els: Element[] = [
      box('a', 0, 0, 100, 60),
      box('b', 500, 300, 100, 60),
      box('c', 160, 120, 100, 60),
      box('far', 1000, 600, 100, 60),
      {
        id: 'l',
        type: 'arrow',
        arrowStyle: 'angled',
        from: { kind: 'pinned', elementId: 'a', anchor: 'e' },
        to: { kind: 'pinned', elementId: 'b', anchor: 'w' },
        curvePoints: [
          { dx: -150, dy: 0 },
          { dx: 40, dy: 90 },
        ],
      },
    ];
    expect(runsOffBoxes(els)).toBe(els);
  });

  it("takes run b12's lines off the leaderboard's and the event stream's sides", () => {
    const els = layoutGraph(b12 as GraphInput);
    const boxes = els.filter(isBoxed).filter((b) => !(b.type === 'shape' && b.shape === 'frame'));
    for (const a of els.filter((el): el is ArrowElement => el.type === 'arrow')) {
      const p = arrowRoutePoints(a, els);
      for (let i = 1; i + 2 < p.length; i++) {
        const [u, v] = [p[i]!, p[i + 1]!];
        const level = Math.abs(u.y - v.y) < 0.5;
        const at = level ? u.y : u.x;
        const [lo, hi] = level
          ? [Math.min(u.x, v.x), Math.max(u.x, v.x)]
          : [Math.min(u.y, v.y), Math.max(u.y, v.y)];
        for (const b of boxes) {
          const [s0, s1, e0, e1] = level
            ? [b.x, b.x + b.width, b.y, b.y + b.height]
            : [b.y, b.y + b.height, b.x, b.x + b.width];
          if (Math.min(hi, s1) - Math.max(lo, s0) < 10 || (at >= e0 && at <= e1)) continue;
          expect(
            Math.min(Math.abs(at - e0), Math.abs(at - e1)),
            `${a.label} by ${b.id}`,
          ).toBeGreaterThanOrEqual(20);
        }
      }
    }
  });

  it('moves 200 runs on a 1,200-element tab within budget', () => {
    const els: Element[] = [];
    for (let i = 0; i < 200; i++) {
      const dx = i * 700;
      const shift = (e: Element) => (isBoxed(e) ? { ...e, x: e.x + dx, id: `${e.id}${i}` } : e);
      const one = scene().map(shift);
      const line = scene().find((el) => el.id === 'l') as ArrowElement;
      const base = one.filter(isBoxed);
      const moved: ArrowElement = {
        ...line,
        id: `l${i}`,
        from: { kind: 'pinned', elementId: `a${i}`, anchor: 'e' },
        to: { kind: 'pinned', elementId: `b${i}`, anchor: 'w' },
      };
      els.push(...base, moved);
    }
    let out: Element[] = [];
    const best = Math.min(...[0, 1, 2].map(() => cpuMsOf(() => (out = runsOffBoxes(els)))));
    expect(out.filter((el, i) => el !== els[i])).toHaveLength(200);
    expect(best).toBeLessThan(cpuBudgetMs(400));
  });
});
