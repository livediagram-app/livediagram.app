// Lines that cross go round (docs/specs/015-api/mcp-server.md §4.7 "Loops go round the outside"): once every pass has
// drawn its lines, a plain elbow that crosses other lines is searched for again by the orthogonal router, which
// prices each line it would cross (ROUTER_CROSS_COST), and takes the new way only when it crosses fewer. The lines
// another pass routed on purpose (a loop, a rejoin, a bus, a fold's return) stay as they are. Bounded: the most
// crossed lines first, at most UNCROSS_MAX of them, on a budget of its own.

import { arrowRoutePoints } from '@liveworkspace/element-model/arrow-label-layout';
import { frameHeadingRect } from './auto-layout-cluster-seats';
import {
  anchorsInUse,
  applyRoutes,
  bestRoute,
  isBackdrop,
  pinnedId,
  ROUTER_MAX_BOXES,
  type Routes,
} from './graph-look-routes';
import { isBoxed, type ArrowElement, type BoxedElement, type Element } from './index';
import {
  ROUTER_BUDGET,
  ROUTER_SHARE_NEAR,
  runsOf,
  type RouterBudget,
  type Run,
} from './orthogonal-router';

// The most lines searched again, and the share of the router's budget the search may spend.
export const UNCROSS_MAX = 12;
const UNCROSS_BUDGET = ROUTER_BUDGET / 6;

/** `elements` with each crossing elbow rerouted where a way round crosses fewer lines; `routes` updated in place. */
export function uncrossLines(elements: Element[], routes: Routes): Element[] {
  const boxes = new Map(elements.filter(isBoxed).map((b) => [b.id, b] as const));
  const solid = [...boxes.values()].filter((b) => !isBackdrop(b));
  if (solid.length > ROUTER_MAX_BOXES) return elements;
  const frames = [...boxes.values()].filter((b) => b.type === 'shape' && b.shape === 'frame');
  const holds = (f: BoxedElement, b: BoxedElement) =>
    f.id === b.id ||
    (b.x >= f.x &&
      b.y >= f.y &&
      b.x + b.width <= f.x + f.width &&
      b.y + b.height <= f.y + f.height);
  // Every frame holding neither end is a wall: a way round is optional, so it never runs through another group.
  const walls = (src: BoxedElement, dst: BoxedElement) =>
    frames.filter((f) => !holds(f, src) && !holds(f, dst));
  const headings: BoxedElement[] = frames.flatMap((f) => {
    const r = frameHeadingRect(f);
    return r
      ? [{ id: `${f.id}#heading`, type: 'shape' as const, shape: 'square' as const, ...r }]
      : [];
  });

  const drawn = applyRoutes(elements, routes);
  const round = (p: { x: number; y: number }) => ({ x: Math.round(p.x), y: Math.round(p.y) });
  const runs = new Map<string, Run[]>();
  for (const el of drawn)
    if (el.type === 'arrow') runs.set(el.id, runsOf(arrowRoutePoints(el, drawn).map(round)));
  const crossed = (id: string, own: readonly Run[]) => {
    let n = 0;
    for (const [other, r] of runs) if (other !== id && runsCross(own, r)) n++;
    return n;
  };
  // A plain elbow between two boxes, routed by no other pass.
  const movable = (el: Element): el is ArrowElement => {
    if (el.type !== 'arrow' || el.arrowStyle !== 'angled' || routes.has(el.id)) return false;
    const [f, t] = [pinnedId(el.from), pinnedId(el.to)];
    return !!f && !!t && f !== t && boxes.has(f) && boxes.has(t);
  };
  const candidates = elements
    .filter(movable)
    .map((a) => ({ a, n: crossed(a.id, runs.get(a.id) ?? []) }))
    .filter((c) => c.n > 0)
    .sort((p, q) => q.n - p.n)
    .slice(0, UNCROSS_MAX);
  if (candidates.length === 0) return elements;
  const budget: RouterBudget = { left: UNCROSS_BUDGET };
  let next = elements;
  for (const { a } of candidates) {
    if (budget.left <= 0) break;
    const own = runs.get(a.id) ?? [];
    const before = crossed(a.id, own);
    if (before === 0) continue;
    const src = boxes.get(pinnedId(a.from)!)!;
    const dst = boxes.get(pinnedId(a.to)!)!;
    const others = [...runs].filter(([id]) => id !== a.id).flatMap(([, r]) => r);
    const found = bestRoute(
      src,
      dst,
      [...solid, ...walls(src, dst), ...headings],
      others,
      anchorsInUse(next.filter((el) => el.id !== a.id)),
      budget,
    );
    if (!found) continue;
    const routed = runsOf([found.from, ...found.corners, found.to].map(round));
    // Fewer crossings, and no further along other lines than before (riding a line reads as joining it).
    if (crossed(a.id, routed) >= before) continue;
    if (sharedLength(routed, others) > sharedLength(own, others)) continue;
    const current = next.find((el) => el.id === a.id) as ArrowElement;
    const moved: ArrowElement = {
      ...current,
      from: { ...current.from, kind: 'pinned', elementId: src.id, anchor: found.fromAnchor },
      to: { ...current.to, kind: 'pinned', elementId: dst.id, anchor: found.toAnchor },
      exactStart: true,
      exactEnd: true,
    };
    next = next.map((el) => (el.id === a.id ? moved : el));
    routes.set(a.id, { kind: 'path', corners: found.corners });
    runs.set(a.id, routed);
  }
  return next;
}

// Whether any of `a`'s runs crosses any of `b`'s outright (strictly inside both: a join or a touch is not a crossing).
export function runsCross(a: readonly Run[], b: readonly Run[]): boolean {
  return a.some((p) =>
    b.some(
      (q) =>
        p.horizontal !== q.horizontal && q.lo < p.at && p.at < q.hi && p.lo < q.at && q.at < p.hi,
    ),
  );
}

// How far `own` runs along `others`: on or within ROUTER_SHARE_NEAR of a parallel run, over the length they overlap.
export function sharedLength(own: readonly Run[], others: readonly Run[]): number {
  let n = 0;
  for (const p of own)
    for (const q of others)
      if (p.horizontal === q.horizontal && Math.abs(p.at - q.at) <= ROUTER_SHARE_NEAR)
        n += Math.max(0, Math.min(p.hi, q.hi) - Math.max(p.lo, q.lo));
  return n;
}
