// A closed account's name off a document that outlives them (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Closing an
// account"): the index tells the app which documents name them (POST /api/internal/people/:id/purge), and each document's
// Durable Object runs this over what it stores, with @liveworkspace/index-app's anonymiseJsonText: the comments and
// assignments in each tab's elements, the changesets they wrote, the email claims they sent, their tab Attendance
// visits (their guest visits from before they signed in too), and the document's owner when it was their team document. Only rows that mention them are read and rewritten, in
// one batch; running it again changes nothing.
//
// The person is every id they had: the account's and the guests merged into it (the door's `guests`, Work Tracker
// 1241), so what they left as a guest reads Deleted account as theirs does. Their comment reactions are found by the
// reaction person the room stamps on each (`reactionPersonFor`, docs/specs/012-collaboration/comment-reactions.md).
//
// The room's side is every room's (@liveworkspace/api-kit room/storage/anonymise.ts); this names the document's tables
// and the rows only it keeps.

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
import { collabKeyFor } from '@liveworkspace/api-kit/collab-key';
import { anonymiseRoom, type AnonymiseKit } from '@liveworkspace/api-kit/room/storage/anonymise';
import { isCollabKey } from '@liveworkspace/api-schema/collab-key';
import { MERGED_GUESTS_MAX } from '../person-store/merged-guests';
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
  // The collab keys of the guests the account signed in from (person-store/merged-guests.ts): their Attendance
  // visits go with the account's (docs/specs/012-collaboration/tab-attendance.md "Closing an account").
  guestKeys: readonly string[] = [],
  // The guests the index names as merged into the account (Work Tracker 1241): their ids, reactions and visits go
  // as the account's do.
  guestIds: readonly string[] = [],
): Promise<number> {
  const db = env.DOCUMENT_DB;
  return anonymiseRoom({
    db,
    kit: KIT,
    shape: { itemTable: 'document', linkTable: 'document_tabs', itemColumn: 'document_id' },
    itemId: documentId,
    personId,
    guestIds,
    // Their tab Attendance visits (docs/specs/012-collaboration/tab-attendance.md "Closing an account"), as the team
    // audit log: the visit stays, so a meeting's head count stays true, with no key, no name and no picture of them.
    // Their visits as a guest before they signed in go too.
    writes: async ({ ids }) => {
      const keys = [
        ...new Set([
          ...(await Promise.all(ids.map((id) => collabKeyFor(id)))),
          ...guestKeys.filter(isCollabKey).slice(0, MERGED_GUESTS_MAX),
        ]),
      ];
      return [
        db
          .prepare(
            `UPDATE tab_attendance SET person_key = ?1, name = ?2, picture = NULL
              WHERE ${isAnySql('person_key', '?3')}`,
          )
          .bind(ANONYMISED_PERSON, ANONYMISED_NAME, JSON.stringify(keys)),
      ];
    },
  });
}
