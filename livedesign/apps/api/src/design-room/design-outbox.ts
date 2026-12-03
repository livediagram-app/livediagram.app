// What a design pushes from its Durable Object (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "What an item pushes";
// docs/specs/015-api/api.md "Storage"): its summary to the index (`PUT /app/items/:id/summary`), each changed
// tab's comment threads and actions for the Inbox (`PUT /app/items/:id/collab/:tabId`), who edited it for
// History and their Most Used (`PUT /app/items/:id/events`), all with this app's key, the images it places to
// liveworkspace's media service (`POST /app/refs`, src/media.ts), and the owner's newest save to the liveworkspace
// accounts Worker for its onboarding emails (@liveworkspace/index-app reportOwnerActivity).
//
// The design's triggers fill `outbox` with a key per changed thing (design-schema.ts), in the same transaction as the
// write, so no write path can forget one and a save makes no network call. The room's alarm drains it on idle,
// at most once a minute per design (design-room.ts FLUSH_MIN_GAP_MS), then deletes the keys it pushed. A key written
// again meanwhile has a new id and stays for the next drain. A key whose push fails stays and waits a minute,
// doubling to an hour; one refused for good, or failed 12 times, is parked (@liveworkspace/index-app outbox.ts). The drain is every room's
// (@liveworkspace/api-kit room/storage/outbox.ts); this names the design's tables, its Inbox rows and its numbers.

import { collabIndexRowsFromElements, type Element } from '@livedesign/design';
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
  readRoomContentSummary,
  roomItemSummary,
  type RoomDrainResult,
} from '@liveworkspace/api-kit/room/storage/outbox';
import { designStatsSql } from '../db/tab-stats';
import { indexAppClient } from '../index-service';
import { accountsClient } from '../accounts/client';
import { getParticipant } from '../accounts/profiles';
import { grantPlacedImages } from '../db/image-grants';
import { designImageIds, mediaClient } from '../media';
import { keptSnapshotImageIds, scanSnapshotImages } from '../db/image-refs';
import type { DesignEnv } from '../types';

// The design's listing summary (@liveworkspace/index-app content-summary.ts), its last save and its owner.
export async function readContentSummary(
  env: DesignEnv,
  designId: string,
): Promise<{ summary: ContentSummary; savedAt: number; ownerId: string | null }> {
  return readRoomContentSummary(
    env.DESIGN_DB,
    {
      itemTable: 'design',
      linkTable: 'design_tabs',
      itemColumn: 'design_id',
      statsSql: designStatsSql('?1'),
      communityListedSql: COMMUNITY_LISTED_QUERY,
    },
    designId,
  );
}

// The summary as the index keeps it, under the mode of the tab written last.
export const itemSummaryOf = (summary: ContentSummary): ItemSummary =>
  roomItemSummary(summary, summary.stats?.mode ?? 'pages', isEmptyCount);

// Where a person's write to the design is recorded, for History and their Most Used (@liveworkspace/index-app
// recordItemEditor, after a request that wrote).
export const DESIGN_OUTBOX = { table: 'outbox', itemColumn: 'design_id' } as const;

export { DRAIN_TABS } from '@liveworkspace/index-app';

// One drain (room/storage/outbox.ts drainRoomOutbox). The images key is `media` here.
export function drainOutbox(
  env: DesignEnv,
  designId: string,
  client: IndexAppClient | null = indexAppClient(env),
): Promise<RoomDrainResult> {
  return drainRoomOutbox({
    db: env.DESIGN_DB,
    outbox: DESIGN_OUTBOX,
    linkTable: 'design_tabs',
    itemId: designId,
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
      // A design's rows name their tab ("Board · Sprint 4").
      tabName: true,
      watch: env.COLLAB,
      participant: (personId) => getParticipant(env, personId),
    },
    summary: async () => {
      const { summary, savedAt, ownerId } = await readContentSummary(env, designId);
      return { summary: itemSummaryOf(summary), updatedAt: savedAt, ownerId };
    },
    onSummary: (ownerId, at) => reportOwnerActivity(accountsClient(env), ownerId, at),
    images: {
      media: mediaClient(env),
      placed: () => designImageIds(env, designId),
      grant: (placed, editorKeys, now) => grantPlacedImages(env, designId, placed, editorKeys, now),
      // The pictures the kept snapshots name count too (liveworkspace/docs/specs/014-snapshots/snapshots.md
      // "Pictures a snapshot holds"). Granted only where placed.
      kept: async () => {
        await scanSnapshotImages(env, designId);
        return keptSnapshotImageIds(env, designId);
      },
    },
    imagesKind: 'media',
    // Parked keys bounded and let back in (`parked_at`, schema V23).
    tendParked: true,
  });
}
