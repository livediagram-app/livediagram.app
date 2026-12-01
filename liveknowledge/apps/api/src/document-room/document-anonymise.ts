// A closed account's name off a document that outlives them (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Closing an
// account"): the index tells the app which documents name them (POST /api/internal/people/:id/purge), and each document's
// Durable Object runs this over what it stores, with @liveworkspace/index-app's anonymiseJsonText: the comments and
// assignments in each tab's elements and articles and in its versions, the changesets they wrote and the versions
// that name them, the email claims they sent, the knowledgebase's own rows about its pages (threads, reactions,
// watches, reading, authors, writers, approvals, the page Trash, the site's publisher, the emails' marks), and the
// document's owner when it was their team document. Only rows that mention them are read and rewritten, in
// one batch; running it again changes nothing.
//
// The person is every id they had: the account's and the guests merged into it (the door's `guests`, Work Tracker
// 1241), so what they left as a guest reads Deleted account as theirs does. Their comment reactions are found by the
// reaction person the room stamps on each (`reactionPersonFor`, docs/specs/012-collaboration/comment-reactions.md).

import {
  ANONYMISED_NAME,
  ANONYMISED_PERSON,
  anonymiseJsonText,
  anonymiseReactionsText,
  closedPersonIds,
  isAnySql,
  mentionsAnySql,
} from '@liveworkspace/index-app';
import { reactionPersonFor } from '@liveworkspace/api-kit/collab-key';
import { clearSnapshotAuthors } from '@liveworkspace/snapshots/server';
import { anonymiseNamedVersions } from '../db/named-versions';
import type { DocumentEnv } from '../types';

export async function anonymiseDocument(
  env: DocumentEnv,
  documentId: string,
  personId: string,
  guestIds: readonly string[] = [],
): Promise<number> {
  const db = env.DOCUMENT_DB;
  const now = Date.now();
  // Every id they had and its reaction person, each list bound as one JSON parameter (`instr` over it, never a bound
  // LIKE: Durable Object SQLite refuses a LIKE pattern over 50 bytes).
  const ids = closedPersonIds(personId, guestIds);
  const persons = await Promise.all(ids.map((id) => reactionPersonFor(id)));
  const idList = JSON.stringify(ids);
  const needles = JSON.stringify([...ids, ...persons]);
  const tabs = await db
    .prepare(
      `SELECT t.id, t.data, t.rev FROM tabs t JOIN document_tabs dt ON dt.tab_id = t.id
        WHERE dt.document_id = ?1 AND ${mentionsAnySql('t.data', '?2')}`,
    )
    .bind(documentId, needles)
    .all<{ id: string; data: string; rev: number }>();
  // The page threads at each page's foot (docs/specs/030-knowledgebase/page-comments.md), stored beside the tabs and
  // not in them: their comments, and who started each thread. Every row is this knowledgebase's.
  const pageThreads = await db
    .prepare(
      `SELECT tab, id, comments, created_by FROM page_threads
        WHERE ${mentionsAnySql('comments', '?1')} OR ${isAnySql('created_by', '?2')}`,
    )
    .bind(needles, idList)
    .all<{ tab: string; id: string; comments: string; created_by: string }>();
  const writes: D1PreparedStatement[] = [];
  for (const thread of pageThreads.results ?? []) {
    const named = anonymiseJsonText(thread.comments, ids);
    const reacted = anonymiseReactionsText(named.value, persons);
    const startedBy = ids.includes(thread.created_by) ? ANONYMISED_PERSON : thread.created_by;
    if (named.changed || reacted.changed || startedBy !== thread.created_by) {
      writes.push(
        db
          .prepare('UPDATE page_threads SET comments = ?, created_by = ? WHERE tab = ? AND id = ?')
          .bind(reacted.value, startedBy, thread.tab, thread.id),
      );
    }
  }
  for (const tab of tabs.results ?? []) {
    // Their ids where the tab names them, then the reactions they left on its comments.
    const named = anonymiseJsonText(tab.data, ids);
    const reacted = anonymiseReactionsText(named.value, persons);
    const { value } = reacted;
    if (named.changed || reacted.changed) {
      writes.push(
        db
          .prepare('UPDATE tabs SET data = ?, rev = ?, updated_at = ? WHERE id = ? AND rev = ?')
          .bind(value, tab.rev + 1, now, tab.id, tab.rev),
      );
    }
  }
  writes.push(
    db
      .prepare(
        `UPDATE tab_versions SET author_id = ?1, author_name = ?2 WHERE ${isAnySql('author_id', '?3')}`,
      )
      .bind(ANONYMISED_PERSON, ANONYMISED_NAME, idList),
    db
      .prepare(
        `UPDATE agent_changesets SET author_id = ?1, author_name = ?2
          WHERE document_id = ?3 AND ${isAnySql('author_id', '?4')}`,
      )
      .bind(ANONYMISED_PERSON, ANONYMISED_NAME, documentId, idList),
    db
      .prepare(`UPDATE document SET owner_id = ?1 WHERE id = ?2 AND ${isAnySql('owner_id', '?3')}`)
      .bind(ANONYMISED_PERSON, documentId, idList),
    // Their once-only email claims (notify-claims.ts) name them as the sender: the app drops what it keeps for them.
    db.prepare(`DELETE FROM notify_claims WHERE ${isAnySql('sender')}`).bind(idList),
    // Their reactions on pages (docs/specs/030-knowledgebase/page-reactions.md): a tap, not content, so they go.
    db.prepare(`DELETE FROM page_reactions WHERE ${isAnySql('person')}`).bind(idList),
    // Their watches (docs/specs/030-knowledgebase/watching.md): nobody is left to tell.
    db.prepare(`DELETE FROM page_watchers WHERE ${isAnySql('person')}`).bind(idList),
    // Their I've Read This marks, and their place on any page's chosen list (required-reading.md "What it is").
    db.prepare(`DELETE FROM page_read_confirmations WHERE ${isAnySql('person')}`).bind(idList),
    db
      .prepare(
        `UPDATE page_required_reading SET
           people = (SELECT json_group_array(value) FROM json_each(page_required_reading.people)
                      WHERE value NOT IN (SELECT value FROM json_each(?1)))
         WHERE EXISTS (SELECT 1 FROM json_each(page_required_reading.people) WHERE value IN (SELECT value FROM json_each(?1)))`,
      )
      .bind(idList),
    // And who they were in what changed on watched pages: their ids and their names leave the updates.
    db
      .prepare(
        `UPDATE watch_updates SET
           actor_ids = (SELECT json_group_array(value) FROM json_each(watch_updates.actor_ids)
                         WHERE value NOT IN (SELECT value FROM json_each(?1))),
           actors = (SELECT json_group_array(json(value)) FROM json_each(watch_updates.actors)
                      WHERE json_extract(value, '$.id') NOT IN (SELECT value FROM json_each(?1)))
         WHERE EXISTS (SELECT 1 FROM json_each(watch_updates.actor_ids) WHERE value IN (SELECT value FROM json_each(?1)))`,
      )
      .bind(idList),
    // Who made and last changed each page (page-authors.ts) and everyone who wrote it (page-editors.ts): the stamp
    // stays, naming the anonymised person. A published page that shows them as a writer is drawn again first, so the
    // public site drops their name at its next read (published-snapshot.ts nameWriters). Their ids and an id they had
    // as a guest can land on one page's row: OR REPLACE keeps one.
    db
      .prepare(
        `INSERT OR IGNORE INTO published_dirty (tab)
           SELECT DISTINCT e.tab FROM page_editors e JOIN published_pages p ON p.tab = e.tab
            WHERE ${isAnySql('e.by', '?1')}`,
      )
      .bind(idList),
    db
      .prepare(
        `UPDATE OR REPLACE page_editors SET who = CASE WHEN kind = 'ai' THEN who ELSE ?1 END, by = ?1
          WHERE ${isAnySql('by', '?2')}`,
      )
      .bind(ANONYMISED_PERSON, idList),
    db
      .prepare(
        `UPDATE page_authors SET
           created_by = CASE WHEN ${isAnySql('created_by', '?2')} THEN ?1 ELSE created_by END,
           updated_by = CASE WHEN ${isAnySql('updated_by', '?2')} THEN ?1 ELSE updated_by END
         WHERE ${isAnySql('created_by', '?2')} OR ${isAnySql('updated_by', '?2')}`,
      )
      .bind(ANONYMISED_PERSON, idList),
    // A page's approval as Home's Waiting for Your Approval reads it (page-approvals.ts), which mirrors the field in
    // the tab rewritten above.
    db
      .prepare(
        `UPDATE page_approvals SET
           requested_by = CASE WHEN ${isAnySql('requested_by', '?2')} THEN ?1 ELSE requested_by END,
           decided_by = CASE WHEN ${isAnySql('decided_by', '?2')} THEN ?1 ELSE decided_by END
         WHERE ${isAnySql('requested_by', '?2')} OR ${isAnySql('decided_by', '?2')}`,
      )
      .bind(ANONYMISED_PERSON, idList),
    // Who put a page in the Trash, by id and by name (page-trash.ts).
    db
      .prepare(
        `UPDATE page_trash SET trashed_by = ?1, trashed_by_name = ?2 WHERE ${isAnySql('trashed_by', '?3')}`,
      )
      .bind(ANONYMISED_PERSON, ANONYMISED_NAME, idList),
    // Who made a page Required Reading (page-reading.ts); the chosen list was cleared of them above.
    db
      .prepare(`UPDATE page_required_reading SET set_by = ?1 WHERE ${isAnySql('set_by', '?2')}`)
      .bind(ANONYMISED_PERSON, idList),
    // Who published the site (published-snapshot.ts); never shown on it.
    db
      .prepare(
        `UPDATE published_site SET published_by = ?1 WHERE ${isAnySql('published_by', '?2')}`,
      )
      .bind(ANONYMISED_PERSON, idList),
    // The emails' marks kept by person (email-marks.ts): their Review Due day, their watch digest and reach checks,
    // and each Required Reading reminder (`<page> <person>`). Nobody is left to email.
    db
      .prepare(
        `DELETE FROM knowledge_email_marks
          WHERE (kind IN ('review-owner', 'watch-digest', 'watch-reach') AND ${isAnySql('key', '?1')})
             OR (kind = 'reading-remind'
                 AND EXISTS (SELECT 1 FROM json_each(?1) j
                              WHERE substr(knowledge_email_marks.key, -length(j.value) - 1) = ' ' || j.value))`,
      )
      .bind(idList),
  );
  const results = await db.batch(writes);
  const versionWrites: D1PreparedStatement[] = [];
  // The versions each tab keeps (docs/specs/006-document/version-history.md) hold the same comments and assignments.
  // Read after the tabs are rewritten: a tab rewrite after a pause keeps the tab as it stood (the idle trigger), so
  // that copy is anonymised here too.
  const versions = await db
    .prepare(`SELECT id, data FROM tab_versions WHERE ${mentionsAnySql('data')}`)
    .bind(needles)
    .all<{ id: string; data: string }>();
  for (const version of versions.results ?? []) {
    const named = anonymiseJsonText(version.data, ids);
    const reacted = anonymiseReactionsText(named.value, persons);
    const { value } = reacted;
    if (named.changed || reacted.changed) {
      versionWrites.push(
        db
          .prepare('UPDATE tab_versions SET data = ?, bytes = ? WHERE id = ?')
          .bind(value, new TextEncoder().encode(value).length, version.id),
      );
    }
  }
  const versionResults = versionWrites.length > 0 ? await db.batch(versionWrites) : [];
  // The snapshots they took here, the document's own and its named versions alike (liveworkspace/docs/specs/
  // 014-snapshots "When an account closes", Work Tracker 1310): the author only.
  const authors = await clearSnapshotAuthors(db, ids, {
    id: ANONYMISED_PERSON,
    name: ANONYMISED_NAME,
  });
  // The named versions' bodies (VH24), last: `tab_versions` is done whatever happens here. A document snapshot's
  // body is the owner's file, and stays.
  const named = await anonymiseNamedVersions(env, {
    needles,
    mentionsSql: mentionsAnySql('c.data'),
    rewrite: (text) => {
      const named = anonymiseJsonText(text, ids);
      const reacted = anonymiseReactionsText(named.value, persons);
      return named.changed || reacted.changed ? reacted.value : null;
    },
  });
  return (
    [...results, ...versionResults].reduce((sum, r) => sum + (r.meta.changes ?? 0), 0) +
    authors +
    named
  );
}
