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
// (@liveworkspace/index-app room/storage/outbox.ts); this names the document's tables, its Inbox rows and its numbers.

import { collabIndexRowsFromElements, type Element } from '@liveknowledge/document';
import { isAccountIdShape } from '@liveknowledge/api-schema';
import type { ContentSummary } from '@liveworkspace/index-app';
import type { IndexAppClient, ItemSummary } from '@liveworkspace/index-client';
import {
  drainRoomOutbox,
  forgetRoomImageRefs,
  readRoomContentSummary,
  roomItemSummary,
  roomOutbox,
  type RoomDrainResult,
  type RoomSummaryShape,
} from '@liveworkspace/index-app/room/storage/outbox';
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

// The document's Details numbers. An article's writing counts as content beside the elements.
const SUMMARY: RoomSummaryShape = {
  statsSql: documentStatsSql('?1'),
  contentWhen: ["EXISTS (SELECT 1 FROM json_each(t.data, '$.articles'))"],
};

export const readContentSummary = (env: DocumentEnv, documentId: string) =>
  readRoomContentSummary(env.DOCUMENT_DB, SUMMARY, documentId);

// The summary as the index keeps it: a document has one mode, Pages.
export const itemSummaryOf = (summary: ContentSummary): ItemSummary =>
  roomItemSummary(summary, 'pages');

// Where a person's write to the document is recorded, for History and their Most Used (recordItemEditor).
export const DOCUMENT_OUTBOX = roomOutbox();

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
    env,
    db: env.DOCUMENT_DB,
    itemId: documentId,
    client,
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
    summary: {
      ...SUMMARY,
      // The team folder this knowledgebase reads (search-and-ask.md "Sources"), so the index tells it when an item in
      // that folder changes (liveworkspace/docs/specs/004-index/knowledge-sources.md "Keeping in step").
      of: async (summary) => {
        const { folderId } = await readSourceSettings(env);
        const item = itemSummaryOf(summary);
        return folderId ? { ...item, knowledgeFolder: folderId } : item;
      },
    },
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
  });
}
