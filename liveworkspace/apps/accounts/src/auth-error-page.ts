// A sign-in route that fails on a browser page load answers a calm page, never a bare error
// (liveworkspace/docs/specs/003-accounts/sign-in.md "When signing in fails on a page", Work Tracker 1520). Starting a
// call from a liveplanner plan went through the no-click sign-in, and its tab stopped on a bare internal error on
// liveworkspace.app/api/auth with no way on.
//
// Three ways a page load fails here, all answered by the same page:
// - a throw the request guard catches (index.ts, `page` on @liveworkspace/api-kit/request-failure's answer);
// - an error answer from Better Auth or a route of ours (its JSON, or the bare 500 Better Auth gives a throw it caught
//   itself), turned into the page by `pageForErrorAnswer`;
// - Better Auth's own error page (`GET /api/auth/error?error=`), where its OAuth callbacks send a failure.
// API callers (a fetch, not a navigation) keep the JSON contract. The page never echoes the error's text: it shows a
// short reference that is also in the failure's log line, so one screenshot finds the cause.
import { failureReference } from '@liveworkspace/api-kit/request-failure';
import { APP_SITES, appOfOrigin } from '@liveworkspace/sites';
import { calmPage, isPageLoad } from '@liveworkspace/sites/calm-page';
import { withoutTrailingSlashes } from '@liveworkspace/api-schema/url-slashes';
import { AUTH_BASE_PATH } from './auth-options.ts';
import type { Env } from './env.ts';

/** Better Auth's own error page, under AUTH_BASE_PATH. */
export const AUTH_ERROR_PATH = '/error';

// An app's OAuth callback (@liveworkspace/auth-client app-auth.ts `callbackUrl`): the way back that also takes a
// silent sign-in's tab back to the page it started on.
const APP_CALLBACK_PATH = '/api/auth/callback';
const STATE_MAX_LENGTH = 512;
// What a log line may carry of an answer's or a redirect's error code: a machine code, never free text.
const SAFE_CODE = /^[A-Za-z0-9_.-]{1,64}$/;
// Bodies read for their code at most this long; a longer one is logged without it.
const BODY_READ_MAX = 4_096;

export type AuthPageKind = 'server' | 'busy' | 'refused';

export const AUTH_ERROR_COPY = {
  server: {
    title: 'Signing In Hit a Problem',
    body: 'Something went wrong on our side, so you weren’t signed in. Nothing you made was lost. Try again in a moment.',
  },
  busy: {
    title: 'Too Many Tries Just Now',
    body: 'There were a lot of sign-in attempts from here in a short time. Wait a minute, then try again. Nothing you made was lost.',
  },
  refused: {
    title: 'This Sign-In Didn’t Work',
    body: 'The link may have expired or been opened twice. Go back and start again. Nothing you made was lost.',
  },
  reference: 'If it keeps happening, send us this reference:',
  retry: 'Try Again',
  status: 'Check the Status Page',
  home: 'Go to liveworkspace',
  back: (app: string) => `Back to ${app}`,
} as const;

// The OAuth error an app's callback is told (RFC 6749 4.1.2.1): it signs nobody in, and every app treats any `error`
// the same way, back where the sign-in started.
const OAUTH_ERROR: Record<AuthPageKind, string> = {
  server: 'server_error',
  busy: 'temporarily_unavailable',
  refused: 'invalid_request',
};

/** Whether a request to this Worker is a browser page load on a sign-in route (`/api/auth`, `/api/auth/*`). */
export function isAuthPageLoad(request: Request): boolean {
  const { pathname } = new URL(request.url);
  const auth = pathname === AUTH_BASE_PATH || pathname.startsWith(`${AUTH_BASE_PATH}/`);
  return auth && isPageLoad(request);
}

export type WayBack = { label: string; href: string };

type PageEnv = Pick<Env, 'ENVIRONMENT' | 'BASE_URL'>;

// One of our apps' origins in this environment, from an address; null for anything else. The same rule every sign-in
// redirect here keeps (@liveworkspace/sites appOfOrigin), so the way back never leaves our own sites.
function appAddress(
  value: string | null,
  environment: Env['ENVIRONMENT'],
): { url: URL; name: string } | null {
  if (!value) return null;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if (url.username || url.password) return null;
  const app = appOfOrigin(url.origin, environment);
  const name = app ? APP_SITES.find((site) => site.id === app)?.name : undefined;
  return name ? { url, name } : null;
}

/**
 * Where the page's button goes: the app the sign-in came from, else liveworkspace's home. An authorize request names
 * its app's callback (`redirect_uri`): with its `state`, the callback is told the sign-in failed, so a silent sign-in's
 * tab lands back on the page it started on (a call, as a guest), and a clicked one on the app's sign-in page. Any other
 * app address (another `redirect_uri`, or the Referer) goes to that app's home. Only an origin of one of our apps in
 * this environment is ever used, never a path from the request, so the page is no open redirect.
 */
export function wayBack(request: Request, env: PageEnv, kind: AuthPageKind): WayBack {
  const params = new URL(request.url).searchParams;
  const redirect = appAddress(params.get('redirect_uri'), env.ENVIRONMENT);
  if (redirect) {
    const state = params.get('state');
    const label = AUTH_ERROR_COPY.back(redirect.name);
    if (redirect.url.pathname === APP_CALLBACK_PATH && state && state.length <= STATE_MAX_LENGTH) {
      const back = new URL(APP_CALLBACK_PATH, redirect.url.origin);
      back.searchParams.set('error', OAUTH_ERROR[kind]);
      back.searchParams.set('state', state);
      return { label, href: back.href };
    }
    return { label, href: `${redirect.url.origin}/` };
  }
  const referer = appAddress(request.headers.get('Referer'), env.ENVIRONMENT);
  if (referer) return { label: AUTH_ERROR_COPY.back(referer.name), href: `${referer.url.origin}/` };
  return { label: AUTH_ERROR_COPY.home, href: `${withoutTrailingSlashes(env.BASE_URL)}/` };
}

export type AuthErrorPage = {
  status: number;
  reference: string;
  kind: AuthPageKind;
  // Try Again (the same address): for a failure that may pass, on a request that is safe to send again.
  retry: boolean;
};

/** The page: what happened, the way back, Try Again where it may help, the status page and the reference. */
export function authErrorPage(request: Request, env: PageEnv, page: AuthErrorPage): Response {
  const copy = AUTH_ERROR_COPY[page.kind];
  const home = withoutTrailingSlashes(env.BASE_URL);
  const links = [
    ...(page.retry ? [{ label: AUTH_ERROR_COPY.retry, href: '' }] : []),
    { label: AUTH_ERROR_COPY.status, href: `${home}/status` },
  ];
  return calmPage({
    status: page.status,
    title: copy.title,
    body: copy.body,
    icon: 'triangle-alert',
    marker: 'auth-error',
    wordmark: true,
    primary: wayBack(request, env, page.kind),
    links,
    reference: { lead: AUTH_ERROR_COPY.reference, code: page.reference },
    headers: page.status === 503 || page.status === 429 ? { 'Retry-After': '5' } : undefined,
  });
}

const kindOf = (status: number): AuthPageKind =>
  status === 429 ? 'busy' : status >= 500 ? 'server' : 'refused';

// The failure's line: an error for ours (`api error`, as the request guard writes it), a warning for a refusal.
function logFailure(kind: AuthPageKind, line: string): void {
  if (kind === 'server') console.error(`api error ${line}`);
  else console.warn(`[auth] page refused ${line}`);
}

const safeCode = (value: unknown): string | null =>
  typeof value === 'string' && SAFE_CODE.test(value) ? value : null;

// The machine code of a JSON error answer (`code` from Better Auth, `error` from OAuth and our own routes), if any.
async function errorCodeOf(response: Response): Promise<string | null> {
  if (!(response.headers.get('content-type') ?? '').includes('json')) return null;
  try {
    const text = await response.clone().text();
    if (text.length > BODY_READ_MAX) return null;
    const body = JSON.parse(text) as { code?: unknown; error?: unknown } | null;
    return safeCode(body?.code) ?? safeCode(body?.error);
  } catch {
    return null;
  }
}

/**
 * A page load's error answer (4xx or 5xx, not already a page) as the page, with the answer's status and any cookies it
 * set, logged with the reference. Any other answer, a redirect above all, passes as it is, so the success path costs
 * one status check.
 */
export async function pageForErrorAnswer(
  request: Request,
  env: PageEnv,
  response: Response,
  route: string,
): Promise<Response> {
  if (response.status < 400) return response;
  if ((response.headers.get('content-type') ?? '').includes('text/html')) return response;
  const kind = kindOf(response.status);
  const reference = failureReference();
  const code = await errorCodeOf(response);
  logFailure(
    kind,
    `route=${route} ref=${reference} status=${response.status}${code ? ` code=${code}` : ''}`,
  );
  const page = authErrorPage(request, env, {
    status: response.status,
    reference,
    kind,
    retry: kind !== 'refused',
  });
  for (const cookie of response.headers.getSetCookie()) page.headers.append('Set-Cookie', cookie);
  return page;
}

/**
 * Better Auth's own error page (`GET /api/auth/error?error=<code>`), where its OAuth callbacks send a failure: the
 * same page. The code is logged when it is a machine code; its description is never read.
 */
export function betterAuthErrorPage(request: Request, env: PageEnv, route: string): Response {
  const code = safeCode(new URL(request.url).searchParams.get('error'));
  const kind: AuthPageKind = code && /internal|server/i.test(code) ? 'server' : 'refused';
  const reference = failureReference();
  logFailure(kind, `route=${route} ref=${reference}${code ? ` code=${code}` : ''}`);
  return authErrorPage(request, env, {
    status: kind === 'server' ? 500 : 400,
    reference,
    kind,
    retry: false,
  });
}
