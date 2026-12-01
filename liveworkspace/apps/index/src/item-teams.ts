// The media service's one-off move of pictures from before team galleries (liveworkspace/docs/specs/006-media/media.md
// "Team galleries"): it asks here, with INDEX_KEY_MEDIA, which team each item placing a picture is.
// POST /internal/item-teams { items: [{ app, id }] } answers { items: [{ app, id, team }] } for the items the index
// holds, in the Trash or not; `team` is null for a person's own. An item it doesn't hold is left out.

import { isApp } from '@liveworkspace/index-client';
import { isMediaCaller } from './auth';
import { isId } from './codec';
import type { Env } from './env';
import { badRequest, json, notFound, readObject, unauthorized } from './http';

// The items one call may ask about: the media service asks in chunks of this.
export const ITEM_TEAMS_MAX = 100;

type Asked = { app: string; id: string };

const isAsked = (value: unknown): value is Asked =>
  typeof value === 'object' &&
  value !== null &&
  isApp((value as Asked).app) &&
  isId((value as Asked).id);

export async function handleItemTeams(request: Request, env: Env): Promise<Response> {
  if (request.method !== 'POST') return notFound();
  if (!(await isMediaCaller(request, env))) return unauthorized();
  const items = (await readObject(request))?.items;
  if (!Array.isArray(items) || items.length > ITEM_TEAMS_MAX || !items.every(isAsked)) {
    return badRequest();
  }
  if (items.length === 0) return json({ items: [] });
  const ids = [...new Set(items.map((item) => item.id))];
  // One primary-key probe per id.
  const { results } = await env.INDEX_DB.prepare(
    `SELECT i.id AS id, i.app AS app, i.team_id AS team
       FROM json_each(?) AS asked CROSS JOIN items AS i ON i.id = asked.value`,
  )
    .bind(JSON.stringify(ids))
    .all<{ id: string; app: string; team: string | null }>();
  const held = new Map(results.map((row) => [row.id, row]));
  const answered = items.flatMap((item) => {
    const row = held.get(item.id);
    // An id the index holds under another app is not the item asked about.
    return row && row.app === item.app ? [{ app: item.app, id: item.id, team: row.team }] : [];
  });
  return json({ items: answered });
}
