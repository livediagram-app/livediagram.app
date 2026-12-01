// The pictures a document's kept versions hold (each product with version history: docs/specs/006-document/
// version-history.md "Pictures a version holds", docs/specs/009-elements/images.md "Retention"). The media service
// sweeps a picture once no document reports it, so a document reports the pictures its tabs place AND those its
// retained versions hold: restoring a version then never brings back a picture the sweep took. A version's
// pictures stop counting when the version goes (pruned by its tier's bounds, its name removed and then pruned, its
// tab deleted), and the document's next push lets the sweep have them.
//
// `version_images` holds, per version, the ids its body places (a JSON array, `[]` for none). It is filled lazily
// by the push, never on the save path: the idle trigger keeps copying a body without parsing it. A version's body
// never changes which pictures it places (anonymising rewrites people, not image ids), so a row, once written,
// stands until its version goes, and the delete triggers take it with the version and key the outbox's `images`
// push when it held any picture. Named versions in the snapshots' store are read from their chunks, by the same
// tables @liveworkspace/snapshots writes.

import { imageRefIdsFromData, imageRefIdsFromText } from './image-refs';
import type { ImageRefLink } from './image-ref-index';

/** Versions read per query while scanning: each body is at most a tab's 2 MB, so a batch holds at most 16 MB. */
export const VERSION_SCAN_BATCH = 8;

/** The outbox a product's document keeps, as @liveworkspace/index-app names it (`{ table, itemColumn }`). */
export type VersionImageOutbox = { table: string; itemColumn: string };

/** Schema step: the table and the triggers that keep it in step with both version stores. Idempotent. */
export function versionImagesSchema(link: ImageRefLink, outbox: VersionImageOutbox): string {
  const keyed = (tab: string) => `
  DELETE FROM ${outbox.table} WHERE (${outbox.itemColumn}, kind, key) IN
    (SELECT ${link.item}, 'images', '' FROM ${link.table} WHERE tab_id = ${tab});
  INSERT INTO ${outbox.table} (${outbox.itemColumn}, kind, key)
    SELECT ${link.item}, 'images', '' FROM ${link.table} WHERE tab_id = ${tab};`;
  return `
CREATE TABLE IF NOT EXISTS version_images (
  version_id TEXT NOT NULL PRIMARY KEY,
  tab_id     TEXT NOT NULL,
  image_ids  TEXT NOT NULL
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS version_images_by_tab ON version_images (tab_id);

CREATE TRIGGER IF NOT EXISTS version_images_gone AFTER DELETE ON tab_versions
BEGIN
  DELETE FROM version_images WHERE version_id = OLD.id;
END;
CREATE TRIGGER IF NOT EXISTS version_images_named_gone AFTER DELETE ON tab_named_versions
BEGIN
  DELETE FROM version_images WHERE version_id = OLD.snapshot_id;
END;
CREATE TRIGGER IF NOT EXISTS outbox_version_images_gone AFTER DELETE ON version_images
  WHEN OLD.image_ids <> '[]'
BEGIN${keyed('OLD.tab_id')}
END;
`;
}

type ScanRow = { id: string; tab_id: string; data: string };
type ChunkRow = {
  id: string;
  tab_id: string;
  total: number | null;
  seq: number | null;
  data: string | null;
};

export function createVersionImageReaders<E>(db: (env: E) => D1Database, link: ImageRefLink) {
  const { table, item } = link;

  // A scan row only while its version still stands: a version pruned between the read and the write leaves none.
  const record = (
    env: E,
    store: 'tab_versions' | 'tab_named_versions',
    key: 'id' | 'snapshot_id',
  ) =>
    db(env).prepare(
      `INSERT OR IGNORE INTO version_images (version_id, tab_id, image_ids)
         SELECT ?1, ?2, ?3 WHERE EXISTS (SELECT 1 FROM ${store} WHERE ${key} = ?1)`,
    );

  async function scanAutomatic(env: E, itemId: string): Promise<number> {
    // The usual push: every version scanned already. Asked by id alone, so no body is read.
    const todo = await db(env)
      .prepare(
        `SELECT 1 AS todo
           FROM ${table} dt JOIN tab_versions v ON v.tab_id = dt.tab_id
          WHERE dt.${item} = ?1
            AND NOT EXISTS (SELECT 1 FROM version_images k WHERE k.version_id = v.id)
          LIMIT 1`,
      )
      .bind(itemId)
      .first<{ todo: number }>();
    if (todo === null) return 0;
    // A body with no "imageId" text places no picture: one statement records all of those, unread by JavaScript.
    // The CASE asks the scan rows first, so a body already scanned is never searched (the planner runs a plain AND's
    // correlated subquery last).
    const none = await db(env)
      .prepare(
        `INSERT OR IGNORE INTO version_images (version_id, tab_id, image_ids)
           SELECT v.id, v.tab_id, '[]'
             FROM ${table} dt JOIN tab_versions v ON v.tab_id = dt.tab_id
            WHERE dt.${item} = ?1
              AND CASE WHEN EXISTS (SELECT 1 FROM version_images k WHERE k.version_id = v.id) THEN 0
                       ELSE instr(v.data, '"imageId"') = 0 END`,
      )
      .bind(itemId)
      .run();
    let scanned = none.meta.changes ?? 0;
    for (;;) {
      const { results } = await db(env)
        .prepare(
          `SELECT v.id, v.tab_id, v.data
             FROM ${table} dt JOIN tab_versions v ON v.tab_id = dt.tab_id
            WHERE dt.${item} = ?1
              AND NOT EXISTS (SELECT 1 FROM version_images k WHERE k.version_id = v.id)
            LIMIT ${VERSION_SCAN_BATCH}`,
        )
        .bind(itemId)
        .all<ScanRow>();
      if (results.length === 0) return scanned;
      await db(env).batch(
        results.map((r) =>
          record(env, 'tab_versions', 'id').bind(
            r.id,
            r.tab_id,
            JSON.stringify(imageRefIdsFromData(r.data)),
          ),
        ),
      );
      scanned += results.length;
      // A version pruned between the read and the write records nothing, and is gone from the next read too.
      if (results.length < VERSION_SCAN_BATCH) return scanned;
    }
  }

  async function scanNamed(env: E, itemId: string): Promise<number> {
    let scanned = 0;
    for (;;) {
      // A batch of versions and every chunk of each, in one read. A version whose snapshot row or chunks are
      // missing still answers a row (LEFT JOINs), so it is recorded and never read again.
      const { results } = await db(env)
        .prepare(
          `SELECT n.snapshot_id AS id, n.tab_id, s.chunks AS total, c.seq, c.data
             FROM (SELECT n.snapshot_id, n.tab_id
                     FROM ${table} dt JOIN tab_named_versions n ON n.tab_id = dt.tab_id
                    WHERE dt.${item} = ?1
                      AND NOT EXISTS (SELECT 1 FROM version_images k WHERE k.version_id = n.snapshot_id)
                    LIMIT ${VERSION_SCAN_BATCH}) n
             LEFT JOIN snapshots s ON s.id = n.snapshot_id
             LEFT JOIN snapshot_chunks c ON c.snapshot_id = n.snapshot_id
            ORDER BY n.snapshot_id, c.seq`,
        )
        .bind(itemId)
        .all<ChunkRow>();
      if (results.length === 0) return scanned;
      const versions = new Map<string, { tabId: string; total: number | null; parts: string[] }>();
      for (const r of results) {
        const v = versions.get(r.id) ?? { tabId: r.tab_id, total: r.total, parts: [] };
        if (r.data !== null) v.parts.push(r.data);
        versions.set(r.id, v);
      }
      await db(env).batch(
        [...versions].map(([id, v]) => {
          const text = v.parts.join('');
          // A version missing chunks cannot be parsed whole: every id its text names counts (over-counting keeps a
          // picture; under-counting loses one).
          const ids =
            v.parts.length === v.total ? imageRefIdsFromData(text) : imageRefIdsFromText(text);
          return record(env, 'tab_named_versions', 'snapshot_id').bind(
            id,
            v.tabId,
            JSON.stringify(ids),
          );
        }),
      );
      scanned += versions.size;
      if (versions.size < VERSION_SCAN_BATCH) return scanned;
    }
  }

  return {
    /** Records the pictures of every version of the item not yet scanned. Answers how many it scanned. */
    scanVersionImages: async (env: E, itemId: string): Promise<number> =>
      (await scanAutomatic(env, itemId)) + (await scanNamed(env, itemId)),
    /** Every picture the item's scanned versions hold, each once, sorted. */
    keptVersionImageIds: async (env: E, itemId: string): Promise<string[]> => {
      const { results } = await db(env)
        .prepare(
          `SELECT DISTINCT j.value AS image_id
             FROM ${table} dt JOIN version_images k ON k.tab_id = dt.tab_id, json_each(k.image_ids) j
            WHERE dt.${item} = ? AND k.image_ids <> '[]'
            ORDER BY j.value`,
        )
        .bind(itemId)
        .all<{ image_id: string }>();
      return results.map((r) => r.image_id);
    },
  };
}
