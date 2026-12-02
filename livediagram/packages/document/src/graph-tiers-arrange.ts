// How the tier rows finally stand (docs/specs/015-api/mcp-server.md §4.7 "Systems sit in tiers"). The rows below the
// services (the shared queues and streams, the outside systems, a group of data stores) may run in any order, or share
// one row side by side, and a queue between services may stand in their row; every such arrangement is placed and the one that fits the screen best, less what its
// crossing lines and its lines through other groups cost, is kept. Then neighbours in a row swap wherever that scores
// better. Bounded: at most TAIL_MAX rows are rearranged, SWAP_PASSES passes made and ARRANGE_MAX_TRIES arrangements
// placed in all.

import { layoutScore } from './graph-crossings';
import type { Row } from './graph-tiers-order';
import type { Element } from './index';

const TAIL_MAX = 4;
// The fewest queues that keep a band of their own rather than standing between services.
const QUEUE_BAND_MIN = 3;
const SWAP_PASSES = 3;
// The most arrangements placed and scored for one layout, rows rearranged and swaps together: each costs time
// quadratic in the lines, so this bounds the whole search.
export const ARRANGE_MAX_TRIES = 120;

/**
 * The `keep` best arrangements of `rows`, placed, best first: counted straight, so the caller draws them to choose.
 * `rowKey` names each node's row; `groupOf` its group.
 */
export function arrangeTiers(
  rows: readonly Row[],
  place: (rows: readonly Row[]) => Element[],
  rowKey: ReadonlyMap<string, string>,
  groupOf: ReadonlyMap<string, string>,
  neighbours: ReadonlyMap<string, readonly string[]>,
  keep = 1,
): Element[][] {
  return keepBest(arrangements(rows, place, rowKey, groupOf, neighbours), keep).map((k) => k.els);
}

/** Every distinct arrangement tried, placed and scored straight (layoutScore), as `arrangeTiers` chooses among them. */
export function arrangements(
  rows: readonly Row[],
  place: (rows: readonly Row[]) => Element[],
  rowKey: ReadonlyMap<string, string>,
  groupOf: ReadonlyMap<string, string>,
  neighbours: ReadonlyMap<string, readonly string[]>,
  maxTries = ARRANGE_MAX_TRIES,
): Kept[] {
  // A row may move when it is shared infrastructure or outside systems, or stores all framed in groups (a row of
  // ungrouped stores stays beneath its owners).
  const movable = (r: Row) => {
    const key = rowKey.get(r.ids[0]!)!;
    if (key.startsWith('queue') || key.startsWith('external')) return true;
    return key.endsWith(':store') && r.ids.every((id) => groupOf.has(id));
  };
  let cut = rows.length;
  while (cut > 0 && movable(rows[cut - 1]!)) cut--;
  const head = rows.slice(0, cut).map((r) => ({ ids: [...r.ids] }));
  const tail = rows.slice(cut);
  let best = rows.map((r) => ({ ids: [...r.ids] }));
  let bestEls = place(best);
  let bestScore = layoutScore(bestEls);
  let tries = 0;
  const kept: Kept[] = [{ els: bestEls, score: bestScore, side: false }];
  const consider = (cand: Row[]) => {
    if (tries++ >= maxTries) return;
    const els = place(cand);
    const s = layoutScore(els);
    if (s > bestScore) [best, bestEls, bestScore] = [cand, els, s];
    if (!kept.some((k) => k.score === s))
      kept.push({ els, score: s, side: cand.some((r) => r.side) });
  };
  if (tail.length > 1 && tail.length <= TAIL_MAX)
    for (const order of permutations(tail))
      for (const merged of compositions(order))
        consider([...head.map((r) => ({ ids: [...r.ids] })), ...merged]);
  // A band of queues may stand between two rows of services (their publishers above, their readers below), so
  // neither row's lines run past the other's stores to reach it.
  const band = tail.find((r) => rowKey.get(r.ids[0]!)?.startsWith('queue'));
  if (band && band.ids.length >= QUEUE_BAND_MIN)
    for (let i = 1; i < head.length; i++) {
      // (Ungrouped services only: a group's rows share one frame, which a band would cut across.)
      const isServices = (r: Row) =>
        rowKey.get(r.ids[0]!) === 'service' && r.ids.every((id) => !groupOf.has(id));
      if (!isServices(head[i]!) || !head.slice(0, i).some(isServices)) continue;
      consider([
        ...head.slice(0, i).map((r) => ({ ids: [...r.ids] })),
        { ids: byServices(band.ids, head.filter(isServices), neighbours) },
        ...head.slice(i).map((r) => ({ ids: [...r.ids] })),
        ...tail.filter((r) => r !== band).map((r) => ({ ...r, ids: [...r.ids] })),
      ]);
    }
  // A queue between two services may stand in their row, between them, its lines short and level; a band of
  // QUEUE_BAND_MIN or more stays a band of its own, each under the services it serves.
  const queues = rows.flatMap((r) => r.ids).filter((id) => rowKey.get(id) === 'queue').length;
  const inline = queues < QUEUE_BAND_MIN ? inlineQueues(best, rowKey, groupOf, neighbours) : null;
  if (inline) consider(inline);
  // The outside systems may stand in a column to one side instead of a row at the foot.
  const sided: Row[] = best.map((r) =>
    rowKey.get(r.ids[0]!)?.startsWith('external') ? { ids: [...r.ids], side: true } : r,
  );
  if (sided.some((r) => r.side)) consider(sided);

  // Neighbours swap: two of one group, or two in none, so a group stays whole.
  for (let pass = 0; pass < SWAP_PASSES && tries < maxTries; pass++) {
    let moved = false;
    for (let ri = 0; ri < best.length; ri++) {
      for (let i = 0; i + 1 < best[ri]!.ids.length; i++) {
        const ids = best[ri]!.ids;
        const [p, q] = [ids[i]!, ids[i + 1]!];
        if (groupOf.get(p) !== groupOf.get(q)) continue;
        const before = bestScore;
        consider(
          best.map((r, j) =>
            j === ri ? { ...r, ids: ids.map((id, k) => (k === i ? q : k === i + 1 ? p : id)) } : r,
          ),
        );
        if (bestScore > before) moved = true;
      }
    }
    if (!moved) break;
  }
  return kept;
}

export type Kept = { els: Element[]; score: number; side: boolean };

// The `keep` best, best first, the best of the other kind (outside systems at the foot, or beside) always among them
// when `keep` allows: counted straight the two kinds score far apart, and only drawn does one win.
export function keepBest<T extends { score: number; side: boolean }>(
  kept: readonly T[],
  keep: number,
): T[] {
  const sorted = [...kept].sort((p, q) => q.score - p.score);
  const top = sorted[0];
  if (!top || keep <= 0) return [];
  const other = sorted.find((k) => k.side !== top.side);
  const picked = keep > 1 && other ? [top, other] : [top];
  // One of each score: two orders that reach one drawing count once.
  for (const k of sorted)
    if (picked.length < keep && !picked.some((p) => p === k || p.score === k.score)) picked.push(k);
  return picked.sort((p, q) => q.score - p.score);
}

// The rows with each queue in no group moved into the services row, just after the middle of the services it joins;
// null when there is no such queue or no services row.
export function inlineQueues(
  rows: readonly Row[],
  rowKey: ReadonlyMap<string, string>,
  groupOf: ReadonlyMap<string, string>,
  neighbours: ReadonlyMap<string, readonly string[]>,
): Row[] | null {
  const at = rows.findIndex((r) => r.ids.some((id) => rowKey.get(id) === 'service'));
  if (at === -1) return null;
  const services = [...rows[at]!.ids];
  const moving = rows
    .flatMap((r, i) => (i === at ? [] : r.ids))
    .filter((id) => rowKey.get(id) === 'queue' && !groupOf.has(id))
    .filter((id) => (neighbours.get(id) ?? []).some((o) => services.includes(o)));
  if (moving.length === 0) return null;
  for (const q of moving) {
    const places = (neighbours.get(q) ?? [])
      .map((o) => services.indexOf(o))
      .filter((i) => i !== -1)
      .sort((a, b) => a - b);
    // Never between two members of one group: past the group's end, so the queue stays outside its frame.
    let p = places[(places.length - 1) >> 1]! + 1;
    const group = (i: number) => groupOf.get(services[i]!);
    while (p < services.length && group(p) !== undefined && group(p) === group(p - 1)) p++;
    services.splice(p, 0, q);
  }
  const gone = new Set(moving);
  return rows
    .map((r, i) => (i === at ? { ids: services } : { ids: r.ids.filter((id) => !gone.has(id)) }))
    .filter((r) => r.ids.length > 0);
}

// Every order of `rows`, the given one first.
function permutations<T>(items: readonly T[]): T[][] {
  if (items.length <= 1) return [[...items]];
  return items.flatMap((item, i) =>
    permutations([...items.slice(0, i), ...items.slice(i + 1)]).map((rest) => [item, ...rest]),
  );
}

// Every way to run neighbouring rows together into one (1 + 2 + 2 → 5 rows of three, one of all).
function compositions(rows: readonly Row[]): Row[][] {
  const out: Row[][] = [];
  const n = rows.length;
  for (let mask = 0; mask < 1 << (n - 1); mask++) {
    const merged: Row[] = [{ ids: [...rows[0]!.ids] }];
    for (let i = 1; i < n; i++) {
      if (mask & (1 << (i - 1))) merged[merged.length - 1]!.ids.push(...rows[i]!.ids);
      else merged.push({ ids: [...rows[i]!.ids] });
    }
    out.push(merged);
  }
  return out;
}

// `ids` in the order of the services they join in `rows` (each at its mean place across its row, 0 to 1), so a band
// between two rows of services crosses as few of their lines as it can. Ties keep their order.
function byServices(
  ids: readonly string[],
  rows: readonly Row[],
  neighbours: ReadonlyMap<string, readonly string[]>,
): string[] {
  const at = new Map<string, number>();
  for (const r of rows) r.ids.forEach((id, i) => at.set(id, (i + 0.5) / r.ids.length));
  const wish = (id: string) => {
    const near = (neighbours.get(id) ?? []).filter((n) => at.has(n));
    return near.length ? near.reduce((s, n) => s + at.get(n)!, 0) / near.length : 0.5;
  };
  return ids
    .map((id, i) => ({ id, i, w: wish(id) }))
    .sort((p, q) => p.w - q.w || p.i - q.i)
    .map((x) => x.id);
}
