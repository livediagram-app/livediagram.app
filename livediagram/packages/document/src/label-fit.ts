// A label kept whole in the box it is written into (docs/specs/015-api/mcp-server.md §4.7 "Labels are kept whole"):
// a box never narrower than its longest word, so no word breaks mid-way ("CloudFron" / "t"), and a boundary or frame
// never narrower than its heading, so the heading never wraps out of its tab. Shared by the replace path (raw
// elements an agent placed), graph sizing and the lint that reports what is still short.

import {
  BOUNDARY_TITLE_PX,
  boundaryLayout,
  boundaryStyleOf,
} from '@liveworkspace/element-model/boundary';
import {
  inlineIconGap,
  inlineIconMetrics,
} from '@liveworkspace/element-model/svg-render-inline-icon';
import {
  estimatedLabelMeasure,
  fontSizeFor,
} from '@liveworkspace/element-model/svg-render-primitives';
import { PADDING_PX } from '@liveworkspace/model-core/basics';
import { drawsStandardLabel, labelRoom } from './svg-render-describe';
import type { BoxedElement, Element } from './index';

// The estimate (0.55 em a character) runs a little narrow of a real face's capitals and bold: a word is given this
// much more, so one the estimate just fits still fits as drawn.
const WORD_SPARE = 1.12;
// Heading words drawn bold in a tab: what boundaryLayout reckons a title's characters at.
const TAB_MARGIN = 28;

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
    // The title bold at the tab's size, by the estimate (boundaryLayout's own reckoning, 0.66 em a character, is a
    // tab's generous width, not where the words break).
    titleWidth: estimatedLabelMeasure(BOUNDARY_TITLE_PX)(title) * spare,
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

const overlapsY = (a: BoxedElement, b: BoxedElement) =>
  a.y < b.y + b.height && b.y < a.y + a.height;
const holds = (outer: BoxedElement, inner: BoxedElement) =>
  outer.x <= inner.x &&
  outer.y <= inner.y &&
  outer.x + outer.width >= inner.x + inner.width &&
  outer.y + outer.height >= inner.y + inner.height;

/**
 * Widens every box narrower than its longest word or its heading, making the room beside it: what stands to its
 * right, level with it, moves right by as much, and a container holding it grows by as much, so a hand-placed layout
 * keeps its gaps. Pinned arrows follow their ends. Elements in `kept` (the tab already had them, as a person left
 * them) are never resized, only moved aside. O(boxes × widened).
 */
export function widenToLabels(
  elements: readonly Element[],
  kept: ReadonlySet<string> = new Set(),
): Element[] {
  let out = [...elements];
  const boxes = () => out.filter((e): e is BoxedElement & Element => 'width' in e && 'x' in e);
  // Outermost first: a container widened for its heading is wider before what it holds makes room inside it.
  const order = boxes()
    .filter((b) => !kept.has(b.id))
    .sort((a, b) => b.width * b.height - a.width * a.height)
    .map((b) => b.id);
  for (const id of order) {
    const el = boxes().find((b) => b.id === id)!;
    const width = widened(el);
    const d = width - el.width;
    if (d <= 0) continue;
    const right = el.x + el.width;
    const all = boxes();
    // What moves: whatever stands right of it, level with it, and whatever those hold (a container's lower members).
    const moved = new Set(all.filter((o) => o.id !== id && o.x >= right - 0.5 && overlapsY(o, el)));
    for (const o of all)
      if (o.x >= right - 0.5 && [...moved].some((m) => holds(m, o))) moved.add(o);
    const movedIds = new Set([...moved].map((o) => o.id));
    out = out.map((other) => {
      if (other.id === id) return { ...other, width } as Element;
      if (movedIds.has(other.id)) return { ...other, x: (other as BoxedElement).x + d } as Element;
      if ('width' in other && 'x' in other && holds(other, el))
        return { ...other, width: other.width + d };
      return other;
    });
  }
  return out;
}
