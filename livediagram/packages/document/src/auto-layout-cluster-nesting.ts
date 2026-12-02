// Nested groups (docs/specs/015-api/mcp-server.md §4.7 `groups`): a group may list another group among its members,
// a VPC holding availability zones holding subnets. The clustered layout (auto-layout-clusters.ts) draws one level of
// frames, so nesting composes it: each group inside another is laid out first, on its own (recursively, so any depth
// works), and stands in its parent's layout as one fixed-size block the size of its frame. The parent level is laid
// out with those blocks among its members, each block is replaced by its laid-out group moved into place, and every
// edge is then drawn over the final geometry, whatever level its ends are at. A graph without nesting is exactly
// layoutClusteredGraph.

import type { LayoutDirection } from '@liveworkspace/element-model/auto-layout';
import { reanchorArrow, type Pt } from '@liveworkspace/element-model/auto-layout-shared';
import { bowReciprocalEdges } from '@liveworkspace/element-model/arrow-reciprocal';
import { unionRects } from '@liveworkspace/model-core/geometry-primitives';
import { layoutClusteredGraph } from './auto-layout-clusters';
import { faceGroupEdges } from './auto-layout-cluster-seats';
import {
  edgeToArrow,
  type DiagramGraph,
  type GraphCluster,
  type GraphEdge,
} from './graph-authoring';
import { isBoxed, type BoxedElement, type Element } from './index';

export { GROUP_NEST_MAX } from './graph-authoring';

type Options = NonNullable<Parameters<typeof layoutClusteredGraph>[1]>;

/** Each group's parent: the first group listing it as a member. A link that would close a loop is left out, so the
 *  layout never recurses forever (graph input refuses a loop before it gets here). */
export function clusterParents(clusters: readonly GraphCluster[]): Map<string, string> {
  const ids = new Set(clusters.map((c) => c.id));
  const parent = new Map<string, string>();
  for (const c of clusters)
    for (const m of c.members) {
      if (!ids.has(m) || m === c.id || parent.has(m)) continue;
      // Up from the would-be parent: reaching the member means it already holds the group.
      let at: string | undefined = c.id;
      let steps = 0;
      while (at !== undefined && at !== m && steps++ <= ids.size) at = parent.get(at);
      if (at !== m) parent.set(m, c.id);
    }
  return parent;
}

export function layoutNestedGraph(graph: DiagramGraph, opts: Options = {}): Element[] {
  const clusters = graph.clusters ?? [];
  const parent = clusterParents(clusters);
  if (parent.size === 0) return layoutClusteredGraph(graph, opts);
  const makeEdgeId = opts.makeEdgeId ?? (() => crypto.randomUUID());
  const direction: LayoutDirection = opts.direction ?? 'TB';
  // The levels' own arrows only place their blocks: every arrow is drawn again below, so they take throwaway ids.
  let tmp = 0;
  const boxes = placeNested(
    graph,
    parent,
    { ...opts, makeEdgeId: () => `nest-tmp-${tmp++}` },
    graph.edges,
  );
  const clusterIds = new Set(clusters.map((c) => c.id));
  const depth = (id: string) => {
    let d = 0;
    for (let at = parent.get(id); at !== undefined && d <= clusters.length; at = parent.get(at))
      d++;
    return d;
  };
  // Frames behind their members, an outer frame behind the frames it holds.
  const frames = boxes
    .filter((b) => clusterIds.has(b.id))
    .sort((a, b) => depth(a.id) - depth(b.id));
  const nodes = boxes.filter((b) => !clusterIds.has(b.id));
  const centers = new Map<string, Pt>(
    boxes.map((b) => [b.id, { x: b.x + b.width / 2, y: b.y + b.height / 2 }]),
  );
  const arrows = graph.edges
    .filter((e) => centers.has(e.from) && centers.has(e.to))
    .map((e) => reanchorArrow(edgeToArrow(e, makeEdgeId()), centers, direction));
  return bowReciprocalEdges([
    ...frames,
    ...nodes,
    ...faceGroupEdges(arrows, frames, nodes, direction),
  ]);
}

// The placed boxes (frames and nodes) of a graph whose groups may nest. The groups one level in (inside a top-level
// group) are laid out alone, each with everything inside it, and stand in for all of it at this level.
// `all` is every edge of the whole graph: a group laid out alone is told which of its nodes a line from beyond it
// reaches, so its headings keep clear of that line.
function placeNested(
  graph: DiagramGraph,
  parent: ReadonlyMap<string, string>,
  opts: Options,
  all: readonly GraphEdge[],
): BoxedElement[] {
  const clusters = graph.clusters ?? [];
  const byId = new Map(clusters.map((c) => [c.id, c]));
  const inner = clusters.filter((c) => {
    const p = parent.get(c.id);
    return p !== undefined && byId.has(p) && !parent.has(p);
  });
  if (inner.length === 0) return layoutClusteredGraph(graph, opts).filter(isBoxed);
  const nodeIds = new Set(graph.nodes.map((n) => n.id));
  // Every node and group inside each inner group, by the inner group holding it.
  const ownerOf = new Map<string, string>();
  for (const c of inner) {
    const stack = [c.id];
    for (let i = 0; i < stack.length; i++) {
      const at = stack[i]!;
      for (const m of byId.get(at)!.members) {
        if (ownerOf.has(m) || m === c.id) continue;
        if (byId.has(m) && parent.get(m) === at) {
          ownerOf.set(m, c.id);
          stack.push(m);
        } else if (nodeIds.has(m)) ownerOf.set(m, c.id);
      }
    }
  }
  // Each inner group laid out with what it holds, its own frame around all of it.
  const blocks = new Map<
    string,
    { boxes: BoxedElement[]; x: number; y: number; w: number; h: number }
  >();
  for (const c of inner) {
    const inside = (id: string) => id === c.id || ownerOf.get(id) === c.id;
    const sub: DiagramGraph = {
      nodes: graph.nodes.filter((n) => inside(n.id)),
      edges: graph.edges.filter((e) => inside(e.from) && inside(e.to)),
      clusters: clusters.filter((g) => inside(g.id)),
    };
    if (sub.nodes.length === 0) continue;
    const subParent = new Map([...parent].filter(([k]) => inside(k) && k !== c.id));
    const ids = new Set(sub.nodes.map((n) => n.id));
    const across = all.filter((e) => ids.has(e.from) !== ids.has(e.to));
    const outsideEnds = {
      entered: new Set(across.filter((e) => ids.has(e.to)).map((e) => e.to)),
      left: new Set(across.filter((e) => ids.has(e.from)).map((e) => e.from)),
    };
    const boxes = placeNested(sub, subParent, { ...opts, outsideEnds }, all);
    const r = unionRects(boxes);
    if (r) blocks.set(c.id, { boxes, x: r.x, y: r.y, w: r.width, h: r.height });
  }
  // This level: the inner groups as blocks among their parents' members, edges projected onto the blocks.
  const project = (id: string) => {
    const o = ownerOf.get(id) ?? id;
    return blocks.has(o) ? o : id;
  };
  const level: DiagramGraph = {
    nodes: [
      ...graph.nodes.filter((n) => !ownerOf.has(n.id)),
      ...[...blocks].map(([id, b]) => ({ id, box: { width: b.w, height: b.h } })),
    ],
    edges: graph.edges
      .map((e) => ({ ...e, from: project(e.from), to: project(e.to) }))
      .filter((e) => e.from !== e.to),
    clusters: clusters
      .filter((c) => !parent.has(c.id))
      .map((c) => ({ ...c, members: c.members.filter((m) => !ownerOf.has(m)) })),
  };
  return layoutClusteredGraph(level, opts)
    .filter(isBoxed)
    .flatMap((el) => {
      const b = blocks.get(el.id);
      if (!b) return [el];
      const [dx, dy] = [el.x - b.x, el.y - b.y];
      return b.boxes.map((m) => ({ ...m, x: m.x + dx, y: m.y + dy }));
    });
}
