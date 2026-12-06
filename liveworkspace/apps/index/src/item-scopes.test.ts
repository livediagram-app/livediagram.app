// `POST /app/item-scopes`: the team and owner of the calling app's items, for a shared tab's drain
// (one-explorer-contracts.md "A shared tab stays in one scope").
import { ITEM_SCOPES_MAX } from '@liveworkspace/index-client';
import { describe, expect, it } from 'vitest';
import { body, call, makeItem, person, useHarness } from './test-support';

useHarness();

const scopes = (payload: unknown, app = 'liveplanner', key = 'lp-key', method = 'POST') =>
  call('/app/item-scopes', { method, auth: key, headers: { 'X-Index-App': app }, body: payload });

type Scopes = { scopes: { id: string; team: string | null; owner: string }[] };

describe('POST /app/item-scopes', () => {
  it("answers each of the app's items' team and owner, leaving out unknown ids", async () => {
    const ada = await person('user_a', { teams: [{ id: 'team1' }] });
    const own = await makeItem(ada.auth, { title: 'Mine' });
    const team = await makeItem(ada.auth, { title: 'Ours', teamId: 'team1' });
    const res = await scopes({ ids: [own.id, team.id, 'missing0000', own.id] });
    expect(res.status).toBe(200);
    const answer = await body<Scopes>(res);
    expect(answer.scopes.sort((a, b) => (a.id < b.id ? -1 : 1))).toEqual(
      [
        { id: own.id, team: null, owner: 'user_a' },
        { id: team.id, team: 'team1', owner: 'user_a' },
      ].sort((a, b) => (a.id < b.id ? -1 : 1)),
    );
  });

  it('follows a move into a team, and the Trash keeps the answer', async () => {
    const ada = await person('user_a', { teams: [{ id: 'team1' }] });
    const item = await makeItem(ada.auth);
    const moved = await call(`/items/${item.id}`, {
      method: 'PATCH',
      auth: ada.auth,
      body: { teamId: 'team1' },
    });
    expect(moved.status).toBe(200);
    await call(`/items/${item.id}`, { method: 'DELETE', auth: ada.auth });
    const answer = await body<Scopes>(await scopes({ ids: [item.id] }));
    expect(answer.scopes).toEqual([{ id: item.id, team: 'team1', owner: 'user_a' }]);
  });

  it("leaves out another app's items", async () => {
    const ada = await person('user_a');
    const design = await makeItem(ada.auth, { app: 'livedesign' });
    const answer = await body<Scopes>(await scopes({ ids: [design.id] }));
    expect(answer.scopes).toEqual([]);
  });

  it('refuses a malformed or oversized ask, another method, and a caller without the key', async () => {
    expect((await scopes({ ids: [] })).status).toBe(400);
    expect((await scopes({ ids: 'x' })).status).toBe(400);
    expect((await scopes({ ids: [42] })).status).toBe(400);
    const many = Array.from(
      { length: ITEM_SCOPES_MAX + 1 },
      (_, i) => `item${String(i).padStart(8, '0')}`,
    );
    expect((await scopes({ ids: many })).status).toBe(400);
    expect((await scopes({ ids: ['abc'] }, 'liveplanner', 'lp-key', 'PUT')).status).toBe(404);
    expect((await scopes({ ids: ['abc'] }, 'liveplanner', 'wrong-key')).status).toBe(401);
  });
});
