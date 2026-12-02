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
  it('is the zoom the tighter side allows', () => {
    expect(screenFit({ width: 2800, height: 100 })).toBeCloseTo(0.5);
    expect(screenFit({ width: 100, height: 1432 })).toBeCloseTo(0.5);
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

  it('leaves a short chain, and a layout with frames, as they are', () => {
    const short = laidChain(4, 'LR');
    expect(wrapToScreen(short, 'LR').elements).toBe(short);
    const grouped = layoutClusteredGraph(
      { ...chain(16), clusters: [{ id: 'g', members: ['s0', 's1'] }] },
      { direction: 'LR', look: { textSize: 'md' }, makeEdgeId: ids },
    );
    expect(wrapToScreen(grouped, 'LR').returns).toEqual([]);
    expect(wrapToScreen([], 'LR').elements).toEqual([]);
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
