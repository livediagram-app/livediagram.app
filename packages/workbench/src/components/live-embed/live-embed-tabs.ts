'use client';

// A live embed's target's tabs (liveworkspace/docs/specs/004-index/live-embeds.md "Choosing a tab"): read from the
// target app's `GET /api/<items>/:id/tabs` (one-explorer-contracts.md "An item's tabs") with the reader's own token, so
// only the tabs they may see come back (a tab's share link sees its own alone). Read when a picker row or the tab chip's
// menu opens, never before and never kept: a tab can be renamed, added or removed at any moment.
import { useCallback, useEffect, useRef, useState } from 'react';
import { APP_ITEMS } from '@liveworkspace/sites';
import {
  LIVE_NAME_MAX,
  isLiveTabId,
  type LiveItem,
  type LiveTab,
} from '@liveworkspace/element-model/live-item';
import { workbench } from '../../bindings';
import { liveEmbedOrigin } from './live-embed-target';

export type LiveItemTabs =
  | { state: 'idle' }
  | { state: 'loading' }
  | { state: 'ready'; tabs: LiveTab[] }
  | { state: 'failed' };

// The most tabs listed: a file holds far fewer, and a list this long is a menu no one reads.
export const LIVE_TABS_MAX = 100;

/** The address of an item's tabs on its app, from a page on `host`. */
export function liveItemTabsUrl(item: LiveItem, host: string): string | null {
  const { tabsPath } = APP_ITEMS[item.app].share;
  if (!tabsPath) return null;
  return `${liveEmbedOrigin(item.app, host)}${tabsPath.replace(':id', encodeURIComponent(item.itemId))}`;
}

/** The tabs the reader may see, in the file's order; null when they could not be read. */
export async function loadLiveItemTabs(
  item: LiveItem,
  host: string = window.location.host,
  doFetch: typeof fetch = fetch,
): Promise<LiveTab[] | null> {
  const url = liveItemTabsUrl(item, host);
  if (!url) return null;
  const bearer = await workbench.api.currentBearer();
  if (!bearer) return null;
  try {
    const res = await doFetch(url, {
      headers: { Authorization: `Bearer ${bearer}` },
      credentials: 'omit',
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const { tabs } = (await res.json()) as { tabs?: unknown };
    if (!Array.isArray(tabs)) return null;
    const out: LiveTab[] = [];
    for (const raw of tabs) {
      const tab = raw as { id?: unknown; name?: unknown } | null;
      if (!tab || !isLiveTabId(tab.id)) continue;
      out.push({
        id: tab.id,
        name: typeof tab.name === 'string' ? tab.name.slice(0, LIVE_NAME_MAX) : '',
      });
      if (out.length === LIVE_TABS_MAX) break;
    }
    return out;
  } catch {
    return null;
  }
}

/** A file's tabs, read each time `open` turns on for it (a row opened, a menu opened), with Try Again. */
export function useLiveItemTabs(
  item: LiveItem | null,
  open: boolean,
  load: typeof loadLiveItemTabs = loadLiveItemTabs,
): LiveItemTabs & { retry: () => void } {
  const key = item && open ? `${item.app}:${item.itemId}` : '';
  const [attempt, setAttempt] = useState(0);
  const [answer, setAnswer] = useState<{ key: string; tabs: LiveTab[] | null } | null>(null);
  // Read when it asks, so a caller's fresh object for the same file asks nothing again.
  const loadRef = useRef(load);
  const itemRef = useRef(item);
  useEffect(() => {
    loadRef.current = load;
    itemRef.current = item;
  });
  const asked = `${key}#${attempt}`;
  useEffect(() => {
    const target = itemRef.current;
    if (!target || !key) return;
    let live = true;
    void loadRef.current(target).then((tabs) => {
      if (live) setAnswer({ key: asked, tabs });
    });
    return () => {
      live = false;
    };
  }, [key, asked]);
  // Closed, the answer goes, so the next open reads the newest names.
  const [wasKey, setWasKey] = useState(key);
  if (wasKey !== key) {
    setWasKey(key);
    if (!key) setAnswer(null);
  }
  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  if (!key) return { state: 'idle', retry };
  if (answer?.key !== asked) return { state: 'loading', retry };
  return answer.tabs ? { state: 'ready', tabs: answer.tabs, retry } : { state: 'failed', retry };
}
