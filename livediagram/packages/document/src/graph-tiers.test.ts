import { describe, expect, it } from 'vitest';
import {
  boxPassings,
  drawnCrossings,
  framePassings,
  layoutScore,
  straightCrossings,
} from './graph-crossings';
import { layoutGraph, type GraphInput } from './graph-input';
import { framesOverlap, layoutTiers, TIERS_MAX_NODES } from './graph-tiers';
import { inlineQueues } from './graph-tiers-arrange';
import { flowOrder, ROW_MAX, splitWideRows, type Row } from './graph-tiers-order';
import { sharedDepth } from './graph-tiers-place';
import { isSystemDiagram, storeOwners, tierRoles } from './graph-tiers-roles';
import { isBoxed, type BoxedElement, type Element } from './index';

// docs/specs/015-api/mcp-server.md §4.7 "Systems sit in tiers".

const n = (id: string, label: string, shape?: string) => ({
  id,
  label,
  ...(shape ? { shape } : {}),
});
const shop = {
  nodes: [
    n('web', 'Web app', 'actor'),
    n('gw', 'API gateway', 'hexagon'),
    n('cat', 'Catalogue service'),
    n('cart', 'Cart service'),
    n('ord', 'Order service'),
    n('pay', 'Payment service'),
    n('catdb', 'Catalogue DB', 'cylinder'),
    n('cartdb', 'Cart cache', 'cylinder'),
    n('orddb', 'Orders DB', 'cylinder'),
    n('paydb', 'Payments DB', 'cylinder'),
    n('q', 'order events', 'hexagon'),
    n('stripe', 'Stripe', 'cloud'),
    n('mail', 'Email provider', 'cloud'),
  ],
  edges: [
    ['web', 'gw'],
    ['gw', 'cat'],
    ['gw', 'cart'],
    ['gw', 'ord'],
    ['cat', 'catdb'],
    ['cart', 'cartdb'],
    ['ord', 'orddb'],
    ['pay', 'paydb'],
    ['ord', 'pay'],
    ['ord', 'q'],
    ['q', 'pay'],
    ['pay', 'stripe'],
    ['ord', 'mail'],
  ].map(([from, to]) => ({ from: from!, to: to! })),
};
let k = 0;
const ids = () => `e${++k}`;
const box = (els: readonly Element[], id: string) => els.find((e) => e.id === id) as BoxedElement;
const midX = (b: BoxedElement) => b.x + b.width / 2;

describe('tier roles', () => {
  it('reads each role from shape, label, group and lines', () => {
    const roles = tierRoles(
      [
        ...shop.nodes,
        n('lb', 'Load balancer'),
        n('kafka', 'Kafka'),
        n('redis', 'Session cache'),
        n('fraud', 'Fraud scoring'),
        n('admin', 'Admin console'),
      ],
      [...shop.edges, { from: 'lb', to: 'gw' }],
      (id) => (id === 'fraud' ? 'Third parties' : undefined),
    );
    expect(roles.get('web')).toBe('client');
    expect(roles.get('admin')).toBe('client');
    expect(roles.get('gw')).toBe('gateway');
    expect(roles.get('lb')).toBe('gateway');
    expect(roles.get('cat')).toBe('service');
    expect(roles.get('catdb')).toBe('store');
    expect(roles.get('redis')).toBe('store');
    expect(roles.get('q')).toBe('queue');
    expect(roles.get('kafka')).toBe('queue');
    expect(roles.get('stripe')).toBe('external');
    expect(roles.get('fraud')).toBe('external');
    expect(isSystemDiagram(roles)).toBe(true);
    expect(storeOwners(roles, shop.edges).get('paydb')).toEqual(['pay']);
  });

  it('is not a system diagram without services and their infrastructure', () => {
    expect(isSystemDiagram(tierRoles(shop.nodes.slice(0, 4), [], () => undefined))).toBe(false);
  });
});

describe('layoutTiers', () => {
  it('stacks clients, gateways, services, then each store beneath its owner, the outside systems below or beside', () => {
    const els = layoutTiers(shop, { axis: 'TB', makeEdgeId: ids })!;
    const y = (id: string) => box(els, id).y;
    expect(y('web')).toBeLessThan(y('gw'));
    expect(y('gw')).toBeLessThan(y('cat'));
    expect(y('cat')).toBeLessThan(y('catdb'));
    const right = Math.max(
      ...['cat', 'cart', 'ord', 'pay'].map((id) => box(els, id).x + box(els, id).width),
    );
    for (const ext of ['stripe', 'mail'])
      expect(y(ext) > y('catdb') || box(els, ext).x > right).toBe(true);
    for (const [svc, db] of [
      ['cat', 'catdb'],
      ['cart', 'cartdb'],
      ['ord', 'orddb'],
      ['pay', 'paydb'],
    ] as const)
      expect(Math.abs(midX(box(els, svc)) - midX(box(els, db)))).toBeLessThan(1);
    expect(straightCrossings(els)).toBe(0);
    // Every node once, every line kept.
    expect(els.filter(isBoxed)).toHaveLength(shop.nodes.length);
    expect(els.filter((e) => e.type === 'arrow')).toHaveLength(shop.edges.length);
  });

  it('runs across the page as columns when asked', () => {
    const els = layoutTiers(shop, { axis: 'LR', makeEdgeId: ids })!;
    expect(box(els, 'web').x).toBeLessThan(box(els, 'gw').x);
    expect(box(els, 'cat').x).toBeLessThan(box(els, 'catdb').x);
  });

  it('frames each group round its members, kept together in one row', () => {
    const grouped = {
      ...shop,
      clusters: [
        { id: 'core', label: 'Core services', members: ['cat', 'cart', 'ord', 'pay'] },
        { id: 'third', label: 'Third parties', members: ['stripe', 'mail'] },
      ],
    };
    const els = layoutTiers(grouped, { axis: 'TB', makeEdgeId: ids })!;
    const frame = box(els, 'core');
    expect(frame.type === 'shape' && frame.shape).toBe('frame');
    for (const m of ['cat', 'cart', 'ord', 'pay']) {
      const b = box(els, m);
      expect(b.x).toBeGreaterThanOrEqual(frame.x);
      expect(b.x + b.width).toBeLessThanOrEqual(frame.x + frame.width);
      expect(b.y).toBe(box(els, 'cat').y);
    }
  });

  it('declines what is not a system diagram, a line to a group, and a graph too large or too small', () => {
    expect(layoutTiers({ nodes: shop.nodes.slice(0, 6), edges: [] }, { axis: 'TB' })).toBeNull();
    expect(
      layoutTiers(
        {
          ...shop,
          clusters: [{ id: 'g', members: ['cat'] }],
          edges: [...shop.edges, { from: 'web', to: 'g' }],
        },
        { axis: 'TB' },
      ),
    ).toBeNull();
    const big = Array.from({ length: TIERS_MAX_NODES + 1 }, (_, i) => n(`x${i}`, `Service ${i}`));
    expect(
      layoutTiers({ nodes: [...shop.nodes, ...big], edges: shop.edges }, { axis: 'TB' }),
    ).toBeNull();
    expect(layoutTiers({ nodes: shop.nodes.slice(0, 5), edges: [] }, { axis: 'TB' })).toBeNull();
  });

  it('is chosen for a system whose tiers cross no more lines than the flow', () => {
    const graph: GraphInput = { nodes: shop.nodes, edges: shop.edges };
    const els = layoutGraph(graph);
    expect(Math.abs(midX(box(els, 'ord')) - midX(box(els, 'orddb')))).toBeLessThan(1);
    expect(box(els, 'ord').y).toBeLessThan(box(els, 'orddb').y);
    expect(drawnCrossings(els)).toBe(0);
  });

  it('is never tried for a flowchart', () => {
    const els = layoutGraph({
      nodes: [...shop.nodes, n('d', 'In stock?', 'diamond')],
      edges: [...shop.edges, { from: 'cart', to: 'd' }],
    });
    // Laid out as a flow: the gateway's services are not one row beneath it with their stores under them.
    expect(box(els, 'catdb').y).not.toBe(box(els, 'orddb').y + 1);
    expect(els.some((e) => e.id === 'd')).toBe(true);
  });
});

describe('row order', () => {
  it('runs a line within a row forward, leaving the rest in place', () => {
    expect(flowOrder(['gw', 'lb', 'auth'], [{ from: 'lb', to: 'gw' }], new Map())).toEqual([
      'lb',
      'gw',
      'auth',
    ]);
    expect(flowOrder(['a', 'b'], [], new Map())).toEqual(['a', 'b']);
    // A cycle keeps its order.
    expect(
      flowOrder(
        ['a', 'b'],
        [
          { from: 'a', to: 'b' },
          { from: 'b', to: 'a' },
        ],
        new Map(),
      ),
    ).toEqual(['a', 'b']);
  });

  it('splits a services row past ROW_MAX, each part followed by its own stores', () => {
    const svc = Array.from({ length: ROW_MAX + 2 }, (_, i) => `s${i}`);
    const rowKey = new Map<string, string>([
      ...svc.map((s) => [s, 'service'] as const),
      ['d0', 'service:store'],
      ['d9', 'service:store'],
    ]);
    const rows: Row[] = [{ ids: [...svc] }, { ids: ['d0', 'd9'] }];
    splitWideRows(
      rows,
      rowKey,
      new Map([
        ['d0', ['s0']],
        ['d9', ['s9']],
      ]),
    );
    expect(rows.map((r) => r.ids)).toEqual([svc.slice(0, 5), ['d0'], svc.slice(5), ['d9']]);
  });

  it("keeps a group's split services rows together, their stores after them all", () => {
    const svc = Array.from({ length: 8 }, (_, i) => `s${i}`);
    const rowKey = new Map<string, string>([
      ...svc.map((s) => [s, 'service'] as const),
      ['d0', 'service:store'],
      ['d7', 'service:store'],
    ]);
    const rows: Row[] = [{ ids: [...svc] }, { ids: ['d0', 'd7'] }];
    const owners = new Map([
      ['d0', ['s0']],
      ['d7', ['s7']],
    ]);
    splitWideRows(rows, rowKey, owners, 4, new Map(svc.map((s) => [s, 'g'] as const)));
    expect(rows.map((r) => r.ids)).toEqual([svc.slice(0, 4), svc.slice(4), ['d0', 'd7']]);
  });
});

describe('sharedDepth', () => {
  it('counts the groups every path shares from the outside in', () => {
    expect(sharedDepth([['a', 'b'], ['a', 'c'], ['a']])).toBe(1);
    expect(
      sharedDepth([
        ['a', 'b'],
        ['a', 'b'],
      ]),
    ).toBe(2);
    expect(sharedDepth([['a'], ['b']])).toBe(0);
    expect(sharedDepth([])).toBe(0);
  });
});

describe('inlineQueues', () => {
  it('moves a queue into the services row, between the services it joins', () => {
    const rowKey = new Map([
      ['a', 'service'],
      ['b', 'service'],
      ['c', 'service'],
      ['q', 'queue'],
    ]);
    const near = new Map([['q', ['a', 'b']]]);
    expect(
      inlineQueues([{ ids: ['a', 'b', 'c'] }, { ids: ['q'] }], rowKey, new Map(), near),
    ).toEqual([{ ids: ['a', 'q', 'b', 'c'] }]);
    // A grouped queue, or none joined to a service, stays where it is.
    expect(
      inlineQueues([{ ids: ['a'] }, { ids: ['q'] }], rowKey, new Map([['q', 'g']]), near),
    ).toBeNull();
    expect(inlineQueues([{ ids: ['q'] }], rowKey, new Map(), near)).toBeNull();
  });

  it('never puts a queue between two members of one group, but past the group', () => {
    const rowKey = new Map([
      ['a', 'service'],
      ['b', 'service'],
      ['c', 'service'],
      ['q', 'queue'],
    ]);
    const grouped = new Map([
      ['a', 'g'],
      ['b', 'g'],
    ]);
    expect(
      inlineQueues(
        [{ ids: ['a', 'b', 'c'] }, { ids: ['q'] }],
        rowKey,
        grouped,
        new Map([['q', ['a']]]),
      ),
    ).toEqual([{ ids: ['a', 'b', 'q', 'c'] }]);
  });
});

describe('crossing counts', () => {
  const sq = (id: string, x: number, y: number): Element => ({
    id,
    type: 'shape',
    shape: 'square',
    x,
    y,
    width: 20,
    height: 20,
  });
  const arrow = (id: string, from: string, to: string): Element => ({
    id,
    type: 'arrow',
    from: { kind: 'pinned', elementId: from, anchor: 'n' },
    to: { kind: 'pinned', elementId: to, anchor: 's' },
  });
  const x = [sq('a', 0, 0), sq('b', 200, 200), sq('c', 200, 0), sq('d', 0, 200)];

  it('counts an X once, and never two lines that share a box', () => {
    expect(straightCrossings([...x, arrow('1', 'a', 'b'), arrow('2', 'c', 'd')])).toBe(1);
    expect(straightCrossings([...x, arrow('1', 'a', 'b'), arrow('2', 'a', 'd')])).toBe(0);
    expect(drawnCrossings([...x, arrow('1', 'a', 'b'), arrow('2', 'c', 'd')])).toBe(1);
  });

  it('counts a line through a group that holds neither end', () => {
    const frame = {
      id: 'f',
      type: 'shape',
      shape: 'frame',
      x: 80,
      y: 80,
      width: 60,
      height: 60,
    } as Element;
    expect(framePassings([...x, frame, arrow('1', 'a', 'b')])).toBe(1);
    expect(framePassings([...x, arrow('1', 'a', 'b')])).toBe(0);
    expect(layoutScore([...x, frame, arrow('1', 'a', 'b')])).toBeLessThan(
      layoutScore([...x, arrow('1', 'a', 'b')]),
    );
  });

  it('lets a line between members of two groups pass through a third', () => {
    const frame = (id: string, fx: number, fy: number, size = 60) =>
      ({ id, type: 'shape', shape: 'frame', x: fx, y: fy, width: size, height: size }) as Element;
    // a and b each in a group of their own, f between them.
    const grouped = [
      ...x,
      frame('f', 80, 80),
      frame('ga', -10, -10, 40),
      frame('gb', 190, 190, 40),
    ];
    expect(framePassings([...grouped, arrow('1', 'a', 'b')])).toBe(0);
    // Only one end grouped: f is still in the way.
    expect(
      framePassings([...x, frame('f', 80, 80), frame('ga', -10, -10, 40), arrow('1', 'a', 'b')]),
    ).toBe(1);
  });

  it('counts a line through a node at neither of its ends, but not through a group', () => {
    const between = sq('m', 100, 100);
    expect(boxPassings([...x, between, arrow('1', 'a', 'b')])).toBe(1);
    expect(boxPassings([...x, arrow('1', 'a', 'b')])).toBe(0);
    const frame = {
      id: 'f',
      type: 'shape',
      shape: 'frame',
      x: 80,
      y: 80,
      width: 60,
      height: 60,
    } as Element;
    expect(boxPassings([...x, frame, arrow('1', 'a', 'b')])).toBe(0);
    expect(layoutScore([...x, between, arrow('1', 'a', 'b')])).toBeLessThan(
      layoutScore([...x, arrow('1', 'a', 'b')]),
    );
  });
});

describe('framesOverlap', () => {
  const frame = (id: string, x: number, y: number, w: number, h: number): BoxedElement => ({
    id,
    type: 'shape',
    shape: 'frame',
    x,
    y,
    width: w,
    height: h,
  });
  it('tells frames that overlap from frames apart or nested', () => {
    expect(framesOverlap([frame('a', 0, 0, 100, 100), frame('b', 50, 50, 100, 100)])).toBe(true);
    expect(framesOverlap([frame('a', 0, 0, 100, 100), frame('b', 120, 0, 100, 100)])).toBe(false);
    expect(framesOverlap([frame('a', 0, 0, 300, 300), frame('b', 50, 50, 100, 100)])).toBe(false);
    expect(framesOverlap([frame('a', 50, 50, 100, 100), frame('b', 0, 0, 300, 300)])).toBe(false);
  });
});
