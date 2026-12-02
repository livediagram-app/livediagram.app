// The header's scope toggle, kept for the tab (liveworkspace/docs/specs/010-site/site.md "The Explorer", Which app;
// Work Tracker 1571): this app's items or every app's holds as the person moves between the Explorer's pages and
// through a reload, per app, in `sessionStorage`. A new tab starts on the app again, as the Explorer always opened.

import type { AppFilter } from '@liveworkspace/explorer';
import type { AppName } from '@liveworkspace/sites';

const key = (app: AppName) => `liveworkspace:explorer-scope:${app}`;

/** The scope this tab last chose for `app`, or null for none (or no storage). */
export function readScope(app: AppName): AppFilter | null {
  try {
    const saved = sessionStorage.getItem(key(app));
    return saved === 'app' || saved === 'all' ? saved : null;
  } catch {
    return null;
  }
}

/** Keeps the scope chosen for `app` in this tab. A convenience only: no storage keeps nothing. */
export function writeScope(app: AppName, scope: AppFilter): void {
  try {
    sessionStorage.setItem(key(app), scope);
  } catch {
    // A convenience only.
  }
}
