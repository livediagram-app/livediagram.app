// Purging (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Purging"): a permanent delete, emptying the
// Trash, or the daily sweep of items whose purge date has passed. The index rows go at once, in one batch with a
// tombstone each (the item's other rows cascade); then the app is asked to drop the content. A tombstone
// stays until the app confirms, and the daily run retries it.

import { EMPTY_ITEM_STALE_MS, type App } from '@liveworkspace/index-client';
import { PURGE_DUE_SQL, settleDue, stampPurgeDates, type DueRow } from './trash-retention';
import { callApp, eachLimited } from './app-calls';
import {
  APP_CALL_CONCURRENCY,
  EMPTY_SWEEP_MAX,
  SWEEP_ITEMS_MAX,
  TOMBSTONES_PER_RUN,
} from './config';
import { hostedPassStatements } from './connection-rows';
import { goneConnectionsStatement } from './connection-trash';
import { sendDriveSignals, touchItem, type DriveTouched } from './drive';
import type { Env } from './env';
import { deletedAuditStatement } from './team-audit';

type Purgeable = { id: string; app: App };

// Statements per D1 batch: two per item, two for the chunk's connected tabs' passes, one for the connections to them
// already out of their hosts, and one for the audit log.
const ITEMS_PER_BATCH = 50;

// Who deleted them for good, for the team audit log (team-audit.ts); the Trash's own sweep names no one.
type PurgeAudit = { actorId: string | null; detail?: Record<string, string> };

export async function purgeRows(
  env: Env,
  items: Purgeable[],
  now = Date.now(),
  audit?: PurgeAudit,
): Promise<void> {
  const db = env.INDEX_DB;
  for (let i = 0; i < items.length; i += ITEMS_PER_BATCH) {
    const chunk = items.slice(i, i + ITEMS_PER_BATCH);
    const ids = chunk.map((item) => item.id);
    await db.batch([
      // Passes the chunk's connected tabs made on other items go first; the connections cascade with the items.
      ...hostedPassStatements(db, JSON.stringify(ids)),
      // Connections to the chunk whose tab is out of its host (the Trash took it) go now; one still in a host waits,
      // its target null, for the sweep to take the tab out first (connection-trash.ts).
      goneConnectionsStatement(db, JSON.stringify(ids)),
      // A team item deleted by a person is in its team's audit log, read before its row goes.
      ...(audit ? [deletedAuditStatement(db, ids, audit.actorId, now, audit.detail)] : []),
      ...chunk.flatMap((item) => [
        db
          .prepare(
            `INSERT INTO purge_tombstones (item_id, app, created_at) VALUES (?, ?, ?)
             ON CONFLICT (item_id) DO NOTHING`,
          )
          .bind(item.id, item.app, now),
        db.prepare('DELETE FROM items WHERE id = ?').bind(item.id),
      ]),
    ]);
  }
}

type TombstoneRow = { item_id: string; app: App };

// The given items' drain, straight after their purge (in `waitUntil`): a failure is logged, and the tombstones
// wait for the daily sweep.
export const drainTombstonesSoon = (env: Env, ids: string[]): Promise<number> =>
  drainTombstones(env, { ids }).catch((err: unknown) => {
    console.error('[index] purge: tombstone drain failed', err);
    return 0;
  });

// Asks each app to drop the content of tombstoned items: the given ones, or the longest-waiting. Returns
// how many the apps confirmed.
export async function drainTombstones(
  env: Env,
  options: { ids?: string[]; limit?: number } = {},
  now = Date.now(),
): Promise<number> {
  const db = env.INDEX_DB;
  const limit = options.limit ?? TOMBSTONES_PER_RUN;
  const { results } = options.ids
    ? await db
        .prepare(
          'SELECT item_id, app FROM purge_tombstones WHERE item_id IN (SELECT value FROM json_each(?)) LIMIT ?',
        )
        .bind(JSON.stringify(options.ids), limit)
        .all<TombstoneRow>()
    : await db
        .prepare('SELECT item_id, app FROM purge_tombstones ORDER BY last_attempt_at ASC LIMIT ?')
        .bind(limit)
        .all<TombstoneRow>();
  if (results.length === 0) return 0;

  const done: string[] = [];
  const failed: { id: string; error: string }[] = [];
  await eachLimited(results, APP_CALL_CONCURRENCY, async (row) => {
    const res = await callApp(env, row.app, 'DELETE', `/items/${encodeURIComponent(row.item_id)}`);
    if (res.ok) done.push(row.item_id);
    else failed.push({ id: row.item_id, error: res.error });
  });

  // One batch for every outcome.
  const statements = [
    ...done.map((id) => db.prepare('DELETE FROM purge_tombstones WHERE item_id = ?').bind(id)),
    ...failed.map((f) =>
      db
        .prepare(
          `UPDATE purge_tombstones SET attempts = attempts + 1, last_attempt_at = ?, last_error = ?
           WHERE item_id = ?`,
        )
        .bind(now, f.error, f.id),
    ),
  ];
  await db.batch(statements);
  if (failed.length > 0) {
    console.warn('[index] purge: apps unreachable, kept for the next run', {
      failed: failed.length,
      first: failed[0]?.error,
    });
  }
  return done.length;
}

// The empty clean-up (each app's docs/specs/013-workspace/empty-*-cleanup.md): every live item with nothing in it
// (its last summary says `hasContent: false`, or its content was never written) and unchanged for
// EMPTY_ITEM_STALE_MS moves to the Trash with the reason `empty`, stamped with this moment so it waits its space's
// full Trash days there. Any app's, a guest's, an account's or a team's (to the team's Trash). The check and the move are one
// statement, so an item saved a moment before is not moved; an item restored unchanged is not moved again for the
// same change (`empty_swept_for`). No event: an empty item tidied away is not news. Bounded per run,
// oldest change first, on the partial index items_empty.
// `touched` collects the owners of the personal items it moved, for the Drive mirror's signal.
export async function sweepEmpty(
  env: Env,
  now = Date.now(),
  max = EMPTY_SWEEP_MAX,
  touched?: DriveTouched,
): Promise<number> {
  const { results } = await env.INDEX_DB.prepare(
    `UPDATE items SET trashed_at = ?, trash_reason = 'empty', empty_swept_for = updated_at
     WHERE id IN (
       SELECT id FROM items
       WHERE trashed_at IS NULL AND (summary = '{}' OR json_extract(summary, '$.hasContent') = 0)
         AND archived_at IS NULL AND updated_at < ? AND (empty_swept_for IS NULL OR empty_swept_for <> updated_at)
       ORDER BY updated_at LIMIT ?)
     RETURNING id, owner_id, team_id`,
  )
    .bind(now, now - EMPTY_ITEM_STALE_MS, max)
    .all<{ id: string; owner_id: string; team_id: string | null }>();
  if (touched) for (const row of results) touchItem(touched, row);
  // Their purge dates by their spaces' tiers (Work Tracker 1582): one read a space; a Free space's shorter date is
  // stored, every other keeps the 30 days an item with none has.
  await stampPurgeDates(env, results);
  return results.length;
}

// The daily run: empty items to the Trash, items whose purge date has passed purged (trash-retention.ts `settleDue`:
// a date short of 30 days only once the space's tier is confirmed), then every tombstone still waiting. The Drive
// mirror hears of every flagged owner of a personal item either step moved or purged, once each.
export async function sweep(
  env: Env,
  now = Date.now(),
): Promise<{ emptied: number; purged: number; confirmed: number }> {
  const touched: DriveTouched = new Set();
  const emptied = await sweepEmpty(env, now, EMPTY_SWEEP_MAX, touched);
  const { results } = await env.INDEX_DB.prepare(
    `SELECT id, app, owner_id, team_id, trashed_at, purge_at FROM items
     WHERE trashed_at IS NOT NULL AND ${PURGE_DUE_SQL} <= ?
     ORDER BY ${PURGE_DUE_SQL} LIMIT ?`,
  )
    .bind(now, SWEEP_ITEMS_MAX)
    .all<Purgeable & DueRow>();
  const due = await settleDue(env, results, now);
  await purgeRows(env, due, now);
  for (const row of due) touchItem(touched, row);
  await sendDriveSignals(env, touched, now);
  const confirmed = await drainTombstones(env, {}, now);
  return { emptied, purged: due.length, confirmed };
}
