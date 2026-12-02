import { describe, expect, it } from 'vitest';
import type { GraphInput } from '@livediagram/document';
import { cpuBudgetMs, cpuLeastMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { lintGraph } from './lint';
import { tangleOf, untangleGraph } from './untangle';
import { shopArchitecture } from './fixtures/shop-architecture';

// Untangling a graph (docs/specs/024-agents/diagram-lint.md "Where it runs").
const quiet = { log: () => {} };

// 24 grouped services wired across their groups: angled lines (a flow's own) run behind boxes and cross well past
// the limit in either direction; straight ones do not. The layout picks its own direction by drawn crossings, so a
// line style is what an untangle still has to offer.
function tangled(): GraphInput {
  return {
    nodes: Array.from({ length: 24 }, (_, i) => ({
      id: `n${i}`,
      label: `Step ${i}`,
      group: `g${i % 6}`,
    })),
    edges: Array.from({ length: 40 }, (_, i) => ({
      from: `n${i % 24}`,
      to: `n${(i * 17 + 3) % 24}`,
    })).filter((e) => e.from !== e.to),
    groups: Array.from({ length: 6 }, (_, i) => ({ id: `g${i}`, label: `Group ${i}` })),
  };
}

describe('untangleGraph', () => {
  it('keeps a line style that clearly tangles less, leaving the direction to the layout', () => {
    const before = lintGraph(tangled(), quiet).report;
    expect(before.findings.some((f) => f.code === 'edge-crossings')).toBe(true);
    const untangled = untangleGraph(tangled(), quiet)!;
    expect(untangled).not.toBeNull();
    expect(untangled.before.tangle).toBe(tangleOf(before));
    expect(untangled.after.tangle).toBeLessThanOrEqual(untangled.before.tangle * 0.8);
    expect(untangled.before.tangle - untangled.after.tangle).toBeGreaterThanOrEqual(2);
    expect(untangled.direction).toBeUndefined();
    expect(untangled.input.direction).toBeUndefined();
    expect(untangled.input.lines).toBe(untangled.lines);
    expect(untangled.lines).not.toBe('angled');
    expect(tangleOf(lintGraph(untangled.input, quiet).report)).toBe(untangled.after.tangle);
  });

  it('keeps a direction and line style the source set, unless asked to tidy', () => {
    const down = untangleGraph({ ...tangled(), direction: 'down' }, quiet)!;
    expect(down.input.direction).toBe('down');
    expect(down.direction).toBeUndefined();
    // Lines set and no tidy: nothing to vary, and nothing laid out.
    const set = { ...tangled(), direction: 'down' as const, lines: 'angled' as const };
    expect(untangleGraph(set, quiet)).toBeNull();
    const tidied = untangleGraph(set, { ...quiet, all: true })!;
    expect(tidied).not.toBeNull();
    expect([tidied.input.direction, tidied.lines]).not.toEqual(['down', 'angled']);
  });

  it('does nothing within the crossing limit, or for a layout that sets its own shape', () => {
    const calm: GraphInput = {
      nodes: [
        { id: 'a', label: 'A' },
        { id: 'b', label: 'B' },
      ],
      edges: [{ from: 'a', to: 'b' }],
    };
    expect(untangleGraph(calm, quiet)).toBeNull();
    expect(untangleGraph(calm, { ...quiet, all: true })).toBeNull();
    for (const style of ['mindmap', 'cycle', 'lanes', 'c4', 'storm'] as const)
      expect(untangleGraph({ ...tangled(), style }, { ...quiet, all: true })).toBeNull();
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

  // The cost a create or update pays: one layout and lint more for a calm graph, seven at most for a tangled one.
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
    expect(cpuLeastMsOf(() => untangleGraph(graph, { ...quiet, all: true }), 2)).toBeLessThan(
      cpuBudgetMs(1500),
    );
  });

  it('untangles the research shop architecture or leaves it as drawn', () => {
    const shop = shopArchitecture();
    const result = untangleGraph(shop, quiet);
    if (result) expect(result.after.tangle).toBeLessThan(result.before.tangle);
  });
});
