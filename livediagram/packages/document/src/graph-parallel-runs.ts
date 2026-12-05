// Lines kept clearly apart (docs/specs/015-api/mcp-server.md §4.7 "The graph look"): two lines that run side by side a
// hand's breadth apart read as one doubled line. Two cases, after every route is drawn:
// - Ends fanned on one anchor (two labelled lines into one table's top, "writes" and "receives" into REVIEWS) ride
//   14 px apart the whole way in: each takes its own anchor on that side, a quarter apart, its last run moved with it.
// - Two lines' middle runs a few px apart down one channel (two trunks into Object Storage): pushed apart to
//   CHANNEL_GAP, each half the way, where neither then strikes a box.
// Bounded: up to MAX_ARROWS lines, each pair of runs looked at once a pass, PASSES passes.

import { arrowRoutePoints } from '@liveworkspace/element-model/arrow-label-layout';
import { anchorPosition } from '@liveworkspace/element-model/geometry';
import { through } from './graph-look-routes';
import { isBoxed, type Anchor, type ArrowElement, type BoxedElement, type Element } from './index';
import { RectGrid } from './rect-grid';

type Pt = { x: number; y: number };

// A side's quarter anchors, low to high along it, and its middle.
const SPREAD: Readonly<Record<string, readonly Anchor[]>> = {
  n: ['nnw', 'n', 'nne'],
  s: ['ssw', 's', 'sse'],
  e: ['ene', 'e', 'ese'],
  w: ['wnw', 'w', 'wsw'],
};
// Ends fanned on one anchor whose last runs share this much are spread.
const FAN_RUN_MIN = 40;
// Middle runs closer than this, sharing this much, are pushed apart to it.
const CHANNEL_GAP = 28;
const CHANNEL_SHARE_MIN = 40;
const MAX_ARROWS = 200;
const PASSES = 2;

const angled = (el: Element): el is ArrowElement =>
  el.type === 'arrow' &&
  el.arrowStyle === 'angled' &&
  el.from.kind === 'pinned' &&
  el.to.kind === 'pinned';

// Whether a segment passes through a box's inside (touching its outline does not count).
function strikes(a: Pt, b: Pt, box: BoxedElement): boolean {
  const [x0, x1] = [Math.min(a.x, b.x), Math.max(a.x, b.x)];
  const [y0, y1] = [Math.min(a.y, b.y), Math.max(a.y, b.y)];
  return (
    x1 > box.x + 1 && x0 < box.x + box.width - 1 && y1 > box.y + 1 && y0 < box.y + box.height - 1
  );
}

// The boxes a line must keep out of, filed by where they are (rect-grid.ts): a run asks only the boxes near it.
type Boxes = RectGrid<BoxedElement>;

function boxGrid(boxes: readonly BoxedElement[]): Boxes {
  const grid = new RectGrid<BoxedElement>();
  for (const b of boxes) grid.add(b, b.x, b.y, b.x + b.width, b.y + b.height);
  return grid;
}

function clear(pts: readonly Pt[], boxes: Boxes, ends: ReadonlySet<string>) {
  for (let i = 1; i < pts.length; i++) {
    const [a, b] = [pts[i - 1]!, pts[i]!];
    const edge = i === 1 || i === pts.length - 1;
    // A line's own ends sit on their boxes' outlines: only its first and last runs may touch them.
    if (boxes.some(a.x, a.y, b.x, b.y, (box) => !(edge && ends.has(box.id)) && strikes(a, b, box)))
      return false;
  }
  return true;
}

const endsOf = (a: ArrowElement) =>
  new Set([a.from, a.to].flatMap((e) => (e.kind === 'pinned' ? [e.elementId] : [])));

// The whole route of an arrow, its ends included, as drawn.
const routeOf = (a: ArrowElement, elements: Element[]) => arrowRoutePoints(a, elements);

// --- Ends fanned on one anchor --------------------------------------------------------------------------------------

function spreadFannedEnds(
  elements: Element[],
  boxes: readonly BoxedElement[],
  grid: Boxes,
): Element[] {
  const fans = new Map<string, { arrow: ArrowElement; end: 'from' | 'to' }[]>();
  for (const el of elements) {
    if (!angled(el)) continue;
    for (const end of ['from', 'to'] as const) {
      if ((end === 'from' ? el.exactStart : el.exactEnd) === true) continue;
      const e = el[end];
      if (e.kind !== 'pinned' || !(e.anchor in SPREAD)) continue;
      const key = `${e.elementId}:${e.anchor}`;
      (fans.get(key) ?? fans.set(key, []).get(key)!).push({ arrow: el, end });
    }
  }
  let out = elements;
  for (const [key, fan] of fans) {
    if (fan.length < 2 || fan.length > 3) continue;
    const [boxId, side] = key.split(':') as [string, string];
    const box = boxes.find((b) => b.id === boxId);
    if (!box) continue;
    const across: 'x' | 'y' = side === 'n' || side === 's' ? 'x' : 'y';
    const runs = fan.map(({ arrow, end }) => {
      const pts = routeOf(out.find((e) => e.id === arrow.id) as ArrowElement, out);
      const ordered = end === 'to' ? pts : [...pts].reverse();
      // The last run in to the box: every point back from the end level with it across the side.
      const last = ordered.length - 1;
      let j = last;
      while (j > 0 && Math.abs(ordered[j - 1]![across] - ordered[last]![across]) < 0.5) j--;
      const along = across === 'x' ? 'y' : 'x';
      return {
        arrow,
        end,
        ordered,
        from: j,
        length: Math.abs(ordered[last]![along] - ordered[j]![along]),
      };
    });
    // Short runs into a fan read as one arrival; only long ones side by side are spread.
    if (Math.min(...runs.map((r) => r.length)) < FAN_RUN_MIN) continue;
    // Low to high across the side, by where each comes from, so the spread lines never cross.
    const sorted = [...runs].sort(
      (a, b) => a.ordered[a.from]![across] - b.ordered[b.from]![across],
    );
    const anchors = fan.length === 2 ? [SPREAD[side]![0]!, SPREAD[side]![2]!] : SPREAD[side]!;
    let next = out;
    let ok = true;
    for (const [i, r] of sorted.entries()) {
      const anchor = anchors[i]!;
      const at = anchorPosition(box, anchor);
      const pts = r.ordered.map((p) => ({ ...p }));
      const last = pts.length - 1;
      const along = across === 'x' ? 'y' : 'x';
      if (r.from === 0) {
        // One straight run end to end: a jog half way along it.
        const mid = (pts[0]![along] + pts[last]![along]) / 2;
        pts.splice(
          1,
          0,
          { [across]: pts[0]![across], [along]: mid } as Pt,
          {
            [across]: at[across],
            [along]: mid,
          } as Pt,
        );
      }
      const end = pts.length - 1;
      for (let j = Math.max(1, r.from); j <= end; j++) pts[j]![across] = at[across];
      pts[end] = at;
      if (!clear(pts, grid, endsOf(r.arrow))) {
        ok = false;
        break;
      }
      const moved: ArrowElement = {
        ...(next.find((e) => e.id === r.arrow.id) as ArrowElement),
        [r.end]: { kind: 'pinned', elementId: boxId, anchor },
        ...(r.end === 'to' ? { exactEnd: true } : { exactStart: true }),
      };
      next = next.map((e) => (e.id === moved.id ? moved : e));
      const inner = (r.end === 'to' ? pts : [...pts].reverse()).slice(1, -1);
      const drawn = through(moved, inner, next);
      next = next.map((e) => (e.id === moved.id ? drawn : e));
    }
    if (ok) out = next;
  }
  return out;
}

// --- Middle runs down one channel -----------------------------------------------------------------------------------

type Seg = { id: string; i: number; axis: 'x' | 'y'; at: number; lo: number; hi: number };

function middleRuns(a: ArrowElement, pts: readonly Pt[]): Seg[] {
  const out: Seg[] = [];
  // A middle run: both its points are bends, not the arrow's ends.
  for (let i = 2; i < pts.length - 1; i++) {
    const [p, q] = [pts[i - 1]!, pts[i]!];
    const vertical = Math.abs(p.x - q.x) < 0.5;
    const horizontal = Math.abs(p.y - q.y) < 0.5;
    if (vertical === horizontal) continue;
    const axis = vertical ? 'x' : 'y';
    const [lo, hi] = vertical
      ? [Math.min(p.y, q.y), Math.max(p.y, q.y)]
      : [Math.min(p.x, q.x), Math.max(p.x, q.x)];
    if (hi - lo >= CHANNEL_SHARE_MIN)
      out.push({ id: a.id, i, axis, at: vertical ? p.x : p.y, lo, hi });
  }
  return out;
}

function partChannels(elements: Element[], boxes: Boxes): Element[] {
  const out = elements;
  const arrows = out.filter(angled);
  const byId = new Map(arrows.map((a) => [a.id, a]));
  const pts = new Map(arrows.map((a) => [a.id, routeOf(a, out).map((p) => ({ ...p }))]));
  const segs = arrows.flatMap((a) => middleRuns(a, pts.get(a.id)!));
  const changed = new Set<string>();
  for (let s = 0; s < segs.length; s++)
    for (let t = s + 1; t < segs.length; t++) {
      const [a, b] = [segs[s]!, segs[t]!];
      if (a.id === b.id || a.axis !== b.axis) continue;
      const gap = Math.abs(a.at - b.at);
      if (gap < 1 || gap >= CHANNEL_GAP) continue;
      if (Math.min(a.hi, b.hi) - Math.max(a.lo, b.lo) < CHANNEL_SHARE_MIN) continue;
      const push = (CHANNEL_GAP - gap) / 2;
      const sign = a.at < b.at ? -1 : 1;
      const tryMove = (seg: Seg, by: number) => {
        const route = pts.get(seg.id)!;
        const moved = route.map((p) => ({ ...p }));
        moved[seg.i - 1]![seg.axis] += by;
        moved[seg.i]![seg.axis] += by;
        if (!clear(moved, boxes, endsOf(byId.get(seg.id)!))) return false;
        pts.set(seg.id, moved);
        seg.at += by;
        changed.add(seg.id);
        return true;
      };
      // Each half the way; else the one that can, the whole way.
      if (tryMove(a, sign * push)) {
        if (!tryMove(b, -sign * push)) tryMove(a, sign * push);
      } else tryMove(b, -sign * push * 2);
    }
  if (changed.size === 0) return out;
  // A redrawn line keeps its ends, so where every end sits (and how ends fan on a shared anchor) reads the same
  // before and after the others are redrawn: each is drawn against the elements as they came, in one pass. Unless an
  // end sits on another arrow, whose route a redraw moves: then each is drawn against those before it, one by one.
  if (
    out.some((e) => e.type === 'arrow' && (e.from.kind === 'on-arrow' || e.to.kind === 'on-arrow'))
  ) {
    let next = out;
    for (const id of changed) {
      const arrow = next.find((e) => e.id === id) as ArrowElement;
      const drawn = through(arrow, pts.get(id)!.slice(1, -1), next);
      next = next.map((e) => (e.id === id ? drawn : e));
    }
    return next;
  }
  return out.map((e) =>
    e.type === 'arrow' && changed.has(e.id) ? through(e, pts.get(e.id)!.slice(1, -1), out) : e,
  );
}

/** Lines that ride side by side moved clearly apart: fanned ends spread over their side, close channels parted. */
export function partParallelRuns(elements: Element[]): Element[] {
  if (elements.filter(angled).length > MAX_ARROWS) return elements;
  const boxes = elements
    .filter(isBoxed)
    .filter((b) => !(b.type === 'shape' && b.shape === 'frame'));
  const grid = boxGrid(boxes);
  let out = spreadFannedEnds(elements, boxes, grid);
  for (let pass = 0; pass < PASSES; pass++) out = partChannels(out, grid);
  return out;
}
