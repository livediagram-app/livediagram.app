import { afterEach, describe, expect, it, vi } from 'vitest';
import { handleInternalItems, type InternalItemHandlers } from './internal';
import { TITLE_MAX } from '@liveworkspace/index-client';

afterEach(() => vi.restoreAllMocks());

const KEY = 'k';
const send = (
  method: string,
  path: string,
  body: unknown,
  handlers: Partial<InternalItemHandlers>,
  options: {
    key?: string | undefined | (string | undefined)[];
    auth?: string;
    waitUntil?: (p: Promise<unknown>) => void;
  } = {},
) =>
  handleInternalItems(
    new Request(`https://app.test${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${options.auth ?? KEY}`,
        'Content-Type': 'application/json',
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    }),
    {
      key: 'key' in options ? options.key : KEY,
      handlers: { purge: async () => {}, ...handlers },
      ...(options.waitUntil ? { waitUntil: options.waitUntil } : {}),
    },
  );

describe('handleInternalItems', () => {
  it('is a 404 without a key, and a 401 with the wrong one', async () => {
    expect(
      (await send('DELETE', '/api/internal/items/A', undefined, {}, { key: undefined })).status,
    ).toBe(404);
    expect(
      (await send('DELETE', '/api/internal/items/A', undefined, {}, { auth: 'nope' })).status,
    ).toBe(401);
  });

  it('takes the key or its _NEXT while a rotation runs (serviceKeys)', async () => {
    const rotating = { key: ['old', 'new'] };
    for (const auth of ['old', 'new'])
      expect(
        (await send('DELETE', '/api/internal/items/A', undefined, {}, { ...rotating, auth }))
          .status,
      ).toBe(200);
    expect(
      (await send('DELETE', '/api/internal/items/A', undefined, {}, { ...rotating, auth: 'other' }))
        .status,
    ).toBe(401);
    expect(
      (await send('DELETE', '/api/internal/items/A', undefined, {}, { key: [undefined, ''] }))
        .status,
    ).toBe(404);
  });

  it('purges one item', async () => {
    const purge = vi.fn(async () => {});
    const res = await send('DELETE', '/api/internal/items/A', undefined, { purge });
    expect(res.status).toBe(200);
    expect(purge).toHaveBeenCalledWith('A');
  });

  it('purges many at once, bounded, and names the unreached', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const purge = vi.fn(async (id: string) => {
      if (id === 'B') throw new Error('down');
    });
    const res = await send(
      'POST',
      '/api/internal/items/purge',
      { ids: ['A', 'B', 'A'] },
      { purge },
    );
    expect(await res.json()).toEqual({ ok: false, purged: ['A'], unreached: ['B'] });
    expect(purge).toHaveBeenCalledTimes(2);
    const tooMany = Array.from({ length: 101 }, (_, i) => `i${i}`);
    expect(
      (await send('POST', '/api/internal/items/purge', { ids: tooMany }, { purge })).status,
    ).toBe(400);
  });

  it('revokes codes, with the reason', async () => {
    const revoke = vi.fn(async () => 3);
    const res = await send(
      'POST',
      '/api/internal/items/A/revoke',
      { codes: ['c1'], reason: 'rescoped' },
      { revoke },
    );
    expect(await res.json()).toEqual({ ok: true, closed: 3 });
    expect(revoke).toHaveBeenCalledWith('A', ['c1'], 'rescoped');
    expect(
      (await send('POST', '/api/internal/items/A/revoke', { codes: 'c1' }, { revoke })).status,
    ).toBe(400);
  });

  it("closes a workbench pairing's sessions in the room, and says when the room was not reached", async () => {
    const workbenchClose = vi.fn(async (itemId: string) => itemId === 'A');
    const path = (id: string) => `/api/internal/items/${id}/workbench-close`;
    const ok = await send('POST', path('A'), { pairingId: 'p1' }, { workbenchClose });
    expect(await ok.json()).toEqual({ ok: true });
    expect(workbenchClose).toHaveBeenCalledWith('A', 'p1');
    expect((await send('POST', path('B'), { pairingId: 'p1' }, { workbenchClose })).status).toBe(
      503,
    );
    expect((await send('POST', path('A'), {}, { workbenchClose })).status).toBe(400);
    // An app with no workbench has no such door.
    expect((await send('POST', path('A'), { pairingId: 'p1' }, {})).status).toBe(404);
  });

  it("closes a revoked token's sockets through the same door, naming the token", async () => {
    const tokenClose = vi.fn(async (itemId: string) => itemId === 'A');
    const path = (id: string) => `/api/internal/items/${id}/workbench-close`;
    const ok = await send('POST', path('A'), { tokenId: 't1' }, { tokenClose });
    expect(await ok.json()).toEqual({ ok: true });
    expect(tokenClose).toHaveBeenCalledWith('A', 't1');
    expect((await send('POST', path('B'), { tokenId: 't1' }, { tokenClose })).status).toBe(503);
    expect((await send('POST', path('A'), { tokenId: '' }, { tokenClose })).status).toBe(400);
    // An app that closes no token's sockets, and one that closes no pairing's.
    const workbenchClose = vi.fn(async () => true);
    expect((await send('POST', path('A'), { tokenId: 't1' }, { workbenchClose })).status).toBe(404);
    expect((await send('POST', path('A'), { pairingId: 'p1' }, { tokenClose })).status).toBe(404);
    expect(workbenchClose).not.toHaveBeenCalled();
  });

  it('takes a notice at once and works it out off the path', async () => {
    const pending: Promise<unknown>[] = [];
    const notice = vi.fn(async () => {});
    const res = await send(
      'POST',
      '/api/internal/items/A/notices',
      { type: 'joined', personId: 'user_1', level: 'view' },
      { notice },
      { waitUntil: (p) => pending.push(p) },
    );
    expect(res.status).toBe(202);
    await Promise.all(pending);
    expect(notice).toHaveBeenCalledWith('A', { type: 'joined', personId: 'user_1', level: 'view' });
    expect(
      (await send('POST', '/api/internal/items/A/notices', { type: 'x' }, { notice })).status,
    ).toBe(400);
  });

  it('hands an approval notice to its own handler, and takes it with nothing to do without one', async () => {
    const pending: Promise<unknown>[] = [];
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const approval = {
      type: 'approval_requested',
      approvalId: 'ap_1',
      requesterId: 'user_a',
      requesterName: 'Ada',
      approverIds: ['user_b'],
      itemTitle: 'Roadmap',
      note: null,
      due: null,
    };
    const approvalRequested = vi.fn(async () => {});
    const notice = vi.fn(async () => {});
    const path = '/api/internal/items/A/notices';
    const res = await send(
      'POST',
      path,
      approval,
      { approvalRequested, notice },
      {
        waitUntil: (p) => pending.push(p),
      },
    );
    expect(res.status).toBe(202);
    await Promise.all(pending);
    expect(approvalRequested).toHaveBeenCalledWith('A', approval);
    expect(notice).not.toHaveBeenCalled();
    // No door: taken, nothing sent; the other notices still need theirs.
    expect((await send('POST', path, approval, {})).status).toBe(202);
    expect((await send('POST', path, { type: 'shared', actorId: 'user_a' }, {})).status).toBe(404);
    // A handler that throws is logged, never the index's problem.
    const failing = vi.fn(async () => {
      throw new Error('boom');
    });
    await send(
      'POST',
      path,
      approval,
      { approvalRequested: failing },
      {
        waitUntil: (p) => pending.push(p),
      },
    );
    await Promise.all(pending);
    expect(warn).toHaveBeenCalledWith('[internal] notice failed', {
      type: 'approval_requested',
      error: 'Error: boom',
    });
  });

  it('hands each access notice to its own handler, and takes it with nothing to do without one', async () => {
    const pending: Promise<unknown>[] = [];
    const asked = {
      type: 'access_requested',
      requestId: 'ar_1',
      requesterId: 'user_b',
      requesterName: 'Bo',
      recipientIds: ['user_a'],
      itemTitle: 'Roadmap',
      note: 'On the launch team',
    };
    const granted = {
      type: 'access_granted',
      requestId: 'ar_1',
      requesterId: 'user_b',
      granterId: 'user_a',
      granterName: null,
      level: 'view',
      itemTitle: 'Roadmap',
    };
    const accessRequested = vi.fn(async () => {});
    const accessGranted = vi.fn(async () => {});
    const notice = vi.fn(async () => {});
    const path = '/api/internal/items/A/notices';
    const handlers = { accessRequested, accessGranted, notice };
    const waitUntil = { waitUntil: (p: Promise<unknown>) => pending.push(p) };
    expect((await send('POST', path, asked, handlers, waitUntil)).status).toBe(202);
    expect((await send('POST', path, granted, handlers, waitUntil)).status).toBe(202);
    await Promise.all(pending);
    expect(accessRequested).toHaveBeenCalledWith('A', asked);
    expect(accessGranted).toHaveBeenCalledWith('A', granted);
    expect(notice).not.toHaveBeenCalled();
    // No door: taken, nothing sent.
    expect((await send('POST', path, asked, {})).status).toBe(202);
    expect((await send('POST', path, granted, {})).status).toBe(202);
  });

  it('copies, answering a missing source and a conflict', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    let seen: unknown = null;
    const ok = await send(
      'POST',
      '/api/internal/items/A/copy-to/B',
      { tabId: 't' },
      {
        copy: async (_f, _t, tab, copier) => {
          seen = copier;
          return { tabs: tab ? 1 : 2, items: 0 };
        },
      },
    );
    expect(ok.status).toBe(201);
    expect(await ok.json()).toEqual({ ok: true, tabs: 1, items: 0 });
    // An index that does not say who copies leaves them null.
    expect(seen).toEqual({ by: null, code: null, ip: null });
    await send(
      'POST',
      '/api/internal/items/A/copy-to/B',
      { by: 'user_b', code: 'abc123', tabId: null, ip: '2001:db8::1' },
      {
        copy: async (_f, _t, _tab, copier) => {
          seen = copier;
          return { tabs: 1, items: 0 };
        },
      },
    );
    expect(seen).toEqual({ by: 'user_b', code: 'abc123', ip: '2001:db8::1' });
    // Anything but an address is no address.
    await send(
      'POST',
      '/api/internal/items/A/copy-to/B',
      { by: 'user_b', ip: '<script>' },
      {
        copy: async (_f, _t, _tab, copier) => {
          seen = copier;
          return { tabs: 1, items: 0 };
        },
      },
    );
    expect(seen).toEqual({ by: 'user_b', code: null, ip: null });
    // The index's title for the copy reaches the app trimmed and at most TITLE_MAX; anything else is none.
    const titled = async (body: Record<string, unknown>) => {
      let named: string | null | undefined;
      await send('POST', '/api/internal/items/A/copy-to/B', body, {
        copy: async (_f, _t, _tab, _copier, title) => {
          named = title;
          return { tabs: 1, items: 0 };
        },
      });
      return named;
    };
    expect(await titled({ title: '  Roadmap (copy) ' })).toBe('Roadmap (copy)');
    expect(await titled({ title: 'x'.repeat(TITLE_MAX + 9) })).toBe('x'.repeat(TITLE_MAX));
    expect(await titled({})).toBeNull();
    expect(await titled({ title: '   ' })).toBeNull();
    expect(await titled({ title: 7 })).toBeNull();
    expect(
      (await send('POST', '/api/internal/items/A/copy-to/B', {}, { copy: async () => 'not_found' }))
        .status,
    ).toBe(404);
    const conflict = await send(
      'POST',
      '/api/internal/items/A/copy-to/B',
      {},
      {
        copy: async () => {
          throw new Error('UNIQUE');
        },
      },
    );
    expect(conflict.status).toBe(409);
    expect(
      (await send('POST', '/api/internal/items/A/copy-to/A', {}, { copy: async () => 'not_found' }))
        .status,
    ).toBe(400);
  });

  it('is a 404 for a door the app does not handle', async () => {
    expect((await send('POST', '/api/internal/items/A/revoke', { codes: [] }, {})).status).toBe(
      404,
    );
  });
});

describe('the person door', () => {
  it('drops what the app keeps for a closed account and anonymises their items', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const personClosed = vi.fn(async () => {});
    const anonymise = vi.fn(async () => {});
    const res = await send(
      'POST',
      '/api/internal/people/user_a/purge',
      { items: ['A', 'B'] },
      { personClosed, anonymise },
    );
    expect(await res.json()).toEqual({ ok: true, anonymised: 2, unreached: [] });
    expect(personClosed).toHaveBeenCalledWith('user_a');
    expect(anonymise).toHaveBeenCalledWith('B', 'user_a', []);
  });

  it('hands each item the guests merged into the account, once each and never the person (Work Tracker 1241)', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const anonymise = vi.fn(async () => {});
    const res = await send(
      'POST',
      '/api/internal/people/guest_a/purge',
      { items: ['A'], guests: ['guest_g1', 'guest_g2', 'guest_g1', 'guest_a'] },
      { anonymise },
    );
    expect(res.status).toBe(200);
    expect(anonymise).toHaveBeenCalledWith('A', 'guest_a', ['guest_g1', 'guest_g2']);
    for (const guests of [
      'guest_g1',
      ['user_b'],
      ['guest_g1', 5],
      Array.from({ length: 33 }, (_, i) => `guest_g${i}`),
    ]) {
      expect(
        (await send('POST', '/api/internal/people/user_a/purge', { items: [], guests }, {})).status,
      ).toBe(400);
    }
  });

  it('answers 503 while an item was not reached, and refuses a bad person or list', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const anonymise = async (id: string) => {
      if (id === 'B') throw new Error('down');
    };
    expect(
      (
        await send(
          'POST',
          '/api/internal/people/user_a/purge',
          { items: ['A', 'B'] },
          { anonymise },
        )
      ).status,
    ).toBe(503);
    expect((await send('POST', '/api/internal/people/robert/purge', {}, {})).status).toBe(404);
    expect(
      (await send('POST', '/api/internal/people/user_a/purge', { items: 'A' }, {})).status,
    ).toBe(400);
  });
});

describe('the guest-merge door', () => {
  it("moves what the app keeps for the guest to the account, and confirms when there's nothing to move", async () => {
    const personMerged = vi.fn(async () => {});
    const res = await send(
      'POST',
      '/api/internal/people/guest_g1/merge',
      { into: 'user_u1' },
      { personMerged },
    );
    expect(res.status).toBe(200);
    expect(personMerged).toHaveBeenCalledWith('guest_g1', 'user_u1', { legacy: false });
    expect(
      (await send('POST', '/api/internal/people/guest_g1/merge', { into: 'user_u1' }, {})).status,
    ).toBe(200);
  });

  it('answers 503 when the move fails, and refuses anything but a guest into an account', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const personMerged = async () => {
      throw new Error('down');
    };
    expect(
      (
        await send(
          'POST',
          '/api/internal/people/guest_g1/merge',
          { into: 'user_u1' },
          { personMerged },
        )
      ).status,
    ).toBe(503);
    expect(
      (await send('POST', '/api/internal/people/user_a/merge', { into: 'user_u1' }, {})).status,
    ).toBe(404);
    for (const into of ['guest_g2', '', 7, undefined]) {
      expect((await send('POST', '/api/internal/people/guest_g1/merge', { into }, {})).status).toBe(
        400,
      );
    }
  });
});

describe('the revoked AI tool door (Work Tracker 1294)', () => {
  const door = (body: unknown, handlers: Partial<InternalItemHandlers>, person = 'user_a') =>
    send('POST', `/api/internal/people/${person}/assistant-revoked`, body, handlers);

  it('tells each item, once, which of the person’s tools to forget', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const assistantRevoked = vi.fn(async () => {});
    const res = await door({ client: ' Claude ', items: ['A', 'B', 'A'] }, { assistantRevoked });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, reached: 2, unreached: [] });
    expect(assistantRevoked.mock.calls).toEqual([
      ['A', 'user_a', 'Claude'],
      ['B', 'user_a', 'Claude'],
    ]);
  });

  it('answers 503 with the items not reached, so the index asks again', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const assistantRevoked = async (id: string) => {
      if (id === 'B') throw new Error('down');
    };
    const res = await door({ client: 'Claude', items: ['A', 'B'] }, { assistantRevoked });
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ ok: false, reached: 1, unreached: ['B'] });
  });

  it('refuses a guest, a bad name or list, and is a 404 for an app without the handler', async () => {
    const assistantRevoked = vi.fn(async () => {});
    expect((await door({ client: 'Claude', items: [] }, {})).status).toBe(404);
    expect(
      (await door({ client: 'Claude', items: [] }, { assistantRevoked }, 'guest_a')).status,
    ).toBe(404);
    for (const body of [
      { items: [] },
      { client: '  ', items: [] },
      { client: 'x'.repeat(81), items: [] },
      { client: 'Claude', items: 'A' },
      { client: 'Claude' },
      { client: 'Claude', items: [5] },
      { client: 'Claude', items: Array.from({ length: 101 }, (_, i) => `i${i}`) },
    ]) {
      expect((await door(body, { assistantRevoked })).status).toBe(400);
    }
    expect(assistantRevoked).not.toHaveBeenCalled();
  });
});
