// What a document pushes from its Durable Object (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "What an item
// pushes"; docs/specs/015-api/api.md "Storage"): its summary to the index (`PUT /app/items/:id/summary`), each
// changed tab's comment threads and actions for the Inbox (`PUT /app/items/:id/collab/:tabId`) and who edited it for
// History and their Most Used (`PUT /app/items/:id/events`), all with this app's key through
// @liveworkspace/index-app's drainIndexOutbox; the images it places to liveworkspace's media service
// (liveworkspace/docs/specs/006-media/media.md "References"); and the owner's newest save to the liveworkspace accounts Worker for
// its onboarding emails (person/account-app.ts reportOwnerActivity).
//
// The document's triggers fill `outbox` with a key per changed thing (document-schema.ts), in the same transaction
// as the write, so no write path can forget one and a save makes no network call. The room's alarm drains it on
// idle, at most once a minute (document-room.ts), then deletes the keys it pushed. A key written again meanwhile has
// a new id and stays for the next drain. A key whose push fails stays and waits a minute, doubling to an hour; one
// refused for good, or failed 12 times, is parked (@liveworkspace/index-app outbox.ts), and a drain the index answers
// in full lets it back in for one more try, at most once a day (outbox-parked.ts).

import {
  collabIndexRowsFromElements,
  type CollabActionRow,
  type CollabThreadRow,
  type Element,
} from '@liveknowledge/document';
import {
  capCollabPush,
  drainIndexOutbox,
  dueOutboxRows,
  editedOf,
  type OutboxFailure,
  readOutbox,
  settleOutbox,
  tendParkedOutbox,
} from '@liveworkspace/index-app';
import { COMMUNITY_LISTED_QUERY } from '@liveworkspace/community/app';
import type { CollabPush, IndexAppClient, ItemSummary } from '@liveworkspace/index-client';
import { MEDIA_REFS_PER_DOCUMENT_MAX } from '@liveworkspace/media';
import { grantPlacedImages } from '../db/image-grants';
import { withNoteQuotes } from './note-row-labels';
import {
  documentImageIds,
  keptSnapshotImageIds,
  keptVersionImageIds,
  scanSnapshotImages,
  scanVersionImages,
} from '../db/image-refs';
import { documentStatsSql } from '../db/tab-stats';
import { isEmptyCount, type ContentSummary } from '@liveworkspace/index-app';
import { indexAppClient } from '../index-service';
import { mediaClient } from '../media';
import { reportOwnerActivity } from '../person/account-app';
import type { DocumentEnv } from '../types';
import type { AutomationPerson } from '@liveworkspace/automations';
import { getParticipant } from '../person/profiles';
import { isAccountIdShape } from '@liveknowledge/api-schema';
import { pageSuggestionsOf } from '../knowledge/suggestions-inbox';
import { readSourceSettings } from '../knowledge/source-settings';

type TabRow = {
  id: string;
  name: string;
  data: string;
};

// Whoever alone saved since the last drain, as a rule's run names them; null for nobody, or for several people.
async function soleEditorPerson(
  env: DocumentEnv,
  soleEditor: string | null,
): Promise<AutomationPerson | null> {
  if (!soleEditor) return null;
  const who = await getParticipant(env, soleEditor);
  return { id: soleEditor, name: who?.name ?? 'Someone', color: who?.color ?? '#94a3b8' };
}

// ---------- The collab push -----------------------------------------------------------------------------------

// A tab's comment threads and actions as the index takes them. Capped as the index caps one push: a tab past it
// keeps its newest. `by` is whoever alone saved the document since the last push, when there was one person: the
// index names them on a thread it sees turn resolved and an action it sees turn done (History); with several,
// nobody is named rather than the wrong person.
function collabPushOf(
  threads: readonly CollabThreadRow[],
  actions: readonly CollabActionRow[],
  by: string | null = null,
  suggestions: CollabPush['suggestions'] = undefined,
): CollabPush {
  return capCollabPush({
    // The page's suggested edits waiting (insights.md "In the owner's Inbox"), sent only when it has some.
    ...(suggestions && suggestions.length > 0 ? { suggestions } : {}),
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
      latestAuthorId: t.latestAuthorId,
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
  });
}

// A tab's elements and its page's owner (`knowledge.owner`, an account id), from one parse of its body.
function parseTabBody(data: string): {
  elements: Element[];
  owner: string | null;
  body?: object;
} {
  try {
    const body = JSON.parse(data) as { elements?: unknown; knowledge?: { owner?: unknown } };
    const owner = body.knowledge?.owner;
    return {
      elements: Array.isArray(body.elements) ? (body.elements as Element[]) : [],
      owner: typeof owner === 'string' && isAccountIdShape(owner) ? owner : null,
      body: body && typeof body === 'object' ? body : undefined,
    };
  } catch {
    return { elements: [], owner: null };
  }
}

// ---------- Summary ------------------------------------------------------------------------------------------

// The document's listing summary (@liveworkspace/index-app content-summary.ts), its last save and its owner, read from its own tables. A
// body is parsed only for a tab whose stored count is 0, to find an article or a body that is not JSON.
export async function readContentSummary(
  env: DocumentEnv,
  documentId: string,
): Promise<{ summary: ContentSummary; savedAt: number; ownerId: string | null }> {
  const [tabs, stats, document, community] = await env.DOCUMENT_DB.batch([
    env.DOCUMENT_DB.prepare(
      // An article's writing lives in `articles`, not in `elements`, and a body that is not JSON fails safe as
      // content: only a tab whose count is 0 is parsed for either.
      `SELECT dt.tab_id, t.element_count,
              CASE WHEN t.element_count > 0 THEN 1
                   WHEN NOT json_valid(t.data) THEN 1
                   WHEN COALESCE(json_array_length(t.data, '$.elements'), 0) > 0 THEN 1
                   WHEN EXISTS (SELECT 1 FROM json_each(t.data, '$.articles')) THEN 1
                   ELSE 0
              END AS has_content
         FROM document_tabs dt JOIN tabs t ON t.id = dt.tab_id
        WHERE dt.document_id = ? ORDER BY dt.order_index ASC`,
    ).bind(documentId),
    env.DOCUMENT_DB.prepare(`SELECT ${documentStatsSql('?1')}`).bind(documentId),
    env.DOCUMENT_DB.prepare('SELECT saved_at, owner_id FROM document WHERE id = ?').bind(
      documentId,
    ),
    // Listed in the Community (community-post.ts): a post not hidden after reports, whose document the listing last
    // heard was public (nothing heard yet, just after publishing, counts).
    env.DOCUMENT_DB.prepare(COMMUNITY_LISTED_QUERY),
  ]);
  const tabRows = (tabs?.results ?? []) as {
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
  const head = document?.results?.[0] as { saved_at?: number; owner_id?: string } | undefined;
  return {
    summary: {
      firstTabCount: first ? first.element_count : null,
      tabCounts,
      stats: rawStats ? (JSON.parse(rawStats) as ContentSummary['stats']) : null,
      hasContent,
      communityListed: (community?.results?.length ?? 0) > 0,
    },
    savedAt: head?.saved_at ?? 0,
    ownerId: head?.owner_id || null,
  };
}

// The summary as the index keeps it (≤ 2 KB): the Explorer's Details numbers, and whether there is anything to
// draw (no tab, or an empty first tab, asks for no preview).
export function itemSummaryOf(summary: ContentSummary): ItemSummary {
  return {
    mode: 'pages',
    elements: summary.stats?.elements ?? 0,
    comments: summary.stats?.comments ?? 0,
    bytes: summary.stats?.bytes ?? 0,
    empty: isEmptyCount(summary.firstTabCount),
    // Whether anything is on any tab: false, the index's daily empty clean-up moves the item to the Trash once it has
    // sat unchanged for 30 days (docs/specs/013-workspace/empty-document-cleanup.md).
    hasContent: summary.hasContent,
    // Listed in the public Community: the Explorer's Public badge (@liveworkspace/explorer VisibilityBadge).
    ...(summary.communityListed ? { public: true } : {}),
  };
}

// ---------- Who edited -----------------------------------------------------------------------------------------

// Where a person's write to the document is recorded, for History and their Most Used: the room calls
// @liveworkspace/index-app's recordItemEditor with this after a request that wrote (document-room.ts route()), so the
// edit is the person's who asked, never a guess from the content. Two plain statements on the room's storage, outside
// the save's transaction.
export const DOCUMENT_OUTBOX = { table: 'outbox', itemColumn: 'document_id' } as const;

// ---------- Images -------------------------------------------------------------------------------------------

// The images the document places, and those its kept versions hold, as the media service keeps them: the whole set,
// replacing what it held. Every document reports each change of its set as it happens (and its purge an empty one),
// so the app's report is always whole: `complete`. Then the images whose owners may place them here right now are granted
// (db/image-grants.ts): `editorKeys` are the outbox's edit keys, whoever wrote since the last push. Without the
// service there is nobody to tell, and no image to serve: answers whether it told the service.
async function pushImageRefs(
  env: DocumentEnv,
  documentId: string,
  editorKeys: readonly string[] = [],
): Promise<boolean> {
  const media = mediaClient(env);
  if (!media) return false;
  const placed = await documentImageIds(env, documentId);
  await grantPlacedImages(env, documentId, placed, editorKeys, Date.now());
  // The pictures the kept versions hold count too, after the tabs' own, so restoring a version never meets a swept
  // picture (docs/specs/006-document/version-history.md "Pictures a version holds"). Granted only where placed.
  await scanVersionImages(env, documentId);
  // So do the pictures the kept snapshots name (liveworkspace/docs/specs/014-snapshots/snapshots.md "Pictures a
  // snapshot holds").
  await scanSnapshotImages(env, documentId);
  const images = [
    ...new Set([
      ...placed,
      ...(await keptVersionImageIds(env, documentId)),
      ...(await keptSnapshotImageIds(env, documentId)),
    ]),
  ];
  if (images.length > MEDIA_REFS_PER_DOCUMENT_MAX) {
    // Past any gallery's cap: the rest stay unreported, so the sweep could take one of them.
    console.error('[media] a document places more images than one sync carries', {
      document: documentId,
      images: images.length,
    });
  }
  const sent = await media.syncRefs({
    documents: [{ document: documentId, images: images.slice(0, MEDIA_REFS_PER_DOCUMENT_MAX) }],
    complete: true,
  });
  if (!sent.ok) throw new Error(`media refs sync failed: ${sent.status}`);
  return true;
}

// A purged document places nothing: the media service is told so, and the images only it placed can be swept.
// Without the service there is nobody to tell.
export async function forgetImageRefs(
  env: Pick<DocumentEnv, 'MEDIA_KEY' | 'MEDIA_URL'>,
  documentId: string,
): Promise<void> {
  const media = mediaClient(env);
  if (!media) return;
  const sent = await media.syncRefs({
    documents: [{ document: documentId, images: [] }],
    complete: true,
  });
  if (!sent.ok) throw new Error(`media refs sync failed: ${sent.status}`);
}

// ---------- The drain ----------------------------------------------------------------------------------------

// `more`: keys were left for the next drain (a drain takes at most DRAIN_TABS tabs).
type DrainResult = { keys: number; pushes: number; more: boolean };

export { DRAIN_TABS } from '@liveworkspace/index-app';

// One drain: the outbox's keys, pushed to the index by @liveworkspace/index-app's drainIndexOutbox and the images to
// the media service, the keys whose wait is over. Answers what it pushed. A push that fails keeps its keys, each
// counting the attempt and waiting longer (settleOutbox); one refused for good, or failed too often, is parked.
// Without an index configured the index's keys are dropped.
// A connected tab that has left (`connection_left`, keyed by its connection id and tab id and written with the
// tab's delete, db/tabs.ts) goes to the index as its removal (`removeConnection`), and a failed one waits and is
// tried again like any key (liveworkspace/docs/specs/004-index/connected-tabs.md "Removing").
export async function drainOutbox(
  env: DocumentEnv,
  documentId: string,
  client: IndexAppClient | null = indexAppClient(env),
): Promise<DrainResult> {
  const now = Date.now();
  const live = await readOutbox(env.DOCUMENT_DB, DOCUMENT_OUTBOX, documentId);
  const rows = dueOutboxRows(live, now);
  const imageRows = rows.filter((r) => r.kind === 'images').map((r) => r.id);
  // Who saved since the last drain: one person is who resolved or closed what this push shows turned so.
  const editors = new Set(
    rows.filter((r) => r.kind === 'edit').map((r) => editedOf(r.key)?.actorId ?? null),
  );
  const soleEditor = editors.size === 1 ? ([...editors][0] ?? null) : null;
  const indexRows = rows.filter((r) => r.kind !== 'images');
  const failed: OutboxFailure[] = [];
  const done: number[] = [];
  let imagesPushed = false;

  const [outcome] = await Promise.all([
    drainIndexOutbox(documentId, indexRows, client, {
      collab: async (tabId) => {
        // One body at a time: a drain after a 200-tab import holds one tab in memory, never the document.
        const tab = await env.DOCUMENT_DB.prepare(
          `SELECT t.id, t.name, t.data FROM tabs t JOIN document_tabs dt ON dt.tab_id = t.id
            WHERE dt.document_id = ? AND t.id = ?`,
        )
          .bind(documentId, tabId)
          .first<TabRow>();
        const body = tab ? parseTabBody(tab.data) : { elements: [], owner: null };
        // A note on words is titled by its words in the Inbox (note-row-labels.ts).
        const found = withNoteQuotes(
          collabIndexRowsFromElements(body.elements),
          body.elements,
          body.body,
        );
        // The comment and action triggers read the same rows (@liveworkspace/automations/room CollabWatch): nothing
        // but a Set lookup unless a rule that is on hears one. Here the only source, since an action's change rides
        // a tab save.
        if (env.COLLAB?.watching())
          await env.COLLAB.note(tabId, tab ? found : null, now, () =>
            soleEditorPerson(env, soleEditor),
          );
        // A page that is gone pushes no suggestions, so its rows leave the Inbox.
        const suggestions = tab ? await pageSuggestionsOf(env, tabId, body.owner, now) : [];
        return collabPushOf(found.threads, found.actions, soleEditor, suggestions);
      },
      summary: async () => {
        const { summary, savedAt, ownerId } = await readContentSummary(env, documentId);
        // The team folder this knowledgebase reads (search-and-ask.md "Sources"), so the index tells it when an item
        // in that folder changes (liveworkspace/docs/specs/004-index/knowledge-sources.md "Keeping in step").
        const { folderId } = await readSourceSettings(env);
        const item = itemSummaryOf(summary);
        return {
          summary: folderId ? { ...item, knowledgeFolder: folderId } : item,
          updatedAt: savedAt,
          ownerId,
        };
      },
      // The owner's newest activity, for liveworkspace's onboarding emails; a guest's is not sent.
      onSummary: (ownerId, at) => reportOwnerActivity(env, ownerId, at),
    }),
    imageRows.length > 0
      ? pushImageRefs(
          env,
          documentId,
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
  const { parked } = await settleOutbox(
    env.DOCUMENT_DB,
    DOCUMENT_OUTBOX,
    documentId,
    rows,
    { done, failed },
    now,
  );
  // Parked keys bounded, and let back in for one more try after a drain the index answered in full.
  await tendParkedOutbox(
    env.DOCUMENT_DB,
    DOCUMENT_OUTBOX,
    documentId,
    { done, failed, parked },
    now,
  );
  return {
    keys: done.length,
    pushes: outcome.pushes + (imagesPushed ? 1 : 0),
    more: outcome.more,
  };
}
