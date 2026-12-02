import { describe, expect, it } from 'vitest';
import type { GraphInput } from '@livediagram/document';
import { cpuBudgetMs, cpuLeastMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { lintGraph } from './lint';
import { tangleOf, untangleGraph } from './untangle';
import { shopArchitecture } from './fixtures/shop-architecture';

// Untangling a graph (docs/specs/024-agents/diagram-lint.md "Where it runs").
const quiet = { log: () => {} };

// An AWS-like system whose default layout crosses well past the limit.
function aws(): GraphInput {
  const n = (id: string, extra: Record<string, unknown> = {}) => ({ id, label: id, ...extra });
  return {
    nodes: [
      n('users'),
      n('cdn'),
      n('alb'),
      n('app1', { group: 'vpc' }),
      n('app2', { group: 'vpc' }),
      n('worker', { group: 'vpc' }),
      n('rds', { shape: 'cylinder', group: 'data' }),
      n('redis', { shape: 'cylinder', group: 'data' }),
      n('s3', { shape: 'cylinder' }),
      n('sqs'),
    ],
    edges: [
      ['users', 'cdn'],
      ['cdn', 'alb'],
      ['alb', 'app1'],
      ['alb', 'app2'],
      ['app1', 'rds'],
      ['app2', 'rds'],
      ['app1', 'redis'],
      ['app2', 'redis'],
      ['app1', 'sqs'],
      ['sqs', 'worker'],
      ['worker', 'rds'],
      ['worker', 's3'],
      ['app2', 's3'],
    ].map(([from, to]) => ({ from: from!, to: to! })),
    groups: [
      { id: 'vpc', label: 'VPC' },
      { id: 'data', label: 'Data' },
    ],
  };
}

describe('untangleGraph', () => {
  it('keeps a variant that clearly crosses less, setting only what the source left unset', () => {
    const before = lintGraph(aws(), quiet).report;
    expect(before.findings.some((f) => f.code === 'edge-crossings')).toBe(true);
    const untangled = untangleGraph(aws(), quiet)!;
    expect(untangled).not.toBeNull();
    expect(untangled.before.tangle).toBe(tangleOf(before));
    expect(untangled.after.tangle).toBeLessThanOrEqual(untangled.before.tangle * 0.8);
    expect(untangled.before.tangle - untangled.after.tangle).toBeGreaterThanOrEqual(2);
    expect(untangled.input).toMatchObject({
      direction: untangled.direction,
      lines: untangled.lines,
    });
    expect(tangleOf(lintGraph(untangled.input, quiet).report)).toBe(untangled.after.tangle);
  });

  it('leaves a direction and line style the source set, unless asked to tidy', () => {
    const set = { ...aws(), direction: 'down' as const, lines: 'angled' as const };
    const kept = untangleGraph(set, quiet);
    if (kept) expect(kept.input).toMatchObject({ direction: 'down', lines: 'angled' });
    expect(untangleGraph({ ...set, lines: 'angled' }, quiet)?.direction ?? 'down').toBe('down');
    const tidied = untangleGraph(set, { ...quiet, all: true });
    expect(tidied).not.toBeNull();
    expect([tidied!.direction, tidied!.lines]).not.toEqual(['down', 'angled']);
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
      expect(untangleGraph({ ...aws(), style }, { ...quiet, all: true })).toBeNull();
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
    const tangled = lintGraph(aws(), quiet).report;
    expect(untangleGraph(aws(), { ...quiet, base: tangled })?.before.tangle).toBe(
      tangleOf(tangled),
    );
  });

  it('logs one line with its counts', () => {
    const lines: string[] = [];
    untangleGraph(aws(), { log: (event) => lines.push(event) });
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
