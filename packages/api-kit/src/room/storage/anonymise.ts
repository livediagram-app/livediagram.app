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
// The rewrite rules are @liveworkspace/index-app's (anonymise.ts) and the snapshots' @liveworkspace/snapshots', which
// sit above api-kit: each product passes their functions as `kit`.

import { reactionPersonFor } from '../../collab-key';

type Anonymised = { value: string; changed: boolean };

/** @liveworkspace/index-app's anonymise functions, and @liveworkspace/snapshots/server's clearSnapshotAuthors. */
export type AnonymiseKit = {
  ANONYMISED_PERSON: string;
  ANONYMISED_NAME: string;
  closedPersonIds(personId: string, guestIds?: readonly string[]): string[];
  anonymiseJsonText(text: string, personIds: string | readonly string[]): Anonymised;
  anonymiseReactionsText(text: string, persons: readonly string[]): Anonymised;
  isAnySql(column: string, param?: string): string;
  mentionsAnySql(column: string, param?: string): string;
  clearSnapshotAuthors(
    db: D1Database,
    personIds: readonly string[],
    as: { id: string; name: string },
  ): Promise<number>;
};

/** What a product's own rows are anonymised with. */
export type AnonymiseContext = {
  kit: AnonymiseKit;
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

/** Where a room keeps its item and tabs. */
export type AnonymiseShape = {
  // The item's table (`document`, `design`), its tab link table and the link's item column.
  itemTable: string;
  linkTable: string;
  itemColumn: string;
};

/** Runs over the room's storage; answers how many rows changed. `writes` adds the product's own statements to the one
 *  batch; `after` runs once the batch and the snapshots' authors are done, answering the rows it changed. */
export async function anonymiseRoom(opts: {
  db: D1Database;
  kit: AnonymiseKit;
  shape: AnonymiseShape;
  itemId: string;
  personId: string;
  guestIds?: readonly string[];
  writes?: (ctx: AnonymiseContext) => D1PreparedStatement[] | Promise<D1PreparedStatement[]>;
  after?: (ctx: AnonymiseContext) => Promise<number>;
}): Promise<number> {
  const { db, kit, shape, itemId } = opts;
  const now = Date.now();
  const ids = kit.closedPersonIds(opts.personId, opts.guestIds ?? []);
  const persons = await Promise.all(ids.map((id) => reactionPersonFor(id)));
  const ctx: AnonymiseContext = {
    kit,
    ids,
    persons,
    idList: JSON.stringify(ids),
    needles: JSON.stringify([...ids, ...persons]),
    now,
    rewrite: (text) => {
      // Their ids where the text names them, then the reactions they left on its comments.
      const named = kit.anonymiseJsonText(text, ids);
      const reacted = kit.anonymiseReactionsText(named.value, persons);
      return named.changed || reacted.changed ? reacted.value : null;
    },
  };
  const tabs = await db
    .prepare(
      `SELECT t.id, t.data, t.rev FROM tabs t JOIN ${shape.linkTable} lt ON lt.tab_id = t.id
        WHERE lt.${shape.itemColumn} = ?1 AND ${kit.mentionsAnySql('t.data', '?2')}`,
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
          WHERE ${shape.itemColumn} = ?3 AND ${kit.isAnySql('author_id', '?4')}`,
      )
      .bind(kit.ANONYMISED_PERSON, kit.ANONYMISED_NAME, itemId, ctx.idList),
    db
      .prepare(
        `UPDATE ${shape.itemTable} SET owner_id = ?1 WHERE id = ?2 AND ${kit.isAnySql('owner_id', '?3')}`,
      )
      .bind(kit.ANONYMISED_PERSON, itemId, ctx.idList),
    // Their once-only email claims (@liveworkspace/index-app notify-claims.ts) name them as the sender: the app drops
    // what it keeps for them.
    db.prepare(`DELETE FROM notify_claims WHERE ${kit.isAnySql('sender')}`).bind(ctx.idList),
    ...((await opts.writes?.(ctx)) ?? []),
  );
  const results = await db.batch(writes);
  // The snapshots they took here (liveworkspace/docs/specs/014-snapshots "When an account closes"): the author only;
  // the snapshot is the item's and stays.
  const snapshots = await kit.clearSnapshotAuthors(db, ids, {
    id: kit.ANONYMISED_PERSON,
    name: kit.ANONYMISED_NAME,
  });
  const after = opts.after ? await opts.after(ctx) : 0;
  return results.reduce((sum, r) => sum + (r.meta.changes ?? 0), 0) + snapshots + after;
}

/** Version History's authors (livedocuments' and liveknowledge's `tab_versions`), for the one batch. */
export const tabVersionAuthorsWrite = (
  db: D1Database,
  ctx: AnonymiseContext,
): D1PreparedStatement =>
  db
    .prepare(
      `UPDATE tab_versions SET author_id = ?1, author_name = ?2 WHERE ${ctx.kit.isAnySql('author_id', '?3')}`,
    )
    .bind(ctx.kit.ANONYMISED_PERSON, ctx.kit.ANONYMISED_NAME, ctx.idList);

/** The versions each tab keeps hold the same comments and assignments. Read after the tabs are rewritten: a tab
 *  rewrite after a pause keeps the tab as it stood, so that copy is anonymised here too. Answers the rows changed. */
export async function anonymiseTabVersions(db: D1Database, ctx: AnonymiseContext): Promise<number> {
  const versions = await db
    .prepare(`SELECT id, data FROM tab_versions WHERE ${ctx.kit.mentionsAnySql('data')}`)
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
