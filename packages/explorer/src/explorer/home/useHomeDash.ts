'use client';

// Home's dashboard read (one-explorer.md "Home's dashboard", "The read"): the pins, Live Now over the chosen window,
// the saved layout and the live calls, all riding on Home's one items read (`dash`, data/homeReads.ts). The optimistic
// overlay is laid over the pins and Live Now's items as over every list, so a rename or a Trash here shows at once.
// The window is kept in this browser; changing it asks again. Coming back to the tab reads again quietly (Live Now is
// about now), keeping what is on screen until the answer lands.

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import {
  LIVE_NOW_DEFAULT,
  isLiveNowWindow,
  type HomeDash,
  type LiveNowItem,
  type LiveNowWindow,
} from '@liveworkspace/index-client';
import { readDashForHome } from '../../data/homeReads';
import { isAbort } from '../../data/errors';
import type { ShownItem } from '../../data/overlay';
import { useReturnToTab } from '../../data/useReturnToTab';
import { readStored, writeStored } from '../../ui/storage';
import { useExplorer } from '../context';

export const LIVE_WINDOW_KEY = 'liveworkspace:explorer-home-live-window';

export type ShownLive = Omit<LiveNowItem, 'item'> & { item: ShownItem };

export type HomeDashState = {
  loading: boolean;
  error: boolean;
  pins: ShownItem[];
  live: ShownLive[];
  calls: HomeDash['calls'];
  layout: HomeDash['layout'];
  /** Whether the read has answered once (the layout is known). */
  answered: boolean;
  window: LiveNowWindow;
  setWindow: (window: LiveNowWindow) => void;
  retry: () => void;
};

const openable = (i: ShownItem) => !i.gone && i.trashedAt === null && !i.archivedAt;

/** Live Now's window as this browser keeps it: ten minutes until the person chooses. */
export function useLiveWindow(): [LiveNowWindow, (w: LiveNowWindow) => void] {
  const [window, setOwn] = useState<LiveNowWindow>(LIVE_NOW_DEFAULT);
  useEffect(() => {
    const saved = Number(readStored(LIVE_WINDOW_KEY));
    if (isLiveNowWindow(saved)) setOwn(saved);
  }, []);
  const set = useCallback((next: LiveNowWindow) => {
    setOwn(next);
    writeStored(LIVE_WINDOW_KEY, String(next));
  }, []);
  return [window, set];
}

type Loaded = { base: string; key: string; dash: HomeDash; error: boolean };

export function useHomeDash(enabled = true): HomeDashState {
  const { client, app, filter, overlay, epoch } = useExplorer();
  const [window, setWindow] = useLiveWindow();
  const [attempt, setAttempt] = useState(0);
  const [quiet, setQuiet] = useState(0);
  const base = `${app}:${filter}#${epoch}@${attempt}`;
  const key = `${base}:${window}`;
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const overlayRef = useRef(overlay);
  overlayRef.current = overlay;

  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    const startedAt = overlayRef.current.stamp();
    readDashForHome(client, app, filter, window, controller.signal).then(
      (dash) => {
        overlayRef.current.observe([...dash.pins, ...dash.live.map((l) => l.item)], startedAt);
        setLoaded({ base, key, dash, error: false });
      },
      (error: unknown) => {
        if (isAbort(error)) return;
        // A quiet read again that fails keeps what is on screen.
        setLoaded((had) =>
          had && had.key === key && !had.error
            ? had
            : { base, key, dash: { pins: [], live: [], calls: {}, layout: null }, error: true },
        );
      },
    );
    return () => controller.abort();
  }, [client, app, filter, window, base, key, enabled, quiet]);

  useReturnToTab(() => setQuiet((n) => n + 1), 30_000, enabled);

  // A window just changed keeps the last answer on screen (its pins and layout are the same) until the new one lands.
  const current = loaded && loaded.base === base ? loaded : null;
  const version = useSyncExternalStore(overlay.subscribe, overlay.version, overlay.version);
  const raw = current?.dash;
  const pins = useMemo(
    () => (raw ? raw.pins.map((p) => overlay.apply(p)).filter(openable) : NO_ITEMS),
    // `version` re-runs the overlay when a patch lands.
    [raw, overlay, version],
  );
  const live = useMemo(
    () =>
      raw
        ? raw.live.flatMap((l) => {
            const item = overlay.apply(l.item);
            return openable(item) ? [{ ...l, item }] : [];
          })
        : NO_LIVE,
    [raw, overlay, version],
  );
  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return {
    loading: enabled && !current,
    error: current?.error ?? false,
    pins,
    live,
    calls: raw?.calls ?? NO_CALLS,
    layout: raw?.layout ?? null,
    answered: Boolean(current && !current.error),
    window,
    setWindow,
    retry,
  };
}

const NO_ITEMS: ShownItem[] = [];
const NO_LIVE: ShownLive[] = [];
const NO_CALLS: HomeDash['calls'] = {};
