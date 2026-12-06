// Split into Shapes (docs/specs/008-canvas/split-and-combine.md "Split into Shapes"): one box listing items becomes
// one box per item, in a grid where it stood, each arrow that touched it copied onto every new box. Pure: the hook
// commits the result as one change.
import {
  elementSupportsText,
  isChip,
  isEventStormingNote,
  isFixedSizeElement,
  isFlowchartLane,
  isFlowchartStep,
  isMindNode,
  isPointerNote,
  type ArrowElement,
  type BoxedElement,
  type Element,
  type ElementId,
  type Endpoint,
} from '@livediagram/document';
import { textWordsWidth } from '@liveworkspace/element-model/text-fit';
import { splitItemsOffered } from './split-items';

/** The gap between the grid's boxes, in canvas px. */
export const SPLIT_GRID_GAP = 24;

/** The widest a split or combine grows a box to keep a long word whole, in canvas px; past it a word wraps as usual. */
export const MAX_WORD_FIT_WIDTH = 480;

/**
 * The width `box`'s type needs so no word of `texts` is cut across two rows, capped at MAX_WORD_FIT_WIDTH. One pass
 * over the words, each measured once.
 */
export function wordFitWidth(box: ListBox, texts: readonly string[]): number {
  let widest = 0;
  for (const text of texts) {
    for (const line of text.split('\n')) {
      for (const word of line.split(' ')) {
        if (word.length === 0) continue;
        widest = Math.max(widest, textWordsWidth({ ...box, type: 'text', x: 0, label: word }));
      }
    }
  }
  return Math.min(widest, MAX_WORD_FIT_WIDTH);
}

/** What a split or combine must leave alone: a locked layer's elements, and any a collaborator holds. */
export type Held = { has(id: ElementId): boolean };

/** The kinds a split or a combine works on: a text-carrying shape, a text element or a sticky. */
export type ListBox = Extract<BoxedElement, { type: 'shape' | 'text' | 'sticky' }>;

/**
 * Whether `el` is a box whose text a split or combine may rewrite: a shape with a label (not a self-drawing data
 * shape), a text or a sticky; not a mind node, a flowchart step or lane, an event-storming note (a lane holds it)
 * or a chip riding a host; not locked, and
 * not on a locked layer (`held`).
 */
export function isListBox(el: Element, held: Held): el is ListBox {
  if (el.type !== 'shape' && el.type !== 'text' && el.type !== 'sticky') return false;
  if (!elementSupportsText(el) || el.locked === true || held.has(el.id)) return false;
  if (isChip(el) || isPointerNote(el) || isEventStormingNote(el)) return false;
  return !isMindNode(el) && !isFlowchartStep(el) && !isFlowchartLane(el);
}

/** The items `el` would split into, or null when it cannot be split (fewer than two items, or not a list box). */
export function splittable(el: Element, held: Held): string[] | null {
  if (!isListBox(el, held)) return null;
  return splitItemsOffered(el.label);
}

/** The top-left of each of `n` cells, `w` by `h`, in a grid centred across `box` and starting at its top. */
export function gridSlots(
  box: { x: number; y: number; width: number; height: number },
  n: number,
): { x: number; y: number }[] {
  const cols = Math.ceil(Math.sqrt(n));
  const used = Math.min(cols, n);
  const span = used * box.width + (used - 1) * SPLIT_GRID_GAP;
  const left = box.x + box.width / 2 - span / 2;
  return Array.from({ length: n }, (_, i) => ({
    x: left + (i % cols) * (box.width + SPLIT_GRID_GAP),
    y: box.y + Math.floor(i / cols) * (box.height + SPLIT_GRID_GAP),
  }));
}

const repin = (ep: Endpoint, from: ElementId, to: ElementId): Endpoint =>
  ep.kind === 'pinned' && ep.elementId === from ? { ...ep, elementId: to } : ep;

const touches = (arrow: ArrowElement, id: ElementId) =>
  (arrow.from.kind === 'pinned' && arrow.from.elementId === id) ||
  (arrow.to.kind === 'pinned' && arrow.to.elementId === id);

/**
 * `elements` with box `id` split into one box per item: the first keeps the id (and with it its comments, note and
 * badges), the rest are new boxes `newId()` names, all in the original's place in the stacking order, laid out by
 * gridSlots. Each arrow pinned to the original gains a copy, without its bend, pinned to each new box. Null when the
 * box cannot be split. `ids` is the boxes in item order, for the selection after.
 */
export function splitShape(
  elements: readonly Element[],
  id: ElementId,
  held: Held,
  newId: () => string,
): { elements: Element[]; ids: ElementId[] } | null {
  const source = elements.find((el) => el.id === id);
  if (!source) return null;
  const items = splittable(source, held);
  if (!items || !isListBox(source, held)) return null;
  // Every box as wide as the original, or as its longest word needs (one width for all, so the grid stays even).
  const width = isFixedSizeElement(source)
    ? source.width
    : Math.max(source.width, wordFitWidth(source, items));
  const slots = gridSlots({ ...source, width }, items.length);
  const boxes: ListBox[] = items.map((label, i) => {
    const { richText: _richText, ...rest } = source;
    const base = { ...rest, label, width, x: slots[i]!.x, y: slots[i]!.y } as ListBox;
    if (i === 0) return base;
    // A new box: the look and none of the original's own attachments.
    const {
      commentThread: _thread,
      note: _note,
      noteRich: _noteRich,
      link: _link,
      action: _action,
      ...fresh
    } = base;
    return { ...fresh, id: newId() };
  });
  const out: Element[] = [];
  for (const el of elements) {
    if (el.id === id) {
      out.push(...boxes);
      continue;
    }
    out.push(el);
    if (el.type !== 'arrow' || !touches(el, id)) continue;
    // The arrow stays on the first box; a copy joins each of the others.
    const { curveOffset: _bend, curvePoints: _points, ...straight } = el;
    for (const box of boxes.slice(1)) {
      out.push({
        ...straight,
        id: newId(),
        from: repin(el.from, id, box.id),
        to: repin(el.to, id, box.id),
      });
    }
  }
  return { elements: out, ids: boxes.map((b) => b.id) };
}
