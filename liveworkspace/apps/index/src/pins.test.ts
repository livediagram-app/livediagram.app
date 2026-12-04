// Home's pins and layout over HTTP (pins.ts; one-explorer-contracts.md "Home's dashboard"): pin, unpin, order and
// replace, at most six, only what the person can open (a Viewer through a link too), hidden once out of reach;
// the layout saved, refused and reset; both moved by a guest's sign-up.
import {
  HOME_LAYOUT_DEFAULT,
  PINS_MAX,
  type HomeDash,
  type Item,
} from '@liveworkspace/index-client';
import { describe, expect, it } from 'vitest';
import { body, call, h, makeItem, person, useHarness } from './test-support';

useHarness();

const pins = async (auth: string) =>
  (await body<{ pins: Item[] }>(await call('/pins', { auth }))).pins;
const titles = async (auth: string) => (await pins(auth)).map((i) => i.title);
const pin = (auth: string, id: string, replace?: string) =>
  call(`/pins/${id}`, { method: 'PUT', auth, body: replace ? { replace } : {} });
const dashOf = async (auth: string, query = 'view=recent&dash=1') =>
  (await body<{ dash: HomeDash }>(await call(`/items?${query}`, { auth }))).dash;

async function linkFor(ownerAuth: string, itemId: string, visitorAuth: string) {
  const made = await body<{ link: { code: string } }>(
    await call(`/items/${itemId}/share`, {
      method: 'POST',
      auth: ownerAuth,
      body: { level: 'view' },
    }),
  );
  await call(`/share/${made.link.code}`, { auth: visitorAuth });
  return made.link.code;
}

describe('pins', () => {
  it('pins last, in order, idempotently, and unpins', async () => {
    const ada = await person('user_pa');
    const [a, b, c] = [
      await makeItem(ada.auth, { title: 'A' }),
      await makeItem(ada.auth, { title: 'B' }),
      await makeItem(ada.auth, { title: 'C', app: 'livediagram' }),
    ];
    expect(await pins(ada.auth)).toEqual([]);
    for (const item of [a, b, c]) expect((await pin(ada.auth, item.id)).status).toBe(204);
    expect(await titles(ada.auth)).toEqual(['A', 'B', 'C']);
    // Again: nothing changes.
    expect((await pin(ada.auth, a.id)).status).toBe(204);
    expect(await titles(ada.auth)).toEqual(['A', 'B', 'C']);
    // Order: the named first, the rest after them in theirs; an id not pinned is ignored.
    const order = (o: unknown) =>
      call('/pins', { method: 'PUT', auth: ada.auth, body: { order: o } });
    expect((await order([c.id, 'not-pinned', a.id])).status).toBe(204);
    expect(await titles(ada.auth)).toEqual(['C', 'A', 'B']);
    for (const bad of ['x', [1], Array.from({ length: PINS_MAX + 1 }, (_, k) => `id${k}`)]) {
      const res = await order(bad);
      expect(res.status).toBe(400);
      expect(await body(res)).toEqual({ error: 'invalid_order' });
    }
    // Unpin, pinned or not.
    expect((await call(`/pins/${a.id}`, { method: 'DELETE', auth: ada.auth })).status).toBe(204);
    expect((await call(`/pins/${a.id}`, { method: 'DELETE', auth: ada.auth })).status).toBe(204);
    expect(await titles(ada.auth)).toEqual(['C', 'B']);
    // The dashboard reads the same pins, as full items.
    expect((await dashOf(ada.auth)).pins.map((i) => i.title)).toEqual(['C', 'B']);
    expect((await call('/pins', { method: 'POST', auth: ada.auth })).status).toBe(404);
    expect((await call('/pins')).status).toBe(401);
  });

  it('refuses a seventh with the pins, and replaces one in its place', async () => {
    const ada = await person('user_pb');
    const made: { id: string }[] = [];
    for (let k = 0; k < PINS_MAX + 1; k++) made.push(await makeItem(ada.auth, { title: `P${k}` }));
    for (const item of made.slice(0, PINS_MAX)) await pin(ada.auth, item.id);
    const seventh = made[PINS_MAX]!;
    const full = await pin(ada.auth, seventh.id);
    expect(full.status).toBe(409);
    expect(await body(full)).toEqual({
      error: 'pins_full',
      pins: made.slice(0, PINS_MAX).map((i) => i.id),
    });
    // A replace that is not pinned is the same answer.
    expect((await pin(ada.auth, seventh.id, seventh.id)).status).toBe(409);
    // Replacing the third: the seventh takes its place.
    expect((await pin(ada.auth, seventh.id, made[2]!.id)).status).toBe(204);
    expect(await titles(ada.auth)).toEqual(['P0', 'P1', 'P6', 'P3', 'P4', 'P5']);
    // A malformed replace.
    expect(
      (await call(`/pins/${made[2]!.id}`, { method: 'PUT', auth: ada.auth, body: { replace: 5 } }))
        .status,
    ).toBe(400);
  });

  it('never holds a seventh row, however it is written', async () => {
    const ada = await person('user_pc');
    const made: { id: string }[] = [];
    for (let k = 0; k < PINS_MAX + 2; k++) made.push(await makeItem(ada.auth, { title: `R${k}` }));
    // At once: six go in, the rest are refused.
    const answers = await Promise.all(made.map((item) => pin(ada.auth, item.id)));
    expect(answers.filter((r) => r.status === 204)).toHaveLength(PINS_MAX);
    expect(answers.filter((r) => r.status === 409)).toHaveLength(2);
    // The trigger refuses a seventh row from any writer.
    expect(() =>
      h.db.sql
        .prepare(
          `INSERT INTO pins (person_id, item_id, position, pinned_at) VALUES ('user_pc', ?, 9, 1)`,
        )
        .run(made.find((_, k) => answers[k]!.status === 409)!.id),
    ).toThrow(/pins_full/);
  });

  it('pins only what the person can open, at any level, and hides it once out of reach', async () => {
    const ada = await person('user_pd', { teams: [{ id: 'team_p' }] });
    const bob = await person('user_pe');
    const mine = await makeItem(ada.auth, { title: 'Mine' });
    const team = await makeItem(ada.auth, { title: 'Team', teamId: 'team_p' });
    const trashed = await makeItem(ada.auth, { title: 'Trashed' });
    const archived = await makeItem(ada.auth, { title: 'Archived' });

    // Someone else's item, and a missing one: 404 alike.
    expect((await pin(bob.auth, mine.id)).status).toBe(404);
    expect((await pin(bob.auth, 'nope')).status).toBe(404);
    // A Viewer through a link can pin it.
    await linkFor(ada.auth, mine.id, bob.auth);
    expect((await pin(bob.auth, mine.id)).status).toBe(204);
    const bobs = await pins(bob.auth);
    expect(bobs.map((i) => [i.title, i.access])).toEqual([['Mine', 'view']]);

    // In the Trash: 404. Archived: 409 archived.
    await call(`/items/${trashed.id}`, { method: 'DELETE', auth: ada.auth });
    expect((await pin(ada.auth, trashed.id)).status).toBe(404);
    await call(`/items/${archived.id}/archive`, { method: 'POST', auth: ada.auth });
    const refused = await pin(ada.auth, archived.id);
    expect(refused.status).toBe(409);
    expect(await body(refused)).toEqual({ error: 'archived' });

    // Pinned, then out of reach: the Trash, and a team left.
    for (const item of [mine, team]) await pin(ada.auth, item.id);
    expect(await titles(ada.auth)).toEqual(['Mine', 'Team']);
    const left = await person('user_pd');
    expect(await titles(left.auth)).toEqual(['Mine']);
    await call(`/items/${mine.id}`, { method: 'DELETE', auth: ada.auth });
    expect(await titles(ada.auth)).toEqual(['Team']);
    expect(await titles(bob.auth)).toEqual([]);
    // Back from the Trash, back on Home.
    await call(`/items/${mine.id}/restore`, { method: 'POST', auth: ada.auth });
    expect(await titles(ada.auth)).toEqual(['Mine', 'Team']);
  });

  it('makes room for a new pin by dropping the ones the person can no longer open', async () => {
    const ada = await person('user_pf');
    const made: { id: string }[] = [];
    for (let k = 0; k < PINS_MAX + 1; k++) made.push(await makeItem(ada.auth, { title: `G${k}` }));
    for (const item of made.slice(0, PINS_MAX)) await pin(ada.auth, item.id);
    await call(`/items/${made[1]!.id}`, { method: 'DELETE', auth: ada.auth });
    expect((await pin(ada.auth, made[PINS_MAX]!.id)).status).toBe(204);
    expect(await titles(ada.auth)).toEqual(['G0', 'G2', 'G3', 'G4', 'G5', 'G6']);
  });
});

describe("Home's layout", () => {
  it('saves a whole layout, refuses anything else, and resets', async () => {
    const ada = await person('user_pl');
    expect((await dashOf(ada.auth)).layout).toBeNull();
    const layout = { main: ['live', 'recent'], side: ['used', 'inbox'] };
    const put = (b: unknown) => call('/home-layout', { method: 'PUT', auth: ada.auth, body: b });
    expect((await put(layout)).status).toBe(204);
    expect((await dashOf(ada.auth)).layout).toEqual(layout);
    for (const bad of [
      { main: ['recent'], side: ['inbox', 'live'] },
      { main: ['recent', 'recent'], side: ['inbox', 'live', 'used'] },
      { main: ['recent', 'nope'], side: ['inbox', 'live', 'used'] },
      { main: 'recent', side: [] },
      [],
    ]) {
      const res = await put(bad);
      expect(res.status, JSON.stringify(bad)).toBe(400);
      expect(await body(res)).toEqual({ error: 'invalid_layout' });
    }
    expect((await dashOf(ada.auth)).layout).toEqual(layout);
    // A stored layout missing a widget added since reads with it in its default column.
    h.db.sql
      .prepare(`UPDATE home_layouts SET layout = '{"main":["used"],"side":["recent"]}'`)
      .run();
    expect((await dashOf(ada.auth)).layout).toEqual({
      main: ['used'],
      side: ['recent', 'inbox', 'live'],
    });
    expect((await call('/home-layout', { method: 'DELETE', auth: ada.auth })).status).toBe(204);
    expect((await dashOf(ada.auth)).layout).toBeNull();
    expect(HOME_LAYOUT_DEFAULT.side).toContain('live');
  });

  it('keeps the widgets a person added, within their limits', async () => {
    const ada = await person('user_pl');
    const put = (b: unknown) => call('/home-layout', { method: 'PUT', auth: ada.auth, body: b });
    const core = ['inbox', 'live', 'used'];
    const layout = {
      main: ['recent', 'folder:f1'],
      side: ['cards', 'knowledge:kb_1', ...core],
    };
    expect((await put(layout)).status).toBe(204);
    expect((await dashOf(ada.auth)).layout).toEqual(layout);
    const folders = (n: number) => Array.from({ length: n }, (_, i) => `folder:f${i}`);
    for (const bad of [
      { main: ['recent', 'cards', 'cards'], side: core },
      { main: ['recent', ...folders(5)], side: core },
      { main: ['recent', 'folder:'], side: core },
      { main: ['recent', 'folder:a/b'], side: core },
      { main: ['recent', `folder:${'x'.repeat(60)}`], side: core },
      { main: ['recent', 'note:x'], side: core },
    ]) {
      const res = await put(bad);
      expect(res.status, JSON.stringify(bad)).toBe(400);
    }
    expect((await put({ main: ['recent', ...folders(4)], side: core })).status).toBe(204);
  });
});

describe('a guest signing up', () => {
  const merge = (payload: unknown) =>
    call('/internal/merge', { method: 'POST', auth: 'merge-key', body: payload });
  const stored = (personId: string) =>
    (
      h.db.sql
        .prepare('SELECT item_id FROM pins WHERE person_id = ? ORDER BY position')
        .all(personId) as { item_id: string }[]
    ).map((r) => r.item_id);

  it("keeps the account's pins first, adds the guest's up to six, and the layout it has none of", async () => {
    const user = await person('user_pm');
    const guest = await person('guest_pm', { guest: true });
    const own: { id: string }[] = [];
    for (let k = 0; k < 4; k++) own.push(await makeItem(user.auth, { title: `U${k}` }));
    const theirs: { id: string }[] = [];
    for (let k = 0; k < 3; k++) theirs.push(await makeItem(guest.auth, { title: `G${k}` }));
    for (const item of own) await pin(user.auth, item.id);
    // The guest pins one of the account's too (through a link), and three of their own.
    await linkFor(user.auth, own[1]!.id, guest.auth);
    for (const item of [theirs[2]!, own[1]!, theirs[0]!, theirs[1]!])
      await pin(guest.auth, item.id);
    await call('/home-layout', {
      method: 'PUT',
      auth: guest.auth,
      body: { main: ['used'], side: ['recent', 'inbox', 'live'] },
    });

    expect((await merge({ guestId: 'guest_pm', userId: 'user_pm' })).status).toBe(200);
    expect(stored('user_pm')).toEqual([...own.map((i) => i.id), theirs[2]!.id, theirs[0]!.id]);
    expect(stored('guest_pm')).toEqual([]);
    expect(await titles(user.auth)).toEqual(['U0', 'U1', 'U2', 'U3', 'G2', 'G0']);
    expect((await dashOf(user.auth)).layout).toEqual({
      main: ['used'],
      side: ['recent', 'inbox', 'live'],
    });
  });

  it("keeps the account's own layout", async () => {
    const user = await person('user_pn');
    const guest = await person('guest_pn', { guest: true });
    const mine = { main: ['recent', 'inbox', 'live', 'used'], side: [] };
    await call('/home-layout', { method: 'PUT', auth: user.auth, body: mine });
    await call('/home-layout', {
      method: 'PUT',
      auth: guest.auth,
      body: { main: [], side: ['recent', 'inbox', 'live', 'used'] },
    });
    expect((await merge({ guestId: 'guest_pn', userId: 'user_pn' })).status).toBe(200);
    expect((await dashOf(user.auth)).layout).toEqual(mine);
    expect(
      h.db.sql.prepare("SELECT COUNT(*) AS n FROM home_layouts WHERE person_id = 'guest_pn'").get(),
    ).toEqual({ n: 0 });
  });
});
