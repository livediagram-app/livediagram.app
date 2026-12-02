// Home's dashboard (liveworkspace/docs/specs/004-index/one-explorer.md "Home's dashboard", contracts "Home's
// dashboard"): what Home reads beside its first page in the one items request (`dash`), the person's pins and the
// layout of their movable widgets. Shared by the index (which answers and keeps them) and the Explorer (which draws
// them).

import type { Item } from './types';

/** The most items a person pins to Home. The index refuses a seventh (`pins_full`, 409). */
export const PINS_MAX = 6;

/** The most items Live Now lists from one read. */
export const LIVE_NOW_MAX = 12;

/** Live Now's window, in minutes: what was edited in the past hour. */
export const LIVE_NOW_MINUTES = 60;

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

/** Home's four movable widgets (the dashboard under Continue and Pinned): always in the layout, somewhere. */
export const HOME_WIDGETS = ['recent', 'inbox', 'live', 'used'] as const;
export type HomeCoreWidgetId = (typeof HOME_WIDGETS)[number];

/** A widget the person added from Add Widget (one-explorer.md "Widgets you add"): My Cards, a folder's, or a
 *  knowledgebase's search, named by its folder or knowledgebase. Never in the layout until added. */
export type HomeAddedWidgetId = 'cards' | `folder:${string}` | `knowledge:${string}`;
export type HomeWidgetId = HomeCoreWidgetId | HomeAddedWidgetId;

/** The most of each kind a person adds: one My Cards, four folders, four knowledgebases. */
export const HOME_ADDED_MAX = { cards: 1, folder: 4, knowledge: 4 } as const;
export type HomeAddedKind = keyof typeof HOME_ADDED_MAX;

/** The longest widget id a layout keeps ("folder:" or "knowledge:" and a 54-character id at most). */
export const HOME_WIDGET_ID_MAX = 64;
const TARGET_RE = /^[A-Za-z0-9_-]+$/;

/** An added widget's kind and what it shows (its folder or knowledgebase id; null for My Cards), or null for a core
 *  widget or anything that is no widget. */
export function addedWidgetOf(id: string): { kind: HomeAddedKind; target: string | null } | null {
  if (id === 'cards') return { kind: 'cards', target: null };
  if (id.length > HOME_WIDGET_ID_MAX) return null;
  const colon = id.indexOf(':');
  if (colon < 0) return null;
  const kind = id.slice(0, colon);
  const target = id.slice(colon + 1);
  if ((kind !== 'folder' && kind !== 'knowledge') || !TARGET_RE.test(target)) return null;
  return { kind, target };
}

/** The id of a folder's or knowledgebase's widget. */
export const folderWidgetId = (folderId: string): HomeAddedWidgetId => `folder:${folderId}`;
export const knowledgeWidgetId = (itemId: string): HomeAddedWidgetId => `knowledge:${itemId}`;

export const isCoreWidget = (value: unknown): value is HomeCoreWidgetId =>
  typeof value === 'string' && (HOME_WIDGETS as readonly string[]).includes(value);

const isWidget = (value: unknown): value is HomeWidgetId =>
  isCoreWidget(value) || (typeof value === 'string' && addedWidgetOf(value) !== null);

/** Where each widget sits: the wide main column and the narrow side column, top to bottom. Every core widget is in
 *  exactly one of them, each added one at most once; either column may be empty. */
export type HomeLayout = { main: HomeWidgetId[]; side: HomeWidgetId[] };

/** Home's first layout, and what Reset restores: no added widgets. */
export const HOME_LAYOUT_DEFAULT: HomeLayout = {
  main: ['recent'],
  side: ['inbox', 'live', 'used'],
};

/** How many of each added kind a layout holds. */
export function addedCounts(layout: HomeLayout): Record<HomeAddedKind, number> {
  const counts = { cards: 0, folder: 0, knowledge: 0 };
  for (const w of [...layout.main, ...layout.side]) {
    const added = addedWidgetOf(w);
    if (added) counts[added.kind] += 1;
  }
  return counts;
}

/**
 * A stored or sent layout made whole: unknown widgets, repeats and added widgets over their kind's limit dropped (the
 * first place wins), and a core widget it leaves out (one added after it was saved) put at the end of the column the
 * default gives it. An added widget is only ever where the layout put it. Anything that is not a layout at all reads
 * as the default.
 */
export function normaliseHomeLayout(value: unknown): HomeLayout {
  if (!value || typeof value !== 'object') return cloneLayout(HOME_LAYOUT_DEFAULT);
  const raw = value as { main?: unknown; side?: unknown };
  if (!Array.isArray(raw.main) || !Array.isArray(raw.side)) return cloneLayout(HOME_LAYOUT_DEFAULT);
  const seen = new Set<HomeWidgetId>();
  const counts = { cards: 0, folder: 0, knowledge: 0 };
  const take = (list: unknown[]) =>
    list.filter((w): w is HomeWidgetId => {
      if (!isWidget(w) || seen.has(w)) return false;
      const added = addedWidgetOf(w);
      if (added) {
        if (counts[added.kind] >= HOME_ADDED_MAX[added.kind]) return false;
        counts[added.kind] += 1;
      }
      seen.add(w);
      return true;
    });
  const out: HomeLayout = { main: take(raw.main), side: take(raw.side) };
  for (const column of ['main', 'side'] as const)
    for (const w of HOME_LAYOUT_DEFAULT[column]) if (!seen.has(w)) out[column].push(w);
  return out;
}

/** Whether `value` is a layout as sent: every core widget once, added widgets each at most once and within their
 *  kind's limit, nothing else. The index refuses anything else (400). */
export function isHomeLayout(value: unknown): value is HomeLayout {
  if (!value || typeof value !== 'object') return false;
  const raw = value as { main?: unknown; side?: unknown };
  if (!Array.isArray(raw.main) || !Array.isArray(raw.side)) return false;
  const all: unknown[] = [...raw.main, ...raw.side];
  if (!all.every(isWidget) || new Set(all).size !== all.length) return false;
  const core = all.filter(isCoreWidget);
  if (core.length !== HOME_WIDGETS.length) return false;
  const counts = addedCounts(raw as HomeLayout);
  return (Object.keys(HOME_ADDED_MAX) as HomeAddedKind[]).every(
    (kind) => counts[kind] <= HOME_ADDED_MAX[kind],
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
