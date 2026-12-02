// A label kept whole in the box it is written into (docs/specs/015-api/mcp-server.md §4.7 "Labels are kept whole"):
// a box never narrower than its longest word, so no word breaks mid-way ("CloudFron" / "t"), and a boundary or frame
// never narrower than its heading, so the heading never wraps out of its tab. Shared by the replace path (raw
// elements an agent placed), graph sizing and the lint that reports what is still short.

import { boundaryLayout, boundaryStyleOf } from '@liveworkspace/element-model/boundary';
import {
  inlineIconGap,
  inlineIconMetrics,
} from '@liveworkspace/element-model/svg-render-inline-icon';
import {
  LABEL_LINE_HEIGHT,
  estimatedLabelMeasure,
  fontSizeFor,
  wrapLabel,
} from '@liveworkspace/element-model/svg-render-primitives';
import { fittedEntityHeight } from '@liveworkspace/element-model/entity-fields';
import { PADDING_PX } from '@liveworkspace/model-core/basics';
import { labelFontPx } from '@liveworkspace/model-core/label-font';
import { drawsStandardLabel, labelRoom } from './svg-render-describe';
import { fitC4CardBody } from './c4-look';
import { boundaryEventsOf, boundaryReserve, seatOnEdge } from './bpmn-boundary';
import { spanIndex } from './span-index';
import type { BoxedElement, Element } from './index';

// The estimate (0.55 em a character) runs a little narrow of a real face's capitals and bold: a word is given this
// much more, so one the estimate just fits still fits as drawn.
const WORD_SPARE = 1.12;
// Heading words drawn bold in a tab: what boundaryLayout reckons a title's characters at.
const TAB_MARGIN = 28;
// A bold title runs this much wider than the estimate's regular face.
const BOLD_SPARE = 1.08;

const labelOf = (el: Element): string => {
  const label: unknown = Reflect.get(el, 'label');
  return typeof label === 'string' ? label : '';
};

/** The longest word of a label, by the estimate. */
function longestWord(label: string, px: number, spare: number): { word: string; width: number } {
  const measure = estimatedLabelMeasure(px);
  let best = { word: '', width: 0 };
  for (const word of label.split(/\s+/)) {
    const width = measure(word) * spare;
    if (width > best.width) best = { word, width };
  }
  return best;
}

// The width a box's label wraps in, less the room a glyph beside it takes.
function wordRoom(el: BoxedElement, label: string): number {
  const room = labelRoom(el).width;
  const iconId: unknown = Reflect.get(el, 'iconId');
  const position: unknown = Reflect.get(el, 'iconPosition');
  if (el.type !== 'shape' || typeof iconId !== 'string' || !iconId) return room;
  if (position === 'above' || position === 'below') return room;
  const { iconSize } = inlineIconMetrics(el, label, el.textSize ?? 'md');
  return room - iconSize - inlineIconGap(iconSize, true);
}

/** How much wider a box must be for its longest word to sit whole on a line; 0 when it does, or when the label does
 *  not wrap as an ordinary label (a boundary's title, a self-drawn face, a label that scales to fit). */
export function wordShortfall(
  el: BoxedElement,
  // The lint reads at the estimate itself (a word it flags is past doubt); a write widens with the spare.
  spare = WORD_SPARE,
): { word: string; by: number } {
  const label = labelOf(el);
  if (!label.trim() || el.textSize === 'scale' || !drawsStandardLabel(el))
    return { word: '', by: 0 };
  if (el.type === 'shape' && (el.shape === 'boundary' || el.shape === 'frame'))
    return { word: '', by: 0 };
  const px = fontSizeFor(el.textSize, el.type === 'sticky');
  const { word, width } = longestWord(label, px, spare);
  const room = wordRoom(el, label);
  return { word, by: width > room ? Math.ceil(width - room) : 0 };
}

/** The width a frame needs for its heading (its label, top-left, on one line) to fit inside its padding. */
export function frameHeadingWidth(
  label: string,
  textSize?: unknown,
  padding: keyof typeof PADDING_PX = 'lg',
): number {
  const px = fontSizeFor(typeof textSize === 'string' ? (textSize as never) : undefined);
  return Math.ceil(estimatedLabelMeasure(px)(label.trim()) * WORD_SPARE + 2 * PADDING_PX[padding]);
}

/** How much wider a frame or a boundary (tab style) must be for its heading to fit on one line, as boundaryLayout
 *  lays a boundary's tab out; 0 for any other element. */
export function headingShortfall(el: BoxedElement, spare = WORD_SPARE): number {
  if (el.type === 'shape' && el.shape === 'frame') {
    const label = labelOf(el);
    if (!label.trim() || el.textSize === 'scale') return 0;
    const need = frameHeadingWidth(label, el.textSize, el.padding ?? 'lg') / (WORD_SPARE / spare);
    return need > el.width ? Math.ceil(need - el.width) : 0;
  }
  if (el.type !== 'shape' || el.shape !== 'boundary') return 0;
  const title = labelOf(el).replace(/[*_`~]/g, '');
  if (!title.trim() || boundaryStyleOf(el) !== 'tab') return 0;
  const icon = !!Reflect.get(el, 'iconId');
  const wide = boundaryLayout(1e6, el.height, {
    style: 'tab',
    icon,
    titleChars: title.length,
    meta: false,
    // The title at the label's own size, as the canvas measures it (BoundaryFace: labelFontPx(textSize), bold unless
    // set regular), by the estimate with a bold's spare (boundaryLayout's own reckoning, 0.66 em a character, is a
    // tab's generous width, not where the words break). Measured at a fixed 14 px, run 13's `md` "Public subnets
    // (2 AZs)" read as fitting its 260 px boundary and drew as "Public subnets (2".
    titleWidth:
      estimatedLabelMeasure(labelFontPx(el.textSize))(title) *
      spare *
      (Reflect.get(el, 'textBold') === false ? 1 : BOLD_SPARE),
  });
  const need = wide.tab!.width + TAB_MARGIN;
  return need > el.width ? Math.ceil(need - el.width) : 0;
}

// The width a box needs: a slanted or inset kind's room grows slower than its width, so widen until it fits.
function widened(el: BoxedElement): number {
  let width = el.width;
  for (let i = 0; i < 8; i++) {
    const at = { ...el, width };
    const by = Math.max(wordShortfall(at).by, headingShortfall(at));
    if (by === 0) break;
    width += by;
  }
  return width;
}

/** How much taller a box must be for its label's wrapped lines to fit its room; 0 when they do, or when the label
 *  does not wrap as an ordinary label. Measured as the lint's `label-overflow` measures, with the spare a write keeps. */
export function linesShortfall(el: BoxedElement, spare = WORD_SPARE): number {
  const label = labelOf(el);
  if (!label.trim() || el.textSize === 'scale' || !drawsStandardLabel(el)) return 0;
  if (el.type === 'shape' && (el.shape === 'boundary' || el.shape === 'frame')) return 0;
  if (Reflect.get(el, 'richText')) return 0;
  const px = fontSizeFor(el.textSize, el.type === 'sticky');
  const room = labelRoom(el);
  const measure = estimatedLabelMeasure(px);
  const lines = wrapLabel(label, wordRoom(el, label), (t) => measure(t) * spare, true).length;
  const need = lines * px * LABEL_LINE_HEIGHT;
  return need > room.height ? Math.ceil(need - room.height) : 0;
}

// The height a box needs: an inset kind's room grows slower than its height, so grow until it fits. `reserve` is kept
// clear of the label besides (a task's boundary event, bpmn-boundary.ts): its centred lines fit in what is left.
function heightened(el: BoxedElement, reserve = 0): number {
  let height = el.height;
  for (let i = 0; i < 8; i++) {
    const by = linesShortfall({ ...el, height: height - reserve });
    if (by === 0) break;
    height += by;
  }
  // An entity holds its rows: grown to them here, and never left taller (rowsHeight).
  const rows = rowsHeight(el);
  if (rows !== null) height = Math.max(height, rows);
  // A card's body wraps under its title and meta line, in the room cardLayout leaves it: grown as a C4 card's is, so a
  // recipe card's "25 min · 4.6 ★" is not cut at its foot (run b08).
  if (el.type === 'shape' && el.shape === 'card') height = fitC4CardBody({ ...el, height }).height;
  return height;
}

// The height an entity's rows take, when it has rows; null otherwise. A UML class written 320 tall for eight rows
// drew half of it empty (run b06).
function rowsHeight(el: BoxedElement): number | null {
  if (el.type !== 'shape' || el.shape !== 'entity' || !el.entityFields?.length) return null;
  return fittedEntityHeight(el.entityFields.length, el);
}

const overlapsX = (a: BoxedElement, b: BoxedElement) => a.x < b.x + b.width && b.x < a.x + a.width;
const overlapsY = (a: BoxedElement, b: BoxedElement) =>
  a.y < b.y + b.height && b.y < a.y + a.height;
const holds = (outer: BoxedElement, inner: BoxedElement) =>
  outer.x <= inner.x &&
  outer.y <= inner.y &&
  outer.x + outer.width >= inner.x + inner.width &&
  outer.y + outer.height >= inner.y + inner.height;

type Axis = { pos: 'x' | 'y'; size: 'width' | 'height'; level: typeof overlapsY };
const ACROSS: Axis = { pos: 'x', size: 'width', level: overlapsY };
const DOWN: Axis = { pos: 'y', size: 'height', level: overlapsX };

type Box = BoxedElement & Element;
const isBox = (e: Element): e is Box => 'width' in e && 'x' in e;

type Relations = {
  members: ReadonlyMap<string, readonly Box[]>;
  before: ReadonlyMap<string, readonly Box[]>;
  byArea: readonly Box[];
};
// Per sorted list (one per axis in a widenToLabels call, made once there), so the passes that relax it again reuse them.
const relationsMemo = new WeakMap<readonly Box[], Relations>();

/** What each box holds, and what stands before it level with it (what may push it), read from the boxes as first
 *  given: neither changes as boxes move, so no round scans every pair again (spanIndex). */
function relationsOf(sorted: readonly Box[], axis: Axis): Relations {
  const known = relationsMemo.get(sorted);
  if (known) return known;
  const { pos, size } = axis;
  const end = (b: Box) => b[pos] + b[size];
  const other = axis === ACROSS ? DOWN : ACROSS;
  const along = spanIndex(sorted, (b) => b[pos], end);
  const across = spanIndex(
    sorted,
    (b) => b[other.pos],
    (b) => b[other.pos] + b[other.size],
  );
  const members = new Map<string, Box[]>();
  const before = new Map<string, Box[]>();
  for (const b of sorted) {
    members.set(
      b.id,
      along(b[pos], end(b)).filter((m) => m.id !== b.id && holds(b, m)),
    );
    before.set(
      b.id,
      across(b[other.pos], b[other.pos] + b[other.size]).filter(
        (g) => g.id !== b.id && b[pos] >= end(g) - 0.5 && axis.level(b, g),
      ),
    );
  }
  const byArea = [...sorted].sort((a, b) => a.width * a.height - b.width * b.height);
  const out = { members, before, byArea };
  relationsMemo.set(sorted, out);
  return out;
}

/** Settles the room along one axis once boxes have grown: what stood past a box, level with it, keeps the gap it had to
 *  the box's far edge, and a container keeps the margin it had past what it holds, read from the boxes as first given.
 *  Each box answers to the furthest that pushes it, so a row of boxes grown alike moves what is past them once. Only
 *  boxes already moved or grown push. What a box holds and what may push it are found once, by spans (spanIndex), so
 *  a round reads each box's neighbours, not every pair. */
function relax(
  now: Map<string, Box>,
  original: ReadonlyMap<string, Box>,
  sorted: readonly Box[],
  axis: Axis,
): void {
  const { pos, size } = axis;
  const end = (b: Box) => b[pos] + b[size];
  const moved = (id: string) => {
    const a = now.get(id)!;
    const b = original.get(id)!;
    return a[pos] !== b[pos] || a[size] !== b[size];
  };
  const set = (id: string, patch: Partial<Box>) =>
    now.set(id, { ...now.get(id)!, ...patch } as Box);
  const { members, before, byArea } = relationsOf(sorted, axis);
  for (let round = 0; round < 4; round++) {
    let changed = false;
    // Never empty: relax runs only once a box has grown, and again only after a round changed one.
    const pushers = new Set(sorted.filter((b) => moved(b.id)).map((b) => b.id));
    for (const o of sorted) {
      let need = now.get(o.id)![pos];
      for (const g of before.get(o.id)!)
        if (pushers.has(g.id)) need = Math.max(need, end(now.get(g.id)!) + o[pos] - end(g));
      const by = need - now.get(o.id)![pos];
      if (by <= 0.5) continue;
      changed = true;
      // What it holds moves with it.
      for (const m of [o, ...members.get(o.id)!]) set(m.id, { [pos]: now.get(m.id)![pos] + by });
      pushers.add(o.id);
    }
    // A container keeps its margin past what it holds; innermost first, so a grown member grows its parents in turn.
    for (const c of byArea) {
      const cur = now.get(c.id)!;
      let far = end(cur);
      for (const m of members.get(c.id)!)
        if (moved(m.id)) far = Math.max(far, end(now.get(m.id)!) + end(c) - end(m));
      if (far > end(cur) + 0.5) {
        set(c.id, { [size]: far - cur[pos] });
        changed = true;
      }
    }
    if (!changed) return;
  }
}

/**
 * Fits every box to its label, making the room beside it. A box narrower than its longest word or its heading widens;
 * one too short for its wrapped lines grows down. What stood past its far edge, level with it, moves on so it keeps the
 * gap it had, carrying what it holds, and a container holding it grows to keep its own margin. Pinned arrows follow
 * their ends. Elements in `kept` (the tab already had them, as a person left them) are never resized, only moved
 * aside. O(rounds × boxes × neighbours).
 */
export function widenToLabels(
  elements: readonly Element[],
  kept: ReadonlySet<string> = new Set(),
): Element[] {
  const boxes = elements.filter(isBox);
  const original = new Map(boxes.map((b) => [b.id, b] as const));
  const now = new Map(original);
  const byArea = (a: Box, b: Box) => b.width * b.height - a.width * a.height;
  // A task with an event on its edge keeps the event's height clear of its label, fitted whenever the event is.
  const edge = boundaryEventsOf(boxes);
  const reserve = boundaryReserve(boxes, edge);
  const freed = new Set([...edge].filter(([e]) => !kept.has(e)).map(([, t]) => t));
  // Outermost first: a container widened for its heading is wider before what it holds is measured.
  const fitted = boxes.filter((b) => !kept.has(b.id) || freed.has(b.id)).sort(byArea);
  // Containers before what they hold when they start level.
  let across: Box[] | undefined;
  let down: Box[] | undefined;
  // An entity taller than its rows comes down to them first; nothing past it moves up.
  for (const b of fitted) {
    const rows = rowsHeight(b);
    if (rows !== null && rows < b.height) now.set(b.id, { ...b, height: rows });
  }
  // Growing down can take room from a word (a taller box's icon is larger), so settle twice.
  for (let pass = 0; pass < 2; pass++) {
    let grew = false;
    for (const b of fitted) {
      const width = widened(now.get(b.id)!);
      if (width > now.get(b.id)!.width) {
        now.set(b.id, { ...now.get(b.id)!, width });
        grew = true;
      }
    }
    if (grew)
      relax(
        now,
        original,
        (across ??= [...boxes].sort((a, b) => a.x - b.x || byArea(a, b))),
        ACROSS,
      );
    let taller = false;
    for (const b of fitted) {
      const height = heightened(now.get(b.id)!, reserve.get(b.id));
      if (height > now.get(b.id)!.height) {
        now.set(b.id, { ...now.get(b.id)!, height });
        taller = true;
      }
    }
    if (taller)
      relax(now, original, (down ??= [...boxes].sort((a, b) => a.y - b.y || byArea(a, b))), DOWN);
    if (!grew && !taller) break;
  }
  // Each event back on its task's foot, wherever the task now ends.
  for (const [e, t] of edge)
    if (!kept.has(e) || !kept.has(t)) now.set(e, seatOnEdge(now.get(e)!, now.get(t)!));
  return elements.map((e) => {
    const b = now.get(e.id);
    return b && b !== original.get(e.id) ? b : e;
  });
}

/** Every frame and boundary widened to its heading, what stands beside it making room; nothing else resized. Tiers frame
 *  a group round its members alone: run 13's "Public subnets (AZ A + AZ B)" framed one load balancer, its heading cut. */
export function headingsWhole(elements: readonly Element[]): Element[] {
  const kept = new Set(
    elements
      .filter((e) => !(e.type === 'shape' && (e.shape === 'frame' || e.shape === 'boundary')))
      .map((e) => e.id),
  );
  return kept.size === elements.length ? [...elements] : widenToLabels(elements, kept);
}
