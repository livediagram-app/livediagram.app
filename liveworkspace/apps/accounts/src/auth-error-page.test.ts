// The page a sign-in route answers a failed page load with (liveworkspace/docs/specs/003-accounts/sign-in.md "When
// signing in fails on a page", Work Tracker 1520): which loads get it, where its way back goes (never off our own
// sites), and what it logs. The whole Worker's side is in auth-page-load.test.ts.
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  AUTH_ERROR_COPY,
  authErrorPage,
  betterAuthErrorPage,
  isAuthPageLoad,
  pageForErrorAnswer,
  wayBack,
} from './auth-error-page.ts';
import type { Env } from './env.ts';

const WWW = 'https://www.liveworkspace.app';
const env = { ENVIRONMENT: 'production', BASE_URL: `${WWW}/` } as Pick<
  Env,
  'ENVIRONMENT' | 'BASE_URL'
>;
const NAVIGATION = { Accept: 'text/html', 'Sec-Fetch-Mode': 'navigate' };
const REFERENCE = /ref=([0-9A-Z]{4}-[0-9A-Z]{4})/;

const authorize = (query: Record<string, string>, headers: Record<string, string> = {}) =>
  new Request(`${WWW}/api/auth/oauth2/authorize?${new URLSearchParams(query)}`, {
    headers: { ...NAVIGATION, ...headers },
  });

afterEach(() => vi.restoreAllMocks());

describe('isAuthPageLoad', () => {
  it('is a navigation on a sign-in route', () => {
    expect(isAuthPageLoad(authorize({}))).toBe(true);
    expect(isAuthPageLoad(new Request(`${WWW}/api/auth`, { headers: NAVIGATION }))).toBe(true);
  });

  it('is not a fetch, a write, or another route', () => {
    const fetchHeaders = { Accept: 'text/html', 'Sec-Fetch-Mode': 'cors' };
    expect(isAuthPageLoad(authorize({}, fetchHeaders))).toBe(false);
    expect(
      isAuthPageLoad(new Request(`${WWW}/api/auth/sign-in/email-otp`, { method: 'POST' })),
    ).toBe(false);
    expect(isAuthPageLoad(new Request(`${WWW}/api/account/teams`, { headers: NAVIGATION }))).toBe(
      false,
    );
    expect(isAuthPageLoad(new Request(`${WWW}/api/authx`, { headers: NAVIGATION }))).toBe(false);
  });
});

describe('wayBack', () => {
  it("tells the app's callback the sign-in failed, with its state, so a silent tab lands back where it was", () => {
    const back = wayBack(
      authorize({ redirect_uri: 'https://www.livehuddle.app/api/auth/callback', state: 'abc' }),
      env,
      'server',
    );
    expect(back).toEqual({
      label: AUTH_ERROR_COPY.back('livehuddle'),
      href: 'https://www.livehuddle.app/api/auth/callback?error=server_error&state=abc',
    });
    expect(
      wayBack(
        authorize({ redirect_uri: 'https://liveplanner.app/api/auth/callback', state: 's' }),
        env,
        'busy',
      ).href,
    ).toBe('https://liveplanner.app/api/auth/callback?error=temporarily_unavailable&state=s');
    expect(
      wayBack(
        authorize({ redirect_uri: 'https://liveplanner.app/api/auth/callback', state: 's' }),
        env,
        'refused',
      ).href,
    ).toContain('error=invalid_request');
  });

  it("goes to the app's home for its other addresses, a callback with no state or one too long", () => {
    const home = {
      label: AUTH_ERROR_COPY.back('livediagram'),
      href: 'https://www.livediagram.app/',
    };
    expect(
      wayBack(authorize({ redirect_uri: 'https://www.livediagram.app/auth/guest' }), env, 'server'),
    ).toEqual(home);
    expect(
      wayBack(
        authorize({ redirect_uri: 'https://www.livediagram.app/api/auth/callback' }),
        env,
        'server',
      ),
    ).toEqual(home);
    expect(
      wayBack(
        authorize({
          redirect_uri: 'https://www.livediagram.app/api/auth/callback',
          state: 'x'.repeat(513),
        }),
        env,
        'server',
      ),
    ).toEqual(home);
  });

  it('never leaves our own sites: anywhere else, credentials or another environment go home', () => {
    const home = { label: AUTH_ERROR_COPY.home, href: `${WWW}/` };
    for (const redirect_uri of [
      'https://evil.example/api/auth/callback',
      'https://user:pass@www.liveplanner.app/api/auth/callback',
      'https://staging.liveplanner.app/api/auth/callback',
      'javascript:alert(1)',
      'not a url',
    ]) {
      expect(wayBack(authorize({ redirect_uri, state: 's' }), env, 'server')).toEqual(home);
    }
    expect(wayBack(authorize({}, { Referer: 'https://evil.example/page' }), env, 'server')).toEqual(
      home,
    );
  });

  it('goes back to the app the page came from by its Referer, at its home', () => {
    expect(
      wayBack(
        authorize({}, { Referer: 'https://www.liveplanner.app/plan/abc?s=1' }),
        env,
        'server',
      ),
    ).toEqual({ label: AUTH_ERROR_COPY.back('liveplanner'), href: 'https://www.liveplanner.app/' });
  });
});

describe('authErrorPage', () => {
  it('draws the copy, the way back, Try Again, the status page and the reference, escaped, no script', async () => {
    const response = authErrorPage(
      authorize({ redirect_uri: 'https://www.livehuddle.app/api/auth/callback', state: '"><x' }),
      env,
      { status: 500, reference: 'AB12-CD34', kind: 'server', retry: true },
    );
    expect(response.status).toBe(500);
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    expect(response.headers.get('Retry-After')).toBeNull();
    const html = await response.text();
    expect(html).toContain(AUTH_ERROR_COPY.server.title);
    expect(html).toContain('state=%22%3E%3Cx');
    expect(html).toContain(`<a class="link" href="">${AUTH_ERROR_COPY.retry}</a>`);
    expect(html).toContain(`href="${WWW}/status"`);
    expect(html).toContain('<code>AB12-CD34</code>');
    expect(html).not.toContain('<script');
  });

  it('asks a busy or unavailable load to wait, and leaves Try Again off a refusal', async () => {
    const busy = authErrorPage(authorize({}), env, {
      status: 429,
      reference: 'AB12-CD34',
      kind: 'busy',
      retry: true,
    });
    expect(busy.headers.get('Retry-After')).toBe('5');
    expect(await busy.text()).toContain(AUTH_ERROR_COPY.busy.title);
    const refused = await authErrorPage(authorize({}), env, {
      status: 400,
      reference: 'AB12-CD34',
      kind: 'refused',
      retry: false,
    }).text();
    expect(refused).not.toContain(AUTH_ERROR_COPY.retry);
  });
});

describe('pageForErrorAnswer', () => {
  const route = 'Get.Auth.Oauth2.Authorize';

  it('passes a success, a redirect and a page as they are', async () => {
    const ok = Response.json({ ok: true });
    const redirect = new Response(null, { status: 302, headers: { location: '/x' } });
    const page = new Response('<p>hi</p>', {
      status: 400,
      headers: { 'content-type': 'text/html; charset=utf-8' },
    });
    for (const response of [ok, redirect, page]) {
      expect(await pageForErrorAnswer(authorize({}), env, response, route)).toBe(response);
    }
  });

  it("turns Better Auth's bare 500 into the page, logged as an api error with its reference", async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const page = await pageForErrorAnswer(
      authorize({}),
      env,
      new Response(null, { status: 500 }),
      route,
    );
    expect(page.status).toBe(500);
    const html = await page.text();
    expect(html).toContain(AUTH_ERROR_COPY.server.title);
    expect(html).toContain(AUTH_ERROR_COPY.retry);
    const [line] = error.mock.calls[0] as [string];
    expect(line).toMatch(new RegExp(`^api error route=${route} ref=\\S+ status=500$`));
    expect(html).toContain(`<code>${REFERENCE.exec(line)![1]}</code>`);
  });

  it('logs a JSON answer’s machine code, never free text, and keeps the cookies it set', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const answer = Response.json(
      { code: 'RATE_LIMITED', message: 'Too many requests' },
      { status: 429 },
    );
    answer.headers.append('Set-Cookie', 'a=1; Path=/');
    const page = await pageForErrorAnswer(authorize({}), env, answer, route);
    expect(page.status).toBe(429);
    expect(page.headers.get('Retry-After')).toBe('5');
    expect(page.headers.getSetCookie()).toEqual(['a=1; Path=/']);
    expect(await page.text()).toContain(AUTH_ERROR_COPY.busy.title);
    expect(warn.mock.calls[0]![0]).toMatch(/status=429 code=RATE_LIMITED$/);

    warn.mockClear();
    await pageForErrorAnswer(
      authorize({}),
      env,
      Response.json({ error: 'has spaces in it' }, { status: 400 }),
      route,
    );
    await pageForErrorAnswer(
      authorize({}),
      env,
      Response.json({ error: 'x'.repeat(5_000) }, { status: 400 }),
      route,
    );
    await pageForErrorAnswer(
      authorize({}),
      env,
      new Response('{not json', { status: 400, headers: { 'content-type': 'application/json' } }),
      route,
    );
    for (const [line] of warn.mock.calls) expect(line).toMatch(/status=400$/);
  });
});

describe('betterAuthErrorPage', () => {
  it('answers a server error as ours, 500, logged as an api error', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const page = betterAuthErrorPage(
      new Request(`${WWW}/api/auth/error?error=server_error`, { headers: NAVIGATION }),
      env,
      'Get.Auth.Error',
    );
    expect(page.status).toBe(500);
    expect(await page.text()).toContain(AUTH_ERROR_COPY.server.title);
    expect(error.mock.calls[0]![0]).toMatch(
      /^api error route=Get\.Auth\.Error ref=\S+ code=server_error$/,
    );
  });

  it('logs no code that is not a machine code', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const page = betterAuthErrorPage(
      new Request(`${WWW}/api/auth/error?error=${encodeURIComponent('<b>')}`, {
        headers: NAVIGATION,
      }),
      env,
      'Get.Auth.Error',
    );
    expect(page.status).toBe(400);
    expect(warn.mock.calls[0]![0]).toMatch(
      /^\[auth\] page refused route=Get\.Auth\.Error ref=\S+$/,
    );
  });
});
