# Signing in: blueprint

Derived from [sign-in.md "How signing in works"](../sign-in.md#how-signing-in-works), ["The sign-in and
registration pages"](../sign-in.md#the-sign-in-and-registration-pages) and [accounts.md "Signing in on the app's own
address"](../accounts.md#signing-in-on-the-apps-own-address) and [sign-in.md "When signing in fails on a
page"](../sign-in.md#when-signing-in-fails-on-a-page). The spec decides; this file only adds engineering
precision, read from the code. The Worker as a whole is in [accounts.md](accounts.md); defaults are cited as `ACCn`.
Paths are relative to the repository root.

Scope, by file:

| File                                                 | Role                                                                                                                             |
| ---------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `liveworkspace/apps/accounts/src/auth-options.ts`    | Every Better Auth option: paths, plugins, hooks, Google, the ID token claims                                                     |
| `liveworkspace/apps/accounts/src/auth.ts`            | `getAuth`, `getGoogleAuthFor`, `allAppOrigins`: the instances and what they are wired to                                         |
| `liveworkspace/apps/accounts/src/rate-limit.ts`      | `overCodeLimit`, `networkOf`, `rangeOf`                                                                                          |
| `liveworkspace/apps/accounts/src/code-day.ts`        | An address's day of codes: `withCodeDay`, `overSends`, `countSend`, `sweepCodeDays`                                              |
| `liveworkspace/apps/accounts/src/sign-in-options.ts` | `GET /api/auth/sign-in-options`                                                                                                  |
| `liveworkspace/apps/accounts/src/handoff.ts`         | Signing in on an app's own address: `signInOnAppAddress`, `appOfReturn`, `appOriginOfProxy`, the hand-off plugin                 |
| `liveworkspace/apps/accounts/src/ids.ts`             | `newUserId`, `USER_ID`, `GUEST_ID`                                                                                               |
| `liveworkspace/apps/accounts/src/auth-error-page.ts` | A failed page load on a sign-in route: `isAuthPageLoad`, `wayBack`, `authErrorPage`, `pageForErrorAnswer`, `betterAuthErrorPage` |
| `packages/sites/src/calm-page.ts`                    | `calmPage`, `isPageLoad`: the platform's no-script page for a failed page load, the routers' unreachable page too                |
| `liveworkspace/apps/site` (sign-in pages)            | The static `/sign-in`, `/sign-up`, `/consent` pages that call these routes                                                       |

## Domain and naming

| Term     | Identifier                                                        | Meaning                                                          |
| -------- | ----------------------------------------------------------------- | ---------------------------------------------------------------- |
| Code     | email OTP, 6 digits, stored hashed                                | The only password there is                                       |
| Network  | `networkOf`: the address, `via:<address>` through an app's router | What per-visitor limits count                                    |
| Range    | `rangeOf`: an IPv4 /24 or IPv6 /48                                | For doors a person could dodge by changing address               |
| Hand-off | `sign_in_handoff` row, cookie `lw_handoff`                        | Bringing a session made on an app's address to liveworkspace.app |
| Bind     | `handoff=<sha256(nonce)>` on the sign-in page                     | Ties the hand-off to the browser that started it                 |

## Behaviour and state

### Better Auth's setup (`authOptions`)

- `appName 'liveworkspace'`, `basePath '/api/auth'`, `baseURL BASE_URL`; `trustedOrigins` every app origin in the
  environment (`allAppOrigins`).
- `disabledPaths`: `/token` (the jwt plugin's own session token) and the unused code routes
  (`check-verification-otp`, `verify-email`, `request-password-reset`, `forget-password/email-otp`,
  `reset-password`, `request-email-change`, `change-email`).
- Better Auth's own rate limit is off; the Worker's bindings do it.
- User fields `givenName`, `familyName` (input); on create and update `withNames` trims each to 80 and rebuilds `name`
  from both halves when both are given.
- Ids: a user `user_` + 32 hex (a UUID without dashes); everything else a UUID.
- Client IP from `cf-connecting-ip`.
- Plugins: `emailOTP` (6 digits, 600 s, 3 attempts, stored hashed; only `type 'sign-in'` sends), `captcha`
  (Cloudflare Turnstile with `TURNSTILE_SECRET_KEY`, on the send route only), `jwt`, the hand-off plugin (below),
  `oauthProvider` ([oauth.md](oauth.md)).
- Hooks: a new user starts the onboarding series ([email.md](email.md)); a new session merges a guest cookie
  ([sessions-and-guests.md](sessions-and-guests.md)); a Google account row written stores its `picture`
  ([settings-and-profiles.md](settings-and-profiles.md)).

### An email code

1. `POST /api/auth/email-otp/send-verification-otp { email }` with a Turnstile token: `CODE_IP_LIMITER` keyed
   `ip:<network>` (10 a minute), then `CODE_EMAIL_LIMITER` keyed `email:<trimmed lower-case>` (3 a minute). Over:
   `429 { code: 'RATE_LIMITED', message: 'Too many requests' }`. A body without an email is left to Better Auth.
   Then the address's day (`withCodeDay`, keyed by `addressKey`, the SHA-256 of the trimmed lower-case address): one
   read of its live `sign_in_code_limit` row; `sends >= 20` answers `429 { code: 'TOO_MANY_CODES' }` (`no-store`). Once Better Auth answers `2xx`, one upsert
   counts the send (a window started 24 h ago or more starts again at now); a failure to count is logged.
2. The code is mailed in the brand of the app the request came through (an app's router proxy), else
   liveworkspace's ([email.md](email.md)).
3. `POST /api/auth/sign-in/email-otp { email, otp }`: `CODE_IP_LIMITER` only; checks are never counted per address,
   so nobody can lock an address out by guessing. Three wrong tries kill the code. A new address makes the account (signing in verifies it).
4. The hourly cron deletes rows whose window started 24 h ago or more, up to 5,000, oldest first.

### Google

On when `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` are both set. `prompt: 'select_account'`; the profile fills
`givenName`, `familyName` and `image` (only a picture the apps draw, `profilePictureOf`). Account linking is on: Google
joins an account made with a code when Google says the address is verified (Google is not a trusted provider).
`GOOGLE_ON_APP_ORIGINS === 'true'` sends `/sign-in/social` and `/callback/google` through an instance whose
`redirectURI` is `<app origin>/api/workspace/auth/callback/google`; otherwise the button on an app's address goes to
this site's page.

### `GET /api/auth/sign-in-options`

`{ turnstileSiteKey, google, nameMaxLength: 80, accountsUrl: BASE_URL, googleOnApps }`, `cache-control: public,
max-age=300`, `x-content-type-options: nosniff`.

### Signing in on the app's own address (`SIGN_IN_ON_APP_ORIGINS === 'true'`)

1. `GET /api/auth/oauth2/authorize` with no session answers `302` to `/sign-in` or `/sign-up`. When `client_id` and
   `redirect_uri` are sent and `appOfReturn` matches (the redirect URI's origin is one of that app's origins in this
   environment, and its origin and path exactly a registered redirect URI of that client, which must be that app's;
   no credentials, no fragment), the redirect goes to `<app origin><page><query>&handoff=<sha256(nonce)>` and the
   browser gets `lw_handoff=<nonce>; Path=/api/auth/handoff; Max-Age=900; HttpOnly; SameSite=Lax; Secure`
   (`lw_handoff_staging` on staging).
2. The page signs in through the app's router, then `POST /api/auth/handoff/start { return, bind }`: the `Origin`
   must be an app's (`403 not_an_app`); a session (`401 no_session`); the session cookie on the app's address is
   cleared whatever follows; `bind` 43 base64url characters (`400 invalid_bind`); `return` an app's registered
   redirect URI on the same app as the origin (`400 invalid_return`). One batch deletes rows expired over a minute
   ago and inserts `{ tokenHash, sessionId, userId, bindHash, returnUrl, expiresAt: now + 60 s }`. Answer `{ url:
<BASE_URL>/api/auth/handoff?token=<32 random bytes, base64url> }`, `no-store`.
3. `GET /api/auth/handoff?token=` top level here: the token spent in one `UPDATE … SET usedAt … WHERE usedAt IS NULL
RETURNING`; then expiry, the nonce cookie's hash against `bindHash` (`sameSecret`), the return address checked
   again, and the session still live. Each refusal is a small `400` HTML page ("not valid", "already used",
   "expired", "started in another browser", "cannot go back", "has ended"), with a link back where one is safe.
4. Success: the session cookie set here, `lw_handoff` cleared, a guest cookie merged and cleared, `302` to the return
   address (`no-store`, `no-referrer`).

`/consent` is never moved: asked at authorize it is for someone already signed in here.

### A failed page load on a sign-in route (`auth-error-page.ts`)

1. `isAuthPageLoad(request)`: the path is `AUTH_BASE_PATH` or under it, and `isPageLoad` (`@liveworkspace/sites/calm-page`):
   `GET`/`HEAD`, and `Sec-Fetch-Mode` absent or `navigate`; then `navigate`, `Sec-Fetch-Dest: document`, or an
   `Accept` with `text/html`.
2. The Worker's `fetch` (index.ts) computes it once. For a page load the guard's answer carries `page`
   (`@liveworkspace/api-kit/request-failure`), so a throw logs `api error route=<words> ref=<code>` (or
   `[d1] unavailable route=<words> ref=<code>`) and answers `authErrorPage` (kind `server`, retry on) with the guard's
   500 or 503. Whatever `serve` answered then goes through `pageForErrorAnswer`.
3. `pageForErrorAnswer(request, env, response, route)`: `status < 400` or a `text/html` answer passes untouched (one
   status check on the success path). Otherwise `kind` is `busy` for 429, `server` for 5xx, `refused` for the rest; a
   `failureReference()`; the machine code of a JSON body (`code`, else `error`, matching `SAFE_CODE`
   `/^[A-Za-z0-9_.-]{1,64}$/`; a body over `BODY_READ_MAX` 4,096 characters is not parsed); logged
   `console.error('api error route=… ref=… status=…[ code=…]')` for `server`,
   `console.warn('[auth] page refused route=… ref=… status=…[ code=…]')` otherwise; the page with the answer's status,
   retry unless refused, and the answer's `Set-Cookie`s appended.
4. `GET /api/auth/error` on a page load (Better Auth's `${baseURL}/error`, where `authorizeRedirectOnError` sends a
   failure with no trusted `redirect_uri`, and its OAuth callbacks theirs) is answered before Better Auth:
   `betterAuthErrorPage`, `server` (500) when the code matches `/internal|server/i`, else `refused` (400), no retry.
   `error_description` is never read. A fetch of it still reaches Better Auth.
5. `wayBack(request, env, kind)`: `redirect_uri` from the query through `appAddress` (parses, no credentials, origin
   `appOfOrigin` in `env.ENVIRONMENT`, an `APP_SITES` name). Its path `/api/auth/callback` with a `state` of at most
   `STATE_MAX_LENGTH` 512: `<origin>/api/auth/callback?error=<OAUTH_ERROR[kind]>&state=<state>` (`server_error`,
   `temporarily_unavailable`, `invalid_request`), labelled `Back to <app>`. Any other path: `<origin>/`. No usable
   `redirect_uri`: the `Referer` the same way, to `<origin>/`. Else `Go to liveworkspace`, `<BASE_URL>/`.
6. `authErrorPage` draws `calmPage`: the wordmark, `triangle-alert`, marker `data-auth-error`,
   `AUTH_ERROR_COPY[kind]`, the way back as the button, then `Try Again` (`href=""`) when retry is on,
   `Check the Status Page` (`<BASE_URL>/status`), and the reference under them. `Retry-After: 5` on a 429 or 503.
   `calmPage` escapes every string and sets `text/html; charset=utf-8`, `no-store`, `CALM_PAGE_CSP`,
   `Referrer-Policy: no-referrer` and `nosniff`.

## Data and persistence

| Table                | Key         | Indexes                                                                             | Written by                                                | Read by                                      |
| -------------------- | ----------- | ----------------------------------------------------------------------------------- | --------------------------------------------------------- | -------------------------------------------- |
| `user`               | `id`        | `email` unique                                                                      | Better Auth; `withNames`; picture store; bench accounts   | everything                                   |
| `session`            | `id`        | `token` unique; `session_userId_idx`                                                | Better Auth                                               | every session door; the hand-off             |
| `account`            | `id`        | `account_userId_idx`; `account_provider_account_idx (providerId, accountId)` (0021) | Better Auth (Google)                                      | the picture hook; a Google sign-in's account |
| `verification`       | `id`        | `verification_identifier_idx`                                                       | the email OTP plugin                                      | the email OTP plugin                         |
| `jwks`               | `id`        |                                                                                     | the jwt plugin (keys encrypted with `BETTER_AUTH_SECRET`) | signing; `/api/auth/jwks`                    |
| `sign_in_handoff`    | `tokenHash` | `sign_in_handoff_expires (expiresAt)`                                               | `handoff/start`                                           | `handoff`                                    |
| `sign_in_code_limit` | `emailHash` | `sign_in_code_limit_window`                                                         | the code routes; the hourly sweep                         | the code routes                              |

`sign_in_handoff.sessionId` references `session (id) ON DELETE CASCADE`; `usedAt` set once. Deleting a user cascades
its sessions and accounts.

## Errors and edge cases

| Case                                    | Answer                                                                   |
| --------------------------------------- | ------------------------------------------------------------------------ |
| Too many code sends or checks           | `429 RATE_LIMITED`                                                       |
| 20 codes sent in a day                  | `429 TOO_MANY_CODES` till the window ends                                |
| A wrong code three times                | the code is dead; a new one must be sent                                 |
| A hand-off token used twice             | the second is "already used"                                             |
| The hand-off opened in another browser  | refused: no matching nonce                                               |
| A return address not registered         | the sign-in stays on liveworkspace.app (step 1), or `400 invalid_return` |
| A sign-in page load that throws         | the page, `500` (`503` and `Retry-After: 5` with D1 down), Try Again     |
| A sign-in page load answered 4xx or 5xx | the page with that status; `429` asks to wait; Try Again unless a 4xx    |
| Better Auth's `/error` on a page load   | the page: `500` for a server error code, else `400`                      |
| An API caller (a fetch) on any of these | the JSON as before                                                       |

## Security and trust

- Codes are stored hashed and live ten minutes; sending needs Turnstile and is limited per network and per address.
- At most 20 sends per address per 24 h window (`sign_in_code_limit`), so at most 60 guesses a day at one address. The
  table keeps only a SHA-256 of each address. Using up an address's day takes 20 Turnstile solves; Google and codes
  already sent still sign in.
- A request through an app's router is counted by the address the router names (`via:`), apart from direct visitors.
- The hand-off token is 256 random bits, kept only as its SHA-256, spent once, good for 60 s, and bound to an
  HttpOnly nonce on one path.
- Only exactly registered redirect URIs of the app's own client pass `appOfReturn`.

## Testing

| Test                                                           | Pins                                                                                                                                                                                                                                                                                    |
| -------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `liveworkspace/apps/accounts/src/otp-routes.test.ts` (2)       | the emailed sign-in code: only sign-in sends, unused routes are off                                                                                                                                                                                                                     |
| `liveworkspace/apps/accounts/src/rate-limit.test.ts` (7)       | `overCodeLimit`; the network a code request comes from                                                                                                                                                                                                                                  |
| `liveworkspace/apps/accounts/src/code-day.test.ts` (15)        | an address's day of codes, through Better Auth too, at 23:59:59 and 00:00:01 on a pinned clock                                                                                                                                                                                          |
| `liveworkspace/apps/accounts/src/sign-in-options.test.ts` (3)  | sign-in options                                                                                                                                                                                                                                                                         |
| `liveworkspace/apps/accounts/src/handoff.test.ts` (14)         | the sign-in pages on the app's address; the hand-off; where a sign-in may go back to; the app origin a request came through                                                                                                                                                             |
| `liveworkspace/apps/accounts/src/auth-options.test.ts` (11)    | `withNames`; `idTokenClaims`; Google sign-in pictures                                                                                                                                                                                                                                   |
| `liveworkspace/apps/accounts/src/signup-app.test.ts` (4)       | the app a sign-up came through                                                                                                                                                                                                                                                          |
| `liveworkspace/apps/accounts/src/auth-error-page.test.ts` (13) | which loads get the page; the way back (a callback with `state`, app homes, never off our sites); the page; turning answers into it; Better Auth's `/error` (held at 100%)                                                                                                              |
| `liveworkspace/apps/accounts/src/auth-page-load.test.ts` (15)  | a call tab's silent sign-in through the whole Worker: signed in, a guest merged into a signed-in account, livehuddle, www. and the bare domain, a doubled cookie, signed out, a guest; a throw, D1 down, an error answer and Better Auth's `/error` as the page; a fetch keeps the JSON |
| `packages/sites/src/calm-page.test.ts` (6)                     | `isPageLoad` by fetch metadata; `calmPage` escapes, leaves out what it isn't given, carries no script                                                                                                                                                                                   |

## Constants and configuration

`AUTH_BASE_PATH` `/api/auth`, `SEND_CODE_PATH`, `SIGN_IN_CODE_PATH`, `UNUSED_CODE_PATHS`, `NAME_MAX_LENGTH` 80
(`auth-options.ts`); `HANDOFF_PATH` `/handoff`, `HANDOFF_START_PATH`, `HANDOFF_NONCE_COOKIE` `lw_handoff`,
`HANDOFF_BIND_PARAM` `handoff`, `HANDOFF_TTL_SECONDS` 60, `HANDOFF_NONCE_MAX_AGE_SECONDS` 900 (`handoff.ts`);
`handoffNonceCookie` is `lw_handoff` in production and `lw_handoff_<environment>` elsewhere. `CODE_DAY_MS` 24 h,
`CODE_SENDS_PER_DAY` 20, `CODE_DAY_SWEEP_LIMIT` 5,000 (`code-day.ts`). The sign-in page's
words for the refusal are pinned by `liveworkspace/apps/site/components/account/code-day-message.test.ts` (2).
Rate limiters: `CODE_IP_LIMITER` namespace `1001` (staging `2001`), 10 per 60 s; `CODE_EMAIL_LIMITER` `1002`
(`2002`), 3 per 60 s. Vars: `SIGN_IN_ON_APP_ORIGINS` `"true"`, `GOOGLE_ON_APP_ORIGINS` `"false"` in both environments;
`TURNSTILE_SITE_KEY`. Secrets: `BETTER_AUTH_SECRET` (at least 32 characters), `TURNSTILE_SECRET_KEY`,
`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`.

## Defaults ledger

- `ACC4`: sending a code is held to 3 a minute per address and 10 a minute per network, checking to 10 a minute per
  network; the daily cap per address (20 sends) is the spec's own.
- `ACC5`: a hand-off token lives 60 seconds and its nonce 15 minutes (the code's ten and some).
