// Home's dashboard on the items read (`dash=M`, liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Home's
// dashboard"): the person's pins, Live Now over the last M minutes and their saved layout ride in the first page's
// batch (lists.ts listItems), and the live calls of every item in the answer are one statement after it. Each
// statement is bounded: the pins walk `pins_person` (at most PINS_MAX), Live Now walks each scope's live index newest
// first and stops at LIVE_NOW_MAX, the layout is one primary-key read, and the calls are two index probes an id. The
// plans are pinned by a test (home-dash.test.ts "the bound").

import {
  ANONYMISED_PERSON,
  ITEM_CALL_START_GRACE_MS,
  LIVE_NOW_MAX,
  normaliseHomeLayout,
  PINS_MAX,
  type App,
  type HomeLayout,
  type ItemEditor,
  type ItemPresence,
} from '@liveworkspace/index-client';
import { scopesOf, type Person } from './auth';
import type { Env } from './env';
import { CALL_COLUMNS, callOf, type CallRow } from './item-call-reads';
import { ITEM_COLUMNS, LIVE_LINK, type ItemRow } from './rows';

export type BuiltQuery = { sql: string; args: unknown[] };

const IN_JSON = 'IN (SELECT value FROM json_each(?))';
const MINUTE_MS = 60_000;

/** A Live Now row: the item and its newest `edited` event's actor, as `[id, name]` JSON (null with none). */
export type LiveNowRow = ItemRow & { editor: string | null };

/**
 * The person's pins they can still open, in their order: Search's reach (their own personal items, their teams', and
 * items reached through a live link they opened), nothing in the Trash or Archived. `app` narrows to one app's (an app
 * acting for a person). Walks `pins_person` for the person's few rows and joins each item by its key.
 */
export function buildPinsQuery(person: Person, now: number, app?: App | null): BuiltQuery {
  const inApp = app ? ' AND i.app = ?' : '';
  const sql = `SELECT ${ITEM_COLUMNS} FROM pins p INDEXED BY pins_person JOIN items i ON i.id = p.item_id
    WHERE p.person_id = ? AND i.trashed_at IS NULL AND i.archived_at IS NULL${inApp}
      AND ((i.owner_id = ? AND i.team_id IS NULL) OR i.scope ${IN_JSON} OR EXISTS (SELECT 1 FROM shared_with sw
        JOIN share_links sl ON sl.code = sw.share_code AND sl.item_id = sw.item_id
        WHERE sw.person_id = ? AND sw.item_id = i.id AND ${LIVE_LINK('sl')}))
    ORDER BY p.position, p.pinned_at LIMIT ${PINS_MAX}`;
  return {
    sql,
    args: [
      person.id,
      ...(app ? [app] : []),
      person.id,
      JSON.stringify(scopesOf(person)),
      person.id,
      now,
    ],
  };
}

/**
 * Live Now: the live items in the person's own scope and each joined team's (never a link's, never Archived, whose
 * scope is nobody's), in `app` when asked, changed within the last `minutes`, the latest first, at most LIVE_NOW_MAX.
 * Each scope walks `items_live_app` (`items_live` with no app) newest first and stops at the window's edge or
 * LIVE_NOW_MAX, whichever comes first; the scopes go in as one JSON parameter, so it is one statement whatever the
 * number of teams. Each of the few rows left reads its newest `edited` event through `events_item`.
 */
export function buildLiveNowQuery(
  person: Person,
  app: App | undefined,
  minutes: number,
  now: number,
): BuiltQuery {
  const index = app ? 'items_live_app' : 'items_live';
  const inApp = app ? ' AND x.app = ?' : '';
  const sql = `SELECT ${ITEM_COLUMNS}, (SELECT json_array(e.actor_id, e.actor_name) FROM events e
        WHERE e.item_id = i.id AND e.type = 'edited' ORDER BY e.occurred_at DESC, e.id DESC LIMIT 1) AS editor
    FROM json_each(?) s JOIN items i ON i.id IN (
      SELECT x.id FROM items x INDEXED BY ${index}
      WHERE x.scope = s.value AND x.trashed_at IS NULL${inApp} AND x.updated_at >= ?
      ORDER BY x.updated_at DESC, x.id DESC LIMIT ${LIVE_NOW_MAX})
    ORDER BY i.updated_at DESC, i.id DESC LIMIT ${LIVE_NOW_MAX}`;
  return {
    sql,
    args: [JSON.stringify(scopesOf(person)), ...(app ? [app] : []), now - minutes * MINUTE_MS],
  };
}

/** The person's saved layout: one primary-key read. */
export function buildLayoutQuery(person: Person): BuiltQuery {
  return { sql: 'SELECT layout FROM home_layouts WHERE person_id = ?', args: [person.id] };
}

/**
 * The live call about or in each of `ids` (an item's own call through `item_calls_item`, the newest live one; a
 * Space's through `item_calls_space`, its newest row), keyed by the id asked. Live is `isLive`'s rule, in SQL; the
 * answer checks it again.
 */
export function buildCallsQuery(ids: readonly string[], now: number): BuiltQuery {
  const columns = CALL_COLUMNS.split(', ')
    .map((c) => `c.${c}`)
    .join(', ');
  const live = (alias: string) =>
    `${alias}.ended_at IS NULL AND (${alias}.people > 0 OR ${alias}.started_at >= ?)`;
  const sql = `SELECT k.value AS dash_key, ${columns} FROM json_each(?) k JOIN item_calls c ON c.id = COALESCE(
      (SELECT x.id FROM item_calls x INDEXED BY item_calls_item
        WHERE x.item_id = k.value AND x.space_id IS NOT NULL AND ${live('x')}
        ORDER BY x.started_at DESC LIMIT 1),
      (SELECT y.id FROM item_calls y INDEXED BY item_calls_space
        WHERE y.space_id = k.value ORDER BY y.started_at DESC LIMIT 1))
    WHERE c.space_id IS NOT NULL AND ${live('c')}`;
  const since = now - ITEM_CALL_START_GRACE_MS;
  return { sql, args: [JSON.stringify(ids), since, since] };
}

/** The calls' rows as the dashboard carries them: by id asked, `{people, names, link}` as `GET /items/:id/calls`
 *  answers its live call. */
export function presenceById(
  env: Env,
  rows: readonly (CallRow & { dash_key: string })[],
  now: number,
): Record<string, ItemPresence> {
  const out: Record<string, ItemPresence> = {};
  for (const row of rows) {
    const call = callOf(env, row, now);
    if (!call.live) continue;
    out[row.dash_key] = { people: call.people, names: call.names, link: call.link };
  }
  return out;
}

/** The live calls of `ids` (the items of one answer), by id: one statement, none when there are no ids. */
export async function liveCallsOf(
  env: Env,
  ids: readonly string[],
  now: number,
): Promise<Record<string, ItemPresence>> {
  if (ids.length === 0) return {};
  const q = buildCallsQuery(ids, now);
  const { results } = await env.INDEX_DB.prepare(q.sql)
    .bind(...q.args)
    .all<CallRow & { dash_key: string }>();
  return presenceById(env, results, now);
}

/** The newest `edited` event's actor: id null once their account is closed. */
export function editorOf(raw: string | null): ItemEditor | null {
  if (!raw) return null;
  try {
    const [id, name] = JSON.parse(raw) as [unknown, unknown];
    if (typeof id !== 'string') return null;
    return {
      id: id === ANONYMISED_PERSON ? null : id,
      name: typeof name === 'string' ? name : null,
    };
  } catch {
    return null;
  }
}

/** A stored layout made whole, or null for none (the default). */
export function layoutOf(raw: string | null | undefined): HomeLayout | null {
  if (!raw) return null;
  try {
    return normaliseHomeLayout(JSON.parse(raw));
  } catch {
    return null;
  }
}
