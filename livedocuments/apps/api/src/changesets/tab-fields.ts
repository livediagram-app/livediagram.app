// The tab fields a changeset leaves beyond its elements (docs/specs/024-agents/pages-for-agents.md "The route";
// docs/specs/024-agents/edit-operations.md "replace"): what an open editor is sent for them, and the write when no
// element changed, so no changeset records it. Shared by an agent's Pages edit and a template `replace` on a tab that
// exists.
import { tabArticleOps, type RoomOp } from '@livedocuments/api-schema';
import { pageStepsOf, type Tab } from '@livedocuments/document';
import { agentVersionStatement, isTabRevStale, upsertTabAtRev } from '../db';
import { TabTooLargeError } from '../limits';
import type { DocumentEnv } from '../types';
import { queueAgentChanged } from '../document-room/automations/version-events';
import type { StoredTab } from './stored-tab';
import type { Author } from './write';

// The tab fields an editor's `tab-meta` patch carries for pages: absent ones are cleared.
// The tab's page design too: change_pages' tab_design sets it (docs/specs/011-theme/page-designs.md "Agents").
// And a tab_style's (its theme, the backdrop and New Page Background the theme moves, its finish and font): left
// out, an open editor kept the old look until it reloaded, though its elements took the new theme's colours.
const PAGE_FIELDS = [
  'pages',
  'pageOrientation',
  'pageDesign',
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
 *  carries those). */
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
  ops.push(...tabArticleOps(before, after, { grow: true }));
  return ops;
}

// What a template brings to a tab that exists beyond the page fields above (templateOntoTab), sent the same way.
export const TEMPLATE_TAB_FIELDS: readonly (keyof Tab)[] = ['layers', 'pageArrangement'];

export type TabWrite = { kind: 'written'; rev: number } | { kind: 'stale' } | { kind: 'too_large' };

/** Writes the tab at the revision read when no changeset records the write (its elements did not change), then
 *  queues Agent Made Changes for a token's. */
export async function writeTabAtRev(
  env: DocumentEnv,
  w: {
    documentId: string;
    tabId: string;
    stored: StoredTab;
    next: Tab;
    author: Author;
    tokenId: string | null;
    tokenName: string | null;
  },
): Promise<TabWrite> {
  try {
    // An agent's change starts its burst's version too (docs/specs/006-document/version-history.md), kept first as its
    // own statement: this write is its own batch.
    if (w.tokenId) {
      await agentVersionStatement(env, {
        tabId: w.tabId,
        tokenId: w.tokenId,
        author: w.author,
        now: Date.now(),
      }).run();
    }
    const rev = await upsertTabAtRev(env, w.documentId, w.next, w.stored.orderIndex, w.stored.rev);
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
