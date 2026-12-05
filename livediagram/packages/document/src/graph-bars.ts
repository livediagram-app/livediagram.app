// Fork and join bars (docs/specs/020-import-export/plantuml-import.md "Activity"): a PlantUML activity's `fork` and
// `end fork` draw as a thin bar from its first branch to its last, and each branch's line runs straight between the
// bar and its step, as UML draws them, rather than out of the bar's middle with a jog. Two passes:
// - fitBars, once the steps are placed and before the lines are routed: each bar spans its branches' centres.
// - straightBarEnds, once every line is routed: a line whose step sits square under (or beside) one of the bar's anchors
//   on the facing side (an end, a quarter or the middle) is pinned there and drawn straight; any other keeps its route.

import { anchorPosition } from '@liveworkspace/element-model/geometry';
import { isBoxed, type Anchor, type ArrowElement, type BoxedElement, type Element } from './index';

// The anchors along each side of a bar, end to end.
const ALONG: Record<'n' | 's' | 'e' | 'w', readonly Anchor[]> = {
  n: ['nw', 'nnw', 'n', 'nne', 'ne'],
  s: ['sw', 'ssw', 's', 'sse', 'se'],
  e: ['ne', 'ene', 'e', 'ese', 'se'],
  w: ['nw', 'wnw', 'w', 'wsw', 'sw'],
};
const OPPOSITE = { n: 's', s: 'n', e: 'w', w: 'e' } as const;
// How close a step's centre must be to an anchor to count as square under it, in px.
const SQUARE = 1;

/** Each line between a bar (`bars`, by id) and a step square to one of its anchors, pinned there and drawn straight. */
export function straightBarEnds(elements: Element[], bars: ReadonlySet<string>): Element[] {
  if (bars.size === 0) return elements;
  const boxes = new Map(elements.filter(isBoxed).map((b) => [b.id, b] as const));
  return elements.map((el) => {
    if (el.type !== 'arrow' || el.from.kind !== 'pinned' || el.to.kind !== 'pinned') return el;
    const fromBar = bars.has(el.from.elementId);
    const toBar = bars.has(el.to.elementId);
    if (fromBar === toBar) return el;
    const bar = boxes.get(fromBar ? el.from.elementId : el.to.elementId);
    const step = boxes.get(fromBar ? el.to.elementId : el.from.elementId);
    if (!bar || !step) return el;
    const across = bar.width >= bar.height;
    const centre = { x: step.x + step.width / 2, y: step.y + step.height / 2 };
    const side: 'n' | 's' | 'e' | 'w' = across
      ? centre.y > bar.y + bar.height / 2
        ? 's'
        : 'n'
      : centre.x > bar.x + bar.width / 2
        ? 'e'
        : 'w';
    const anchor = ALONG[side].find((a) => {
      const at = anchorPosition(bar, a);
      return Math.abs((across ? at.x : at.y) - (across ? centre.x : centre.y)) <= SQUARE;
    });
    if (!anchor) return el;
    const barEnd = { kind: 'pinned' as const, elementId: bar.id, anchor };
    const stepEnd = { kind: 'pinned' as const, elementId: step.id, anchor: OPPOSITE[side] };
    const { curvePoints: _curve, ...rest } = el;
    return {
      ...rest,
      from: fromBar ? barEnd : stepEnd,
      to: fromBar ? stepEnd : barEnd,
      arrowStyle: 'straight',
      exactStart: true,
      exactEnd: true,
    } satisfies ArrowElement;
  });
}

// The room a fork bar moved on past a step leaves on each side of itself, for a line to pass between.
const CHANNEL = 40;

/** Each bar with two or more branches on one side stretched or shrunk along itself to run from the first branch's
 *  centre to the last's, where that covers no other box; its thickness and its place along the flow kept. A fork bar
 *  that would cover a step laid level with it (a decision's other branch) moves on past that step instead, everything
 *  from its branches on pushed along to leave a clear channel either side of it. */
export function fitBars(elements: Element[], bars: ReadonlySet<string>): Element[] {
  if (bars.size === 0) return elements;
  const linked = new Map<string, string[]>();
  for (const el of elements) {
    if (el.type !== 'arrow' || el.from.kind !== 'pinned' || el.to.kind !== 'pinned') continue;
    for (const [end, other] of [
      [el.from.elementId, el.to.elementId],
      [el.to.elementId, el.from.elementId],
    ] as const)
      if (bars.has(end) && !bars.has(other))
        (linked.get(end) ?? linked.set(end, []).get(end)!).push(other);
  }
  let out = elements;
  for (const id of bars) out = fitBar(out, id, linked.get(id) ?? []);
  return out;
}

// A frame or lane holds steps; a bar may lie over one.
const isBand = (b: BoxedElement) =>
  b.type === 'shape' && (b.shape === 'frame' || b.shape === 'lane');

const overlapping = (boxes: readonly BoxedElement[], r: BoxedElement) =>
  boxes.filter(
    (b) =>
      b.id !== r.id &&
      !isBand(b) &&
      b.x < r.x + r.width &&
      r.x < b.x + b.width &&
      b.y < r.y + r.height &&
      r.y < b.y + b.height,
  );

function fitBar(elements: Element[], id: string, linkedIds: readonly string[]): Element[] {
  const boxes = elements.filter(isBoxed);
  const byId = new Map(boxes.map((b) => [b.id, b] as const));
  const bar = byId.get(id);
  if (!bar) return elements;
  const across = bar.width >= bar.height;
  const mid = (b: BoxedElement) => (across ? b.y + b.height / 2 : b.x + b.width / 2);
  const along = (b: BoxedElement) => (across ? b.x + b.width / 2 : b.y + b.height / 2);
  const start = (b: BoxedElement) => (across ? b.y : b.x);
  const end = (b: BoxedElement) => (across ? b.y + b.height : b.x + b.width);
  const steps = linkedIds.map((s) => byId.get(s)).filter((b): b is BoxedElement => !!b);
  // The branches: the side with more steps (a fork's below or after it, a join's above or before).
  const after = steps.filter((s) => mid(s) > mid(bar));
  const before = steps.filter((s) => mid(s) < mid(bar));
  const branches = after.length >= before.length ? after : before;
  if (branches.length < 2) return elements;
  const spots = branches.map(along);
  const [lo, hi] = [Math.min(...spots), Math.max(...spots)];
  if (hi - lo < 1) return elements;
  let next: BoxedElement = across
    ? { ...bar, x: lo, width: hi - lo }
    : { ...bar, y: lo, height: hi - lo };
  const hit = overlapping(boxes, next);
  if (!hit.length) return elements.map((el) => (el.id === id ? next : el));
  if (branches !== after) return elements;
  // Past the step it would cover with a channel either side, everything from its branches on pushed along for room.
  const thick = across ? bar.height : bar.width;
  const at = Math.max(...hit.map(end)) + CHANNEL;
  const from = Math.min(...branches.map(start));
  const push = Math.max(0, at + thick + CHANNEL - from);
  next = across ? { ...next, y: at } : { ...next, x: at };
  const moved = (b: BoxedElement): BoxedElement => {
    if (!push) return b;
    if (start(b) >= from) return across ? { ...b, y: b.y + push } : { ...b, x: b.x + push };
    if (isBand(b) && end(b) > from)
      return across ? { ...b, height: b.height + push } : { ...b, width: b.width + push };
    return b;
  };
  const shifted = elements.map((el) => (el.id === id ? next : isBoxed(el) ? moved(el) : el));
  return overlapping(shifted.filter(isBoxed), next).length ? elements : shifted;
}
