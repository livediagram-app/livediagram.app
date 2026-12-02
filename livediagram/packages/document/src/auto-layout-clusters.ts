// Cluster-aware graph layout (docs/specs/020-import-export/mermaid.md): lay out a DiagramGraph whose
// clusters (Mermaid subgraphs) must render as frames drawn around their
// member nodes. The flow layout (auto-layout.ts) knows nothing about
// containment, so this module composes it twice: each cluster's members are
// laid out among themselves, the cluster is contracted to a single node the
// exact size of that block (kept intact via autoLayoutElements'
// fixedSizeIds), the contracted graph is laid out, and the members then
// shift into the placed frame. Import-path module — the editor's own Tidy
// Up never runs this.

import { autoLayoutElements, type LayoutDirection } from '@liveworkspace/element-model/auto-layout';
import {
  LAYER_GAP,
  SIBLING_GAP,
  reanchorArrow,
  type Pt,
} from '@liveworkspace/element-model/auto-layout-shared';
import {
  edgeToArrow,
  graphToElements,
  type DiagramGraph,
  type GraphCluster,
  type GraphLook,
} from './graph-authoring';
import { unionRects, type Rect } from '@liveworkspace/model-core/geometry-primitives';
import { bowReciprocalEdges } from '@liveworkspace/element-model/arrow-reciprocal';
import { faceGroupEdges, headingLead, seatByMembers } from './auto-layout-cluster-seats';
import { lineUpStackedFrames } from './auto-layout-cluster-stack';
import { isRowHub, seatMembersByNeighbours } from './auto-layout-cluster-members';
import { frameHeadingWidth } from './label-fit';
import { isBoxed, type ArrowElement, type BoxedElement, type Element } from './index';

// Space between a frame's border and its members: the top band is deeper so
// the frame's header label doesn't sit on a member node.
export const FRAME_PAD = 32;
export const FRAME_TOP = 64;

type ClusteredLayoutOptions = {
  direction?: LayoutDirection;
  makeEdgeId?: () => string;
  // The template look graph input wears (graph-authoring.ts); absent for the editor's Mermaid import.
  look?: GraphLook;
  // Side steps level with their decision (auto-layout.ts `flatEdges`).
  flatEdges?: ReadonlySet<string>;
  // Each frame's heading band at its foot rather than its top: the members sit FRAME_PAD from the top and the band
  // FRAME_TOP reserves runs along the bottom, where a C4 boundary writes its name (graph-c4.ts).
  footHeadings?: boolean;
  // Nested groups (auto-layout-cluster-nesting.ts): the nodes of this graph a line from beyond it enters or leaves,
  // a group laid out on its own not seeing the lines its parent's level draws to it. Their groups' headings keep
  // clear of those lines as of any drawn here.
  outsideEnds?: { entered: ReadonlySet<string>; left: ReadonlySet<string> };
  // A group's members once laid out among themselves, given their own lines, placed again (the MCP's graph path
  // folds a long chain inside its frame, graph-wrap.ts); absent, they stand as laid.
  wrapMembers?: (members: BoxedElement[], lines: Element[]) => BoxedElement[];
};

// Every caller passes a non-empty block (placed nodes, or a cluster's
// members, which sanitizeClusters guarantees), so the union is never null.
const bbox = (els: BoxedElement[]): Rect => unionRects(els)!;

// autoLayoutElements only positions nodes an arrow touches; edgeless nodes
// keep their given position, which for graph imports means piled at the
// origin (everything starts at 0,0). Sweep them into rows below the placed
// content instead. Lives here (the import path) on purpose: for the MCP's
// element authoring, leaving edgeless content alone is load-bearing
// (docs/specs/015-api/mcp-server.md §4.3) — for a parsed graph there is no hand-placed content.
// `exempt` ids are deliberately-placed nodes the sweep must leave alone but
// still avoid (frames and their members in the clustered pass).
export function sweepEdgelessNodes(elements: Element[], exempt?: Set<string>): Element[] {
  const touched = new Set<string>();
  for (const el of elements) {
    if (el.type !== 'arrow') continue;
    // A loop back to its own node places nothing (the layout drops it), so a node with only that is still loose:
    // counted, it stayed at the origin, over the first placed node.
    if (
      el.from.kind === 'pinned' &&
      el.to.kind === 'pinned' &&
      el.from.elementId === el.to.elementId
    )
      continue;
    if (el.from.kind === 'pinned') touched.add(el.from.elementId);
    if (el.to.kind === 'pinned') touched.add(el.to.elementId);
  }
  const anchored = (id: string) => touched.has(id) || (exempt?.has(id) ?? false);
  const loose = elements.filter((el): el is BoxedElement => isBoxed(el) && !anchored(el.id));
  if (loose.length === 0) return elements;
  const placed = elements.filter((el): el is BoxedElement => isBoxed(el) && anchored(el.id));

  // Row-wrap the loose nodes below the placed block (or from the origin when
  // everything is loose), capping rows at the block's width so the sweep
  // doesn't sprawl into a single endless line.
  const block = placed.length ? bbox(placed) : null;
  const start = block ? { x: block.x, y: block.y + block.height + LAYER_GAP } : { x: 0, y: 0 };
  const rowCap = Math.max(block ? block.width : 0, 600);
  const pos = new Map<string, Pt>();
  let x = 0;
  let y = start.y;
  let rowH = 0;
  for (const el of loose) {
    if (x > 0 && x + el.width > rowCap) {
      x = 0;
      y += rowH + SIBLING_GAP;
      rowH = 0;
    }
    pos.set(el.id, { x: start.x + x, y });
    x += el.width + SIBLING_GAP;
    rowH = Math.max(rowH, el.height);
  }
  return elements.map((el) => {
    const p = pos.get(el.id);
    return p && isBoxed(el) ? { ...el, x: p.x, y: p.y } : el;
  });
}

// Keep only real, non-colliding clusters: members must name known nodes, a
// node belongs to its first cluster, and a cluster whose id collides with a
// node id is dropped (its frame could not be referenced unambiguously). A
// cluster id given twice (two `subgraph S` blocks, which Mermaid accepts) is one
// cluster holding both blocks' members: two frames under one id would collide.
function sanitizeClusters(graph: DiagramGraph): GraphCluster[] {
  const nodeIds = new Set(graph.nodes.map((n) => n.id));
  const claimed = new Set<string>();
  const out: GraphCluster[] = [];
  const byId = new Map<string, GraphCluster>();
  for (const c of graph.clusters ?? []) {
    if (nodeIds.has(c.id)) continue;
    const members = c.members.filter((m) => nodeIds.has(m) && !claimed.has(m));
    if (members.length === 0) continue;
    for (const m of members) claimed.add(m);
    const first = byId.get(c.id);
    if (first) {
      first.members = [...first.members, ...members];
      continue;
    }
    const kept = { ...c, members };
    byId.set(c.id, kept);
    out.push(kept);
  }
  return out;
}

// Lay out `graph` into placed elements, drawing a frame around each cluster.
// Without clusters this is exactly graphToElements + autoLayoutElements
// (plus the edgeless sweep) — the plain path every flowchart without
// subgraphs takes.
// Rounds of seating rows by their neighbours (3c): the second settles a row seated before its partner moved.
const SEAT_PASSES = 2;

export function layoutClusteredGraph(
  graph: DiagramGraph,
  opts: ClusteredLayoutOptions = {},
): Element[] {
  const makeEdgeId = opts.makeEdgeId ?? (() => crypto.randomUUID());
  const { direction, look, flatEdges, footHeadings } = opts;
  const clusters = sanitizeClusters(graph);

  // Every node arrives sized to its own label (graphToElements), so the
  // layout keeps those sizes rather than stretching each box to its widest
  // peer: one long label no longer inflates every box, and a dot stays a dot.
  const sized = new Set(graph.nodes.map((n) => n.id));

  if (clusters.length === 0) {
    return bowReciprocalEdges(
      sweepEdgelessNodes(
        autoLayoutElements(graphToElements(graph, makeEdgeId, look), {
          direction,
          fixedSizeIds: sized,
          ...(flatEdges ? { flatEdges } : {}),
        }),
      ),
    );
  }

  const clusterOf = new Map<string, string>();
  for (const c of clusters) for (const m of c.members) clusterOf.set(m, c.id);

  // 1. Lay out each cluster's members among themselves (intra edges only).
  const memberEls = new Map<string, BoxedElement[]>();
  // Each member of a group wrapMembers placed again: its rank (centre along the flow) before that fold.
  const foldRank = new Map<string, number>();
  for (const c of clusters) {
    const memberSet = new Set(c.members);
    const induced: DiagramGraph = {
      nodes: graph.nodes.filter((n) => memberSet.has(n.id)),
      edges: graph.edges.filter((e) => memberSet.has(e.from) && memberSet.has(e.to)),
    };
    const raw = autoLayoutElements(
      graphToElements(induced, () => `tmp-${makeEdgeId()}`, look),
      {
        direction,
        fixedSizeIds: sized,
        ...(flatEdges ? { flatEdges } : {}),
      },
    );
    const laid = lineUpLoose(
      raw.filter(isBoxed),
      new Set(induced.edges.flatMap((e) => [e.from, e.to])),
      direction ?? 'TB',
    );
    const placed = opts.wrapMembers
      ? opts.wrapMembers(
          laid,
          raw.filter((el) => el.type === 'arrow'),
        )
      : laid;
    // A folded group remembers each member's rank before the fold (see 3b).
    if (moved(laid, placed))
      for (const m of laid)
        foldRank.set(
          m.id,
          Math.round(direction === 'TB' || !direction ? m.y + m.height / 2 : m.x + m.width / 2),
        );
    memberEls.set(c.id, placed);
  }

  // 2. Contract: one frame element per cluster, sized to its members' block,
  // plus the free nodes, joined by the edges projected through the clusters.
  // A line into a group's first members lands clear of its heading: the members start that much further in.
  // (docs/specs/015-api/mcp-server.md "Groups keep their lines clear")
  const lead = new Map(
    clusters.map((c) => {
      const inside = new Set(c.members);
      const entered = new Set(
        graph.edges.filter((e) => inside.has(e.to) && !inside.has(e.from)).map((e) => e.to),
      );
      for (const id of opts.outsideEnds?.entered ?? []) if (inside.has(id)) entered.add(id);
      // A heading at the frame's foot (footHeadings) sits under the last members: the lines leaving them for outside
      // land clear of it, reckoned as a top heading's are with the members turned upside down.
      if (footHeadings) {
        const left = new Set(
          graph.edges.filter((e) => inside.has(e.from) && !inside.has(e.to)).map((e) => e.from),
        );
        for (const id of opts.outsideEnds?.left ?? []) if (inside.has(id)) left.add(id);
        const flipped = memberEls.get(c.id)!.map((m) => ({ ...m, y: -m.y - m.height }));
        return [
          c.id,
          headingLead(c.label ?? c.id, flipped, left, FRAME_PAD, direction ?? 'TB', look?.textSize),
        ] as const;
      }
      return [
        c.id,
        headingLead(
          c.label ?? c.id,
          memberEls.get(c.id)!,
          entered,
          FRAME_PAD,
          direction ?? 'TB',
          look?.textSize,
        ),
      ] as const;
    }),
  );
  const frames: BoxedElement[] = clusters.map((c) => {
    const b = bbox(memberEls.get(c.id)!);
    return {
      id: c.id,
      type: 'shape' as const,
      shape: 'frame' as const,
      x: 0,
      y: 0,
      // The lead both sides: the members stay centred in the frame, which the contracted layout lines up on. Never
      // narrower than its heading, which wrapped out of its band over a narrow group (label-fit.ts).
      width: Math.max(
        b.width + 2 * (FRAME_PAD + lead.get(c.id)!),
        frameHeadingWidth(c.label ?? c.id, look?.textSize ?? 'sm') + lead.get(c.id)!,
      ),
      height: b.height + FRAME_TOP + FRAME_PAD,
      label: c.label ?? c.id,
      // A header in the band FRAME_TOP reserves: top-left, bold, at the nodes'
      // own size. Left at the shape defaults it was centred and scaled to fill
      // the frame, a giant word across its members (docs/specs/020-import-export/mermaid.md).
      textAlignY: 'top' as const,
      textAlignX: 'left' as const,
      textSize: look?.textSize ?? ('sm' as const),
      textBold: true,
      padding: 'lg' as const,
    };
  });
  const freeNodes = graphToElements(
    { nodes: graph.nodes.filter((n) => !clusterOf.has(n.id)), edges: [] },
    makeEdgeId,
    look,
  ).filter(isBoxed);

  const frameIds = new Set(frames.map((f) => f.id));
  const project = (id: string) => clusterOf.get(id) ?? id;
  const contractedArrows: Element[] = [];
  graph.edges.forEach((e, i) => {
    const from = project(e.from);
    const to = project(e.to);
    if (from === to) return;
    // Its label kept, so the gap between the ranks it crosses fits it (auto-layout.ts).
    contractedArrows.push(edgeToArrow({ from, to, label: e.label }, `contracted-${i}`));
  });

  // In the order the graph wrote them, a group where its first member was: a loop is broken where it was written
  // to start, not at whichever group came first (frames listed ahead of the free nodes started every loop at one).
  const written = new Map(graph.nodes.map((n, i) => [n.id, i] as const));
  const at = (el: BoxedElement) =>
    Math.min(
      ...(frameIds.has(el.id)
        ? clusters.find((c) => c.id === el.id)!.members.map((m) => written.get(m) ?? Infinity)
        : [written.get(el.id) ?? Infinity]),
    );
  const blocks = [...frames, ...freeNodes].sort((a, b) => at(a) - at(b));
  // A group no line joins to the rest (two Kubernetes namespaces, two Mermaid subgraphs with no edge between them) is
  // left where it started by the layout, at the origin over every other such group and the placed content: swept
  // into rows below that content, as loose nodes are, before its members move in.
  const contracted = sweepEdgelessNodes(
    autoLayoutElements([...blocks, ...contractedArrows], {
      direction,
      fixedSizeIds: new Set([...frameIds, ...sized]),
    }),
  );
  const placedById = new Map(contracted.filter(isBoxed).map((el) => [el.id, el]));

  // 3. Expand: shift each cluster's members into its placed frame.
  const placedNodes: BoxedElement[] = freeNodes.map((n) => placedById.get(n.id) ?? n);
  const placedFrames: BoxedElement[] = [];
  for (const c of clusters) {
    const placed = placedById.get(c.id)!;
    const members = memberEls.get(c.id)!;
    const b = bbox(members);
    // The lead was laid out both sides, so the contracted layout lined the members up on the frame's middle; the
    // heading needs it on its own side only. Given back on the far side, a long heading no longer framed two boxes
    // in twice the room they need.
    // An edge to or from the group itself leaves its frame's middle, which must stay on the members' line: kept
    // centred there.
    const framed = graph.edges.some((e) => e.from === c.id || e.to === c.id);
    const frame =
      (direction ?? 'TB') === 'TB' && !framed
        ? { ...placed, width: placed.width - lead.get(c.id)! }
        : placed;
    placedFrames.push(frame);
    const dx = frame.x + FRAME_PAD + lead.get(c.id)! - b.x;
    const dy = frame.y + (footHeadings ? FRAME_PAD : FRAME_TOP) - b.y;
    for (const m of members) placedNodes.push({ ...m, x: m.x + dx, y: m.y + dy });
  }

  // 3b. Within each group, order members that share a rank by where their
  // outside neighbours ended up, so edges into the group don't cross it.
  orderMembersByNeighbours(clusters, placedNodes, placedFrames, graph, direction ?? 'TB', foldRank);
  // 3c. A row of members with no lines among them sits by the outside nodes they link to. Twice: a row seated by
  // another that then moved (services by their stores, before the stores were seated by them) sat a notch off it.
  for (let pass = 0; pass < SEAT_PASSES; pass++)
    seatMembersByNeighbours(
      placedNodes,
      placedFrames,
      clusterOf,
      graph,
      direction ?? 'TB',
      FRAME_PAD,
    );
  // 3d. Groups stacked down the flow keep the spine straight: a stage's one entry lines up with what feeds it. Before
  // 3e: it moves a stage's members, and a node seated by them first was left behind.
  lineUpStackedFrames(placedFrames, placedNodes, clusterOf, graph, direction ?? 'TB');
  // 3e. Each node outside the groups that members link to sits by those members, not by the group's middle.
  seatByMembers(placedNodes, placedFrames, clusterOf, graph, direction ?? 'TB');

  // 4. Real arrows over the final geometry: every edge whose endpoints name
  // a node or a frame, re-anchored to the sides that face. Self-loops are
  // kept (the clusterless graphToElements path keeps them, and dropping
  // them here made a diagram lose its self-edges the moment it gained a
  // subgraph); reanchorArrow degrades to the same s -> n anchors the plain
  // path uses when both centers coincide.
  const known = new Set([...placedNodes.map((n) => n.id), ...frameIds]);
  const centers = new Map<string, Pt>(
    [...placedNodes, ...placedFrames].map((el) => [
      el.id,
      { x: el.x + el.width / 2, y: el.y + el.height / 2 },
    ]),
  );
  const arrows: ArrowElement[] = graph.edges
    .filter((e) => known.has(e.from) && known.has(e.to))
    .map((e) => reanchorArrow(edgeToArrow(e, makeEdgeId()), centers, direction ?? 'TB'));
  // An edge to or from a group leaves its frame facing the other end.
  const faced = faceGroupEdges(arrows, placedFrames, placedNodes, direction ?? 'TB');

  // Frames first so they render behind their members. The final sweep only
  // catches free nodes with no edges at all — frames and cluster members
  // are deliberately placed, so they're exempt.
  const deliberate = new Set([...frameIds, ...clusterOf.keys()]);
  return bowReciprocalEdges(
    sweepEdgelessNodes([...placedFrames, ...placedNodes, ...faced], deliberate),
  );
}

// A group's members that no arrow inside the group touches (the usual case: a
// "Core services" box of peers wired only to things outside it). Row-wrapping
// them like loose content scattered them into a grid; line them up across the
// flow instead, beside whatever the group's own arrows placed, so arrows from
// outside reach each one without crossing another.
function lineUpLoose(
  members: BoxedElement[],
  wired: Set<string>,
  direction: LayoutDirection,
): BoxedElement[] {
  const placed = members.filter((m) => wired.has(m.id));
  const loose = members.filter((m) => !wired.has(m.id));
  if (loose.length === 0) return members;
  const block = placed.length ? bbox(placed) : null;
  const pos = new Map<string, Pt>();
  let cursor = block
    ? (direction === 'TB' ? block.x + block.width : block.y + block.height) + SIBLING_GAP
    : 0;
  // Centred on one line, not aligned by an edge: a rank is its members'
  // shared main-axis centre, which orderMembersByNeighbours groups by.
  const main = block ? (direction === 'TB' ? block.y : block.x) : 0;
  const mainLen = (m: BoxedElement) => (direction === 'TB' ? m.height : m.width);
  const band = Math.max(...loose.map(mainLen));
  for (const m of loose) {
    const along = main + (band - mainLen(m)) / 2;
    pos.set(m.id, direction === 'TB' ? { x: cursor, y: along } : { x: along, y: cursor });
    cursor += (direction === 'TB' ? m.width : m.height) + SIBLING_GAP;
  }
  return members.map((m) => {
    const p = pos.get(m.id);
    return p ? { ...m, x: p.x, y: p.y } : m;
  });
}

// Reorders, in place, each group's members that share a rank (same main-axis
// centre) by the mean cross position of their neighbours outside the group.
// The slots stay where they are: the members are re-packed into the same span
// with the same gaps, so the frame still fits.
function orderMembersByNeighbours(
  clusters: GraphCluster[],
  nodes: BoxedElement[],
  frames: BoxedElement[],
  graph: DiagramGraph,
  direction: LayoutDirection,
  foldRank: ReadonlyMap<string, number>,
): void {
  const index = new Map(nodes.map((n, i) => [n.id, i]));
  const byId = new Map([...nodes, ...frames].map((el) => [el.id, el]));
  const cross = (el: BoxedElement) =>
    direction === 'TB' ? el.x + el.width / 2 : el.y + el.height / 2;
  const mainOf = (el: BoxedElement) =>
    Math.round(direction === 'TB' ? el.y + el.height / 2 : el.x + el.width / 2);
  const crossStart = (el: BoxedElement) => (direction === 'TB' ? el.x : el.y);
  const crossLen = (el: BoxedElement) => (direction === 'TB' ? el.width : el.height);
  for (const c of clusters) {
    const inside = new Set(c.members);
    // In a folded group, a rank's column also runs down every row of the fold: only members that shared a rank before
    // it (a side step with its step) trade places, or the chain zig-zagged from row to row.
    const ranks = new Map<string, BoxedElement[]>();
    for (const id of c.members) {
      const el = nodes[index.get(id)!]!;
      const k = `${mainOf(el)}|${foldRank.get(id) ?? ''}`;
      (ranks.get(k) ?? ranks.set(k, []).get(k)!).push(el);
    }
    for (const rank of ranks.values()) {
      if (rank.length < 2) continue;
      rank.sort((a, b) => crossStart(a) - crossStart(b));
      const gaps = rank
        .slice(1)
        .map((el, i) => crossStart(el) - crossStart(rank[i]!) - crossLen(rank[i]!));
      const outsideOf = (el: BoxedElement) => {
        const outside: number[] = [];
        for (const e of graph.edges) {
          const other = e.from === el.id ? e.to : e.to === el.id ? e.from : null;
          if (other === null || inside.has(other)) continue;
          const o = byId.get(other);
          if (o) outside.push(cross(o));
        }
        return outside;
      };
      const rowLinks = rank.map((el) => outsideOf(el).length);
      const keyed = rank.map((el, i) => {
        const outside = outsideOf(el);
        const key = isRowHub(outside.length, rowLinks)
          ? Infinity
          : outside.length
            ? outside.reduce((a, b) => a + b, 0) / outside.length
            : cross(el);
        return { el, key, i };
      });
      keyed.sort((a, b) => a.key - b.key || a.i - b.i);
      let cursor = crossStart(rank[0]!);
      keyed.forEach(({ el }, k) => {
        const moved = direction === 'TB' ? { ...el, x: cursor } : { ...el, y: cursor };
        nodes[index.get(el.id)!] = moved;
        byId.set(el.id, moved);
        cursor += crossLen(el) + (gaps[k] ?? 0);
      });
    }
  }
}

// Whether a group's members were placed again: any box moved from where its own layout put it.
function moved(before: readonly BoxedElement[], after: readonly BoxedElement[]): boolean {
  const at = new Map(before.map((b) => [b.id, b]));
  return after.some((b) => {
    const was = at.get(b.id);
    return !was || was.x !== b.x || was.y !== b.y;
  });
}
