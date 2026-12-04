'use client';

// Home's dashboard read (one-explorer.md "Home's dashboard", "The read"): the pins, Live Now over the past hour, the
// saved layout and the live calls, all riding on Home's one items read (`dash`, data/homeReads.ts). The optimistic
// overlay is laid over the pins and Live Now's items as over every list, so a rename or a Trash here shows at once.
// Coming back to the tab reads again quietly (Live Now is about now), keeping what is on screen until the answer lands.

import {
  useCallback,
  useEffect,
  useInsertionEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import type { HomeDash, LiveNowItem } from '@liveworkspace/index-client';
import { readDashForHome } from '../../data/homeReads';
import { isAbort } from '../../data/errors';
import type { ShownItem } from '../../data/overlay';
import { useReturnToTab } from '../../data/useReturnToTab';
import { useExplorer } from '../context';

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
  retry: () => void;
};

const openable = (i: ShownItem) => !i.gone && i.trashedAt === null && !i.archivedAt;

type Loaded = { base: string; key: string; dash: HomeDash; error: boolean };

export function useHomeDash(enabled = true): HomeDashState {
  const { client, app, filter, overlay, epoch } = useExplorer();
  const [attempt, setAttempt] = useState(0);
  const [quiet, setQuiet] = useState(0);
  const base = `${app}:${filter}#${epoch}@${attempt}`;
  const key = base;
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const overlayRef = useRef(overlay);
  useInsertionEffect(() => {
    overlayRef.current = overlay;
  });

  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    const startedAt = overlayRef.current.stamp();
    readDashForHome(client, app, filter, controller.signal).then(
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
  }, [client, app, filter, base, key, enabled, quiet]);

  useReturnToTab(() => setQuiet((n) => n + 1), 30_000, enabled);

  const current = loaded && loaded.base === base ? loaded : null;
  const version = useSyncExternalStore(overlay.subscribe, overlay.version, overlay.version);
  const raw = current?.dash;
  const pins = useMemo(
    () => (raw ? raw.pins.map((p) => overlay.apply(p)).filter(openable) : NO_ITEMS),
    // oxlint-disable-next-line react/exhaustive-deps -- `version` re-runs the overlay when a patch lands: the overlay is a store that changes in place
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
    // oxlint-disable-next-line react/exhaustive-deps -- `version` re-runs the overlay when a patch lands, as above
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
    retry,
  };
}

const NO_ITEMS: ShownItem[] = [];
const NO_LIVE: ShownLive[] = [];
const NO_CALLS: HomeDash['calls'] = {};
