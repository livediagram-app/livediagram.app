// This browser's own Explorer choices, where the host does not control them: Home's hero hidden, and the
// This App / Every App filter, each kept per app in localStorage (a convenience only).

import { useCallback, useState } from 'react';
import type { App } from '@liveworkspace/index-client';
import { useBrowserValue } from '../ui/useChanged';
import type { AppFilter } from '../words';

const FILTER_KEY = (app: App) => `liveworkspace:explorer-filter:${app}`;
const HERO_KEY = (app: App) => `liveworkspace:explorer-hero-hidden:${app}`;

function stored(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    // No storage: the defaults.
    return null;
  }
}

/** Whether Home's hero is hidden: the host's setting, or this browser's own choice. */
export function useHeroHidden(app: App, controlled?: boolean, onHide?: () => void) {
  // This browser's choice, read once the page is in the browser; hiding it here wins, for this app.
  const kept = useBrowserValue(() => stored(HERO_KEY(app)) === '1', false);
  const [hiddenFor, setHiddenFor] = useState<App | null>(null);
  const own = kept || hiddenFor === app;
  const hide = useCallback(() => {
    if (controlled === undefined) {
      setHiddenFor(app);
      try {
        localStorage.setItem(HERO_KEY(app), '1');
      } catch {
        // A convenience only.
      }
    }
    onHide?.();
  }, [app, controlled, onHide]);
  return [controlled ?? own, hide] as const;
}

export function useFilter(app: App, controlled?: AppFilter, onChange?: (f: AppFilter) => void) {
  // This browser's choice, read once the page is in the browser; one set here wins, for this app.
  const saved = useBrowserValue(() => stored(FILTER_KEY(app)), null);
  const [setHere, setOwn] = useState<{ app: App; filter: AppFilter } | null>(null);
  const own: AppFilter =
    setHere?.app === app ? setHere.filter : saved === 'all' || saved === 'app' ? saved : 'app';
  const set = useCallback(
    (next: AppFilter) => {
      if (!controlled) {
        setOwn({ app, filter: next });
        try {
          localStorage.setItem(FILTER_KEY(app), next);
        } catch {
          // A convenience only.
        }
      }
      onChange?.(next);
    },
    [app, controlled, onChange],
  );
  return [controlled ?? own, set] as const;
}
