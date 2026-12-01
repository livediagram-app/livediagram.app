// Class strings the Explorer's surfaces repeat, copied from liveplanner's (surface-classes.ts, cardGrid.ts,
// brand-classes.ts) so a tweak reaches every one. Colours are Tailwind's slate and the host app's `brand`
// ramp (`--color-brand-*`), so each app's accent applies without the package knowing it.

/** A bordered card that holds a list of rows (Explorer views, Trash, Inbox). */
export const LIST_CARD =
  'overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-800';

/** Two across on a phone (Work Tracker 1519: one a row wasted the width; three cut names to a letter), then a column
 *  more at each step of the pane's width (the pane is the container, EXPLORER_PANE): three at 40rem, four at 64rem,
 *  five at 84rem, six at 104rem, so a card stays about 13 to 22rem wide from a small window to a 2560 px monitor
 *  (Work Tracker 1568). A little less air between them on a phone. */
export const CARD_GRID =
  'grid grid-cols-2 gap-3 sm:gap-4 @[40rem]:grid-cols-3 @[64rem]:grid-cols-4 @[84rem]:grid-cols-5 @[104rem]:grid-cols-6';

/** The Library's tiles (a space's items, a library's shapes): smaller than cards, so two to eight across by the
 *  pane's width (six at a 1280 px window, as before). Each caller adds its own gap. */
export const TILE_GRID =
  'grid grid-cols-2 @[30rem]:grid-cols-4 @[56rem]:grid-cols-6 @[96rem]:grid-cols-8';

/** The Image Gallery's pictures: two to six across by the pane's width (four at a 1280 px window, as before). */
export const PICTURE_GRID =
  'grid grid-cols-2 gap-4 @[30rem]:grid-cols-3 @[52rem]:grid-cols-4 @[76rem]:grid-cols-5 @[100rem]:grid-cols-6';

/** What is read or filled in (a team's People and Usage) keeps a readable measure inside the full-width pane,
 *  left-aligned under the pane's header (one-explorer.md "The page's width"). */
export const READABLE = 'w-full max-w-[72rem]';

/** A list of rows (Details, List, Shared With Me) runs the pane's width up to a 1920 px window; past that (a pane
 *  100rem wide, a 2560 px monitor) it stops at 88rem, so a row's columns and actions stay near its name. */
export const WIDE_LIST = '@[100rem]:max-w-[88rem]';

/** The Trash: a name and its two actions a row, so it stops sooner (64rem) once the pane passes 100rem. */
export const WIDE_TRASH = '@[100rem]:max-w-[64rem]';

export const CARD_SHELL =
  'group relative flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm transition hover:border-brand-300 hover:shadow dark:border-slate-700 dark:bg-slate-800 dark:hover:border-brand-500/50';

/** A fixed-height letterbox, so every card is the same height whatever its picture. */
export const CARD_PREVIEW =
  'flex h-36 w-full items-center sm:h-48 justify-center overflow-hidden border-b border-slate-100 bg-slate-50/70 dark:border-slate-700/60 dark:bg-slate-900/30';

// A solid brand control's dark-mode fill is the design system's (it hovers a step deeper, never lighter, so white
// text keeps its contrast).
export { SOLID_BRAND_DARK_CONTROL } from '@liveworkspace/ui';

export const FOCUS_RING =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500';

/** FOCUS_RING drawn inside the control, for one that runs edge to edge (the phone's sections bar). */
export const FOCUS_RING_INSET =
  'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-500';

export const MUTED = 'text-slate-500 dark:text-slate-400';

/** A phone toolbar's quiet control (a team's Library: the scope chip, Sort): 36px tall (44px to a thumb), bordered,
 *  the radius (Button's) and height New wears beside it (Work Tracker 1516). */
export const TOOLBAR_CONTROL = `relative touch-target-y inline-flex h-9 cursor-pointer items-center justify-center rounded-md border border-slate-200 bg-white text-slate-700 shadow-sm transition hover:bg-slate-50 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 dark:hover:text-white ${FOCUS_RING}`;

/** The Explorer's body under its header: the sidebar and the pane side by side (and its skeleton's, so nothing jumps).
 *  The window's whole width at every size, the sidebar at its left edge (Work Tracker 1568: a centred 80rem column
 *  left half a wide monitor empty); what is in the pane follows the pane's width (EXPLORER_PANE). */
export const EXPLORER_MAIN = 'flex w-full flex-1 gap-8 px-4 pb-16 pt-8 sm:px-6';

/** The pane beside the sidebar: a size container from `sm`, so its cards, tiles and Home's columns follow its width,
 *  not the window's (the sidebar takes its share). Not on a phone, where every grid is at its narrowest anyway and a
 *  standing pane (the Inbox's reader) is fixed to the screen, so nothing there is measured against the pane. */
export const EXPLORER_PANE = 'min-w-0 flex-1 sm:@container';

/** A shape standing in for content while it loads. */
export const SKELETON = 'rounded-md bg-slate-200/70 motion-safe:animate-pulse dark:bg-slate-800';

/** A section heading's text link at its end (Home's See More and See All): a line of text, its tap area reaching
 *  a finger's 44px on a touch screen without growing the line. */
export const SECTION_LINK =
  'relative touch-target inline-flex min-h-6 items-center rounded-sm text-sm font-semibold text-brand-700 hover:underline dark:text-brand-300';

/** A card's name under its picture, a button that opens it (a folder card's, account or local). */
export const CARD_TITLE_BUTTON =
  'min-w-0 flex-1 truncate text-left text-sm font-medium text-slate-900 hover:text-brand-700 dark:text-slate-100 dark:hover:text-brand-300';

export const RENAME_INPUT =
  'rounded border border-brand-300 bg-white px-1 py-0 text-sm font-medium text-slate-900 dark:border-brand-500/50 dark:bg-slate-900 dark:text-slate-100';

/** The uppercase column header band over a list. */
export const LIST_HEADER =
  'items-center gap-2 border-b border-slate-200 bg-slate-50/70 px-4 py-2 text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-700 dark:bg-slate-900/40 dark:text-slate-400';

/** The ring a drop target wears while something is dragged over it. */
export const DROP_TARGET_RING = 'ring-2 ring-brand-400 ring-inset';
