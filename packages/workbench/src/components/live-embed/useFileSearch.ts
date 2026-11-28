'use client';

// Find a File (liveworkspace/docs/specs/004-index/live-embeds.md "Making one", Work Tracker 1427): two or more
// characters search every file the person can open by name, across the apps a live embed shows, once typing pauses
// for LIVE_PICKER_SEARCH_SETTLE_MS; at most LIVE_PICKER_SEARCH_MAX, archived files and the host left out. A newer
// query, or closing, aborts the read in flight. Under two characters: idle, and the chooser filters Recent. Coming back
// to the page reads the same query again, quietly: the answers held stay until it lands, and when it fails
// (Work Tracker 1460). A host may keep it to some of the apps (`apps`, livehuddle's Plan Board: plans alone).
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { IndexClient, Item } from '@liveworkspace/index-client';
import {
  LIVE_EMBED_APPS,
  isLiveEmbedApp,
  type LiveEmbedApp,
} from '@liveworkspace/element-model/live-item';
import { useReturnCount } from '@liveworkspace/explorer/return-to-tab';

export const LIVE_PICKER_SEARCH_MAX = 20;
export const LIVE_PICKER_SEARCH_SETTLE_MS = 250;
const SEARCH_MIN = 2;

export type FileSearch =
  | { state: 'idle' }
  | { state: 'loading' }
  | { state: 'ready'; items: Item[] }
  | { state: 'failed' };

export function useFileSearch(
  client: Pick<IndexClient, 'listItems'>,
  query: string,
  hostId: string,
  apps: readonly LiveEmbedApp[] = LIVE_EMBED_APPS,
): FileSearch {
  const q = query.trim();
  // The apps by value, so a caller's fresh array each render asks nothing again.
  const appsKey = apps.join(',');
  const searching = q.length >= SEARCH_MIN;
  const [answer, setAnswer] = useState<{ q: string; search: FileSearch } | null>(null);
  const clientRef = useRef(client);
  useLayoutEffect(() => {
    clientRef.current = client;
  });
  const returns = useReturnCount();
  useEffect(() => {
    if (!searching) return;
    const abort = new AbortController();
    const timer = setTimeout(() => {
      clientRef.current
        .listItems(
          {
            view: 'search',
            q,
            apps: appsKey.split(',').filter(isLiveEmbedApp),
            limit: LIVE_PICKER_SEARCH_MAX,
          },
          { signal: abort.signal },
        )
        .then(
          (page) => {
            if (abort.signal.aborted) return;
            // The apps asked for alone, whatever the index answers: a huddle's would sit there unpickable.
            const items = page.items.filter(
              (item) =>
                item.id !== hostId &&
                !item.archivedAt &&
                isLiveEmbedApp(item.app) &&
                appsKey.split(',').includes(item.app),
            );
            setAnswer({ q, search: { state: 'ready', items } });
          },
          () => {
            if (abort.signal.aborted) return;
            setAnswer((had) =>
              had?.q === q && had.search.state === 'ready'
                ? had
                : { q, search: { state: 'failed' } },
            );
          },
        );
    }, LIVE_PICKER_SEARCH_SETTLE_MS);
    return () => {
      clearTimeout(timer);
      abort.abort();
    };
  }, [q, searching, hostId, returns, appsKey]);
  if (!searching) return { state: 'idle' };
  return answer?.q === q ? answer.search : { state: 'loading' };
}
