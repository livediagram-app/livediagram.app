// `POST /app/item-scopes` (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "A shared tab stays in one
// scope"): the team and owner of some of the calling app's items, for a shared tab's drain, which detaches a holder
// in another scope. Read only: one statement by primary key with one `json_each` parameter, whatever the number
// asked (at most ITEM_SCOPES_MAX), so it stays inside D1's bound-parameter cap and never builds a compound query.

import { ITEM_SCOPES_MAX, type App, type ItemScopeAnswer } from '@liveworkspace/index-client';
import { isId } from './codec';
import type { Env } from './env';
import { badRequest, json, readObject } from './http';

// The body's ids, or null when it is not 1 to ITEM_SCOPES_MAX well-formed ones.
function readIds(body: Record<string, unknown> | null): string[] | null {
  const ids = body?.ids;
  if (!Array.isArray(ids) || ids.length === 0 || ids.length > ITEM_SCOPES_MAX) return null;
  if (!ids.every((id) => isId(id))) return null;
  return [...new Set(ids as string[])];
}

export async function handleItemScopes(request: Request, env: Env, app: App): Promise<Response> {
  if (request.method !== 'POST') return badRequest();
  const ids = readIds(await readObject(request));
  if (!ids) return badRequest();
  // In the Trash or not: a trashed item's shared tabs stay in step until it is purged.
  const { results } = await env.INDEX_DB.prepare(
    `SELECT id, team_id, owner_id FROM items
      WHERE id IN (SELECT value FROM json_each(?)) AND app = ?`,
  )
    .bind(JSON.stringify(ids), app)
    .all<{ id: string; team_id: string | null; owner_id: string }>();
  const scopes: ItemScopeAnswer[] = results.map((r) => ({
    id: r.id,
    team: r.team_id,
    owner: r.owner_id,
  }));
  return json({ scopes });
}
