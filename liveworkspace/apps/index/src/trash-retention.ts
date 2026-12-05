// How long the Trash keeps an item (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "How long the Trash
// keeps an item", Work Tracker 1582): the purge date each item is given as it goes in, from its space's owner's tier
// (7 days on Free, 30 on Pro and Pro for Teams, 30 for everyone with Pro off), and the two places a date is moved
// later: the Trash's list (an upgrade shows at once) and the daily sweep (nothing is purged on a stale tier).
//
// A date is only ever moved later. Tiers are read once a space (`trashDaysForHeads`, on the subscription client's
// minute cache), never once an item, and a tier that cannot be learnt never deletes sooner.

import { TRASH_DAYS_MAX, TRASH_RETENTION_MS } from '@liveworkspace/api-schema/trash';
import { DAY_MS } from '@liveworkspace/api-schema/within-reach';
import type { Item } from '@liveworkspace/index-client';
import {
  subscriptionClientOf,
  trashDaysForHeads,
  trashKeyOf,
  type TrashDays,
} from '@liveworkspace/subscription';
import type { Env } from './env';

/** Who an item's space belongs to, as its row names it. */
export type TrashHead = { owner_id: string; team_id: string | null };

/** When an item in the Trash is due, as SQL: its stored date, or 30 days for one trashed before dates were stored.
 *  Written out the same as the `items_purge_due` index (migrations/0040_trash_purge_at.sql), so the sweep uses it. */
export const PURGE_DUE_SQL = `COALESCE(purge_at, trashed_at + ${TRASH_RETENTION_MS})`;

const headOf = (row: TrashHead) => ({ owner: row.owner_id, team: row.team_id });

/** The Trash days of each space the rows are in, keyed by `trashKeyOf`. */
export function trashDaysOfHeads(
  env: Env,
  rows: readonly TrashHead[],
): Promise<Map<string, TrashDays>> {
  return trashDaysForHeads(subscriptionClientOf(env, 'liveworkspace.app'), rows.map(headOf));
}

const daysOf = (days: Map<string, TrashDays>, row: TrashHead): TrashDays =>
  days.get(trashKeyOf(headOf(row))) ?? 'unknown';

/** The days one item going into the Trash gets: its space's, or the longest while its tier is not known. */
export async function trashDaysFor(env: Env, row: TrashHead): Promise<number> {
  const days = daysOf(await trashDaysOfHeads(env, [row]), row);
  return days === 'unknown' ? TRASH_DAYS_MAX : days;
}

/** Moves the given items' dates out to `trashed_at` + `days`, never earlier: one statement for each length. */
function laterDates(env: Env, byDays: Map<number, string[]>): D1PreparedStatement[] {
  return [...byDays].map(([days, ids]) =>
    env.INDEX_DB.prepare(
      `UPDATE items SET purge_at = trashed_at + ?1
       WHERE id IN (SELECT value FROM json_each(?2)) AND trashed_at IS NOT NULL
         AND (purge_at IS NULL OR purge_at < trashed_at + ?1)`,
    ).bind(days * DAY_MS, JSON.stringify(ids)),
  );
}

function add(byDays: Map<number, string[]>, days: number, id: string): void {
  const ids = byDays.get(days);
  if (ids) ids.push(id);
  else byDays.set(days, [id]);
}

/**
 * Sets the purge date of items a sweep has just moved into the Trash (the empty clean-up, a Space made by Call whose
 * call ended), by their spaces' tiers. Only a shorter date is written: an item with none keeps 30 days, which is also
 * what a tier that cannot be learnt keeps.
 */
export async function stampPurgeDates(
  env: Env,
  rows: readonly (TrashHead & { id: string })[],
): Promise<void> {
  if (rows.length === 0) return;
  const days = await trashDaysOfHeads(env, rows);
  const byDays = new Map<number, string[]>();
  for (const row of rows) {
    const d = daysOf(days, row);
    if (d !== 'unknown' && d < TRASH_DAYS_MAX) {
      // A shorter date is written as one: the statement's "never earlier" guard would refuse it over NULL's 30 days.
      add(byDays, d, row.id);
    }
  }
  if (byDays.size === 0) return;
  await env.INDEX_DB.batch(
    [...byDays].map(([d, ids]) =>
      env.INDEX_DB.prepare(
        `UPDATE items SET purge_at = trashed_at + ?1
         WHERE id IN (SELECT value FROM json_each(?2)) AND trashed_at IS NOT NULL AND purge_at IS NULL`,
      ).bind(d * DAY_MS, JSON.stringify(ids)),
    ),
  );
}

/** An item as the Trash's list holds it. */
type Listed = Pick<Item, 'id' | 'ownerId' | 'teamId' | 'trashedAt' | 'purgeAt'>;

/**
 * The Trash's list, with every date its space's tier now keeps longer moved out and stored (an upgrade, or Pro
 * turned off): the dates people see are the ones the sweep keeps to, and a later downgrade shortens none of them.
 * Nothing is asked of the subscription service when every listed date is already 30 days.
 */
export async function extendListedDates(env: Env, items: Listed[]): Promise<void> {
  const short = items.filter(
    (item) =>
      item.trashedAt !== null &&
      typeof item.purgeAt === 'number' &&
      item.purgeAt < item.trashedAt + TRASH_RETENTION_MS,
  );
  if (short.length === 0) return;
  const heads = short.map((item) => ({ owner_id: item.ownerId, team_id: item.teamId }));
  const days = await trashDaysOfHeads(env, heads);
  const byDays = new Map<number, string[]>();
  short.forEach((item, i) => {
    const d = daysOf(days, heads[i]!);
    if (d === 'unknown') return;
    const later = item.trashedAt! + d * DAY_MS;
    if (later <= item.purgeAt!) return;
    item.purgeAt = later;
    add(byDays, d, item.id);
  });
  if (byDays.size > 0) await env.INDEX_DB.batch(laterDates(env, byDays));
}

/** An item the daily sweep found due by its stored date. */
export type DueRow = TrashHead & {
  id: string;
  trashed_at: number;
  purge_at: number | null;
};

/**
 * Of the items whose date has passed, the ones to purge now. One trashed 30 days or more ago goes whatever its tier.
 * A shorter one goes only when its space's tier is confirmed to keep no longer than it has waited; a space whose tier
 * keeps longer has its dates moved out and stored, and one whose tier cannot be learnt waits for the next run.
 */
export async function settleDue<R extends DueRow>(env: Env, rows: R[], now: number): Promise<R[]> {
  const purge: R[] = [];
  const short: R[] = [];
  for (const row of rows) {
    if (row.trashed_at + TRASH_RETENTION_MS <= now) purge.push(row);
    else short.push(row);
  }
  if (short.length === 0) return purge;
  const days = await trashDaysOfHeads(env, short);
  const byDays = new Map<number, string[]>();
  for (const row of short) {
    const d = daysOf(days, row);
    if (d === 'unknown') continue;
    if (row.trashed_at + d * DAY_MS <= now) purge.push(row);
    else add(byDays, d, row.id);
  }
  if (byDays.size > 0) await env.INDEX_DB.batch(laterDates(env, byDays));
  return purge;
}
