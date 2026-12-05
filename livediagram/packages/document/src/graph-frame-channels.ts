// Elbows kept off frame edges (docs/specs/015-api/mcp-server.md §4.7 "A line keeps off a frame's edge"): an elbow's
// cross run that lies along a frame's edge, within FRAME_CLEAR of it, moves into the middle of the room between that
// edge and the line's nearest end on the run's side; runs moved into one room spread CHANNEL_GAP apart, in their order,
// a trunk's or a bus's runs together.
// A run is moved only where it then crosses no more lines than it did. Bent at the middle of the gap between two ranks,
// the router's Ethernet line ran 4 px above the main network frame's
// top for 570 px, and a dashed backhaul 18 px above it, both reading as the frame's own border (run b05).

import { arrowRoutePoints } from '@liveworkspace/element-model/arrow-label-layout';
import { pathsCross } from '@liveworkspace/element-model/arrow-path-hits';
import { endAt, through, type Pt } from './graph-look-routes';
import { isBoxed, type ArrowElement, type BoxedElement, type Element } from './index';

// Nearer a frame's edge than this, a run reads as part of the border.
const FRAME_CLEAR = 20;
// Space between two runs moved into one room (as graph-look-channels.ts spreads a gap's channels).
const CHANNEL_GAP = 14;

// A route's bounds: two routes can cross only where their bounds meet.
type Bounds = { x0: number; y0: number; x1: number; y1: number };
const boundsOf = (route: readonly Pt[]): Bounds => {
  const b = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  for (const p of route) {
    b.x0 = Math.min(b.x0, p.x);
    b.y0 = Math.min(b.y0, p.y);
    b.x1 = Math.max(b.x1, p.x);
    b.y1 = Math.max(b.y1, p.y);
  }
  return b;
};
// Bounds that are not finite (a point off the canvas) always meet: the filter never drops a line pathsCross would count.
const boundsMeet = (a: Bounds, b: Bounds) =>
  !(a.x0 > b.x1 || b.x0 > a.x1 || a.y0 > b.y1 || b.y0 > a.y1);

type Run = { el: ArrowElement; from: Pt; to: Pt; at: number; lo: number; hi: number };

const isFrame = (el: Element): el is BoxedElement =>
  isBoxed(el) && el.type === 'shape' && el.shape === 'frame';

/** The elements with each two-bend elbow's cross run moved off any frame edge it lies along. */
export function channelsOffFrames(elements: Element[], axis: 'TB' | 'LR'): Element[] {
  const frames = elements.filter(isFrame);
  if (frames.length === 0) return elements;
  const along = (p: Pt) => (axis === 'TB' ? p.y : p.x);
  const cross = (p: Pt) => (axis === 'TB' ? p.x : p.y);
  const runs: Run[] = [];
  for (const el of elements) {
    if (el.type !== 'arrow' || el.arrowStyle !== 'angled' || el.curvePoints?.length !== 2) continue;
    const from = endAt(el, 'from', elements);
    const to = endAt(el, 'to', elements);
    const mid = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 };
    const [a, b] = el.curvePoints.map((p) => ({ x: mid.x + p.dx, y: mid.y + p.dy }));
    if (Math.abs(along(a!) - along(b!)) > 0.5) continue;
    runs.push({
      el,
      from,
      to,
      at: along(a!),
      lo: Math.min(cross(a!), cross(b!)),
      hi: Math.max(cross(a!), cross(b!)),
    });
  }
  // Each room (a frame's edge, on one side) and the runs moved into it, with the room's far side.
  const rooms = new Map<string, { edge: number; far: number; runs: Run[] }>();
  for (const r of runs) {
    for (const f of frames) {
      const [start, size] = axis === 'TB' ? [f.y, f.height] : [f.x, f.width];
      const [cStart, cSize] = axis === 'TB' ? [f.x, f.width] : [f.y, f.height];
      if (r.hi <= cStart || r.lo >= cStart + cSize) continue;
      const edge = [start, start + size].find((e) => Math.abs(r.at - e) < FRAME_CLEAR);
      if (edge === undefined) continue;
      // The run's side of the edge (a run on it counts as outside), and its ends on that side: the nearest bounds the room.
      const side =
        r.at === edge
          ? along(r.from) < edge || along(r.to) < edge
            ? -1
            : 1
          : Math.sign(r.at - edge);
      const ends = [along(r.from), along(r.to)].filter((v) => Math.sign(v - edge) === side);
      if (ends.length === 0) continue;
      const far = side < 0 ? Math.max(...ends) : Math.min(...ends);
      if (Math.abs(far - edge) < 2 * FRAME_CLEAR) continue;
      const key = `${f.id}:${edge}:${side}`;
      const room = rooms.get(key) ?? rooms.set(key, { edge, far, runs: [] }).get(key)!;
      room.far = side < 0 ? Math.max(room.far, far) : Math.min(room.far, far);
      room.runs.push(r);
      break;
    }
  }
  if (rooms.size === 0) return elements;
  // Every other line as drawn, to count what a moved run would cross (a few runs a drawing, each against the lines).
  const lines = elements.filter((el): el is ArrowElement => el.type === 'arrow');
  const drawn = new Map(lines.map((a) => [a.id, arrowRoutePoints(a, elements)] as const));
  const bounds = new Map([...drawn].map(([id, route]) => [id, boundsOf(route)] as const));
  // How many of the other lines, as drawn now, a route crosses, as the lint counts them; the lines whose bounds miss
  // the route's are passed over unread (reading every line for every run made this quadratic in the lines).
  const crossingsOf = (route: readonly Pt[], id: string) => {
    const own = boundsOf(route);
    let n = 0;
    for (const a of lines)
      if (a.id !== id && boundsMeet(own, bounds.get(a.id)!) && pathsCross(route, drawn.get(a.id)!))
        n += 1;
    return n;
  };
  const moved = new Map<string, ArrowElement>();
  for (const room of rooms.values()) {
    const centre = (room.edge + room.far) / 2;
    // Runs within half a gap of each other were one channel (a trunk or a bus) and keep one slot, in their order.
    const ordered = [...room.runs].sort((p, q) => p.at - q.at);
    const slotOf: number[] = [];
    ordered.forEach((r, i) =>
      slotOf.push(
        i > 0 && r.at - ordered[i - 1]!.at < CHANNEL_GAP / 2
          ? slotOf[i - 1]!
          : (slotOf.at(-1) ?? -1) + 1,
      ),
    );
    const slots = slotOf.at(-1)! + 1;
    ordered.forEach((r, i) => {
      const at = centre + (slotOf[i]! - (slots - 1) / 2) * CHANNEL_GAP;
      const points =
        axis === 'TB'
          ? [
              { x: r.from.x, y: at },
              { x: r.to.x, y: at },
            ]
          : [
              { x: at, y: r.from.y },
              { x: at, y: r.to.y },
            ];
      const next = through(r.el, points, elements);
      const route = arrowRoutePoints(next, elements);
      if (crossingsOf(route, r.el.id) > crossingsOf(drawn.get(r.el.id)!, r.el.id)) return;
      moved.set(r.el.id, next);
      drawn.set(r.el.id, route);
      bounds.set(r.el.id, boundsOf(route));
    });
  }
  return elements.map((el) => moved.get(el.id) ?? el);
}
