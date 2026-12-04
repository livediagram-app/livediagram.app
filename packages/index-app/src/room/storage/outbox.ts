// The outbox a room drains to tell the index what changed (liveworkspace/docs/specs/002-architecture/architecture.md
// "One room, five products"; liveworkspace/docs/specs/004-index/one-explorer-contracts.md "What an item pushes"): the
// item's summary, each changed tab's comment threads and actions for the Inbox, who edited it, and the images it
// places to the media service. The same in every room, on @liveworkspace/index-app's outbox kit (outbox.ts: read,
// settle, park, push); a product brings its tab body's Inbox rows, its Details numbers and its images.

import { accountCredentials, type AccountsEnv } from '@liveworkspace/auth-client/api-tokens';
import { COMMUNITY_LISTED_QUERY } from '@liveworkspace/community/app';
import type { CollabPush, IndexAppClient, ItemSummary } from '@liveworkspace/index-client';
import { MEDIA_REFS_PER_DOCUMENT_MAX, type MediaClient } from '@liveworkspace/media';
import { reportOwnerActivity } from '../../activity';
import { isEmptyCount, type ContentSummary } from '../../content-summary';
import {
  capCollabPush,
  drainIndexOutbox,
  dueOutboxRows,
  editedOf,
  readOutbox,
  settleOutbox,
  type OutboxFailure,
  type OutboxTable,
} from '../../outbox';
import { tendParkedOutbox } from '../../outbox-parked';

type OutboxDb = Pick<D1Database, 'prepare' | 'batch'>;

/** Where a room keeps its item and tabs: the item's table (`document`, livedesign's `design`), its tab link table
 *  (`<item>_tabs`) and the link's item column (`<item>_id`). */
export type RoomTables = { itemTable: string; linkTable: string; itemColumn: string };

export const roomTables = (item = 'document'): RoomTables => ({
  itemTable: item,
  linkTable: `${item}_tabs`,
  itemColumn: `${item}_id`,
});

/** The room's outbox table and its item column. */
export const roomOutbox = (item = 'document'): OutboxTable => ({
  table: 'outbox',
  itemColumn: `${item}_id`,
});

// ---------- The collab push -----------------------------------------------------------------------------------

/** A tab's comment thread as a product's Inbox rows read it (@liveworkspace/element-model collab-index-rows.ts). */
export type RoomCollabThreadRow = {
  elementId: string;
  elementLabel: string;
  resolved: boolean;
  commentCount: number;
  participantIds: string[];
  mentionedIds: string[];
  mentionedBy?: unknown;
  agentIds?: string[];
  latestAgent?: string;
  aiState?: unknown;
  latestText: string;
  latestAuthorName?: string | null;
  latestAuthorColor?: string | null;
  latestAuthorId: string | null;
  firstAt: number;
  latestAt: number;
};

/** A tab's action as a product's Inbox rows read it. */
export type RoomCollabActionRow = {
  elementId: string;
  actionId: string;
  elementLabel: string;
  name: string;
  description?: string;
  status: string;
  assigneeUserId?: string | null;
  assigneeMemberId?: string | null;
  assigneeName?: string | null;
  assignerId: string;
  assignerName?: string | null;
  teamId: string | null;
  due?: string;
  createdAt: number;
  updatedAt: number;
};

/** A tab's push as the index takes it (@liveworkspace/index-client CollabPush), before the kit caps it. */
export type RoomCollabPush = {
  tabName?: string;
  threads: Record<string, unknown>[];
  actions: Record<string, unknown>[];
  suggestions?: readonly unknown[];
};

/** A tab's comment threads and actions as the index takes them. `by` is whoever alone saved the item since the last
 *  push, when there was one person: the index names them on a thread it sees turn resolved and an action it sees
 *  turn done (History); with several, nobody is named rather than the wrong person. `tabName` names the tab on its
 *  rows where the product shows it; `suggestions` are its pending suggested edits, sent only when there are some. */
export function collabPushOf(
  threads: readonly RoomCollabThreadRow[],
  actions: readonly RoomCollabActionRow[],
  opts: { by?: string | null; tabName?: string; suggestions?: readonly unknown[] } = {},
): RoomCollabPush {
  const by = opts.by ?? null;
  return {
    ...(opts.tabName === undefined ? {} : { tabName: opts.tabName }),
    threads: threads.map((t) => ({
      elementId: t.elementId,
      elementLabel: t.elementLabel,
      resolved: t.resolved,
      commentCount: t.commentCount,
      participantIds: t.participantIds,
      mentionedIds: t.mentionedIds,
      ...(t.mentionedBy ? { mentionedBy: t.mentionedBy } : {}),
      ...(t.agentIds?.length ? { agentIds: t.agentIds } : {}),
      // An agent's latest comment, and a thread only agents wrote in or one asks in (inbox-reading.md "AI comments").
      ...(t.latestAgent ? { latestAgent: t.latestAgent } : {}),
      ...(t.aiState ? { aiState: t.aiState } : {}),
      latestText: t.latestText,
      latestAuthorName: t.latestAuthorName ?? '',
      latestAuthorColor: t.latestAuthorColor ?? '',
      latestAuthorId: t.latestAuthorId ?? null,
      resolvedById: t.resolved ? by : null,
      firstAt: t.firstAt,
      latestAt: t.latestAt,
    })),
    actions: actions.map((a) => ({
      elementId: a.elementId,
      actionId: a.actionId,
      elementLabel: a.elementLabel,
      name: a.name,
      description: a.description,
      status: a.status,
      assigneeId: a.assigneeUserId ?? a.assigneeMemberId ?? null,
      assigneeName: a.assigneeName,
      assignerId: a.assignerId,
      assignerName: a.assignerName,
      teamId: a.teamId,
      ...(a.due ? { due: a.due } : {}),
      doneById: a.status === 'done' ? by : null,
      createdAt: a.createdAt,
      updatedAt: a.updatedAt,
    })),
    ...(opts.suggestions && opts.suggestions.length > 0 ? { suggestions: opts.suggestions } : {}),
  };
}

/** A stored tab body's elements: [] for a body with none, or one that is not JSON. */
export function elementsOfTabData<E = unknown>(data: string): E[] {
  try {
    const body = JSON.parse(data) as { elements?: unknown };
    return Array.isArray(body.elements) ? (body.elements as E[]) : [];
  } catch {
    return [];
  }
}

/** A person as a rule's run names them. */
export type RoomPerson = { id: string; name: string; color: string };

/** Whoever alone saved since the last drain, as a rule's run names them; null for nobody. */
export async function soleEditorPerson(
  soleEditor: string | null,
  participant: (personId: string) => Promise<{ name?: string; color?: string } | null | undefined>,
): Promise<RoomPerson | null> {
  if (!soleEditor) return null;
  const who = await participant(soleEditor);
  return { id: soleEditor, name: who?.name ?? 'Someone', color: who?.color ?? '#94a3b8' };
}

// ---------- Summary ------------------------------------------------------------------------------------------

/** What counts in a room's summary beside its tables (`item`, `document` by default). */
export type RoomSummaryShape = {
  item?: string;
  // The Details numbers' SQL expression over the item id `?1`, answering a `doc_stats` JSON column
  // (each product's db/tab-stats.ts).
  statsSql: string;
  // SQL conditions over the tab's `t.data` that hold content its element count does not (an article's writing, a
  // former Form tab's form). Read only for a tab whose count is 0.
  contentWhen?: readonly string[];
  // The stored `doc_stats` read (a retired mode dropped, say); by default its JSON, or null when it does not parse.
  readStats?: (raw: string | null | undefined) => ContentSummary['stats'];
};

function parsedStats(raw: string | null | undefined): ContentSummary['stats'] {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as ContentSummary['stats'];
  } catch {
    return null;
  }
}

/** The item's listing summary, its last save and its owner, read from its own tables in one batch. A tab whose count
 *  is not yet known reads -1 and counts as content; a body is parsed only for a tab whose stored count is 0, and one
 *  that is not JSON fails safe as content. Listed in the Community: a post not hidden after reports, whose item the
 *  listing last heard was public (@liveworkspace/community/app COMMUNITY_LISTED_QUERY). */
export async function readRoomContentSummary(
  db: OutboxDb,
  shape: RoomSummaryShape,
  itemId: string,
): Promise<{ summary: ContentSummary; savedAt: number; ownerId: string | null }> {
  const { itemTable, linkTable, itemColumn } = roomTables(shape.item);
  const when = (shape.contentWhen ?? [])
    .map((c) => `\n                   WHEN ${c} THEN 1`)
    .join('');
  const [tabs, stats, item, community] = await db.batch([
    db
      .prepare(
        `SELECT lt.tab_id, COALESCE(t.element_count, -1) AS element_count,
              CASE WHEN t.element_count IS NULL OR t.element_count > 0 THEN 1
                   WHEN NOT json_valid(t.data) THEN 1
                   WHEN COALESCE(json_array_length(t.data, '$.elements'), 0) > 0 THEN 1${when}
                   ELSE 0
              END AS has_content
         FROM ${linkTable} lt JOIN tabs t ON t.id = lt.tab_id
        WHERE lt.${itemColumn} = ? ORDER BY lt.order_index ASC`,
      )
      .bind(itemId),
    db.prepare(`SELECT ${shape.statsSql}`).bind(itemId),
    db.prepare(`SELECT saved_at, owner_id FROM ${itemTable} WHERE id = ?`).bind(itemId),
    db.prepare(COMMUNITY_LISTED_QUERY),
  ]);
  const tabRows = tabs!.results as {
    tab_id: string;
    element_count: number;
    has_content: number;
  }[];
  const tabCounts: Record<string, number> = {};
  let hasContent = false;
  for (const t of tabRows) {
    tabCounts[t.tab_id] = t.element_count;
    if (t.has_content === 1) hasContent = true;
  }
  const first = tabRows[0];
  const rawStats = (stats?.results?.[0] as { doc_stats?: string | null } | undefined)?.doc_stats;
  const head = item?.results?.[0] as { saved_at?: number; owner_id?: string | null } | undefined;
  return {
    summary: {
      firstTabCount: first ? first.element_count : null,
      tabCounts,
      stats: (shape.readStats ?? parsedStats)(rawStats),
      hasContent,
      communityListed: community!.results.length > 0,
    },
    savedAt: head?.saved_at ?? 0,
    ownerId: head?.owner_id || null,
  };
}

/** The summary as the index keeps it (at most 2 KB): the Explorer's Details numbers under `mode`, whether there is
 *  anything to draw (no tab, or an empty first tab, asks for no thumbnail), whether anything is on any tab (false
 *  lets the empty clean-up take it after 30 days), and the Public badge. */
export function roomItemSummary(
  summary: ContentSummary,
  mode: string,
): {
  mode: string;
  elements: number;
  comments: number;
  bytes: number;
  empty: boolean;
  hasContent: boolean;
  public?: true;
} {
  return {
    mode,
    elements: summary.stats?.elements ?? 0,
    comments: summary.stats?.comments ?? 0,
    bytes: summary.stats?.bytes ?? 0,
    empty: isEmptyCount(summary.firstTabCount),
    hasContent: summary.hasContent,
    ...(summary.communityListed ? { public: true as const } : {}),
  };
}

// ---------- Images -------------------------------------------------------------------------------------------

type RefsClient = Pick<MediaClient, 'syncRefs'>;

/** The images an item places, as the media service keeps them: the whole set, replacing what it held (`complete`).
 *  Past one sync's cap the rest stay unreported, with a log line. Throws when the service refuses. */
export async function syncRoomImageRefs(
  media: RefsClient,
  itemId: string,
  images: readonly string[],
): Promise<void> {
  if (images.length > MEDIA_REFS_PER_DOCUMENT_MAX) {
    // Past any gallery's cap: the rest stay unreported, so the sweep could take one of them.
    console.error('[media] an item places more images than one sync carries', {
      document: itemId,
      images: images.length,
    });
  }
  const sent = await media.syncRefs({
    documents: [{ document: itemId, images: images.slice(0, MEDIA_REFS_PER_DOCUMENT_MAX) }],
    complete: true,
  });
  if (!sent.ok) throw new Error(`media refs sync failed: ${sent.status}`);
}

/** A purged item places nothing: the service is told so. Without the service there is nobody to tell. */
export async function forgetRoomImageRefs(media: RefsClient | null, itemId: string): Promise<void> {
  if (!media) return;
  await syncRoomImageRefs(media, itemId, []);
}

/** How a room finds and grants the images it places. */
export type RoomImages = {
  // The media service, or null when the deploy has none: then nothing is read or told.
  media: RefsClient | null;
  // The ids the item's tabs place.
  placed: () => Promise<string[]>;
  // Grants the placed images their owners may place here now; `editorKeys` are the outbox's edit keys.
  grant: (
    placed: readonly string[],
    editorKeys: readonly string[],
    now: number,
  ) => Promise<unknown>;
  // The ids the item's kept save points hold (its snapshots, its versions), scanned first, so a revert never meets a
  // swept picture.
  kept: () => Promise<readonly string[]>;
};

/** The item's images to the service, after granting the placed ones. Answers whether it told the service. */
export async function pushRoomImageRefs(
  itemId: string,
  images: RoomImages,
  editorKeys: readonly string[],
): Promise<boolean> {
  if (!images.media) return false;
  const placed = await images.placed();
  await images.grant(placed, editorKeys, Date.now());
  const all = [...new Set([...placed, ...(await images.kept())])];
  await syncRoomImageRefs(images.media, itemId, all);
  return true;
}

// ---------- The drain ----------------------------------------------------------------------------------------

/** The comment triggers' watch (@liveworkspace/automations/room CollabWatch), handed each changed tab's rows. */
export type RoomCollabWatch<Rows> = {
  watching(): boolean;
  note(
    tabId: string,
    rows: Rows | null,
    now: number,
    sole: () => Promise<RoomPerson | null>,
  ): Promise<unknown>;
};

/** A tab as the collab push reads it, one body at a time. */
export type RoomCollabTab = { id: string; name: string; data: string };

type CollabRows = {
  threads: readonly RoomCollabThreadRow[];
  actions: readonly RoomCollabActionRow[];
};

/** How a room reads a tab's Inbox rows. */
export type RoomCollab<Rows extends CollabRows> = {
  // The tab's threads and actions (none for a tab that is gone), and its pending suggestions where it has any.
  rows(
    tab: RoomCollabTab | null,
    now: number,
  ): Promise<{ rows: Rows; suggestions?: readonly unknown[] }>;
  // The tab's name on its rows, where the product shows it ("Board · Sprint 4").
  tabName?: boolean;
  watch?: RoomCollabWatch<Rows> | undefined;
  // A person's name and colour, for the sole editor a rule's run names.
  participant(personId: string): Promise<{ name?: string; color?: string } | null | undefined>;
};

export type RoomDrainOptions<Rows extends CollabRows> = {
  // The room's env: the owner's newest save goes to liveworkspace's accounts Worker with its credentials, for the
  // onboarding emails (a guest's is not sent).
  env: AccountsEnv;
  db: OutboxDb;
  // The item's word, naming its tables (roomTables): `document` by default.
  item?: string;
  itemId: string;
  client: IndexAppClient | null;
  // The Inbox rows; null for a room with no Inbox, whose tab keys are settled unpushed (an empty push would retract
  // the index's History of them).
  collab: RoomCollab<Rows> | null;
  // The summary's numbers, and the summary as the index keeps it (roomItemSummary, under the product's mode).
  summary: Omit<RoomSummaryShape, 'item'> & {
    of(summary: ContentSummary): ItemSummary | Promise<ItemSummary>;
  };
  images: RoomImages;
  // The images key's kind: `images`, or livedesign's `media`.
  imagesKind?: string;
};

/** `more`: keys were left for the next drain. */
export type RoomDrainResult = { keys: number; pushes: number; more: boolean };

/** One drain: the outbox's due keys, pushed to the index by drainIndexOutbox and the images to the media service at
 *  the same time. A push that fails keeps its keys, each counting the attempt and waiting longer (settleOutbox); one
 *  refused for good, or failed too often, is parked, and parked keys are bounded and let back in for one more try
 *  after a drain the index answered in full (tendParkedOutbox). */
export async function drainRoomOutbox<Rows extends CollabRows>(
  opts: RoomDrainOptions<Rows>,
): Promise<RoomDrainResult> {
  const { db, itemId, collab } = opts;
  const outbox = roomOutbox(opts.item);
  const now = Date.now();
  const imagesKind = opts.imagesKind ?? 'images';
  const live = await readOutbox(db, outbox, itemId);
  const rows = dueOutboxRows(live, now);
  const imageRows = rows.filter((r) => r.kind === imagesKind).map((r) => r.id);
  // Who saved since the last drain: one person is who resolved or closed what this push shows turned so.
  const editors = new Set(
    rows.filter((r) => r.kind === 'edit').map((r) => editedOf(r.key)?.actorId ?? null),
  );
  const soleEditor = editors.size === 1 ? ([...editors][0] ?? null) : null;
  // Without an Inbox, a tab's key is done unpushed.
  const unpushed = collab ? [] : rows.filter((r) => r.kind === 'tab').map((r) => r.id);
  const indexRows = rows.filter((r) => r.kind !== imagesKind && (collab || r.kind !== 'tab'));
  const failed: OutboxFailure[] = [];
  const done: number[] = [...unpushed];
  let imagesPushed = false;

  const [outcome] = await Promise.all([
    drainIndexOutbox(itemId, indexRows, opts.client, {
      collab: async (tabId) => {
        // Only a room with an Inbox has tab rows to push (indexRows leaves them out otherwise).
        const inbox = collab!;
        // One body at a time: a drain after a 200-tab import holds one tab in memory, never the item.
        const tab = await db
          .prepare(
            `SELECT t.id, t.name, t.data FROM tabs t JOIN ${roomTables(opts.item).linkTable} lt ON lt.tab_id = t.id
              WHERE lt.${outbox.itemColumn} = ? AND t.id = ?`,
          )
          .bind(itemId, tabId)
          .first<RoomCollabTab>();
        const { rows: found, suggestions } = await inbox.rows(tab ?? null, now);
        // The comment and action triggers read the same rows: nothing but a Set lookup unless a rule that is on
        // hears one.
        if (inbox.watch?.watching())
          await inbox.watch.note(tabId, tab ? found : null, now, () =>
            soleEditorPerson(soleEditor, (id) => inbox.participant(id)),
          );
        return capCollabPush(
          collabPushOf(found.threads, found.actions, {
            by: soleEditor,
            ...(inbox.tabName && tab ? { tabName: tab.name } : {}),
            ...(suggestions ? { suggestions } : {}),
          }) as CollabPush,
        );
      },
      summary: async () => {
        const { summary, savedAt, ownerId } = await readRoomContentSummary(
          db,
          { ...opts.summary, item: opts.item },
          itemId,
        );
        return { summary: await opts.summary.of(summary), updatedAt: savedAt, ownerId };
      },
      onSummary: (ownerId, at) => reportOwnerActivity(accountCredentials(opts.env), ownerId, at),
    }),
    imageRows.length > 0
      ? pushRoomImageRefs(
          itemId,
          opts.images,
          // Every editor key still owed, those waiting out a failure too: they wrote since the last push.
          live.filter((r) => r.kind === 'edit').map((r) => r.key),
        ).then(
          (sent) => {
            imagesPushed = sent;
            done.push(...imageRows);
          },
          (error: unknown) => void failed.push({ ids: imageRows, error }),
        )
      : null,
  ]);
  done.push(...outcome.done);
  failed.push(...outcome.failed);
  const { parked } = await settleOutbox(db, outbox, itemId, rows, { done, failed }, now);
  await tendParkedOutbox(db, outbox, itemId, { done, failed, parked }, now);
  return {
    keys: done.length,
    pushes: outcome.pushes + (imagesPushed ? 1 : 0),
    more: outcome.more,
  };
}
