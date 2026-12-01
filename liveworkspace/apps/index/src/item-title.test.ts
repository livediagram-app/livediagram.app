// An item's new name, told to its app (one-explorer-contracts.md "An item's name", Work Tracker 1567): on every
// rename at the index, once, with the app's key; never on a move alone; a call the app can't take is retried once,
// and the retry stays quiet when a newer rename has taken over.
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Env } from './env';
import { TITLE_RETRY_MS, tellTitle } from './item-title';
import { call, h, makeItem, person, settle, useHarness, type AppCall } from './test-support';

useHarness();

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const titles = (id: string) =>
  h.appCalls
    .filter((c) => c.url.endsWith(`/api/internal/items/${id}/title`))
    .map((c) => {
      expect(c.method).toBe('POST');
      return (c.body as { title: string }).title;
    });

const rename = (auth: string, id: string, title: string) =>
  call(`/items/${id}`, { method: 'PATCH', auth, body: { title } });

describe("telling an item's app its new name", () => {
  it('tells it on a rename, with the app’s key, and on nothing else', async () => {
    const ada = await person('user_a');
    const item = await makeItem(ada.auth);
    expect((await rename(ada.auth, item.id, 'Team Huddle')).status).toBe(200);
    await settle();
    const told = h.appCalls.find((c) => c.url.endsWith(`/items/${item.id}/title`)) as AppCall;
    expect(told.headers.get('Authorization')).toMatch(/^Bearer /);
    expect(told.headers.get('X-Index-App')).toBe('liveplanner');
    // The same name again, and a move alone: nothing told.
    await rename(ada.auth, item.id, 'Team Huddle');
    await call(`/items/${item.id}`, { method: 'PATCH', auth: ada.auth, body: { folderId: null } });
    await settle();
    expect(titles(item.id)).toEqual(['Team Huddle']);
  });

  it('tells a copy’s app the copy’s new name, the clone-then-rename case', async () => {
    const ada = await person('user_a');
    const item = await makeItem(ada.auth);
    const res = await call(`/items/${item.id}/copy`, { method: 'POST', auth: ada.auth, body: {} });
    expect(res.status).toBe(201);
    const { item: copy } = (await res.json()) as { item: { id: string } };
    await rename(ada.auth, copy.id, 'Renamed Copy');
    await settle();
    expect(titles(copy.id)).toEqual(['Renamed Copy']);
  });

  it('retries once, then logs and drops it', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout'] });
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    h.appAnswer = (c) =>
      c.url.endsWith('/title') ? new Response(null, { status: 503 }) : new Response(null);
    const ada = await person('user_a');
    const item = await makeItem(ada.auth);
    await rename(ada.auth, item.id, 'Team Huddle');
    await vi.advanceTimersByTimeAsync(TITLE_RETRY_MS);
    await settle();
    expect(warn).toHaveBeenCalledWith('[index] title not delivered', {
      app: 'liveplanner',
      error: 'status_503',
    });
    await vi.advanceTimersByTimeAsync(60_000);
    expect(titles(item.id)).toEqual(['Team Huddle', 'Team Huddle']);
  });

  it('swallows a failure off the rename’s path: the person’s rename stands', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout'] });
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const told: Promise<unknown>[] = [];
    // An index with no app configured, whose read before the retry fails too.
    const env = {
      INDEX_DB: {
        prepare: () => {
          throw new Error('db down');
        },
      },
    } as unknown as Env;
    tellTitle(env, (p) => void told.push(p), 'livehuddle', 'space-1', 'Team Huddle');
    await vi.advanceTimersByTimeAsync(TITLE_RETRY_MS);
    await expect(Promise.all(told)).resolves.toEqual([undefined]);
  });

  it('never retries an older name once a newer rename took over', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout'] });
    const ada = await person('user_a');
    const item = await makeItem(ada.auth);
    // The first rename's call is refused; the second rename lands before its retry.
    h.appAnswer = (c) =>
      c.url.endsWith('/title') && (c.body as { title: string }).title === 'First'
        ? new Response(null, { status: 503 })
        : new Response(null);
    await rename(ada.auth, item.id, 'First');
    await vi.advanceTimersByTimeAsync(0);
    await rename(ada.auth, item.id, 'Second');
    await vi.advanceTimersByTimeAsync(TITLE_RETRY_MS);
    await settle();
    expect(titles(item.id)).toEqual(['First', 'Second']);
  });
});
