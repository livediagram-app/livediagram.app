// An item's new name, told to its app (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "An item's name"):
// after the batch that renames an item, the app hears `{title}` off the request's path, so the name its own content
// keeps (the one its editor shows, and its browser tab) is the Explorer's, for the editors open on it now and for the
// next open alike (Work Tracker 1567). Before, a rename on the Explorer page or of a row in the panel reached the
// index alone, and the editor kept the old name: a copy renamed after Make a Copy opened under its copy's name.
//
// Pushed, as the standing is (standing.ts): one bounded retry about a second later, then logged and dropped. The
// retry first reads the title the row holds now and stays quiet when a newer rename has taken over (that rename tells
// its own), so a late retry never puts the app back on the older name.

import { itemTitlePath, type App } from '@liveworkspace/index-client';
import { callApp } from './app-calls';
import type { Env } from './env';

/** The pause before the one retry of a rename call that failed. */
export const TITLE_RETRY_MS = 1_000;

const pause = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

// Whether the row still holds `title`: a newer rename tells its own.
async function stillNamed(env: Env, id: string, title: string): Promise<boolean> {
  const row = await env.INDEX_DB.prepare('SELECT title FROM items WHERE id = ?')
    .bind(id)
    .first<{ title: string }>();
  return row?.title === title;
}

async function deliver(env: Env, app: App, id: string, title: string): Promise<void> {
  let res = await callApp(env, app, 'POST', itemTitlePath(id), { title });
  if (!res.ok) {
    await pause(TITLE_RETRY_MS);
    if (!(await stillNamed(env, id, title))) return;
    res = await callApp(env, app, 'POST', itemTitlePath(id), { title });
  }
  if (!res.ok) console.warn('[index] title not delivered', { app, error: res.error });
}

/** Tells `app` that item `id` is named `title` now, in the background. */
export function tellTitle(
  env: Env,
  waitUntil: (promise: Promise<unknown>) => void,
  app: App,
  id: string,
  title: string,
): void {
  waitUntil(deliver(env, app, id, title).catch(() => {}));
}
