// The words a reader picked in a page's writing, as the selection menu's Comment and Add Action rows and their keys
// read them (docs/specs/030-knowledgebase/page-comments.md "Comments on the writing"): only in the writing while it is
// read (its view is not editable), never in the Title or a table's cell, where a note takes no mark. Pure but for the
// DOM it is handed.

/** Where the words picked may take a note: their writing; null when they may not. */
export type ReadingPick = { writing: HTMLElement };

// The writing's view while read: ProseMirror's own root, which marks itself read only (article-view-mount.ts).
const READ_WRITING = '.article-flow[data-readonly]';

/** Why a note takes no mark in a table's cell (a note marks a block's own runs); the edit toolbar says it too. */
export const NO_NOTE_IN_TABLE = 'Not available in a table';
/** Why a note takes no mark in the Title (the writing's h1). */
export const NO_NOTE_IN_TITLE = 'Not available in the Title';

const elementOf = (node: Node): Element | null =>
  node.nodeType === Node.ELEMENT_NODE ? (node as Element) : node.parentElement;

/** The writing being read that holds the whole of `range`, or null. */
export function readWritingOf(range: Range): HTMLElement | null {
  const start = elementOf(range.startContainer)?.closest<HTMLElement>(READ_WRITING) ?? null;
  if (!start) return null;
  const end = elementOf(range.endContainer)?.closest<HTMLElement>(READ_WRITING) ?? null;
  return end === start ? start : null;
}

/** Why the words take no note, when they start or end where a note takes no mark (the Title, a table); else null. */
export function noNoteWhy(range: Range): string | null {
  const ends = [range.startContainer, range.endContainer].map(elementOf);
  if (ends.some((el) => !!el?.closest('h1'))) return NO_NOTE_IN_TITLE;
  if (ends.some((el) => !!el?.closest('table'))) return NO_NOTE_IN_TABLE;
  return null;
}

/** Whether the words start or end where a note takes no mark. */
export const inNoNoteSpot = (range: Range): boolean => noNoteWhy(range) !== null;

/** The words picked now in a writing being read, where a note may go; null otherwise. */
export function readingPick(selection: Selection | null): ReadingPick | null {
  if (!selection || selection.isCollapsed || selection.rangeCount === 0) return null;
  const range = selection.getRangeAt(0);
  if (!selection.toString().trim()) return null;
  const writing = readWritingOf(range);
  if (!writing || inNoNoteSpot(range)) return null;
  return { writing };
}

/** The note a key asks for while words are picked: ⌘⌥M (Ctrl+Alt+M) a comment, ⌘⌥A (Ctrl+Alt+A) an action. By the
 *  key's place, since Option changes the letter a Mac types. */
export function noteKeyOf(
  e: Pick<KeyboardEvent, 'code' | 'altKey' | 'metaKey' | 'ctrlKey' | 'shiftKey'>,
  apple: boolean,
): 'comment' | 'action' | null {
  if (!e.altKey || e.shiftKey || (apple ? !e.metaKey || e.ctrlKey : !e.ctrlKey || e.metaKey))
    return null;
  if (e.code === 'KeyM') return 'comment';
  if (e.code === 'KeyA') return 'action';
  return null;
}
