// Which pictures a plan's cards hold, told to liveworkspace's media service (docs/specs/026-plan/items.md "Images in
// use"; liveworkspace/docs/specs/006-media/media.md "References"), so its daily sweep never takes a picture in use and
// can take one no card holds any more. The set is every picture in a card's Attachments, and every Image field value
// (one id, or each id of a Several Images field's list) the plan holds a grant for (image-grants.ts).
//
// The plan's triggers (IMAGE_REFS_SCHEMA) queue one `images` key in the outbox on a card write that could change the
// set: a card made, changed or deleted while the plan holds a grant or the card holds attachments. The outbox's drain
// (plan-outbox.ts) works the set out and sends it only when it differs from the last one sent (`media_refs`), so a
// busy board costs one read a minute at most and a send only when its pictures change.

import { MEDIA_REFS_SYNC_MAX } from '@liveworkspace/media';
import {
  candidateImageFinder,
  createSnapshotImageReaders,
} from '@liveworkspace/api-kit/snapshot-image-refs';
import { mediaClient } from '../media';
import type { PlanEnv } from '../types';

// The outbox kind, beside the index's (tab, summary, edit).
export const IMAGES_OUTBOX_KIND = 'images';

// Its own schema step (plan-schema.ts V11). Every statement is IF NOT EXISTS, so it runs again harmlessly. Its last
// statement queues a report for a plan that already holds a grant (Image fields uploaded before this step), so their
// pictures are counted on the plan's first wake.
//
// The trigger's LIKE is a prefilter on the JSON text (a description naming "attachments" queues a drain that finds
// nothing new); the grant check is a key lookup.
export const IMAGE_REFS_SCHEMA = `
CREATE TABLE IF NOT EXISTS media_refs (
  plan_id TEXT NOT NULL PRIMARY KEY,
  images  TEXT NOT NULL
);
CREATE TRIGGER IF NOT EXISTS outbox_images_insert AFTER INSERT ON items
WHEN NEW.fields LIKE '%"attachments"%'
  OR EXISTS (SELECT 1 FROM card_image_grants WHERE plan_id = NEW.plan_id)
BEGIN
  DELETE FROM outbox WHERE plan_id = NEW.plan_id AND kind = 'images' AND key = '';
  INSERT INTO outbox (plan_id, kind, key) VALUES (NEW.plan_id, 'images', '');
END;
CREATE TRIGGER IF NOT EXISTS outbox_images_update AFTER UPDATE OF fields ON items
WHEN NEW.fields LIKE '%"attachments"%' OR OLD.fields LIKE '%"attachments"%'
  OR EXISTS (SELECT 1 FROM card_image_grants WHERE plan_id = NEW.plan_id)
BEGIN
  DELETE FROM outbox WHERE plan_id = NEW.plan_id AND kind = 'images' AND key = '';
  INSERT INTO outbox (plan_id, kind, key) VALUES (NEW.plan_id, 'images', '');
END;
CREATE TRIGGER IF NOT EXISTS outbox_images_delete AFTER DELETE ON items
WHEN OLD.fields LIKE '%"attachments"%'
  OR EXISTS (SELECT 1 FROM card_image_grants WHERE plan_id = OLD.plan_id)
BEGIN
  DELETE FROM outbox WHERE plan_id = OLD.plan_id AND kind = 'images' AND key = '';
  INSERT INTO outbox (plan_id, kind, key) VALUES (OLD.plan_id, 'images', '');
END;
INSERT OR IGNORE INTO outbox (plan_id, kind, key)
  SELECT plan_id, 'images', '' FROM card_image_grants LIMIT 1;
`;

// A Form tab's pictures (docs/specs/030-forms/forms.md "Cover", "Content blocks"): its cover's and each picture
// block's `imageId`, in the tab's stored JSON. Its own schema step (plan-schema.ts V38): a tab whose data names a
// picture, before or after a write, queues the plan's `images` key, as a card write does, and so does a tab leaving
// the plan. `instr` is a prefilter on the JSON text; the drain reads the ids themselves.
export const FORM_IMAGE_REFS_SCHEMA = `
CREATE TRIGGER IF NOT EXISTS outbox_images_tab_update AFTER UPDATE OF data ON tabs
WHEN instr(NEW.data, '"imageId"') > 0 OR instr(OLD.data, '"imageId"') > 0
BEGIN
  DELETE FROM outbox WHERE (plan_id, kind, key) IN (SELECT plan_id, 'images', '' FROM plan_tabs WHERE tab_id = NEW.id);
  INSERT INTO outbox (plan_id, kind, key) SELECT plan_id, 'images', '' FROM plan_tabs WHERE tab_id = NEW.id;
END;
CREATE TRIGGER IF NOT EXISTS outbox_images_tab_insert AFTER INSERT ON plan_tabs
WHEN EXISTS (SELECT 1 FROM tabs WHERE id = NEW.tab_id AND instr(data, '"imageId"') > 0)
BEGIN
  DELETE FROM outbox WHERE plan_id = NEW.plan_id AND kind = 'images' AND key = '';
  INSERT INTO outbox (plan_id, kind, key) VALUES (NEW.plan_id, 'images', '');
END;
CREATE TRIGGER IF NOT EXISTS outbox_images_tab_delete AFTER DELETE ON plan_tabs
WHEN EXISTS (SELECT 1 FROM card_image_grants WHERE plan_id = OLD.plan_id)
BEGIN
  DELETE FROM outbox WHERE plan_id = OLD.plan_id AND kind = 'images' AND key = '';
  INSERT INTO outbox (plan_id, kind, key) VALUES (OLD.plan_id, 'images', '');
END;
`;

// The query: ?1 the plan; `scoped` keeps it to the cards ?2 names (a JSON list of item ids), as a tab-scoped copy
// takes them (image-grants.ts copiedImageGrants).
export function placedImagesSql(scoped: boolean): string {
  const cards = scoped ? 'AND items.id IN (SELECT value FROM json_each(?2))' : '';
  return `SELECT id FROM (
       SELECT json_extract(a.value, '$.id') AS id
         FROM items, json_each(items.fields, '$.attachments') AS a
        WHERE items.plan_id = ?1 ${cards} AND items.fields LIKE '%"attachments"%'
       UNION
       SELECT f.value AS id
         FROM items, json_each(items.fields) AS f
        WHERE items.plan_id = ?1 ${cards}
          AND EXISTS (SELECT 1 FROM card_image_grants WHERE plan_id = ?1)
          AND f.type = 'text'
          AND f.value IN (SELECT image_id FROM card_image_grants WHERE plan_id = ?1)
       UNION
       SELECT v.value AS id
         FROM items, json_each(items.fields) AS f,
              json_each(CASE WHEN f.type = 'array' THEN f.value ELSE '[]' END) AS v
        WHERE items.plan_id = ?1 ${cards}
          AND EXISTS (SELECT 1 FROM card_image_grants WHERE plan_id = ?1)
          AND f.type = 'array'
          AND v.type = 'text'
          AND v.value IN (SELECT image_id FROM card_image_grants WHERE plan_id = ?1)
       ${scoped ? '' : FORM_IMAGES_UNION}
     ) WHERE typeof(id) = 'text' ORDER BY id`;
}

// Every Form tab's pictures the plan holds a grant for (its cover's and picture blocks' `imageId`): a scoped copy
// takes cards only, so the union is the whole plan's.
const FORM_IMAGES_UNION = `UNION
       SELECT j.value AS id
         FROM plan_tabs, tabs, json_tree(tabs.data) AS j
        WHERE plan_tabs.plan_id = ?1 AND tabs.id = plan_tabs.tab_id
          AND instr(tabs.data, '"imageId"') > 0
          AND j.key = 'imageId' AND j.type = 'text'
          AND j.value IN (SELECT image_id FROM card_image_grants WHERE plan_id = ?1)`;

// Every card of the plan: what the media report reads.
export const PLACED_IMAGES_SQL = placedImagesSql(false);

// The pictures the plan's cards hold now, sorted: each Attachments entry's id (only cards whose JSON names the field
// are parsed), and each text field value, or text inside a list field's value (a Several Images field's ids), the
// plan holds a grant for (read only when it holds any).
export async function placedImageIds(env: PlanEnv, planId: string): Promise<string[]> {
  const rows = await env.PLAN_DB.prepare(PLACED_IMAGES_SQL).bind(planId).all<{ id: string }>();
  return rows.results.map((r) => r.id);
}

// The pictures the plan's kept snapshots name (docs/specs/013-workspace/snapshots.md "Pictures it holds";
// liveworkspace/docs/specs/014-snapshots/snapshots.md "Pictures a snapshot holds", blueprint SN43). A plan file names
// a picture as a bare id (an Attachments entry's, an Image field's value, a Form picture's), so only the ids the plan
// could hold count: those it holds a grant for, and those it last reported. Read once per snapshot, by the push.
export const { scanSnapshotImages, keptSnapshotImageIds } = createSnapshotImageReaders(
  (env: PlanEnv) => env.PLAN_DB,
  async (env, planId) => {
    const rows = await env.PLAN_DB.prepare(
      `SELECT image_id AS id FROM card_image_grants WHERE plan_id = ?1
       UNION
       SELECT j.value FROM media_refs m, json_each(m.images) j
        WHERE m.plan_id = ?1 AND substr(m.images, 1, 1) = '[' AND j.type = 'text'`,
    )
      .bind(planId)
      .all<{ id: string }>();
    return candidateImageFinder(rows.results.map((r) => r.id));
  },
);

async function lastSent(env: PlanEnv, planId: string): Promise<string | null> {
  const row = await env.PLAN_DB.prepare('SELECT images FROM media_refs WHERE plan_id = ?')
    .bind(planId)
    .first<{ images: string }>();
  return row?.images ?? null;
}

// Report the plan's set when it changed since the last report. Answers whether it sent one. Without the media
// service there is nobody to tell (the key is done). Throws when the service refuses, so the drain keeps the key and
// retries.
export async function pushImageRefs(env: PlanEnv, planId: string): Promise<boolean> {
  const media = mediaClient(env);
  if (!media) return false;
  const placed = await placedImageIds(env, planId);
  // The pictures the kept snapshots name count too, after the cards' own, so a revert never meets a swept picture.
  // Scanned before the set is stored, so a picture the last report named is still a candidate.
  await scanSnapshotImages(env, planId);
  const images = [...new Set([...placed, ...(await keptSnapshotImageIds(env, planId))])].sort();
  const set = JSON.stringify(images);
  const before = await lastSent(env, planId);
  // Never sent and nothing to say: a plan that never held a picture tells the service nothing.
  if (set === (before ?? '[]')) return false;
  if (images.length > MEDIA_REFS_SYNC_MAX) {
    // Past what one sync carries for a plan. Sending part of the set would drop the rest's references, so it
    // sends nothing: the service keeps what it last had for the plan, and each upload's own claim, and the sweep
    // takes nothing of this plan's until it is back under the cap.
    console.error('[media] a plan holds more pictures than one sync carries; not reported', {
      planId,
      images: images.length,
    });
    return false;
  }
  // Never `complete`: plans report one by one as they wake, so liveplanner never knows it has sent every plan. Each
  // picture is claimed for its plan at upload instead, so a plan that has not reported keeps all of its pictures
  // (liveworkspace/docs/specs/006-media/media.md "References").
  const sent = await media.syncRefs({ documents: [{ document: planId, images }] });
  if (!sent.ok) throw new Error(`media refs sync failed: ${sent.status}`);
  await env.PLAN_DB.prepare(
    `INSERT INTO media_refs (plan_id, images) VALUES (?, ?)
       ON CONFLICT (plan_id) DO UPDATE SET images = excluded.images`,
  )
    .bind(planId, set)
    .run();
  return true;
}

// A purged plan holds nothing: the service is told so, when it was ever told the plan held something, or a copy's
// first report was still owed (copy-image-claims.ts UNCONFIRMED_REFS). `images` is what was last sent (read before
// the purge drops the table). `claims` are the copies it vouched for whose notes were not sent yet: they go with it, so
// a copy keeps its pictures after its source is gone. Without the service there is nobody to tell.
export async function forgetImageRefs(
  env: Pick<PlanEnv, 'MEDIA_KEY' | 'MEDIA_URL'>,
  planId: string,
  images: string | null,
  claims: readonly { document: string; images: string[] }[] = [],
): Promise<void> {
  const media = mediaClient(env);
  const told = images !== null && images !== '[]';
  if (!media || (!told && claims.length === 0)) return;
  const sent = await media.syncRefs({
    documents: told ? [{ document: planId, images: [] }] : [],
    ...(claims.length > 0 ? { pending: claims.slice(0, MEDIA_REFS_SYNC_MAX - 1) } : {}),
  });
  if (!sent.ok) throw new Error(`media refs sync failed: ${sent.status}`);
}
