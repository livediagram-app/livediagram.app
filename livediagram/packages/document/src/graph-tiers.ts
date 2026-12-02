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
import { arrangeTiers } from './graph-tiers-arrange';
import { orderTiers, type Row } from './graph-tiers-order';
import { placer } from './graph-tiers-place';
import type { Element } from './index';

// Past this many nodes the tiers are not tried (the flow layout is cheaper and a system that large has no one shape).
export const TIERS_MAX_NODES = 80;

/**
 * The graph in tiers, or null when it is not a system diagram the tiers suit (too few services and pieces of
 * infrastructure, a line to a group itself, or too large). `axis` TB runs the tiers down the page, LR across it.
 */
export function layoutTiers(
  graph: DiagramGraph,
  opts: { axis: 'TB' | 'LR'; look?: GraphLook; makeEdgeId?: () => string },
): Element[] | null {
  const { axis, look } = opts;
  const makeEdgeId = opts.makeEdgeId ?? (() => crypto.randomUUID());
  if (graph.nodes.length > TIERS_MAX_NODES || graph.nodes.length < 6) return null;
  const clusters = graph.clusters ?? [];
  const clusterIds = new Set(clusters.map((c) => c.id));
  if (graph.edges.some((e) => clusterIds.has(e.from) || clusterIds.has(e.to))) return null;
  const nodeIds = new Set(graph.nodes.map((n) => n.id));
  const groupOf = new Map<string, string>();
  for (const c of clusters)
    for (const m of c.members) if (nodeIds.has(m) && !groupOf.has(m)) groupOf.set(m, c.id);
  const labelOf = new Map(clusters.map((c) => [c.id, c.label ?? c.id]));
  const edges = graph.edges.filter((e) => nodeIds.has(e.from) && nodeIds.has(e.to));
  const roles = tierRoles(graph.nodes, edges, (id) => {
    const g = groupOf.get(id);
    return g === undefined ? undefined : labelOf.get(g);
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
  for (const c of clusters) {
    const members = c.members.filter((m) => groupOf.get(m) === c.id);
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

  // 2. Order within rows (graph-tiers-order.ts).
  orderTiers(rows, { edges, groupOf, roles, owners, rowKey });
  const neighbours = new Map<string, string[]>(graph.nodes.map((n) => [n.id, []]));
  for (const e of edges) {
    if (e.from === e.to) continue;
    neighbours.get(e.from)!.push(e.to);
    neighbours.get(e.to)!.push(e.from);
  }

  // 3. Place (graph-tiers-place.ts), choosing how the rows below the services stand (graph-tiers-arrange.ts).
  const laid = graphToElements({ nodes: graph.nodes, edges }, makeEdgeId, look);
  const place = placer(laid, { axis, look, groupOf, roles, owners, neighbours, clusters });
  return arrangeTiers(rows, place, rowKey, groupOf, neighbours);
}
