// The media service's side of the index (liveworkspace/docs/specs/004-index/index-service.md "The media service"):
// which team each item placing a picture is, with its key, and nothing else.
import { describe, expect, it } from 'vitest';
import { ITEM_TEAMS_MAX } from './item-teams';
import { body, call, makeItem, person, useHarness } from './test-support';

useHarness({ INDEX_KEY_MEDIA: 'media-key' });

const ask = (items: unknown, key = 'media-key') =>
  call('/internal/item-teams', { method: 'POST', auth: key, body: { items } });

type Answer = { items: { app: string; id: string; team: string | null }[] };

describe('item teams for the media service', () => {
  it("answers each held item's team, null for a person's, trashed ones too, and leaves out the rest", async () => {
    const ada = await person('user_a', { teams: [{ id: 'team_1' }] });
    const own = await makeItem(ada.auth, { app: 'livediagram' });
    const team = await makeItem(ada.auth, { app: 'livediagram', teamId: 'team_1' });
    const trashed = await makeItem(ada.auth, { teamId: 'team_1' });
    expect((await call(`/items/${trashed.id}`, { method: 'DELETE', auth: ada.auth })).status).toBe(
      204,
    );
    const res = await ask([
      { app: 'livediagram', id: own.id },
      { app: 'livediagram', id: team.id },
      { app: 'liveplanner', id: trashed.id },
      // Held, but under another app: not the item asked about.
      { app: 'livedesign', id: own.id },
      { app: 'livediagram', id: 'item_missing' },
    ]);
    expect(res.status).toBe(200);
    expect((await body<Answer>(res)).items).toEqual([
      { app: 'livediagram', id: own.id, team: null },
      { app: 'livediagram', id: team.id, team: 'team_1' },
      { app: 'liveplanner', id: trashed.id, team: 'team_1' },
    ]);
  });

  it('refuses any other key, method or body', async () => {
    expect((await ask([], 'wrong')).status).toBe(401);
    expect((await call('/internal/item-teams', { method: 'GET', auth: 'media-key' })).status).toBe(
      404,
    );
    expect((await ask('nope')).status).toBe(400);
    expect((await ask([{ app: 'nope', id: 'x' }])).status).toBe(400);
    const many = Array.from({ length: ITEM_TEAMS_MAX + 1 }, (_, i) => ({
      app: 'livediagram',
      id: `item_${i}`,
    }));
    expect((await ask(many)).status).toBe(400);
    expect((await body<Answer>(await ask([]))).items).toEqual([]);
  });

  it('answers nobody without a key', async () => {
    const res = await call('/internal/item-teams', {
      method: 'POST',
      auth: '',
      body: { items: [] },
    });
    expect(res.status).toBe(401);
  });
});
