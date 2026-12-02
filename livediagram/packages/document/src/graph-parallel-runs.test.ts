import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { arrowRoutePoints } from '@liveworkspace/element-model/arrow-label-layout';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { graphFromMermaid, layoutGraph, type GraphInput } from './graph-input';
import { partParallelRuns } from './graph-parallel-runs';
import type { ArrowElement, Element } from './index';

// docs/specs/015-api/mcp-server.md §4.7 "The graph look": lines kept clearly apart. Real inputs: run 07's shop ER
// ("writes" and "receives" rode 14 px apart into REVIEWS) and run 20's SaaS tiers (two trunks 17 px apart into Object
// Storage).
const fixture = (name: string) =>
  readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8');
const arrows = (els: Element[]) => els.filter((e): e is ArrowElement => e.type === 'arrow');
const into = (els: Element[], id: string) =>
  arrows(els).filter((a) => a.to.kind === 'pinned' && a.to.elementId === id);

// The longest stretch any two lines lie 1 to 27 px apart, parallel; lines leaving one box together (a fork, spread over
// its side on purpose) aside.
function closestRide(els: Element[]): number {
  const segs = arrows(els).flatMap((a) => {
    const p = arrowRoutePoints(a, els);
    const src = a.from.kind === 'pinned' ? a.from.elementId : a.id;
    return p.slice(1).map((q, i) => ({ id: a.id, src, a: p[i]!, b: q }));
  });
  let worst = 0;
  for (const s of segs)
    for (const t of segs) {
      if (s.id >= t.id || s.src === t.src) continue;
      const sv = Math.abs(s.a.x - s.b.x) < 0.5;
      const tv = Math.abs(t.a.x - t.b.x) < 0.5;
      if (sv !== tv) continue;
      if (!sv && (Math.abs(s.a.y - s.b.y) > 0.5 || Math.abs(t.a.y - t.b.y) > 0.5)) continue;
      const gap = sv ? Math.abs(s.a.x - t.a.x) : Math.abs(s.a.y - t.a.y);
      if (gap < 1 || gap >= 28) continue;
      const [k] = sv ? ['y' as const] : ['x' as const];
      const lo = Math.max(Math.min(s.a[k], s.b[k]), Math.min(t.a[k], t.b[k]));
      const hi = Math.min(Math.max(s.a[k], s.b[k]), Math.max(t.a[k], t.b[k]));
      worst = Math.max(worst, hi - lo);
    }
  return worst;
}

describe('lines kept clearly apart', () => {
  it('spreads two labelled lines into one table top over its side', () => {
    const er = graphFromMermaid(fixture('er-shop-run07.mmd'));
    if (!er.ok) throw new Error(er.error);
    const els = layoutGraph(er.graph);
    const ends = into(els, 'REVIEWS').map((a) => {
      const p = arrowRoutePoints(a, els);
      return p[p.length - 1]!;
    });
    expect(ends).toHaveLength(2);
    expect(Math.abs(ends[0]!.x - ends[1]!.x)).toBeGreaterThanOrEqual(40);
    const anchors = into(els, 'REVIEWS').map((a) => (a.to.kind === 'pinned' ? a.to.anchor : ''));
    expect(anchors.sort()).toEqual(['nne', 'nnw']);
  });

  it('parts trunks a few px apart down one channel', () => {
    const els = layoutGraph(JSON.parse(fixture('saas-run20.json')) as GraphInput);
    expect(closestRide(els)).toBeLessThan(40);
    expect(into(els, 's3')).toHaveLength(2);
  });

  it('leaves lines already apart as they were', () => {
    const els = layoutGraph({
      nodes: [
        { id: 'a', label: 'A' },
        { id: 'b', label: 'B' },
      ],
      edges: [{ from: 'a', to: 'b', label: 'go' }],
    });
    expect(partParallelRuns(els)).toEqual(els);
  });

  it('runs within budget on 60 nodes and 100 edges', () => {
    const nodes = Array.from({ length: 60 }, (_, i) => ({ id: `n${i}`, label: `Service ${i}` }));
    const edges = Array.from({ length: 100 }, (_, i) => ({
      from: `n${i % 60}`,
      to: `n${(i * 7 + 3) % 60}`,
      label: 'calls',
    })).filter((e) => e.from !== e.to);
    const els = layoutGraph({ nodes, edges });
    const ms = cpuMsOf(() => partParallelRuns(els));
    expect(ms).toBeLessThan(cpuBudgetMs(1500));
  });
});
