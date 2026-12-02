// Systems sit in tiers (docs/specs/015-api/mcp-server.md §4.7 "Systems sit in tiers"): a system diagram laid out as
// architects draw one, not as a chain of steps. Rows down the page (columns across it): what enters the system, its
// gateways, its services side by side, each service's own data stores directly beneath it, the shared queues and
// streams in a band below, and the outside systems it calls at the foot, each under its caller. A group's members
// share one row and sit together in its frame. Within each row the nodes are ordered by where their lines go
// (graph-tiers-order.ts), then placed as near those lines as the row allows.

import { graphToElements, type DiagramGraph, type GraphLook } from './graph-authoring';
import {
  isSystemDiagram,
  storeOwners,
  TIER_ORDER,
  tierRoles,
  type TierRole,
} from './graph-tiers-roles';
import { ARRANGE_MAX_TRIES, arrangements, keepBest } from './graph-tiers-arrange';
import { besideUsers, oneGroup, orderTiers, ROW_MAX, type Row } from './graph-tiers-order';
import { blockPlacer } from './graph-tiers-blocks';
import { placer } from './graph-tiers-place';
import { isBoxed, type BoxedElement, type Element } from './index';
import { screenFit } from './graph-wrap';
import { unionRects } from '@liveworkspace/model-core/geometry-primitives';

// Past this many nodes the tiers are not tried (the flow layout is cheaper and a system that large has no one shape).
export const TIERS_MAX_NODES = 80;
// Joins the groups of a node's path.
export const PATH_SEP = '/';
// The fewest services that are also tried in two rows, and the largest graph that tries them (past it, one way only).
const SPLIT_MIN = 6;
const SPLIT_MAX_NODES = 32;

/**
 * The graph in tiers, or null when it is not a system diagram the tiers suit (too few services and pieces of
 * infrastructure, a line to a group itself, or too large). `axis` TB runs the tiers down the page, LR across it.
 */
export function layoutTiers(
  graph: DiagramGraph,
  opts: { axis: 'TB' | 'LR'; look?: GraphLook; makeEdgeId?: () => string },
): Element[] | null {
  return tierOptions(graph, opts, 1)?.[0] ?? null;
}

/** The `keep` best tier layouts by their straight-line score (graph-tiers-arrange.ts), best first; null as above. */
export function tierOptions(
  graph: DiagramGraph,
  opts: { axis: 'TB' | 'LR'; look?: GraphLook; makeEdgeId?: () => string },
  keep: number,
): Element[][] | null {
  const { axis, look } = opts;
  const makeEdgeId = opts.makeEdgeId ?? (() => crypto.randomUUID());
  if (graph.nodes.length > TIERS_MAX_NODES || graph.nodes.length < 6) return null;
  const clusters = graph.clusters ?? [];
  const clusterIds = new Set(clusters.map((c) => c.id));
  if (graph.edges.some((e) => clusterIds.has(e.from) || clusterIds.has(e.to))) return null;
  const nodeIds = new Set(graph.nodes.map((n) => n.id));
  // Groups nest (auto-layout-cluster-nesting.ts): each node's group is its path of groups, outermost first
  // ("cloud/vpc/subnet"), so two nodes share a group only when they share the whole path, and a group's nested groups
  // stand inside its block.
  const parentOf = new Map<string, string>();
  for (const c of clusters)
    for (const m of c.members)
      if (clusterIds.has(m) && m !== c.id && !parentOf.has(m)) parentOf.set(m, c.id);
  const pathOf = (cluster: string): string[] => {
    const path = [cluster];
    for (
      let p = parentOf.get(cluster);
      p !== undefined && path.length <= clusters.length;
      p = parentOf.get(p)
    )
      path.unshift(p);
    return path;
  };
  const groupOf = new Map<string, string>();
  for (const c of clusters)
    for (const m of c.members)
      if (nodeIds.has(m) && !groupOf.has(m)) groupOf.set(m, pathOf(c.id).join(PATH_SEP));
  const labelOf = new Map(clusters.map((c) => [c.id, c.label ?? c.id]));
  const edges = graph.edges.filter((e) => nodeIds.has(e.from) && nodeIds.has(e.to));
  const roles = tierRoles(graph.nodes, edges, (id) => {
    const g = groupOf.get(id);
    return g === undefined
      ? undefined
      : g
          .split(PATH_SEP)
          .map((c) => labelOf.get(c))
          .join(' ');
  });
  if (!isSystemDiagram(roles)) return null;
  const owners = storeOwners(roles, edges);

  // 1. Rows. A group's members all join the row most of them would take (the first member's on a tie).
  const tierOf = (id: string): TierRole => {
    const r = roles.get(id)!;
    if (r !== 'store') return r;
    // A store sits in its own row under its owners' tier, or with the services when no line joins it.
    const own = owners.get(id);
    const ownerRole = own?.length ? roles.get(own[0]!)! : 'service';
    return ownerRole === 'store' ? 'service' : ownerRole;
  };
  const rowKey = new Map<string, string>();
  for (const n of graph.nodes)
    rowKey.set(n.id, `${tierOf(n.id)}${roles.get(n.id) === 'store' ? ':store' : ''}`);
  // Each node's own row, before its group's: a group whose members' own rows differ may stand as a block of them.
  const ownKey = new Map(rowKey);
  // A top-level group, nested groups and all, takes one row.
  const topOf = (id: string) => groupOf.get(id)?.split(PATH_SEP)[0];
  for (const top of new Set(graph.nodes.map((n) => topOf(n.id)))) {
    if (top === undefined) continue;
    const members = graph.nodes.map((n) => n.id).filter((id) => topOf(id) === top);
    const count = new Map<string, number>();
    for (const m of members) count.set(rowKey.get(m)!, (count.get(rowKey.get(m)!) ?? 0) + 1);
    let best = rowKey.get(members[0]!)!;
    for (const [k, n] of count) if (n > count.get(best)!) best = k;
    for (const m of members) rowKey.set(m, best);
  }
  const keys = TIER_ORDER.flatMap((t) => [t, `${t}:store`]);
  const rows: Row[] = keys
    .map((k) => ({ ids: graph.nodes.map((n) => n.id).filter((id) => rowKey.get(id) === k) }))
    .filter((r) => r.ids.length > 0);

  // 2. Order within rows (graph-tiers-order.ts): the services in one row up to ROW_MAX, and in two as well where there
  // are SPLIT_MIN or more (two rows of four fit a screen far better than one row of eight).
  const ctx = { edges, groupOf, roles, owners, rowKey };
  const services = rows.find((r) => rowKey.get(r.ids[0]!) === 'service')?.ids.length ?? 0;
  const split = services >= SPLIT_MIN && graph.nodes.length <= SPLIT_MAX_NODES;
  const rowMaxes = [ROW_MAX, ...(split ? [Math.ceil(services / 2)] : [])].filter(
    (m, i, all) => all.indexOf(m) === i,
  );
  const neighbours = new Map<string, string[]>(graph.nodes.map((n) => [n.id, []]));
  for (const e of edges) {
    if (e.from === e.to) continue;
    neighbours.get(e.from)!.push(e.to);
    neighbours.get(e.to)!.push(e.from);
  }
  // An outside system with one user, or a store a gateway or client alone uses, may stand beside that user instead.
  const stands = (id: string) =>
    roles.get(id) === 'external' ||
    (roles.get(id) === 'store' &&
      (owners.get(id) ?? []).every((o) => roles.get(o) !== 'service' && roles.get(o) !== 'store'));
  // The services the rows above call: a wide row may split into those, then the services that hear from them.
  const servicesAt = rows.findIndex((r) => rowKey.get(r.ids[0]!) === 'service');
  const above = new Set(rows.slice(0, Math.max(0, servicesAt)).flatMap((r) => r.ids));
  const entries = new Set(edges.filter((e) => above.has(e.from)).map((e) => e.to));
  const splits: { rowMax: number; entries?: ReadonlySet<string> }[] = [
    ...rowMaxes.map((rowMax) => ({ rowMax })),
    ...(split ? [{ rowMax: Math.ceil(services / 2), entries }] : []),
  ];
  const orders = splits.flatMap(({ rowMax, entries: by }) => {
    const copy = rows.map((r) => ({ ids: [...r.ids] }));
    orderTiers(copy, ctx, rowMax, by);
    const beside = besideUsers(copy, neighbours, groupOf, stands);
    return (beside ? [copy, beside] : [copy]).map((o) =>
      Object.assign(o, { byEntries: by !== undefined }),
    );
  });

  // 3. Place (graph-tiers-place.ts), choosing how the rows below the services stand (graph-tiers-arrange.ts).
  const laid = graphToElements({ nodes: graph.nodes, edges }, makeEdgeId, look);
  const placeCtx = { axis, look, groupOf, roles, owners, neighbours, clusters };
  const place = placer(laid, placeCtx);
  // The tries shared between the orders, so trying the services in two rows costs no more.
  // A group whose members play different parts may stand as a block, in rows of its own (graph-tiers-blocks.ts).
  const mixed = [...new Set([...groupOf.values()].map((g) => g.split(PATH_SEP)[0]))].some(
    (top) =>
      new Set(graph.nodes.filter((n) => topOf(n.id) === top).map((n) => ownKey.get(n.id))).size > 1,
  );
  const places = mixed ? [place, blockPlacer(laid, placeCtx, ownKey, keys)] : [place];
  const tries = Math.floor(ARRANGE_MAX_TRIES / (orders.length * places.length));
  const kept = places.flatMap((pl) =>
    orders.flatMap((o) =>
      arrangements(o, pl, rowKey, groupOf, neighbours, tries).map((k) =>
        Object.assign(k, { byEntries: o.byEntries }),
      ),
    ),
  );
  // Never a drawing whose group frames overlap (a group split over two rows, another group's row under its first):
  // unless every one does.
  const apart = kept.filter((k) => !framesOverlap(k.els));
  const pool = apart.length ? apart : kept;
  // A services row all in one group split by who calls it (graph-tiers-order.ts) is one more option, drawn beside
  // the best of the rest rather than in place of one of them, and only where it opens larger than all of them.
  const servicesRow = rows.filter((r) => rowKey.get(r.ids[0]!) === 'service').flatMap((r) => r.ids);
  const byCallers = oneGroup(servicesRow, groupOf);
  const fresh = (k: { byEntries: boolean }) => byCallers && k.byEntries;
  const picked = keepBest(
    pool.filter((k) => !fresh(k)),
    keep,
  );
  const best = keep > 1 ? pool.filter(fresh).sort((p, q) => q.score - p.score)[0] : undefined;
  // Offered for its fit: only where it opens larger than every option kept, each drawn costing a routing.
  const fits = (k: { els: Element[] }) => screenFit(unionRects(k.els.filter(isBoxed))!);
  if (best && picked.every((k) => fits(best) > fits(k))) picked.push(best);
  return picked.map((k) => k.els);
}

/** Whether two frames overlap with neither inside the other. */
export function framesOverlap(els: readonly Element[]): boolean {
  const frames = els.filter(
    (el): el is BoxedElement => isBoxed(el) && el.type === 'shape' && el.shape === 'frame',
  );
  const inside = (a: BoxedElement, b: BoxedElement) =>
    a.x >= b.x && a.y >= b.y && a.x + a.width <= b.x + b.width && a.y + a.height <= b.y + b.height;
  return frames.some((a, i) =>
    frames
      .slice(i + 1)
      .some(
        (b) =>
          a.x < b.x + b.width &&
          b.x < a.x + a.width &&
          a.y < b.y + b.height &&
          b.y < a.y + a.height &&
          !inside(a, b) &&
          !inside(b, a),
      ),
  );
}
