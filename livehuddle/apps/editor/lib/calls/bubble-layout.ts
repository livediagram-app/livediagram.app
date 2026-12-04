// Camera and screen bubbles of people standing close (docs/specs/012-collaboration/video-and-screen-bubbles.md
// "Close together", blueprint "Presentation and UX"): the pure half. Bubbles at about the same height share a row,
// keep their people's left-to-right order (with a little stickiness, so two people walking past each other do not
// make their bubbles flicker sides), and are packed apart as little as they can be. No React, no DOM.

/** Canvas px between two bubbles: a person's camera and screen, and two people's. */
export const BUBBLE_GAP_PX = 8;
/** How far two people must cross, in canvas px, before their bubbles swap sides. */
export const BUBBLE_SWAP_PX = 24;
/** How long a nudge or a swap slides for. */
export const BUBBLE_NUDGE_MS = 220;
/** The tail keeps this far from a row's ends, so it never rides onto a rounded corner. */
export const BUBBLE_TAIL_INSET_PX = 14;

/**
 * One person's bubbles as a box, in canvas px: centred on `x` (their head), its bottom edge at `bottom`. `below` is
 * where its top goes when there is no room above the head (under their feet); absent, it never flips.
 */
export type BubbleBox = {
  id: string;
  x: number;
  bottom: number;
  width: number;
  height: number;
  below?: number;
};
/** A laid-out row of one person's bubbles, in canvas px. */
export type BubbleRect = { left: number; top: number; right: number; bottom: number };

/**
 * The visible canvas's span across, in canvas px: a row wider than it wraps. `top`: the highest a bubble's top may sit,
 * clear of the chrome floating along the view's top edge; a bubble that would reach above it flips under its person.
 */
export type BubbleView = { left: number; width: number; top?: number };

type BubbleLayout = {
  // How far each person's bubbles moved sideways from above their head.
  dx: ReadonlyMap<string, number>;
  // How far each person's bubbles were lifted onto a wrapped row (negative: up); absent for none.
  dy: ReadonlyMap<string, number>;
  // Where each one ended up, for whatever must keep clear of them (speech bubbles).
  rects: BubbleRect[];
  // Who had no room above their head (the top chrome) and shows their bubbles under their feet instead, each with
  // whether its tail shows (pointing up at them; not on a wrapped run, which sits under another).
  flipped: ReadonlyMap<string, boolean>;
  // The left-to-right order used, row by row: the next layout's `prevOrder`.
  order: string[];
};

/** The width of a row of `count` bubbles each `width` wide. */
export function groupWidth(count: number, width: number): number {
  return count * width + Math.max(0, count - 1) * BUBBLE_GAP_PX;
}

/** Where the tail sits off a row's centre: back over the head, held inside the row's ends. */
export function tailShift(dx: number, width: number): number {
  const reach = Math.max(0, width / 2 - BUBBLE_TAIL_INSET_PX);
  // `+ 0` turns a negative zero into a plain one.
  return Math.min(reach, Math.max(-reach, -dx)) + 0;
}

// Boxes whose tops and bottoms come within BUBBLE_GAP_PX of each other, chained, share a row.
function rowsOf(boxes: readonly BubbleBox[]): BubbleBox[][] {
  const byTop = [...boxes].sort((a, b) => a.bottom - a.height - (b.bottom - b.height));
  const rows: BubbleBox[][] = [];
  let lowest = -Infinity;
  for (const box of byTop) {
    const top = box.bottom - box.height;
    if (rows.length === 0 || top >= lowest + BUBBLE_GAP_PX) {
      rows.push([box]);
      lowest = box.bottom;
    } else {
      rows[rows.length - 1]!.push(box);
      lowest = Math.max(lowest, box.bottom);
    }
  }
  return rows;
}

// The row's left-to-right order: the previous one kept, a newcomer put in by x, and a pair swapped only once the
// left one is BUBBLE_SWAP_PX past the other (any inversion, for a newcomer). At most n² adjacent swaps; n is capped
// by the bubbles received (6 cameras, 2 screens and your own).
function orderOf(row: readonly BubbleBox[], rank: ReadonlyMap<string, number>): BubbleBox[] {
  const known = row.filter((b) => rank.has(b.id)).sort((a, b) => rank.get(a.id)! - rank.get(b.id)!);
  const order = [...known];
  for (const box of row.filter((b) => !rank.has(b.id)).sort((a, b) => a.x - b.x)) {
    const at = order.findIndex((o) => o.x > box.x);
    order.splice(at === -1 ? order.length : at, 0, box);
  }
  for (let swapped = true; swapped;) {
    swapped = false;
    for (let i = 1; i < order.length; i++) {
      const left = order[i - 1]!;
      const right = order[i]!;
      const margin = rank.has(left.id) && rank.has(right.id) ? BUBBLE_SWAP_PX : 0;
      if (left.x - right.x > margin) {
        order[i - 1] = right;
        order[i] = left;
        swapped = true;
      }
    }
  }
  return order;
}

// Packs an ordered row BUBBLE_GAP_PX apart, moving each box as little as the others: clusters of touching boxes,
// each placed where the sum of its members' squared moves is least (the mean of their wanted lefts less their
// offsets in it), merged with the one before while they come within the gap. Answers each box's left edge.
function pack(order: readonly BubbleBox[]): number[] {
  type Cluster = { first: number; count: number; width: number; sum: number };
  const clusters: Cluster[] = [];
  order.forEach((box, i) => {
    let next: Cluster = { first: i, count: 1, width: box.width, sum: box.x - box.width / 2 };
    for (;;) {
      const prev = clusters.at(-1);
      if (!prev || prev.sum / prev.count + prev.width + BUBBLE_GAP_PX <= next.sum / next.count)
        break;
      clusters.pop();
      const offset = prev.width + BUBBLE_GAP_PX;
      next = {
        first: prev.first,
        count: prev.count + next.count,
        width: offset + next.width,
        sum: prev.sum + next.sum - next.count * offset,
      };
    }
    clusters.push(next);
  });
  const lefts: number[] = [];
  for (const c of clusters) {
    let left = c.sum / c.count;
    for (let i = c.first; i < c.first + c.count; i++) {
      lefts.push(left);
      left += order[i]!.width + BUBBLE_GAP_PX;
    }
  }
  return lefts;
}

// An ordered row broken, in order, into runs that each fit `width` (a box wider than it alone gets a run of its own).
function wrap(order: readonly BubbleBox[], width: number): BubbleBox[][] {
  const runs: BubbleBox[][] = [];
  let used = Infinity;
  for (const box of order) {
    if (used + BUBBLE_GAP_PX + box.width > width) {
      runs.push([box]);
      used = box.width;
    } else {
      runs.at(-1)!.push(box);
      used += BUBBLE_GAP_PX + box.width;
    }
  }
  return runs;
}

// Moves each of a run's lefts as little as keeps it inside the view with the rest of the run still fitting beside it
// (#503): box i is held between the view's left plus the run before it and the view's right less the run from it on.
// Both bounds move by a box's width and the gap from one box to the next, as the packed lefts do at least, so the
// clamp keeps the order and the gaps; a box nearer the edge than its share moves, the others stay where they were.
// A run wider than the view (one box too wide) keeps its left end in view.
function keepInside(lefts: number[], run: readonly BubbleBox[], view: BubbleView): number[] {
  let low = view.left;
  let high =
    view.left + view.width - (groupWidth(run.length, 0) + run.reduce((w, b) => w + b.width, 0));
  return lefts.map((l, i) => {
    const kept = Math.max(low, Math.min(high, l));
    const step = run[i]!.width + BUBBLE_GAP_PX;
    low += step;
    high += step;
    return kept;
  });
}

/**
 * Lays out every person's bubbles so none covers another; `prevOrder` is the last layout's `order`. With a `view`, a
 * row wider than it wraps (video-and-screen-bubbles.md "A row wider than the view wraps"): in its order, into runs
 * that fit, each further run BUBBLE_GAP_PX above the one before; and every run, wrapped or not, is kept inside the
 * view (#503), so people standing near its edge still show their bubbles whole.
 */
export function layoutBubbles(
  boxes: readonly BubbleBox[],
  prevOrder: readonly string[],
  view?: BubbleView | null,
): BubbleLayout {
  const rank = new Map(prevOrder.map((id, i) => [id, i]));
  const dx = new Map<string, number>();
  const dy = new Map<string, number>();
  const rects: BubbleRect[] = [];
  const order: string[] = [];
  const flipped = new Map<string, boolean>();
  const top = view?.top;
  for (const row of rowsOf(boxes)) {
    const ordered = orderOf(row, rank);
    const inView = view && view.width > 0 ? view : null;
    const runs = inView ? wrap(ordered, inView.width) : [ordered];
    let lift = 0;
    runs.forEach((run) => {
      const lefts = inView ? keepInside(pack(run), run, inView) : pack(run);
      run.forEach((box, i) => {
        const left = lefts[i]!;
        dx.set(box.id, left + box.width / 2 - box.x);
        // No room above the head, under the top chrome: under the feet instead, a wrapped run stacking downwards.
        const above = box.bottom - box.height + lift;
        const flip = top !== undefined && box.below !== undefined && above < top;
        const shift = flip ? box.below! - lift - (box.bottom - box.height) : lift;
        if (flip) flipped.set(box.id, lift === 0);
        if (shift !== 0) dy.set(box.id, shift);
        rects.push({
          left,
          top: box.bottom - box.height + shift,
          right: left + box.width,
          bottom: box.bottom + shift,
        });
        order.push(box.id);
      });
      lift -= Math.max(...run.map((b) => b.height)) + BUBBLE_GAP_PX;
    });
  }
  return { dx, dy, rects, order, flipped };
}

/** A crowd: this many bubbles or more over people standing together shrink (owner, 2026-11-25). */
const BUBBLE_CROWD_COUNT = 3;
/** Two heads this close across, in canvas px, stand together. */
export const BUBBLE_CROWD_REACH_PX = 360;
/** And this close up or down. */
const BUBBLE_CROWD_RISE_PX = 120;
/** Someone already in a crowd leaves it only this much further out, so the edge does not flicker. */
export const BUBBLE_CROWD_STICK = 1.25;

/** A bubble wearer's head, in canvas px, and how many bubbles they wear. */
export type CrowdPoint = { id: string; x: number; y: number; count: number };

/**
 * Who stands in a crowd of bubbles: heads within reach of each other, chained, holding BUBBLE_CROWD_COUNT bubbles or
 * more between them. `prev` is the last answer: its members reach BUBBLE_CROWD_STICK times as far. Returns `prev`
 * itself when nothing changed, so a caller can compare by identity.
 */
export function crowdedIds(
  points: readonly CrowdPoint[],
  prev: ReadonlySet<string>,
): ReadonlySet<string> {
  const n = points.length;
  const root = points.map((_, i) => i);
  const find = (i: number): number => {
    while (root[i] !== i) i = root[i] = root[root[i]!]!;
    return i;
  };
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const a = points[i]!;
      const b = points[j]!;
      const k = prev.has(a.id) && prev.has(b.id) ? BUBBLE_CROWD_STICK : 1;
      if (
        Math.abs(a.x - b.x) <= BUBBLE_CROWD_REACH_PX * k &&
        Math.abs(a.y - b.y) <= BUBBLE_CROWD_RISE_PX * k
      ) {
        root[find(i)] = find(j);
      }
    }
  }
  const total = new Map<number, number>();
  for (let i = 0; i < n; i++) total.set(find(i), (total.get(find(i)) ?? 0) + points[i]!.count);
  const next = new Set<string>();
  for (let i = 0; i < n; i++) {
    if ((total.get(find(i)) ?? 0) >= BUBBLE_CROWD_COUNT) next.add(points[i]!.id);
  }
  if (next.size === prev.size && [...next].every((id) => prev.has(id))) return prev;
  return next;
}
