import type { Element, ElementId, Endpoint } from './element';
import { endpointPosition, type ElementIndex } from './geometry';

// An arrow end that names an element no longer on the tab, freed where it was drawn: a peer's arrow to a box an undo
// took back (each editor's undo history, docs/specs/012-collaboration/realtime-conflict-resolution.md "Undo is
// local"). Left attached, the end named an element that was gone and was drawn, and saved, at the canvas origin.
// Generic over each product's own element union; livediagram keeps its own copy beside its layer deletes.

type Keyed = { readonly id: ElementId; readonly type: string };
type Ends = { from: Endpoint; to: Endpoint };

const attachedTo = (end: Endpoint): ElementId | null =>
  end.kind === 'pinned' ? end.elementId : end.kind === 'on-arrow' ? end.arrowId : null;

/** `elements` with every arrow end naming an element missing from it freed, at the point it resolved to over
 *  `drawnOn` (the elements before the restore). The same array when no end changes. Linear in the elements. */
export function freeDanglingEnds<E extends Keyed>(
  elements: readonly E[],
  drawnOn: readonly E[] | ElementIndex,
): E[] {
  let ids: Set<ElementId> | null = null;
  const gone = (id: ElementId): boolean => {
    ids ??= new Set(elements.map((el) => el.id));
    return !ids.has(id);
  };
  const lookup = drawnOn as unknown as Element[] | ElementIndex;
  const free = (end: Endpoint): Endpoint => {
    const target = attachedTo(end);
    if (target === null || !gone(target)) return end;
    const { x, y } = endpointPosition(end, lookup);
    return { kind: 'free', x, y };
  };
  let out: E[] | null = null;
  elements.forEach((el, i) => {
    if (el.type !== 'arrow') return;
    const arrow = el as unknown as E & Ends;
    const from = free(arrow.from);
    const to = free(arrow.to);
    if (from === arrow.from && to === arrow.to) return;
    out ??= elements.slice();
    out[i] = { ...arrow, from, to };
  });
  return out ?? (elements as E[]);
}
