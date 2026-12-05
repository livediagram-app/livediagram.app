// A quick count of how many lines cross (docs/specs/015-api/mcp-server.md §4.7 "Layout choices"): each pinned arrow
// taken as the straight line between its boxes' middles, every pair tested once. What the routed drawing will show
// is near enough to choose between two layouts by; the lint's own crossing check (diagram-lint) measures the routes.
// Quadratic in the arrows, so capped: past CROSSINGS_MAX_ARROWS it reports 0 and layouts are chosen by fit alone.

import { arrowRoutePoints } from '@liveworkspace/element-model/arrow-label-layout';
import { pathsCross } from '@liveworkspace/element-model/arrow-path-hits';
import { elementsFit } from './graph-wrap';
import { segmentHitsBox } from './graph-look-routes';
import { isBoxed, type BoxedElement, type Element } from './index';
import { RectGrid } from './rect-grid';

export const CROSSINGS_MAX_ARROWS = 400;
// What each crossing pair of lines, or line through a group it does not join, costs a layout's fit to the screen.
export const CROSSING_COST = 0.9;
// The opening zoom below which a drawing's text grows hard to read: under it a drawing's fit counts the less the
// smaller it opens (its square over LEGIBLE_FIT), so a few more crossings in a drawing that opens legibly beat a tidy
// one too small to read. Two crossings at 37% score 0.18; six at 55% score 0.27.
export const LEGIBLE_FIT = 0.6;

/** A finished drawing's score: its opening fit (with heading and key), weighed for legibility, less its crossings. */
export function drawnScore(fit: number, crossings: number): number {
  const legible = fit >= LEGIBLE_FIT ? fit : (fit * fit) / LEGIBLE_FIT;
  return legible * CROSSING_COST ** crossings;
}

type Seg = { ax: number; ay: number; bx: number; by: number; from: string; to: string };

const orient = (px: number, py: number, qx: number, qy: number, rx: number, ry: number) =>
  Math.sign((qx - px) * (ry - py) - (qy - py) * (rx - px));

/** How many pairs of arrows cross, each drawn straight between its boxes' middles; lines sharing a box never count. */
export function straightCrossings(elements: readonly Element[]): number {
  const mid = new Map(
    elements.filter(isBoxed).map((b) => [b.id, { x: b.x + b.width / 2, y: b.y + b.height / 2 }]),
  );
  const segs: Seg[] = [];
  for (const el of elements) {
    if (el.type !== 'arrow' || el.from.kind !== 'pinned' || el.to.kind !== 'pinned') continue;
    const [a, b] = [mid.get(el.from.elementId), mid.get(el.to.elementId)];
    if (!a || !b || el.from.elementId === el.to.elementId) continue;
    segs.push({ ax: a.x, ay: a.y, bx: b.x, by: b.y, from: el.from.elementId, to: el.to.elementId });
  }
  if (segs.length > CROSSINGS_MAX_ARROWS) return 0;
  let n = 0;
  for (let i = 0; i < segs.length; i++) {
    const p = segs[i]!;
    for (let j = i + 1; j < segs.length; j++) {
      const q = segs[j]!;
      if (p.from === q.from || p.from === q.to || p.to === q.from || p.to === q.to) continue;
      if (
        orient(p.ax, p.ay, p.bx, p.by, q.ax, q.ay) * orient(p.ax, p.ay, p.bx, p.by, q.bx, q.by) <
          0 &&
        orient(q.ax, q.ay, q.bx, q.by, p.ax, p.ay) * orient(q.ax, q.ay, q.bx, q.by, p.bx, p.by) < 0
      )
        n++;
    }
  }
  return n;
}

/**
 * How many arrows, drawn straight, run through a group frame that holds neither of their ends, a line between members
 * of two groups excepted.
 */
export function framePassings(elements: readonly Element[]): number {
  const boxes = new Map(elements.filter(isBoxed).map((b) => [b.id, b] as const));
  const frames = [...boxes.values()].filter((b) => b.type === 'shape' && b.shape === 'frame');
  if (frames.length === 0) return 0;
  const holds = (f: BoxedElement, b: BoxedElement) =>
    b.x >= f.x && b.y >= f.y && b.x + b.width <= f.x + f.width && b.y + b.height <= f.y + f.height;
  const mid = (b: BoxedElement) => ({ x: b.x + b.width / 2, y: b.y + b.height / 2 });
  let n = 0;
  for (const el of elements) {
    if (el.type !== 'arrow' || el.from.kind !== 'pinned' || el.to.kind !== 'pinned') continue;
    const [a, b] = [boxes.get(el.from.elementId), boxes.get(el.to.elementId)];
    if (!a || !b || a === b) continue;
    // A line between members of two groups may cross a third group's border (graph-look.ts routeLoops).
    const inGroup = (x: BoxedElement) => frames.some((f) => f !== x && holds(f, x));
    if (inGroup(a) && inGroup(b)) continue;
    for (const f of frames)
      if (f !== a && f !== b && !holds(f, a) && !holds(f, b) && segmentHitsBox(mid(a), mid(b), f))
        n++;
  }
  return n;
}

/**
 * How many arrows, drawn straight, run through a box (a node, not a group) at neither of their ends: each must bend
 * round it, and a line between two of a row's nodes that are not neighbours runs over the row, across the lines into
 * every node between.
 */
export function boxPassings(elements: readonly Element[]): number {
  const boxes = new Map(elements.filter(isBoxed).map((b) => [b.id, b] as const));
  // The solid boxes filed by where they are (rect-grid.ts): a line asks only the boxes its bounds reach, not every box
  // on the board, which made this count lines times boxes.
  const solid = new RectGrid<BoxedElement>();
  for (const b of boxes.values())
    if (!(b.type === 'shape' && b.shape === 'frame'))
      solid.add(b, b.x, b.y, b.x + b.width, b.y + b.height);
  const mid = (b: BoxedElement) => ({ x: b.x + b.width / 2, y: b.y + b.height / 2 });
  let n = 0;
  for (const el of elements) {
    if (el.type !== 'arrow' || el.from.kind !== 'pinned' || el.to.kind !== 'pinned') continue;
    const [a, b] = [boxes.get(el.from.elementId), boxes.get(el.to.elementId)];
    if (!a || !b || a === b) continue;
    const [p, q] = [mid(a), mid(b)];
    solid.some(p.x, p.y, q.x, q.y, (o) => {
      if (o !== a && o !== b && segmentHitsBox(p, q, o)) n++;
      return false;
    });
  }
  return n;
}

/** A layout's worth: how large it fits the screen, less what its crossings and its lines through groups cost. */
export function layoutScore(elements: readonly Element[]): number {
  return (
    elementsFit(elements) *
    CROSSING_COST ** (straightCrossings(elements) + framePassings(elements) + boxPassings(elements))
  );
}

/** How many pairs of arrows cross as drawn, on their routes: the lint's own count (diagram-lint edge-crossings). */
export function drawnCrossings(elements: readonly Element[]): number {
  const paths = elements
    .filter((el) => el.type === 'arrow')
    .map((a) => arrowRoutePoints(a, elements as Element[]));
  if (paths.length > CROSSINGS_MAX_ARROWS) return 0;
  const bounds = paths.map((p) => {
    const xs = p.map((q) => q.x);
    const ys = p.map((q) => q.y);
    return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] as const;
  });
  let n = 0;
  for (let i = 0; i < paths.length; i++)
    for (let j = i + 1; j < paths.length; j++) {
      const [p, q] = [bounds[i]!, bounds[j]!];
      if (p[0] > q[2] || q[0] > p[2] || p[1] > q[3] || q[1] > p[3]) continue;
      if (pathsCross(paths[i]!, paths[j]!)) n++;
    }
  return n;
}
