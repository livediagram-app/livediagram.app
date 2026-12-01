// The title door (`POST /api/internal/items/:id/title`, liveworkspace/docs/specs/004-index/one-explorer-contracts.md
// "An item's name"): the index's key alone, a checked body, the app's handler when it has one, 200 and nothing done
// when it has none, and a 503 the index retries when the handler throws (Work Tracker 1567).
import { afterEach, describe, expect, it, vi } from 'vitest';
import { handleInternalItems, type InternalItemHandlers } from './internal';

afterEach(() => vi.restoreAllMocks());

const send = (
  body: unknown,
  handlers: Partial<InternalItemHandlers>,
  options: { auth?: string; method?: string; id?: string } = {},
) =>
  handleInternalItems(
    new Request(`https://app.test/api/internal/items/${options.id ?? 'space-1'}/title`, {
      method: options.method ?? 'POST',
      headers: {
        Authorization: `Bearer ${options.auth ?? 'index-key'}`,
        'Content-Type': 'application/json',
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    }),
    {
      key: 'index-key',
      exportKey: 'media-key',
      driveKey: 'drive-key',
      communityKey: 'ck',
      handlers: { purge: async () => {}, ...handlers },
    },
  );

describe('the title door', () => {
  it("hands the app's handler the item and its new name", async () => {
    const renamed = vi.fn(async () => {});
    const res = await send({ title: 'Team Huddle' }, { renamed });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    expect(renamed).toHaveBeenCalledWith('space-1', 'Team Huddle');
  });

  it('confirms and does nothing for an app without the handler', async () => {
    const res = await send({ title: 'Team Huddle' }, {});
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
  });

  it('refuses a malformed or blank name before any handler runs', async () => {
    const renamed = vi.fn(async () => {});
    for (const body of [undefined, {}, { title: 7 }, { title: '  ' }]) {
      expect((await send(body, { renamed })).status).toBe(400);
    }
    expect(renamed).not.toHaveBeenCalled();
  });

  it('answers 503 when the handler throws, for the index to retry', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const res = await send(
      { title: 'Team Huddle' },
      {
        renamed: async () => {
          throw new Error('room down');
        },
      },
    );
    expect(res.status).toBe(503);
    expect(warn).toHaveBeenCalledWith('[internal] rename failed', { error: 'Error: room down' });
  });

  it("takes the index's key alone, and POST alone", async () => {
    const renamed = vi.fn(async () => {});
    for (const auth of ['media-key', 'drive-key', 'ck', 'wrong']) {
      expect((await send({ title: 'X' }, { renamed }, { auth })).status).toBe(401);
    }
    expect((await send(undefined, { renamed }, { method: 'GET' })).status).toBe(404);
    expect(renamed).not.toHaveBeenCalled();
  });
});
