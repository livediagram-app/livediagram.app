// The roles a system diagram's nodes play (docs/specs/015-api/mcp-server.md §4.7 "Systems sit in tiers"), read from
// their shapes, their labels and where the lines run, and the tier rows those roles give: what enters the system at
// the top, its gateways, its services, each data store beside the service that owns it, the shared queues and streams,
// and the outside systems it calls at the foot. Pure, linear in the graph.

import type { GraphEdge, GraphNode } from './graph-authoring';

export type TierRole = 'client' | 'gateway' | 'service' | 'store' | 'queue' | 'external';

// Labels that name a role a shape alone does not say.
const STORE_WORD =
  /\b(db|database|datastore|data store|cache|redis|postgres(ql)?|mysql|mongo(db)?|dynamo(db)?|cassandra|elasticsearch|warehouse|bucket|s3|blob|index)\b/i;
const QUEUE_WORD =
  /\b(topic|topics|events|queue|queues|stream|streams|kafka|bus|pub ?\/? ?sub|kinesis|sqs|sns|rabbitmq|nats|event hub|broker)\b/i;
const GATEWAY_WORD =
  /\b(gateway|load ?balancer|lb|alb|elb|proxy|cdn|ingress|edge|bff|router|nginx|envoy|waf|firewall|api ?management)\b/i;
const EXTERNAL_WORD = /\b(third[- ]part(y|ies)|external|vendor|provider|partner)\b/i;
const CLIENT_WORD =
  /\b(app|apps|client|clients|browser|web|mobile|ios|android|desktop|user|users|customer|customers|console|portal|frontend|front end|spa)\b/i;

/** Each node's role. Groups whose label names a role (a "Third parties" group) lend it to their members. */
export function tierRoles(
  nodes: readonly GraphNode[],
  edges: readonly GraphEdge[],
  groupLabelOf: (id: string) => string | undefined,
): Map<string, TierRole> {
  const ins = new Map<string, number>();
  for (const e of edges) if (e.from !== e.to) ins.set(e.to, (ins.get(e.to) ?? 0) + 1);
  const roles = new Map<string, TierRole>();
  for (const n of nodes) {
    const label = n.label ?? n.id;
    const group = groupLabelOf(n.id) ?? '';
    const role: TierRole =
      n.shape === 'cylinder' || (STORE_WORD.test(label) && !QUEUE_WORD.test(label))
        ? 'store'
        : n.shape === 'cloud' || EXTERNAL_WORD.test(group)
          ? 'external'
          : n.shape === 'parallelogram' || QUEUE_WORD.test(label)
            ? 'queue'
            : n.shape === 'actor' || (!ins.get(n.id) && CLIENT_WORD.test(label))
              ? 'client'
              : GATEWAY_WORD.test(label)
                ? 'gateway'
                : 'service';
    roles.set(n.id, role);
  }
  return roles;
}

/** Whether the roles make a system diagram the tiers suit: services with data stores, queues or outside systems. */
export function isSystemDiagram(roles: ReadonlyMap<string, TierRole>): boolean {
  let services = 0;
  let infra = 0;
  for (const r of roles.values()) {
    if (r === 'service' || r === 'gateway') services++;
    else if (r === 'store' || r === 'queue' || r === 'external') infra++;
  }
  return services >= 3 && infra >= 2;
}

// The order the tiers run in, top to bottom (left to right across). A store's row follows its owner's.
export const TIER_ORDER: readonly TierRole[] = [
  'client',
  'gateway',
  'service',
  'queue',
  'external',
];

/**
 * Each store's owner: the one node that is not a store it shares lines with, or, shared by several, every one of
 * them. A store no line joins has none.
 */
export function storeOwners(
  roles: ReadonlyMap<string, TierRole>,
  edges: readonly GraphEdge[],
): Map<string, string[]> {
  const owners = new Map<string, string[]>();
  for (const e of edges) {
    for (const [store, other] of [
      [e.to, e.from],
      [e.from, e.to],
    ] as const) {
      if (roles.get(store) !== 'store' || !roles.has(other) || roles.get(other) === 'store')
        continue;
      const list = owners.get(store) ?? owners.set(store, []).get(store)!;
      if (!list.includes(other)) list.push(other);
    }
  }
  return owners;
}
