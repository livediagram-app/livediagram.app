// Boxes found by where they sit along one axis: each box filed in the fixed-width buckets its span covers, so a query
// for a span reads only the buckets it covers rather than every box. Used where a pass asks, for each box, which
// others overlap it along an axis (label-fit.ts relax): a scan of every pair was quadratic in the boxes.

type Spanned = { readonly id: string };

// A span over this many buckets (or not finite) is filed once, read by every query, rather than bucket by bucket.
const MAX_BUCKETS = 4_096;

/** An index of `items` by the span `[lo, hi]` each gives; `query(a, b)` returns every item whose span overlaps
 *  `[a, b]` (touching ends included), each once, in no set order. */
export function spanIndex<T extends Spanned>(
  items: readonly T[],
  lo: (t: T) => number,
  hi: (t: T) => number,
): (a: number, b: number) => T[] {
  const spans = items.map((t) => hi(t) - lo(t)).filter((s) => s > 0 && Number.isFinite(s));
  spans.sort((p, q) => p - q);
  // A bucket about the median span wide: a typical box sits in one or two.
  const size = Math.max(1, spans[spans.length >> 1] ?? 1);
  const buckets = new Map<number, number[]>();
  const everywhere: number[] = [];
  for (const [i, t] of items.entries()) {
    const first = Math.floor(lo(t) / size);
    const last = Math.floor(hi(t) / size);
    if (!(last - first <= MAX_BUCKETS)) {
      everywhere.push(i);
      continue;
    }
    for (let k = first; k <= last; k++) {
      const list = buckets.get(k);
      if (list) list.push(i);
      else buckets.set(k, [i]);
    }
  }
  // Which query last took each item: a stamp in place of a set, so a query allocates only its answer.
  const stamp = new Uint32Array(items.length);
  let query = 0;
  return (a, b) => {
    query += 1;
    const out: T[] = [];
    const take = (i: number) => {
      if (stamp[i] === query) return;
      stamp[i] = query;
      const t = items[i]!;
      if (lo(t) <= b && hi(t) >= a) out.push(t);
    };
    for (const i of everywhere) take(i);
    const first = Math.floor(a / size);
    const last = Math.floor(b / size);
    if (last - first <= MAX_BUCKETS) {
      for (let k = first; k <= last; k++) for (const i of buckets.get(k) ?? []) take(i);
    } else {
      for (const [k, list] of buckets) if (k >= first && k <= last) for (const i of list) take(i);
    }
    return out;
  };
}
