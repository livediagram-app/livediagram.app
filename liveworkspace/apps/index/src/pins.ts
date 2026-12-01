// Home's pins and layout (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Home's dashboard"): the items
// a person pins to Home, at most PINS_MAX, in their order, and where they put Home's movable widgets.
//
//   GET    /pins              the pins they can still open, in their order            → {pins}
//   PUT    /pins/:itemId      pin it last, or in `replace`'s place                     → 204 | 404 | 409
//   DELETE /pins/:itemId      unpin it, pinned or not                                  → 204
//   PUT    /pins              `{order}`: the pins in that order                        → 204
//   PUT    /home-layout       `{main, side}`: every widget once                        → 204
//   DELETE /home-layout       back to the default                                      → 204
//
// The limit holds in the insert itself (a conditional INSERT ... SELECT, one statement, so two pins at once never make
// a seventh), with the `pins_max` trigger as the backstop for any other writer.

import { isHomeLayout, PINS_MAX, type App } from '@liveworkspace/index-client';
import { archivedRefusal } from './archive';
import type { Person } from './auth';
import { isId } from './codec';
import type { PersonContext } from './context';
import type { Env } from './env';
import { buildPinsQuery } from './home-dash';
import { badRequest, json, noContent, notFound, readObject } from './http';
import { reachesItem } from './personal';
import { decorate, type ItemRow } from './rows';

type PinRow = { item_id: string; position: number };

const isTriggerFull = (err: unknown) => String(err).includes('pins_full');
const isForeignKeyError = (err: unknown) => String(err).includes('FOREIGN KEY');

/** Every pin the person has, reachable or not, in their order. */
async function storedPins(env: Env, personId: string): Promise<PinRow[]> {
  const { results } = await env.INDEX_DB.prepare(
    `SELECT item_id, position FROM pins INDEXED BY pins_person WHERE person_id = ?
     ORDER BY position, pinned_at LIMIT ${PINS_MAX}`,
  )
    .bind(personId)
    .all<PinRow>();
  return results;
}

/** The pins the person can still open, in their order (one app's for an app acting for them). */
async function visiblePinRows(
  env: Env,
  person: Person,
  app: App | null | undefined = person.app,
): Promise<ItemRow[]> {
  const q = buildPinsQuery(person, Date.now(), app);
  return (
    await env.INDEX_DB.prepare(q.sql)
      .bind(...q.args)
      .all<ItemRow>()
  ).results;
}

/** Pins it last, while the person has fewer than PINS_MAX: whether a row went in. */
async function append(env: Env, person: Person, itemId: string): Promise<boolean> {
  const res = await env.INDEX_DB.prepare(
    `INSERT INTO pins (person_id, item_id, position, pinned_at)
     SELECT ?, ?, COALESCE(MAX(position), -1) + 1, ? FROM pins WHERE person_id = ?
     HAVING COUNT(*) < ${PINS_MAX}
     ON CONFLICT (person_id, item_id) DO NOTHING`,
  )
    .bind(person.id, itemId, Date.now(), person.id)
    .run();
  return (res.meta.changes ?? 0) > 0;
}

const pinsFull = (pins: readonly string[]) =>
  json({ error: 'pins_full', pins: [...pins] }, { status: 409 });

/** PUT /pins/:itemId. */
async function pin(ctx: PersonContext, itemId: string): Promise<Response> {
  const { request, env, person } = ctx;
  const db = env.INDEX_DB;
  const body = await readObject(request);
  if (!body) return badRequest();
  const replace = body.replace ?? null;
  if (replace !== null && !isId(replace)) return badRequest();
  const reach = await reachesItem(env, person, itemId, { live: true });
  if (reach === 'archived') return archivedRefusal();
  if (!reach) return notFound();

  const stored = await storedPins(env, person.id);
  if (stored.some((p) => p.item_id === itemId)) return noContent();
  try {
    const swapped = replace ? stored.find((p) => p.item_id === replace) : undefined;
    if (swapped) {
      // Both in one batch: the replaced pin goes and this one takes its place.
      await db.batch([
        db.prepare('DELETE FROM pins WHERE person_id = ? AND item_id = ?').bind(person.id, replace),
        db
          .prepare(
            `INSERT INTO pins (person_id, item_id, position, pinned_at) VALUES (?, ?, ?, ?)
             ON CONFLICT (person_id, item_id) DO NOTHING`,
          )
          .bind(person.id, itemId, swapped.position, Date.now()),
      ]);
      return noContent();
    }
    if (await append(env, person, itemId)) return noContent();
    // Full, or pinned a moment ago by another request. Pins the person can no longer open (a team left, an item in
    // the Trash or Archived) still hold a place; they go first, and the pin is tried once more.
    const visible = await visiblePinRows(env, person, null);
    if (visible.some((r) => r.id === itemId)) return noContent();
    const gone = stored.filter((p) => !visible.some((r) => r.id === p.item_id));
    if (gone.length > 0) {
      await db
        .prepare(
          'DELETE FROM pins WHERE person_id = ? AND item_id IN (SELECT value FROM json_each(?))',
        )
        .bind(person.id, JSON.stringify(gone.map((p) => p.item_id)))
        .run();
      if (await append(env, person, itemId)) return noContent();
    }
  } catch (err) {
    if (isForeignKeyError(err)) return notFound();
    if (!isTriggerFull(err)) throw err;
  }
  return pinsFull((await visiblePinRows(env, person)).map((r) => r.id));
}

/** PUT /pins `{order}`: the named pins first in that order, the rest after them in theirs. */
async function order(ctx: PersonContext): Promise<Response> {
  const { request, env, person } = ctx;
  const body = await readObject(request);
  const asked = body?.order;
  if (!Array.isArray(asked) || asked.length > PINS_MAX || !asked.every(isId)) {
    return badRequest('invalid_order');
  }
  const stored = (await storedPins(env, person.id)).map((p) => p.item_id);
  const pinned = new Set(stored);
  const named = [...new Set(asked as string[])].filter((id) => pinned.has(id));
  const next = [...named, ...stored.filter((id) => !named.includes(id))];
  if (next.length === 0) return noContent();
  // One statement: each pin's place is its index in `next`.
  await env.INDEX_DB.prepare(
    `UPDATE pins SET position = (SELECT CAST(o.key AS INTEGER) FROM json_each(?1) o WHERE o.value = pins.item_id)
     WHERE person_id = ?2 AND item_id IN (SELECT value FROM json_each(?1))`,
  )
    .bind(JSON.stringify(next), person.id)
    .run();
  return noContent();
}

export async function handlePins(ctx: PersonContext): Promise<Response> {
  const { request, env, segments, person } = ctx;
  const method = request.method;
  if (segments.length === 1) {
    if (method === 'GET') {
      return json({ pins: await decorate(env, person, await visiblePinRows(env, person)) });
    }
    if (method === 'PUT') return order(ctx);
    return notFound();
  }
  if (segments.length !== 2 || !isId(segments[1])) return notFound();
  const itemId = segments[1];
  if (method === 'PUT') return pin(ctx, itemId);
  if (method === 'DELETE') {
    await env.INDEX_DB.prepare('DELETE FROM pins WHERE person_id = ? AND item_id = ?')
      .bind(person.id, itemId)
      .run();
    return noContent();
  }
  return notFound();
}

/** PUT and DELETE /home-layout: the person's layout of Home's movable widgets, or back to the default. */
export async function handleHomeLayout(ctx: PersonContext): Promise<Response> {
  const { request, env, segments, person } = ctx;
  if (segments.length !== 1) return notFound();
  const db = env.INDEX_DB;
  if (request.method === 'PUT') {
    const body = await readObject(request);
    if (!body || !isHomeLayout(body)) return badRequest('invalid_layout');
    await db
      .prepare(
        `INSERT INTO home_layouts (person_id, layout, updated_at) VALUES (?, ?, ?)
         ON CONFLICT (person_id) DO UPDATE SET layout = excluded.layout, updated_at = excluded.updated_at`,
      )
      .bind(person.id, JSON.stringify({ main: body.main, side: body.side }), Date.now())
      .run();
    return noContent();
  }
  if (request.method === 'DELETE') {
    await db.prepare('DELETE FROM home_layouts WHERE person_id = ?').bind(person.id).run();
    return noContent();
  }
  return notFound();
}
