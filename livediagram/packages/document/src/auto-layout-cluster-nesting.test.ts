import { describe, expect, it } from 'vitest';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { clusterParents, layoutNestedGraph } from './auto-layout-cluster-nesting';
import { FRAME_PAD } from './auto-layout-clusters';
import { layoutGraph, type GraphInput } from './graph-input';
import { isBoxed, type BoxedElement, type Element } from './index';

// docs/specs/015-api/mcp-server.md §4.7 `groups`: groups nest, each frame wholly inside its parent's, below its heading.

const boxed = (els: Element[]) => new Map(els.filter(isBoxed).map((b) => [b.id, b] as const));
const holds = (outer: BoxedElement, inner: BoxedElement, pad = 0) =>
  inner.x >= outer.x + pad - 0.5 &&
  inner.y >= outer.y + pad - 0.5 &&
  inner.x + inner.width <= outer.x + outer.width - pad + 0.5 &&
  inner.y + inner.height <= outer.y + outer.height - pad + 0.5;

// The prompt that was refused: a VPC with public and private subnets across two availability zones.
const vpc: GraphInput = {
  nodes: [
    { id: 'users', label: 'Users', shape: 'actor' },
    { id: 'igw', label: 'Internet gateway', group: 'vpc' },
    { id: 'alb', label: 'Load balancer', group: 'pub_a' },
    { id: 'nat_a', label: 'NAT gateway', group: 'pub_a' },
    { id: 'app_a', label: 'App server', group: 'priv_a' },
    { id: 'db_a', label: 'RDS primary', shape: 'cylinder', group: 'priv_a' },
    { id: 'nat_b', label: 'NAT gateway', group: 'pub_b' },
    { id: 'app_b', label: 'App server', group: 'priv_b' },
    { id: 'db_b', label: 'RDS standby', shape: 'cylinder', group: 'priv_b' },
  ],
  groups: [
    { id: 'vpc', label: 'VPC', members: ['az_a', 'az_b'] },
    { id: 'az_a', label: 'Availability zone a', members: ['pub_a', 'priv_a'] },
    // A group may name its parent itself, as a node does.
    { id: 'az_b', label: 'Availability zone b', group: 'vpc' },
    { id: 'pub_a', label: 'Public subnet' },
    { id: 'priv_a', label: 'Private subnet' },
    { id: 'pub_b', label: 'Public subnet', group: 'az_b' },
    { id: 'priv_b', label: 'Private subnet', group: 'az_b' },
  ],
  edges: [
    { from: 'users', to: 'igw', label: 'HTTPS' },
    { from: 'igw', to: 'alb' },
    { from: 'alb', to: 'app_a' },
    { from: 'alb', to: 'app_b' },
    { from: 'app_a', to: 'db_a', label: 'SQL' },
    { from: 'db_a', to: 'db_b', label: 'Replication', line: 'dashed' },
    { from: 'app_a', to: 'nat_a' },
    { from: 'app_b', to: 'nat_b' },
    { from: 'users', to: 'az_b' },
  ],
};

describe('nested groups', () => {
  it('draws each group as a frame wholly inside its parent, clear of the parent heading band', () => {
    for (const direction of ['down', 'right'] as const) {
      const els = layoutGraph({ ...vpc, direction });
      const b = boxed(els);
      const inside: [string, string][] = [
        ['vpc', 'az_a'],
        ['vpc', 'az_b'],
        ['az_a', 'pub_a'],
        ['az_a', 'priv_a'],
        ['az_b', 'pub_b'],
        ['az_b', 'priv_b'],
        ['pub_a', 'alb'],
        ['priv_b', 'db_b'],
        ['vpc', 'igw'],
      ];
      for (const [outer, inner] of inside) {
        expect(b.get(outer), outer).toMatchObject({ shape: 'frame' });
        expect(holds(b.get(outer)!, b.get(inner)!, FRAME_PAD), `${inner} in ${outer}`).toBe(true);
        // Below the parent's heading band, so the parent's title stays visible.
        expect(
          b.get(inner)!.y - b.get(outer)!.y,
          `${inner} under ${outer}'s heading`,
        ).toBeGreaterThanOrEqual(48);
      }
      // The actor is in no group.
      expect(holds(b.get('vpc')!, b.get('users')!)).toBe(false);
    }
  });

  it('paints an outer frame before the frames it holds, and frames before nodes', () => {
    const ids = layoutGraph(vpc)
      .filter(isBoxed)
      .map((b) => b.id);
    expect(ids.indexOf('vpc')).toBeLessThan(ids.indexOf('az_a'));
    expect(ids.indexOf('az_a')).toBeLessThan(ids.indexOf('pub_a'));
    expect(ids.indexOf('priv_b')).toBeLessThan(ids.indexOf('alb'));
  });

  it('draws every edge, between levels and to a nested group, pinned to its own ends', () => {
    const arrows = layoutGraph(vpc).filter((e) => e.type === 'arrow');
    const ends = arrows.map((a) =>
      a.type === 'arrow' && a.from.kind === 'pinned' && a.to.kind === 'pinned'
        ? `${a.from.elementId}>${a.to.elementId}`
        : '',
    );
    for (const e of vpc.edges) expect(ends).toContain(`${e.from}>${e.to}`);
    expect(arrows).toHaveLength(vpc.edges.length);
  });

  it('is the one-level layout when no group nests', () => {
    const flat: GraphInput = {
      nodes: [
        { id: 'a', label: 'A', group: 'g' },
        { id: 'b', label: 'B', group: 'g' },
        { id: 'c', label: 'C' },
      ],
      edges: [
        { from: 'a', to: 'b' },
        { from: 'b', to: 'c' },
      ],
    };
    let n = 0;
    const once = layoutGraph(flat, { makeEdgeId: () => `e${n++}` });
    expect(boxed(once).get('g')).toMatchObject({ shape: 'frame' });
    expect(holds(boxed(once).get('g')!, boxed(once).get('a')!)).toBe(true);
  });

  it('reads parents from members, leaving out a link that would close a loop', () => {
    const parents = clusterParents([
      { id: 'a', members: ['b'] },
      { id: 'b', members: ['c', 'a'] },
      { id: 'c', members: ['x'] },
    ]);
    expect([...parents]).toEqual([
      ['b', 'a'],
      ['c', 'b'],
    ]);
    // A loop never recurses forever: the layout still places every node.
    const els = layoutNestedGraph({
      nodes: [{ id: 'x' }, { id: 'y' }],
      edges: [{ from: 'x', to: 'y' }],
      clusters: [
        { id: 'a', members: ['b', 'y'] },
        { id: 'b', members: ['a', 'x'] },
      ],
    });
    expect(els.filter(isBoxed).map((b) => b.id)).toEqual(expect.arrayContaining(['x', 'y']));
  });

  it('nests three deep, a group left empty drawing nothing', () => {
    const els = layoutNestedGraph({
      nodes: [
        { id: 'x', label: 'X' },
        { id: 'y', label: 'Y' },
      ],
      edges: [{ from: 'x', to: 'y' }],
      clusters: [
        { id: 'a', members: ['b', 'empty'] },
        { id: 'b', members: ['c'] },
        { id: 'c', members: ['x'] },
        { id: 'empty', members: [] },
      ],
    });
    const b = boxed(els);
    expect(holds(b.get('a')!, b.get('b')!, FRAME_PAD)).toBe(true);
    expect(holds(b.get('b')!, b.get('c')!, FRAME_PAD)).toBe(true);
    expect(holds(b.get('c')!, b.get('x')!, FRAME_PAD)).toBe(true);
    expect(b.has('empty')).toBe(false);
  });

  // Layout runs on every create and update (the Worker's CPU budget): a worst-case nested graph stays bounded.
  it('lays out 60 nodes, 100 edges and 12 nested groups within budget', () => {
    const groups = Array.from({ length: 12 }, (_, i) => ({
      id: `g${i}`,
      label: `Group ${i}`,
      // Three trees of four: g0 > g1 > g2 > g3 would be four deep, so each tree is a root with a chain of two and a
      // leaf beside them.
      ...(i % 4 === 1 ? { group: `g${i - 1}` } : {}),
      ...(i % 4 === 2 ? { group: `g${i - 1}` } : {}),
      ...(i % 4 === 3 ? { group: `g${i - 3}` } : {}),
    }));
    const nodes = Array.from({ length: 60 }, (_, i) => ({
      id: `n${i}`,
      label: `Service ${i}`,
      group: `g${i % 12}`,
    }));
    const edges = Array.from({ length: 100 }, (_, i) => ({
      from: `n${i % 60}`,
      to: `n${(i * 7 + 3) % 60}`,
    })).filter((e) => e.from !== e.to);
    const graph: GraphInput = { nodes, edges, groups };
    let els: Element[] = [];
    const ms = cpuMsOf(() => {
      els = layoutGraph(graph);
    });
    const b = boxed(els);
    for (const g of groups)
      if ('group' in g && g.group)
        expect(holds(b.get(g.group)!, b.get(g.id)!, FRAME_PAD)).toBe(true);
    expect(ms).toBeLessThan(cpuBudgetMs(3000));
  });
});
