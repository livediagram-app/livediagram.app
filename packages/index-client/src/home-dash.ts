// Home's dashboard (liveworkspace/docs/specs/004-index/one-explorer.md "Home's dashboard", contracts "Home's
// dashboard"): what Home reads beside its first page in the one items request (`dash`), the person's pins and the
// layout of their movable widgets. Shared by the index (which answers and keeps them) and the Explorer (which draws
// them).

import type { Item } from './types';

/** The most items a person pins to Home. The index refuses a seventh (`pins_full`, 409). */
export const PINS_MAX = 6;

/** The most items Live Now lists from one read. */
export const LIVE_NOW_MAX = 12;

/** Live Now's windows, in minutes: what was edited in the last ten minutes, or the last hour. */
export const LIVE_NOW_WINDOWS = [10, 60] as const;
export type LiveNowWindow = (typeof LIVE_NOW_WINDOWS)[number];
export const LIVE_NOW_DEFAULT: LiveNowWindow = 10;

export const isLiveNowWindow = (value: unknown): value is LiveNowWindow =>
  value === 10 || value === 60;

/** A live call about the item, or in it (a livehuddle Space whose call is on): how many are in it now, the names of
 *  those who joined (first come), and the Participant link that lets a reader in ('' with none). */
export type ItemPresence = { people: number; names: string[]; link: string };

/** Who last edited an item, as its app reported it: their id (null once their account is closed) and name. */
export type ItemEditor = { id: string | null; name: string | null };

/** One of Live Now's rows: an item in one of the person's spaces edited within the window, who edited it last and
 *  when, and its call when one is on. */
export type LiveNowItem = {
  item: Item;
  editedAt: number;
  editor: ItemEditor | null;
  call: ItemPresence | null;
};

/** Home's movable widgets (the dashboard under Continue and Pinned). */
export const HOME_WIDGETS = ['recent', 'inbox', 'live', 'used'] as const;
export type HomeWidgetId = (typeof HOME_WIDGETS)[number];

/** Where each widget sits: the wide main column and the narrow side column, top to bottom. Every widget is in
 *  exactly one of them; either may be empty. */
export type HomeLayout = { main: HomeWidgetId[]; side: HomeWidgetId[] };

/** Home's first layout, and what Reset restores. */
export const HOME_LAYOUT_DEFAULT: HomeLayout = {
  main: ['recent'],
  side: ['inbox', 'live', 'used'],
};

const isWidget = (value: unknown): value is HomeWidgetId =>
  typeof value === 'string' && (HOME_WIDGETS as readonly string[]).includes(value);

/**
 * A stored or sent layout made whole: unknown widgets and repeats dropped (the first place wins), and a widget it
 * leaves out (one added after it was saved) put at the end of the column the default gives it. Anything that is not
 * a layout at all reads as the default.
 */
export function normaliseHomeLayout(value: unknown): HomeLayout {
  if (!value || typeof value !== 'object') return cloneLayout(HOME_LAYOUT_DEFAULT);
  const raw = value as { main?: unknown; side?: unknown };
  if (!Array.isArray(raw.main) || !Array.isArray(raw.side)) return cloneLayout(HOME_LAYOUT_DEFAULT);
  const seen = new Set<HomeWidgetId>();
  const take = (list: unknown[]) =>
    list.filter((w): w is HomeWidgetId => {
      if (!isWidget(w) || seen.has(w)) return false;
      seen.add(w);
      return true;
    });
  const out: HomeLayout = { main: take(raw.main), side: take(raw.side) };
  for (const column of ['main', 'side'] as const)
    for (const w of HOME_LAYOUT_DEFAULT[column]) if (!seen.has(w)) out[column].push(w);
  return out;
}

/** Whether `value` is a layout as sent: every widget once, nothing else. The index refuses anything else (400). */
export function isHomeLayout(value: unknown): value is HomeLayout {
  if (!value || typeof value !== 'object') return false;
  const raw = value as { main?: unknown; side?: unknown };
  if (!Array.isArray(raw.main) || !Array.isArray(raw.side)) return false;
  const all = [...raw.main, ...raw.side];
  return (
    all.length === HOME_WIDGETS.length &&
    all.every(isWidget) &&
    new Set(all).size === HOME_WIDGETS.length
  );
}

const cloneLayout = (layout: HomeLayout): HomeLayout => ({
  main: [...layout.main],
  side: [...layout.side],
});

/** What Home's read carries beside its first page when asked (`dash`). */
export type HomeDash = {
  /** The person's pins they can still open, in their order (at most PINS_MAX). */
  pins: Item[];
  /** Live Now: items in the person's spaces edited in the window asked, the latest first (at most LIVE_NOW_MAX). */
  live: LiveNowItem[];
  /** The live calls of the items in this answer (the page, Most Used, New, the pins and Live Now), by item id. */
  calls: Record<string, ItemPresence>;
  /** The person's saved layout, or null for none (the default). */
  layout: HomeLayout | null;
};
