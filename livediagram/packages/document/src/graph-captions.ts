// A small round node named under itself (docs/specs/015-api/mcp-server.md §4.7 "Events keep small"): a circle whose name
// needs more than the circle's floor, or a final state with any name, stays small (a BPMN event's size) and its name is
// a text under it, as BPMN writes an event's name (docs/specs/009-elements/bpmn.md "Names"). Grown to hold its name, a
// start event "Loss occurs" or a timer "14-day response SLA timer" swelled to over 100 px and dwarfed its lane (run b07).
//
// The layout places the node at the size circle and name take together (captionedNodes, graphToElements); once placed,
// before any line is routed, it becomes the circle at the top and the name's text under it (withCaptionsBelow).

import {
  glyphWidth,
  labelBoxSize,
  LOOK_FONT_PX,
  LOOK_LINE_EM,
  type GraphLook,
} from './graph-authoring';
import { CAPTION_GAP, CAPTION_NODE, CAPTION_OF, type CaptionSpec } from './graph-caption-node';
import { arrowRoutePoints } from '@liveworkspace/element-model/arrow-label-route';
import type { Element, GraphInputNode } from './index';

// A BPMN event's side, and a final state's (its bullseye a little larger, as the unnamed one's).
const EVENT_SIZE = 40;
const FINAL_STATE_SIZE = 40;
// The circle's floor in the look (graph-authoring LOOK_FLOOR): a name that fits it stays inside.
const CIRCLE_FLOOR = 96;
// The widest the name runs before it wraps.
const CAPTION_MAX_W = 150;
// The estimate's spare, so a name the estimate just fits still fits as drawn (label-fit.ts's WORD_SPARE).
const SPARE = 1.12;

/** The name's box: wrapped at CAPTION_MAX_W (a longer word widens it), a line per wrap. */
export function captionBox(label: string, look: GraphLook): { width: number; height: number } {
  const px = LOOK_FONT_PX[look.textSize];
  const space = glyphWidth(' ', px) * SPARE;
  const lines: number[] = [];
  for (const word of label.trim().split(/\s+/)) {
    const w = glyphWidth(word, px) * SPARE;
    const last = lines.length - 1;
    const joined = last >= 0 ? lines[last]! + space + w : Infinity;
    if (joined <= CAPTION_MAX_W) lines[last] = joined;
    else lines.push(w);
  }
  return {
    width: Math.ceil(Math.max(...lines) + 8),
    height: Math.ceil(lines.length * px * LOOK_LINE_EM + 4),
  };
}

/** The nodes, each circle too small for its name (and each named final state) marked to be named under itself. */
export function captionedNodes(
  nodes: readonly GraphInputNode[],
  look: GraphLook,
): GraphInputNode[] {
  return nodes.map((n) => {
    const label = (n.label ?? '').trim();
    if (!label || n.icon || (n.shape !== 'circle' && n.shape !== 'final-state')) return n;
    if (n.shape === 'circle' && labelBoxSize(label, 'circle', look).width <= CIRCLE_FLOOR) return n;
    const box = captionBox(label, look);
    const size = n.shape === 'final-state' ? FINAL_STATE_SIZE : EVENT_SIZE;
    return { ...n, [CAPTION_NODE]: { size, ...box, textSize: look.textSize } } as GraphInputNode;
  });
}

/** Each placed captioned node as its circle, in the middle of its place, and its name's text under it. */
export function withCaptionsBelow(elements: readonly Element[]): Element[] {
  if (!elements.some((el) => CAPTION_NODE in el)) return [...elements];
  const ids = new Set(elements.map((el) => el.id));
  const out: Element[] = [];
  for (const el of elements) {
    if (!(CAPTION_NODE in el) || el.type !== 'shape') {
      out.push(el);
      continue;
    }
    const { [CAPTION_NODE]: spec, ...rest } = el as typeof el & { [CAPTION_NODE]: CaptionSpec };
    let id = `${el.id}-name`;
    while (ids.has(id)) id += '-';
    ids.add(id);
    const cx = el.x + el.width / 2;
    const top = el.y + (el.height - spec.size) / 2;
    out.push(
      { ...rest, x: cx - spec.size / 2, y: top, width: spec.size, height: spec.size, label: '' },
      {
        id,
        type: 'text',
        x: cx - spec.width / 2,
        y: top + spec.size + CAPTION_GAP,
        width: spec.width,
        height: spec.height,
        label: el.label ?? '',
        textSize: spec.textSize,
        textAlignX: 'center',
        textAlignY: 'top',
        ...(el.layerId ? { layerId: el.layerId } : {}),
        [CAPTION_OF]: el.id,
      } as Element,
    );
  }
  return out;
}

type Rect = { x: number; y: number; width: number; height: number };
type Pt = { x: number; y: number };

// Whether a line's run from `a` to `b` passes through `r` (by the run's box: the graph's lines run level or upright).
const runMeets = (a: Pt, b: Pt, r: Rect) =>
  Math.min(a.x, b.x) < r.x + r.width &&
  Math.max(a.x, b.x) > r.x &&
  Math.min(a.y, b.y) < r.y + r.height &&
  Math.max(a.y, b.y) > r.y;

/** Once the lines are routed: a name a line runs through goes over its circle instead, where none does; every name's
 *  mark dropped. Linear in the lines' runs for each name, a few names on a drawing. */
export function settleCaptions(elements: readonly Element[]): Element[] {
  if (!elements.some((el) => CAPTION_OF in el)) return [...elements];
  const byId = new Map(elements.map((el) => [el.id, el] as const));
  const routes = elements.flatMap((el) =>
    el.type === 'arrow' ? [arrowRoutePoints(el, elements as Element[])] : [],
  );
  const crossed = (r: Rect) =>
    routes.some((pts) => pts.some((p, i) => i > 0 && runMeets(pts[i - 1]!, p, r)));
  return elements.map((el) => {
    if (!(CAPTION_OF in el)) return el;
    const { [CAPTION_OF]: of, ...text } = el as typeof el & { [CAPTION_OF]: string };
    const name = text as Element & Rect;
    const circle = byId.get(of) as (Element & Rect) | undefined;
    if (!circle || !crossed(name)) return name;
    const above = { ...name, y: circle.y - CAPTION_GAP - name.height };
    return crossed(above) ? name : above;
  });
}
