import { describe, expect, it } from 'vitest';
import { arrowRoutePoints } from '@liveworkspace/element-model/arrow-label-layout';
import { layoutClusteredGraph } from './auto-layout-clusters';
import { layoutGraph, type GraphInput } from './graph-input';
import { layoutLanes } from './graph-lanes';
import { wrapLanes } from './graph-lanes-wrap';
import { segmentHitsBox, type Routes } from './graph-look';
import { elementsFit, routeFoldReturns, screenFit, wrapToScreen } from './graph-wrap';
import { isBoxed, type ArrowElement, type Element } from './index';

// docs/specs/015-api/mcp-server.md §4.7 "Long flows wrap to the screen".

const chain = (steps: number) => ({
  nodes: Array.from({ length: steps }, (_, i) => ({ id: `s${i}`, label: `Step ${i}` })),
  edges: Array.from({ length: steps - 1 }, (_, i) => ({ from: `s${i}`, to: `s${i + 1}` })),
});
let n = 0;
const ids = () => `e${++n}`;
const laidChain = (steps: number, dir: 'TB' | 'LR') =>
  layoutClusteredGraph(chain(steps), { direction: dir, look: { textSize: 'md' }, makeEdgeId: ids });
const boxes = (els: readonly Element[]) => els.filter(isBoxed);
const extent = (els: readonly Element[]) => {
  const bs = boxes(els);
  const x0 = Math.min(...bs.map((b) => b.x));
  const y0 = Math.min(...bs.map((b) => b.y));
  return {
    width: Math.max(...bs.map((b) => b.x + b.width)) - x0,
    height: Math.max(...bs.map((b) => b.y + b.height)) - y0,
  };
};

describe('screenFit', () => {
  it('is the zoom the tighter side allows, kept clear of the Map beside or below', () => {
    // Above the Map: the whole width, its height less the Map's.
    expect(screenFit({ width: 2640, height: 100 })).toBeCloseTo(0.5);
    expect(screenFit({ width: 1320, height: 560 })).toBeCloseTo(1);
    // Beside the Map: the whole height, its width less the Map's.
    expect(screenFit({ width: 100, height: 1560 })).toBeCloseTo(0.5);
    expect(screenFit({ width: 1092, height: 780 })).toBeCloseTo(1);
    expect(elementsFit([])).toBe(0);
  });
});

describe('wrapToScreen', () => {
  it('folds a long chain across the page into rows that fit the screen far larger', () => {
    const laid = laidChain(16, 'LR');
    const { elements, returns, spans } = wrapToScreen(laid, 'LR');
    expect(spans.length).toBeGreaterThan(1);
    expect(elementsFit(elements)).toBeGreaterThan(elementsFit(laid) * 1.5);
    const { width, height } = extent(elements);
    expect(width / height).toBeGreaterThan(1);
    expect(width / height).toBeLessThan(2.2);
    // One return per break, each a path of corners that clears every box but its own two.
    expect(returns).toHaveLength(spans.length - 1);
    const routes: Routes = new Map();
    const routed = routeFoldReturns(elements, returns, routes);
    for (const r of returns) {
      const route = routes.get(r.id);
      expect(route?.kind).toBe('path');
      const arrow = routed.find((el) => el.id === r.id) as ArrowElement;
      expect(arrow.exactStart && arrow.exactEnd).toBe(true);
    }
  });

  it('folds a tall column down the page into columns side by side', () => {
    const laid = laidChain(14, 'TB');
    const { elements, spans } = wrapToScreen(laid, 'TB');
    expect(spans.length).toBeGreaterThan(1);
    const { width, height } = extent(elements);
    expect(width).toBeGreaterThan(height * 0.8);
  });

  it('leaves a short chain, and a drawing of lanes, as they are', () => {
    const short = laidChain(4, 'LR');
    expect(wrapToScreen(short, 'LR').elements).toBe(short);
    const laned = laidChain(16, 'LR').concat({
      id: 'lane',
      type: 'shape',
      shape: 'lane',
      x: 0,
      y: 0,
      width: 100,
      height: 100,
    } as Element);
    expect(wrapToScreen(laned, 'LR').elements).toBe(laned);
    expect(wrapToScreen([], 'LR').elements).toEqual([]);
  });

  it('folds a chain of groups between groups, each group whole, and returns clear of other groups', () => {
    const members = (g: number) => Array.from({ length: 4 }, (_, i) => `s${g * 4 + i}`);
    const grouped = layoutClusteredGraph(
      { ...chain(16), clusters: [0, 1, 2, 3].map((g) => ({ id: `g${g}`, members: members(g) })) },
      { direction: 'LR', look: { textSize: 'md' }, makeEdgeId: ids },
    );
    const { elements, returns, spans } = wrapToScreen(grouped, 'LR');
    expect(spans.length).toBeGreaterThan(1);
    expect(elementsFit(elements)).toBeGreaterThan(elementsFit(grouped) * 1.3);
    // Each group's members stay inside its frame: a fold never cuts a group.
    const byId = new Map(boxes(elements).map((b) => [b.id, b] as const));
    for (const g of [0, 1, 2, 3]) {
      const f = byId.get(`g${g}`)!;
      for (const m of members(g)) {
        const b = byId.get(m)!;
        expect(b.x).toBeGreaterThanOrEqual(f.x);
        expect(b.y).toBeGreaterThanOrEqual(f.y);
        expect(b.x + b.width).toBeLessThanOrEqual(f.x + f.width);
        expect(b.y + b.height).toBeLessThanOrEqual(f.y + f.height);
      }
    }
    // Each return runs from one group into the next, clear of every box it does not join, frames of its ends aside.
    expect(returns).toHaveLength(spans.length - 1);
    const routes: Routes = new Map();
    const routed = routeFoldReturns(elements, returns, routes);
    for (const r of returns) {
      const arrow = routed.find((el) => el.id === r.id) as ArrowElement;
      const pts = arrowRoutePoints(arrow, routed);
      const ends = [arrow.from, arrow.to].map((e) => (e.kind === 'pinned' ? e.elementId : ''));
      const own = (id: string) =>
        ends.includes(id) || ends.some((e) => id === `g${Math.floor(Number(e.slice(1)) / 4)}`);
      for (const b of boxes(routed).filter((b) => !own(b.id) && b.id.startsWith('s')))
        for (let i = 1; i < pts.length; i++)
          expect(segmentHitsBox(pts[i - 1]!, pts[i]!, b)).toBe(false);
    }
  });

  it('folds a short chain when a fold may hold fewer ranks', () => {
    const short = laidChain(4, 'LR');
    expect(wrapToScreen(short, 'LR').spans.length).toBeLessThanOrEqual(1);
    const { spans, elements } = wrapToScreen(short, 'LR', { minRanks: 2 });
    expect(spans).toHaveLength(2);
    expect(elementsFit(elements)).toBeGreaterThan(elementsFit(short));
  });

  it('is deterministic', () => {
    const a = wrapToScreen(laidChain(18, 'LR'), 'LR');
    const b = wrapToScreen(laidChain(18, 'LR'), 'LR');
    expect(boxes(a.elements).map((x) => [x.x, x.y])).toEqual(
      boxes(b.elements).map((x) => [x.x, x.y]),
    );
  });

  it('draws every return of a laid-out chain clear of the boxes it does not join', () => {
    const els = layoutGraph({ ...chain(16), direction: 'right' });
    const solid = boxes(els).filter((b) => b.type === 'shape' && b.id.startsWith('s'));
    expect(elementsFit(els)).toBeGreaterThan(0.55);
    for (const a of els.filter((el): el is ArrowElement => el.type === 'arrow')) {
      if (a.from.kind !== 'pinned' || a.to.kind !== 'pinned') continue;
      const ends = new Set([a.from.elementId, a.to.elementId]);
      const pts = arrowRoutePoints(a, els);
      for (let i = 0; i + 1 < pts.length; i++)
        for (const b of solid)
          if (!ends.has(b.id)) expect(segmentHitsBox(pts[i]!, pts[i + 1]!, b)).toBe(false);
    }
  });
});

describe('wrapLanes', () => {
  const lanes = (steps: number): GraphInput => ({
    style: 'lanes',
    nodes: Array.from({ length: steps }, (_, i) => ({ id: `s${i}`, label: `Step ${i}` })),
    edges: Array.from({ length: steps - 1 }, (_, i) => ({ from: `s${i}`, to: `s${i + 1}` })),
    groups: [
      {
        id: 'a',
        label: 'Customer',
        members: Array.from({ length: steps }, (_, i) => `s${i}`).filter((_, i) => i % 2 === 0),
      },
      {
        id: 'b',
        label: 'Support',
        members: Array.from({ length: steps }, (_, i) => `s${i}`).filter((_, i) => i % 2 === 1),
      },
    ],
  });
  const laneIds = (els: readonly Element[]) =>
    boxes(els)
      .filter((b) => b.type === 'shape' && b.shape === 'lane')
      .map((b) => b.id)
      .sort();

  it('folds a long run of lanes into bands, each carrying the lanes again', () => {
    const g = lanes(16);
    const laid = layoutLanes(
      { nodes: g.nodes, edges: g.edges, clusters: g.groups as never },
      { look: { textSize: 'md' }, makeEdgeId: ids },
    );
    const { elements, returns } = wrapLanes(laid);
    expect(returns.length).toBeGreaterThan(0);
    expect(laneIds(elements)).toEqual(expect.arrayContaining(['a', 'b', 'a-2', 'b-2']));
    expect(elementsFit(elements)).toBeGreaterThan(elementsFit(laid));
  });

  it('leaves out of a band each lane with no step in it, the lanes below moving up', () => {
    // Customer's steps all early, Support's all late: folded into three bands, the first holds Customer only, the
    // last Support only.
    const g: GraphInput = {
      ...lanes(16),
      groups: [
        { id: 'a', label: 'Customer', members: Array.from({ length: 8 }, (_, i) => `s${i}`) },
        { id: 'b', label: 'Support', members: Array.from({ length: 8 }, (_, i) => `s${i + 8}`) },
      ],
    };
    const laid = layoutLanes(
      { nodes: g.nodes, edges: g.edges, clusters: g.groups as never },
      { look: { textSize: 'md' }, makeEdgeId: ids },
    );
    const { elements } = wrapLanes(laid);
    const lanesOut = boxes(elements).filter((b) => b.type === 'shape' && b.shape === 'lane');
    const steps = boxes(elements).filter((b) => !lanesOut.includes(b));
    expect(lanesOut.map((l) => l.id)).toEqual(['a', 'a-2', 'b', 'b-3']);
    for (const lane of lanesOut)
      expect(
        steps.some(
          (st) => st.y + st.height / 2 > lane.y && st.y + st.height / 2 < lane.y + lane.height,
        ),
      ).toBe(true);
    // Every step still sits in a lane.
    for (const st of steps)
      expect(
        lanesOut.some((l) => st.y + st.height / 2 > l.y && st.y + st.height / 2 < l.y + l.height),
      ).toBe(true);
  });

  it("turns its returns clear of the lanes' title strip, the steps moving along to make room", () => {
    const g = lanes(16);
    const laid = layoutLanes(
      { nodes: g.nodes, edges: g.edges, clusters: g.groups as never },
      { look: { textSize: 'md' }, makeEdgeId: ids },
    );
    const { elements, returns } = wrapLanes(laid);
    const strip = Math.max(
      ...boxes(elements)
        .filter((b) => b.type === 'shape' && b.shape === 'lane')
        .map((l) => l.x + ((l as { headerSize?: number }).headerSize ?? 0)),
    );
    expect(returns.length).toBeGreaterThan(0);
    for (const r of returns) for (const c of r.corners) expect(c.x).toBeGreaterThan(strip);
  });

  it('leaves a short run of lanes in one band', () => {
    const g = lanes(4);
    const laid = layoutLanes(
      { nodes: g.nodes, edges: g.edges, clusters: g.groups as never },
      { look: { textSize: 'md' }, makeEdgeId: ids },
    );
    const { elements, returns } = wrapLanes(laid);
    expect(returns).toEqual([]);
    expect(laneIds(elements)).toEqual(['a', 'b']);
  });
});
