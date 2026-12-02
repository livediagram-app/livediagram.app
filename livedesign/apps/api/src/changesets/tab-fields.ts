// The tab fields a changeset leaves beyond its elements (docs/specs/024-agents/pages-for-agents.md "The route";
// docs/specs/024-agents/edit-operations.md "replace"): what an open editor is sent for them, and the write when no
// element changed, so no changeset records it. Shared by an agent's Pages edit and a template `replace` on a tab that
// exists.
import { tabModelOps, tabPhotoOps, type RoomOp } from '@livedesign/api-schema';
import { pageStepsOf, type Tab } from '@livedesign/design';
import { isTabRevStale, upsertTabAtRev } from '../db';
import { TabTooLargeError } from '../limits';
import type { DesignEnv } from '../types';
import { queueAgentChanged } from '@liveworkspace/automations/room';
import type { StoredTab } from './stored-tab';
import type { Author } from './write';

// The tab fields an editor's `tab-meta` patch carries for pages, and for a tab_style (its theme, the backdrop and
// New Page Background the theme moves, its finish and font): absent ones are cleared.
const PAGE_FIELDS = [
  'pages',
  'opensIn',
  'pageOrientation',
  'theme',
  'backgroundColor',
  'backgroundPattern',
  'patternColor',
  'backgroundOpacity',
  'newPageBackground',
  'finish',
  'font',
] as const;

/** The ops an editor's own edit would send for the same change, minus the elements (the changeset
 *  carries those): the pages patch, then the photo of each photo page added, duplicated or deleted
 *  (an open editor drops `photos` from a `tab-meta`, so without its photo ops it held the page blank,
 *  and its next save wrote the photo away), and the model of each model page likewise. */
export function pagesRoomOps(
  before: Tab,
  after: Tab,
  extra: readonly (keyof Tab)[] = [],
): RoomOp[] {
  const ops: RoomOp[] = [];
  const patch: Record<string, unknown> = {};
  const clear: string[] = [];
  for (const key of [...PAGE_FIELDS, ...extra]) {
    if (before[key] === after[key]) continue;
    if (after[key] === undefined) clear.push(key);
    else patch[key] = after[key];
  }
  // The pages' steps too, so an editor applies the change over its own pages by id and keeps a page it added
  // meanwhile (docs/specs/012-collaboration/collab-race-hardening.md "Pages").
  const pageSteps = 'pages' in patch ? pageStepsOf(before, after) : [];
  if (Object.keys(patch).length || clear.length)
    ops.push({
      kind: 'tab-meta',
      tabId: after.id,
      patch: patch,
      ...(clear.length ? { clear: clear } : {}),
      ...(pageSteps.length ? { pageSteps } : {}),
    });
  ops.push(...tabPhotoOps(before, after), ...tabModelOps(before, after));
  return ops;
}

// What a template brings to a tab that exists beyond the page fields above (templateOntoTab), sent the same way.
export const TEMPLATE_TAB_FIELDS: readonly (keyof Tab)[] = [];

export type TabWrite = { kind: 'written'; rev: number } | { kind: 'stale' } | { kind: 'too_large' };

/** Writes the tab at the revision read when no changeset records the write (its elements did not change), then
 *  queues Agent Made Changes for a token's. */
export async function writeTabAtRev(
  env: DesignEnv,
  w: {
    designId: string;
    tabId: string;
    stored: StoredTab;
    next: Tab;
    author: Author;
    tokenId: string | null;
    tokenName: string | null;
  },
): Promise<TabWrite> {
  try {
    const rev = await upsertTabAtRev(env, w.designId, w.next, w.stored.orderIndex, w.stored.rev);
    // Agent Made Changes for a write no changeset records (writeChangeset queues its own).
    if (w.tokenId)
      queueAgentChanged(env, {
        key: `pages:${w.tabId}:${rev}`,
        tab: w.tabId,
        author: w.author,
        tokenName: w.tokenName,
      });
    return { kind: 'written', rev };
  } catch (err) {
    if (err instanceof TabTooLargeError) return { kind: 'too_large' };
    if (isTabRevStale(err)) return { kind: 'stale' };
    throw err;
  }
}
