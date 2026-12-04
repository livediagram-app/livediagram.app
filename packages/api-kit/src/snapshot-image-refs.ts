// The pictures an item's kept snapshots name (liveworkspace/docs/specs/014-snapshots/snapshots.md "Pictures a snapshot
// holds"; blueprint SN41 to SN43). The media service sweeps a picture once no document reports it, so every app
// reports the pictures its item places AND those its kept snapshots name: a revert then never brings back a picture
// the sweep took. A snapshot's pictures stop counting when the snapshot goes (pushed out by a newer one, deleted,
// dropped for its age), and the item's next push lets the sweep have them.
//
// `snapshot_images` holds, per snapshot of the item's own, the ids it names (a JSON array, `[]` for none). It is
// filled lazily by the push, never on the take: a take writes the file without reading it. A snapshot's text never
// changes which pictures it names (a closed account's rewrite changes people, not image ids), so a row, once written,
// stands until its snapshot goes, and the delete triggers take it with the snapshot and key the outbox's `images`
// push when it named any picture. The tables are @liveworkspace/snapshots' (`SNAPSHOT_SCHEMA`, which each app's step
// runs first). A scoped save point (livedocuments' and liveknowledge's named versions, `tab:<id>`) is never scanned
// here: version-image-refs.ts counts those.

import { imageRefIdsFromText } from './image-refs';

/** Chunks read per query while scanning a snapshot: each is at most 1.8 MB, so a read holds at most about 14 MB. */
export const SNAPSHOT_SCAN_CHUNKS = 8;

/** Characters of a chunk's end searched again with the next chunk, so an id a chunk boundary cuts is found. Far more
 *  than an `"imageId":"<id>"` pair or an id token (ids are at most 200 characters). */
export const SNAPSHOT_SCAN_OVERLAP = 512;

/** The outbox a product's item keeps, as @liveworkspace/index-app names it (`{ table, itemColumn }`), and the kind of its
 *  key for the media push (`images`, or livedesign's `media`). */
export type SnapshotImageOutbox = { table: string; itemColumn: string; kind?: string };

/** The table holding the room's item row and its id column (`document`/`id`, `plan`/`id`, `design`/`id`). */
export type SnapshotImageItem = { table: string; key: string };

/** How an app finds the pictures in its file's text: `find` adds the ids `text` names to `into`. */
export type SnapshotImageFinder = { find: (text: string, into: Set<string>) => void };

/** The element apps' finder: every id under an `"imageId"` key, element, page background or cover alike. Over-counting
 *  keeps a picture; under-counting loses one. */
export const ELEMENT_IMAGE_FINDER: SnapshotImageFinder = {
  find: (text, into) => {
    if (!text.includes('"imageId"')) return;
    for (const id of imageRefIdsFromText(text)) into.add(id);
  },
};

const ID_TOKEN = /[A-Za-z0-9_-]+/g;

/** A finder for an app whose file names pictures as bare ids (liveplanner's cards): each token of id characters that
 *  is one of `candidates` counts. Null when there is no candidate: nothing can be a picture, so nothing is read. */
export function candidateImageFinder(candidates: Iterable<string>): SnapshotImageFinder | null {
  const known = new Set(candidates);
  if (known.size === 0) return null;
  return {
    find: (text, into) => {
      for (const match of text.matchAll(ID_TOKEN)) {
        if (known.has(match[0])) into.add(match[0]);
      }
    },
  };
}

/** The table that records the pictures each snapshot names for the media service. */
export const SNAPSHOT_IMAGES_TABLE = 'snapshot_images';

/** A record table of what each snapshot of the item's own names, and the trigger that takes a row with its snapshot:
 *  `snapshot_images` for gallery pictures, or another store's (livedesign's `snapshot_photo_blobs`). Idempotent. Run
 *  it after `SNAPSHOT_SCHEMA`. `table` is the code's own constant, never input. */
export function snapshotRecordSchema(table: string): string {
  return `
CREATE TABLE IF NOT EXISTS ${table} (
  snapshot_id TEXT NOT NULL PRIMARY KEY,
  item_id     TEXT NOT NULL,
  image_ids   TEXT NOT NULL
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS ${table}_by_item ON ${table} (item_id);

CREATE TRIGGER IF NOT EXISTS ${table}_gone AFTER DELETE ON snapshots
BEGIN
  DELETE FROM ${table} WHERE snapshot_id = OLD.id;
END;
`;
}

/** Schema step: the table, the triggers that keep it in step with the snapshots, and one push keyed for an item that
 *  already holds a snapshot, so what older snapshots name is reported on the room's first wake. Idempotent. Run it
 *  after `SNAPSHOT_SCHEMA`. */
export function snapshotImagesSchema(outbox: SnapshotImageOutbox, item: SnapshotImageItem): string {
  const kind = outbox.kind ?? 'images';
  const key = (itemExpr: string) => `
  DELETE FROM ${outbox.table} WHERE ${outbox.itemColumn} = ${itemExpr} AND kind = '${kind}' AND key = '';
  INSERT INTO ${outbox.table} (${outbox.itemColumn}, kind, key) VALUES (${itemExpr}, '${kind}', '');`;
  return `${snapshotRecordSchema(SNAPSHOT_IMAGES_TABLE)}
CREATE TRIGGER IF NOT EXISTS outbox_snapshot_images_gone AFTER DELETE ON snapshot_images
  WHEN OLD.image_ids <> '[]'
BEGIN${key('OLD.item_id')}
END;

INSERT OR IGNORE INTO ${outbox.table} (${outbox.itemColumn}, kind, key)
  SELECT i.${item.key}, '${kind}', '' FROM ${item.table} i
   WHERE EXISTS (SELECT 1 FROM snapshots s WHERE s.item_id = i.${item.key});
`;
}

type ChunkRow = { seq: number; data: string };

export function createSnapshotImageReaders<E>(
  db: (env: E) => D1Database,
  /** The app's finder for this item, or null when nothing in it can be a picture (no read at all). */
  finderOf: (
    env: E,
    itemId: string,
  ) => Promise<SnapshotImageFinder | null> | SnapshotImageFinder | null,
  /** The record table (`snapshotRecordSchema`); the gallery pictures' by default. */
  table: string = SNAPSHOT_IMAGES_TABLE,
) {
  // A scan row only while its snapshot still stands: one deleted between the read and the write leaves none.
  const record = (env: E, snapshotId: string, itemId: string, ids: string) =>
    db(env)
      .prepare(
        `INSERT OR IGNORE INTO ${table} (snapshot_id, item_id, image_ids)
           SELECT ?1, ?2, ?3 WHERE EXISTS (SELECT 1 FROM snapshots WHERE id = ?1)`,
      )
      .bind(snapshotId, itemId, ids);

  const UNSCANNED = `FROM snapshots s
     WHERE s.item_id = ?1
       AND NOT EXISTS (SELECT 1 FROM ${table} k WHERE k.snapshot_id = s.id)`;

  // Every picture one snapshot names, its chunks read a few at a time with the previous chunk's end before each.
  async function namedBy(
    env: E,
    snapshotId: string,
    finder: SnapshotImageFinder,
  ): Promise<string[]> {
    const found = new Set<string>();
    let tail = '';
    let from = 0;
    for (;;) {
      const { results } = await db(env)
        .prepare(
          `SELECT seq, data FROM snapshot_chunks WHERE snapshot_id = ?1 AND seq >= ?2
            ORDER BY seq LIMIT ${SNAPSHOT_SCAN_CHUNKS}`,
        )
        .bind(snapshotId, from)
        .all<ChunkRow>();
      for (const row of results) {
        finder.find(tail + row.data, found);
        tail = row.data.slice(-SNAPSHOT_SCAN_OVERLAP);
        from = row.seq + 1;
      }
      if (results.length < SNAPSHOT_SCAN_CHUNKS) return [...found].sort();
    }
  }

  async function scanSnapshotImages(env: E, itemId: string): Promise<number> {
    // The usual push: every snapshot scanned already. Asked by id alone, so no chunk is read.
    const { results: todo } = await db(env)
      .prepare(`SELECT s.id ${UNSCANNED} ORDER BY s.created_at`)
      .bind(itemId)
      .all<{ id: string }>();
    if (todo.length === 0) return 0;
    const finder = await finderOf(env, itemId);
    if (finder === null) {
      await db(env).batch(todo.map((s) => record(env, s.id, itemId, '[]')));
      return todo.length;
    }
    let scanned = 0;
    for (const { id } of todo) {
      const ids = await namedBy(env, id, finder);
      await record(env, id, itemId, JSON.stringify(ids)).run();
      scanned += 1;
    }
    return scanned;
  }

  return {
    /** Records the pictures of every snapshot of the item not yet scanned. Answers how many it scanned. */
    scanSnapshotImages,
    /** Every picture the item's scanned snapshots name, each once, sorted. */
    keptSnapshotImageIds: async (env: E, itemId: string): Promise<string[]> => {
      const { results } = await db(env)
        .prepare(
          `SELECT DISTINCT j.value AS image_id
             FROM ${table} k, json_each(k.image_ids) j
            WHERE k.item_id = ?1 AND k.image_ids <> '[]'
            ORDER BY j.value`,
        )
        .bind(itemId)
        .all<{ image_id: string }>();
      return results.map((r) => r.image_id);
    },
  };
}

/** Of `ids`, those any of `held` names (the item's kept snapshots' pictures, and an app's kept versions'), in `ids`'
 *  order: the pictures the "Unused after a delete" offer must keep (liveworkspace/docs/specs/006-media/media.md),
 *  since the editor that asks reads only the live tabs. */
export function retainedImageIdsAmong(
  ids: readonly string[],
  ...held: readonly (readonly string[])[]
): string[] {
  const kept = new Set(held.flat());
  return ids.filter((id) => kept.has(id));
}
