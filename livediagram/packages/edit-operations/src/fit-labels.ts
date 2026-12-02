// Boxes grown to their text when a changeset is finalised (docs/specs/024-agents/blueprints/edit-operations.md
// "Finalise", EO58): an element this changeset added or whose label or text size it wrote is grown to hold its
// longest word and its wrapped lines, and what stood past it moves on to keep its gap, a band or frame behind it
// growing with it. A raw `add` keeps the size it names, so a note added at its neighbours' size with a longer text
// was cut at its foot ("support chat" lost below a Touchpoints note). A created circle crossing another is made
// see-through (document see-through-overlaps.ts).

import { seeThroughOverlaps, widenToLabels, type ElementId } from '@livediagram/document';
import { currentElements, replaceElement, touch, type EditState } from './state';

// The fields whose change can leave a box's text past its room.
const TEXT_FIELDS: ReadonlySet<string> = new Set([
  'label',
  'text',
  'textSize',
  'iconId',
  'shape',
  'entityFields',
]);

function fitted(state: EditState): Set<ElementId> {
  const ids = new Set<ElementId>(state.created);
  for (const [id, { written }] of state.touched)
    if (written.some((k) => TEXT_FIELDS.has(k))) ids.add(id);
  return ids;
}

export function fitLabels(state: EditState): void {
  const fit = fitted(state);
  if (fit.size === 0) return;
  const elements = currentElements(state);
  const kept = new Set(elements.filter((el) => !fit.has(el.id)).map((el) => el.id));
  // A created circle crossing another is drawn see-through, as a Venn's sets are (run b02).
  const out = seeThroughOverlaps(widenToLabels(elements, kept), new Set(state.created));
  for (const [i, el] of out.entries()) {
    const was = elements[i]!;
    if (el === was) continue;
    replaceElement(state, el);
    const touched = touch(state, el.id, state.touched.get(el.id)?.operation ?? 1);
    if (state.before.has(el.id) && touched.written.length === 0) touched.moved ??= 'make room';
  }
}
