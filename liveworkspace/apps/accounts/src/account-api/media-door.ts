// The account API's door for the media service (account-api.ts): which of the teams it holds a Library or a gallery
// for are deleted, so its daily run deletes those (liveworkspace/docs/specs/006-media/libraries.md "Account and guest
// lifecycle"), and which uploaders are a team's joined members, for its one-off move of pictures from before team
// galleries (liveworkspace/docs/specs/006-media/media.md "Team galleries").

import { matchesServiceKey, serviceKeys } from '@liveworkspace/api-kit/service-keys';
import type { Env } from '../env.ts';
import { error, json, readBody } from './http.ts';

// The most ids one call may ask about.
export const MAX_DELETED_TEAM_IDS = 100;
// The most (team, person) pairs one call may ask about.
export const MAX_TEAM_MEMBER_PAIRS = 100;

// Anything but a POST with the media service's key: 404 without a key set, else 401.
async function refusedCaller(request: Request, env: Env): Promise<Response | null> {
  const keys = serviceKeys(env, 'ACCOUNTS_KEY_MEDIA');
  const sent = request.headers.get('Authorization')?.match(/^Bearer\s+(\S+)$/i)?.[1];
  if (request.method !== 'POST' || keys.length === 0) return error(404, 'not_found');
  if (!(await matchesServiceKey(sent, keys))) return error(401, 'unauthorized');
  return null;
}

// POST /api/account/media/teams-deleted {ids}: those of `ids` whose team is deleted. A live team, and an id that is
// no team, are left out, so the service never deletes for a team that still stands.
export async function handleMediaTeamsDeleted(request: Request, env: Env): Promise<Response> {
  const refused = await refusedCaller(request, env);
  if (refused) return refused;
  const { ids } = await readBody(request);
  if (!Array.isArray(ids) || ids.length > MAX_DELETED_TEAM_IDS) return error(400, 'too_many_ids');
  const asked = ids.filter((v): v is string => typeof v === 'string' && v.length > 0);
  if (asked.length === 0) return json({ deleted: [] });
  const { results } = await env.AUTH_DB.prepare(
    `SELECT id FROM team
      WHERE deletedAt IS NOT NULL AND id IN (SELECT value FROM json_each(?))`,
  )
    .bind(JSON.stringify(asked))
    .all<{ id: string }>();
  return json({ deleted: results.map((r) => r.id) });
}

type Pair = { team: string; person: string };

const isPair = (value: unknown): value is Pair =>
  typeof value === 'object' &&
  value !== null &&
  typeof (value as Pair).team === 'string' &&
  (value as Pair).team.length > 0 &&
  typeof (value as Pair).person === 'string' &&
  (value as Pair).person.length > 0;

// POST /api/account/media/team-members {pairs: [{team, person}]}: those pairs whose person is a joined member of a
// team that stands. Anything else (invited, left, removed, a deleted team, an id that is no one) is left out, so the
// service moves a picture into a team only for its member.
export async function handleMediaTeamMembers(request: Request, env: Env): Promise<Response> {
  const refused = await refusedCaller(request, env);
  if (refused) return refused;
  const { pairs } = await readBody(request);
  if (!Array.isArray(pairs) || pairs.length > MAX_TEAM_MEMBER_PAIRS) {
    return error(400, 'too_many_pairs');
  }
  const asked = pairs.filter(isPair);
  if (asked.length === 0) return json({ members: [] });
  const { results } = await env.AUTH_DB.prepare(
    `SELECT DISTINCT m.teamId AS team, m.userId AS person
       FROM json_each(?) AS asked
       JOIN team_member AS m
         ON m.teamId = json_extract(asked.value, '$.team')
        AND m.userId = json_extract(asked.value, '$.person')
       JOIN team AS t ON t.id = m.teamId
      WHERE m.status = 'joined' AND t.deletedAt IS NULL`,
  )
    .bind(JSON.stringify(asked.map(({ team, person }) => ({ team, person }))))
    .all<Pair>();
  return json({ members: results });
}
