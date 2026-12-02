import { describe, it, expect } from 'vitest';
import { layoutClusteredGraph, sweepEdgelessNodes } from './auto-layout-clusters';
import { isValidTab } from './validate';
import { isBoxed, type BoxedElement, type DiagramGraph, type Element } from './index';

const makeIds = () => {
  let i = 0;
  return () => `edge-${++i}`;
};

const boxes = (els: Element[]) => els.filter(isBoxed);
const byId = (els: Element[], id: string) => els.find((e) => e.id === id) as BoxedElement;

const contains = (frame: BoxedElement, el: BoxedElement) =>
  el.x >= frame.x &&
  el.y >= frame.y &&
  el.x + el.width <= frame.x + frame.width &&
  el.y + el.height <= frame.y + frame.height;

describe('layoutClusteredGraph', () => {
  it('is the plain layout when the graph has no clusters', () => {
    const els = layoutClusteredGraph(
      {
        nodes: [
          { id: 'a', label: 'A' },
          { id: 'b', label: 'B' },
        ],
        edges: [{ from: 'a', to: 'b' }],
      },
      { makeEdgeId: makeIds() },
    );
    expect(els.filter((e) => e.type === 'arrow')).toHaveLength(1);
    // TB layout: b ranks below a.
    expect(byId(els, 'b').y).toBeGreaterThan(byId(els, 'a').y);
  });

  it('draws a frame around each cluster and keeps members inside it', () => {
    const graph: DiagramGraph = {
      nodes: ['a', 'b', 'c', 'free'].map((id) => ({ id, label: id })),
      edges: [
        { from: 'a', to: 'b' },
        { from: 'b', to: 'c' },
        { from: 'c', to: 'free' },
      ],
      clusters: [{ id: 's1', label: 'Group', members: ['a', 'b', 'c'] }],
    };
    const els = layoutClusteredGraph(graph, { makeEdgeId: makeIds() });
    const frame = byId(els, 's1');
    expect(frame).toMatchObject({ type: 'shape', shape: 'frame', label: 'Group' });
    for (const id of ['a', 'b', 'c']) expect(contains(frame, byId(els, id))).toBe(true);
    expect(contains(frame, byId(els, 'free'))).toBe(false);
    // The frame renders behind its members.
    expect(els.findIndex((e) => e.id === 's1')).toBeLessThan(els.findIndex((e) => e.id === 'a'));
    // All four graph edges become arrows, and the whole thing is a valid tab.
    expect(els.filter((e) => e.type === 'arrow')).toHaveLength(3);
    expect(isValidTab({ id: 't', name: 'T', elements: els })).toBe(true);
  });

  it('reads a cluster id given twice as one frame holding both blocks, never throwing', () => {
    const graph: DiagramGraph = {
      nodes: ['a', 'b', 'c'].map((id) => ({ id, label: id })),
      edges: [{ from: 'a', to: 'b' }],
      clusters: [
        { id: 'S', members: ['a'] },
        { id: 'S', members: ['b'] },
      ],
    };
    const els = layoutClusteredGraph(graph, { makeEdgeId: makeIds() });
    expect(els.filter((e) => e.id === 'S')).toHaveLength(1);
    const frame = byId(els, 'S');
    for (const id of ['a', 'b']) expect(contains(frame, byId(els, id))).toBe(true);
    expect(isValidTab({ id: 't', name: 'T', elements: els })).toBe(true);
  });

  it('keeps self-loops when the graph has clusters (parity with the plain path)', () => {
    const graph: DiagramGraph = {
      nodes: ['a', 'b', 'loop'].map((id) => ({ id, label: id })),
      edges: [
        { from: 'a', to: 'b' },
        { from: 'b', to: 'loop' },
        // A self-edge outside the cluster: the clusterless path keeps it,
        // so the clustered path must too.
        { from: 'loop', to: 'loop' },
      ],
      clusters: [{ id: 's1', label: 'Group', members: ['a', 'b'] }],
    };
    const els = layoutClusteredGraph(graph, { makeEdgeId: makeIds() });
    const selfLoops = els.filter(
      (e) =>
        e.type === 'arrow' &&
        e.from.kind === 'pinned' &&
        e.to.kind === 'pinned' &&
        e.from.elementId === 'loop' &&
        e.to.elementId === 'loop',
    );
    expect(selfLoops).toHaveLength(1);
  });

  it('keeps two clusters apart and lays the contracted graph in the direction', () => {
    const graph: DiagramGraph = {
      nodes: ['a', 'b', 'c', 'd'].map((id) => ({ id, label: id })),
      edges: [
        { from: 'a', to: 'b' },
        { from: 'c', to: 'd' },
        { from: 'b', to: 'c' },
      ],
      clusters: [
        { id: 'left', members: ['a', 'b'] },
        { id: 'right', members: ['c', 'd'] },
      ],
    };
    const els = layoutClusteredGraph(graph, { direction: 'LR', makeEdgeId: makeIds() });
    const left = byId(els, 'left');
    const right = byId(els, 'right');
    // LR: the downstream cluster sits to the right, with no overlap.
    expect(right.x).toBeGreaterThanOrEqual(left.x + left.width);
  });

  it('keeps groups no line joins apart from each other and from the connected content', () => {
    const graph: DiagramGraph = {
      nodes: ['a', 'b', 'c', 'd', 'x', 'y'].map((id) => ({ id, label: id })),
      edges: [
        { from: 'a', to: 'b' },
        { from: 'c', to: 'd' },
        { from: 'x', to: 'y' },
      ],
      clusters: [
        { id: 'shop', members: ['a', 'b'] },
        { id: 'monitoring', members: ['c', 'd'] },
      ],
    };
    const els = boxes(layoutClusteredGraph(graph, { makeEdgeId: makeIds() }));
    const overlaps = (p: BoxedElement, q: BoxedElement) =>
      p.x < q.x + q.width && q.x < p.x + p.width && p.y < q.y + q.height && q.y < p.y + p.height;
    const shop = byId(els, 'shop');
    const monitoring = byId(els, 'monitoring');
    expect(overlaps(shop, monitoring)).toBe(false);
    for (const free of ['x', 'y']) {
      expect(overlaps(shop, byId(els, free))).toBe(false);
      expect(overlaps(monitoring, byId(els, free))).toBe(false);
    }
    for (const m of ['a', 'b']) expect(contains(shop, byId(els, m))).toBe(true);
    for (const m of ['c', 'd']) expect(contains(monitoring, byId(els, m))).toBe(true);
  });

  it('leaves room between a group and an outside node for the label of the line between them', () => {
    const graph: DiagramGraph = {
      nodes: ['client', 'api', 'db'].map((id) => ({ id, label: id })),
      edges: [
        { from: 'client', to: 'api', label: 'HTTPS / REST over the public gateway' },
        { from: 'api', to: 'db' },
      ],
      clusters: [{ id: 'backend', members: ['api', 'db'] }],
    };
    const els = layoutClusteredGraph(graph, { direction: 'LR', makeEdgeId: makeIds() });
    const [client, frame] = [byId(els, 'client'), byId(els, 'backend')];
    // The label's width (capped at 160) and its room either side: more than the plain 90 px gap.
    expect(frame.x - (client.x + client.width)).toBeGreaterThan(160);
  });

  it('pins an arrow to the frame when an edge references the cluster id', () => {
    const graph: DiagramGraph = {
      nodes: [
        { id: 'a', label: 'A' },
        { id: 'b', label: 'B' },
      ],
      edges: [{ from: 'b', to: 's1' }],
      clusters: [{ id: 's1', members: ['a'] }],
    };
    const els = layoutClusteredGraph(graph, { makeEdgeId: makeIds() });
    const arrow = els.find((e) => e.type === 'arrow');
    expect(arrow?.type).toBe('arrow');
    if (arrow?.type !== 'arrow') return;
    expect(arrow.to).toMatchObject({ kind: 'pinned', elementId: 's1' });
  });

  it('drops a cluster whose id collides with a node id', () => {
    const graph: DiagramGraph = {
      nodes: [
        { id: 'a', label: 'A' },
        { id: 'b', label: 'B' },
      ],
      edges: [{ from: 'a', to: 'b' }],
      clusters: [{ id: 'a', members: ['b'] }],
    };
    const els = layoutClusteredGraph(graph, { makeEdgeId: makeIds() });
    expect(
      els.filter((e) => e.type === 'shape' && 'shape' in e && e.shape === 'frame'),
    ).toHaveLength(0);
  });

  it('preserves a cluster block bigger than the shape-tier clamp', () => {
    // Seven members in a chain make a block far taller than the 220px tier
    // clamp — fixedSizeIds must carry the true size through the contracted
    // layout, or members would spill out of the frame.
    const ids = ['n1', 'n2', 'n3', 'n4', 'n5', 'n6', 'n7'];
    const graph: DiagramGraph = {
      nodes: [...ids.map((id) => ({ id, label: id })), { id: 'out', label: 'Out' }],
      edges: [
        ...ids.slice(1).map((id, i) => ({ from: ids[i]!, to: id })),
        { from: 'n7', to: 'out' },
      ],
      clusters: [{ id: 'big', members: ids }],
    };
    const els = layoutClusteredGraph(graph, { makeEdgeId: makeIds() });
    const frame = byId(els, 'big');
    expect(frame.height).toBeGreaterThan(400);
    for (const id of ids) expect(contains(frame, byId(els, id))).toBe(true);
  });
});

describe('sweepEdgelessNodes', () => {
  const shape = (id: string, x = 0, y = 0): Element => ({
    id,
    type: 'shape',
    shape: 'square',
    x,
    y,
    width: 120,
    height: 120,
    label: id,
  });

  it('moves edgeless nodes out of the origin pile into non-overlapping rows', () => {
    const els = sweepEdgelessNodes([shape('a'), shape('b'), shape('c')]);
    const placed = boxes(els);
    const keys = new Set(placed.map((e) => `${e.x},${e.y}`));
    expect(keys.size).toBe(3);
  });

  it('places them below the connected content and leaves exempt ids alone', () => {
    const connected: Element[] = [
      shape('a', 0, 0),
      shape('b', 0, 300),
      {
        id: 'arr',
        type: 'arrow',
        from: { kind: 'pinned', elementId: 'a', anchor: 's' },
        to: { kind: 'pinned', elementId: 'b', anchor: 'n' },
      },
    ];
    const els = sweepEdgelessNodes(
      [...connected, shape('loose', 0, 0), shape('fixed', 10, 10)],
      new Set(['fixed']),
    );
    expect(byId(els, 'loose').y).toBeGreaterThan(byId(els, 'b').y + 120);
    expect(byId(els, 'fixed')).toMatchObject({ x: 10, y: 10 });
  });

  it('sweeps a node whose only arrow loops back to itself, rather than leaving it on the first node', () => {
    const els = sweepEdgelessNodes([
      shape('a', 0, 0),
      shape('b', 0, 300),
      {
        id: 'arr',
        type: 'arrow',
        from: { kind: 'pinned', elementId: 'a', anchor: 's' },
        to: { kind: 'pinned', elementId: 'b', anchor: 'n' },
      },
      shape('self', 0, 0),
      {
        id: 'loop',
        type: 'arrow',
        from: { kind: 'pinned', elementId: 'self', anchor: 'e' },
        to: { kind: 'pinned', elementId: 'self', anchor: 'n' },
      },
    ]);
    expect(byId(els, 'self').y).toBeGreaterThan(byId(els, 'b').y + 120);
  });
});

describe('group members (docs/specs/020-import-export/mermaid.md)', () => {
  const graph: DiagramGraph = {
    nodes: [
      { id: 'gw', label: 'Gateway' },
      { id: 'a', label: 'Orders' },
      { id: 'b', label: 'Payments' },
      { id: 'c', label: 'Notify' },
      { id: 'q', label: 'Queue' },
    ],
    edges: [
      { from: 'gw', to: 'a' },
      { from: 'gw', to: 'b' },
      { from: 'q', to: 'c' },
      { from: 'a', to: 'q' },
    ],
    clusters: [{ id: 'core', label: 'Core', members: ['a', 'b', 'c'] }],
  };

  it('lines up members no inner arrow touches across the flow, not in a grid', () => {
    const els = layoutClusteredGraph(graph, { direction: 'LR', makeEdgeId: makeIds() });
    const xs = new Set(['a', 'b', 'c'].map((id) => byId(els, id).x));
    expect(xs.size).toBe(1);
  });

  it('keeps each node its label-fitted size', () => {
    const els = layoutClusteredGraph(
      {
        nodes: [
          { id: 'a', label: 'CTO' },
          { id: 'b', label: 'Platform and site reliability' },
        ],
        edges: [{ from: 'a', to: 'b' }],
      },
      { makeEdgeId: makeIds() },
    );
    expect(byId(els, 'a').width).toBeLessThan(byId(els, 'b').width);
  });
});

describe('group member order', () => {
  it('orders lined-up members of different sizes by their outside neighbours', () => {
    // Two sources in one rank, top first. The members arrive in the other
    // order (a wired to the bottom source, b to the top one), so only the
    // neighbour ordering puts b above a.
    const els = layoutClusteredGraph(
      {
        nodes: [
          { id: 'top', label: 'Top source' },
          { id: 'bottom', label: 'Bottom source' },
          { id: 'a', label: 'Orders' },
          { id: 'b', label: 'Payments service that talks to Stripe' },
        ],
        edges: [
          { from: 'top', to: 'b' },
          { from: 'bottom', to: 'a' },
        ],
        clusters: [{ id: 'g', label: 'Core', members: ['a', 'b'] }],
      },
      { direction: 'LR', makeEdgeId: makeIds() },
    );
    const cy = (id: string) => byId(els, id).y + byId(els, id).height / 2;
    expect(cy('top')).toBeLessThan(cy('bottom'));
    expect(cy('b')).toBeLessThan(cy('a'));
  });
});

describe('wrapMembers', () => {
  it("places each group's members as the hook gives them, with the group's own lines", () => {
    const graph: DiagramGraph = {
      nodes: ['a', 'b', 'c'].map((id) => ({ id, label: id.toUpperCase() })),
      edges: [
        { from: 'a', to: 'b' },
        { from: 'b', to: 'c' },
      ],
      clusters: [{ id: 'g', members: ['a', 'b'] }],
    };
    const seen: number[] = [];
    const els = layoutClusteredGraph(graph, {
      direction: 'LR',
      makeEdgeId: makeIds(),
      // Stack the members in a column, whatever the layout gave them.
      wrapMembers: (members, lines) => {
        seen.push(members.length, lines.length);
        return members.map((m, i) => ({ ...m, x: 0, y: i * 200 }));
      },
    });
    expect(seen).toEqual([2, 1]);
    const [a, b] = [byId(els, 'a'), byId(els, 'b')];
    expect(a.x).toBe(b.x);
    expect(b.y - a.y).toBe(200);
    expect(contains(byId(els, 'g'), a) && contains(byId(els, 'g'), b)).toBe(true);
  });

  it('keeps a folded group in its rows: only members that shared a rank before the fold trade places', () => {
    // a, b, c, d folded two to a row (a b / c d); outside, x links to d and y to a, so sorting a column by them
    // would put c over a.
    const graph: DiagramGraph = {
      nodes: ['a', 'b', 'c', 'd', 'x', 'y', 's'].map((id) => ({ id, label: id.toUpperCase() })),
      edges: [
        { from: 'a', to: 'b' },
        { from: 'b', to: 'c' },
        { from: 'c', to: 'd' },
        { from: 's', to: 'a' },
        { from: 'x', to: 'c' },
        { from: 'y', to: 'a' },
      ],
      clusters: [{ id: 'g', members: ['a', 'b', 'c', 'd'] }],
    };
    const els = layoutClusteredGraph(graph, {
      direction: 'LR',
      makeEdgeId: makeIds(),
      wrapMembers: (members) => {
        const order = ['a', 'b', 'c', 'd'];
        return members.map((m) => {
          const i = order.indexOf(m.id);
          return { ...m, x: (i % 2) * 300, y: Math.floor(i / 2) * 200 };
        });
      },
    });
    const [a, b, c, d] = ['a', 'b', 'c', 'd'].map((id) => byId(els, id));
    expect(a!.y).toBe(b!.y);
    expect(c!.y).toBe(d!.y);
    expect(c!.y).toBeGreaterThan(a!.y);
    expect(b!.x).toBeGreaterThan(a!.x);
  });
});
