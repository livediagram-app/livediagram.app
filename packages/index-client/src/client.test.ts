import { describe, expect, it, vi } from 'vitest';
import {
  boundedSignal,
  createIndexAppClient,
  createIndexClient,
  INDEX_READ_TIMEOUT_MS,
  IndexError,
  indexSearchText,
  queryString,
  retryAfterMsOf,
} from './client';
import { APP_KINDS, APPS, levelAtLeast, SEARCH_MAX, SEARCH_WORDS_MAX } from './constants';

type Seen = { url: string; method: string; headers: Headers; body: unknown };

function fakeFetch(respond: (seen: Seen) => Response = () => Response.json({})) {
  const seen: Seen[] = [];
  const doFetch = (async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const entry: Seen = {
      url: String(input),
      method: init.method ?? 'GET',
      headers: new Headers(init.headers),
      body: typeof init.body === 'string' ? JSON.parse(init.body) : undefined,
    };
    seen.push(entry);
    return respond(entry);
  }) as typeof fetch;
  return { seen, doFetch };
}

describe('constants', () => {
  it('give every app one kind', () => {
    expect(APPS.map((app) => APP_KINDS[app])).toEqual([
      'canvas',
      'plan',
      'document',
      'design',
      'space',
      'knowledgebase',
    ]);
  });

  it('order the levels', () => {
    expect(levelAtLeast('edit', 'participate')).toBe(true);
    expect(levelAtLeast('participate', 'participate')).toBe(true);
    expect(levelAtLeast('view', 'participate')).toBe(false);
  });
});

describe('queryString', () => {
  it('drops unset values and encodes the rest', () => {
    expect(queryString({ app: 'liveplanner', q: 'a&b %', folder: undefined, team: null })).toBe(
      '?app=liveplanner&q=a%26b+%25',
    );
    expect(queryString({})).toBe('');
    expect(queryString({ q: '' })).toBe('');
  });
});

describe('createIndexClient', () => {
  it("calls its own origin's /api/index by default, with the bearer token", async () => {
    const { seen, doFetch } = fakeFetch(() => Response.json({ items: [], nextCursor: null }));
    const client = createIndexClient({ getToken: () => 'tok', fetch: doFetch });
    await client.listItems({ app: 'liveplanner', view: 'recent', limit: 20 });
    expect(seen[0]).toMatchObject({
      url: '/api/index/items?app=liveplanner&view=recent&limit=20',
      method: 'GET',
    });
    expect(seen[0]!.headers.get('Authorization')).toBe('Bearer tok');
  });

  it("asks Home's folded reads beside Recent's page: `mine` as a cap, `any` as 1", async () => {
    const { seen, doFetch } = fakeFetch(() => Response.json({ items: [], nextCursor: null }));
    const client = createIndexClient({ getToken: () => 'tok', fetch: doFetch });
    await client.listItems({ view: 'recent', limit: 8, used: 4, mine: 200, any: true });
    await client.listItems({ view: 'recent', any: false });
    expect(seen.map((s) => s.url)).toEqual([
      '/api/index/items?view=recent&limit=8&used=4&mine=200&any=1',
      '/api/index/items?view=recent',
    ]);
  });

  it('builds each path, method and body', async () => {
    const { seen, doFetch } = fakeFetch((s) =>
      s.method === 'DELETE' || s.url.includes('/open')
        ? new Response(null, { status: 204 })
        : Response.json({}),
    );
    const client = createIndexClient({
      baseUrl: 'http://localhost:8793/api/index/',
      getToken: async () => 'tok',
      fetch: doFetch,
    });
    await client.createItem({ app: 'livedesign', title: 'Logo' });
    await client.updateItem('i/1', { title: 'New' });
    await client.deleteItem('i1', { permanent: true });
    await client.deleteItem('i1');
    await client.setPlacementDefault('mode:plan', 'f1');
    await client.setSharePassword('i1', null);
    await client.extendShareLink('CODE');
    await client.emptyTrash({ team: 'team-1' });
    await client.recordOpen('i1');
    await client.deleteItem('i1', { permanent: true, fromTrash: true });
    await client.deleteItem('i1', { fromLive: true });
    await client.restoreItem('i1', { fromTrash: true });
    await client.restoreItem('i1');
    await client.updateItem('i1', { folderId: null }, { fromArchived: true });
    expect(seen.map((s) => `${s.method} ${s.url}`)).toEqual([
      'POST http://localhost:8793/api/index/items',
      'PATCH http://localhost:8793/api/index/items/i%2F1',
      'DELETE http://localhost:8793/api/index/items/i1?permanent=true',
      'DELETE http://localhost:8793/api/index/items/i1',
      'PUT http://localhost:8793/api/index/placement-defaults/mode%3Aplan',
      'PUT http://localhost:8793/api/index/items/i1/share-password',
      'POST http://localhost:8793/api/index/share/CODE/extend',
      'DELETE http://localhost:8793/api/index/trash?team=team-1',
      'POST http://localhost:8793/api/index/items/i1/open',
      'DELETE http://localhost:8793/api/index/items/i1?permanent=true&from=trash',
      'DELETE http://localhost:8793/api/index/items/i1?from=live',
      'POST http://localhost:8793/api/index/items/i1/restore?from=trash',
      'POST http://localhost:8793/api/index/items/i1/restore',
      'PATCH http://localhost:8793/api/index/items/i1?from=archived',
    ]);
    expect(seen[0]!.body).toEqual({ app: 'livedesign', title: 'Logo' });
    expect(seen[0]!.headers.get('Content-Type')).toBe('application/json');
    expect(seen[4]!.body).toEqual({ folderId: 'f1' });
    expect(seen[5]!.body).toEqual({ password: null });
    expect(seen[2]!.headers.get('Content-Type')).toBeNull();
  });

  it('asks for access, and grants or declines a request', async () => {
    const { seen, doFetch } = fakeFetch((s) =>
      s.url.endsWith('/decline') ? new Response(null, { status: 204 }) : Response.json({}),
    );
    const client = createIndexClient({
      baseUrl: 'http://localhost:8793/api/index',
      getToken: async () => 'tok',
      fetch: doFetch,
    });
    await client.requestAccess('i1', { note: 'Please' });
    await client.requestAccess('i1');
    await client.grantAccessRequest('i1', 'ar/1', { level: 'edit' });
    await client.grantAccessRequest('i1', 'ar_2');
    await client.declineAccessRequest('i1', 'ar_3');
    expect(seen.map((s) => `${s.method} ${s.url}`)).toEqual([
      'POST http://localhost:8793/api/index/items/i1/access-requests',
      'POST http://localhost:8793/api/index/items/i1/access-requests',
      'POST http://localhost:8793/api/index/items/i1/access-requests/ar%2F1/grant',
      'POST http://localhost:8793/api/index/items/i1/access-requests/ar_2/grant',
      'POST http://localhost:8793/api/index/items/i1/access-requests/ar_3/decline',
    ]);
    expect(seen.map((s) => s.body)).toEqual([
      { note: 'Please' },
      {},
      { level: 'edit' },
      {},
      undefined,
    ]);
  });

  it('sends a link visitor’s code and password, and no token when there is none', async () => {
    const { seen, doFetch } = fakeFetch(() =>
      Response.json({ grant: 'g', level: 'view', tabId: null, expiresAt: 1 }),
    );
    const client = createIndexClient({ getToken: () => null, fetch: doFetch });
    const out = await client.grant('i1', { code: 'ABC', password: 'pw' });
    expect(out.grant).toBe('g');
    expect(seen[0]!.headers.get('Authorization')).toBeNull();
    expect(seen[0]!.headers.get('X-Share-Code')).toBe('ABC');
    expect(seen[0]!.headers.get('X-Share-Password')).toBe('pw');
    await client.resolveShare('XYZ');
    expect(seen[1]!.url).toBe('/api/index/share/XYZ');
    expect(seen[1]!.headers.get('X-Share-Code')).toBe('XYZ');
    expect(seen[1]!.headers.get('X-Share-Password')).toBeNull();
  });

  it('throws the error code with its status', async () => {
    const { doFetch } = fakeFetch(() =>
      Response.json({ error: 'password_required' }, { status: 401 }),
    );
    const client = createIndexClient({ getToken: () => null, fetch: doFetch });
    const err = await client.getItem('i1', { code: 'C' }).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(IndexError);
    expect(err).toMatchObject({ status: 401, code: 'password_required' });
  });

  it('reads the link a password refusal names, and only a code-sized string', async () => {
    const answers = [
      { error: 'password_required', link: 'ABCDEFGHJKMNPQ' },
      { error: 'password_required', link: 7 },
      { error: 'password_required', link: '' },
      { error: 'password_required', link: 'x'.repeat(65) },
      { error: 'password_required' },
    ];
    let i = 0;
    const { doFetch } = fakeFetch(() => Response.json(answers[i++], { status: 401 }));
    const client = createIndexClient({ getToken: () => null, fetch: doFetch });
    const links = [];
    for (let n = 0; n < answers.length; n++) {
      links.push(((await client.grant('i1').catch((e: unknown) => e)) as IndexError).link);
    }
    expect(links).toEqual(['ABCDEFGHJKMNPQ', null, null, null, null]);
  });

  it('reads the domains a sign-in refusal names, only as a short list of short strings', async () => {
    const answers = [
      { error: 'domain_not_allowed', domains: ['acme.com', 'b.org'] },
      { error: 'sign_in_required', domains: [] },
      { error: 'sign_in_required', domains: 'acme.com' },
      { error: 'sign_in_required', domains: [7] },
      { error: 'sign_in_required', domains: [''] },
      { error: 'sign_in_required', domains: ['x'.repeat(254)] },
      { error: 'sign_in_required', domains: Array.from({ length: 21 }, (_, i) => `d${i}.com`) },
      { error: 'sign_in_required' },
    ];
    let i = 0;
    const { doFetch } = fakeFetch(() => Response.json(answers[i++], { status: 401 }));
    const client = createIndexClient({ getToken: () => null, fetch: doFetch });
    const read = [];
    for (let n = 0; n < answers.length; n++) {
      read.push(((await client.resolveShare('C').catch((e: unknown) => e)) as IndexError).domains);
    }
    expect(read).toEqual([['acme.com', 'b.org'], [], null, null, null, null, null, null]);
  });

  it('sets the share sign-in rule', async () => {
    const { seen, doFetch } = fakeFetch(() =>
      Response.json({ signIn: { requireAccount: true, domains: ['acme.com'] } }),
    );
    const client = createIndexClient({ getToken: () => 't', fetch: doFetch });
    const answer = await client.setShareSignIn('i1', { requireAccount: true, domains: 'acme.com' });
    expect(answer.signIn).toEqual({ requireAccount: true, domains: ['acme.com'] });
    expect(seen[0]!.url).toBe('/api/index/items/i1/share-sign-in');
    expect(seen[0]!.method).toBe('PUT');
  });

  it('answers a non-JSON failure as unknown', async () => {
    const { doFetch } = fakeFetch(() => new Response('bad gateway', { status: 502 }));
    const client = createIndexClient({ getToken: () => 't', fetch: doFetch });
    await expect(client.listFolders()).rejects.toMatchObject({ status: 502, code: 'unknown' });
  });
});

// Work Tracker 1582: a move into the Trash answers its purge date beside the 204.
describe('createIndexClient deleteItem', () => {
  it('answers the purge date a move into the Trash names, and nothing for a purge', async () => {
    const moved = fakeFetch(
      () => new Response(null, { status: 204, headers: { 'X-Trash-Purge-At': '1700000000000' } }),
    );
    const client = createIndexClient({ getToken: async () => 't', fetch: moved.doFetch });
    expect(await client.deleteItem('i1')).toEqual({ purgeAt: 1_700_000_000_000 });
    const purged = fakeFetch(() => new Response(null, { status: 204 }));
    const other = createIndexClient({ getToken: async () => 't', fetch: purged.doFetch });
    expect(await other.deleteItem('i1', { permanent: true })).toBeUndefined();
    expect(purged.seen[0]!.url).toContain('permanent=true');
  });

  it('throws the index’s refusal', async () => {
    const refused = fakeFetch(() => Response.json({ error: 'trashed' }, { status: 410 }));
    const client = createIndexClient({ getToken: async () => 't', fetch: refused.doFetch });
    await expect(client.deleteItem('i1', { fromLive: true })).rejects.toMatchObject({
      status: 410,
      code: 'trashed',
    });
  });
});

describe('createIndexClient connected tabs', () => {
  it("sends the host's grant to each door, never a token in its place", async () => {
    const { seen, doFetch } = fakeFetch((s) =>
      s.method === 'DELETE' ? new Response(null, { status: 204 }) : Response.json({ ok: true }),
    );
    const client = createIndexClient({ getToken: () => 'tok', fetch: doFetch });
    await client.makeConnection('h/1', { targetId: 't1', tabId: 'tab1', both: true }, 'g1');
    await client.openConnection('cn_abc', 'g2');
    await client.takeBackConnection('cn_abc', 'g3');
    await client.makeBeside('h/1', { offer: 'plan', tabId: 'tab2' }, 'g4');
    expect(seen.map((s) => `${s.method} ${s.url}`)).toEqual([
      'POST /api/index/items/h%2F1/connections',
      'GET /api/index/connections/cn_abc',
      'DELETE /api/index/connections/cn_abc',
      'POST /api/index/items/h%2F1/beside',
    ]);
    expect(seen.map((s) => s.headers.get('X-Index-Grant'))).toEqual(['g1', 'g2', 'g3', 'g4']);
    expect(seen[3]!.body).toEqual({ offer: 'plan', tabId: 'tab2' });
    expect(seen[0]!.headers.get('Authorization')).toBe('Bearer tok');
    expect(seen[0]!.body).toEqual({ targetId: 't1', tabId: 'tab1', both: true });
  });

  it('throws why a connection opens nothing', async () => {
    const { doFetch } = fakeFetch(() =>
      Response.json({ error: 'connection_link_removed' }, { status: 410 }),
    );
    const client = createIndexClient({ getToken: () => null, fetch: doFetch });
    await expect(client.openConnection('cn_x', 'g')).rejects.toMatchObject({
      status: 410,
      code: 'connection_link_removed',
    });
  });
});

describe('createIndexClient linked tabs', () => {
  it('reads how two files stand and links them, as the person', async () => {
    const { seen, doFetch } = fakeFetch(() => Response.json({ source: 'can', target: 'can' }));
    const client = createIndexClient({ getToken: () => 'tok', fetch: doFetch });
    await client.linkedTabs('d/1', 'p 1');
    await client.linkTabs('d/1', 'p1');
    expect(seen.map((s) => `${s.method} ${s.url}`)).toEqual([
      'GET /api/index/items/d%2F1/linked-tabs?with=p+1',
      'POST /api/index/items/d%2F1/linked-tabs',
    ]);
    expect(seen[1]!.body).toEqual({ targetId: 'p1' });
    expect(seen.every((s) => s.headers.get('Authorization') === 'Bearer tok')).toBe(true);
  });
});

describe('createIndexClient reads', () => {
  it('pages folders and passes a signal through, so a superseded read is cancelled', async () => {
    const signals: (AbortSignal | null | undefined)[] = [];
    const urls: string[] = [];
    const doFetch = (async (input: RequestInfo | URL, init: RequestInit = {}) => {
      urls.push(String(input));
      signals.push(init.signal);
      init.signal?.throwIfAborted();
      return Response.json({ folders: [], items: [], nextCursor: null });
    }) as typeof fetch;
    const client = createIndexClient({ getToken: () => null, fetch: doFetch });
    const page = await client.listFolders({ limit: 200, cursor: 'c1' });
    expect(page.nextCursor).toBeNull();
    expect(urls[0]).toBe('/api/index/folders?limit=200&cursor=c1');

    const controller = new AbortController();
    controller.abort();
    await expect(
      client.listItems({ q: 'road' }, { signal: controller.signal }),
    ).rejects.toMatchObject({ name: 'AbortError' });
    // The caller's signal, bounded by the read's time limit (boundedSignal).
    expect(signals[1]?.aborted).toBe(true);
  });

  it('asks a search cut to what the index takes, never one it refuses', async () => {
    // A pasted sentence of 20 words, and a pasted title over SEARCH_MAX characters: the index answers either 400.
    const { seen, doFetch } = fakeFetch(() => Response.json({ items: [], nextCursor: null }));
    const client = createIndexClient({ getToken: () => null, fetch: doFetch });
    const sentence = Array.from({ length: 20 }, (_, i) => `w${i}`).join(' ');
    await client.listItems({ view: 'search', q: sentence });
    await client.listShared({ q: `  ${'long '.repeat(30)}title ${'x'.repeat(300)}` });
    const asked = seen.map((s) => new URL(s.url, 'http://x').searchParams.get('q')!);
    expect(asked[0]!.split(' ')).toEqual(sentence.split(' ').slice(0, SEARCH_WORDS_MAX));
    // Repeats count once, as the index counts them; a word that would cross the cap is left out whole.
    expect(asked[1]).toBe('long title');
    for (const q of asked) expect(q.length).toBeLessThanOrEqual(SEARCH_MAX);
  });

  it('cuts one word past the cap, never inside a surrogate pair', () => {
    expect(indexSearchText('a'.repeat(SEARCH_MAX + 5))).toHaveLength(SEARCH_MAX);
    const emoji = `${'a'.repeat(SEARCH_MAX - 1)}\u{1F600}`;
    expect(indexSearchText(emoji)).toBe('a'.repeat(SEARCH_MAX - 1));
    expect(indexSearchText('  ')).toBe('');
    expect(indexSearchText(' Road  map ')).toBe('Road map');
  });

  it('rejects a read cancelled after its headers came, never resolving null', async () => {
    // A superseded search: the answer's headers are in, then the caller aborts before its body is read.
    const controller = new AbortController();
    const doFetch = (async (_input: RequestInfo | URL, init: RequestInit = {}) => {
      const body = new ReadableStream<Uint8Array>({
        start(stream) {
          init.signal?.addEventListener('abort', () =>
            stream.error(new DOMException('aborted', 'AbortError')),
          );
        },
      });
      queueMicrotask(() => controller.abort());
      return new Response(body, { status: 200, headers: { 'Content-Type': 'application/json' } });
    }) as typeof fetch;
    const client = createIndexClient({ getToken: () => null, fetch: doFetch });
    await expect(
      client.listItems({ view: 'search', q: 'road' }, { signal: controller.signal }),
    ).rejects.toMatchObject({ name: 'AbortError' });
    // A 2xx whose body is not JSON rejects as well.
    const garbled = createIndexClient({
      getToken: () => null,
      fetch: (async () => new Response('<html>', { status: 200 })) as typeof fetch,
    });
    await expect(garbled.listItems({ q: 'road' })).rejects.toBeInstanceOf(SyntaxError);
  });

  it('reads a 204 as nothing, and an empty 200 as the broken answer it is', async () => {
    // The index answers a call with nothing to say as 204 (noContent, liveworkspace/apps/index/src/http.ts); a 2xx is
    // otherwise its JSON body, so an empty one rejects rather than resolve null for the caller to read.
    const answering = (status: number) =>
      createIndexClient({
        getToken: () => null,
        fetch: (async () => new Response(null, { status })) as typeof fetch,
      });
    await expect(answering(204).recordOpen('i1')).resolves.toBeUndefined();
    await expect(answering(200).listItems({ q: 'road' })).rejects.toBeInstanceOf(SyntaxError);
  });

  it("reads a team's audit log as pages and as CSV, with where the next file starts", async () => {
    const { seen, doFetch } = fakeFetch((s) =>
      s.url.includes('format=csv')
        ? new Response('Time,Kind\r\n', { headers: { 'X-Next-Cursor': 'c2' } })
        : Response.json({ events: [], nextCursor: null }),
    );
    const client = createIndexClient({ getToken: () => 'tok', fetch: doFetch });
    expect(await client.teamAudit({ team: 't1', kind: 'shared', limit: 20 })).toEqual({
      events: [],
      nextCursor: null,
    });
    expect(seen[0]!.url).toBe('/api/index/team-audit?team=t1&kind=shared&limit=20');
    expect(await client.teamAuditCsv({ team: 't1', from: 5 })).toEqual({
      csv: 'Time,Kind\r\n',
      nextCursor: 'c2',
    });
    expect(seen[1]!.url).toBe('/api/index/team-audit?team=t1&from=5&format=csv');
  });

  it("refuses a CSV read as any other, with the index's code or `unknown`", async () => {
    let answer = Response.json({ error: 'not_team_admin' }, { status: 403 });
    const doFetch = (async () => answer) as typeof fetch;
    const client = createIndexClient({ getToken: () => 'tok', fetch: doFetch });
    await expect(client.teamAuditCsv({ team: 't1' })).rejects.toMatchObject({
      status: 403,
      code: 'not_team_admin',
    });
    answer = new Response('down', { status: 502 });
    await expect(client.teamAuditCsv({ team: 't1' })).rejects.toMatchObject({
      status: 502,
      code: 'unknown',
    });
  });
});

describe('createIndexAppClient', () => {
  it("pushes with the app's key and name", async () => {
    const { seen, doFetch } = fakeFetch(() => new Response(null, { status: 204 }));
    const app = createIndexAppClient({
      app: 'liveplanner',
      key: 'k',
      baseUrl: 'http://localhost:8793/api/index',
      fetch: doFetch,
    });
    await app.pushSummary('i1', { elements: 3 }, 1000);
    await app.pushCollab('i1', 'tab 1', { threads: [], actions: [] });
    await app.pushUpdates('i1', []);
    expect(seen.map((s) => `${s.method} ${s.url}`)).toEqual([
      'PUT http://localhost:8793/api/index/app/items/i1/summary',
      'PUT http://localhost:8793/api/index/app/items/i1/collab/tab%201',
      'PUT http://localhost:8793/api/index/app/items/i1/updates',
    ]);
    expect(seen[2]!.body).toEqual({ updates: [] });
    expect(seen[0]!.headers.get('Authorization')).toBe('Bearer k');
    expect(seen[0]!.headers.get('X-Index-App')).toBe('liveplanner');
    expect(seen[0]!.body).toEqual({ summary: { elements: 3 }, updatedAt: 1000 });
  });

  it('defaults to production and throws a refusal', async () => {
    const { seen, doFetch } = fakeFetch(() =>
      Response.json({ error: 'wrong_app' }, { status: 403 }),
    );
    const app = createIndexAppClient({ app: 'livediagram', key: 'k', fetch: doFetch });
    await expect(app.pushSummary('i1', {}, 1)).rejects.toMatchObject({ code: 'wrong_app' });
    expect(seen[0]!.url).toBe('https://www.liveworkspace.app/api/index/app/items/i1/summary');
  });
  it("confirms and removes a connected tab with the app's key", async () => {
    const { seen, doFetch } = fakeFetch(() => new Response(null, { status: 204 }));
    const app = createIndexAppClient({ app: 'livedesign', key: 'k', fetch: doFetch });
    await app.confirmConnection('h1', 'cn_1', 'tab 1');
    await app.removeConnection('h1', 'cn_1', 'tab 1');
    expect(seen.map((s) => `${s.method} ${s.url}`)).toEqual([
      'PUT https://www.liveworkspace.app/api/index/app/items/h1/connections/cn_1?tab=tab%201',
      'DELETE https://www.liveworkspace.app/api/index/app/items/h1/connections/cn_1?tab=tab%201',
    ]);
    expect(seen[1]!.headers.get('Authorization')).toBe('Bearer k');
    expect(seen[1]!.headers.get('X-Index-App')).toBe('livedesign');
  });

  it("keeps a refusal's Retry-After on the IndexError, and null without one", async () => {
    const answers = [
      Response.json({ error: 'rate_limited' }, { status: 429, headers: { 'Retry-After': '120' } }),
      Response.json({ error: 'rate_limited' }, { status: 429 }),
    ];
    const { doFetch } = fakeFetch(() => answers.shift()!);
    const app = createIndexAppClient({ app: 'livediagram', key: 'k', fetch: doFetch });
    await expect(app.pushSummary('i1', {}, 1)).rejects.toMatchObject({
      status: 429,
      code: 'rate_limited',
      retryAfterMs: 120_000,
    });
    await expect(app.pushEvents('i1', [])).rejects.toMatchObject({ retryAfterMs: null });
    expect(new IndexError(500, 'x').retryAfterMs).toBeNull();
  });

  it("keeps a person's call's Retry-After too, and none from a stand-in response without headers", async () => {
    const { doFetch } = fakeFetch(() =>
      Response.json({ error: 'rate_limited' }, { status: 429, headers: { 'Retry-After': '5' } }),
    );
    const client = createIndexClient({ getToken: () => 'tok', fetch: doFetch });
    await expect(client.getItem('i1')).rejects.toMatchObject({ retryAfterMs: 5_000 });
    const bare = (async () =>
      ({ ok: false, status: 503, json: async () => ({}) }) as unknown as Response) as typeof fetch;
    const app = createIndexAppClient({ app: 'livediagram', key: 'k', fetch: bare });
    await expect(app.pushSummary('i1', {}, 1)).rejects.toMatchObject({
      status: 503,
      retryAfterMs: null,
    });
  });

  it('throws a refused connection door', async () => {
    const { doFetch } = fakeFetch(() => Response.json({ error: 'unauthorized' }, { status: 401 }));
    const app = createIndexAppClient({ app: 'livedesign', key: 'k', fetch: doFetch });
    await expect(app.removeConnection('h1', 'cn_1', 't')).rejects.toMatchObject({ status: 401 });
  });

  it("asks where Community posts' items stand, with the app's key, and throws a refusal", async () => {
    const posts = [{ id: 'i1', code: 'ABC', owner: 'user_a' }];
    const { seen, doFetch } = fakeFetch(() =>
      Response.json({ states: [{ id: 'i1', state: 'away' }] }),
    );
    const app = createIndexAppClient({ app: 'livediagram', key: 'k', fetch: doFetch });
    expect(await app.communityStates(posts)).toEqual([{ id: 'i1', state: 'away' }]);
    expect(seen[0]).toMatchObject({
      method: 'POST',
      url: 'https://www.liveworkspace.app/api/index/app/community/states',
      body: { posts },
    });
    expect(seen[0]!.headers.get('Authorization')).toBe('Bearer k');
    expect(seen[0]!.headers.get('X-Index-App')).toBe('livediagram');

    const refused = fakeFetch(() => Response.json({ error: 'unauthorized' }, { status: 401 }));
    const other = createIndexAppClient({ app: 'livediagram', key: 'k', fetch: refused.doFetch });
    await expect(other.communityStates(posts)).rejects.toMatchObject({ status: 401 });
  });
});

describe('retryAfterMsOf', () => {
  const NOW = Date.UTC(2026, 10, 12, 12, 0, 0);
  it('reads delta-seconds and an HTTP date', () => {
    expect(retryAfterMsOf('30', NOW)).toBe(30_000);
    expect(retryAfterMsOf(' 0 ', NOW)).toBe(0);
    expect(retryAfterMsOf(new Date(NOW + 90_000).toUTCString(), NOW)).toBe(90_000);
  });
  it('waits 0 for a date already past', () => {
    expect(retryAfterMsOf(new Date(NOW - 5_000).toUTCString(), NOW)).toBe(0);
  });
  it('is null for no header, an unreadable one, a negative one and a huge one', () => {
    for (const header of [
      null,
      undefined,
      '',
      '  ',
      'soon',
      '-5',
      '1.5e3',
      'Nope GMT',
      '9'.repeat(41),
    ])
      expect(retryAfterMsOf(header, NOW)).toBeNull();
  });
  it('reads a long run of digits up to its cap as a number, for the outbox to cap', () => {
    expect(retryAfterMsOf('9'.repeat(40), NOW)).toBeGreaterThan(1e40);
  });
});

// 2026-11-15: a read that never settled kept the Explorer on its placeholders. Reads are bounded; writes are not, since
// a write that timed out may still have landed.
describe('bounded reads', () => {
  function signals() {
    const seen: (AbortSignal | null | undefined)[] = [];
    const doFetch = (async (_input: RequestInfo | URL, init: RequestInit = {}) => {
      seen.push(init.signal);
      return Response.json({ items: [], nextCursor: null });
    }) as typeof fetch;
    return { seen, doFetch };
  }

  it('gives every read a time limit, and no write', async () => {
    const timeout = vi.spyOn(AbortSignal, 'timeout');
    try {
      const { seen, doFetch } = signals();
      const client = createIndexClient({ getToken: () => 'tok', fetch: doFetch });
      await client.listItems({ view: 'recent' });
      expect(timeout).toHaveBeenCalledWith(INDEX_READ_TIMEOUT_MS);
      expect(seen[0]).toBeInstanceOf(AbortSignal);
      timeout.mockClear();
      await client.restoreItem('i1');
      expect(timeout).not.toHaveBeenCalled();
      expect(seen[1]).toBeUndefined();
    } finally {
      timeout.mockRestore();
    }
  });

  it("fails a stalled read as a TimeoutError, and keeps the caller's own cancel", async () => {
    const timer = new AbortController();
    const timeout = vi.spyOn(AbortSignal, 'timeout').mockReturnValue(timer.signal);
    try {
      const stalled = ((_input: RequestInfo | URL, init: RequestInit = {}) =>
        new Promise<Response>((_resolve, reject) => {
          if (init.signal?.aborted) reject(init.signal.reason);
          init.signal?.addEventListener('abort', () => reject(init.signal!.reason));
        })) as typeof fetch;
      const client = createIndexClient({ getToken: () => 'tok', fetch: stalled });
      const read = client.listItems({ view: 'recent' });
      await Promise.resolve();
      await Promise.resolve();
      timer.abort(new DOMException('timed out', 'TimeoutError'));
      await expect(read).rejects.toMatchObject({ name: 'TimeoutError' });
      timeout.mockRestore();

      const mine = new AbortController();
      const cancelled = client.listItems({ view: 'recent' }, { signal: mine.signal });
      await Promise.resolve();
      await Promise.resolve();
      mine.abort();
      await expect(cancelled).rejects.toMatchObject({ name: 'AbortError' });
    } finally {
      timeout.mockRestore();
    }
  });

  it("leaves a read unbounded with a limit of 0, and the caller's signal alone where the runtime has no AbortSignal.any", () => {
    const mine = new AbortController().signal;
    expect(boundedSignal(mine, 0)).toBe(mine);
    expect(boundedSignal(undefined, 0)).toBeUndefined();
    const any = AbortSignal.any;
    try {
      // @ts-expect-error: an older runtime without it.
      AbortSignal.any = undefined;
      expect(boundedSignal(mine, 1000)).toBe(mine);
    } finally {
      AbortSignal.any = any;
    }
  });
});

describe('calendar feeds', () => {
  it('reads, makes, turns off and lists the cards of the person’s feed', async () => {
    const card = {
      key: 1,
      type: 'task',
      typeLabel: 'Task',
      title: 'A',
      board: null,
      due: '2026-11-20',
    };
    const row = { itemId: 'p1', itemTitle: 'Plan', cardId: 'c1', card, updatedAt: 5 };
    const { seen, doFetch } = fakeFetch(({ url, method }) =>
      method === 'DELETE'
        ? new Response(null, { status: 204 })
        : url.endsWith('/cards')
          ? Response.json({ cards: [row] })
          : Response.json({ feed: { createdAt: 3 } }),
    );
    const client = createIndexClient({
      baseUrl: 'https://x/api/index',
      getToken: () => 't',
      fetch: doFetch,
    });
    expect(await client.calendarFeed()).toEqual({ feed: { createdAt: 3 } });
    expect(await client.putCalendarFeed('ab')).toEqual({ feed: { createdAt: 3 } });
    expect(await client.deleteCalendarFeed()).toBeUndefined();
    expect(await client.calendarCards()).toEqual([row]);
    expect(seen.map((s) => `${s.method} ${s.url}`)).toEqual([
      'GET https://x/api/index/calendar-feed',
      'PUT https://x/api/index/calendar-feed',
      'DELETE https://x/api/index/calendar-feed',
      'GET https://x/api/index/calendar-feed/cards',
    ]);
    expect(seen[1]!.body).toEqual({ tokenHash: 'ab' });
  });

  it('names a token’s person for the app, or null', async () => {
    const { seen, doFetch } = fakeFetch(({ url }) =>
      url.endsWith('/known')
        ? Response.json({ personId: 'user_a' })
        : new Response(null, { status: 404 }),
    );
    const app = createIndexAppClient({
      app: 'liveplanner',
      key: 'k',
      baseUrl: 'https://x/api/index',
      fetch: doFetch,
    });
    expect(await app.calendarFeedByToken('known')).toBe('user_a');
    expect(await app.calendarFeedByToken('gone')).toBeNull();
    expect(seen[0]!.url).toBe('https://x/api/index/app/calendar-feeds/known');
    expect(seen[0]!.headers.get('X-Index-App')).toBe('liveplanner');
  });
});

describe('createIndexClient kits', () => {
  it("starts and removes a kit with the person's token", async () => {
    const { seen, doFetch } = fakeFetch((s) =>
      s.url.endsWith('/remove') ? new Response(null, { status: 204 }) : Response.json({ ok: true }),
    );
    const client = createIndexClient({ getToken: () => 'tok', fetch: doFetch });
    await client.startKit({ kit: 'website-build', level: 'edit', name: 'Apollo' });
    await client.removeKit({ folderId: 'f1', made: { board: 'i1' } });
    expect(seen.map((s) => `${s.method} ${s.url}`)).toEqual([
      'POST /api/index/kits',
      'POST /api/index/kits/remove',
    ]);
    expect(seen[0]!.body).toEqual({ kit: 'website-build', level: 'edit', name: 'Apollo' });
    expect(seen[1]!.headers.get('Authorization')).toBe('Bearer tok');
  });
});

describe('createIndexClient write-up', () => {
  it("reads an item's default knowledgebase and writes a page there", async () => {
    const { seen, doFetch } = fakeFetch((s) =>
      s.method === 'POST'
        ? Response.json({ page: { title: 'T', link: 'https://k/p' } }, { status: 201 })
        : Response.json({ knowledgebase: { id: 'kb1', title: 'Wiki' } }),
    );
    const client = createIndexClient({ getToken: () => 'tok', fetch: doFetch });
    expect(await client.writeUpTarget('a/b')).toEqual({
      knowledgebase: { id: 'kb1', title: 'Wiki' },
    });
    const ask = { knowledgebase: 'kb1', title: 'T', body: 'B' };
    expect(await client.writeUp('i1', ask)).toEqual({ page: { title: 'T', link: 'https://k/p' } });
    expect(seen.map((s) => `${s.method} ${s.url}`)).toEqual([
      'GET /api/index/items/a%2Fb/write-up',
      'POST /api/index/items/i1/write-up',
    ]);
    expect(seen[1]!.body).toEqual(ask);
  });
});

describe('startItemCall', () => {
  it('sends the Calls Space only when one is chosen', async () => {
    const { seen, doFetch } = fakeFetch(() => Response.json({ call: {}, started: true }));
    const client = createIndexClient({ getToken: () => 'tok', fetch: doFetch });
    await client.startItemCall('i1');
    await client.startItemCall('i1', null, null);
    await client.startItemCall('i1', null, 'lh_room');
    expect(seen.map((s) => s.body)).toEqual([{}, {}, { space: 'lh_room' }]);
    expect(seen.every((s) => s.method === 'POST' && s.url.endsWith('/items/i1/calls'))).toBe(true);
  });
});

describe('keepCallSpace', () => {
  it('posts the chosen Space to its keep door', async () => {
    const { seen, doFetch } = fakeFetch(() => new Response(null, { status: 204 }));
    const client = createIndexClient({ getToken: () => 'tok', fetch: doFetch });
    await client.keepCallSpace('lh_room');
    expect(seen).toEqual([expect.objectContaining({ method: 'POST' })]);
    expect(seen[0]!.url.endsWith('/items/lh_room/call/keep')).toBe(true);
  });
});

describe('endSpaceCall', () => {
  it("posts End Call to the Space's end door", async () => {
    const { seen, doFetch } = fakeFetch(() => new Response(null, { status: 204 }));
    const client = createIndexClient({ getToken: () => 'tok', fetch: doFetch });
    await client.endSpaceCall('lh_room');
    expect(seen).toEqual([expect.objectContaining({ method: 'POST' })]);
    expect(seen[0]!.url.endsWith('/items/lh_room/call/end')).toBe(true);
  });
});
