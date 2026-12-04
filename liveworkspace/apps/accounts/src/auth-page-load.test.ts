// The no-click sign-in a call tab takes (Work Tracker 1520), through the whole Worker as production runs it
// (index.ts, BASE_URL on www., real Better Auth over an in-memory D1): signed in, signed in with a guest from before,
// signed out, a guest, on www. and on the bare domain, with a doubled cookie. Then a page load that fails on a sign-in
// route: the calm page with a way back and a reference (liveworkspace/docs/specs/003-accounts/sign-in.md "When signing
// in fails on a page"), while an API caller keeps the JSON.
import { unavailableD1 } from '@liveworkspace/api-kit/testing/unavailable-d1';
import { makeSignature } from 'better-auth/crypto';
import type { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AUTH_ERROR_COPY } from './auth-error-page.ts';
import type { Env } from './env.ts';
import { GUEST_COOKIE, signGuestCookie } from './guests.ts';
import worker from './index.ts';
import { addClient, testD1 } from './test-d1.ts';

const WWW = 'https://www.liveworkspace.app';
const BARE = 'https://liveworkspace.app';
const SECRET = 'test-secret-that-is-at-least-32-characters';
const RESOURCE = 'https://liveplanner.app/api';
const CALLBACK = 'https://www.liveplanner.app/api/auth/callback';
const HUDDLE_CALLBACK = 'https://www.livehuddle.app/api/auth/callback';
const INDEX_URL = `${WWW}/api/index`;
const SESSION = '__Secure-better-auth.session_token';
const REFERENCE = /[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}/;

const ctx = {
  waitUntil: () => {},
  passThroughOnException: () => {},
} as unknown as ExecutionContext;
// What a browser sends on a navigation, and what a page's fetch sends.
const NAVIGATION = {
  Accept: 'text/html,application/xhtml+xml',
  'Sec-Fetch-Mode': 'navigate',
  'Sec-Fetch-Dest': 'document',
};
const FETCH = { Accept: '*/*', 'Sec-Fetch-Mode': 'cors', 'Sec-Fetch-Dest': 'empty' };

let sql: DatabaseSync;
let env: Env;
let merges: unknown[];

beforeEach(() => {
  let db: D1Database;
  ({ db, sql } = testD1());
  const now = new Date().toISOString();
  for (const [clientId, app, callback, resource] of [
    ['liveplanner-client', 'liveplanner.app', CALLBACK, RESOURCE],
    ['livehuddle-client', 'livehuddle.app', HUDDLE_CALLBACK, 'https://livehuddle.app/api'],
  ] as const) {
    addClient(sql, clientId, app);
    sql
      .prepare(
        'UPDATE oauthClient SET redirectUris = ?, disabled = 0, skipConsent = 1 WHERE clientId = ?',
      )
      .run(JSON.stringify([callback]), clientId);
    sql
      .prepare(
        'INSERT INTO oauthResource (id, identifier, name, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?)',
      )
      .run(resource, resource, resource, now, now);
    sql
      .prepare(
        'INSERT INTO oauthClientResource (id, clientId, resourceId, createdAt) VALUES (?, ?, ?, ?)',
      )
      .run(`${clientId}:${resource}`, clientId, resource, now);
  }
  merges = [];
  vi.stubGlobal('fetch', async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input instanceof Request ? input.url : input);
    if (url.startsWith(INDEX_URL)) {
      merges.push(JSON.parse(String(init?.body)));
      return new Response(null, { status: 204 });
    }
    return Response.json({ success: true });
  });
  // A fresh object per test, so getAuth builds a fresh instance over this test's database.
  env = {
    ENVIRONMENT: 'production',
    BASE_URL: WWW,
    BETTER_AUTH_SECRET: SECRET,
    AUTH_DB: db,
    INDEX_URL,
    INDEX_MERGE_KEY: 'merge-key',
    SIGN_IN_ON_APP_ORIGINS: 'true',
    GOOGLE_ON_APP_ORIGINS: 'false',
  } as unknown as Env;
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

// A signed-in browser: an account and its session, and the cookie Better Auth reads.
async function signedIn(): Promise<{ userId: string; cookie: string }> {
  const userId = `user_${crypto.randomUUID()}`;
  const token = crypto.randomUUID();
  const now = new Date();
  const later = new Date(now.getTime() + 86_400_000);
  sql
    .prepare(
      'INSERT INTO "user" (id, name, email, emailVerified, createdAt, updatedAt) VALUES (?, ?, ?, 1, ?, ?)',
    )
    .run(userId, 'Ada', `${userId}@example.com`, now.toISOString(), now.toISOString());
  sql
    .prepare(
      'INSERT INTO "session" (id, expiresAt, token, createdAt, updatedAt, userId) VALUES (?, ?, ?, ?, ?, ?)',
    )
    .run(
      crypto.randomUUID(),
      later.toISOString(),
      token,
      now.toISOString(),
      now.toISOString(),
      userId,
    );
  const signed = `${token}.${await makeSignature(token, SECRET)}`;
  return { userId, cookie: `${SESSION}=${encodeURIComponent(signed)}` };
}

async function guest(): Promise<{ guestId: string; cookie: string }> {
  const guestId = `guest_${crypto.randomUUID()}`;
  return { guestId, cookie: `${GUEST_COOKIE}=${await signGuestCookie(guestId, SECRET)}` };
}

// The silent sign-in's authorize (@liveworkspace/auth-client silent.ts startSilentSignIn), as liveplanner sends it.
function silentAuthorize(
  origin: string,
  cookie: string | null,
  { clientId = 'liveplanner-client', redirectUri = CALLBACK, resource = RESOURCE } = {},
) {
  const query = new URLSearchParams({
    response_type: 'code',
    client_id: clientId,
    redirect_uri: redirectUri,
    scope: 'openid profile email offline_access',
    state: 'silent-state',
    code_challenge: 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM',
    code_challenge_method: 'S256',
    resource,
    prompt: 'none',
  });
  return worker.fetch(
    new Request(`${origin}/api/auth/oauth2/authorize?${query}`, {
      headers: { ...NAVIGATION, ...(cookie ? { Cookie: cookie } : {}) },
    }),
    env,
    ctx,
  );
}

const locationOf = (response: Response) => new URL(response.headers.get('location')!);
const guestCleared = (response: Response) =>
  response.headers
    .getSetCookie()
    .some((c) => c.startsWith(`${GUEST_COOKIE}=;`) && /Max-Age=0/.test(c));

describe('the silent sign-in a call tab takes, through the whole Worker', () => {
  it.each([
    ['www.', WWW],
    ['the bare domain', BARE],
  ])('signs in someone with a session on %s, a code straight back', async (_, origin) => {
    const { cookie } = await signedIn();
    const response = await silentAuthorize(origin, cookie);
    expect(response.status).toBe(302);
    const back = locationOf(response);
    expect(`${back.origin}${back.pathname}`).toBe(CALLBACK);
    expect(back.searchParams.get('code')).toBeTruthy();
    expect(back.searchParams.get('state')).toBe('silent-state');
    expect(merges).toEqual([]);
  });

  it.each([
    ['www.', WWW],
    ['the bare domain', BARE],
  ])(
    'hands a guest from before to the signed-in account on %s, and clears the guest cookie',
    async (_, origin) => {
      const { cookie, userId } = await signedIn();
      const { cookie: guestCookie, guestId } = await guest();
      const response = await silentAuthorize(origin, `${cookie}; ${guestCookie}`);
      expect(response.status).toBe(302);
      expect(locationOf(response).searchParams.get('code')).toBeTruthy();
      expect(merges).toEqual([{ guestId, userId }]);
      expect(guestCleared(response)).toBe(true);
    },
  );

  it('signs in livehuddle the same way (its ACCOUNTS_URL is www.)', async () => {
    const { cookie, userId } = await signedIn();
    const { cookie: guestCookie, guestId } = await guest();
    const response = await silentAuthorize(WWW, `${cookie}; ${guestCookie}`, {
      clientId: 'livehuddle-client',
      redirectUri: HUDDLE_CALLBACK,
      resource: 'https://livehuddle.app/api',
    });
    expect(response.status).toBe(302);
    const back = locationOf(response);
    expect(`${back.origin}${back.pathname}`).toBe(HUDDLE_CALLBACK);
    expect(back.searchParams.get('code')).toBeTruthy();
    expect(merges).toEqual([{ guestId, userId }]);
  });

  it('keeps the session when the cookie comes twice, one copy stale', async () => {
    const { cookie } = await signedIn();
    const stale = `${SESSION}=${encodeURIComponent(`old.${await makeSignature('old', 'another-secret-of-at-least-32-chars!')}`)}`;
    const response = await silentAuthorize(BARE, `${stale}; ${cookie}`);
    expect(response.status).toBe(302);
    expect(locationOf(response).searchParams.get('code')).toBeTruthy();
  });

  it.each([
    ['signed out', async () => null],
    ['a guest', async () => (await guest()).cookie],
  ])('sends someone %s straight back as login_required, never a page', async (_, cookieOf) => {
    const response = await silentAuthorize(BARE, await cookieOf());
    expect(response.status).toBe(302);
    const back = locationOf(response);
    expect(`${back.origin}${back.pathname}`).toBe(CALLBACK);
    expect(back.searchParams.get('error')).toBe('login_required');
    expect(merges).toEqual([]);
    expect(guestCleared(response)).toBe(false);
  });
});

describe('a sign-in route that fails on a page load', () => {
  // A secret too short for Better Auth: getAuth throws inside the guard, as any bug on the route would.
  const broken = () => ({ ...env, BETTER_AUTH_SECRET: 'short' }) as Env;

  it('answers a navigation with the page, its way back and a reference that is in the log line', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const query = new URLSearchParams({ redirect_uri: CALLBACK, state: 'silent-state' });
    const response = await worker.fetch(
      new Request(`${BARE}/api/auth/oauth2/authorize?${query}`, { headers: NAVIGATION }),
      broken(),
      ctx,
    );
    expect(response.status).toBe(500);
    expect(response.headers.get('Content-Type')).toBe('text/html; charset=utf-8');
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    const html = await response.text();
    expect(html).toContain(AUTH_ERROR_COPY.server.title);
    expect(html).toContain(
      `href="${CALLBACK}?error=server_error&amp;state=silent-state">${AUTH_ERROR_COPY.back('liveplanner')}</a>`,
    );
    expect(html).not.toContain('BETTER_AUTH_SECRET');
    const reference = html.match(REFERENCE)![0];
    expect(error).toHaveBeenCalledWith(
      `api error route=Get.Auth.Oauth2.Authorize ref=${reference}`,
      expect.any(Error),
    );
  });

  it('keeps the JSON for an API caller', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const response = await worker.fetch(
      new Request(`${BARE}/api/auth/oauth2/authorize`, { headers: FETCH }),
      broken(),
      ctx,
    );
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: 'internal_error' });
    expect(error).toHaveBeenCalledWith(
      'api error route=Get.Auth.Oauth2.Authorize',
      expect.any(Error),
    );
  });

  it('answers D1 being down on a navigation with the page, 503 and Retry-After', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { cookie } = await signedIn();
    const response = await worker.fetch(
      new Request(`${WWW}/api/auth/get-session`, { headers: { ...NAVIGATION, Cookie: cookie } }),
      { ...env, AUTH_DB: unavailableD1() } as Env,
      ctx,
    );
    expect(response.status).toBe(503);
    expect(response.headers.get('Retry-After')).toBe('5');
    expect(await response.text()).toContain(AUTH_ERROR_COPY.server.title);
  });

  it('turns an error answer on a navigation into the page, keeping its status, and leaves a fetch its JSON', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    // The sign-out hop for a client nobody registered: 400 invalid_client.
    const url = `${WWW}/api/auth/end-session?client_id=nobody`;
    const page = await worker.fetch(new Request(url, { headers: NAVIGATION }), env, ctx);
    expect(page.status).toBe(400);
    expect(page.headers.get('Content-Type')).toBe('text/html; charset=utf-8');
    const html = await page.text();
    expect(html).toContain(AUTH_ERROR_COPY.refused.title);
    expect(warn).toHaveBeenCalledWith(
      `[auth] page refused route=Get.Auth.EndSession ref=${html.match(REFERENCE)![0]} status=400 code=invalid_client`,
    );
    const api = await worker.fetch(new Request(url, { headers: FETCH }), env, ctx);
    expect(api.status).toBe(400);
    expect(await api.json()).toEqual({ error: 'invalid_client' });
  });

  it("sends Better Auth's authorize failure to its error page, which is ours", async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const url = `${WWW}/api/auth/oauth2/authorize?client_id=nobody&response_type=code`;
    const redirect = await worker.fetch(new Request(url, { headers: NAVIGATION }), env, ctx);
    expect(redirect.status).toBe(302);
    const location = redirect.headers.get('location')!;
    expect(location).toMatch(
      /^https:\/\/www\.liveworkspace\.app\/api\/auth\/error\?error=invalid_client/,
    );
    const page = await worker.fetch(new Request(location, { headers: NAVIGATION }), env, ctx);
    expect(page.status).toBe(400);
    const html = await page.text();
    expect(html).toContain(AUTH_ERROR_COPY.refused.title);
    expect(html).not.toContain('client not found');
  });

  it("answers Better Auth's own error page with ours, never echoing its description", async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const response = await worker.fetch(
      new Request(
        `${WWW}/api/auth/error?error=invalid_code&error_description=${encodeURIComponent('<b>secret detail</b>')}`,
        { headers: NAVIGATION },
      ),
      env,
      ctx,
    );
    expect(response.status).toBe(400);
    const html = await response.text();
    expect(html).toContain(AUTH_ERROR_COPY.refused.title);
    expect(html).not.toContain('secret detail');
    expect(html).toContain(`href="${WWW}/">${AUTH_ERROR_COPY.home}</a>`);
    expect(warn).toHaveBeenCalledWith(
      expect.stringMatching(
        /^\[auth\] page refused route=Get\.Auth\.Error ref=\S+ code=invalid_code$/,
      ),
    );
  });

  it('leaves a successful page load untouched', async () => {
    const response = await worker.fetch(
      new Request(`${WWW}/api/auth/sign-in-options`, { headers: NAVIGATION }),
      env,
      ctx,
    );
    expect(response.status).toBe(200);
    expect(response.headers.get('Content-Type')).toContain('json');
  });
});
