// Connected tabs following their target in and out of the Trash (connection-trash.ts; connected-tabs.md "When the
// file goes to the Trash", Work Tracker 1599): trashing takes the tab out of every host, both ways; restoring puts it
// back still connected with no new pass; purging deletes the connections; a host the move missed, and dead tabs from
// before the rule, are settled by the 15-minute sweep.
import { appConnectionPath, type ConnectionMade } from '@liveworkspace/index-client';
import { describe, expect, it, vi } from 'vitest';
import { hideConnectedTabs, settleConnectedTabs, settleSoon } from './connection-trash';
import { body, call, h, makeItem, person, settle, useHarness, type AppCall } from './test-support';

useHarness();

const rows = (table: string, where = '1 = 1', ...args: string[]) =>
  h.db.sql.prepare(`SELECT * FROM ${table} WHERE ${where}`).all(...args);
const row = (id: string) => rows('connections', 'id = ?', id)[0];

const isTabRemoval = (c: AppCall) => c.method === 'DELETE' && c.url.includes('/connected-tabs/');
const isTabWrite = (c: AppCall) => c.method === 'POST' && c.url.endsWith('/connected-tabs');

// A plan ("Roadmap") connected into a diagram ("Flow") in its tab `tab-1`, confirmed by the diagram's app; both ways,
// the plan holds a tab `back` for the diagram.
async function connected(both = false) {
  const ada = await person('user_a');
  const host = await makeItem(ada.auth, { app: 'livediagram', title: 'Flow' });
  const target = await makeItem(ada.auth, { title: 'Roadmap' });
  const grantRes = await call(`/items/${host.id}/grant`, { method: 'POST', auth: ada.auth });
  const grant = (await body<{ grant: string }>(grantRes)).grant;
  if (both) {
    h.appAnswer = (c) =>
      isTabWrite(c) ? Response.json({ tabId: 'back' }) : new Response(null, { status: 200 });
  }
  const res = await call(`/items/${host.id}/connections`, {
    method: 'POST',
    auth: ada.auth,
    body: { targetId: target.id, tabId: 'tab-1', both },
    headers: { 'X-Index-Grant': grant },
  });
  expect(res.status).toBe(201);
  const made = await body<ConnectionMade>(res);
  await settle();
  const id = made.connection.id;
  // The diagram's app confirms its tab is in.
  await call(appConnectionPath(host.id, id, 'tab-1'), {
    method: 'PUT',
    auth: 'ld-key',
    headers: { 'X-Index-App': 'livediagram' },
  });
  h.appCalls = [];
  h.appAnswer = () => new Response(null, { status: 200 });
  const code = row(id)!.share_code as string;
  return { ada, host, target, id, code };
}

const trash = (auth: string, id: string) => call(`/items/${id}`, { method: 'DELETE', auth });
const restore = (auth: string, id: string) =>
  call(`/items/${id}/restore`, { method: 'POST', auth });

describe('into the Trash', () => {
  it("takes the target's tab out of its host at once, keeping the connection and its pass", async () => {
    const { ada, host, target, id, code } = await connected(true);
    const back = rows('connections', 'host_item_id = ?', target.id)[0]!;
    expect((await trash(ada.auth, target.id)).status).toBe(204);
    await settle();
    expect(h.appCalls.filter(isTabRemoval).map((c) => c.url)).toEqual([
      `https://www.livediagram.app/api/internal/items/${host.id}/connected-tabs/${id}`,
    ]);
    expect(row(id)).toMatchObject({ host_tab_id: null, share_code: code });
    expect(rows('share_links', 'code = ?', code)).toHaveLength(1);
    // The trashed plan's own tab for the diagram is the plan's to keep: the diagram is live.
    expect(row(back.id as string)).toMatchObject({ host_tab_id: 'back' });
  });

  it("the other way round: the host's tab back in the target leaves with the host", async () => {
    const { ada, host, target, id } = await connected(true);
    const back = rows('connections', 'host_item_id = ?', target.id)[0]!;
    expect((await trash(ada.auth, host.id)).status).toBe(204);
    await settle();
    expect(h.appCalls.filter(isTabRemoval).map((c) => c.url)).toEqual([
      `https://liveplanner.app/api/internal/items/${target.id}/connected-tabs/${back.id}`,
    ]);
    expect(row(back.id as string)).toMatchObject({ host_tab_id: null });
    expect(row(id)).toMatchObject({ host_tab_id: 'tab-1' });
  });

  it("keeps the connection when the host's word that the tab left arrives later", async () => {
    const { ada, host, target, id, code } = await connected();
    await trash(ada.auth, target.id);
    await settle();
    const left = await call(appConnectionPath(host.id, id, 'tab-1'), {
      method: 'DELETE',
      auth: 'ld-key',
      headers: { 'X-Index-App': 'livediagram' },
    });
    expect(left.status).toBe(204);
    expect(row(id)).toMatchObject({ share_code: code, host_tab_id: null });
  });

  it('retries a host out of reach with the sweep, which runs every 15 minutes', async () => {
    const { ada, target, id } = await connected();
    h.appAnswer = (c) =>
      isTabRemoval(c) ? new Response(null, { status: 503 }) : new Response(null, { status: 200 });
    await trash(ada.auth, target.id);
    await settle();
    // Not taken out: the row still names the tab, for the sweep.
    expect(row(id)).toMatchObject({ host_tab_id: 'tab-1' });
    h.appAnswer = () => new Response(null, { status: 204 });
    h.appCalls = [];
    const { default: worker } = await import('./index');
    await worker.scheduled({ cron: '*/15 * * * *' } as ScheduledController, h.db.env);
    expect(h.appCalls.filter(isTabRemoval)).toHaveLength(1);
    expect(row(id)).toMatchObject({ host_tab_id: null });
    // Settled: nothing more to do.
    expect(await settleConnectedTabs(h.db.env)).toEqual({ hidden: 0, shown: 0, cleared: 0 });
  });
});

describe('back out of the Trash', () => {
  it('puts the tab back in its host, still connected, through the same pass', async () => {
    const { ada, host, target, id, code } = await connected();
    await trash(ada.auth, target.id);
    await settle();
    h.appCalls = [];
    h.appAnswer = (c) =>
      isTabWrite(c) ? Response.json({ tabId: 'tab-2' }) : new Response(null, { status: 200 });
    expect((await restore(ada.auth, target.id)).status).toBe(200);
    await settle();
    const writes = h.appCalls.filter(isTabWrite);
    expect(writes.map((c) => [c.url, c.body])).toEqual([
      [
        `https://www.livediagram.app/api/internal/items/${host.id}/connected-tabs`,
        { name: 'Roadmap', connection: { id, app: 'liveplanner', itemId: target.id } },
      ],
    ]);
    expect(row(id)).toMatchObject({ host_tab_id: 'tab-2', share_code: code });
    // No pass made or changed (#572).
    expect(rows('share_links', 'item_id = ?', target.id).map((l) => l.code)).toEqual([code]);
  });

  it('never makes again a pass deleted while the file was in the Trash', async () => {
    const { ada, target, id, code } = await connected();
    await trash(ada.auth, target.id);
    await settle();
    h.db.sql.prepare('DELETE FROM share_links WHERE code = ?').run(code);
    h.appAnswer = (c) =>
      isTabWrite(c) ? Response.json({ tabId: 'tab-2' }) : new Response(null, { status: 200 });
    await restore(ada.auth, target.id);
    await settle();
    expect(row(id)).toMatchObject({ host_tab_id: 'tab-2', share_code: null });
    expect(rows('share_links', 'item_id = ?', target.id)).toEqual([]);
  });

  it.each([409, 404])(
    'drops the connection and its pass when the host answers %i',
    async (status) => {
      const { ada, target, id, code } = await connected();
      await trash(ada.auth, target.id);
      await settle();
      h.appCalls = [];
      h.appAnswer = (c) =>
        isTabWrite(c) ? new Response(null, { status }) : new Response(null, { status: 200 });
      await restore(ada.auth, target.id);
      await settle();
      expect(row(id)).toBeUndefined();
      expect(rows('share_links', 'code = ?', code)).toEqual([]);
      expect(rows('events', "item_id = ? AND type = 'unshared'", target.id)).toHaveLength(1);
      expect(h.appCalls.some((c) => c.url.endsWith(`/items/${target.id}/revoke`))).toBe(true);
    },
  );

  it('leaves a host out of reach for the sweep, which puts the tab back', async () => {
    const { ada, target, id } = await connected();
    await trash(ada.auth, target.id);
    await settle();
    h.appAnswer = () => new Response(null, { status: 503 });
    await restore(ada.auth, target.id);
    await settle();
    expect(row(id)).toMatchObject({ host_tab_id: null });
    h.appAnswer = (c) =>
      isTabWrite(c) ? Response.json({ tabId: 'tab-3' }) : new Response(null, { status: 200 });
    expect(await settleConnectedTabs(h.db.env)).toEqual({ hidden: 0, shown: 1, cleared: 0 });
    expect(row(id)).toMatchObject({ host_tab_id: 'tab-3' });
  });

  it('leaves alone a connection still on its way in', async () => {
    const { ada, target, id } = await connected();
    h.db.sql.prepare('UPDATE connections SET host_tab_id = NULL, confirmed_at = NULL').run();
    await trash(ada.auth, target.id);
    await restore(ada.auth, target.id);
    await settle();
    expect(h.appCalls.filter((c) => isTabRemoval(c) || isTabWrite(c))).toEqual([]);
    expect(row(id)).toMatchObject({ host_tab_id: null, confirmed_at: null });
  });
});

describe('purged', () => {
  it('deletes a hidden connection in the purge itself', async () => {
    const { ada, target, id } = await connected();
    await trash(ada.auth, target.id);
    await settle();
    h.appCalls = [];
    const res = await call(`/items/${target.id}?permanent=true`, {
      method: 'DELETE',
      auth: ada.auth,
    });
    expect(res.status).toBe(204);
    await settle();
    expect(row(id)).toBeUndefined();
    expect(h.appCalls.filter(isTabRemoval)).toEqual([]);
  });

  it('takes the tab out of its host first when the target is purged from where it lived', async () => {
    const { ada, host, target, id } = await connected();
    await call(`/items/${target.id}?permanent=true`, { method: 'DELETE', auth: ada.auth });
    await settle();
    expect(h.appCalls.filter(isTabRemoval).map((c) => c.url)).toEqual([
      `https://www.livediagram.app/api/internal/items/${host.id}/connected-tabs/${id}`,
    ]);
    expect(row(id)).toBeUndefined();
  });

  it('Empty Trash clears a tab its host never took out', async () => {
    const { ada, target, id } = await connected();
    h.appAnswer = (c) =>
      isTabRemoval(c) ? new Response(null, { status: 503 }) : new Response(null, { status: 200 });
    await trash(ada.auth, target.id);
    await settle();
    expect(row(id)).toMatchObject({ host_tab_id: 'tab-1' });
    h.appAnswer = () => new Response(null, { status: 204 });
    h.appCalls = [];
    expect((await call('/trash', { method: 'DELETE', auth: ada.auth })).ok).toBe(true);
    await settle();
    expect(h.appCalls.filter(isTabRemoval)).toHaveLength(1);
    expect(row(id)).toBeUndefined();
  });

  it('keeps the row for the sweep when the host cannot be told', async () => {
    const { ada, target, id } = await connected();
    h.appAnswer = (c) =>
      isTabRemoval(c) ? new Response(null, { status: 503 }) : new Response(null, { status: 200 });
    await call(`/items/${target.id}?permanent=true`, { method: 'DELETE', auth: ada.auth });
    await settle();
    expect(row(id)).toMatchObject({ target_item_id: null, host_tab_id: 'tab-1' });
    h.appAnswer = () => new Response(null, { status: 204 });
    expect(await settleConnectedTabs(h.db.env)).toEqual({ hidden: 0, shown: 0, cleared: 1 });
    expect(row(id)).toBeUndefined();
  });
});

describe('dead tabs from before the rule', () => {
  it('are settled by the sweep: a target in the Trash hidden, a purged one cleared', async () => {
    const trashed = await connected();
    const purged = await connected();
    // As the index left them before: the target moved or purged, the host still holding its tab.
    h.db.sql.prepare('UPDATE items SET trashed_at = 1 WHERE id = ?').run(trashed.target.id);
    h.db.sql
      .prepare('UPDATE connections SET target_item_id = NULL, share_code = NULL WHERE id = ?')
      .run(purged.id);
    expect(await settleConnectedTabs(h.db.env)).toEqual({ hidden: 1, shown: 0, cleared: 1 });
    expect(h.appCalls.filter(isTabRemoval).map((c) => c.url)).toEqual([
      `https://www.livediagram.app/api/internal/items/${trashed.host.id}/connected-tabs/${trashed.id}`,
      `https://www.livediagram.app/api/internal/items/${purged.host.id}/connected-tabs/${purged.id}`,
    ]);
    expect(row(trashed.id)).toMatchObject({ host_tab_id: null });
    expect(row(purged.id)).toBeUndefined();
  });
});

describe('edges', () => {
  it('tells a host once when two runs race for the same tab', async () => {
    const { target, id } = await connected();
    h.db.sql.prepare('UPDATE items SET trashed_at = 1 WHERE id = ?').run(target.id);
    await Promise.all([
      hideConnectedTabs(h.db.env, [target.id]),
      hideConnectedTabs(h.db.env, [target.id]),
    ]);
    expect(h.appCalls.filter(isTabRemoval)).toHaveLength(1);
    expect(row(id)).toMatchObject({ host_tab_id: null });
  });

  it('names a file with no title Untitled, and keeps a row whose host answers no tab', async () => {
    const { ada, target, id } = await connected();
    await trash(ada.auth, target.id);
    await settle();
    h.db.sql.prepare("UPDATE items SET title = '' WHERE id = ?").run(target.id);
    h.appCalls = [];
    h.appAnswer = (c) => (isTabWrite(c) ? Response.json({}) : new Response(null, { status: 200 }));
    await restore(ada.auth, target.id);
    await settle();
    expect(h.appCalls.find(isTabWrite)?.body).toMatchObject({ name: 'Untitled' });
    expect(row(id)).toMatchObject({ host_tab_id: null });
  });

  it("drops a full host's connection whose pass had already gone, with no event", async () => {
    const { ada, target, id, code } = await connected();
    await trash(ada.auth, target.id);
    await settle();
    h.db.sql.prepare('DELETE FROM share_links WHERE code = ?').run(code);
    h.appAnswer = (c) =>
      isTabWrite(c) ? new Response(null, { status: 409 }) : new Response(null, { status: 200 });
    await restore(ada.auth, target.id);
    await settle();
    expect(row(id)).toBeUndefined();
    expect(rows('events', "item_id = ? AND type = 'unshared'", target.id)).toEqual([]);
  });

  it("clears a purged target's row whose tab was already out, calling no one", async () => {
    const { id } = await connected();
    h.db.sql
      .prepare('UPDATE connections SET target_item_id = NULL, host_tab_id = NULL WHERE id = ?')
      .run(id);
    expect(await settleConnectedTabs(h.db.env)).toEqual({ hidden: 0, shown: 0, cleared: 1 });
    expect(h.appCalls).toEqual([]);
    expect(row(id)).toBeUndefined();
  });

  it('logs a failure in the background and carries on', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    await expect(settleSoon(Promise.reject(new Error('down')))).resolves.toBeUndefined();
    expect(error).toHaveBeenCalled();
  });
});
