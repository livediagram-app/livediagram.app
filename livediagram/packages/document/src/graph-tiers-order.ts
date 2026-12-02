// The order of each tier row (docs/specs/015-api/mcp-server.md §4.7 "Systems sit in tiers"): a few sweeps of the
// barycentre ordering, a group kept together, a store at its owner's place, a line within a row running forward.
// A fixed handful of sweeps, each linear in the graph.

import type { GraphEdge } from './graph-authoring';
import type { TierRole } from './graph-tiers-roles';

// A row of nodes; a side row stands as a column beside the others (outside systems to one side).
export type Row = { ids: string[]; side?: boolean };

// Ordering sweeps (down then up counts as one), and the most services one row holds before a second row opens.
const SWEEPS = 3;
export const ROW_MAX = 8;

export type TierContext = {
  edges: readonly GraphEdge[];
  groupOf: ReadonlyMap<string, string>;
  roles: ReadonlyMap<string, TierRole>;
  owners: ReadonlyMap<string, string[]>;
  rowKey: ReadonlyMap<string, string>;
};

/** Orders `rows` in place, and splits a services row past `rowMax` (ROW_MAX) into several. */
export function orderTiers(
  rows: Row[],
  ctx: TierContext,
  rowMax = ROW_MAX,
  entries?: ReadonlySet<string>,
): void {
  const { edges, groupOf, roles, owners } = ctx;
  const neighbours = new Map<string, string[]>();
  for (const r of rows) for (const id of r.ids) neighbours.set(id, []);
  for (const e of edges) {
    if (e.from === e.to) continue;
    neighbours.get(e.from)?.push(e.to);
    neighbours.get(e.to)?.push(e.from);
  }
  const index = new Map<string, number>();
  const reindex = () =>
    rows.forEach((r) => r.ids.forEach((id, i) => index.set(id, i / Math.max(1, r.ids.length - 1))));
  reindex();
  const reorder = (row: Row) => {
    const key = new Map(
      row.ids.map((id) => {
        const near = neighbours.get(id)!;
        return [
          id,
          near.length ? near.reduce((s, o) => s + index.get(o)!, 0) / near.length : index.get(id)!,
        ];
      }),
    );
    // A store under its owner: its owner's place, so it lines up beneath.
    for (const id of row.ids) {
      const own = owners.get(id);
      if (roles.get(id) === 'store' && own?.length === 1) key.set(id, index.get(own[0]!)!);
    }
    // A group's members together at their mean place, a top-level group's nested groups inside its block.
    const top = (id: string) => groupOf.get(id)?.split('/')[0];
    const meanOver = (inGroup: (m: string) => boolean) => {
      const ms = row.ids.filter(inGroup);
      return ms.reduce((s, m) => s + key.get(m)!, 0) / ms.length;
    };
    const topKey = new Map<string, number>();
    const pathKey = new Map<string, number>();
    for (const id of row.ids) {
      const [t, g] = [top(id), groupOf.get(id)];
      if (t !== undefined && !topKey.has(t))
        topKey.set(
          t,
          meanOver((m) => top(m) === t),
        );
      if (g !== undefined && !pathKey.has(g))
        pathKey.set(
          g,
          meanOver((m) => groupOf.get(m) === g),
        );
    }
    const at = new Map(row.ids.map((id, i) => [id, i]));
    const k = (id: string) => {
      const t = top(id);
      return t === undefined ? key.get(id)! : topKey.get(t)!;
    };
    const kp = (id: string) => {
      const g = groupOf.get(id);
      return g === undefined ? key.get(id)! : pathKey.get(g)!;
    };
    row.ids.sort(
      (p, q) =>
        k(p) - k(q) ||
        (top(p) ?? '').localeCompare(top(q) ?? '') ||
        kp(p) - kp(q) ||
        (groupOf.get(p) ?? '').localeCompare(groupOf.get(q) ?? '') ||
        key.get(p)! - key.get(q)! ||
        at.get(p)! - at.get(q)!,
    );
    row.ids = flowOrder(row.ids, edges, groupOf);
    reindex();
  };
  const sweep = () => {
    for (const r of rows) reorder(r);
    for (const r of [...rows].reverse()) reorder(r);
  };
  for (let s = 0; s < SWEEPS; s++) sweep();
  // A services row past ROW_MAX opens a second (with its own stores beneath) once ordered, then settles once more.
  const count = rows.length;
  splitWideRows(rows, ctx.rowKey, owners, rowMax, groupOf, entries);
  if (rows.length !== count) {
    reindex();
    sweep();
  }
  // Each row's stores follow their owners as the rows above finally stand.
  const isStoreRow = (r: Row) => r.ids.every((id) => roles.get(id) === 'store');
  for (const r of rows) if (isStoreRow(r)) reorder(r);
}

// A row in its order, except that a line between two nodes of one row (of one group, or neither in a group) runs
// forward: the load balancer before the gateway it feeds. Kahn's ordering, taking the earliest ready node each time,
// so the barycentre order stands wherever no line says otherwise; a cycle leaves its nodes where they were.
export function flowOrder(
  ids: readonly string[],
  edges: readonly { from: string; to: string }[],
  groupOf: ReadonlyMap<string, string>,
): string[] {
  const inRow = new Set(ids);
  const before = new Map(ids.map((id) => [id, new Set<string>()]));
  for (const e of edges)
    if (
      e.from !== e.to &&
      inRow.has(e.from) &&
      inRow.has(e.to) &&
      groupOf.get(e.from) === groupOf.get(e.to)
    )
      before.get(e.to)!.add(e.from);
  if ([...before.values()].every((b) => b.size === 0)) return [...ids];
  const out: string[] = [];
  const left = [...ids];
  while (left.length) {
    const i = left.findIndex((id) => [...before.get(id)!].every((b) => !left.includes(b)));
    out.push(...left.splice(i === -1 ? 0 : i, 1));
  }
  return out;
}

// A services row longer than `rowMax` splits into rows of at most that many, in their order, each followed by a row of
// the stores its services own (a store whose owner is in no services row goes with the last). Services in a group
// stay together in its frame: their rows stand one after another and the stores row follows them all. Given `entries`
// (the services the rows above call), ungrouped services split instead into those called from above, then the rest,
// which hear of the work from them. Split in place.
// A grouped row split evenly may split a group over two rows; another group sharing one of those rows then stands
// inside the split group's frame (run 19's ML under the Core Services frame). Such members take a row of their own,
// after the rest.
/** Whether every one of `ids` sits in one top-level group. */
export function oneGroup(ids: readonly string[], groupOf: ReadonlyMap<string, string>): boolean {
  return (
    ids.length > 0 &&
    ids.every((id) => groupOf.has(id)) &&
    new Set(ids.map((id) => groupOf.get(id)!.split('/')[0])).size === 1
  );
}

function apartFromSplitGroups(
  chunks: string[][],
  groupOf: ReadonlyMap<string, string>,
): string[][] {
  const top = (id: string) => groupOf.get(id)?.split('/')[0];
  const rowsOf = new Map<string | undefined, Set<number>>();
  chunks.forEach((c, i) =>
    c.forEach((id) => (rowsOf.get(top(id)) ?? rowsOf.set(top(id), new Set()).get(top(id))!).add(i)),
  );
  const split = (g: string | undefined) => g !== undefined && rowsOf.get(g)!.size > 1;
  const moved: string[] = [];
  const kept = chunks.map((c) => {
    if (!c.some((id) => split(top(id)))) return c;
    moved.push(...c.filter((id) => !split(top(id))));
    return c.filter((id) => split(top(id)));
  });
  return moved.length ? [...kept, moved] : chunks;
}

export function splitWideRows(
  rows: Row[],
  rowKey: ReadonlyMap<string, string>,
  owners: ReadonlyMap<string, string[]>,
  rowMax = ROW_MAX,
  groupOf: ReadonlyMap<string, string> = new Map(),
  entries?: ReadonlySet<string>,
): void {
  const at = rows.findIndex((r) => rowKey.get(r.ids[0]!) === 'service');
  if (at === -1 || rows[at]!.ids.length <= rowMax) return;
  const services = rows[at]!.ids;
  const parts = Math.ceil(services.length / rowMax);
  const size = Math.ceil(services.length / parts);
  const called = entries ? services.filter((id) => entries.has(id)) : [];
  const grouped = services.some((id) => groupOf.has(id));
  const byEntries = [called, services.filter((id) => !entries?.has(id))].filter(
    (c) => c.length > 0,
  );
  const chunks = grouped
    ? apartFromSplitGroups(
        entries && oneGroup(services, groupOf)
          ? byEntries
          : Array.from({ length: parts }, (_, i) => services.slice(i * size, (i + 1) * size)),
        groupOf,
      )
    : entries
      ? [called, services.filter((id) => !entries.has(id))].filter((c) => c.length > 0)
      : Array.from({ length: parts }, (_, i) => services.slice(i * size, (i + 1) * size));
  const next = rows[at + 1];
  const storeRow = next && rowKey.get(next.ids[0]!) === 'service:store' ? next : null;
  const chunkOf = new Map(chunks.flatMap((c, i) => c.map((id) => [id, i] as const)));
  const storesOf = (i: number) =>
    (storeRow?.ids ?? []).filter((id) => {
      const c = chunkOf.get(owners.get(id)?.[0] ?? '');
      return c === undefined ? i === chunks.length - 1 : c === i;
    });
  const replaced: Row[] = grouped
    ? [...chunks.map((ids) => ({ ids })), ...(storeRow ? [{ ids: storeRow.ids }] : [])]
    : chunks.flatMap((chunk, i) => {
        const stores = storesOf(i);
        return [{ ids: chunk }, ...(stores.length ? [{ ids: stores }] : [])];
      });
  rows.splice(at, storeRow ? 2 : 1, ...replaced);
}

/**
 * `rows` with each node that `stands` beside its one neighbour moved into that neighbour's row, just after it: an
 * outside system its single user calls, a store a gateway alone uses. Neither is in a group.
 * Null when none moves.
 */
export function besideUsers(
  rows: readonly Row[],
  neighbours: ReadonlyMap<string, readonly string[]>,
  groupOf: ReadonlyMap<string, string>,
  stands: (id: string) => boolean,
): Row[] | null {
  const out = rows.map((r) => ({ ...r, ids: [...r.ids] }));
  let moved = false;
  for (const r of rows)
    for (const id of r.ids) {
      const near = neighbours.get(id) ?? [];
      const user = near[0];
      // (Ungrouped users only: beside a framed one it would stand past the frame's end, far from its user.)
      if (
        !stands(id) ||
        groupOf.has(id) ||
        new Set(near).size !== 1 ||
        user === undefined ||
        groupOf.has(user)
      )
        continue;
      const to = out.find((o) => o.ids.includes(user));
      const from = out.find((o) => o.ids.includes(id))!;
      if (!to || to === from || to.side) continue;
      from.ids.splice(from.ids.indexOf(id), 1);
      to.ids.splice(to.ids.indexOf(user) + 1, 0, id);
      moved = true;
    }
  return moved ? out.filter((r) => r.ids.length > 0) : null;
}
