// Self-edges as loops round a corner (docs/specs/015-api/mcp-server.md §4.7 "Self-edges"): an edge from a node to
// itself leaves the node's side and comes back into its top, round the corner with the most room, far enough out that
// its label sits on the loop's top run clear of the node. Left to the elbow pass it ran from the node's foot straight
// up through it, and an ER table's "parent_of" was written over its own columns.

import { through } from './graph-look-routes';
import { labelWidth } from './graph-look-labels';
import { isBoxed, type Anchor, type ArrowElement, type BoxedElement, type Element } from './index';

// How far out a loop runs at least, and the room its label keeps either end of the top run.
const LOOP_REACH = 32;
const LOOP_LABEL_ROOM = 16;

type Pt = { x: number; y: number };

export function loopSelfEdges(elements: Element[]): Element[] {
  const selfs = elements.filter(
    (el): el is ArrowElement =>
      el.type === 'arrow' &&
      el.from.kind === 'pinned' &&
      el.to.kind === 'pinned' &&
      el.from.elementId === el.to.elementId,
  );
  if (selfs.length === 0) return elements;
  const boxes = new Map(elements.filter(isBoxed).map((b) => [b.id, b] as const));
  const solid = [...boxes.values()].filter(
    (b) => !(b.type === 'shape' && (b.shape === 'frame' || b.shape === 'lane')),
  );
  // Loops on one node step out one track further each, so two never run on one line.
  const count = new Map<string, number>();
  const looped = new Map<string, ArrowElement>();
  for (const a of selfs) {
    const box = boxes.get((a.from as { elementId: string }).elementId);
    if (!box) continue;
    const k = count.get(box.id) ?? 0;
    count.set(box.id, k + 1);
    const label = a.label?.trim() ? labelWidth(a.label) + LOOP_LABEL_ROOM : 0;
    // The top run spans a quarter of the box and the reach: it holds the label, so the reach makes up what it lacks.
    const reach = Math.max(LOOP_REACH, label - box.width / 4) + k * LOOP_REACH;
    const right = roomOn(box, 1, reach, solid) >= roomOn(box, -1, reach, solid);
    looped.set(a.id, loopAround(a, box, right, reach, LOOP_REACH * (k + 1), elements));
  }
  return elements.map((el) => looped.get(el.id) ?? el);
}

// How clear the strip beside `box` on one side is, out to `reach` and over its top: 1 when nothing stands there, less
// the more boxes it meets.
function roomOn(box: BoxedElement, side: 1 | -1, reach: number, solid: BoxedElement[]): number {
  const strip = {
    x: side === 1 ? box.x + box.width / 2 : box.x - reach,
    y: box.y - reach,
    width: box.width / 2 + reach,
    height: box.height / 2 + reach,
  };
  const hits = solid.filter(
    (o) =>
      o.id !== box.id &&
      o.x < strip.x + strip.width &&
      o.x + o.width > strip.x &&
      o.y < strip.y + strip.height &&
      o.y + o.height > strip.y,
  ).length;
  return 1 / (1 + hits);
}

// The loop: out of the side at its upper quarter, up past the top by `rise`, across, and down into the top's quarter
// on that side.
function loopAround(
  a: ArrowElement,
  box: BoxedElement,
  right: boolean,
  reach: number,
  rise: number,
  elements: Element[],
): ArrowElement {
  const from: Anchor = right ? 'ene' : 'wnw';
  const to: Anchor = right ? 'nne' : 'nnw';
  const anchored: ArrowElement = {
    ...a,
    from: { ...(a.from as { kind: 'pinned'; elementId: string }), anchor: from },
    to: { ...(a.to as { kind: 'pinned'; elementId: string }), anchor: to },
  };
  const sideX = right ? box.x + box.width + reach : box.x - reach;
  const top = box.y - rise;
  const start: Pt = { x: right ? box.x + box.width : box.x, y: box.y + box.height / 4 };
  const end: Pt = { x: box.x + (right ? (box.width * 3) / 4 : box.width / 4), y: box.y };
  return through(
    { ...anchored, arrowStyle: 'angled' },
    [
      { x: sideX, y: start.y },
      { x: sideX, y: top },
      { x: end.x, y: top },
    ],
    elements,
  );
}
