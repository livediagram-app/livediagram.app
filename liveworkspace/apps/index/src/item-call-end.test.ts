// How a call in a Calls Space ends (liveworkspace/docs/specs/004-index/item-calls.md "Your Calls Space", Work Tracker
// 1544): by itself past the grace, or with End Call (the host's or a Space Editor's). Either way the meeting lets go of
// the Space, the room's mark is cleared, and the Space is a plain Space; the next call there shows only its own item.
import type { ItemCallStart, ItemCallsRead, SpaceCall } from '@liveworkspace/index-client';
import { describe, expect, it } from 'vitest';
import { body, call, h, makeItem, person, settle, token, useHarness } from './test-support';

useHarness({ INDEX_KEY_LIVEHUDDLE: 'lh-key', APP_ORIGIN_LIVEHUDDLE: 'https://www.livehuddle.app' });

async function world() {
  const ada = await person('user_ada', { teams: [{ id: 'team_1' }] });
  const ben = await person('user_ben', { teams: [{ id: 'team_1' }] });
  const cy = await person('user_cy');
  const doc = await makeItem(ada.auth, { app: 'livediagram', title: 'Retro' });
  const plan = await makeItem(ada.auth, { app: 'liveplanner', title: 'Launch' });
  // Ada's Calls Space, in her team, so Ben edits it.
  const room = await makeItem(ada.auth, {
    app: 'livehuddle',
    title: 'Team Room',
    teamId: 'team_1',
  });
  h.appCalls = [];
  h.appAnswer = () => new Response(null, { status: 200 });
  return { ada, ben, cy, doc, plan, room };
}

const start = async (auth: string, itemId: string, space: string) =>
  body<ItemCallStart>(
    await call(`/items/${itemId}/calls`, { method: 'POST', auth, body: { space } }),
  );

const people = (spaceId: string, count: number) =>
  call(`/app/items/${spaceId}/call-people`, {
    method: 'PUT',
    auth: 'lh-key',
    headers: { 'X-Index-App': 'livehuddle' },
    body: { people: count, names: count > 0 ? ['Ada'] : [] },
  });

const end = (spaceId: string, auth: string, headers?: Record<string, string>) =>
  call(`/items/${spaceId}/call/end`, { method: 'POST', auth, headers });

const spaceCall = async (spaceId: string, auth: string) =>
  (await body<{ call: SpaceCall | null }>(await call(`/items/${spaceId}/call`, { auth }))).call;

const row = (id: string) =>
  h.db.sql
    .prepare('SELECT space_id, people, ended_at, share_code FROM item_calls WHERE id = ?')
    .get(id) as {
    space_id: string | null;
    people: number;
    ended_at: number | null;
    share_code: string;
  };

const cleared = (spaceId: string) =>
  h.appCalls.some(
    (c) => c.url.endsWith(`/items/${spaceId}/call`) && JSON.stringify(c.body) === '{"callId":null}',
  );

describe('End Call', () => {
  it("lets the host end it with people still in it: the Space lets go, the item's pill and the room are told", async () => {
    const { ada, doc, room } = await world();
    const { call: started } = await start(ada.auth, doc.id, room.id);
    await people(room.id, 2);
    expect(await spaceCall(room.id, ada.auth)).toMatchObject({ chosen: true, host: true });
    h.appCalls = [];
    expect((await end(room.id, ada.auth)).status).toBe(204);
    await settle();
    expect(row(started.id)).toMatchObject({ space_id: null, people: 0 });
    expect(row(started.id).ended_at).not.toBeNull();
    expect(cleared(room.id)).toBe(true);
    expect(h.appCalls.some((c) => c.url.endsWith(`/items/${doc.id}/source-changed`))).toBe(true);
    // A plain Space again: no call, and the room's next count is told there is none.
    expect(await spaceCall(room.id, ada.auth)).toBeNull();
    expect((await people(room.id, 2)).status).toBe(404);
    // The meeting stays on the item, with no way back in.
    const read = await body<ItemCallsRead>(
      await call(`/items/${doc.id}/calls`, { auth: ada.auth }),
    );
    expect(read.live).toBeNull();
    expect(read.meetings).toEqual([
      expect.objectContaining({ id: started.id, spaceId: null, link: '', live: false }),
    ]);
    // Nothing in the Space changed.
    const kept = h.db.sql
      .prepare('SELECT title, trashed_at FROM items WHERE id = ?')
      .get(room.id) as { title: string; trashed_at: number | null };
    expect(kept).toEqual({ title: 'Team Room', trashed_at: null });
  });

  it('lets an Editor of the Space end it', async () => {
    const { ada, ben, doc, room } = await world();
    const { call: started } = await start(ada.auth, doc.id, room.id);
    expect((await end(room.id, ben.auth)).status).toBe(204);
    expect(row(started.id).space_id).toBeNull();
  });

  it('refuses a Participant through the call link, a Viewer, a guest and a stranger, writing nothing', async () => {
    const { ada, cy, doc, room } = await world();
    const { call: started } = await start(ada.auth, doc.id, room.id);
    await people(room.id, 1);
    const code = row(started.id).share_code;
    expect((await end(room.id, cy.auth, { 'X-Share-Code': code })).status).toBe(403);
    // A Viewer link, made before livehuddle stopped offering them: made at Participant, then held at view.
    const { link: viewer } = await body<{ link: { code: string } }>(
      await call(`/items/${room.id}/share`, {
        method: 'POST',
        auth: ada.auth,
        body: { level: 'participate' },
      }),
    );
    h.db.sql.prepare("UPDATE share_links SET level = 'view' WHERE code = ?").run(viewer.code);
    expect((await call(`/share/${viewer.code}`, { auth: cy.auth })).status).toBe(200);
    expect((await end(room.id, cy.auth, { 'X-Share-Code': viewer.code })).status).toBe(403);
    const guest = await token('guest_x', { guest: true });
    expect((await end(room.id, guest, { 'X-Share-Code': code })).status).toBe(403);
    const dee = await person('user_dee');
    expect((await end(room.id, dee.auth)).status).toBe(404);
    expect(row(started.id)).toMatchObject({ space_id: room.id, ended_at: null, people: 1 });
  });

  it('offers nothing to end in a Space made by Call, nor in a Space with no call', async () => {
    const { ada, doc } = await world();
    const made = await makeItem(ada.auth, { app: 'livehuddle', title: 'Retro Call' });
    h.appAnswer = (c) =>
      c.url.endsWith('/items/from-template')
        ? Response.json({ id: made.id })
        : new Response(null, { status: 200 });
    expect((await end(made.id, ada.auth)).status).toBe(404);
    const started = await body<ItemCallStart>(
      await call(`/items/${doc.id}/calls`, { method: 'POST', auth: ada.auth, body: {} }),
    );
    expect(started.call.spaceId).toBe(made.id);
    expect(await spaceCall(made.id, ada.auth)).toMatchObject({ chosen: false });
    expect((await end(made.id, ada.auth)).status).toBe(409);
    expect(row(started.call.id).space_id).toBe(made.id);
  });

  it('hands the Space to the next call cleanly: only the new item, through the same link', async () => {
    const { ada, doc, plan, room } = await world();
    const first = await start(ada.auth, doc.id, room.id);
    await people(room.id, 1);
    await end(room.id, ada.auth);
    const second = await start(ada.auth, plan.id, room.id);
    expect(second).toMatchObject({ started: true, call: { spaceId: room.id } });
    expect(second.fallback).toBeUndefined();
    expect(row(second.call.id).share_code).toBe(row(first.call.id).share_code);
    expect(await spaceCall(room.id, ada.auth)).toMatchObject({ item: { id: plan.id } });
  });

  it("still ends when livehuddle can't be told, or the item's row is gone", async () => {
    const { ada, doc, room } = await world();
    const { call: started } = await start(ada.auth, doc.id, room.id);
    h.appCalls = [];
    h.appAnswer = () => new Response(null, { status: 503 });
    // An item gone under the row (the cascade would take the row; this is the defensive path).
    h.db.sql.exec('PRAGMA foreign_keys = OFF');
    h.db.sql.prepare('DELETE FROM items WHERE id = ?').run(doc.id);
    h.db.sql.exec('PRAGMA foreign_keys = ON');
    expect((await end(room.id, ada.auth)).status).toBe(204);
    await settle();
    expect(row(started.id).space_id).toBeNull();
    expect(cleared(room.id)).toBe(true);
    expect(h.appCalls.some((c) => c.url.endsWith('/source-changed'))).toBe(false);
  });
});

describe('a call that ends by itself', () => {
  it('stays the Space’s call within the grace, and is let go once read past it', async () => {
    const { ada, doc, room } = await world();
    const { call: started } = await start(ada.auth, doc.id, room.id);
    await people(room.id, 1);
    await people(room.id, 0);
    expect(await spaceCall(room.id, ada.auth)).toMatchObject({ id: started.id });
    expect(row(started.id).space_id).toBe(room.id);
    // Past the grace: the Space opening drops it, and clears the room's mark.
    h.db.sql
      .prepare('UPDATE item_calls SET ended_at = ended_at - 600000 WHERE id = ?')
      .run(started.id);
    h.appCalls = [];
    expect(await spaceCall(room.id, ada.auth)).toBeNull();
    await settle();
    expect(row(started.id).space_id).toBeNull();
    expect(cleared(room.id)).toBe(true);
  });

  it("is let go by the room's next count past the grace, which answers 404 so the room drops its mark", async () => {
    const { ada, doc, room } = await world();
    const { call: started } = await start(ada.auth, doc.id, room.id);
    await people(room.id, 1);
    await people(room.id, 0);
    h.db.sql
      .prepare('UPDATE item_calls SET ended_at = ended_at - 600000 WHERE id = ?')
      .run(started.id);
    const res = await people(room.id, 1);
    expect(res.status).toBe(404);
    expect(await body<{ error: string }>(res)).toEqual({ error: 'call_ended' });
    expect(row(started.id).space_id).toBeNull();
    expect(await spaceCall(room.id, ada.auth)).toBeNull();
  });

  it('never lets go of a call nobody has joined', async () => {
    const { ada, doc, room } = await world();
    const { call: started } = await start(ada.auth, doc.id, room.id);
    h.db.sql
      .prepare('UPDATE item_calls SET started_at = started_at - 600000 WHERE id = ?')
      .run(started.id);
    expect(await spaceCall(room.id, ada.auth)).toMatchObject({ id: started.id, live: false });
    expect(row(started.id).space_id).toBe(room.id);
  });
});
