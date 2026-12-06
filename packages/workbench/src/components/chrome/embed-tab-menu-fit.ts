// How the embed's tab menu fits its frame (docs/specs/013-workspace/embeds.md "What renders" in every product, Work
// Tracker 1600): it opens above the switcher, so its height is the room between the switcher and the frame's top,
// and its width the room to the frame's right edge. Every row keeps its height; the menu scrolls past that.

/** Kept clear of the frame's edges, in px. */
export const EMBED_MENU_EDGE = 8;
/** The gap between the switcher and the menu above it (`mb-1`), in px. */
export const EMBED_MENU_GAP = 4;
/** One row's height, the least the menu shrinks to however short the frame. */
export const EMBED_MENU_MIN_HEIGHT = 32;
/** Wide enough for most names, and the most it grows to for a long one. */
export const EMBED_MENU_MIN_WIDTH = 176;
export const EMBED_MENU_MAX_WIDTH = 288;

export type EmbedMenuFit = { maxHeight: number; minWidth: number; maxWidth: number };

/** The menu's bounds for a switcher whose top-left corner is at (`left`, `top`) in a frame `viewportWidth` wide. */
export function embedMenuFit(top: number, left: number, viewportWidth: number): EmbedMenuFit {
  const maxHeight = Math.max(
    EMBED_MENU_MIN_HEIGHT,
    Math.floor(top - EMBED_MENU_GAP - EMBED_MENU_EDGE),
  );
  const room = Math.floor(viewportWidth - left - EMBED_MENU_EDGE);
  const maxWidth = Math.max(0, Math.min(EMBED_MENU_MAX_WIDTH, room));
  return { maxHeight, minWidth: Math.min(EMBED_MENU_MIN_WIDTH, maxWidth), maxWidth };
}

export type ScrollView = { scrollTop: number; height: number; padding: number };
export type RowBox = { top: number; height: number };

/** The scrollTop that shows `row` in the middle of the view (the current tab, as the menu opens). */
export function centredScrollTop(row: RowBox, view: ScrollView): number {
  return Math.max(0, Math.round(row.top - (view.height - row.height) / 2));
}

/** The scrollTop that brings `row` just into view, or the same one when it already is (a row the keys reach). */
export function nearestScrollTop(row: RowBox, view: ScrollView): number {
  if (row.top - view.padding < view.scrollTop) return Math.max(0, row.top - view.padding);
  const bottom = row.top + row.height + view.padding;
  if (bottom > view.scrollTop + view.height) return bottom - view.height;
  return view.scrollTop;
}
