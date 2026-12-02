import { describe, expect, it } from 'vitest';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import b05 from './fixtures/b05-home-network.json';
import { channelsOffFrames } from './graph-frame-channels';
import { through } from './graph-look-routes';
import { arrowRoutePoints, isBoxed, layoutGraph } from './index';
import type { ArrowElement, Element, GraphInput } from './index';

const box = (id: string, x: number, y: number, extra: Partial<Element> = {}): Element =>
  ({ id, type: 'shape', shape: 'square', x, y, width: 100, height: 60, ...extra }) as Element;
const frame = (id: string, x: number, y: number, width: number, height: number) =>
  box(id, x, y, { shape: 'frame', width, height });

// An elbow from `from`'s bottom to `to`'s top, its cross run at `at` (TB), or from right to left side at `at` (LR).
function elbow(
  id: string,
  from: string,
  to: string,
  at: number,
  els: Element[],
  axis = 'TB',
): ArrowElement {
  const plain: ArrowElement = {
    id,
    type: 'arrow',
    arrowStyle: 'angled',
    from: { kind: 'pinned', elementId: from, anchor: axis === 'TB' ? 's' : 'e' },
    to: { kind: 'pinned', elementId: to, anchor: axis === 'TB' ? 'n' : 'w' },
  };
  const [p, q] = [arrowRoutePoints(plain, els)[0]!, arrowRoutePoints(plain, els).at(-1)!];
  const pts =
    axis === 'TB'
      ? [
          { x: p.x, y: at },
          { x: q.x, y: at },
        ]
      : [
          { x: at, y: p.y },
          { x: at, y: q.y },
        ];
  return through(plain, pts, [...els, plain]);
}
const runAt = (els: Element[], id: string, axis = 'TB') => {
  const pts = arrowRoutePoints(els.find((el) => el.id === id) as ArrowElement, els);
  return axis === 'TB' ? pts[1]!.y : pts[1]!.x;
};

// A box above a frame holding another, the line's run 4 px above the frame's top (177).
function onTheEdge(at = 173, more: Element[] = []): Element[] {
  const base = [box('a', 0, 0), frame('f', -50, 177, 600, 300), box('b', 300, 250), ...more];
  return [...base, elbow('l', 'a', 'b', at, base)];
}

describe('channelsOffFrames', () => {
  it("moves a run along a frame's edge into the middle of the room beside it", () => {
    const out = channelsOffFrames(onTheEdge(), 'TB');
    // Between the box's foot (60) and the frame's top (177).
    expect(runAt(out, 'l')).toBeCloseTo((60 + 177) / 2, 0);
  });

  it('moves a run lying on the edge itself, and one just inside it', () => {
    expect(runAt(channelsOffFrames(onTheEdge(177), 'TB'), 'l')).toBeCloseTo(118.5, 0);
    // Just inside the frame: its room is between the edge and the line's end inside (250).
    expect(runAt(channelsOffFrames(onTheEdge(185), 'TB'), 'l')).toBeCloseTo((177 + 250) / 2, 0);
  });

  it('moves a run on the edge whose ends are both inside the frame inward', () => {
    const base = [box('a', 0, 230), frame('f', -50, 177, 600, 300), box('b', 300, 330)];
    // Both boxes inside the frame, the run on its top: into the room inside, between the edge and A's foot.
    const els = [...base, elbow('l', 'a', 'b', 177, base)];
    expect(runAt(channelsOffFrames(els, 'TB'), 'l')).toBeGreaterThan(177);
    // The run just outside the top with both ends inside: no end on its side, so it stays.
    const outside = [...base, elbow('l', 'a', 'b', 170, base)];
    expect(channelsOffFrames(outside, 'TB')).toBe(outside);
  });

  it('leaves a tab with no frame, a run clear of every edge and a room too shallow as they were', () => {
    const noFrame = onTheEdge().filter((el) => el.id !== 'f');
    expect(channelsOffFrames(noFrame, 'TB')).toBe(noFrame);
    const clear = onTheEdge(120);
    expect(channelsOffFrames(clear, 'TB')).toBe(clear);
    // The box's foot 20 px above the frame: nowhere to go.
    const base = [box('a', 0, 97), frame('f', -50, 177, 600, 300), box('b', 300, 250)];
    const shallow = [...base, elbow('l', 'a', 'b', 170, base)];
    expect(channelsOffFrames(shallow, 'TB')).toBe(shallow);
  });

  it('leaves a run whose frame it does not span, and a line that is not a two-bend elbow', () => {
    const base = [box('a', 0, 0), frame('f', 600, 177, 300, 300), box('b', 300, 250)];
    const aside = [...base, elbow('l', 'a', 'b', 173, base)];
    expect(channelsOffFrames(aside, 'TB')).toBe(aside);
    const straight = onTheEdge().map((el) =>
      el.type === 'arrow' ? { ...el, arrowStyle: 'straight' as const, curvePoints: undefined } : el,
    );
    expect(channelsOffFrames(straight, 'TB')).toBe(straight);
    // Bends not on one cross line (a staircase).
    const stair = onTheEdge().map((el) =>
      el.type === 'arrow' && el.curvePoints
        ? {
            ...el,
            curvePoints: [
              el.curvePoints[0]!,
              { ...el.curvePoints[1]!, dy: el.curvePoints[1]!.dy + 30 },
            ],
          }
        : el,
    );
    expect(channelsOffFrames(stair, 'TB')).toEqual(stair);
  });

  it("spreads runs moved into one room, a trunk's runs on one slot", () => {
    const base = [
      box('a', 0, 0),
      box('c', 600, 0),
      frame('f', -50, 177, 900, 300),
      box('b', 300, 250),
      box('d', 450, 250),
    ];
    const els = [
      ...base,
      elbow('l1', 'a', 'b', 170, base),
      elbow('l2', 'a', 'd', 171, base),
      elbow('l3', 'c', 'd', 160, base),
    ];
    const out = channelsOffFrames(els, 'TB');
    expect(runAt(out, 'l1')).toBeCloseTo(runAt(out, 'l2'), 5);
    expect(Math.abs(runAt(out, 'l3') - runAt(out, 'l1'))).toBeCloseTo(14, 5);
  });

  it('keeps a run where moving it would cross another line', () => {
    // A short upright through the room's middle (80 to 140) the run at 173 passes under but the moved run would cross.
    const more = [box('p', 150, 20, { height: 60 }), box('q', 150, 140, { height: 30 })];
    const across: ArrowElement = {
      id: 'x',
      type: 'arrow',
      arrowStyle: 'straight',
      from: { kind: 'pinned', elementId: 'p', anchor: 's' },
      to: { kind: 'pinned', elementId: 'q', anchor: 'n' },
    };
    const els = onTheEdge(173, [...more, across]);
    expect(runAt(channelsOffFrames(els, 'TB'), 'l')).toBe(runAt(els, 'l'));
  });

  it('works across a flow running right', () => {
    const base = [box('a', 0, 0), frame('f', 177, -50, 300, 600), box('b', 250, 300)];
    const els = [...base, elbow('l', 'a', 'b', 173, base, 'LR')];
    expect(runAt(channelsOffFrames(els, 'LR'), 'l', 'LR')).toBeCloseTo((100 + 177) / 2, 0);
  });

  it("takes run b05's lines off the main network frame's top", () => {
    const els = layoutGraph(b05 as GraphInput);
    const frames = els.filter(isBoxed).filter((b) => b.type === 'shape' && b.shape === 'frame');
    // No level run within 20 px of a frame's top or foot along the frame's width.
    for (const a of els.filter((el): el is ArrowElement => el.type === 'arrow')) {
      const pts = arrowRoutePoints(a, els);
      for (let i = 1; i < pts.length; i++) {
        const [p, q] = [pts[i - 1]!, pts[i]!];
        if (Math.abs(p.y - q.y) > 0.5) continue;
        for (const f of frames)
          if (Math.min(p.x, q.x) < f.x + f.width && Math.max(p.x, q.x) > f.x)
            for (const edge of [f.y, f.y + f.height])
              expect(Math.abs(p.y - edge), `${a.label} along ${f.id}`).toBeGreaterThanOrEqual(20);
      }
    }
  });

  it('moves 200 runs off 100 frames within budget', () => {
    const els: Element[] = [];
    for (let i = 0; i < 100; i++) {
      const x = i * 1000;
      const base = [
        box(`a${i}`, x, 0),
        box(`c${i}`, x + 600, 0),
        frame(`f${i}`, x - 50, 177, 900, 300),
      ];
      const ends = [box(`b${i}`, x + 300, 250), box(`d${i}`, x + 450, 250)];
      const all = [...base, ...ends];
      els.push(
        ...all,
        elbow(`l${i}`, `a${i}`, `b${i}`, 170, all),
        elbow(`m${i}`, `c${i}`, `d${i}`, 160, all),
      );
    }
    let out: Element[] = [];
    const best = Math.min(
      ...[0, 1, 2].map(() => cpuMsOf(() => (out = channelsOffFrames(els, 'TB')))),
    );
    expect(out.filter((el, i) => el !== els[i])).toHaveLength(200);
    expect(best).toBeLessThan(cpuBudgetMs(400));
  });
});
