// What each part of Home's dashboard shows (liveworkspace/docs/specs/004-index/one-explorer.md "Home's dashboard",
// "Each item shows once"): one pure pass over Home's one read, run once per change of what it reads, never per render.
//
// Continue first, then Pinned, then the movable widgets in the person's order (main column top to bottom, then the
// side column's). Pinned always keeps what is pinned, so Continue skips pinned items; each widget leaves out what a
// section above it shows and fills to its size from the next items in its own order. The Inbox lists messages, not
// items, and takes no part. Every step is one walk over its list with a Set, so the pass is linear in its input.

import type { HomeLayout, HomeWidgetId, LiveNowItem } from '@liveworkspace/index-client';

/** What the pass needs of an item: its id, and when it was last opened and made. */
type Dated = { id: string; lastOpenedAt: number | null; createdAt: number };

/** How many each part shows at most. */
export const HOME_BEFORE_MAX = 3;
export const HOME_RECENT_MAX = 24;
export const HOME_USED_MAX = 8;

/** A Continue or Recent candidate: the item, and when the person was last on it (opened, or made when later). */
export type Activity<T> = { item: T; at: number; made: boolean };

/**
 * Continue's and Recent's candidates, newest activity first: what the person opened (`opened`, Recent's page and
 * Offline's opened ones) and made (`made`, New's), each once, at the later of its last open and, for a made one, when
 * it was made. Ties keep the id order, so the list is stable between reads.
 */
export function activityOf<T extends Dated>(
  opened: readonly T[],
  made: readonly T[],
): Activity<T>[] {
  const byId = new Map<string, Activity<T>>();
  for (const item of opened) {
    if (byId.has(item.id)) continue;
    byId.set(item.id, { item, at: item.lastOpenedAt ?? 0, made: false });
  }
  for (const item of made) {
    const had = byId.get(item.id);
    if (!had)
      byId.set(item.id, { item, at: Math.max(item.createdAt, item.lastOpenedAt ?? 0), made: true });
    else if (item.createdAt > had.at)
      byId.set(item.id, { item: had.item, at: item.createdAt, made: true });
  }
  return [...byId.values()].sort((a, b) => b.at - a.at || (a.item.id < b.item.id ? -1 : 1));
}

/** An activity's kind as a card says it (`data-activity`): "Made" or "Opened". */
export const activityKind = (a: { made: boolean }): 'made' | 'opened' =>
  a.made ? 'made' : 'opened';

/** The widgets in reading order: the main column's top to bottom, then the side column's. */
export function widgetOrder(layout: HomeLayout): HomeWidgetId[] {
  return [...layout.main, ...layout.side];
}

export type HomeDashboardInput<T extends { id: string }, U extends { id: string }> = {
  activity: readonly Activity<T>[];
  pins: readonly U[];
  live: readonly LiveNowItem[];
  used: readonly U[];
  layout: HomeLayout;
  /** Runner-ups under Continue: none on a narrow pane. */
  beforeMax: number;
  recentMax?: number;
  usedMax?: number;
  liveMax?: number;
};

export type HomeDashboardParts<T, U> = {
  continueWith: Activity<T> | null;
  before: Activity<T>[];
  pins: U[];
  recent: Activity<T>[];
  live: LiveNowItem[];
  used: U[];
};

/** Each part of the dashboard, each item once, in the top-most part that wants it. */
export function homeDashboard<T extends { id: string }, U extends { id: string }>(
  input: HomeDashboardInput<T, U>,
): HomeDashboardParts<T, U> {
  const pinned = new Set(input.pins.map((p) => p.id));
  const taken = new Set(pinned);
  let continueWith: Activity<T> | null = null;
  const before: Activity<T>[] = [];
  const rest: Activity<T>[] = [];
  for (const a of input.activity) {
    if (taken.has(a.item.id)) continue;
    if (!continueWith) continueWith = a;
    else if (before.length < input.beforeMax) before.push(a);
    else {
      rest.push(a);
      continue;
    }
    taken.add(a.item.id);
  }
  const parts: HomeDashboardParts<T, U> = {
    continueWith,
    before,
    pins: [...input.pins],
    recent: [],
    live: [],
    used: [],
  };
  for (const widget of widgetOrder(input.layout)) {
    if (widget === 'recent') {
      const max = input.recentMax ?? HOME_RECENT_MAX;
      for (const a of rest) {
        if (parts.recent.length === max) break;
        if (taken.has(a.item.id)) continue;
        taken.add(a.item.id);
        parts.recent.push(a);
      }
    } else if (widget === 'live') {
      const max = input.liveMax ?? input.live.length;
      for (const l of input.live) {
        if (parts.live.length === max) break;
        if (taken.has(l.item.id)) continue;
        taken.add(l.item.id);
        parts.live.push(l);
      }
    } else if (widget === 'used') {
      const max = input.usedMax ?? HOME_USED_MAX;
      for (const u of input.used) {
        if (parts.used.length === max) break;
        if (taken.has(u.id)) continue;
        taken.add(u.id);
        parts.used.push(u);
      }
    }
  }
  return parts;
}

/** Whether a widget can move up, down, or across, in a layout. */
export type WidgetPlace = { column: keyof HomeLayout; index: number; size: number };

export function placeOf(layout: HomeLayout, widget: HomeWidgetId): WidgetPlace | null {
  for (const column of ['main', 'side'] as const) {
    const index = layout[column].indexOf(widget);
    if (index >= 0) return { column, index, size: layout[column].length };
  }
  return null;
}

/** The layout with `widget` moved to `index` of `column` (clamped), every other widget keeping its order. */
export function moveWidget(
  layout: HomeLayout,
  widget: HomeWidgetId,
  column: keyof HomeLayout,
  index: number,
): HomeLayout {
  const main = layout.main.filter((w) => w !== widget);
  const side = layout.side.filter((w) => w !== widget);
  const target = column === 'main' ? main : side;
  target.splice(Math.max(0, Math.min(index, target.length)), 0, widget);
  return { main, side };
}

/** One step up or down within its column (a no-op at either end). */
export function stepWidget(layout: HomeLayout, widget: HomeWidgetId, by: -1 | 1): HomeLayout {
  const at = placeOf(layout, widget);
  if (!at) return layout;
  const to = at.index + by;
  if (to < 0 || to >= at.size) return layout;
  return moveWidget(layout, widget, at.column, to);
}

/** To the end of the other column. */
export function crossWidget(layout: HomeLayout, widget: HomeWidgetId): HomeLayout {
  const at = placeOf(layout, widget);
  if (!at) return layout;
  const column = at.column === 'main' ? 'side' : 'main';
  return moveWidget(layout, widget, column, layout[column].length);
}

/** The layout with an added widget at the top of a column (the side column unless `toMain`); one already in it stays
 *  where it is. */
export function addWidget(layout: HomeLayout, widget: HomeWidgetId, toMain: boolean): HomeLayout {
  if (placeOf(layout, widget)) return layout;
  return toMain
    ? { main: [widget, ...layout.main], side: [...layout.side] }
    : { main: [...layout.main], side: [widget, ...layout.side] };
}

/** The layout without `widget`. */
export function removeWidget(layout: HomeLayout, widget: HomeWidgetId): HomeLayout {
  return {
    main: layout.main.filter((w) => w !== widget),
    side: layout.side.filter((w) => w !== widget),
  };
}

/** The layout with `from` swapped for `to` in its place (a widget's Change Folder); where `to` is already in it, `from`
 *  just leaves. */
export function replaceWidget(
  layout: HomeLayout,
  from: HomeWidgetId,
  to: HomeWidgetId,
): HomeLayout {
  if (placeOf(layout, to)) return removeWidget(layout, from);
  const swap = (list: HomeWidgetId[]) => list.map((w) => (w === from ? to : w));
  return { main: swap(layout.main), side: swap(layout.side) };
}

export const sameLayout = (a: HomeLayout, b: HomeLayout) =>
  a.main.join() === b.main.join() && a.side.join() === b.side.join();

/** The ids in `order` with `id` moved by `by` places (pins' Move Earlier and Later). */
export function stepId(order: readonly string[], id: string, by: -1 | 1): string[] {
  const at = order.indexOf(id);
  const to = at + by;
  if (at < 0 || to < 0 || to >= order.length) return [...order];
  const next = [...order];
  next.splice(at, 1);
  next.splice(to, 0, id);
  return next;
}

/** The ids in `order` with `id` moved to `index`. */
export function moveId(order: readonly string[], id: string, index: number): string[] {
  const next = order.filter((x) => x !== id);
  next.splice(Math.max(0, Math.min(index, next.length)), 0, id);
  return next;
}
