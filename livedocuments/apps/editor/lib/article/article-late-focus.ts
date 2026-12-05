// A late caret never takes focus the person has moved (docs/specs/007-editor/article-pages.md "A new article's
// caret"). A new article asks for the caret as it is made, and its writing takes it once the editor is on screen,
// which can be a moment later; by then a keyboard user may have opened a menu or tabbed on. The request carries what
// had focus when it was made, and the writing leaves focus the person has put somewhere of their own since.

/** The control that made the article: what has focus, or for an item of an open menu the button that opened it,
 *  which the menu hands focus back to as it closes (@liveworkspace/ui useMenu points that button at the menu with
 *  aria-controls while it is open). Focus back on that button is not the person's own move. */
export function controlThatAsked(doc: Document = document): Element | null {
  const active = doc.activeElement;
  const menu = active?.closest('[role="menu"][id]');
  if (!menu) return active;
  for (const trigger of doc.querySelectorAll('[aria-controls]')) {
    if (trigger.getAttribute('aria-controls') === menu.id) return trigger;
  }
  return active;
}

/** Whether the person has put focus somewhere of their own since `from` had it, so a late caret must leave it.
 *  Focus on nothing, on `from` (the control that made the article), on the canvas surface the editor opens on, or
 *  already in the writing is not theirs to keep. The canvas holds the floating panels too (the Toolbar strip, its
 *  menus), so only the surface itself counts, not what is inside it. */
export function focusMovedSince(from: Element | null, doc: Document = document): boolean {
  const now = doc.activeElement;
  if (!now || now === doc.body || now === doc.documentElement || now === from) return false;
  return !now.matches('[data-canvas-a11y-root]') && !now.closest('.ProseMirror');
}
