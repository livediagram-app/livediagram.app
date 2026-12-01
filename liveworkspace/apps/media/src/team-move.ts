// The one-off move of pictures from before team galleries (liveworkspace/docs/specs/006-media/media.md "Team
// galleries"; blueprint "The one-off team gallery move"). A person's picture uploaded before the move first ran goes
// to a team's gallery when every item placing it is that one team's and its uploader is the team's joined member;
// anything else stays theirs. The daily run walks the pictures a page at a time, in id order, keeping its place in
// `team_gallery_backfill`, and stops for good once it has seen each.

import { isMediaApp, teamMediaOwner, type MediaApp } from '@liveworkspace/media';
import { INDEX_ID_MAX } from '@liveworkspace/index-client';
import { indexAppOf, type Env } from './env';

// Pictures a page; each page is one batch of moves.
export const TEAM_MOVE_PAGE = 100;
// Pages a run, at most: the rest wait for tomorrow.
export const TEAM_MOVE_PAGES = 10;
// Items or pairs a call, the doors' own limits (index ITEM_TEAMS_MAX, accounts MAX_TEAM_MEMBER_PAIRS).
export const TEAM_MOVE_CHUNK = 100;
const ASK_TIMEOUT_MS = 10_000;
// Reached through the bindings: the hosts are never looked up.
const INDEX_DOOR = 'https://index/api/index/internal/item-teams';
const ACCOUNTS_DOOR = 'https://accounts/api/account/media/team-members';

type State = { started_at: number; cursor: string; finished_at: number | null };
type Ref = { app: string; document: string };
type Picture = { id: string; owner: string; refs: Ref[] };

export type TeamMoveOutcome =
  | { skipped: true }
  | { skipped: false; done: boolean; looked: number; moved: number; stopped: boolean };

// Anything but a 200 with a JSON body is no answer.
async function ask<T>(door: Fetcher, url: string, key: string, body: unknown): Promise<T | null> {
  try {
    const response = await door.fetch(url, {
      method: 'POST',
      headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(ASK_TIMEOUT_MS),
    });
    if (!response.ok) {
      await response.body?.cancel();
      console.warn('[media] team move not answered', { status: response.status });
      return null;
    }
    return (await response.json().catch(() => null)) as T | null;
  } catch (error) {
    console.warn('[media] team move not answered', {
      status: error instanceof Error ? error.name : 'fetch_failed',
    });
    return null;
  }
}

async function stateOf(env: Env): Promise<State> {
  const db = env.MEDIA_DB;
  await db
    .prepare('INSERT OR IGNORE INTO team_gallery_backfill (id, started_at) VALUES (1, ?)')
    .bind(Date.now())
    .run();
  return (await db
    .prepare('SELECT started_at, cursor, finished_at FROM team_gallery_backfill WHERE id = 1')
    .first<State>())!;
}

// A page of a person's pictures from before the move, after `cursor`, with their confirmed references.
async function pageOf(env: Env, state: State, cursor: string): Promise<Picture[]> {
  const { results } = await env.MEDIA_DB.prepare(
    `SELECT id, owner FROM images
      WHERE id > ? AND created_at < ?
        AND NOT (owner >= 'team:' AND owner < 'team;')
        AND NOT (owner >= 'guest:' AND owner < 'guest;')
      ORDER BY id LIMIT ?`,
  )
    .bind(cursor, state.started_at, TEAM_MOVE_PAGE)
    .all<{ id: string; owner: string }>();
  if (results.length === 0) return [];
  const refs = await env.MEDIA_DB.prepare(
    `SELECT r.image_id AS id, r.app AS app, r.document AS document
       FROM json_each(?) AS asked CROSS JOIN refs AS r ON r.image_id = asked.value`,
  )
    .bind(JSON.stringify(results.map((r) => r.id)))
    .all<{ id: string; app: string; document: string }>();
  const byImage = new Map<string, Ref[]>();
  for (const ref of refs.results) {
    const list = byImage.get(ref.id) ?? [];
    list.push({ app: ref.app, document: ref.document });
    byImage.set(ref.id, list);
  }
  return results.map((r) => ({ id: r.id, owner: r.owner, refs: byImage.get(r.id) ?? [] }));
}

// The pictures worth asking about: placed somewhere, and only by apps' items other than liveplanner's (it keeps
// its pictures in their uploader's gallery; a Library item's reference is no app's item).
// The index holds an item only under an id of this shape, and refuses a whole call naming any other (its codec.ts
// `isId`); the service takes any short string as a document, so a reference of another shape is no team's item.
const INDEX_ITEM_ID = new RegExp(`^[A-Za-z0-9_-]{1,${INDEX_ID_MAX}}$`);

const askable = (picture: Picture): boolean =>
  picture.refs.length > 0 &&
  picture.refs.every(
    (ref) =>
      isMediaApp(ref.app) && ref.app !== 'liveplanner.app' && INDEX_ITEM_ID.test(ref.document),
  );

const itemKey = (app: string, id: string) => `${app}\n${id}`;

// Each item's team (null: a person's), or null when the index gave no answer. An item it doesn't hold is absent.
async function itemTeams(
  env: Env,
  key: string,
  pictures: Picture[],
): Promise<Map<string, string | null> | null> {
  const wanted = new Map<string, { app: string; id: string }>();
  for (const picture of pictures) {
    for (const ref of picture.refs) {
      const app = indexAppOf(ref.app as MediaApp);
      wanted.set(itemKey(app, ref.document), { app, id: ref.document });
    }
  }
  const items = [...wanted.values()];
  const teams = new Map<string, string | null>();
  for (let i = 0; i < items.length; i += TEAM_MOVE_CHUNK) {
    const asked = items.slice(i, i + TEAM_MOVE_CHUNK);
    const body = await ask<{ items?: unknown }>(env.INDEX!, INDEX_DOOR, key, { items: asked });
    if (!Array.isArray(body?.items)) return null;
    for (const row of body.items as { app?: unknown; id?: unknown; team?: unknown }[]) {
      if (typeof row?.app !== 'string' || typeof row.id !== 'string') continue;
      const k = itemKey(row.app, row.id);
      if (!wanted.has(k)) continue;
      teams.set(k, typeof row.team === 'string' && row.team !== '' ? row.team : null);
    }
  }
  return teams;
}

// The one team every item placing the picture is, or null.
function soleTeam(picture: Picture, teams: Map<string, string | null>): string | null {
  let team: string | null = null;
  for (const ref of picture.refs) {
    const k = itemKey(indexAppOf(ref.app as MediaApp), ref.document);
    const its = teams.get(k);
    if (!its) return null;
    if (team !== null && its !== team) return null;
    team = its;
  }
  return team;
}

// The (team, person) pairs accounts says are joined members, or null when it gave no answer.
async function joined(
  env: Env,
  key: string,
  pairs: { team: string; person: string }[],
): Promise<Set<string> | null> {
  const members = new Set<string>();
  for (let i = 0; i < pairs.length; i += TEAM_MOVE_CHUNK) {
    const asked = pairs.slice(i, i + TEAM_MOVE_CHUNK);
    const body = await ask<{ members?: unknown }>(env.ACCOUNTS!, ACCOUNTS_DOOR, key, {
      pairs: asked,
    });
    if (!Array.isArray(body?.members)) return null;
    for (const m of body.members as { team?: unknown; person?: unknown }[]) {
      if (typeof m?.team === 'string' && typeof m.person === 'string') {
        members.add(itemKey(m.team, m.person));
      }
    }
  }
  return members;
}

// One page: the moves it makes, or null when the index or accounts gave no answer (nothing moved, place kept).
async function movePage(
  env: Env,
  keys: { index: string; accounts: string },
  pictures: Picture[],
): Promise<number | null> {
  const candidates = pictures.filter(askable);
  if (candidates.length === 0) return 0;
  const teams = await itemTeams(env, keys.index, candidates);
  if (!teams) return null;
  const moves = candidates.flatMap((picture) => {
    const team = soleTeam(picture, teams);
    return team ? [{ picture, team }] : [];
  });
  if (moves.length === 0) return 0;
  const pairs = new Map<string, { team: string; person: string }>();
  for (const { picture, team } of moves) {
    pairs.set(itemKey(team, picture.owner), { team, person: picture.owner });
  }
  const members = await joined(env, keys.accounts, [...pairs.values()]);
  if (!members) return null;
  const db = env.MEDIA_DB;
  const statements = moves
    .filter(({ picture, team }) => members.has(itemKey(team, picture.owner)))
    .map(({ picture, team }) =>
      db
        .prepare(
          // The same bytes in the team's gallery already: it stays (one copy of the same bytes per gallery).
          `UPDATE images SET owner = ?1
            WHERE id = ?2 AND owner = ?3
              AND NOT EXISTS (
                SELECT 1 FROM images AS held
                 WHERE held.owner = ?1 AND held.sha256 = images.sha256
              )`,
        )
        .bind(teamMediaOwner(team), picture.id, picture.owner),
    );
  if (statements.length === 0) return 0;
  const results = await db.batch(statements);
  return results.reduce((sum, r) => sum + (r.meta?.changes ?? 0), 0);
}

// The daily run's step. Never throws.
export async function moveTeamPictures(env: Env): Promise<TeamMoveOutcome> {
  const indexKey = env.INDEX_KEY_MEDIA?.trim();
  const accountsKey = env.ACCOUNTS_KEY_MEDIA?.trim();
  if (!env.INDEX || !env.ACCOUNTS || !indexKey || !accountsKey) {
    console.info('[media] team move skipped: no INDEX/ACCOUNTS binding or key');
    return { skipped: true };
  }
  const outcome = { skipped: false as const, done: false, looked: 0, moved: 0, stopped: false };
  try {
    const state = await stateOf(env);
    if (state.finished_at !== null) return { ...outcome, done: true };
    let cursor = state.cursor;
    for (let page = 0; page < TEAM_MOVE_PAGES; page += 1) {
      const pictures = await pageOf(env, state, cursor);
      const moved = await movePage(env, { index: indexKey, accounts: accountsKey }, pictures);
      if (moved === null) {
        outcome.stopped = true;
        break;
      }
      outcome.looked += pictures.length;
      outcome.moved += moved;
      if (pictures.length > 0) cursor = pictures[pictures.length - 1]!.id;
      const finished = pictures.length < TEAM_MOVE_PAGE;
      await env.MEDIA_DB.prepare(
        'UPDATE team_gallery_backfill SET cursor = ?, finished_at = ? WHERE id = 1',
      )
        .bind(cursor, finished ? Date.now() : null)
        .run();
      if (finished) {
        outcome.done = true;
        break;
      }
    }
  } catch (error) {
    console.error('[media] team move failed', error);
  }
  if (outcome.moved > 0 || outcome.done) console.info('[media] team move', outcome);
  return outcome;
}
