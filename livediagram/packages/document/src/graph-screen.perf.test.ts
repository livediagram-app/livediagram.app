import { describe, expect, it } from 'vitest';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { layoutGraph, type GraphInput } from './graph-input';

// docs/specs/015-api/mcp-server.md §4.7 "Long flows wrap to the screen" and "Systems sit in tiers": a graph that is
// not a flowchart is laid out down, across and (a system) in tiers, and those near the best drawn in full to count
// their crossings; a flow is folded where that fits the screen better. Measured 2026-12-02, fastest of three warm
// passes: a 60-node, 100-edge system in 12 groups in 100 ms (36 ms laid out one way only), the same without groups in
// 62 ms, a 150-node, 250-edge system (past the tiers' 80 nodes) in 47 ms, and a 120-step chain folded in 16 ms.
// Before the arrangement search was bounded (ARRANGE_MAX_TRIES) and the tiers capped at 80 nodes, the 150-node
// system took 631 ms. Once the router priced crossings (ROUTER_CROSS_COST) and loops were routed twice, the grouped
// system took 349 ms and the ungrouped 213 ms; with the router cut short at the best route so far (its ceiling) and
// only the best flow drawn beside the tiers: 165 ms and 115 ms, the 150-node system 34 ms, the chain 7 ms.

function system(nodes: number, edges: number, groups: number, queue = 'hexagon'): GraphInput {
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const shapes = ['cylinder', 'cloud', queue, undefined, undefined];
  const graph: GraphInput = {
    title: 'Worst case system',
    nodes: Array.from({ length: nodes }, (_, i) => ({
      id: `n${i}`,
      label: i % 7 === 3 ? `Topic ${i}` : `Service number ${i}`,
      ...(shapes[i % 5] ? { shape: shapes[i % 5] } : {}),
    })),
    edges: [],
    ...(groups
      ? {
          groups: Array.from({ length: groups }, (_, g) => ({
            id: `g${g}`,
            label: `Group ${g}`,
            members: Array.from({ length: nodes }, (_, i) => `n${i}`).filter(
              (_, i) => i % groups === g,
            ),
          })),
        }
      : {}),
  };
  for (let i = 1; i < nodes; i++)
    graph.edges.push({ from: `n${Math.floor(rnd() * i)}`, to: `n${i}` });
  while (graph.edges.length < edges)
    graph.edges.push({
      from: `n${Math.floor(rnd() * nodes)}`,
      to: `n${Math.floor(rnd() * nodes)}`,
    });
  return graph;
}

const chain = (steps: number): GraphInput => ({
  nodes: Array.from({ length: steps }, (_, i) => ({ id: `s${i}`, label: `Step ${i}` })),
  edges: Array.from({ length: steps - 1 }, (_, i) => ({ from: `s${i}`, to: `s${i + 1}` })),
});

const fastest = (graph: GraphInput) => {
  for (let pass = 0; pass < 2; pass++) layoutGraph(graph);
  return Math.min(...[0, 1, 2].map(() => cpuMsOf(() => layoutGraph(graph))));
};

describe('screen fit and tiers cost', () => {
  it('lays out a 60-node, 100-edge system in 12 groups, and without groups, in under 400 ms of CPU', () => {
    expect(fastest(system(60, 100, 12))).toBeLessThan(cpuBudgetMs(400));
    expect(fastest(system(60, 100, 0))).toBeLessThan(cpuBudgetMs(400));
  }, 60_000);

  // A system of up to 32 nodes is drawn more ways (each group folded, four tiers options, every crossing line tried
  // round): before the router priced each step once and kept its heap flat, and a tangle drew only its best tiers,
  // these took 537, 432 and 652 ms; then 141, 112 and 348 ms (2026-12-02, wall time on a loaded machine). The 20-node
  // one crept back to 394-413 ms of CPU under load; with the router's inner step allocating nothing and a tiers
  // option that could not win left undrawn: 156, 111 and 327 ms.
  it.each([
    [30, 45, 2],
    [32, 60, 3],
    [20, 24, 2],
  ] as const)(
    'lays out a %i-node, %i-edge system in %i groups, its topics in a band, in under 400 ms of CPU',
    (n, e, g) => {
      expect(fastest(system(n, e, g, 'parallelogram'))).toBeLessThan(cpuBudgetMs(400));
    },
    60_000,
  );

  // A direction the caller gave is drawn the other way too while the graph is small (graph-turn.ts TURN_MAX_NODES):
  // two whole layouts. Measured 2026-12-02 under load: the 12-node system asked across in 344 ms against 166 ms
  // drawn only as asked; at 16 nodes the two would take 435 ms, so the limit is 12.
  it('lays out a 12-node system asked across, and drawn down too, in under 400 ms of CPU', () => {
    expect(fastest({ ...system(12, 16, 2), direction: 'right' })).toBeLessThan(cpuBudgetMs(400));
  }, 60_000);

  it('lays out a 150-node, 250-edge system all three ways in under a second of CPU', () => {
    expect(fastest(system(150, 250, 0))).toBeLessThan(cpuBudgetMs(1000));
  }, 60_000);

  it('folds a 120-step chain in under 250 ms of CPU', () => {
    expect(fastest(chain(120))).toBeLessThan(cpuBudgetMs(250));
  }, 60_000);
});
