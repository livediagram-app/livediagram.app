// The Wildlife setting (docs/specs/008-canvas/wildlife.md "Turning it off"): whether this viewer sees the outdoor
// creatures. Read by the scene's frame loop, so it is cached and only read again once the preferences change (this
// tab's own write, or another tab's), never per frame from storage.
import {
  PREFERENCES_CHANGED_EVENT,
  readUserPreferences,
  STORAGE_KEY,
} from '@/lib/user-preferences';

let cached: boolean | null = null;
let listening = false;

function listen(): void {
  if (listening || typeof window === 'undefined') return;
  listening = true;
  const stale = () => void (cached = null);
  window.addEventListener(PREFERENCES_CHANGED_EVENT, stale);
  window.addEventListener('storage', (e) => {
    if (e.key === STORAGE_KEY) stale();
  });
}

/** Whether the outdoor creatures are drawn for this viewer: on unless they turned Wildlife off. */
export function wildlifeOn(): boolean {
  listen();
  cached ??= readUserPreferences().wildlife !== false;
  return cached;
}
