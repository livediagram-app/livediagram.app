// Connected tabs following their target in and out of the Trash (liveworkspace/docs/specs/004-index/connected-tabs.md
// "When the file goes to the Trash", blueprint "Following the target's Trash", Work Tracker 1599). A file moved to the
// Trash leaves every host it was connected to, restored it comes back still connected, and purged its connections go
// for good, so no host is left holding a dead tab. No column of its own: a row's state is read from what it holds.
//
//   to hide   host_tab_id set, the target in the Trash
//   to show   host_tab_id null, confirmed_at set, the target live (a hidden row whose target was restored)
//   to clear  target_item_id null (the target purged)
//
// Each host is told through its app's internal doors (the removal door a linked pair uses, and the reverse write),
// straight after the move and again by the 15-minute sweep until it answers.

import {
  itemConnectedTabPath,
  itemConnectedTabsPath,
  type App,
  type ConnectedTabWrite,
} from '@liveworkspace/index-client';
import { callApp, callAppForJson, eachLimited } from './app-calls';
import { isPartId } from './codec';
import {
  APP_CALL_CONCURRENCY,
  CONNECTION_REVERSE_TIMEOUT_MS,
  CONNECTION_SETTLE_MAX,
} from './config';
import { dropStatements, tellPassesRevoked, type DropRow } from './connection-rows';
import type { Env } from './env';
import { eventStatements } from './events';

type Row = DropRow & {
  host_item_id: string;
  host_tab_id: string | null;
  host_app: App;
  target_title: string | null;
};

const COLUMNS = `c.id, c.share_code, c.target_item_id, t.app AS target_app, t.title AS target_title,
    c.host_item_id, c.host_tab_id, h.app AS host_app`;
const FROM = `FROM connections c
  JOIN items h ON h.id = c.host_item_id
  LEFT JOIN items t ON t.id = c.target_item_id`;
// The sweep's hide starts from the items in the Trash (`items_trashed_at`), then their connections
// (`connections_target`), rather than reading every connection: measured on 100,000 connections with 2% of targets in
// the Trash, 4 ms a run against 70 ms.
const FROM_TRASHED = `FROM items t
  CROSS JOIN connections c ON c.target_item_id = t.id
  JOIN items h ON h.id = c.host_item_id`;

type State = { where: string; sweepFrom: string };

const TO_HIDE: State = {
  where: 'c.host_tab_id IS NOT NULL AND t.trashed_at IS NOT NULL',
  sweepFrom: FROM_TRASHED,
};
const TO_SHOW: State = {
  where:
    'c.host_tab_id IS NULL AND c.confirmed_at IS NOT NULL AND t.id IS NOT NULL AND t.trashed_at IS NULL',
  sweepFrom: FROM,
};
const TO_CLEAR: State = { where: 'c.target_item_id IS NULL', sweepFrom: FROM };

const UNTITLED = 'Untitled';

// The rows in `state`: the given targets' (their own index, `connections_target`), or every row, longest waiting first.
async function rowsIn(
  env: Env,
  state: State,
  targetIds: readonly string[] | null,
  max: number,
): Promise<Row[]> {
  const db = env.INDEX_DB;
  const { results } = targetIds
    ? await db
        .prepare(
          `SELECT ${COLUMNS} ${FROM}
           WHERE c.target_item_id IN (SELECT value FROM json_each(?1)) AND ${state.where}
           ORDER BY c.created_at LIMIT ?2`,
        )
        .bind(JSON.stringify(targetIds), max)
        .all<Row>()
    : await db
        .prepare(
          `SELECT ${COLUMNS} ${state.sweepFrom} WHERE ${state.where} ORDER BY c.created_at LIMIT ?1`,
        )
        .bind(max)
        .all<Row>();
  return results;
}

// The row's tab out of its host. Claimed first (`host_tab_id` to null, while it still names that tab), so the tab
// delete's own outbox word (`connection_left`, naming the old tab) matches no row at the index's removal door and never
// takes the connection or its pass. A host that did not answer gets the tab id back, for the sweep to retry.
async function takeTabOut(env: Env, row: Row): Promise<boolean> {
  const db = env.INDEX_DB;
  if (row.host_tab_id === null) return true;
  const claimed = await db
    .prepare('UPDATE connections SET host_tab_id = NULL WHERE id = ? AND host_tab_id = ?')
    .bind(row.id, row.host_tab_id)
    .run();
  // Another run moved it meanwhile: that run tells the host.
  if (!claimed.meta.changes) return false;
  // 204 removed, or 404: no tab held it (already gone, or the item never started). Either way it is out.
  const res = await callApp(
    env,
    row.host_app,
    'DELETE',
    itemConnectedTabPath(row.host_item_id, row.id),
  );
  if (res.ok) return true;
  await db
    .prepare('UPDATE connections SET host_tab_id = ? WHERE id = ? AND host_tab_id IS NULL')
    .bind(row.host_tab_id, row.id)
    .run();
  console.warn('[index] connected tab not taken out of its host', {
    app: row.host_app,
    error: res.error,
  });
  return false;
}

// The row's tab back in its host, through the reverse write: still connected, its pass as it is (never made again,
// #572). The door answers the tab already there for the same connection, so a hide that never landed adds nothing.
// A host that can take no more connected tabs (409), or that holds no item to put it in (404), loses the connection
// and its pass, which only takes access away.
async function putTabBack(env: Env, row: Row): Promise<void> {
  // A row to show has a live target (TO_SHOW): its id and app are there.
  const targetId = row.target_item_id!;
  const db = env.INDEX_DB;
  const write: ConnectedTabWrite = {
    name: row.target_title?.trim() || UNTITLED,
    connection: { id: row.id, app: row.target_app!, itemId: targetId },
  };
  const res = await callAppForJson(
    env,
    row.host_app,
    itemConnectedTabsPath(row.host_item_id),
    write,
    CONNECTION_REVERSE_TIMEOUT_MS,
  );
  const tabId = res.ok ? res.body.tabId : undefined;
  if (isPartId(tabId)) {
    await db
      .prepare('UPDATE connections SET host_tab_id = ? WHERE id = ? AND host_tab_id IS NULL')
      .bind(tabId, row.id)
      .run();
    return;
  }
  const error = res.ok ? 'invalid_tab' : res.error;
  if (error === 'status_409' || error === 'status_404') {
    await db.batch([
      ...dropStatements(db, [row]),
      ...(row.share_code
        ? eventStatements(db, {
            itemId: targetId,
            type: 'unshared',
            actorId: null,
            at: Date.now(),
          })
        : []),
    ]);
    await tellPassesRevoked(env, [row]);
  }
  console.warn('[index] connected tab not put back in its host', { app: row.host_app, error });
}

// A purged target's row: its tab out of its host (when one is still there), then the row. Its pass went with the
// target's links.
async function clearRow(env: Env, row: Row): Promise<void> {
  if (!(await takeTabOut(env, row))) return;
  await env.INDEX_DB.batch(dropStatements(env.INDEX_DB, [row]));
}

// Moved to the Trash: every host's tab for these targets goes.
export async function hideConnectedTabs(env: Env, targetIds: readonly string[]): Promise<void> {
  const rows = await rowsIn(env, TO_HIDE, targetIds, CONNECTION_SETTLE_MAX);
  await eachLimited(rows, APP_CALL_CONCURRENCY, async (row) => void (await takeTabOut(env, row)));
}

// Restored: every host's tab for these targets comes back.
export async function showConnectedTabs(env: Env, targetIds: readonly string[]): Promise<void> {
  const rows = await rowsIn(env, TO_SHOW, targetIds, CONNECTION_SETTLE_MAX);
  await eachLimited(rows, APP_CALL_CONCURRENCY, (row) => putTabBack(env, row));
}

// Purged: every row left by a purged target goes, its tab first.
export async function clearGoneConnections(env: Env, max = CONNECTION_SETTLE_MAX): Promise<number> {
  const rows = await rowsIn(env, TO_CLEAR, null, max);
  await eachLimited(rows, APP_CALL_CONCURRENCY, (row) => clearRow(env, row));
  return rows.length;
}

// In `waitUntil`, failures logged: the sweep catches up whatever a call missed.
export const settleSoon = (work: Promise<unknown>): Promise<unknown> =>
  work.catch((err: unknown) => {
    console.error('[index] connected tabs not settled', err);
  });

// Every 15 minutes (IDX61): every row out of step, at most `max` a state, longest waiting first. It also settles the
// dead tabs left from before this rule: a target in the Trash, or purged, whose tab its host still held.
export async function settleConnectedTabs(
  env: Env,
  max = CONNECTION_SETTLE_MAX,
): Promise<{ hidden: number; shown: number; cleared: number }> {
  const hide = await rowsIn(env, TO_HIDE, null, max);
  await eachLimited(hide, APP_CALL_CONCURRENCY, async (row) => void (await takeTabOut(env, row)));
  const show = await rowsIn(env, TO_SHOW, null, max);
  await eachLimited(show, APP_CALL_CONCURRENCY, (row) => putTabBack(env, row));
  const cleared = await clearGoneConnections(env, max);
  return { hidden: hide.length, shown: show.length, cleared };
}

// Purging targets (`ids`, a JSON array), in the purge's own batch before their rows go: the rows whose tab is out of
// its host already (hidden by the Trash, or never in) go with them. A row whose tab is still in a host keeps its row,
// its target null, for `clearGoneConnections` to take the tab out first.
export const goneConnectionsStatement = (db: D1Database, ids: string): D1PreparedStatement =>
  db
    .prepare(
      'DELETE FROM connections WHERE target_item_id IN (SELECT value FROM json_each(?)) AND host_tab_id IS NULL',
    )
    .bind(ids);
