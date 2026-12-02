import { describe, expect, it } from 'vitest';
import type { GraphInput } from '@livediagram/document';
import { cpuBudgetMs, cpuLeastMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { lintGraph } from './lint';
import { crossingsOf, tangleOf, untangleGraph } from './untangle';
import { shopArchitecture } from './fixtures/shop-architecture';

// Untangling a graph (docs/specs/024-agents/diagram-lint.md "Where it runs").
const quiet = { log: () => {} };

// 20 grouped steps wired across their groups, drawn down the page with curved lines as a caller set them: angled lines
// across the page tangle about half as much. The layout picks its own direction by drawn crossings and prices each
// crossing, so a tidy's variants only pay off over choices the caller made.
function tangled(): GraphInput {
  return {
    nodes: Array.from({ length: 20 }, (_, i) => ({
      id: `n${i}`,
      label: `Step ${i}`,
      group: `g${i % 5}`,
    })),
    edges: Array.from({ length: 30 }, (_, i) => ({
      from: `n${i % 20}`,
      to: `n${(i * 9 + 3) % 20}`,
    })).filter((e) => e.from !== e.to),
    groups: Array.from({ length: 5 }, (_, i) => ({ id: `g${i}`, label: `Group ${i}` })),
    direction: 'down',
    lines: 'curved',
  };
}

describe('untangleGraph', () => {
  it('keeps the direction and line style that clearly tangle less, even over the source’s own', () => {
    const before = lintGraph(tangled(), quiet).report;
    const untangled = untangleGraph(tangled(), quiet)!;
    expect(untangled).not.toBeNull();
    expect(untangled.before.tangle).toBe(tangleOf(before));
    expect(untangled.after.tangle).toBeLessThanOrEqual(untangled.before.tangle * 0.8);
    expect(untangled.before.tangle - untangled.after.tangle).toBeGreaterThanOrEqual(2);
    expect([untangled.input.direction, untangled.lines]).not.toEqual(['down', 'curved']);
    expect(untangled.input.lines).toBe(untangled.lines);
    expect(tangleOf(lintGraph(untangled.input, quiet).report)).toBe(untangled.after.tangle);
  });

  it('does nothing for a graph with no tangle, or for a layout that sets its own shape', () => {
    const calm: GraphInput = {
      nodes: [
        { id: 'a', label: 'A' },
        { id: 'b', label: 'B' },
      ],
      edges: [{ from: 'a', to: 'b' }],
    };
    expect(untangleGraph(calm, quiet)).toBeNull();
    for (const style of ['mindmap', 'cycle', 'lanes', 'c4', 'storm'] as const)
      expect(untangleGraph({ ...tangled(), style }, quiet)).toBeNull();
  });

  it('takes the source’s own lint when given, and lays out nothing more for a calm one', () => {
    const calm: GraphInput = {
      nodes: [
        { id: 'a', label: 'A' },
        { id: 'b', label: 'B' },
      ],
      edges: [{ from: 'a', to: 'b' }],
    };
    const base = lintGraph(calm, quiet).report;
    expect(untangleGraph(calm, { ...quiet, base })).toBeNull();
    const report = lintGraph(tangled(), quiet).report;
    expect(untangleGraph(tangled(), { ...quiet, base: report })?.before.tangle).toBe(
      tangleOf(report),
    );
  });

  it('logs one line with its counts', () => {
    const lines: string[] = [];
    untangleGraph(tangled(), { log: (event) => lines.push(event) });
    expect(lines).toEqual(['[lint] untangle']);
  });

  // The cost a tidy pays: one layout and lint more for a calm graph, six at most for a tangled one.
  // A 60-node, 100-edge, 12-group system measured about 140 ms for every variant on a laptop core.
  it('untangles a 60-node, 100-edge, 12-group graph within budget', () => {
    const nodes = Array.from({ length: 60 }, (_, i) => ({
      id: `n${i}`,
      label: `Service ${i}`,
      group: `g${i % 12}`,
    }));
    const edges = Array.from({ length: 100 }, (_, i) => ({
      from: `n${i % 60}`,
      to: `n${(i * 17 + 7) % 60}`,
    })).filter((e) => e.from !== e.to);
    const groups = Array.from({ length: 12 }, (_, i) => ({ id: `g${i}`, label: `Group ${i}` }));
    const graph: GraphInput = { nodes, edges, groups };
    expect(cpuLeastMsOf(() => untangleGraph(graph, quiet), 2)).toBeLessThan(cpuBudgetMs(1500));
  });

  it('untangles the research shop architecture or leaves it as drawn', () => {
    const shop = shopArchitecture();
    const result = untangleGraph(shop, quiet);
    if (result) expect(result.after.tangle).toBeLessThan(result.before.tangle);
  });
});

describe('the tangle counts', () => {
  const report = (measures: Record<string, number>) =>
    ({ measures: { behind: 0, ...measures }, counts: { error: 0 } }) as never;
  it('count a report with no crossings or overlaps measured as none', () => {
    expect(crossingsOf(report({}))).toBe(0);
    expect(tangleOf(report({ behind: 2 }))).toBe(2);
    expect(tangleOf(report({ crossings: 3, edgeOverlaps: 1 }))).toBe(4);
  });
  it('log through the console when no logger is given', () => {
    expect(untangleGraph({ nodes: [{ id: 'a' }], edges: [] })).toBeNull();
  });
});
