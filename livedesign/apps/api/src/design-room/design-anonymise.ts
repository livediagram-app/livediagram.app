// A closed account's name off a design that outlives them (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Closing an
// account"): the index tells the app which designs name them (POST /api/internal/people/:id/purge), and each design's
// Durable Object runs this over what it stores, with @liveworkspace/index-app's anonymiseJsonText: the comments
// and assignments in each tab, the changesets they wrote, the email claims they sent, the design's owner when it
// was their team design, and their right to have images placed here. Only rows that mention them are read and rewritten, in
// one batch; running it again changes nothing.
//
// The person is every id they had: the account's and the guests merged into it (the door's `guests`, Work Tracker
// 1241), so what they left as a guest reads Deleted account as theirs does. Their comment reactions are found by the
// reaction person the room stamps on each (`reactionPersonFor`, docs/specs/012-collaboration/comment-reactions.md).
//
// The room's side is every room's (@liveworkspace/api-kit room/storage/anonymise.ts); this names the design's tables.

import {
  ANONYMISED_NAME,
  ANONYMISED_PERSON,
  anonymiseJsonText,
  anonymiseReactionsText,
  closedPersonIds,
  isAnySql,
  mentionsAnySql,
} from '@liveworkspace/index-app';
import { clearSnapshotAuthors } from '@liveworkspace/snapshots/server';
import { anonymiseRoom, type AnonymiseKit } from '@liveworkspace/api-kit/room/storage/anonymise';
import type { DesignEnv } from '../types';

const KIT: AnonymiseKit = {
  ANONYMISED_PERSON,
  ANONYMISED_NAME,
  closedPersonIds,
  anonymiseJsonText,
  anonymiseReactionsText,
  isAnySql,
  mentionsAnySql,
  clearSnapshotAuthors,
};

export function anonymiseDesign(
  env: DesignEnv,
  designId: string,
  personId: string,
  guestIds: readonly string[] = [],
): Promise<number> {
  return anonymiseRoom({
    db: env.DESIGN_DB,
    kit: KIT,
    shape: { itemTable: 'design', linkTable: 'design_tabs', itemColumn: 'design_id' },
    itemId: designId,
    personId,
    guestIds,
  });
}
