import { beforeEach, describe, expect, it } from 'vitest';
import { forgetEntitlementsForTests } from '@liveworkspace/subscription';
import { fakeSubscription } from '@liveworkspace/subscription/testing';
import { sweep, sweepEmpty } from './purge';
import { PURGE_DUE_SQL, settleDue, stampPurgeDates } from './trash-retention';
import { h, useHarness, person, makeItem, call, body } from './test-support';
import type { Env } from './env';

// How long the Trash keeps an item (one-explorer-contracts.md "How long the Trash keeps an item", Work Tracker 1582):
// 7 days on Free, 30 on Pro and Pro for Teams, by the space's owner; 30 with Pro off and while a tier is unknown;
// nothing already in the Trash goes sooner; an upgrade extends and a downgrade shortens nothing.

const DAY = 24 * 60 * 60 * 1000;
const fake = fakeSubscription({}, forgetEntitlementsForTests);
useHarness({ PRO_ENABLED: 'true', SUBSCRIPTION_KEY: 'platform-key', SUBSCRIPTION: fake.fetcher });

beforeEach(() => {
  forgetEntitlementsForTests();
  fake.tiers.clear();
  fake.calls.length = 0;
});

const purgeAtOf = (id: string) =>
  (
    h.db.sql.prepare('SELECT purge_at FROM items WHERE id = ?').get(id) as {
      purge_at: number | null;
    }
  ).purge_at;
const trashedAtOf = (id: string) =>
  (h.db.sql.prepare('SELECT trashed_at FROM items WHERE id = ?').get(id) as { trashed_at: number })
    .trashed_at;
const ids = () =>
  (h.db.sql.prepare('SELECT id FROM items ORDER BY id').all() as { id: string }[]).map((r) => r.id);

/** Puts an item in the Trash at `trashedAt` with a stored date (`days` after it) or none, as an older index left it. */
function trashedRow(id: string, trashedAt: number, days: number | null): void {
  h.db.sql
    .prepare("UPDATE items SET trashed_at = ?, trash_reason = 'deleted', purge_at = ? WHERE id = ?")
    .run(trashedAt, days === null ? null : trashedAt + days * DAY, id);
}

const off = (): Env => ({ ...h.db.env, PRO_ENABLED: 'false' });
const unknown = (): Env => ({ ...h.db.env, SUBSCRIPTION_KEY: undefined });

describe('a delete sets the purge date by the space’s owner’s tier', () => {
  it('gives a Free account’s item 7 days and a Pro account’s 30', async () => {
    fake.tiers.set('p:user_pro', 'pro');
    const free = await person('user_free');
    const pro = await person('user_pro');
    const a = await makeItem(free.auth);
    const b = await makeItem(pro.auth);

    const resA = await call(`/items/${a.id}`, { method: 'DELETE', auth: free.auth });
    // Still 204, the date beside it.
    expect(resA.status).toBe(204);
    const purgeAt = Number(resA.headers.get('X-Trash-Purge-At'));
    expect(purgeAt - trashedAtOf(a.id)).toBe(7 * DAY);
    expect(purgeAtOf(a.id)).toBe(purgeAt);

    await call(`/items/${b.id}`, { method: 'DELETE', auth: pro.auth });
    expect(purgeAtOf(b.id)! - trashedAtOf(b.id)).toBe(30 * DAY);
  });

  it('follows the team’s tier for a team’s item, never the person who deleted it', async () => {
    fake.tiers.set('p:user_pro', 'pro');
    fake.tiers.set('t:team_paid', 'team');
    const pro = await person('user_pro', { teams: [{ id: 'team_free' }, { id: 'team_paid' }] });
    const free = await person('user_free', { teams: [{ id: 'team_paid' }] });
    const inFreeTeam = await makeItem(pro.auth, { teamId: 'team_free' });
    const inPaidTeam = await makeItem(free.auth, { teamId: 'team_paid' });

    await call(`/items/${inFreeTeam.id}`, { method: 'DELETE', auth: pro.auth });
    await call(`/items/${inPaidTeam.id}`, { method: 'DELETE', auth: free.auth });
    expect(purgeAtOf(inFreeTeam.id)! - trashedAtOf(inFreeTeam.id)).toBe(7 * DAY);
    expect(purgeAtOf(inPaidTeam.id)! - trashedAtOf(inPaidTeam.id)).toBe(30 * DAY);
  });

  it('keeps 30 days for everyone with Pro off, asking nothing', async () => {
    const free = await person('user_free');
    const a = await makeItem(free.auth);
    await call(`/items/${a.id}`, { method: 'DELETE', auth: free.auth, env: off() });
    expect(purgeAtOf(a.id)! - trashedAtOf(a.id)).toBe(30 * DAY);
    expect(fake.to('entitlement')).toEqual([]);
  });

  it('keeps 30 days where the tier cannot be learnt', async () => {
    const free = await person('user_free');
    const a = await makeItem(free.auth);
    await call(`/items/${a.id}`, { method: 'DELETE', auth: free.auth, env: unknown() });
    expect(purgeAtOf(a.id)! - trashedAtOf(a.id)).toBe(30 * DAY);
  });

  it('answers one already in the Trash with its own date, and changes nothing', async () => {
    const free = await person('user_free');
    const a = await makeItem(free.auth);
    trashedRow(a.id, Date.now() - 3 * DAY, null);
    const res = await call(`/items/${a.id}`, { method: 'DELETE', auth: free.auth });
    expect(res.status).toBe(204);
    expect(res.headers.get('X-Trash-Purge-At')).toBe(String(trashedAtOf(a.id) + 30 * DAY));
    expect(purgeAtOf(a.id)).toBeNull();
    expect(fake.to('entitlement')).toEqual([]);
  });

  it('clears the date on restore, and the item says none', async () => {
    const free = await person('user_free');
    const a = await makeItem(free.auth);
    await call(`/items/${a.id}`, { method: 'DELETE', auth: free.auth });
    const res = await call(`/items/${a.id}/restore`, { method: 'POST', auth: free.auth });
    const { item } = await body<{ item: { purgeAt: number | null } }>(res);
    expect(item.purgeAt).toBeNull();
    expect(purgeAtOf(a.id)).toBeNull();
  });
});

describe('the Trash’s list', () => {
  it('shows each date, an item from before as 30 days', async () => {
    const free = await person('user_free');
    const a = await makeItem(free.auth);
    const now = Date.now();
    trashedRow(a.id, now - DAY, null);
    const { items } = await body<{ items: { id: string; purgeAt: number }[] }>(
      await call('/trash', { auth: free.auth }),
    );
    expect(items[0]!.purgeAt).toBe(now - DAY + 30 * DAY);
    // Nothing short to extend: the service is not asked.
    expect(fake.to('entitlement')).toEqual([]);
  });

  it('moves a Free date out to 30 days after an upgrade, and a downgrade takes none back', async () => {
    const owner = await person('user_owner');
    const a = await makeItem(owner.auth);
    await call(`/items/${a.id}`, { method: 'DELETE', auth: owner.auth });
    const trashedAt = trashedAtOf(a.id);
    expect(purgeAtOf(a.id)).toBe(trashedAt + 7 * DAY);

    fake.set('p:user_owner', 'pro');
    const listed = await body<{ items: { purgeAt: number }[] }>(
      await call('/trash', { auth: owner.auth }),
    );
    expect(listed.items[0]!.purgeAt).toBe(trashedAt + 30 * DAY);
    expect(purgeAtOf(a.id)).toBe(trashedAt + 30 * DAY);

    fake.set('p:user_owner', 'free');
    const after = await body<{ items: { purgeAt: number }[] }>(
      await call('/trash', { auth: owner.auth }),
    );
    expect(after.items[0]!.purgeAt).toBe(trashedAt + 30 * DAY);
    expect(purgeAtOf(a.id)).toBe(trashedAt + 30 * DAY);
  });

  it('moves a Free date out to 30 days once Pro is turned off', async () => {
    const owner = await person('user_owner');
    const a = await makeItem(owner.auth);
    trashedRow(a.id, Date.now() - DAY, 7);
    const { items } = await body<{ items: { purgeAt: number }[] }>(
      await call('/trash', { auth: owner.auth, env: off() }),
    );
    expect(items[0]!.purgeAt).toBe(trashedAtOf(a.id) + 30 * DAY);
  });

  it('leaves a Free date as it is while the tier cannot be learnt', async () => {
    const owner = await person('user_owner');
    const a = await makeItem(owner.auth);
    trashedRow(a.id, Date.now() - DAY, 7);
    const { items } = await body<{ items: { purgeAt: number }[] }>(
      await call('/trash', { auth: owner.auth, env: unknown() }),
    );
    expect(items[0]!.purgeAt).toBe(trashedAtOf(a.id) + 7 * DAY);
  });
});

describe('the daily purge by tier', () => {
  it('purges a Free item past its 7 days and keeps everything that is not due', async () => {
    fake.tiers.set('p:user_pro', 'pro');
    const free = await person('user_free');
    const pro = await person('user_pro');
    const now = Date.now();
    const due = await makeItem(free.auth, { title: 'Due' });
    const fresh = await makeItem(free.auth, { title: 'Fresh' });
    // In the Trash before dates were stored: its 30 days stand on Free too.
    const before = await makeItem(free.auth, { title: 'Before' });
    const proItem = await makeItem(pro.auth, { title: 'Pro' });
    trashedRow(due.id, now - 8 * DAY, 7);
    trashedRow(fresh.id, now - 2 * DAY, 7);
    trashedRow(before.id, now - 10 * DAY, null);
    trashedRow(proItem.id, now - 10 * DAY, 30);

    h.appAnswer = () => new Response(null, { status: 404 });
    expect((await sweep(h.db.env, now)).purged).toBe(1);
    expect(ids()).toEqual([before.id, fresh.id, proItem.id].sort());
  });

  it('extends instead of purging where the space upgraded since', async () => {
    fake.tiers.set('t:team_paid', 'team');
    const ada = await person('user_ada', { teams: [{ id: 'team_paid' }] });
    const a = await makeItem(ada.auth, { teamId: 'team_paid' });
    const now = Date.now();
    trashedRow(a.id, now - 8 * DAY, 7);
    expect((await sweep(h.db.env, now)).purged).toBe(0);
    expect(purgeAtOf(a.id)).toBe(now - 8 * DAY + 30 * DAY);
  });

  it('purges nothing short of 30 days while the tier cannot be learnt, and anything past 30', async () => {
    const ada = await person('user_ada');
    const short = await makeItem(ada.auth);
    const long = await makeItem(ada.auth);
    const now = Date.now();
    trashedRow(short.id, now - 8 * DAY, 7);
    trashedRow(long.id, now - 31 * DAY, 7);
    h.appAnswer = () => new Response(null, { status: 404 });
    expect((await sweep(unknown(), now)).purged).toBe(1);
    expect(ids()).toEqual([short.id]);
    // Not moved either: the next run asks again.
    expect(purgeAtOf(short.id)).toBe(now - 8 * DAY + 7 * DAY);
  });

  it('keeps 30 days for everyone with Pro off', async () => {
    const ada = await person('user_ada');
    const a = await makeItem(ada.auth);
    const now = Date.now();
    trashedRow(a.id, now - 8 * DAY, 7);
    expect((await sweep(off(), now)).purged).toBe(0);
    expect(purgeAtOf(a.id)).toBe(now - 8 * DAY + 30 * DAY);
  });

  it('reads each space’s tier once, however many of its items are due', async () => {
    const ada = await person('user_ada');
    const now = Date.now();
    for (let i = 0; i < 5; i++) {
      const item = await makeItem(ada.auth);
      trashedRow(item.id, now - 8 * DAY, 7);
    }
    h.appAnswer = () => new Response(null, { status: 404 });
    fake.calls.length = 0;
    expect((await sweep(h.db.env, now)).purged).toBe(5);
    expect(fake.to('entitlement')).toEqual([{ owner: 'p:user_ada' }]);
  });

  it('settles nothing and asks nothing when no row is due', async () => {
    expect(await settleDue(h.db.env, [], Date.now())).toEqual([]);
    expect(fake.to('entitlement')).toEqual([]);
  });

  it('queries due items on the purge-due index', () => {
    const plan = h.db.sql
      .prepare(
        `EXPLAIN QUERY PLAN SELECT id FROM items WHERE trashed_at IS NOT NULL AND ${PURGE_DUE_SQL} <= ? ORDER BY ${PURGE_DUE_SQL} LIMIT 500`,
      )
      .all(Date.now()) as { detail: string }[];
    expect(plan.map((row) => row.detail).join(' ')).toContain('items_purge_due');
  });
});

describe('a sweep’s move into the Trash', () => {
  it('stores Free’s shorter date for an empty item, and leaves Pro’s at 30', async () => {
    fake.tiers.set('p:user_pro', 'pro');
    const free = await person('user_free');
    const pro = await person('user_pro');
    const a = await makeItem(free.auth);
    const b = await makeItem(pro.auth);
    const now = Date.now();
    h.db.sql.prepare('UPDATE items SET updated_at = ?').run(now - 40 * DAY);
    expect(await sweepEmpty(h.db.env, now)).toBe(2);
    expect(purgeAtOf(a.id)).toBe(now + 7 * DAY);
    expect(purgeAtOf(b.id)).toBeNull();
  });

  it('stamps nothing for no rows', async () => {
    await stampPurgeDates(h.db.env, []);
    expect(fake.to('entitlement')).toEqual([]);
  });
});
