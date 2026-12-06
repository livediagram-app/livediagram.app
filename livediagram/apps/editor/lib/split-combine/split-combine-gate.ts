// Who may split or combine shapes (docs/specs/008-canvas/split-and-combine.md "One step, live, and who may"): an
// Editor. Both add or remove shapes and re-pin arrows, the board's structure, which a Participant never changes, so
// this reads the session's level rather than `isReadOnly` (true for a Participant too).
import type { Element } from '@livediagram/document';
import type { EditorCapabilities } from '@/lib/editor-capabilities';
import { splittable, type Held } from './split-shape';
import { combinable } from './combine-shapes';

type Can = Pick<EditorCapabilities, 'level'>;

/** The items Split into Shapes would make of `el` for this session, or null when it is not offered. */
export function canSplitShape(can: Can, el: Element, held: Held): string[] | null {
  return can.level === 'edit' ? splittable(el, held) : null;
}

/** How many shapes Combine Shapes would merge for this session, or 0 when it is not offered. */
export function canCombineShapes(can: Can, selected: readonly Element[], held: Held): number {
  if (can.level !== 'edit') return 0;
  return combinable(selected, held)?.length ?? 0;
}
