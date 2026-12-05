# OAuth, clients and the device grant: blueprint

Derived from [sign-in.md "How signing in works"](../sign-in.md#how-signing-in-works), ["Registering an
app"](../sign-in.md#registering-an-app), [accounts.md "Signing in without a click"](../accounts.md#signing-in-without-a-click),
["Which app a client is"](../accounts.md#which-app-a-client-is) and ["The API"](../accounts.md#the-api). The spec
decides; this file only adds engineering precision, read from the code. Defaults are cited as `ACCn`. Paths are
relative to the repository root.

Scope, by file:

| File                                                                                              | Role                                                                                     |
| ------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `liveworkspace/apps/accounts/src/auth-options.ts`                                                 | `oauthProvider` options, `customAccessTokenClaims`, `idTokenClaims`, `signUpClientId`    |
| `liveworkspace/apps/accounts/src/resources.ts`                                                    | `RESOURCES`: the app APIs a token may be addressed to, per environment                   |
| `liveworkspace/apps/accounts/src/clients.ts`                                                      | `POST /api/auth/internal/clients`, `clientApp`                                           |
| `liveworkspace/apps/accounts/src/account-api/internal.ts`                                         | `verifiedClient`, `vouchedPerson`: client credentials and access tokens by introspection |
| `liveworkspace/apps/accounts/scripts/register-client.ts`, `map-clients.ts`                        | Registering a client; mapping existing ones to apps                                      |
| `liveworkspace/apps/accounts/scripts/local-clients.ts`, `seed-local-clients.ts`                   | Each app's fixed local client, written into the local database by the dev script         |
| `packages/auth-client/src/oauth.ts`, `silent.ts`, `verify.ts`, `return-path.ts`, `pkce-cookie.ts` | Each app's side: PKCE code flow, `prompt=none`, offline verification, safe returns       |
| `packages/auth-client/src/sign-out.ts`                                                            | The page's side of signing out: `askSignOut`, the app API's answer and its hop           |
| `packages/mcp-kit/src/oauth-device.ts`, `packages/api-kit/src/oauth.ts`                           | The device grant the one MCP runs for every app's CLIs                                   |
| `packages/mcp-kit/src/oauth.ts`, `oauth-names.ts`                                                 | Registration, authorize and the token the one MCP runs for MCP clients                   |

## Domain and naming

| Term      | Identifier                                         | Meaning                                                         |
| --------- | -------------------------------------------------- | --------------------------------------------------------------- |
| Client    | `oauthClient` + `oauth_client_app (clientId, app)` | One confidential web client per app and environment             |
| Resource  | an entry of `RESOURCES[ENVIRONMENT]`               | The `aud` of an access token; each app's `/api`                 |
| Scopes    | `openid profile email offline_access`              | All a client asks for                                           |
| Registrar | `client-registrar@liveworkspace.invalid`           | The account clients are created under; nobody can sign in as it |

## Behaviour and state

### The provider (`oauthProvider`)

- Pages: `loginPage '/sign-in'`, `signup.page '/sign-up'` (an app's `prompt=create`), `consentPage '/consent'`.
- `resources`: the environment's `RESOURCES`. `refreshTokenReuseInterval` 30 s: refresh tokens rotate, and a rotated
  one replays the same response within 30 s, so two tabs refreshing at once both stay signed in.
- `accessTokenExpiresIn` `ACCESS_TOKEN_TTL_SECONDS` (900, 15 minutes): app APIs check access tokens offline with no
  revocation list, so this bounds how long one copied before a sign-out or an account close still works; refresh
  (30 days, the provider's default) renews it.
- `clientPrivileges` and `resourcePrivileges`: only a request whose `x-liveworkspace-admin` header equals
  `ADMIN_TOKEN` (`sameSecret`); open dynamic registration is closed. `clientReference` is always `'liveworkspace'`, so
  deleting an account never takes a client with it.
- Access token claims beyond the standard: `email`, `email_verified`, `teams` (`teamsClaim`: every joined team, `{
id, name, role }`).
- ID token claims (`idTokenClaims`): with `profile`, `name`, `given_name`, `family_name`, `presence_color` (one
  profile read, left out if it fails), `picture` (only one the apps draw) and `picture_hidden: true` when Show My
  Google Picture is off; with `email`, `email` and `email_verified`.
- The jwt plugin signs every token; its keys are at `GET /api/auth/jwks` and stored in `jwks` encrypted under
  `BETTER_AUTH_SECRET`. Token lifetimes are Better Auth's defaults (not set here).
- Discovery: `GET /.well-known/openid-configuration` and `/.well-known/oauth-authorization-server` at the root (and
  Better Auth's own under the issuer path).

### Registering a client (`POST /api/auth/internal/clients`)

1. `Authorization: Bearer ADMIN_TOKEN` (`401 Unauthorized` otherwise).
2. Body `{ name, redirectUris (≥ 1), resource (one of RESOURCES), app (a SettingsApp) }`: else `400 invalid_request`
   naming what it needs.
3. The registrar account found or made, a session made for it, and `adminCreateOAuthClient`: `application_type`
   `native` when every redirect URI is loopback (`http://localhost|127.0.0.1|[::1]`), else `web`;
   `client_secret_basic`; grants `authorization_code`, `refresh_token`; response `code`; the four scopes; the one
   resource; `require_pkce: true`; `skip_consent: true`.
4. A failure: `400 registration_failed { status, detail }` (only an admin sees it).
5. `INSERT INTO oauth_client_app (clientId, app)`; answer `{ client_id, client_secret, redirect_uris, resource, app }`.
   If the insert is refused (the table's `CHECK` doesn't take the app: a database behind on its migrations), the new
   `oauthClient` row is deleted (its resources go with it, `ON DELETE CASCADE`) and the answer is
   `500 client_app_refused { message }`, naming the app and `db:migrate:local`.
6. The registrar's session is deleted whatever happened.

Re-binding a registered client (a host move) is a hand-written migration, never the admin route: its rows in
`oauthClientResource` (`id`, `clientId`, `resourceId` → `oauthResource.identifier`, `createdAt`) change with its
`redirectUris`. `0022_staging_livediagram_resource.sql` adds `https://staging.livediagram.app/api` to the client
holding the old staging router's API, matching nothing elsewhere; its tests are
`liveworkspace/apps/accounts/src/staging-livediagram-resource.test.ts`.

### Client credentials on the account API (`verifiedClient`)

`Authorization: Basic base64(<client id>:<secret>)` (each part URL-encoded). Checked by posting a dummy token to
Better Auth's `/oauth2/introspect` with those credentials: `401` there means a wrong secret. A pass is remembered for
5 minutes by a SHA-256 of the header, with the client's app (the map is cleared past 100 entries). `vouchedPerson`
introspects a person's access token the same way and takes its `sub` only when `active`, and `client_id` is this
client (`401 invalid_token` otherwise; `400 access_token_required` without one).

### An app's side (`@liveworkspace/auth-client`)

- `authorizeUrl`: `response_type=code`, `scope` the four, `code_challenge` S256, `state`, optional `prompt` `create`,
  `login` or `none`; `exchangeCode` and `refreshTokens` send the client secret, so they run in the app's Worker;
  the refresh token returned replaces the one sent. Both, and the sign-out's end-session call, go through the
  app API's `ACCOUNTS` binding when it has one (`accountsFetch`, the public route on a throw or on
  local dev's 503 for a bound Worker that isn't running, `boundWorkerMissing`); a token request gives
  up after `TOKEN_REQUEST_TIMEOUT_MS` (8 s) and fails with `TokenRequestError` (`status` null for no answer).
  `createAppAuth`'s `POST /api/auth/token` signs out only on a 4xx (`accountsRefused`); no answer or a 5xx is 503
  `accounts_unreachable` with the cookies kept ([accounts.md](../accounts.md#when-the-accounts-site-doesnt-answer)).
- The editors' side of that answer: `createAuthProvider` (`@liveworkspace/workbench`) reads the app's sign-in hint
  once (`readSignedInHint`, each editor's `lib/signed-in-hint.ts`). With it, until the bridge publishes a settled
  state, the context carries `sessionExpected: true`, and `createUseAccountBootstrap` (and livehuddle's own
  `useAccountBootstrap`) skip the 5 s guest give-up, so no guest hand-off starts. The context's
  `accountUnreachable` turns true at the bridge's first unknown answer (each `AccountsBridge` publishes
  `{ ...DEFERRED_AUTH_DEFAULT, accountUnreachable: true }` from `askTokenUntilKnown`'s `onUnknown`) or after
  `ACCOUNT_STALL_MS` (5 s) with no settled state, and the provider draws `AccountUnreachableNotice` (`role="status"`,
  Try Again reloads the page) until the bridge settles. No hint: unchanged.
- The routers' failed page loads to liveworkspace: `forwardToWorkspace` passes `forwardOr502` a `failed` answer
  for a `GET` or `HEAD` that accepts `text/html` (`isPageLoad`), `unreachablePage(status, app, workspaceOrigin)`
  (`packages/sites/src/unreachable-page.ts`, drawn by `calmPage` in `calm-page.ts`): inline-styled HTML, light and dark, no script, its own
  `Content-Security-Policy` (`default-src 'none'; style-src 'unsafe-inline'`), the forward's 502 or 504 and
  `no-store`. Other requests keep `plainNoStore`'s line.
- The account API's internal calls (`account-call.ts` `call`) go through `credentials.accounts` (the API's
  `ACCOUNTS` binding, set by `configured`, `accountCredentials` and livedesign's `accountsClient` when bound) with
  `accountsFetch`, and stop at `ACCOUNT_CALL_TIMEOUT_MS` (10 s) for the headers; `mintAccountToken` and
  `createTeamFor`, which are not safe to repeat, pass `ACCOUNT_WRITE_TIMEOUT_MS` (20 s). A timeout throws
  `AccountCallTimeout` (`unconfirmed` for a write); `makeTeamFor` answers it `504 team_create_unconfirmed`. The
  Explorer's teams client (`createTeamsHost` in `@liveworkspace/explorer`) reads that code, or a 504 without one
  (the router's deadline), as `team_create_unconfirmed` for a create; `teamErrorMessage` words it, and
  `TeamFormDialog` and the Move dialog's New Team offer **Refresh** (the teams context's `findMadeTeam(name)`: reads
  `myTeams` and answers a team of that name not already listed, or null, which reads `team_not_made`). The
  deletion code's send and check (`close-account.ts`) use the binding with `CODE_TIMEOUT_MS` (10 s); `closeAccount`
  has no timeout. Deadlines are `deadlineSignal` timers, so tests drive them with fake timers.
- Silent sign-in: once per tab until the tab comes back into view or is opened from another site, never in a frame, for a crawler or a Lighthouse audit, on sign-in pages,
  embeds or share links, or after a sign-out of the app alone (the global sign-out failed; mark `2`, remembered 400 days;
  a successful one sets the 120 s guard instead, and the old mark `1` is ignored); the editors bounce before paint, the
  marketing pages (`afterPaint`) once loaded and idle and only while untouched, marking the page they land back on
  (`data-silent-return`) so its page view and Web Vitals are skipped; a 120 s guard cookie stops loops; the PKCE verifier and return
  path ride in cookies for 600 s; a return longer than 1,500 characters is not bounced. `prompt=none` answers a code or
  `login_required` at once. The boot script also leaves `window.__liveworkspaceSilentSignIn` (`SILENT_RETRY_GLOBAL`), which
  `retrySilentSignIn` calls after a page's first token answer: it bounces once when the hint was `1` at load and no longer
  is (the session ended in another app), past the tab mark but under every other guard, and answers true when it went.
  Every bounce sets `window.__liveworkspaceSilentLeaving = true` (`SILENT_LEAVING_GLOBAL`) before `location.replace`;
  `silentSignInLeaving()` reads it. While it is set the guest hand-off (`createGuestTokens().startGuestHandoff`, checked
  again in its next-task timer) navigates nowhere and never resolves, and the editors' accounts bridges and the site's
  `appAccountAnswer` never settle when `retrySilentSignIn()` answered true (Work Tracker 1007: the guest hand-off's
  navigation had replaced the bounce's). A refused refresh (`refresh_failed`) clears the refresh cookie, hint and name
  only, never the signed-out mark. Before calling `retrySilentSignIn`, each editor's accounts bridge (`initialSession`,
  on a hinted first answer of signed out) awaits `forgetAccount()`: its recent items snapshot and
  `lastSeenCopies.forgetAll()`, the same pair `endSession` clears. No cookie carries the account id: an editor's warm open
  under a `1` hint waits for the bridge's session and reads for its `user.id` (`@liveworkspace/workbench/lib/warm-open`).
- Signing out: `endAccountsSession` (`POST /api/auth/end-session` with the client secret and the refresh token, so it
  runs in the app's Worker) answers the ticket, or null on any failure or after 5 s; `endSessionUrl` builds the browser's hop
  (`client_id`, `post_logout_redirect_uri`, `ticket`) ([sessions-and-guests.md](sessions-and-guests.md#ending-a-session-end-sessionts)).
- `safeReturnPath` passes only a path on the same site (no `//`, scheme, backslash or control character).
- `normalisedReturnPath` is `safeReturnPath` then `sameOriginPath`: the path as the browser resolves it, percent-encoded
  ASCII, for every return an api sends in a `Location` header (the clicked sign-in's `return_to`, silent's `return`).
- `pkce-cookie.ts` (`encodePkceCookie`, `decodePkceCookie`) is the one encoding of the `{ state, verifier, returnTo }`
  cookie, for every app's clicked sign-in and for silent sign-in: base64url (no padding) over the JSON's UTF-8 bytes.
  Decoding tries strict UTF-8, then falls back to Latin-1 (the old `btoa`-on-JSON cookies); it answers null for bad
  base64, bad JSON, a missing or non-string field, or a `returnTo` that `sameOriginPath` refuses, and otherwise
  returns `returnTo` normalised.
- `verify.ts` checks access tokens offline against the published key set.

### The device grant (the one MCP, `mcp-kit`)

For a CLI without a browser (RFC 8628), built-in clients only, state in the one MCP's `OAUTH_KV`:

1. `POST /oauth/device_authorization`: `400 invalid_client`; limited 20 an hour per IP (`429 rate_limited`); writes
   `device:<device code>` (with `startedAt` and `startedIn`, the caller's approximate city and country from
   Cloudflare's `request.cf`, never its address) and `usercode:<user code>` for 600 s; answers the codes,
   `expires_in` 600, `interval` 5. `verification_uri_complete` is the plain page, the same as `verification_uri`:
   the page never takes the code from its address, so a link someone else sends can't carry a code to approve.
   It stays in the answer only because published CLIs print it.
2. `GET /oauth/device/session/:userCode` (30 per 10 minutes, shared with complete and deny): which client asks, when
   and roughly where it started (`{ clientName, startedAt, startedIn }`), or `404 invalid_code`. The page shows
   both beside "Only connect if you started this in your own terminal just now". Only a 404 is "We couldn't find
   that code"; a `429`, any other failure or no network says the check didn't go through and to try again in a
   moment, since the code may still be good.
3. The signed-in page posts `POST /oauth/device/complete` with the token it minted, or `/oauth/device/deny`; the user
   code key goes.
4. `POST /oauth/token` with `urn:ietf:params:oauth:grant-type:device_code`: `authorization_pending`, `slow_down` (the
   interval grows by 5 s; only `devicepoll:` is written by polls), `access_denied`, `expired_token`, or the token.

User codes are 8 characters of `BCDFGHJKLMNPQRSTVWXZ`.

### Registered clients (the one MCP, `mcp-kit`)

Registration (`POST /oauth/register`, RFC 7591) is open, so a registered client's name is never a trust signal:

- `GET /oauth/session/:id` answers `verified: true` only for a built-in client; the consent page marks every other
  one Unverified App, says it is not made by liveworkspace, and shows the redirect host first.
- A name that reads as a product or the platform (`liveworkspace`, `livediagram`, `liveplanner`, `livedocuments`,
  `livepages`, `livedesign`, `livehuddle`) is refused, `400 invalid_client_metadata`, at registration and again
  at `/oauth/authorize` for a client registered before the rule. A name that reads as a well-known AI tool (Claude
  or Anthropic, ChatGPT or OpenAI, Cursor) is refused unless every redirect URI is a loopback one or on that
  tool's own domains (`claude.ai`, `claude.com`, `anthropic.com`; `chatgpt.com`, `openai.com`; `cursor.com`,
  `cursor.sh`). "Reads as" is case-insensitive, after NFKC, at any word start, across spaces, punctuation and
  camel case (`Live Diagram`, `my-Claude`, `C.l.a.u.d.e`) (`reservedNameRefusal`, `oauth-names.ts`).
- `POST /oauth/token` with `authorization_code` requires `client_id` and `redirect_uri`, each equal to the one the
  code was issued for (RFC 6749 §4.1.3); a missing one is `400 invalid_request`.
- `GET /oauth/authorize` answers `400` in words, on the page, only without `client_id` or `redirect_uri`, or for an
  unknown client or a redirect URI it did not register (RFC 6749 §4.1.2.1: never redirect to one). After that, every
  refusal redirects to the redirect URI with `error`, `error_description` and the request's `state`: a
  `response_type` other than `code` is `unsupported_response_type`; a missing `code_challenge`, one shorter than 43
  characters or a `code_challenge_method` other than `S256` is `invalid_request`.
- A registration lives `CLIENT_TTL` (200 days, past the six-month token it mints) and every `/oauth/authorize` renews
  it, so a client that keeps its `client_id` (claude.ai does) can always sign in again.
- Registration is limited 20 an hour per address, but Anthropic's egress range `160.79.104.0/21`, where every claude.ai
  connect comes from, has its own `ANTHROPIC_REGISTER_LIMIT` of 2,000 an hour (`anthropic-egress.ts`).
- `POST /oauth/deny` with `{ session }` (the consent page's Cancel): the session goes and the answer is
  `{ redirectTo }`, the session's redirect URI with `error=access_denied`, an `error_description` and its `state`; an
  unknown or expired session is `400 invalid_session`. Every `/oauth/token` answer carries `Cache-Control: no-store`
  and `Pragma: no-cache` (RFC 6749 §5.1).
- `POST /oauth/token`: no refresh tokens are issued, so `refresh_token` is `400 invalid_grant`; another unknown grant is
  `400 unsupported_grant_type`; a body with no `grant_type` (JSON, which the form parser reads as nothing) is
  `400 invalid_request` saying to send it form-encoded. Every refusal of the authorization server carries an
  `error_description` in words (the device grant's polling codes excepted, RFC 8628).
- The protected-resource metadata names `resource` `<origin>/mcp` exactly and `bearer_methods_supported: ["header"]`,
  at `/.well-known/oauth-protected-resource` and `/.well-known/oauth-protected-resource/mcp`. `/mcp` refuses a request
  whose query names `access_token`, `token`, `api_key` or `apikey` (`400 invalid_request`): a token travels only in the
  `Authorization` header. The audit against Claude's connector directory is the one MCP's ([mcp.md](../../021-mcp/mcp.md#fit-for-claudes-connector-directory)).

## Data and persistence

| Table                  | Key        | Indexes                                                            | Written by                             | Read by                                       |
| ---------------------- | ---------- | ------------------------------------------------------------------ | -------------------------------------- | --------------------------------------------- |
| `oauthClient`          | `id`       | `clientId` unique; `oauthClient_userId_idx`                        | registration                           | the provider; guest hand-off; `appOfReturn`   |
| `oauthClientResource`  | `id`       | `…_clientId_idx`, `…_resourceId_idx`, `…_clientId_resourceId_uidx` | registration                           | the provider; guest hand-off                  |
| `oauthResource`        | `id`       | `identifier` unique                                                | the provider (seeded from `RESOURCES`) | the provider                                  |
| `oauthAccessToken`     | `id`       | `token` unique; by client, session, user, code, refresh            | the provider                           | introspection                                 |
| `oauthRefreshToken`    | `id`       | `token` unique; by client, session, user, code                     | the provider (rotation, replay)        | the provider                                  |
| `oauthConsent`         | `id`       | by client, user                                                    | the provider                           | the provider                                  |
| `oauthClientAssertion` | `id`       |                                                                    | the provider                           | the provider                                  |
| `oauth_client_app`     | `clientId` | (WITHOUT ROWID)                                                    | registration; `map-clients.ts`         | `clientApp`; `appOfReturn`; the welcome's app |

`oauth_client_app.app` CHECKs the four site ids and cascades from `oauthClient`. Tokens and consents cascade from
`user`.

## Errors and edge cases

| Case                                | Answer                                     |
| ----------------------------------- | ------------------------------------------ |
| An account registering a client     | refused by `clientPrivileges`              |
| A client with no app row            | `403 client_has_no_app` on per-app routes  |
| An access token from another client | `401 invalid_token`                        |
| Two tabs refreshing at once         | both get the same rotated pair within 30 s |

## Security and trust

- A token addressed to one app's API is refused by every other (`aud`).
- PKCE is required of every client; consent is skipped for first-party apps only because signing in is the consent.
- The client secret never leaves an app's Worker.

## Testing

| Test                                                                                                | Pins                                            |
| --------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| `liveworkspace/apps/accounts/src/clients.test.ts` (5)                                               | registering a client                            |
| `liveworkspace/apps/accounts/src/auth-options.test.ts` (11)                                         | `idTokenClaims`, among the rest                 |
| `liveworkspace/apps/accounts/src/account-api.test.ts` (33)                                          | client credentials and vouching                 |
| `packages/auth-client/src/oauth.test.ts`, `silent.test.ts`, `verify.test.ts`, `return-path.test.ts` | the app side                                    |
| `packages/mcp-kit/src/oauth-device.test.ts`                                                         | the device grant                                |
| `packages/mcp-kit/src/oauth.test.ts`, `oauth-names.test.ts`                                         | registration and the token                      |
| `packages/mcp-kit/src/app.test.ts`, `anthropic-egress.test.ts`                                      | no URL token, worded refusals, the egress range |

## Constants and configuration

`CLIENTS_PATH` `/api/auth/internal/clients`, `REGISTRAR_EMAIL` (`clients.ts`); `ADMIN_HEADER`
`x-liveworkspace-admin` (`secrets.ts`); `CLIENT_CHECK_TTL_MS` 5 min (`account-api/internal.ts`); `RESOURCES`
(`resources.ts`): production `https://livediagram.app/api`, `https://liveplanner.app/api`,
`https://livedocuments.app/api`, `https://livedesign.app/api`, `https://livehuddle.app/api`; staging their
`staging.` twins;
development `http://localhost/api`. `SILENT_SESSION_KEY`, `SILENT_GUARD_MAX_AGE_SECONDS` 120,
`SIGNED_OUT_MAX_AGE_SECONDS` 400 d, `SIGNED_OUT_VALUE` `2`, `SILENT_RETURN_KEY`, `SILENT_RETURN_ATTRIBUTE`, `SILENT_RETRY_GLOBAL`, `SILENT_LEAVING_GLOBAL`,
`SILENT_RETURN_MAX_LENGTH` 1,500, `GUEST_STATE_PATTERN`,
`END_SESSION_TIMEOUT_MS` 5 s
(`packages/auth-client`); `DEVICE_CODE_TTL_S` 600, `DEVICE_POLL_INTERVAL_S` 5, `DEVICE_SLOW_DOWN_S` 5,
`USER_CODE_LENGTH` 8 (`packages/api-kit/src/oauth.ts`). Secret: `ADMIN_TOKEN`.

## Defaults ledger

- `ACC13`: token lifetimes are left at Better Auth's defaults; the code sets only the 30-second refresh replay window.
