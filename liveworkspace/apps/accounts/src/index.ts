import { serviceKeysHandler, serviceKeysObject } from '@liveworkspace/api-kit/service-keys';
import {
  oauthProviderAuthServerMetadata,
  oauthProviderOpenIdConfigMetadata,
} from '@better-auth/oauth-provider';
import { ACCOUNT_API_PATH, handleAccountApi } from './account-api.ts';
import { AUTH_BASE_PATH, SEND_CODE_PATH, SIGN_IN_CODE_PATH } from './auth-options.ts';
import { getAuth, getGoogleAuthFor } from './auth.ts';
import { appOriginOfProxy, signInOnAppAddress } from './handoff.ts';
import { BENCH_ACCOUNTS_PATH, benchAccounts } from './bench-accounts.ts';
import { CLIENTS_PATH, registerClient } from './clients.ts';
import { REKEY_PATH, rekeyLegacyGuests } from './legacy-guest-rekey.ts';
import { DELETE_ACCOUNT_PATH, deleteAccount } from './delete-account.ts';
import {
  checkDeletionCodeRoute,
  DELETION_CHECK_PATH,
  DELETION_CODE_PATH,
  sendDeletionCode,
  type DeletionCodeConfig,
} from './deletion-code.ts';
import { disconnectDrive, driveDisconnectConfig } from './drive-disconnect.ts';
import { removePersonalExport } from './data-export/routes.ts';
import {
  END_SESSION_PATH,
  endSessionFromApp,
  endSessionInBrowser,
  endSessionTokensOf,
  SESSION_ENDING_ROUTES,
} from './end-session.ts';
import type { Env } from './env.ts';
import {
  AUTH_ERROR_PATH,
  authErrorPage,
  betterAuthErrorPage,
  isAuthPageLoad,
  pageForErrorAnswer,
} from './auth-error-page.ts';
import { guardRequest } from '@liveworkspace/api-kit/request-failure';
import { withD1OutageWatch } from './d1-outage.ts';
import { createApiRouteLabel } from '@liveworkspace/telemetry/error-tokens';
import { sweepIdleGuests } from './guest-sweep.ts';
import {
  AUTHORIZE_PATH,
  GUEST_PATH,
  guestHandoff,
  guestRenewal,
  guestMergeConfig,
  mergeGuestOnAuthorize,
} from './guests.ts';
import { indexPurgeConfig, retryPendingPurges } from './index-purge.ts';
import { withSessionColour } from './profiles.ts';
import { networkOf, overCodeLimit } from './rate-limit.ts';
import { sweepCodeDays, withCodeDay } from './code-day.ts';
import { withOwnCookies } from './own-cookies.ts';
import { LINK_GOOGLE_PATH, linkGoogleHop } from './link-google.ts';

const GET_SESSION_PATH = '/get-session';
import { SIGN_IN_OPTIONS_PATH, signInOptions } from './sign-in-options.ts';
import { sendDeletionCodeEmail, sendEmail, sendTeamInviteEmail } from './email.ts';
import { runLifecycle, sendWelcomes, takeWelcomes, type SendEmail } from './lifecycle.ts';
import { sweepInvitations, type ReminderEmail } from './teams.ts';
import { canSendEmail, cronRun } from './cron-run.ts';
import { parseTimeZone, sendWindowOf, TIME_ZONE_HEADER } from './send-window.ts';
import { sweepExpiringTokens } from './token-expiry.ts';
import {
  flushEvents,
  flushEventsAfter,
  EVENTS_CALLS_PER_RUN,
  trimEventOutbox,
} from './index-events.ts';
import { flushServerEvents, flushServerEventsAfter } from './telemetry.ts';
import { WORKSPACE_TOKEN_PATH, workspaceToken } from './workspace-token.ts';
import { closeAccountWorkbench } from './workbench/revoke.ts';
import { AI_KEY_INTERNAL_PATH, handleAiKeyInternal } from './ai-keys/internal.ts';
import { resealAiKeys } from './ai-keys/store.ts';
import { aiKeySecrets } from './ai-keys/seal.ts';

// The workbench store's Durable Object class, bound as WORKBENCH (wrangler.toml).
import { WorkbenchStore as WorkbenchStoreObject } from './workbench/durable-object.ts';
// Through the service keys' wrapper (liveworkspace/docs/specs/001-platform-scope/service-keys.md): while a rotation
// switches this Worker's senders, its handlers and Durable Objects read each key's new value.
export const WorkbenchStore = serviceKeysObject(WorkbenchStoreObject);

// The accounts API. Only the paths routed to this Worker reach it (wrangler.toml): /api/auth/*,
// /api/account/* (teams and API tokens, account-api.ts) and the two discovery documents. Every page, the sign-in pages included, is the static site's
// (liveworkspace/apps/site), on the same origin.
// The route words a failure is logged under (`Get.Account.Teams.Members`), never an id, a code or an email.
const routeLabel = createApiRouteLabel(
  new Set(['auth', 'account']),
  new Set([
    'guest',
    'workspace-token',
    'end-session',
    'sign-in-options',
    'get-session',
    'sign-in',
    'sign-out',
    'sign-up',
    'email-otp',
    'send-verification-otp',
    'social',
    'callback',
    'google',
    'oauth2',
    'authorize',
    'consent',
    'token',
    'userinfo',
    'jwks',
    'handoff',
    'start',
    'delete-account',
    'code',
    'check',
    'internal',
    'bench-accounts',
    'clients',
    'teams',
    'tokens',
    'current',
    'members',
    'invitations',
    'invite-link',
    'team-link',
    'join',
    'accept',
    'decline',
    'profile',
    'settings',
    'people',
    'workbench',
    'index',
    'legacy-guests',
    'claim',
    'data-export',
    'download',
    'ready',
    'ai-key',
    'error',
  ]),
);

// A failure's answer, never cached, as every account answer is.
function failureJson(body: unknown, init: ResponseInit = {}): Response {
  const headers = new Headers(init.headers);
  headers.set('Cache-Control', 'no-store');
  return Response.json(body, { ...init, headers });
}

async function serve(incoming: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  const url = new URL(incoming.url);
  const { pathname } = url;
  // Nothing is served without the secret: a key minted under Better Auth's default would break every sign-in
  // once the real one is set (auth.ts getAuth).
  if (!env.BETTER_AUTH_SECRET) {
    console.error('[accounts] BETTER_AUTH_SECRET unset; refusing to serve');
    return Response.json({ error: 'not_configured' }, { status: 503 });
  }
  // A cookie of ours that comes twice (production's on the domain beside staging's own, or a bare host-only copy
  // from before the move to www.) is narrowed to the copy signed here, before anything reads it (own-cookies.ts).
  // Outside production, every production cookie it can tell apart goes too, doubled or not.
  const request = await withOwnCookies(incoming, env.BETTER_AUTH_SECRET, env.ENVIRONMENT);

  if (request.method === 'GET') {
    // Better Auth's own error page, where its OAuth callbacks send a failure: ours instead (auth-error-page.ts).
    if (pathname === `${AUTH_BASE_PATH}${AUTH_ERROR_PATH}` && isAuthPageLoad(request)) {
      return betterAuthErrorPage(request, env, routeLabel(request.method, request.url));
    }
    if (pathname === `${AUTH_BASE_PATH}${SIGN_IN_OPTIONS_PATH}`) return signInOptions(env);
    if (pathname === `${AUTH_BASE_PATH}${GUEST_PATH}`) {
      if (!(await env.GUEST_LIMITER.limit({ key: `ip:${networkOf(request, env)}` })).success) {
        return Response.json({ error: 'rate_limited' }, { status: 429 });
      }
      return guestHandoff(request, env, getAuth(env));
    }
    // liveworkspace.app's own Explorer: a short-lived token for the session's account or the browser's guest.
    if (pathname === `${AUTH_BASE_PATH}${WORKSPACE_TOKEN_PATH}`) {
      return workspaceToken(request, env, getAuth(env));
    }
    // Signing out everywhere: the browser's hop through here, back to the app (end-session.ts).
    if (pathname === `${AUTH_BASE_PATH}${END_SESSION_PATH}`) {
      return endSessionInBrowser(request, env, getAuth(env));
    }
    // Connecting Google from an app's Settings: the browser's hop through here, on to Google (link-google.ts).
    if (pathname === `${AUTH_BASE_PATH}${LINK_GOOGLE_PATH}`) {
      return linkGoogleHop(request, env, getAuth(env));
    }
    // Discovery at the root as well as under the issuer path, for clients that only look
    // at the origin (RFC 8414 §3 and OIDC Discovery §4 disagree on where it lives).
    if (pathname === '/.well-known/openid-configuration') {
      return oauthProviderOpenIdConfigMetadata(getAuth(env))(request);
    }
    if (pathname === '/.well-known/oauth-authorization-server') {
      return oauthProviderAuthServerMetadata(getAuth(env))(request);
    }
  }

  if (pathname === ACCOUNT_API_PATH || pathname.startsWith(`${ACCOUNT_API_PATH}/`)) {
    const response = await handleAccountApi(request, env, getAuth(env), (promise) =>
      ctx.waitUntil(promise),
    );
    // The team emails it sent are counted after the response (telemetry.ts), and the team events it made go to
    // the index's audit log (index-events.ts).
    flushServerEventsAfter(env, ctx);
    flushEventsAfter(env, ctx);
    return response;
  }

  // Renewing a guest with the app's guest token as proof, when Safari cleared `lw_guest` (guests.ts guestRenewal).
  if (request.method === 'POST' && pathname === `${AUTH_BASE_PATH}${GUEST_PATH}`) {
    if (!(await env.GUEST_LIMITER.limit({ key: `ip:${networkOf(request, env)}` })).success) {
      return Response.json({ error: 'rate_limited' }, { status: 429 });
    }
    return guestRenewal(request, env, getAuth(env));
  }

  if (request.method === 'POST' && pathname === CLIENTS_PATH) {
    return registerClient(request, env, getAuth(env));
  }

  // Signing out everywhere, from an app's Worker: the session its refresh token came from ends (end-session.ts).
  if (request.method === 'POST' && pathname === `${AUTH_BASE_PATH}${END_SESSION_PATH}`) {
    return endSessionFromApp(request, env, getAuth(env));
  }

  if (request.method === 'POST' && pathname === BENCH_ACCOUNTS_PATH) {
    return benchAccounts(request, env);
  }

  // Re-keying the old livediagram.app's guests from before signing, by the owner (legacy-guest-rekey.ts).
  if (request.method === 'POST' && pathname === REKEY_PATH) {
    return rekeyLegacyGuests(request, env);
  }

  // Closing an account, and the code emailed first that it needs (deletion-code.ts).
  if (request.method === 'POST' && pathname === `${AUTH_BASE_PATH}${DELETION_CODE_PATH}`) {
    return sendDeletionCode(request, env.AUTH_DB, deletionCodeConfig(env));
  }
  if (request.method === 'POST' && pathname === `${AUTH_BASE_PATH}${DELETION_CHECK_PATH}`) {
    return checkDeletionCodeRoute(request, env.AUTH_DB, deletionCodeConfig(env));
  }
  if (request.method === 'POST' && pathname === `${AUTH_BASE_PATH}${DELETE_ACCOUNT_PATH}`) {
    return deleteAccount(request, env.AUTH_DB, {
      auth: getAuth(env),
      checkLimiter: env.CODE_IP_LIMITER,
      index: indexPurgeConfig(env),
      closeWorkbench: (userId) =>
        closeAccountWorkbench(env, userId, (promise) => ctx.waitUntil(promise)),
      // After the answer: Google's revoke never holds the close up.
      disconnectDrive: (userId) =>
        ctx.waitUntil(disconnectDrive(driveDisconnectConfig(env), userId)),
      // Their Download Your Data zip goes too (data-export/routes.ts), after the answer.
      removeExport: (userId) => ctx.waitUntil(removePersonalExport(env, userId)),
    });
  }

  if (pathname === AUTH_BASE_PATH || pathname.startsWith(`${AUTH_BASE_PATH}/`)) {
    const route = pathname.slice(AUTH_BASE_PATH.length);
    const codeRoute =
      request.method === 'POST' && (route === SEND_CODE_PATH || route === SIGN_IN_CODE_PATH);
    if (codeRoute && (await overCodeLimit(request, env, route === SEND_CODE_PATH))) {
      return Response.json({ code: 'RATE_LIMITED', message: 'Too many requests' }, { status: 429 });
    }
    // Google on an app's own address (GOOGLE_ON_APP_ORIGINS): Google sends the browser back to the app's address.
    const googleOrigin =
      env.GOOGLE_ON_APP_ORIGINS === 'true' &&
      (route === '/sign-in/social' || route.startsWith('/callback/google'))
        ? appOriginOfProxy(request, env.ENVIRONMENT)
        : null;
    const auth = googleOrigin ? getGoogleAuthFor(env, googleOrigin) : getAuth(env);
    // liveworkspace.app's own Sign out, and Settings › Security's, end every app's session from the sessions they
    // end too (end-session.ts).
    if (request.method === 'POST' && SESSION_ENDING_ROUTES.has(route)) {
      await endSessionTokensOf(request, route, auth, env.AUTH_DB);
    }
    // Sending a code is also held to the address's day of codes (code-day.ts).
    let response =
      codeRoute && route === SEND_CODE_PATH
        ? await withCodeDay(request, env.AUTH_DB, () => auth.handler(request))
        : await auth.handler(request);
    // liveworkspace.app's header learns the account's presence colour with its session (profiles.ts).
    if (request.method === 'GET' && route === GET_SESSION_PATH) {
      // With the browser's time zone, kept for the send window (send-window.ts).
      response = await withSessionColour(
        response,
        env.AUTH_DB,
        parseTimeZone(request.headers.get(TIME_ZONE_HEADER)),
      );
    }
    // Someone not signed in here yet signs in on the app's own address (handoff.ts).
    if (request.method === 'GET' && route === AUTHORIZE_PATH) {
      response = await signInOnAppAddress(request, response, {
        environment: env.ENVIRONMENT,
        baseUrl: env.BASE_URL,
        enabled: env.SIGN_IN_ON_APP_ORIGINS === 'true',
        db: env.AUTH_DB,
      });
    }
    // A sign-in that found a session already here still takes a guest's things (guests.ts).
    if (request.method === 'GET' && route === AUTHORIZE_PATH) {
      response = await mergeGuestOnAuthorize(
        request,
        response,
        guestMergeConfig(env),
        async (headers) => (await auth.api.getSession({ headers }))?.user.id ?? null,
      );
    }
    // An account made by this request (or another in this isolate) hears its welcome now, after the
    // response, rather than holding the sign-up on the email (lifecycle.ts).
    const welcomes = takeWelcomes();
    if (welcomes.length > 0) {
      ctx.waitUntil(
        sendWelcomes(env.AUTH_DB, env, lifecycleSender(env), welcomes).catch((error: unknown) =>
          console.error('[lifecycle] welcome failed', error),
        ),
      );
    }
    return response;
  }

  // An app's server reading the AI key that applies to the person it serves, over its service binding only: on no
  // route of the zone, and refused for anything from outside (ai-keys/internal.ts).
  if (pathname === AI_KEY_INTERNAL_PATH) return handleAiKeyInternal(request, env, getAuth(env));

  return new Response('Not found', { status: 404 });
}

const worker = {
  // One guard for the whole request (liveworkspace/docs/specs/002-architecture/architecture.md "When a request fails").
  // A browser page load on a sign-in route that fails, by a throw or an error answer, gets a page with a way back
  // instead (liveworkspace/docs/specs/003-accounts/sign-in.md "When signing in fails on a page").
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const pageLoad = isAuthPageLoad(request);
    const route = () => routeLabel(request.method, request.url);
    const response = await guardRequest(
      () => withD1OutageWatch(() => serve(request, env, ctx)),
      () => ({
        route: route(),
        json: failureJson,
        ...(pageLoad && {
          page: ({ status, reference }) =>
            authErrorPage(request, env, { status, reference, kind: 'server', retry: true }),
        }),
      }),
    );
    return pageLoad ? pageForErrorAnswer(request, env, response, route()) : response;
  },

  // Every 15 minutes (wrangler.toml): closed accounts' purges the index hasn't taken yet are sent
  // again, and welcomes that failed are tried again. Every hour, to whoever's local time is inside the send window
  // (liveworkspace/docs/specs/003-accounts/accounts.md "The send window"): the rest of the onboarding series
  // ("Onboarding emails"); team invitations' reminders, after those nobody answered expire ("Reminders and expiry");
  // and the warning to owners of API tokens that expire within a week, once per token ("API tokens"). In the 09:17 UTC
  // run only: the settings and profiles of guests who can never come back are deleted ("Guests who never come
  // back").
  // Each step is isolated (`step`): one that throws is logged and the run goes on to the next.
  async scheduled(controller: ScheduledController, env: Env): Promise<void> {
    const now = Date.now();
    await step('index purges', async () => {
      const purges = await retryPendingPurges(env.AUTH_DB, indexPurgeConfig(env));
      if (purges.sent + purges.failed + purges.dropped > 0)
        console.info('[accounts] index purges', JSON.stringify(purges));
    });
    // Every run, while a rotation of the AI keys' secret is under way: rows sealed under the previous one are sealed
    // again under the current one (ai-keys/store.ts resealAiKeys).
    await step('ai keys', async () => {
      const secrets = aiKeySecrets(env);
      if (!secrets?.previous) return;
      const resealed = await resealAiKeys(env.AUTH_DB, secrets);
      console.info('[ai-keys] resealed', JSON.stringify(resealed));
    });
    // Every run: team events the index hasn't taken yet go again (index-events.ts), the oldest beyond
    // EVENTS_OUTBOX_MAX dropped first, so the outbox stays bounded with no index or one that is down.
    await step('events', async () => {
      const trimmed = await trimEventOutbox(env.AUTH_DB);
      if (trimmed > 0)
        console.warn('[accounts] team events dropped, over the outbox limit', trimmed);
      const events = await flushEvents(env.AUTH_DB, indexPurgeConfig(env), EVENTS_CALLS_PER_RUN);
      if (events.sent > 0 || events.waiting)
        console.info('[accounts] team events', JSON.stringify(events));
    });
    // Every run: a welcome that failed is tried again within 15 minutes. Every hour: the whole series, the stages
    // after the welcome to those inside their send window. Without a way to send (no EMAIL binding outside
    // development), nothing is sent or stamped.
    const { hourly, daily } = cronRun(controller);
    const emailOn = canSendEmail(env);
    await step('lifecycle', async () => {
      if (!emailOn) return;
      const lifecycle = await runLifecycle(
        env.AUTH_DB,
        env,
        lifecycleSender(env),
        hourly ? undefined : ['welcome'],
        now,
      );
      if (hourly || (lifecycle.welcome?.sent ?? 0) + (lifecycle.welcome?.failed ?? 0) > 0) {
        console.info('[lifecycle] onboarding emails', JSON.stringify(lifecycle));
      }
    });
    if (!hourly) return;
    await step('invitation sweep', async () => {
      const send = emailOn
        ? (reminder: ReminderEmail) =>
            sendTeamInviteEmail(env, {
              to: reminder.to,
              teamName: reminder.teamName,
              inviterName: reminder.inviterName ?? '',
              declineToken: reminder.declineToken,
              stage: reminder.stage,
              app: reminder.inviterApp,
            })
        : null;
      const result = await sweepInvitations(env.AUTH_DB, send, now, sendWindowOf(env));
      if (result.expired + result.reminded + result.failed > 0) {
        console.info('[teams] invitation sweep', JSON.stringify(result));
      }
    });
    try {
      if (emailOn) {
        const tokens = await sweepExpiringTokens(
          env.AUTH_DB,
          env,
          (email) => sendEmail(env, email),
          now,
        );
        if (tokens.sent + tokens.failed > 0) {
          console.info('[tokens] expiry warnings', JSON.stringify(tokens));
        }
      }
    } catch (error) {
      console.error('[tokens] expiry warning sweep failed', error);
    } finally {
      // The reminders and warnings that went, one batch per app once both sweeps are done.
      await step('server events', async () => {
        await flushServerEvents(env);
      });
    }
    // Address days whose 24 hours are over (code-day.ts).
    await step('code days', async () => {
      const swept = await sweepCodeDays(env.AUTH_DB, now);
      if (swept > 0) console.info('[accounts] code days swept', swept);
    });
    if (!daily) return;
    // Guests who can never come back: what is kept against their ids goes (src/guest-sweep.ts).
    await step('idle guests', async () => {
      const guests = await sweepIdleGuests(env.AUTH_DB);
      if (guests > 0) console.info('[guests] idle guests swept', guests);
    });
  },
} satisfies ExportedHandler<Env>;

export default serviceKeysHandler(worker);

// One cron step: a failure is logged and the run goes on to the next, so one broken step never starves the rest.
async function step(name: string, run: () => Promise<void>): Promise<void> {
  try {
    await run();
  } catch (error) {
    console.error(`[accounts] cron step failed: ${name}`, error);
  }
}

// The deletion code's doors: sending shares the sign-in send's per-address bucket, checking is per account.
function deletionCodeConfig(env: Env): DeletionCodeConfig {
  return {
    auth: getAuth(env),
    emailLimiter: env.CODE_EMAIL_LIMITER,
    checkLimiter: env.CODE_IP_LIMITER,
    send: (to, code, app) => sendDeletionCodeEmail(env, to, code, app),
  };
}

const lifecycleSender =
  (env: Env): SendEmail =>
  (email) =>
    sendEmail(env, email);
