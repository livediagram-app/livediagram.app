import type { Element } from '@livehuddle/document';

// What an undo or redo selects (docs/specs/007-editor/editor-app.md "Undo and redo"): the pieces the step brought back
// or changed, so a deleted piece undone is selected again, ready to move (QA 2026-11-29: an undone delete came back
// unselected). A step that only took pieces away selects nothing, and so does one that changed most of a large tab (a
// template, an import), where a selection of everything would be noise.

/** The most a step selects; past it, nothing is. */
export const STEP_SELECTION_LIMIT = 50;

/** The ids of `after`'s elements that are new or changed since `before`, in `after`'s order. */
export function stepSelection(before: readonly Element[], after: readonly Element[]): string[] {
  const was = new Map(before.map((el) => [el.id, el]));
  const ids: string[] = [];
  for (const el of after) {
    const old = was.get(el.id);
    // The same object is unchanged; a copy (a step grafts live state onto its snapshot) is compared by content.
    if (old === el || (old && JSON.stringify(old) === JSON.stringify(el))) continue;
    ids.push(el.id);
    if (ids.length > STEP_SELECTION_LIMIT) return [];
  }
  return ids;
}
