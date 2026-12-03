// A closed account's name off a document that outlives them (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Closing an
// account"): the index tells the app which documents name them (POST /api/internal/people/:id/purge), and each document's
// Durable Object runs this over what it stores, with @liveworkspace/index-app's anonymiseJsonText: the comments and
// assignments in each tab's elements, the changesets they wrote, the email claims they sent, and the document's owner
// when it was their team document. Only rows that mention them are read and rewritten, in
// one batch; running it again changes nothing.
//
// The person is every id they had: the account's and the guests merged into it (the door's `guests`, Work Tracker
// 1241), so what they left as a guest reads Deleted account as theirs does. Their comment reactions are found by the
// reaction person the room stamps on each (`reactionPersonFor`, docs/specs/012-collaboration/comment-reactions.md).
//
// The room's side is every room's (@liveworkspace/api-kit room/storage/anonymise.ts); this names the canvas's tables.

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
import type { DocumentEnv } from '../types';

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

export function anonymiseDocument(
  env: DocumentEnv,
  documentId: string,
  personId: string,
  guestIds: readonly string[] = [],
): Promise<number> {
  return anonymiseRoom({
    db: env.DOCUMENT_DB,
    kit: KIT,
    shape: { itemTable: 'document', linkTable: 'document_tabs', itemColumn: 'document_id' },
    itemId: documentId,
    personId,
    guestIds,
  });
}
