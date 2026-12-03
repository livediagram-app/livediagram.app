// What a document pushes from its Durable Object (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "What an item
// pushes"; docs/specs/015-api/api.md "Storage"): its summary to the index (`PUT /app/items/:id/summary`), each
// changed tab's comment threads and actions for the Inbox (`PUT /app/items/:id/collab/:tabId`) and who edited it for
// History and their Most Used (`PUT /app/items/:id/events`), all with this app's key through
// @liveworkspace/index-app's drainIndexOutbox; the images it places to liveworkspace's media service
// (liveworkspace/docs/specs/006-media/media.md "References"); and the owner's newest save to the liveworkspace accounts Worker for
// its onboarding emails (@liveworkspace/index-app reportOwnerActivity).
//
// The document's triggers fill `outbox` with a key per changed thing (document-schema.ts), in the same transaction
// as the write, so no write path can forget one and a save makes no network call. The room's alarm drains it on
// idle, at most once a minute (document-room.ts), then deletes the keys it pushed. A key written again meanwhile has
// a new id and stays for the next drain. A key whose push fails stays and waits a minute, doubling to an hour; one
// refused for good, or failed 12 times, is parked (@liveworkspace/index-app outbox.ts), and a drain the index answers
// in full lets it back in for one more try, at most once a day (outbox-parked.ts). The drain is every room's
// (@liveworkspace/api-kit room/storage/outbox.ts); this names the canvas's tables, its Inbox rows and its numbers.

import { collabIndexRowsFromElements, type Element } from '@livediagram/document';
import {
  capCollabPush,
  drainIndexOutbox,
  dueOutboxRows,
  editedOf,
  isEmptyCount,
  readOutbox,
  reportOwnerActivity,
  settleOutbox,
  tendParkedOutbox,
  type ContentSummary,
} from '@liveworkspace/index-app';
import type { IndexAppClient, ItemSummary } from '@liveworkspace/index-client';
import { COMMUNITY_LISTED_QUERY } from '@liveworkspace/community/app';
import {
  drainRoomOutbox,
  elementsOfTabData,
  forgetRoomImageRefs,
  readRoomContentSummary,
  roomItemSummary,
  type RoomDrainResult,
} from '@liveworkspace/api-kit/room/storage/outbox';
import { grantPlacedImages } from '../db/image-grants';
import { documentImageIds, keptSnapshotImageIds, scanSnapshotImages } from '../db/image-refs';
import { documentStatsSql, readDocumentStats } from '../db/tab-stats';
import { indexAppClient } from '../index-service';
import { mediaClient } from '../media';
import { accountCredentials } from '../auth/accounts';
import type { DocumentEnv } from '../types';
import { getParticipant } from '../liveworkspace/profiles';

// The document's listing summary (@liveworkspace/index-app content-summary.ts), its last save and its owner. An
// article's writing and a former Form tab's form count as content beside the elements.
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
      contentWhen: [
        "EXISTS (SELECT 1 FROM json_each(t.data, '$.articles'))",
        "json_type(t.data, '$.form') = 'object'",
      ],
      // An unreadable column or a retired mode is null, never a throw.
      readStats: readDocumentStats,
    },
    documentId,
  );
}

// The summary as the index keeps it, under the mode of the tab written last.
export const itemSummaryOf = (summary: ContentSummary): ItemSummary =>
  roomItemSummary(summary, summary.stats?.mode ?? 'diagram', isEmptyCount);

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
      rows: async (tab) => ({
        rows: collabIndexRowsFromElements(tab ? elementsOfTabData<Element>(tab.data) : []),
      }),
      watch: env.COLLAB,
      participant: (personId) => getParticipant(env, personId),
    },
    summary: async () => {
      const { summary, savedAt, ownerId } = await readContentSummary(env, documentId);
      return { summary: itemSummaryOf(summary), updatedAt: savedAt, ownerId };
    },
    onSummary: (ownerId, at) => reportOwnerActivity(accountCredentials(env), ownerId, at),
    images: {
      media: mediaClient(env),
      placed: () => documentImageIds(env, documentId),
      grant: (placed, editorKeys, now) =>
        grantPlacedImages(env, documentId, placed, editorKeys, now),
      // The pictures the kept snapshots name count too, after the tabs' own (liveworkspace/docs/specs/014-snapshots/
      // snapshots.md "Pictures a snapshot holds"). Granted only where placed.
      kept: async () => {
        await scanSnapshotImages(env, documentId);
        return keptSnapshotImageIds(env, documentId);
      },
    },
    tendParked: true,
  });
}
