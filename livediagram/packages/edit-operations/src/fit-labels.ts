// Boxes grown to their text when a changeset is finalised (docs/specs/024-agents/blueprints/edit-operations.md
// "Finalise", EO58): an element this changeset added or whose label, text size or size it wrote is grown to hold its
// longest word and its wrapped lines, and what stood past it moves on to keep its gap, a band or frame behind it
// growing with it. A raw `add` keeps the size it names, so a note added at its neighbours' size with a longer text
// was cut at its foot ("support chat" lost below a Touchpoints note). A created circle crossing another is made
// see-through (document see-through-overlaps.ts). Then each line it added or wrote keeps out from behind boxes and its
// label off other lines (docs/specs/015-api/mcp-server.md §4.7).

import {
  anchorsClearOfBoxes,
  labelsOffLines,
  seeThroughOverlaps,
  widenToLabels,
  type ElementId,
} from '@livediagram/document';
import { currentElements, replaceElement, touch, type EditState } from './state';

// The fields whose change can leave a box's text past its room: its text, and its size (runs b07 and b09 put every
// box back to the size first written for it, narrower than its label, and words broke mid-way).
const TEXT_FIELDS: ReadonlySet<string> = new Set([
  'label',
  'text',
  'textSize',
  'iconId',
  'shape',
  'entityFields',
  'width',
  'height',
]);

// A size the format refuses (negative, not a number) is left for the check after to name, never fitted over.
const SIZE_FIELDS: ReadonlySet<string> = new Set(['width', 'height']);
const validSize = (v: unknown) => typeof v === 'number' && Number.isFinite(v) && v >= 0;

function fitted(state: EditState): Set<ElementId> {
  const ids = new Set<ElementId>(state.created);
  const byId = new Map(currentElements(state).map((el) => [el.id, el] as const));
  for (const [id, { written }] of state.touched) {
    if (!written.some((k) => TEXT_FIELDS.has(k))) continue;
    const el = byId.get(id);
    const sized = written.filter((k) => SIZE_FIELDS.has(k));
    if (el && sized.some((k) => !validSize(Reflect.get(el, k)))) continue;
    ids.add(id);
  }
  return ids;
}

export function fitLabels(state: EditState): void {
  const fit = fitted(state);
  // The arrows this changeset added or wrote: an angled one behind a box takes the sides that keep it clear, and a label
  // another line strikes slides along its line to a clear spot.
  const lines = new Set<ElementId>([...state.created, ...state.touched.keys()]);
  // Every element fitted is one added or written, so nothing touched is nothing to do.
  if (lines.size === 0) return;
  const elements = currentElements(state);
  const kept = new Set(elements.filter((el) => !fit.has(el.id)).map((el) => el.id));
  // A created circle crossing another is drawn see-through, as a Venn's sets are (run b02).
  const widened = fit.size === 0 ? elements : widenToLabels(elements, kept);
  const out = labelsOffLines(
    anchorsClearOfBoxes(seeThroughOverlaps(widened, new Set(state.created)), lines),
    { only: lines },
  );
  for (const [i, el] of out.entries()) {
    const was = elements[i]!;
    if (el === was) continue;
    replaceElement(state, el);
    const touched = touch(state, el.id, state.touched.get(el.id)?.operation ?? 1);
    if (state.before.has(el.id) && touched.written.length === 0) touched.moved ??= 'make room';
  }
}
