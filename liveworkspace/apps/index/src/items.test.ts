// Items over HTTP: who gets in, making, reading, renaming and moving, the Trash and purging, copies,
// opens, and grants an app can check.
import { createGrantVerifier, type GrantResponse, type Item } from '@liveworkspace/index-client';
import { createLocalJWKSet, type JWK } from 'jose';
import { NAME_MAX_LENGTH } from '@liveworkspace/model-core/names';
import { describe, expect, it } from 'vitest';
import worker from './index';
import { testDb } from './test-sqlite-d1';
import {
  AUDIENCE,
  BASE,
  body,
  call,
  h,
  makeItem,
  person,
  settle,
  token,
  useHarness,
} from './test-support';

useHarness();

type ItemBody = { item: Item };

describe('who gets in', () => {
  it('refuses a person route without a token, or with a bad one', async () => {
    expect((await call('/items')).status).toBe(401);
    expect(await body(await call('/items'))).toEqual({ error: 'unauthorized' });
    const wrongAud = await token('user_a', { aud: 'https://example.com/api' });
    expect((await call('/items', { auth: wrongAud })).status).toBe(401);
    const expired = await token('user_a', { exp: '-1m' });
    expect((await call('/items', { auth: expired })).status).toBe(401);
    expect((await call('/items', { auth: 'garbage' })).status).toBe(401);
  });

  it('lets an account and a guest in', async () => {
    const ada = await person('user_a');
    expect((await call('/items', { auth: ada.auth })).status).toBe(200);
    const guest = await person('guest_1234', { guest: true });
    const item = await makeItem(guest.auth);
    expect(item.ownerId).toBe('guest_1234');
  });

  it('answers paths outside /api/index and unknown routes as missing', async () => {
    const ctx = { waitUntil: () => {} } as unknown as ExecutionContext;
    const res = await worker.fetch(
      new Request('https://liveworkspace.app/api/other'),
      h.db.env,
      ctx,
    );
    expect(res.status).toBe(404);
    const ada = await person('user_a');
    expect((await call('/nowhere', { auth: ada.auth })).status).toBe(404);
  });

  it('answers everything as missing when switched off', async () => {
    const off = testDb({ INDEX_ENABLED: 'off' });
    expect((await call('/jwks', { env: off.env })).status).toBe(404);
  });
});

describe('making and reading an item', () => {
  it('makes an item with a grant for its owner', async () => {
    const ada = await person('user_a');
    const res = await call('/items', {
      method: 'POST',
      auth: ada.auth,
      body: { app: 'livedesign', title: '  Logo  ', intent: 'logo', source: 'person' },
    });
    expect(res.status).toBe(201);
    const out = await body<{ item: Item; grant: GrantResponse }>(res);
    expect(out.item).toMatchObject({
      app: 'livedesign',
      kind: 'design',
      title: 'Logo',
      ownerId: 'user_a',
      teamId: null,
      folderId: null,
      intent: 'logo',
      source: 'person',
      access: 'edit',
      lastOpenedAt: null,
      sharedVia: null,
      summary: {},
    });
    expect(out.item.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(out.grant).toMatchObject({ level: 'edit', tabId: null });
    expect(out.grant.expiresAt).toBeGreaterThan(Date.now() + 9 * 60 * 1000);
  });

  it('refuses a bad app, title, source, team or folder', async () => {
    const ada = await person('user_a', { teams: [{ id: 'team1' }] });
    const post = (b: unknown) => call('/items', { method: 'POST', auth: ada.auth, body: b });
    expect(await body(await post({ app: 'nope' }))).toEqual({ error: 'invalid_app' });
    expect(await body(await post({ app: 'liveplanner', title: '   ' }))).toEqual({
      error: 'invalid_title',
    });
    expect((await post({ app: 'liveplanner', source: 'robot' })).status).toBe(400);
    const res = await post({ app: 'liveplanner', teamId: 'team2' });
    expect(res.status).toBe(403);
    expect(await body(res)).toEqual({ error: 'not_team_member' });
    expect((await post({ app: 'liveplanner', folderId: 'missing' })).status).toBe(404);
    expect((await post({ app: 'liveplanner', teamId: 'team1' })).status).toBe(201);
  });

  it('takes the id a client minted, once', async () => {
    const ada = await person('user_a');
    const bob = await person('user_b');
    const id = '6f9d1d5e-2a7b-4c1e-9d3a-0b8e5f7a1c2d';
    const post = (auth: string, b: unknown) => call('/items', { method: 'POST', auth, body: b });
    const made = await post(ada.auth, { app: 'liveplanner', id });
    expect(made.status).toBe(201);
    expect((await body<{ item: Item }>(made)).item.id).toBe(id);
    // Taken, by anyone: the row is never handed over.
    const again = await post(bob.auth, { app: 'liveplanner', id });
    expect(again.status).toBe(409);
    expect(await body(again)).toEqual({ error: 'item_exists' });
    expect((await post(ada.auth, { app: 'liveplanner', id: '' })).status).toBe(400);
    expect((await post(ada.auth, { app: 'liveplanner', id: 7 })).status).toBe(400);
  });

  it('files into a folder only in the same scope', async () => {
    const ada = await person('user_a', { teams: [{ id: 'team1' }] });
    const folder = await body<{ folder: { id: string } }>(
      await call('/folders', { method: 'POST', auth: ada.auth, body: { name: 'Mine' } }),
    );
    const res = await call('/items', {
      method: 'POST',
      auth: ada.auth,
      body: { app: 'liveplanner', teamId: 'team1', folderId: folder.folder.id },
    });
    expect(await body(res)).toEqual({ error: 'folder_not_found' });
    expect((await makeItem(ada.auth, { folderId: folder.folder.id })).folderId).toBe(
      folder.folder.id,
    );
  });

  it('shows an item to its owner and team, and to nobody else', async () => {
    const ada = await person('user_a', { teams: [{ id: 'team1' }] });
    const bob = await person('user_b', { teams: [{ id: 'team1' }] });
    const eve = await person('user_e');
    const mine = await makeItem(ada.auth);
    const team = await makeItem(ada.auth, { teamId: 'team1' });
    expect((await call(`/items/${mine.id}`, { auth: bob.auth })).status).toBe(404);
    const seen = await body<ItemBody>(await call(`/items/${team.id}`, { auth: bob.auth }));
    expect(seen.item).toMatchObject({ access: 'edit', teamId: 'team1' });
    expect((await call(`/items/${team.id}`, { auth: eve.auth })).status).toBe(404);
    expect((await call(`/items/${team.id}`)).status).toBe(401);
    expect((await call('/items/missing', { auth: ada.auth })).status).toBe(404);
  });

  it('gives no owner rights over a team item once its maker has left the team', async () => {
    const ada = await person('user_a', { teams: [{ id: 'team1' }] });
    const bob = await person('user_b', { teams: [{ id: 'team1' }] });
    const team = await makeItem(ada.auth, { teamId: 'team1', title: 'Team plan' });
    const own = await makeItem(ada.auth, { title: 'Mine' });
    // Removed: their token no longer names the team, and accounts says they are in none.
    h.appAnswer = (c) =>
      c.url.endsWith('/api/account/index/teams')
        ? Response.json({ teams: [] })
        : new Response(null, { status: 200 });
    const gone = await person('user_a');
    expect((await call(`/items/${team.id}`, { auth: gone.auth })).status).toBe(404);
    const grant = await call(`/items/${team.id}/grant`, { method: 'POST', auth: gone.auth });
    expect(grant.status).toBe(404);
    const rename = await call(`/items/${team.id}`, {
      method: 'PATCH',
      auth: gone.auth,
      body: { title: 'Taken' },
    });
    expect(rename.status).toBe(404);
    expect((await call(`/items/${team.id}/share`, { auth: gone.auth })).status).toBe(404);
    expect((await call(`/items/${team.id}`, { method: 'DELETE', auth: gone.auth })).status).toBe(
      404,
    );
    // Nor in their lists; their own items are untouched.
    const listed = await body<{ items: Item[] }>(await call('/items', { auth: gone.auth }));
    expect(listed.items.map((i) => i.id)).toEqual([own.id]);
    const mine = await body<{ items: Item[] }>(await call('/items?owner=me', { auth: gone.auth }));
    expect(mine.items.map((i) => i.id)).toEqual([own.id]);
    // The team keeps it, run by those still in it.
    const kept = await body<ItemBody>(await call(`/items/${team.id}`, { auth: bob.auth }));
    expect(kept.item).toMatchObject({ access: 'edit', teamId: 'team1', title: 'Team plan' });
  });
});

describe('renaming and moving', () => {
  it('renames, bumping updatedAt, and moves without bumping it', async () => {
    const ada = await person('user_a');
    const item = await makeItem(ada.auth);
    h.db.sql.prepare('UPDATE items SET updated_at = 1 WHERE id = ?').run(item.id);
    const renamed = await body<ItemBody>(
      await call(`/items/${item.id}`, {
        method: 'PATCH',
        auth: ada.auth,
        body: { title: 'Plan B' },
      }),
    );
    expect(renamed.item.title).toBe('Plan B');
    expect(renamed.item.updatedAt).toBeGreaterThan(1);
    h.db.sql.prepare('UPDATE items SET updated_at = 1 WHERE id = ?').run(item.id);
    const folder = await body<{ folder: { id: string } }>(
      await call('/folders', { method: 'POST', auth: ada.auth, body: { name: 'F' } }),
    );
    const moved = await body<ItemBody>(
      await call(`/items/${item.id}`, {
        method: 'PATCH',
        auth: ada.auth,
        body: { folderId: folder.folder.id },
      }),
    );
    expect(moved.item).toMatchObject({ folderId: folder.folder.id, updatedAt: 1 });
  });

  it('moves into and out of a team only for joined members', async () => {
    const ada = await person('user_a', { teams: [{ id: 'team1' }] });
    const bob = await person('user_b', { teams: [{ id: 'team1' }] });
    const item = await makeItem(ada.auth);
    const bad = await call(`/items/${item.id}`, {
      method: 'PATCH',
      auth: ada.auth,
      body: { teamId: 'team9' },
    });
    expect(await body(bad)).toEqual({ error: 'not_team_member' });
    const inTeam = await body<ItemBody>(
      await call(`/items/${item.id}`, {
        method: 'PATCH',
        auth: ada.auth,
        body: { teamId: 'team1' },
      }),
    );
    expect(inTeam.item.teamId).toBe('team1');
    expect(h.db.sql.prepare('SELECT scope FROM items WHERE id = ?').get(item.id)).toEqual({
      scope: 't:team1',
    });
    // Bob takes it out of the team: it becomes his.
    const out = await body<ItemBody>(
      await call(`/items/${item.id}`, { method: 'PATCH', auth: bob.auth, body: { teamId: null } }),
    );
    expect(out.item).toMatchObject({ teamId: null, ownerId: 'user_b' });
    expect((await call(`/items/${item.id}`, { auth: ada.auth })).status).toBe(404);
  });

  it('refuses a title that is not text or has nothing in it', async () => {
    const ada = await person('user_a');
    const item = await makeItem(ada.auth);
    for (const title of ['   ', 7]) {
      const res = await call(`/items/${item.id}`, {
        method: 'PATCH',
        auth: ada.auth,
        body: { title },
      });
      expect(await body(res)).toEqual({ error: 'invalid_title' });
    }
  });

  // The one name cap (model-core's NAME_MAX_LENGTH, 60): the index shortens a title past it the way each app
  // does, so the editor header and the Explorer show the same name. docs/specs/004-index/blueprints/items.md.
  it('shortens a title past the cap on create and rename, and leaves one at the cap whole', async () => {
    const ada = await person('user_a');
    const atCap = 'x'.repeat(NAME_MAX_LENGTH);
    const made = await makeItem(ada.auth, { title: atCap });
    expect(made.title).toBe(atCap);
    const long = 'word '.repeat(200);
    const created = await makeItem(ada.auth, { title: long });
    expect([...String(created.title)].length).toBeLessThanOrEqual(NAME_MAX_LENGTH);
    expect(String(created.title).endsWith('…')).toBe(true);
    const res = await call(`/items/${made.id}`, {
      method: 'PATCH',
      auth: ada.auth,
      body: { title: 'y'.repeat(5000) },
    });
    expect(res.status).toBe(200);
    expect([...(await body<ItemBody>(res)).item.title].length).toBe(NAME_MAX_LENGTH);
  });

  it('never rewrites a stored title: an echo of it comes back as it is', async () => {
    const ada = await person('user_a');
    const item = await makeItem(ada.auth);
    const old = 'z'.repeat(300);
    h.db.sql.prepare('UPDATE items SET title = ? WHERE id = ?').run(old, item.id);
    const res = await call(`/items/${item.id}`, {
      method: 'PATCH',
      auth: ada.auth,
      body: { title: old },
    });
    expect((await body<ItemBody>(res)).item.title).toBe(old);
  });
});

describe('the Trash', () => {
  it('trashes and restores, and only the owner or team may', async () => {
    const ada = await person('user_a');
    const eve = await person('user_e');
    const item = await makeItem(ada.auth);
    expect((await call(`/items/${item.id}`, { method: 'DELETE', auth: eve.auth })).status).toBe(
      404,
    );
    expect((await call(`/items/${item.id}`, { method: 'DELETE', auth: ada.auth })).status).toBe(
      204,
    );
    const trashed = await body<ItemBody>(await call(`/items/${item.id}`, { auth: ada.auth }));
    expect(trashed.item).toMatchObject({ trashReason: 'deleted' });
    expect(trashed.item.trashedAt).not.toBeNull();
    const list = await body<{ items: Item[] }>(await call('/trash', { auth: ada.auth }));
    expect(list.items.map((i) => i.id)).toEqual([item.id]);
    const restored = await body<ItemBody>(
      await call(`/items/${item.id}/restore`, { method: 'POST', auth: ada.auth }),
    );
    expect(restored.item).toMatchObject({ trashedAt: null, trashReason: null });
  });

  it('refuses a Trash door’s restore or purge of a live item, and stays idempotent without one', async () => {
    const ada = await person('user_a');
    const item = await makeItem(ada.auth);
    const restore = (q = '') =>
      call(`/items/${item.id}/restore${q}`, { method: 'POST', auth: ada.auth });
    const refused = await restore('?from=trash');
    expect(refused.status).toBe(409);
    expect(await refused.json()).toEqual({ error: 'not_trashed' });
    // The Explorer's and the editors' restore of a live item still answers it, unchanged.
    expect((await restore()).status).toBe(200);
    const purge = await call(`/items/${item.id}?permanent=true&from=trash`, {
      method: 'DELETE',
      auth: ada.auth,
    });
    expect(purge.status).toBe(409);
    expect(await purge.json()).toEqual({ error: 'not_trashed' });
    expect(h.db.sql.prepare('SELECT COUNT(*) AS n FROM items').get()).toEqual({ n: 1 });
    expect(h.appCalls).toHaveLength(0);
    // In the Trash, both doors act.
    await call(`/items/${item.id}`, { method: 'DELETE', auth: ada.auth });
    expect((await restore('?from=trash')).status).toBe(200);
    await call(`/items/${item.id}`, { method: 'DELETE', auth: ada.auth });
    expect(
      (
        await call(`/items/${item.id}?permanent=true&from=trash`, {
          method: 'DELETE',
          auth: ada.auth,
        })
      ).status,
    ).toBe(204);
  });

  it('answers a delete door’s 410 for an item already in the Trash, keeping its purge clock', async () => {
    const ada = await person('user_a');
    const item = await makeItem(ada.auth);
    const del = () => call(`/items/${item.id}?from=live`, { method: 'DELETE', auth: ada.auth });
    expect((await del()).status).toBe(204);
    const first = h.db.sql.prepare('SELECT trashed_at FROM items').get() as { trashed_at: number };
    const again = await del();
    expect(again.status).toBe(410);
    expect(await again.json()).toEqual({ error: 'trashed' });
    expect(h.db.sql.prepare('SELECT trashed_at FROM items').get()).toEqual(first);
    // Without it, the Explorer's delete of one already there still answers 204.
    expect((await call(`/items/${item.id}`, { method: 'DELETE', auth: ada.auth })).status).toBe(
      204,
    );
  });

  it('keeps the reason an app gives for an empty item', async () => {
    const ada = await person('user_a');
    const item = await makeItem(ada.auth);
    await call(`/items/${item.id}?reason=empty`, { method: 'DELETE', auth: ada.auth });
    expect(h.db.sql.prepare('SELECT trash_reason FROM items').get()).toEqual({
      trash_reason: 'empty',
    });
  });

  it('purges for good, asking the app to drop the content', async () => {
    const ada = await person('user_a');
    const item = await makeItem(ada.auth);
    h.db.sql
      .prepare('INSERT INTO opens (person_id, item_id, last_opened_at) VALUES (?, ?, 1)')
      .run('user_a', item.id);
    const res = await call(`/items/${item.id}?permanent=true`, {
      method: 'DELETE',
      auth: ada.auth,
    });
    expect(res.status).toBe(204);
    await settle();
    expect(h.db.sql.prepare('SELECT COUNT(*) AS n FROM items').get()).toEqual({ n: 0 });
    expect(h.db.sql.prepare('SELECT COUNT(*) AS n FROM opens').get()).toEqual({ n: 0 });
    expect(h.appCalls).toHaveLength(1);
    expect(h.appCalls[0]).toMatchObject({
      method: 'DELETE',
      url: `https://liveplanner.app/api/internal/items/${item.id}`,
    });
    expect(h.appCalls[0]!.headers.get('Authorization')).toBe('Bearer lp-key');
    expect(h.appCalls[0]!.headers.get('X-Index-App')).toBe('liveplanner');
    expect(h.db.sql.prepare('SELECT COUNT(*) AS n FROM purge_tombstones').get()).toEqual({ n: 0 });
  });

  it('sends a team item a joined teammate takes offline to the team Trash; its owner’s goes for good', async () => {
    const ada = await person('user_owner', { teams: [{ id: 'team_off' }] });
    const cy = await person('user_mate', { teams: [{ id: 'team_off' }] });
    const shared = await makeItem(ada.auth, { title: 'Team plan', teamId: 'team_off' });
    const res = await call(`/items/${shared.id}?permanent=true&reason=offline`, {
      method: 'DELETE',
      auth: cy.auth,
    });
    expect(res.status).toBe(204);
    await settle();
    const kept = await body<ItemBody>(await call(`/items/${shared.id}`, { auth: ada.auth }));
    expect(kept.item).toMatchObject({ trashReason: 'deleted' });
    expect(kept.item.trashedAt).not.toBeNull();
    // Not purged: the app hears only that it stands in the Trash.
    expect(h.appCalls.map((c) => [c.method, c.url.split('/api/internal')[1]])).toEqual([
      ['POST', `/items/${shared.id}/standing`],
    ]);
    const trash = await body<{ items: Item[] }>(
      await call('/trash?team=team_off', { auth: ada.auth }),
    );
    expect(trash.items.map((i) => i.id)).toEqual([shared.id]);

    const own = await makeItem(ada.auth, { title: 'Mine', teamId: 'team_off' });
    await call(`/items/${own.id}?permanent=true&reason=offline`, {
      method: 'DELETE',
      auth: ada.auth,
    });
    await settle();
    expect(h.db.sql.prepare('SELECT COUNT(*) AS n FROM items WHERE id = ?').get(own.id)).toEqual({
      n: 0,
    });
  });

  it('keeps a tombstone when the app cannot be reached', async () => {
    const ada = await person('user_a');
    const item = await makeItem(ada.auth);
    h.appAnswer = () => new Response('down', { status: 503 });
    await call(`/items/${item.id}?permanent=true`, { method: 'DELETE', auth: ada.auth });
    await settle();
    expect(
      h.db.sql.prepare('SELECT item_id, attempts, last_error FROM purge_tombstones').get(),
    ).toEqual({ item_id: item.id, attempts: 1, last_error: 'status_503' });
  });

  // The app keeps content by item id and serves it to whoever the index says may read the item. Until the app has
  // dropped a purged item's content, a new item under that id would hand it over (one-explorer-contracts.md "Purged").
  it('makes no item under a purged id while its app still holds the content', async () => {
    const ada = await person('user_a');
    const eve = await person('user_e');
    const item = await makeItem(ada.auth);
    h.appAnswer = () => new Response('down', { status: 503 });
    await call(`/items/${item.id}?permanent=true`, { method: 'DELETE', auth: ada.auth });
    await settle();
    const post = (auth: string) =>
      call('/items', { method: 'POST', auth, body: { app: 'liveplanner', id: item.id } });
    const count = (sql: string) => (h.db.sql.prepare(sql).get(item.id) as { n: number }).n;
    const events = count('SELECT COUNT(*) AS n FROM events WHERE item_id = ?');
    // Anyone who knew the id, and its old owner alike: nothing is made, and no event says it was.
    for (const auth of [eve.auth, ada.auth]) {
      const res = await post(auth);
      expect(res.status).toBe(409);
      expect(await body(res)).toEqual({ error: 'item_purging' });
    }
    expect(count('SELECT COUNT(*) AS n FROM items WHERE id = ?')).toBe(0);
    expect(count('SELECT COUNT(*) AS n FROM events WHERE item_id = ?')).toBe(events);
    expect(count('SELECT COUNT(*) AS n FROM purge_tombstones WHERE item_id = ?')).toBe(1);
    // An id nobody purged is untouched by the rule.
    expect((await makeItem(eve.auth)).id).not.toBe(item.id);
  });

  it('asks the app to drop a purged id at once when it is named again, then makes the item', async () => {
    const ada = await person('user_a');
    const item = await makeItem(ada.auth);
    h.appAnswer = () => new Response('down', { status: 503 });
    await call(`/items/${item.id}?permanent=true`, { method: 'DELETE', auth: ada.auth });
    await settle();
    // The app is back: the create has it drop the old content first, so the new item starts empty.
    const asked: string[] = [];
    h.appAnswer = (sent) => {
      asked.push(`${sent.method} ${new URL(sent.url).pathname}`);
      return new Response(null, { status: 204 });
    };
    const res = await call('/items', {
      method: 'POST',
      auth: ada.auth,
      body: { app: 'liveplanner', id: item.id, synced: true },
    });
    expect(res.status).toBe(201);
    expect(
      asked.filter((a) => a.startsWith('DELETE') && a.endsWith(`/items/${item.id}`)),
    ).toHaveLength(1);
    expect(h.db.sql.prepare('SELECT COUNT(*) AS n FROM purge_tombstones').get()).toEqual({ n: 0 });
  });

  it('empties the Trash, personal or a team’s', async () => {
    const ada = await person('user_a', { teams: [{ id: 'team1' }] });
    const a = await makeItem(ada.auth);
    const b = await makeItem(ada.auth, { teamId: 'team1' });
    const keep = await makeItem(ada.auth);
    for (const id of [a.id, b.id]) await call(`/items/${id}`, { method: 'DELETE', auth: ada.auth });
    const res = await call('/trash', { method: 'DELETE', auth: ada.auth });
    expect(await body(res)).toEqual({ purged: 1 });
    expect(
      (await body(await call('/trash?team=team1', { method: 'DELETE', auth: ada.auth }))).purged,
    ).toBe(1);
    expect((await call('/trash?team=team9', { method: 'DELETE', auth: ada.auth })).status).toBe(
      403,
    );
    await settle();
    expect(h.db.sql.prepare('SELECT id FROM items').all()).toEqual([{ id: keep.id }]);
  });

  it('empties one app’s Trash only, when asked for that app', async () => {
    const ada = await person('user_a');
    const plan = await makeItem(ada.auth);
    const canvas = await makeItem(ada.auth, { app: 'livediagram' });
    for (const id of [plan.id, canvas.id])
      await call(`/items/${id}`, { method: 'DELETE', auth: ada.auth });
    const res = await call('/trash?app=liveplanner', { method: 'DELETE', auth: ada.auth });
    expect(await body(res)).toEqual({ purged: 1 });
    await settle();
    expect(h.db.sql.prepare('SELECT id FROM items').all()).toEqual([{ id: canvas.id }]);
    expect((await call('/trash?app=nope', { method: 'DELETE', auth: ada.auth })).status).toBe(400);
  });
});

describe('copies', () => {
  it('makes the row, then asks the app to copy the content', async () => {
    const ada = await person('user_a');
    const item = await makeItem(ada.auth, { title: 'Roadmap' });
    const res = await call(`/items/${item.id}/copy`, { method: 'POST', auth: ada.auth, body: {} });
    expect(res.status).toBe(201);
    const copy = (await body<ItemBody>(res)).item;
    expect(copy).toMatchObject({ title: 'Roadmap (copy)', ownerId: 'user_a', access: 'edit' });
    expect(h.appCalls[0]).toMatchObject({
      method: 'POST',
      url: `https://liveplanner.app/api/internal/items/${item.id}/copy-to/${copy.id}`,
      // The row's title too, so the copy opens with the name the Explorer lists (#671).
      body: { tabId: null, by: 'user_a', code: null, ip: null, title: 'Roadmap (copy)' },
    });
    // A copy of a long name is cut so the whole fits the cap and still says (copy).
    h.db.sql.prepare('UPDATE items SET title = ? WHERE id = ?').run('q'.repeat(300), item.id);
    const longCopy = await call(`/items/${item.id}/copy`, {
      method: 'POST',
      auth: ada.auth,
      body: {},
    });
    const longTitle = (await body<ItemBody>(longCopy)).item.title;
    expect([...longTitle].length).toBeLessThanOrEqual(NAME_MAX_LENGTH);
    expect(longTitle.endsWith('… (copy)')).toBe(true);
    await call(`/items/${item.id}/copy`, {
      method: 'POST',
      auth: ada.auth,
      body: { title: 'c'.repeat(200) },
    });
    expect([...(h.appCalls[2]!.body as { title: string }).title].length).toBe(NAME_MAX_LENGTH);
    h.appCalls.length = 1;
    // A copy named by its maker carries that name.
    await call(`/items/${item.id}/copy`, {
      method: 'POST',
      auth: ada.auth,
      body: { title: 'Roadmap 2027' },
    });
    expect((h.appCalls[1]!.body as { title: string }).title).toBe('Roadmap 2027');
  });

  it("names the copier's address to the app: their router's word for it, else the connection's", async () => {
    const ada = await person('user_a');
    const item = await makeItem(ada.auth, { title: 'Roadmap' });
    await call(`/items/${item.id}/copy`, {
      method: 'POST',
      auth: ada.auth,
      body: {},
      headers: { 'X-Liveworkspace-Client-IP': '198.51.100.7', 'CF-Connecting-IP': '2a06:98c0::1' },
    });
    await call(`/items/${item.id}/copy`, {
      method: 'POST',
      auth: ada.auth,
      body: {},
      headers: { 'CF-Connecting-IP': '203.0.113.9' },
    });
    expect(h.appCalls.map((c) => (c.body as { ip: string | null }).ip)).toEqual([
      '198.51.100.7',
      '203.0.113.9',
    ]);
  });

  it("believes a named address only beside the routers' secret, once the index has one", async () => {
    const ada = await person('user_a');
    const item = await makeItem(ada.auth, { title: 'Roadmap' });
    const env = { ...h.db.env, WORKSPACE_PROXY_SECRET: 'router-secret' };
    const named = {
      'X-Liveworkspace-Client-IP': '198.51.100.7',
      'CF-Connecting-IP': '203.0.113.9',
    };
    for (const proof of ['router-secret', 'guess']) {
      await call(`/items/${item.id}/copy`, {
        method: 'POST',
        auth: ada.auth,
        body: {},
        env,
        headers: { ...named, 'X-Liveworkspace-Proxy-Secret': proof },
      });
    }
    expect(h.appCalls.map((c) => (c.body as { ip: string | null }).ip)).toEqual([
      '198.51.100.7',
      '203.0.113.9',
    ]);
  });

  it('removes the row and answers 502 when the app fails', async () => {
    const ada = await person('user_a');
    const item = await makeItem(ada.auth);
    h.appAnswer = () => new Response(null, { status: 500 });
    const res = await call(`/items/${item.id}/copy`, {
      method: 'POST',
      auth: ada.auth,
      body: { title: 'Mine' },
    });
    expect(res.status).toBe(502);
    expect(await body(res)).toEqual({ error: 'copy_failed' });
    expect(h.db.sql.prepare('SELECT COUNT(*) AS n FROM items').get()).toEqual({ n: 1 });
  });

  it('answers 502 when the app has no origin configured', async () => {
    const ada = await person('user_a');
    const res = await call('/items', {
      method: 'POST',
      auth: ada.auth,
      body: { app: 'livedesign' },
    });
    const item = (await body<ItemBody>(res)).item;
    expect((await call(`/items/${item.id}/copy`, { method: 'POST', auth: ada.auth })).status).toBe(
      502,
    );
  });

  it('needs a person to own the copy', async () => {
    const ada = await person('user_a');
    const item = await makeItem(ada.auth);
    const link = await body<{ link: { code: string } }>(
      await call(`/items/${item.id}/share`, {
        method: 'POST',
        auth: ada.auth,
        body: { level: 'view' },
      }),
    );
    const res = await call(`/items/${item.id}/copy`, {
      method: 'POST',
      headers: { 'X-Share-Code': link.link.code },
    });
    expect(res.status).toBe(401);
  });
});

describe('opens', () => {
  it('records an open, at most once a minute', async () => {
    const ada = await person('user_a');
    const item = await makeItem(ada.auth);
    expect((await call(`/items/${item.id}/open`, { method: 'POST', auth: ada.auth })).status).toBe(
      204,
    );
    const first = h.db.sql.prepare('SELECT last_opened_at FROM opens').get() as {
      last_opened_at: number;
    };
    await call(`/items/${item.id}/open`, { method: 'POST', auth: ada.auth });
    expect(h.db.sql.prepare('SELECT last_opened_at FROM opens').get()).toEqual(first);
    const got = await body<ItemBody>(await call(`/items/${item.id}`, { auth: ada.auth }));
    expect(got.item.lastOpenedAt).toBe(first.last_opened_at);
  });

  it('debounces in SQL too, across isolates', async () => {
    const ada = await person('user_b');
    const item = await makeItem(ada.auth);
    const now = Date.now();
    h.db.sql
      .prepare('INSERT INTO opens (person_id, item_id, last_opened_at) VALUES (?, ?, ?)')
      .run('user_b', item.id, now - 10_000);
    await call(`/items/${item.id}/open`, { method: 'POST', auth: ada.auth });
    expect(h.db.sql.prepare('SELECT last_opened_at FROM opens').get()).toEqual({
      last_opened_at: now - 10_000,
    });
  });

  it('records nothing for a link visitor without identity', async () => {
    const ada = await person('user_a');
    const item = await makeItem(ada.auth);
    const link = await body<{ link: { code: string } }>(
      await call(`/items/${item.id}/share`, { method: 'POST', auth: ada.auth, body: {} }),
    );
    const res = await call(`/items/${item.id}/open`, {
      method: 'POST',
      headers: { 'X-Share-Code': link.link.code },
    });
    expect(res.status).toBe(204);
    expect(h.db.sql.prepare('SELECT COUNT(*) AS n FROM opens').get()).toEqual({ n: 0 });
  });
});

describe('grants', () => {
  async function verifierFor(app: 'liveplanner' | 'livediagram') {
    const jwks = await body<{ keys: JWK[] }>(await call('/jwks'));
    return createGrantVerifier({
      jwksUrl: `${BASE}/jwks`,
      audience: app,
      issuer: 'https://liveworkspace.app/api/index',
      keys: createLocalJWKSet(jwks),
    });
  }

  it('publishes its public key, cacheable, without the private part', async () => {
    const res = await call('/jwks');
    expect(res.headers.get('Cache-Control')).toBe('public, max-age=300');
    const jwks = await body<{ keys: JWK[] }>(res);
    expect(jwks.keys).toHaveLength(1);
    expect(jwks.keys[0]).toMatchObject({ kty: 'EC', crv: 'P-256', kid: 'grant-1', alg: 'ES256' });
    expect(jwks.keys[0]!.d).toBeUndefined();
  });

  it('grants the owner edit, checkable offline by the app', async () => {
    const ada = await person('user_a');
    const item = await makeItem(ada.auth);
    const res = await call(`/items/${item.id}/grant`, { method: 'POST', auth: ada.auth });
    const grant = await body<GrantResponse>(res);
    const claims = await (await verifierFor('liveplanner'))(grant.grant);
    expect(claims).toMatchObject({
      aud: 'liveplanner',
      sub: 'user_a',
      item: item.id,
      level: 'edit',
      tab: null,
      team: null,
      owner: 'user_a',
    });
    expect(claims!.exp - claims!.iat).toBe(600);
    // The signing moment to the millisecond, inside iat's second (Work Tracker 830).
    expect(Math.floor(claims!.iatMs! / 1000)).toBe(claims!.iat);
    expect(await (await verifierFor('livediagram'))(grant.grant)).toBeNull();
  });

  it('says so on the owner’s grant for an item in the Trash, and on nobody else’s; a restore drops it', async () => {
    const ada = await person('user_a');
    const item = await makeItem(ada.auth);
    const { link } = await body<{ link: { code: string } }>(
      await call(`/items/${item.id}/share`, { method: 'POST', auth: ada.auth, body: {} }),
    );
    const grantOf = async () =>
      body<GrantResponse>(
        await call(`/items/${item.id}/grant`, { method: 'POST', auth: ada.auth }),
      );
    expect((await grantOf()).trashed).toBeUndefined();
    await call(`/items/${item.id}`, { method: 'DELETE', auth: ada.auth });
    const trashed = await grantOf();
    expect(trashed.trashed).toBe(true);
    expect(await (await verifierFor('liveplanner'))(trashed.grant)).toMatchObject({
      trashed: true,
    });
    // A link reaches nothing in the Trash.
    const visitor = await call(`/items/${item.id}/grant`, {
      method: 'POST',
      headers: { 'X-Share-Code': link.code },
    });
    expect(visitor.status).toBe(404);
    await call(`/items/${item.id}/restore`, { method: 'POST', auth: ada.auth });
    const restored = await grantOf();
    expect(restored.trashed).toBeUndefined();
    expect(await (await verifierFor('liveplanner'))(restored.grant)).not.toHaveProperty('trashed');
  });

  it('grants a team member edit with the team named', async () => {
    const ada = await person('user_a', { teams: [{ id: 'team1' }] });
    const bob = await person('user_b', { teams: [{ id: 'team1', role: 'admin' }] });
    const item = await makeItem(ada.auth, { teamId: 'team1' });
    const grant = await body<GrantResponse>(
      await call(`/items/${item.id}/grant`, { method: 'POST', auth: bob.auth }),
    );
    expect(await (await verifierFor('liveplanner'))(grant.grant)).toMatchObject({
      sub: 'user_b',
      level: 'edit',
      team: 'team1',
      // The item's owner, not the caller: the item keeps it (@liveworkspace/index-app item-head.ts).
      owner: 'user_a',
    });
  });

  it('grants a link visitor the link’s level and tab', async () => {
    const ada = await person('user_a');
    const item = await makeItem(ada.auth);
    const { link } = await body<{ link: { code: string } }>(
      await call(`/items/${item.id}/share`, {
        method: 'POST',
        auth: ada.auth,
        body: { level: 'participate', tabId: 'tab-2' },
      }),
    );
    const grant = await body<GrantResponse>(
      await call(`/items/${item.id}/grant`, {
        method: 'POST',
        headers: { 'X-Share-Code': link.code },
      }),
    );
    expect(grant).toMatchObject({ level: 'participate', tabId: 'tab-2' });
    expect(await (await verifierFor('liveplanner'))(grant.grant)).toMatchObject({
      sub: `link:${link.code}`,
      level: 'participate',
      tab: 'tab-2',
    });
  });

  it('refuses grants outside development without a key, and makes one in development', async () => {
    const prod = testDb({ ENVIRONMENT: 'production' });
    expect((await call('/jwks', { env: prod.env })).status).toBe(503);
    const ada = await person('user_a');
    const res = await call('/items', {
      method: 'POST',
      auth: ada.auth,
      body: { app: 'liveplanner' },
      env: prod.env,
    });
    expect(await body(res)).toEqual({ error: 'grants_unavailable' });
    const dev = testDb();
    const jwks = await body<{ keys: JWK[] }>(await call('/jwks', { env: dev.env }));
    expect(jwks.keys[0]!.kid).toMatch(/^dev-/);
  });
});

describe('tokens', () => {
  it('accept any configured audience', async () => {
    const auth = await token('user_a', {
      aud: 'https://livediagram.app/api',
    });
    expect((await call('/items', { auth })).status).toBe(200);
    expect(AUDIENCE).not.toBe('https://livediagram.app/api');
  });
});
