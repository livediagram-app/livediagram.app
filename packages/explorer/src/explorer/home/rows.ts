// How many rows each list widget on Home's dashboard shows, by look, and how tall its body is for them: the body keeps
// that height whatever is left for it (one-explorer.md "The movable widgets"), so the side column's height, and so
// Recent's fit beside it, never depend on what the widgets above took. The added widgets (one-explorer.md "Widgets you
// add") keep theirs the same way.

import type { Look } from './RecentWidget';

export const WIDGET_ROWS = {
  inbox: { narrow: 4, wide: 8 },
  live: { narrow: 4, wide: 8 },
  used: { narrow: 5, wide: 8 },
  cards: { narrow: 5, wide: 8 },
  folder: { narrow: 5, wide: 8 },
  knowledge: { narrow: 5, wide: 8 },
} as const;

// A row's height with its gap, in px: a list row (min-h-14 and gap-1), Most Used's (two lines and its chart), an
// Inbox line (a disc and one line, or two in the wide look), a card's two lines, a folder's row, a knowledge result
// (its title and a line of its passage).
const ROW_PX = {
  inbox: { narrow: 50, wide: 62 },
  live: { narrow: 60, wide: 60 },
  used: { narrow: 62, wide: 62 },
  cards: { narrow: 60, wide: 60 },
  folder: { narrow: 60, wide: 60 },
  knowledge: { narrow: 58, wide: 58 },
};

/** How many a widget shows in a look. */
export const rowsOf = (widget: keyof typeof WIDGET_ROWS, look: Look): number =>
  WIDGET_ROWS[widget][look];

/** The body's height for that many rows (two columns in the wide look), plus its footer line where it has one. */
export function bodyHeight(widget: keyof typeof WIDGET_ROWS, look: Look, footer = 0): number {
  const lines =
    look === 'wide' ? Math.ceil(WIDGET_ROWS[widget].wide / 2) : WIDGET_ROWS[widget].narrow;
  return lines * ROW_PX[widget][look] + footer;
}
