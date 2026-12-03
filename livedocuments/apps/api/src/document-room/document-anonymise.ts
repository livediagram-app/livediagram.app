// A closed account's name off a document that outlives them (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Closing an
// account"): the index tells the app which documents name them (POST /api/internal/people/:id/purge), and each document's
// Durable Object runs this over what it stores, with @liveworkspace/index-app's anonymiseJsonText: the comments and
// assignments in each tab's elements and articles and in its versions, the changesets they wrote and the versions
// that name them, the email claims they sent, and the
// document's owner when it was their team document. Only rows that mention them are read and rewritten, in
// one batch; running it again changes nothing.
//
// The person is every id they had: the account's and the guests merged into it (the door's `guests`, Work Tracker
// 1241), so what they left as a guest reads Deleted account as theirs does. Their comment reactions are found by the
// reaction person the room stamps on each (`reactionPersonFor`, docs/specs/012-collaboration/comment-reactions.md).
//
// The room's side is every room's (@liveworkspace/index-app room/storage/anonymise.ts); this names the document's tables
// and the rows only it keeps.

import { mentionsAnySql } from '@liveworkspace/index-app';
import { clearSnapshotAuthors } from '@liveworkspace/snapshots/server';
import { anonymiseRoom } from '@liveworkspace/index-app/room/storage/anonymise';
import { anonymiseNamedVersions } from '../db/named-versions';
import type { DocumentEnv } from '../types';

export function anonymiseDocument(
  env: DocumentEnv,
  documentId: string,
  personId: string,
  guestIds: readonly string[] = [],
): Promise<number> {
  const db = env.DOCUMENT_DB;
  return anonymiseRoom({
    db,
    clearSnapshotAuthors,
    itemId: documentId,
    personId,
    guestIds,
    // The versions they wrote and hold (docs/specs/006-document/version-history.md), then the named versions' (VH24).
    // A document snapshot's body is the owner's file, and stays.
    versions: (ctx) =>
      anonymiseNamedVersions(env, {
        needles: ctx.needles,
        mentionsSql: mentionsAnySql('c.data'),
        rewrite: ctx.rewrite,
      }),
  });
}
