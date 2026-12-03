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
// in full lets it back in for one more try, at most once a day (outbox-parked.ts). The drain is every room's
// (@liveworkspace/api-kit room/storage/outbox.ts); this names the document's tables, its Inbox rows and its numbers.

import { collabIndexRowsFromElements, type Element } from '@liveknowledge/document';
import { isAccountIdShape } from '@liveknowledge/api-schema';
import {
  capCollabPush,
  drainIndexOutbox,
  dueOutboxRows,
  editedOf,
  isEmptyCount,
  readOutbox,
  settleOutbox,
  tendParkedOutbox,
  type ContentSummary,
} from '@liveworkspace/index-app';
import type { IndexAppClient, ItemSummary } from '@liveworkspace/index-client';
import { COMMUNITY_LISTED_QUERY } from '@liveworkspace/community/app';
import {
  drainRoomOutbox,
  forgetRoomImageRefs,
  readRoomContentSummary,
  roomItemSummary,
  type RoomDrainResult,
} from '@liveworkspace/api-kit/room/storage/outbox';
import { grantPlacedImages } from '../db/image-grants';
import {
  documentImageIds,
  keptSnapshotImageIds,
  keptVersionImageIds,
  scanSnapshotImages,
  scanVersionImages,
} from '../db/image-refs';
import { documentStatsSql } from '../db/tab-stats';
import { indexAppClient } from '../index-service';
import { mediaClient } from '../media';
import { reportOwnerActivity } from '../person/account-app';
import type { DocumentEnv } from '../types';
import { getParticipant } from '../person/profiles';
import { withNoteQuotes } from './note-row-labels';
import { pageSuggestionsOf } from '../knowledge/suggestions-inbox';
import { readSourceSettings } from '../knowledge/source-settings';

// A stored page's elements, its page owner (who its suggestions wait on) and its body, for a note's words.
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

// The document's listing summary (@liveworkspace/index-app content-summary.ts), its last save and its owner. An
// article's writing counts as content beside the elements.
export async function readContentSummary(
  env: DocumentEnv,
  documentId: string,
): Promise<{ summary: ContentSummary; savedAt: number; ownerId: string | null }> {
  return readRoomContentSummary(
    env.DOCUMENT_DB,
    {
      itemTable: 'document',
      linkTable: 'document_tabs',
      itemColumn: 'document_id',
      statsSql: documentStatsSql('?1'),
      communityListedSql: COMMUNITY_LISTED_QUERY,
      contentWhen: ["EXISTS (SELECT 1 FROM json_each(t.data, '$.articles'))"],
    },
    documentId,
  );
}

// The summary as the index keeps it: a document has one mode, Pages.
export const itemSummaryOf = (summary: ContentSummary): ItemSummary =>
  roomItemSummary(summary, 'pages', isEmptyCount);

// Where a person's write to the document is recorded, for History and their Most Used: the room calls
// @liveworkspace/index-app's recordItemEditor with this after a request that wrote (document-room.ts route()), so the
// edit is the person's who asked, never a guess from the content. Two plain statements on the room's storage, outside
// the save's transaction.
export const DOCUMENT_OUTBOX = { table: 'outbox', itemColumn: 'document_id' } as const;

// A purged document places nothing: the media service is told so, and the images only it placed can be swept.
export const forgetImageRefs = (
  env: Pick<DocumentEnv, 'MEDIA_KEY' | 'MEDIA_URL'>,
  documentId: string,
): Promise<void> => forgetRoomImageRefs(mediaClient(env), documentId);

export { DRAIN_TABS } from '@liveworkspace/index-app';

// One drain (room/storage/outbox.ts drainRoomOutbox). A connected tab that has left (`connection_left`, keyed by its
// connection id and tab id and written with the tab's delete, db/tabs.ts) goes to the index as its removal, and a
// failed one waits and is tried again like any key (liveworkspace/docs/specs/004-index/connected-tabs.md "Removing").
export function drainOutbox(
  env: DocumentEnv,
  documentId: string,
  client: IndexAppClient | null = indexAppClient(env),
): Promise<RoomDrainResult> {
  return drainRoomOutbox({
    db: env.DOCUMENT_DB,
    outbox: DOCUMENT_OUTBOX,
    linkTable: 'document_tabs',
    itemId: documentId,
    client,
    kit: {
      readOutbox,
      dueOutboxRows,
      editedOf,
      drainIndexOutbox,
      settleOutbox,
      tendParkedOutbox,
      capCollabPush,
    },
    collab: {
      rows: async (tab, now) => {
        const body = tab ? parseTabBody(tab.data) : { elements: [], owner: null };
        return {
          // A note on words is titled by its words in the Inbox (note-row-labels.ts).
          rows: withNoteQuotes(
            collabIndexRowsFromElements(body.elements),
            body.elements,
            body.body,
          ),
          // A page that is gone pushes no suggestions, so its rows leave the Inbox.
          suggestions: tab ? await pageSuggestionsOf(env, tab.id, body.owner, now) : [],
        };
      },
      watch: env.COLLAB,
      participant: (personId) => getParticipant(env, personId),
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
    onSummary: (ownerId, at) => reportOwnerActivity(env, ownerId, at),
    images: {
      media: mediaClient(env),
      placed: () => documentImageIds(env, documentId),
      grant: (placed, editorKeys, now) =>
        grantPlacedImages(env, documentId, placed, editorKeys, now),
      // The pictures the kept versions hold count too, after the tabs' own, so restoring a version never meets a
      // swept picture (docs/specs/006-document/version-history.md "Pictures a version holds"), and so do those the
      // kept snapshots name (liveworkspace/docs/specs/014-snapshots/snapshots.md "Pictures a snapshot holds").
      // Granted only where placed.
      kept: async () => {
        await scanVersionImages(env, documentId);
        await scanSnapshotImages(env, documentId);
        return [
          ...(await keptVersionImageIds(env, documentId)),
          ...(await keptSnapshotImageIds(env, documentId)),
        ];
      },
    },
    tendParked: true,
  });
}
