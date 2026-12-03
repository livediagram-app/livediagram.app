// A closed account's name off an item that outlives them (liveworkspace/docs/specs/004-index/
// one-explorer-contracts.md "Closing an account"; liveworkspace/docs/specs/002-architecture/architecture.md "One room,
// five products"): the index tells the app which items name them, and each item's room runs this over what it
// stores: the comments and assignments in each tab, the changesets they wrote, the email claims they sent, the item's
// owner when it was their team item, and the snapshots they took. Only rows that mention them are read and
// rewritten, in one batch; running it again changes nothing. A product adds the rows only it keeps.
//
// The person is every id they had: the account's and the guests merged into it, so what they left as a guest reads
// Deleted account as theirs does. Their comment reactions are found by the reaction person the room stamps on each.
//
// The rewrite rules are @liveworkspace/index-app's (anonymise.ts). The snapshots' author clear is
// @liveworkspace/snapshots', which sits above index-app: each product passes it as `clearSnapshotAuthors`.

import { reactionPersonFor } from '@liveworkspace/api-kit/collab-key';
import {
  ANONYMISED_NAME,
  ANONYMISED_PERSON,
  anonymiseJsonText,
  anonymiseReactionsText,
  closedPersonIds,
  isAnySql,
  mentionsAnySql,
} from '../../anonymise';
import { roomTables } from './outbox';

/** @liveworkspace/snapshots/server's clearSnapshotAuthors. */
export type ClearSnapshotAuthors = (
  db: D1Database,
  personIds: readonly string[],
  as: { id: string; name: string },
) => Promise<number>;

/** What a product's own rows are anonymised with. */
export type AnonymiseContext = {
  // Every id they had, and its reaction person.
  ids: string[];
  persons: string[];
  // `ids` as one JSON parameter, and `ids` with `persons` (each list bound as one parameter: `instr` over it, never a
  // bound LIKE, which Durable Object SQLite refuses over 50 bytes).
  idList: string;
  needles: string;
  now: number;
  // A JSON text with their ids and reactions taken out; null when it names neither.
  rewrite: (text: string) => string | null;
};

/** Runs over the room's storage (its tables named by `item`, `document` by default, roomTables); answers how many
 *  rows changed. `writes` adds the product's own statements to the one batch. A room with Version History
 *  (`tab_versions`) passes `versions`: the versions' authors join the batch, their bodies are rewritten after it, then
 *  `versions` runs for the rest it keeps of them (the named versions), answering the rows it changed. */
export async function anonymiseRoom(opts: {
  db: D1Database;
  clearSnapshotAuthors: ClearSnapshotAuthors;
  item?: string;
  itemId: string;
  personId: string;
  guestIds?: readonly string[];
  writes?: (ctx: AnonymiseContext) => D1PreparedStatement[] | Promise<D1PreparedStatement[]>;
  versions?: (ctx: AnonymiseContext) => Promise<number>;
}): Promise<number> {
  const { db, itemId } = opts;
  const shape = roomTables(opts.item);
  const now = Date.now();
  const ids = closedPersonIds(opts.personId, opts.guestIds ?? []);
  const persons = await Promise.all(ids.map((id) => reactionPersonFor(id)));
  const ctx: AnonymiseContext = {
    ids,
    persons,
    idList: JSON.stringify(ids),
    needles: JSON.stringify([...ids, ...persons]),
    now,
    rewrite: (text) => {
      // Their ids where the text names them, then the reactions they left on its comments.
      const named = anonymiseJsonText(text, ids);
      const reacted = anonymiseReactionsText(named.value, persons);
      return named.changed || reacted.changed ? reacted.value : null;
    },
  };
  const tabs = await db
    .prepare(
      `SELECT t.id, t.data, t.rev FROM tabs t JOIN ${shape.linkTable} lt ON lt.tab_id = t.id
        WHERE lt.${shape.itemColumn} = ?1 AND ${mentionsAnySql('t.data', '?2')}`,
    )
    .bind(itemId, ctx.needles)
    .all<{ id: string; data: string; rev: number }>();
  const writes: D1PreparedStatement[] = [];
  for (const tab of tabs.results ?? []) {
    const value = ctx.rewrite(tab.data);
    if (value !== null) {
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
        `UPDATE agent_changesets SET author_id = ?1, author_name = ?2
          WHERE ${shape.itemColumn} = ?3 AND ${isAnySql('author_id', '?4')}`,
      )
      .bind(ANONYMISED_PERSON, ANONYMISED_NAME, itemId, ctx.idList),
    db
      .prepare(
        `UPDATE ${shape.itemTable} SET owner_id = ?1 WHERE id = ?2 AND ${isAnySql('owner_id', '?3')}`,
      )
      .bind(ANONYMISED_PERSON, itemId, ctx.idList),
    // Their once-only email claims (@liveworkspace/index-app notify-claims.ts) name them as the sender: the app drops
    // what it keeps for them.
    db.prepare(`DELETE FROM notify_claims WHERE ${isAnySql('sender')}`).bind(ctx.idList),
    ...(opts.versions ? [tabVersionAuthorsWrite(db, ctx)] : []),
    ...((await opts.writes?.(ctx)) ?? []),
  );
  const results = await db.batch(writes);
  // The snapshots they took here (liveworkspace/docs/specs/014-snapshots "When an account closes"): the author only;
  // the snapshot is the item's and stays.
  const snapshots = await opts.clearSnapshotAuthors(db, ids, {
    id: ANONYMISED_PERSON,
    name: ANONYMISED_NAME,
  });
  // The versions' bodies, then the product's own versions, last: `tab_versions` is done whatever happens there.
  const after = opts.versions
    ? (await anonymiseTabVersions(db, ctx)) + (await opts.versions(ctx))
    : 0;
  return results.reduce((sum, r) => sum + (r.meta.changes ?? 0), 0) + snapshots + after;
}

/** Version History's authors (livedocuments' and liveknowledge's `tab_versions`), for the one batch. */
export const tabVersionAuthorsWrite = (
  db: D1Database,
  ctx: AnonymiseContext,
): D1PreparedStatement =>
  db
    .prepare(
      `UPDATE tab_versions SET author_id = ?1, author_name = ?2 WHERE ${isAnySql('author_id', '?3')}`,
    )
    .bind(ANONYMISED_PERSON, ANONYMISED_NAME, ctx.idList);

/** The versions each tab keeps hold the same comments and assignments. Read after the tabs are rewritten: a tab
 *  rewrite after a pause keeps the tab as it stood, so that copy is anonymised here too. Answers the rows changed. */
export async function anonymiseTabVersions(db: D1Database, ctx: AnonymiseContext): Promise<number> {
  const versions = await db
    .prepare(`SELECT id, data FROM tab_versions WHERE ${mentionsAnySql('data')}`)
    .bind(ctx.needles)
    .all<{ id: string; data: string }>();
  const writes: D1PreparedStatement[] = [];
  for (const version of versions.results ?? []) {
    const value = ctx.rewrite(version.data);
    if (value !== null) {
      writes.push(
        db
          .prepare('UPDATE tab_versions SET data = ?, bytes = ? WHERE id = ?')
          .bind(value, new TextEncoder().encode(value).length, version.id),
      );
    }
  }
  if (writes.length === 0) return 0;
  return (await db.batch(writes)).reduce((sum, r) => sum + (r.meta.changes ?? 0), 0);
}
