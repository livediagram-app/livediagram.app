import { describe, expect, it } from 'vitest';
import { drawnScore } from './graph-crossings';
import { samePlaces } from './graph-input';
import { tierOptions } from './graph-tiers';
import { arrangements, keepBest } from './graph-tiers-arrange';
import { blockPlacer } from './graph-tiers-blocks';
import { besideUsers, oneGroup, splitWideRows, type Row } from './graph-tiers-order';
import { placer } from './graph-tiers-place';
import { tierRoles } from './graph-tiers-roles';
import { graphToElements } from './graph-authoring';
import { isBoxed, type BoxedElement, type Element } from './index';

// docs/specs/015-api/mcp-server.md §4.7 "Systems sit in tiers": a group's tier in rows of its own, a band of topics
// between two rows of services, outside systems beside their one user, and the choice weighed for legibility.

const n = (id: string, label: string, shape?: string) => ({
  id,
  label,
  ...(shape ? { shape } : {}),
});
const lines = (pairs: string[][]) => pairs.map(([from, to]) => ({ from: from!, to: to! }));
let k = 0;
const ids = () => `b${++k}`;
const box = (els: readonly Element[], id: string) => els.find((e) => e.id === id) as BoxedElement;
const midX = (b: BoxedElement) => b.x + b.width / 2;
const bottom = (b: BoxedElement) => b.y + b.height;

describe('tier roles', () => {
  it('reads a parallelogram as a queue, whatever its label', () => {
    const roles = tierRoles(
      [n('t', 'orders', 'parallelogram'), n('s', 'Order service')],
      lines([['s', 't']]),
      () => undefined,
    );
    expect(roles.get('t')).toBe('queue');
  });
});

describe('besideUsers', () => {
  const rows: Row[] = [{ ids: ['a', 'b'] }, { ids: ['x', 'y'] }];
  const near = new Map([
    ['a', ['x']],
    ['b', ['y']],
    ['x', ['a']],
    ['y', ['b', 'a']],
  ]);
  const outside = (id: string) => id === 'x' || id === 'y';

  it('moves a node with one user into its row, just after it', () => {
    expect(besideUsers(rows, near, new Map(), outside)).toEqual([
      { ids: ['a', 'x', 'b'] },
      { ids: ['y'] },
    ]);
  });

  it('leaves a node with a grouped user, or no node that stands, where it is', () => {
    expect(besideUsers(rows, near, new Map([['a', 'g']]), outside)).toBeNull();
    expect(besideUsers(rows, near, new Map(), () => false)).toBeNull();
    // Never into a side column.
    expect(
      besideUsers([{ ids: ['a'], side: true }, { ids: ['x'] }], near, new Map(), outside),
    ).toBeNull();
  });
});

describe('splitWideRows by callers', () => {
  const svc = ['s0', 's1', 's2', 's3', 's4', 's5'];
  const rowKey = new Map<string, string>([
    ...svc.map((s) => [s, 'service'] as const),
    ['d1', 'service:store'],
    ['d4', 'service:store'],
  ]);
  const owners = new Map([
    ['d1', ['s1']],
    ['d4', ['s4']],
  ]);

  it('puts the services the rows above call first, the rest after, each with its stores', () => {
    const rows: Row[] = [{ ids: [...svc] }, { ids: ['d1', 'd4'] }];
    splitWideRows(rows, rowKey, owners, 3, new Map(), new Set(['s1', 's3']));
    expect(rows.map((r) => r.ids)).toEqual([
      ['s1', 's3'],
      ['d1'],
      ['s0', 's2', 's4', 's5'],
      ['d4'],
    ]);
  });

  it('splits a row all in one group by its callers too, its stores after it', () => {
    // Run 19's Core Services: the services the gateway calls over the ones they call.
    const rows: Row[] = [{ ids: [...svc] }, { ids: ['d1', 'd4'] }];
    const grouped = new Map(svc.map((s) => [s, 'g'] as const));
    splitWideRows(rows, rowKey, owners, 3, grouped, new Set(['s1']));
    expect(rows.map((r) => r.ids)).toEqual([['s1'], ['s0', 's2', 's3', 's4', 's5'], ['d1', 'd4']]);
  });

  it('splits evenly where the services sit in more than one group', () => {
    const rows: Row[] = [{ ids: [...svc] }, { ids: ['d1', 'd4'] }];
    const grouped = new Map(svc.map((s, i) => [s, i < 3 ? 'a' : 'b'] as const));
    splitWideRows(rows, rowKey, owners, 3, grouped, new Set(['s1']));
    expect(rows.map((r) => r.ids)).toEqual([svc.slice(0, 3), svc.slice(3), ['d1', 'd4']]);
  });

  it('knows a row all in one top-level group', () => {
    expect(
      oneGroup(
        ['a', 'b'],
        new Map([
          ['a', 'g'],
          ['b', 'g/inner'],
        ]),
      ),
    ).toBe(true);
    expect(
      oneGroup(
        ['a', 'b'],
        new Map([
          ['a', 'g'],
          ['b', 'h'],
        ]),
      ),
    ).toBe(false);
    expect(oneGroup(['a', 'b'], new Map([['a', 'g']]))).toBe(false);
    expect(oneGroup([], new Map())).toBe(false);
  });

  it('gives a group sharing a row with a split group a row of its own, after the rest', () => {
    // Run 19: Core Services over two rows, ML in the second, its frame then inside theirs.
    const rows: Row[] = [{ ids: [...svc] }, { ids: ['d1', 'd4'] }];
    const grouped = new Map<string, string>([
      ...svc.slice(0, 5).map((s) => [s, 'core'] as const),
      ['s5', 'ml/inner'],
    ]);
    splitWideRows(rows, rowKey, owners, 3, grouped);
    expect(rows.map((r) => r.ids)).toEqual([
      ['s0', 's1', 's2'],
      ['s3', 's4'],
      ['s5'],
      ['d1', 'd4'],
    ]);
  });

  it('leaves the rows as split where no group spans two', () => {
    const rows: Row[] = [{ ids: [...svc] }];
    const grouped = new Map<string, string>([
      ...svc.slice(0, 3).map((s) => [s, 'a'] as const),
      ...svc.slice(3).map((s) => [s, 'b'] as const),
    ]);
    splitWideRows(rows, rowKey, owners, 3, grouped);
    expect(rows.map((r) => r.ids)).toEqual([svc.slice(0, 3), svc.slice(3)]);
  });
});

describe('a band of queues', () => {
  // Two rows of services, their stores, and the queues at the foot; each try recorded.
  const rowKey = new Map<string, string>([
    ...['a', 'b', 'c', 'd'].map((s) => [s, 'service'] as const),
    ['q1', 'queue'],
    ['q2', 'queue'],
    ['q3', 'queue'],
  ]);
  const near = new Map([
    ['q1', ['d', 'b']],
    ['q2', ['a', 'c']],
    ['q3', ['b', 'd']],
  ]);
  const one: Element = {
    id: 'one',
    type: 'shape',
    shape: 'square',
    x: 0,
    y: 0,
    width: 10,
    height: 10,
  };
  const tried = (rows: Row[], groupOf = new Map<string, string>()) => {
    const seen: string[][][] = [];
    arrangements(
      rows,
      (r) => {
        seen.push(r.map((x) => x.ids));
        return [one];
      },
      rowKey,
      groupOf,
      near,
    );
    return seen;
  };

  it('may stand between two rows of services, ordered by the services it joins', () => {
    const seen = tried([{ ids: ['a', 'b'] }, { ids: ['c', 'd'] }, { ids: ['q1', 'q2', 'q3'] }]);
    expect(seen).toContainEqual([
      ['a', 'b'],
      ['q2', 'q1', 'q3'],
      ['c', 'd'],
    ]);
  });

  it('never cuts across a group of services, nor stands inline once three or more', () => {
    const grouped = new Map(['a', 'b', 'c', 'd'].map((s) => [s, 'g'] as const));
    const seen = tried(
      [{ ids: ['a', 'b'] }, { ids: ['c', 'd'] }, { ids: ['q1', 'q2', 'q3'] }],
      grouped,
    );
    expect(seen.some((rows) => rows[1]!.includes('q1'))).toBe(false);
    expect(seen.some((rows) => rows.some((r) => r.includes('a') && r.includes('q2')))).toBe(false);
  });
});

describe('keepBest', () => {
  it('keeps one of each score, so two orders that reach one drawing count once', () => {
    const k = (score: number, id: string) => ({ score, side: false, id });
    expect(keepBest([k(0.9, 'a'), k(0.9, 'b'), k(0.5, 'c')], 2).map((x) => x.id)).toEqual([
      'a',
      'c',
    ]);
  });
});

describe('a group in rows of its own', () => {
  // A VPC holding a public subnet (the load balancer) and a private one (two services, each with its database).
  const vpc = {
    nodes: [
      n('users', 'Users', 'actor'),
      n('cdn', 'CloudFront CDN'),
      n('alb', 'Load balancer'),
      n('a', 'Service A'),
      n('b', 'Service B'),
      n('adb', 'A database', 'cylinder'),
      n('bdb', 'B database', 'cylinder'),
    ],
    edges: lines([
      ['users', 'cdn'],
      ['cdn', 'alb'],
      ['alb', 'a'],
      ['alb', 'b'],
      ['a', 'adb'],
      ['b', 'bdb'],
    ]),
    clusters: [
      { id: 'vpc', label: 'VPC', members: ['pub', 'priv'] },
      { id: 'pub', label: 'Public', members: ['alb'] },
      { id: 'priv', label: 'Private', members: ['a', 'b', 'adb', 'bdb'] },
    ],
  };

  it('offers the group as a block: its tiers in rows inside it, each store under its owner', () => {
    const options = tierOptions(vpc, { axis: 'TB', makeEdgeId: ids }, 8)!;
    const block = options.find(
      (els) =>
        bottom(box(els, 'pub')) < box(els, 'priv').y &&
        bottom(box(els, 'a')) < box(els, 'adb').y &&
        Math.abs(midX(box(els, 'a')) - midX(box(els, 'adb'))) < 1,
    );
    expect(block).toBeDefined();
    const inside = (m: BoxedElement, f: BoxedElement) =>
      m.x >= f.x && m.y >= f.y && m.x + m.width <= f.x + f.width && bottom(m) <= bottom(f);
    for (const m of ['alb', 'a', 'b', 'adb', 'bdb'])
      expect(inside(box(block!, m), box(block!, 'vpc'))).toBe(true);
    expect(block!.filter(isBoxed)).toHaveLength(vpc.nodes.length + vpc.clusters.length);
  });

  it('places as the plain placer does where no group mixes parts', () => {
    const laid = graphToElements({ nodes: vpc.nodes, edges: vpc.edges }, ids);
    const ctx = {
      axis: 'TB' as const,
      groupOf: new Map<string, string>(),
      roles: tierRoles(vpc.nodes, vpc.edges, () => undefined),
      owners: new Map<string, string[]>(),
      neighbours: new Map(vpc.nodes.map((x) => [x.id, []] as [string, string[]])),
      clusters: [],
    };
    const rows: Row[] = [
      { ids: ['users', 'cdn'] },
      { ids: ['alb', 'a', 'b'] },
      { ids: ['adb', 'bdb'] },
    ];
    const own = new Map(vpc.nodes.map((x) => [x.id, 'service'] as const));
    const strip = (els: Element[]) => els.filter(isBoxed).map((b) => [b.id, b.x, b.y]);
    expect(strip(blockPlacer(laid, ctx, own, ['service'])(rows))).toEqual(
      strip(placer(laid, ctx)(rows)),
    );
  });
});

describe('drawnScore', () => {
  it('lets a drawing that opens legibly beat a tidier one too small to read', () => {
    expect(drawnScore(0.55, 6)).toBeGreaterThan(drawnScore(0.37, 2));
    // Above the legible zoom, fit and crossings trade as before.
    expect(drawnScore(0.8, 0)).toBeCloseTo(0.8);
    expect(drawnScore(0.8, 1)).toBeCloseTo(0.72);
  });
});

describe('placer', () => {
  it('packs a row of stores beneath its owners even when a wider row below is packed first', () => {
    const nodes = [
      n('s1', 'Service one'),
      n('s2', 'Service two'),
      n('d1', 'One DB', 'cylinder'),
      n('d2', 'Two DB', 'cylinder'),
      ...['q1', 'q2', 'q3', 'q4', 'q5'].map((q) => n(q, `topic ${q}`, 'parallelogram')),
    ];
    const edges = lines([
      ['s1', 'd1'],
      ['s2', 'd2'],
      ['s1', 'q1'],
      ['s2', 'q5'],
    ]);
    const neighbours = new Map<string, string[]>(nodes.map((x) => [x.id, []]));
    for (const e of edges) {
      neighbours.get(e.from)!.push(e.to);
      neighbours.get(e.to)!.push(e.from);
    }
    const els = placer(graphToElements({ nodes, edges }, ids), {
      axis: 'TB',
      groupOf: new Map(),
      roles: tierRoles(nodes, edges, () => undefined),
      owners: new Map([
        ['d1', ['s1']],
        ['d2', ['s2']],
      ]),
      neighbours,
      clusters: [],
    })([{ ids: ['s1', 's2'] }, { ids: ['d1', 'd2'] }, { ids: ['q1', 'q2', 'q3', 'q4', 'q5'] }]);
    for (const [d, s] of [
      ['d1', 's1'],
      ['d2', 's2'],
    ])
      expect(midX(box(els, d!))).toBeCloseTo(midX(box(els, s!)));
  });
});

describe('samePlaces', () => {
  const sq = (id: string, x: number): Element => ({
    id,
    type: 'shape',
    shape: 'square',
    x,
    y: 0,
    width: 10,
    height: 10,
  });
  it('tells two layouts with every box in the same place from two that differ', () => {
    expect(samePlaces([sq('a', 0), sq('b', 20)], [sq('b', 20), sq('a', 0)])).toBe(true);
    expect(samePlaces([sq('a', 0), sq('b', 20)], [sq('a', 0), sq('b', 30)])).toBe(false);
    expect(samePlaces([sq('a', 0)], [sq('a', 0), sq('b', 20)])).toBe(false);
    expect(samePlaces([sq('a', 0), sq('b', 0)], [sq('a', 0), sq('c', 0)])).toBe(false);
  });
});
