// Combine Shapes (docs/specs/008-canvas/split-and-combine.md "Combine Shapes"): several boxes become one, their text
// joined as lines in reading order, sized to fit, with every arrow that touched them kept on it and duplicates
// dropped. Pure: the hook commits the result as one change.
import {
  isFixedSizeElement,
  removeElements,
  withAttached,
  type Element,
  type ElementId,
  type Endpoint,
} from '@livediagram/document';
import { textWordsWidth } from '@liveworkspace/element-model/text-fit';
import { LABEL_LINE_HEIGHT } from '@liveworkspace/element-model/svg-render-primitives';
import { labelFontPx, readTextSize } from '@liveworkspace/model-core/label-font';
import { PADDING_PX } from '@liveworkspace/model-core/basics';
import { isListBox, type Held, type ListBox } from './split-shape';

// Room above and below the lines beyond the box's padding, in canvas px, so the estimate never clips a descender.
const COMBINE_TEXT_ROOM = 16;

/** The widest a combine grows a box to keep a long word whole, in canvas px; a longer word wraps as it would anyway. */
export const COMBINE_MAX_WORD_WIDTH = 480;

/** The members of `elements` a combine would merge, in reading order, or null when fewer than two qualify. */
export function combinable(elements: readonly Element[], held: Held): ListBox[] | null {
  const boxes = elements.filter((el): el is ListBox => isListBox(el, held));
  return boxes.length >= 2 ? readingOrder(boxes) : null;
}

/**
 * `boxes` in reading order: sorted by top, a box whose vertical centre lies within half the shorter height of a row's
 * first box joins that row, and each row reads left to right. O(n log n).
 */
export function readingOrder<B extends { x: number; y: number; height: number }>(
  boxes: readonly B[],
): B[] {
  const byTop = [...boxes].sort((a, b) => a.y - b.y || a.x - b.x);
  const rows: B[][] = [];
  for (const box of byTop) {
    const row = rows[rows.length - 1];
    const lead = row?.[0];
    const centre = (b: B) => b.y + b.height / 2;
    if (lead && Math.abs(centre(box) - centre(lead)) <= Math.min(box.height, lead.height) / 2) {
      row.push(box);
    } else rows.push([box]);
  }
  return rows.flatMap((row) => row.sort((a, b) => a.x - b.x));
}

// The height `label` needs at `width` in `box`'s type: each line's estimated width wraps into rows.
function neededHeight(box: ListBox, label: string, width: number): number {
  const padding = PADDING_PX[(box as { padding?: keyof typeof PADDING_PX }).padding ?? 'none'];
  const px =
    labelFontPx(readTextSize(box.textSize)) * ((box as { textScale?: number }).textScale ?? 1);
  let rows = 0;
  for (const line of label.split('\n')) {
    const need = textWordsWidth({ ...box, type: 'text', x: 0, width, label: line });
    rows += Math.max(1, Math.ceil(need / Math.max(1, width)));
  }
  return Math.ceil(rows * px * LABEL_LINE_HEIGHT + 2 * padding + COMBINE_TEXT_ROOM);
}

// The width the label's longest word needs in `box`'s type, so no word is cut across two rows (capped). One pass over
// the words, each measured once.
function widestWordWidth(box: ListBox, label: string): number {
  let widest = 0;
  for (const line of label.split('\n')) {
    for (const word of line.split(' ')) {
      if (word.length === 0) continue;
      widest = Math.max(widest, textWordsWidth({ ...box, type: 'text', x: 0, label: word }));
    }
  }
  return Math.min(widest, COMBINE_MAX_WORD_WIDTH);
}

const endKey = (ep: Endpoint) =>
  ep.kind === 'pinned'
    ? `p:${ep.elementId}`
    : ep.kind === 'on-arrow'
      ? `a:${ep.arrowId}:${ep.t}`
      : `f:${ep.x},${ep.y}`;

const repin = (ep: Endpoint, gone: ReadonlySet<ElementId>, to: ElementId): Endpoint =>
  ep.kind === 'pinned' && gone.has(ep.elementId) ? { ...ep, elementId: to } : ep;

const pinnedTo = (ep: Endpoint, id: ElementId) => ep.kind === 'pinned' && ep.elementId === id;

/**
 * `elements` with the boxes `ids` names merged into the first in reading order. Its label becomes every member's
 * label, one per line, blanks left out; it grows to fit them (never shrinks; a fixed-size box keeps its size) and
 * sits centred across the members' union, at its top. The other members go, with the chips riding them; each arrow
 * pinned to one is re-pinned to the kept box, one joining two members (now a self-loop) goes, and of arrows now
 * joining the same ends in the same direction the first stays. Null when fewer than two of `ids` can be combined.
 */
export function combineShapes(
  elements: readonly Element[],
  ids: ReadonlySet<ElementId>,
  held: Held,
): { elements: Element[]; id: ElementId } | null {
  const members = combinable(
    elements.filter((el) => ids.has(el.id)),
    held,
  );
  if (!members) return null;
  const kept = members[0]!;
  const gone = new Set(members.slice(1).map((m) => m.id));
  const label = members
    .map((m) => (m.label ?? '').trim())
    .filter((line) => line.length > 0)
    .join('\n');
  const left = Math.min(...members.map((m) => m.x));
  const right = Math.max(...members.map((m) => m.x + m.width));
  const top = Math.min(...members.map((m) => m.y));
  const fixed = isFixedSizeElement(kept);
  const width = fixed
    ? kept.width
    : Math.max(...members.map((m) => m.width), widestWordWidth(kept, label));
  const height = fixed ? kept.height : Math.max(kept.height, neededHeight(kept, label, width));
  const { richText: _richText, ...plain } = kept;
  const merged = {
    ...plain,
    label,
    width,
    height,
    x: (left + right) / 2 - width / 2,
    y: top,
  } as ListBox;

  // Arrows: re-pin, then drop the self-loops and the duplicates the merge made. An arrow the merge did not touch
  // always stays; of re-pinned ones, the first per pair of ends stays unless an untouched one holds it.
  const keyOf = (from: Endpoint, to: Endpoint) => `${endKey(from)}>${endKey(to)}`;
  const seen = new Set<string>();
  for (const el of elements) {
    if (el.type === 'arrow' && (pinnedTo(el.from, kept.id) || pinnedTo(el.to, kept.id))) {
      seen.add(keyOf(el.from, el.to));
    }
  }
  const drop = new Set<ElementId>();
  const rewired = elements.map((el) => {
    if (el.id === kept.id) return merged;
    if (el.type !== 'arrow') return el;
    const from = repin(el.from, gone, kept.id);
    const to = repin(el.to, gone, kept.id);
    if (from === el.from && to === el.to) return el;
    const key = keyOf(from, to);
    if ((pinnedTo(from, kept.id) && pinnedTo(to, kept.id)) || seen.has(key)) {
      drop.add(el.id);
      return el;
    }
    seen.add(key);
    return { ...el, from, to };
  });
  // A member's chips go with it, as on a delete; an arrow hung on a dropped arrow is freed where it was drawn.
  const remove = new Set([...withAttached(rewired, gone), ...drop]);
  return { elements: removeElements(rewired, remove), id: kept.id };
}
