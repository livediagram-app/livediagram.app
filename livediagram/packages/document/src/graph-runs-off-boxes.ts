// A routed line's inner runs kept off box sides (docs/specs/015-api/mcp-server.md §4.7 "A line keeps off a box's side"):
// the router keeps a line 18 px clear of a box, which reads as tracing the box's outline. Each inner run (not a line's
// first or last) within RUN_CLEAR of the side of a box it runs alongside moves out to the middle of the room beyond,
// at most RUN_ROOM_MAX from the side and RUN_APART short of another line's run, its neighbouring runs stretching to
// meet it. The room ends at the first box past the side, so the move passes behind no box; it is kept only where the
// line then crosses no more lines and stays inside the drawing. Run after the parallel runs are parted
// (graph-parallel-runs.ts), which would otherwise part a moved run across another. The "stats" line round the
// leaderboard, and a line 2 px from the event stream's side (run b12).

import { arrowRoutePoints } from '@liveworkspace/element-model/arrow-label-route';
import { pathsCross } from '@liveworkspace/element-model/arrow-path-hits';
import {
  buildElementGrid,
  queryElementGrid,
  updateElementGrid,
} from '@liveworkspace/element-model/element-grid';
import { through, type Pt } from './graph-look-routes';
import { isBoxed, type ArrowElement, type BoxedElement, type Element } from './index';

// Nearer a box's side than this, a run traces it; moved out at most RUN_ROOM_MAX.
const RUN_CLEAR = 20;
const RUN_ROOM_MAX = 40;
// Nearer another line than this, a run rides along it (graph-parallel-runs.ts parts such runs).
const RUN_APART = 28;
// How far along a box a run must lie beside it to trace it.
const RUN_ALONGSIDE = 10;

type Rect = { x: number; y: number; width: number; height: number };
type Run = { level: boolean; at: number; lo: number; hi: number };

const boundsOf = (pts: readonly Pt[]): Rect => {
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y };
};
const runOf = (u: Pt, v: Pt): Run | null => {
  if (Math.abs(u.y - v.y) < 0.5)
    return { level: true, at: u.y, lo: Math.min(u.x, v.x), hi: Math.max(u.x, v.x) };
  if (Math.abs(u.x - v.x) < 0.5)
    return { level: false, at: u.x, lo: Math.min(u.y, v.y), hi: Math.max(u.y, v.y) };
  return null;
};
// A box's extent along a run, and across it.
const spans = (b: Rect, level: boolean) =>
  level
    ? { lo: b.x, hi: b.x + b.width, near: b.y, far: b.y + b.height }
    : { lo: b.y, hi: b.y + b.height, near: b.x, far: b.x + b.width };
const isFrame = (el: Element) => el.type === 'shape' && el.shape === 'frame';

/** The elements with each routed line's inner runs moved off the box sides they trace. */
export function runsOffBoxes(elements: Element[]): Element[] {
  const lines = elements.filter(
    (el): el is ArrowElement => el.type === 'arrow' && (el.curvePoints?.length ?? 0) >= 2,
  );
  if (lines.length === 0) return elements;
  const boxes = elements.filter((el): el is BoxedElement => isBoxed(el) && !isFrame(el));
  const grid = buildElementGrid(boxes);
  const arrows = elements.filter((el): el is ArrowElement => el.type === 'arrow');
  const drawn = new Map(arrows.map((a) => [a.id, arrowRoutePoints(a, elements)] as const));
  // Each line's bounds in a grid, so a run asks only the lines near it: the cost follows the lines moved and their
  // neighbours, not every pair.
  const cellOf = (id: string): BoxedElement => ({
    id,
    type: 'shape',
    shape: 'square',
    ...boundsOf(drawn.get(id)!),
  });
  const cells = new Map(arrows.map((a) => [a.id, cellOf(a.id)] as const));
  let routes = buildElementGrid([...cells.values()]);
  const nearIds = (id: string, r: Rect) =>
    queryElementGrid(routes, r).flatMap((c) => (c.id === id ? [] : [c.id]));
  const linesNear = (id: string, r: Rect) => nearIds(id, r).map((o) => drawn.get(o)!);
  const crossings = (id: string, route: readonly Pt[]) =>
    linesNear(id, boundsOf(route)).filter((o) => pathsCross(route, o)).length;
  const byId = new Map(arrows.map((a) => [a.id, a] as const));
  const endOf = (a: ArrowElement, end: 'from' | 'to') => {
    const e = a[end];
    return e.kind === 'pinned' ? e.elementId : null;
  };
  // How far a route runs beside other lines, parallel and under RUN_APART from them. Lines leaving one box (a fork,
  // spread over its side) and the last legs of lines into one box (fanned into its side) are spread on purpose.
  const riding = (id: string, route: readonly Pt[]) => {
    const own = byId.get(id)!;
    let n = 0;
    for (const other of nearIds(id, boundsOf(route))) {
      const line = byId.get(other)!;
      const from = endOf(own, 'from');
      if (from !== null && from === endOf(line, 'from')) continue;
      const into = endOf(own, 'to');
      const fanned = into !== null && into === endOf(line, 'to');
      const o = drawn.get(other)!;
      for (let i = 1; i < route.length; i++) {
        const p = runOf(route[i - 1]!, route[i]!);
        for (let k = 1; p && k < o.length; k++) {
          if (fanned && i === route.length - 1 && k === o.length - 1) continue;
          const q = runOf(o[k - 1]!, o[k]!);
          if (
            !q ||
            q.level !== p.level ||
            Math.abs(q.at - p.at) < 1 ||
            Math.abs(q.at - p.at) >= RUN_APART
          )
            continue;
          n += Math.max(0, Math.min(p.hi, q.hi) - Math.max(p.lo, q.lo));
        }
      }
    }
    return n;
  };
  const extent = boundsOf([
    ...boxes.flatMap((b) => [
      { x: b.x, y: b.y },
      { x: b.x + b.width, y: b.y + b.height },
    ]),
    ...[...drawn.values()].flat(),
  ]);
  const moved = new Map<string, ArrowElement>();

  for (const a of lines) {
    let pts = drawn.get(a.id)!;
    // Only a route whose inner points are its stored bends (a path the router drew).
    if (pts.length - 2 !== a.curvePoints!.length) continue;
    let changed = false;
    for (let i = 1; i + 2 < pts.length; i++) {
      const run = runOf(pts[i]!, pts[i + 1]!);
      if (!run) continue;
      const near = {
        x: run.level ? run.lo : run.at - RUN_CLEAR,
        y: run.level ? run.at - RUN_CLEAR : run.lo,
      };
      const box = queryElementGrid(grid, {
        ...near,
        width: run.level ? run.hi - run.lo : 2 * RUN_CLEAR,
        height: run.level ? 2 * RUN_CLEAR : run.hi - run.lo,
      }).find((b) => {
        const s = spans(b, run.level);
        if (Math.min(run.hi, s.hi) - Math.max(run.lo, s.lo) < RUN_ALONGSIDE) return false;
        return (
          (run.at < s.near && s.near - run.at < RUN_CLEAR) ||
          (run.at > s.far && run.at - s.far < RUN_CLEAR)
        );
      });
      if (!box) continue;
      const s = spans(box, run.level);
      const out = run.at < s.near ? -1 : 1;
      const side = out < 0 ? s.near : s.far;
      // The room beyond: up to the nearest box or other line's run the same way, alongside this run.
      let room = RUN_ROOM_MAX * 2;
      let lineRoom = room;
      const reach = {
        x: run.level ? run.lo : out < 0 ? side - room : side,
        y: run.level ? (out < 0 ? side - room : side) : run.lo,
        width: run.level ? run.hi - run.lo : room,
        height: run.level ? room : run.hi - run.lo,
      };
      for (const b of queryElementGrid(grid, reach)) {
        const t = spans(b, run.level);
        if (b.id === box.id || Math.min(run.hi, t.hi) - Math.max(run.lo, t.lo) <= 0) continue;
        const edge = out < 0 ? t.far : t.near;
        if ((edge - side) * out > 0) room = Math.min(room, Math.abs(edge - side));
      }
      for (const op of linesNear(a.id, reach)) {
        for (let k = 1; k < op.length; k++) {
          const r = runOf(op[k - 1]!, op[k]!);
          if (!r || r.level !== run.level || Math.min(run.hi, r.hi) - Math.max(run.lo, r.lo) <= 0)
            continue;
          if ((r.at - side) * out > 0) lineRoom = Math.min(lineRoom, Math.abs(r.at - side));
        }
      }
      // Halfway to a box, but never within RUN_APART of another line, which would read as riding along it.
      const by = Math.min(room / 2, RUN_ROOM_MAX, lineRoom - RUN_APART);
      if (by < RUN_CLEAR) continue;
      const at = side + out * by;
      // Never past the drawing's edge: a run moved out of it would make the whole drawing open smaller.
      if (
        run.level
          ? at < extent.y || at > extent.y + extent.height
          : at < extent.x || at > extent.x + extent.width
      )
        continue;
      // Its neighbours keep their direction: the point before and after stay on the far side they were.
      const [prev, next] = [pts[i - 1]!, pts[i + 2]!];
      const across = (p: Pt) => (run.level ? p.y : p.x);
      if (
        [prev, next].some(
          (p) => Math.sign(across(p) - at) !== Math.sign(across(p) - run.at) || across(p) === at,
        )
      )
        continue;
      const tried = pts.map((p, k) =>
        k === i || k === i + 1 ? (run.level ? { x: p.x, y: at } : { x: at, y: p.y }) : p,
      );
      if (crossings(a.id, tried) > crossings(a.id, pts) || riding(a.id, tried) > riding(a.id, pts))
        continue;
      pts = tried;
      drawn.set(a.id, pts);
      cells.set(a.id, cellOf(a.id));
      routes = updateElementGrid(routes, [...cells.values()]);
      changed = true;
    }
    if (changed) moved.set(a.id, through(a, pts.slice(1, -1), elements));
  }
  return moved.size === 0 ? elements : elements.map((el) => moved.get(el.id) ?? el);
}
