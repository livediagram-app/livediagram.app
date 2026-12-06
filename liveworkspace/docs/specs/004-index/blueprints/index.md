# The index service: blueprint

Derived from [index-service.md](../index-service.md), [one-explorer.md](../one-explorer.md) and
[one-explorer-contracts.md](../one-explorer-contracts.md). The spec decides; this file only adds engineering
precision, read from the code. Defaults applied where the spec is silent are ledgered in [DEFAULTS.md](DEFAULTS.md)
and cited as `IDXn`. Paths are relative to the repository root.

This file holds the Worker as a whole: routing, who may call, the access rule, grants, the Drive flag, the crons,
the tables, configuration, logs and tests. Each feature has its own file:

| Feature                      | Blueprint                                |
| ---------------------------- | ---------------------------------------- |
| Items, folders, lists, opens | [items.md](items.md)                     |
| Share links and passwords    | [sharing.md](sharing.md)                 |
| What items push; the Inbox   | [inbox.md](inbox.md)                     |
| The event log and History    | [events.md](events.md)                   |
| The team audit log           | [team-audit-log.md](team-audit-log.md)   |
| The Trash, purges, closing   | [trash.md](trash.md)                     |
| Connections (once Webhooks)  | [webhooks.md](webhooks.md)               |
| Default folders              | [default-folders.md](default-folders.md) |
| Guest merge and the handoff  | [guest-merge.md](guest-merge.md)         |

## Domain and naming

| Term       | Identifier                                                                       | Meaning                                                                       |
| ---------- | -------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| App        | `App`: `livediagram`, `liveplanner`, `livedocuments`, `livedesign`, `livehuddle` | Each makes one `Kind`: `canvas`, `plan`, `document`, `design`, `space`        |
| Item       | `items` row, id a UUID (or one the client minted)                                | One Canvas, Plan, Document or Design; its content stays in its app            |
| Scope      | `p:<owner id>` or `t:<team id>`                                                  | The space an item or folder lives in; every list walks an index starting here |
| Person     | `Person { id, kind, teams, app?, drive? }`                                       | Who a request acts for                                                        |
| Access     | `Access { level, tabId, via, code, public? }`                                    | `via`: `owner`, `team` or `link`                                              |
| Level      | `view` < `participate` < `edit`                                                  | `levelAtLeast(have, need)`                                                    |
| Grant      | ES256 JWT, 10 minutes                                                            | The index's word that someone may open an item                                |
| Share code | 14 characters of `ABCDEFGHJKLMNPQRSTUVWXYZ23456789`                              | A link; any `[A-Za-z0-9]{4,64}` is read, upper-cased                          |
| Id         | `^[A-Za-z0-9_-]{1,128}$` (`isId`)                                                | Items, folders, teams, people; a part id (`isPartId`) is any 1 to 128 chars   |
| Cursor     | base64url of `[at, id]`, at most 400 chars                                       | Keyset paging                                                                 |

## Behaviour and state

### Routing (`index.ts`), in order

1. Outside `/api/index` is a bare `404 Not found`; `INDEX_ENABLED` `false`/`0`/`off` answers `404 not_found`;
   a path segment that won't percent-decode is `404`.
2. `app/…` goes to `handleApp` (an app's key, or the Drive key for `/app/people/:id/drive`).
3. `internal/merge`, `internal/events`, `internal/purge-person`, `internal/workbench-close`: accounts' `MERGE_KEY`.
   `GET /jwks` (one segment) is answered here too, before any token is read.
4. `callerOf`: a delegate header refused is `401`; the Drive mirror naming a guest is `403 forbidden`; no caller is
   `401 unauthorized`.
5. An app acting for a person: on `items`, `trash`, `shared`, `inbox` (one segment) the query's `app` is
   forced to that app.
6. The Drive mirror reaches only `items`, `trash` and `folders`, never `items/:id/share*` (`404`).
7. `share/:code…`, `items…`, then the person routes (`folders`, `recent-hidden`, `pins`, `home-layout`,
   `placement-defaults`, `shared`, `inbox`, `trash`), each `401` without a person.
8. After the answer, the people whose personal items or folders changed are signalled to Drive (`waitUntil`).

### Who may call (`auth.ts`)

| Caller                         | Proof                                                                                                                  | Person                                                                                                                                                            |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A person                       | `Bearer` access or guest token, verified offline against `${ACCOUNTS_URL}/api/auth`, audience any of `INDEX_AUDIENCES` | account: `{ id, teams }` from the claim; guest: `{ id, teams: [] }`                                                                                               |
| An app for an account          | `Bearer INDEX_KEY_<APP>`, `X-Index-App`, `X-Index-Person`, optional `X-Index-Teams` (≤ 50 ids)                         | `{ id, kind: 'account', teams, app }`; a `:` or bad id is refused                                                                                                 |
| Accounts for an account        | `Bearer MERGE_KEY`, `X-Index-App`, `X-Index-Person` (a workbench token's)                                              | as an app's                                                                                                                                                       |
| An app or accounts for a guest | as either above, `X-Index-Person: guest_<uuid>` (`GUEST_ID`), `X-Index-Teams` ignored                                  | `{ id, kind: 'guest', teams: [], app, grantOnly: true }`: `POST /items/:id/grant` alone (live embeds), every other route `404`; a guest id of another shape `401` |
| The Drive mirror               | `Bearer INDEX_KEY_DRIVE`, `X-Index-App: drive`, `X-Index-Person`                                                       | `{ id, teams: [], drive: true }`; a guest is `403`                                                                                                                |
| A link visitor                 | `X-Share-Code` (and `X-Share-Password`), with or without a person                                                      | `share: { code, password, visitor }`                                                                                                                              |
| An app's server                | `Bearer INDEX_KEY_<APP>` and `X-Index-App` (`callerApp`)                                                               | none                                                                                                                                                              |
| Accounts                       | `Bearer MERGE_KEY` (`isMergeCaller`)                                                                                   | none                                                                                                                                                              |

Every key comparison is `timingSafeEqual` (both sides hashed). A verifier is kept per issuer and audience list for
the isolate. Its key set is fetched through the `ACCOUNTS` service binding (`liveworkspace-accounts`, `-staging`), the
public `${ACCOUNTS_URL}/api/auth/jwks` and its twin only when the binding is missing or throws
(`@liveworkspace/auth-client` `keysFrom`).

### The access rule (`access.ts`, `rows.ts`)

1. `directAccess`: the owner of a personal item (`team_id IS NULL`) or a member of its team (from the claim): `edit`,
   no tab. A team item's maker reaches it only as a member. With a code sent that is the item's public link, step 1 and
   2 give way to steps 4 and 5: the link's level, as any visitor's (the Community's viewer and embed are view-only for
   their author too). An ordinary link's code leaves their own access standing.
2. A team the claim lacks: `inTeamNow` asks accounts (`POST ${ACCOUNTS_URL}/api/account/index/teams { userId }`,
   `MERGE_KEY`, 3 s), remembered by `@liveworkspace/index-app` `createTeamAccess` (an answer lacking the team reused for
   2 s, one holding it for 30 s); accounts unreachable leaves the claim standing. Only for accounts, never a delegate or the mirror.
3. No person and no share: `401`. A trashed item: `404` to anyone else.
4. A live link (`expires_at IS NULL OR expires_at > now`): the code sent, else the one the person opened it through
   (`shared_with`). None: `404`.
5. `linkAccess`: a public link behind a password is `404`; a password needed and none sent is `401
password_required`, naming the link (`link`, its code) only when the caller sent no code and reached it through
   `shared_with` (`accessTo`'s `nameLink`), so the editor reopening it by its own address shows the password gate; a guess this isolate hasn't seen right is counted (`429 rate_limited`, `Retry-After: 60`); a
   wrong one is `403 password_invalid`; else the link's level and tab.
6. `loadItem(need, { manage })`: an app delegate reaches its own app's items only, the mirror its own personal
   items only (`404` otherwise); `manage` refuses a link (`403`); a level below `need` is `403 forbidden`.
7. The grant route alone: a `404` (or no one's `401`) to a request with no code names the item's least live link
   (`share-fallback.ts`, [sharing.md](sharing.md) "Opened by its editor address").

### Grants (`grants.ts`)

`mintGrant` signs `{ item, level, tab, team, owner, trashed?, link?, iatMs }` with `iss = ${ACCOUNTS_URL}/api/index`,
`aud = <app>`, `sub = <person id>` or `link:<code>`, `iat = floor(iatMs / 1000)` (`iatMs` the signing moment in epoch
ms, one `Date.now()` for both), `exp = iat + 600`, `jti` a UUID, header `{ alg: ES256, kid, typ: JWT }`;
`createGrantVerifier` (`packages/index-client/src/grant.ts`) keeps `iatMs` only when it is an integer inside `iat`'s
second, and `itemGrantOf` carries it onto the app's `ItemGrant` (absent on a grant signed before it existed); answers `{ grant, level, tabId, expiresAt (ms), trashed?, link? }` (`link` the claim's code, for the editor's chrome). The key is `GRANT_SIGNING_KEY` (a private P-256
JWK with `kid`), cached by its text, a bad one retried next request. Development with no key signs with an ephemeral
`dev-<8 hex>` key per isolate. Production without one: `503 grants_unavailable` on create and grant, and `GET /jwks`
answers `503`. `GET /jwks` answers `{ keys: [publicJwk] }`, `Cache-Control: public, max-age=300`.

### The Drive flag and signal (`drive.ts`)

`touchItem` collects the owner of any personal item or folder a request changed. After the answer, one read of
`drive_people` for those ids (guests skipped), then `POST https://drive/app/changes { personId, at }` with
`DRIVE_KEY_INDEX` through the `DRIVE` binding, 6 at a time; failures are logged, never thrown. Without the binding
nothing is read. A summary push signals the owner when `updated_at` moved on. `/app/people/:id/drive` with
`INDEX_KEY_DRIVE`: `PUT` sets the flag (`ON CONFLICT DO NOTHING`, keeping `since`), `DELETE` clears, `GET` answers `{
mirrored }`; a guest is `403`, a bad id `400`.

### The crons (`scheduled`)

Each step runs in `step()`: a throw is logged `[index] cron step failed: <name>` and the next step runs. Off: nothing.

| Cron           | Steps, in order                                                                                                                                                                                                                                                                             |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `*/15 * * * *` | 1. `purges` (`continuePurges`): up to 20 recorded person purges oldest first within 30 s / 300 D1 calls; then up to 300 tombstones never tried or not tried for an hour; then `drainPersonNotices`. 2. `person merges` (`drainPersonMerges`). 3. `webhooks` (`kickWebhooks`).               |
| `23 4 * * *`   | 1. `sweep`: the empty clean-up (≤ 1000), items 30 days in the Trash purged (≤ 500), Drive signals, up to 200 tombstones drained. 2. `events`: events past 30 days swept (`sweepEvents`, ≤ 20,000). 3. `team audit`: audit rows past the year swept (`sweepTeamAudit`, ≤ 100,000, a minute). |

Details are in [trash.md](trash.md), [guest-merge.md](guest-merge.md) and [events.md](events.md).

## Interfaces and contracts

Every answer is JSON with `Cache-Control: private, no-store` (but `GET /jwks`); a refusal is `{ "error": <code> }`
from `INDEX_ERRORS`. A body over 512 KiB, cut off mid-read, or not a JSON object is `400 invalid_body` (an empty body
is `{}`).

| Path (under `/api/index`)                                                                                                              | Methods                       | Blueprint                                    |
| -------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- | -------------------------------------------- |
| `/jwks`                                                                                                                                | GET                           | this file                                    |
| `/items`, `/items/lookup`, `/items/:id`, `/items/:id/{restore,copy,open,grant}`                                                        | GET, POST, PATCH, DELETE      | [items.md](items.md)                         |
| `/items/:id/history`                                                                                                                   | GET                           | [events.md](events.md)                       |
| `/folders`, `/folders/:id`, `/folders/previews`                                                                                        | GET, POST, PATCH, DELETE      | [items.md](items.md)                         |
| `/pins`, `/pins/:itemId`, `/home-layout`                                                                                               | GET, PUT, DELETE              | [items.md](items.md)                         |
| `/recent-hidden/:itemId`                                                                                                               | GET, PUT, DELETE              | [items.md](items.md)                         |
| `/items/:id/share`, `/items/:id/share-password`, `/share/:code`, `/share/:code/extend`, `/shared`, `/shared/:itemId`                   | GET, POST, PUT, PATCH, DELETE | [sharing.md](sharing.md)                     |
| `/inbox`                                                                                                                               | GET                           | [inbox.md](inbox.md)                         |
| `/trash`                                                                                                                               | GET, DELETE                   | [trash.md](trash.md)                         |
| `/placement-defaults`, `/placement-defaults/:key`                                                                                      | GET, PUT, DELETE              | [default-folders.md](default-folders.md)     |
| `/team-audit`                                                                                                                          | GET                           | [team-audit-log.md](team-audit-log.md)       |
| `/webhooks`, `/webhooks/:id`, `/webhooks/:id/{test,deliveries}`                                                                        | GET, POST, PATCH, DELETE      | [webhooks.md](webhooks.md)                   |
| `/app/items/:id/card-moves`                                                                                                            | PUT                           | [webhooks.md](webhooks.md)                   |
| `/app/items/:id/{summary,events,collab/:tab,forms/:tab,forms/:tab/seen}`, `/app/forms/:code`, `/app/items/:id/forms/:tab/seen/:person` | PUT, GET                      | [inbox.md](inbox.md), [events.md](events.md) |
| `/app/people/:id/count`                                                                                                                | GET                           | [sharing.md](sharing.md) (notices)           |
| `/app/community/states`                                                                                                                | POST                          | [sharing.md](sharing.md)                     |
| `/app/item-scopes`                                                                                                                     | POST                          | this file (`item-scopes.ts`)                 |
| `/app/people/:id/drive`                                                                                                                | GET, PUT, DELETE              | this file                                    |
| `/app/migration/handoff`                                                                                                               | POST                          | [guest-merge.md](guest-merge.md)             |
| `/internal/merge`                                                                                                                      | POST                          | [guest-merge.md](guest-merge.md)             |
| `/internal/purge-person`                                                                                                               | POST                          | [trash.md](trash.md)                         |
| `/internal/events`                                                                                                                     | POST                          | [events.md](events.md)                       |
| `/internal/workbench-close`                                                                                                            | POST                          | this file                                    |

`POST /internal/workbench-close { app, pairingId (^[A-Za-z0-9_-]{1,64}$), itemIds (≤ 500 ids) }` with `MERGE_KEY`:
each distinct item gets `POST <app>/api/internal/items/:id/workbench-close { pairingId }`, 10 at a time; `200 {
closed, unreached }`.

### Calls out to the apps (`callApp`)

`<APP_ORIGIN_<APP>>/api/internal<path>` with `Authorization: Bearer INDEX_KEY_<APP>` and `X-Index-App`, 10 s (the
handoff 30 s). A `DELETE` answered `404` counts as done. Unconfigured is `app_not_configured`; else `status_<n>` or
the error's name. Doors (`@liveworkspace/index-app` `internal.ts`): `DELETE /items/:id`, `POST /items/purge {ids}`,
`POST /items/:id/revoke {codes, reason?}`, `POST /items/:id/notices`, `POST /items/:id/workbench-close`, `POST
/items/:from/copy-to/:to {tabId?, by?, code?, ip?, title?}`, `POST /people/:id/purge {items, guests}`, `POST /people/:guest/merge {into, legacy?}`, `PUT
/items/:id/migration`; and for previews and Drive, `GET /items/:id/export` and `POST /items/import`.

## Errors and edge cases

| Case                              | Answer                                                 |
| --------------------------------- | ------------------------------------------------------ |
| Off                               | every route `404`, crons idle                          |
| No audiences configured           | no token verifies: `401`                               |
| A delegate header without the key | `401` (never read as nobody)                           |
| An item the caller can't reach    | `404`, as if missing                                   |
| A team made since the token       | accounts asked once; unreachable, the claim stands     |
| No signing key in production      | `503 grants_unavailable` before any row is made        |
| An app unreachable                | logged; tombstones, notices and merges retried by cron |
| A cron step throws                | logged; later steps still run                          |

## Security and trust

- Access is decided here once and handed to the app as a grant; apps check it offline against `/jwks`.
- Every delegate is narrowed: an app to its own items, the Drive mirror to the person's personal items and folders,
  never a link or a team.
- Ids are a fixed charset, so nothing a caller sends reaches a path, a scope or a key unescaped; search patterns
  escape `%`, `_` and `\`.
- Share passwords are PBKDF2-SHA256 hashes (see [sharing.md](sharing.md)); guesses are limited at the edge.
- Secrets: `GRANT_SIGNING_KEY`, `MERGE_KEY`, `INDEX_KEY_<APP>`, `INDEX_KEY_DRIVE`, `DRIVE_KEY_INDEX`.

## Performance and limits

Every list is keyset-paged and walks an index that starts with the person, a scope or a folder; the query plans are
pinned by `lists.test.ts` "query plans". Decorating a page is one batch of four statements. Opens are debounced in
memory (5,000 keys) and in SQL (once a minute). Measured numbers are in
[index-service.md "Performance"](../index-service.md#performance).

## Observability

Every log line the service writes, by its fingerprint (the first literal of the call; `…` marks an interpolation;
a notice queue's two lines are literals in its own file, written by `notice-queue.ts`):

| Level   | Fingerprint                                           | Where                  |
| ------- | ----------------------------------------------------- | ---------------------- |
| `warn`  | `[account-app] activity_failed`                       | `activity.ts`          |
| `error` | `[grant] index unreachable`                           | `service.ts`           |
| `warn`  | `[grant] refused`                                     | `service.ts`           |
| `log`   | `[index] GRANT_SIGNING_KEY is unset: signing grant`   | `grants.ts`            |
| `warn`  | `[index] assistant notice not taken`                  | `assistant-notices.ts` |
| `warn`  | `[index] assistant notices given up`                  | `assistant-notices.ts` |
| `warn`  | `[index] copy failed`                                 | `items/item-routes.ts` |
| `error` | `[index] create failed`                               | `request.ts`           |
| `log`   | `[index] created`                                     | `items/create.ts`      |
| `error` | `[index] cron step failed: …`                         | `index.ts`             |
| `log`   | `[index] emptied trash`                               | `items/list-routes.ts` |
| `warn`  | `[index] malformed stored share password refused`     | `password-hash.ts`     |
| `warn`  | `[index] the local database is behind the migrations` | `local-db-hint.ts`     |
| `log`   | `[index] merged a guest`                              | `merge.ts`             |
| `log`   | `[index] migration handoff`                           | `migration-handoff.ts` |
| `warn`  | `[index] migration handoff not taken`                 | `migration-handoff.ts` |
| `warn`  | `[index] notice not delivered`                        | `notices.ts`           |
| `warn`  | `[index] person merge not taken`                      | `person-merges.ts`     |
| `log`   | `[index] person merges`                               | `index.ts`             |
| `warn`  | `[index] person merges failed`                        | `merge.ts`             |
| `warn`  | `[index] person merges given up`                      | `person-merges.ts`     |
| `warn`  | `[index] person notice not taken`                     | `person-notices.ts`    |
| `warn`  | `[index] person notices`                              | `account-purge.ts`     |
| `warn`  | `[index] person notices given up`                     | `person-notices.ts`    |
| `warn`  | `[index] purge: apps unreachable, kept for the nex`   | `purge.ts`             |
| `error` | `[index] purge: tombstone drain failed`               | `purge.ts`             |
| `log`   | `[index] purged`                                      | `items/item-routes.ts` |
| `log`   | `[index] purged a closed account`                     | `account-purge.ts`     |
| `log`   | `[index] purges`                                      | `index.ts`             |
| `warn`  | `[index] revoke not delivered`                        | `sharing.ts`           |
| `log`   | `[index] sweep: … empty items to the Tras`            | `index.ts`             |
| `error` | `[index] unreachable`                                 | `lists.ts`             |
| `warn`  | `[index] visitor copy not recorded`                   | `visitors.ts`          |
| `warn`  | `[index] visitor open not recorded`                   | `visitors.ts`          |
| `log`   | `[index] … items wi`                                  | `index.ts`             |
| `error` | `[internal] copy-to failed`                           | `internal.ts`          |
| `error` | `[internal] import failed`                            | `internal.ts`          |
| `warn`  | `[internal] import refused`                           | `internal.ts`          |
| `warn`  | `[internal] import undo failed`                       | `import-item.ts`       |
| `error` | `[internal] import write failed`                      | `import-item.ts`       |
| `info`  | `[internal] imported`                                 | `internal.ts`          |
| `info`  | `[internal] migrated`                                 | `internal.ts`          |
| `error` | `[internal] migration failed`                         | `internal.ts`          |
| `warn`  | `[internal] migration refused`                        | `internal.ts`          |
| `warn`  | `[internal] notice failed`                            | `internal.ts`          |
| `warn`  | `[internal] person merge failed`                      | `internal.ts`          |
| `warn`  | `[notify-email] skipped … ${String(emails`            | `notifier.ts`          |
| `warn`  | `[outbox] parked`                                     | `outbox.ts`            |
| `warn`  | `[outbox] parked rows dropped`                        | `outbox-parked.ts`     |
| `info`  | `[outbox] unparked`                                   | `outbox-parked.ts`     |
| `warn`  | `[outbox] push failed`                                | `outbox.ts`            |
| `warn`  | `[notify-email] the sender allowance could not be`    | `notify-claims.ts`     |
| `warn`  | `[room-purge] did not reach the room`                 | `purge.ts`             |
| `info`  | `[room-purge] purged`                                 | `purge.ts`             |
| `warn`  | `[tab-shares] detached`                               | `tab-shares.ts`        |
| `warn`  | `[tab-shares] leave failed`                           | `tab-shares.ts`        |
| `warn`  | `[tab-shares] parked`                                 | `tab-shares.ts`        |
| `warn`  | `[tab-shares] send failed`                            | `tab-shares.ts`        |
| `warn`  | `[tab-shares] scopes unavailable`                     | `tab-shares.ts`        |
| `warn`  | `[teams] accounts unreachable; the claim stands`      | `teams.ts`             |
| `error` | `[teams] create_failed`                               | `teams.ts`             |
| `warn`  | `[teams] create_refused`                              | `teams.ts`             |
| `info`  | `[teams] created`                                     | `teams.ts`             |
| `warn`  | `index: drive-signal failed`                          | `drive.ts`             |
| `error` | `index: drive-signal failed`                          | `drive.ts`             |

## Files

| File                                                | Role                                                                                                                                                                                                                   |
| --------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `liveworkspace/apps/index/src/access.ts`            | The access rule (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Sharing and access"): the owner, and every joined member of the item's team, edit everything; anyone else n…                            |
| `liveworkspace/apps/index/src/account-purge.ts`     | Closing an account (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Closing an account"): accounts calls POST /internal/purge-person with its own key once the account is go…                            |
| `liveworkspace/apps/index/src/app-calls.ts`         | The index calling an app's internal routes (liveworkspace/docs/specs/004-index/one-explorer-contracts.md): copy an item's content, drop a purged item's content, tell an item a link was r…                            |
| `liveworkspace/apps/index/src/app-routes.ts`        | What an item pushes (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "What an item pushes"), from its app's server with the app's key: the summary derived from its content, …                            |
| `liveworkspace/apps/index/src/auth.ts`              | Who is asking (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Reaching the index"): - a person, by an accounts access token or a guest token, checked offline against accou…                            |
| `liveworkspace/apps/index/src/codec.ts`             | Small encodings: list cursors, share codes, search patterns, page sizes, base64url.                                                                                                                                    |
| `liveworkspace/apps/index/src/collab-push.ts`       | What an item pushes for the Inbox (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Inbox"), from its app's server with the app's key: each tab's comment threads and actions…                            |
| `liveworkspace/apps/index/src/config.ts`            | The Worker's settings                                                                                                                                                                                                  |
| `liveworkspace/apps/index/src/context.ts`           |                                                                                                                                                                                                                        |
| `liveworkspace/apps/index/src/default-placement.ts` | Filing on create: where a new item lands when it is made without a place                                                                                                                                               |
| `liveworkspace/apps/index/src/drive.ts`             | The Google Drive mirror's side of the index (liveworkspace/docs/specs/005-drive/drive.md "Contracts > The index"): the per-person `drive_mirrored` flag (`/app/people/:id/drive`), and the…                            |
| `liveworkspace/apps/index/src/env.ts`               |                                                                                                                                                                                                                        |
| `liveworkspace/apps/index/src/folder-previews.ts`   | What a folder card shows of what is inside (`GET /folders/previews?ids=…`): for each of up to 60 of the person's folders, its newest few items and how many it holds, for …                                            |
| `liveworkspace/apps/index/src/folders.ts`           | Folders (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Folders and defaults"): one tree per person and one per team, holding items from any app                                                        |
| `liveworkspace/apps/index/src/fresh-teams.ts`       | A team made or joined since the caller's access token was minted (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Teams"): the token's `teams` claim is up to 15 minutes old, s…                         |
| `liveworkspace/apps/index/src/grants.ts`            | Grants (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Grants"): ES256 JWTs saying who may open an item at what level, valid for ten minutes, signed with the index's own k…                            |
| `liveworkspace/apps/index/src/http.ts`              | Responses and request bodies                                                                                                                                                                                           |
| `liveworkspace/apps/index/src/inbox.ts`             | The Inbox (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Inbox"): across every app, open actions and cards assigned to or by me, unresolved threads (an element's or a car…                            |
| `liveworkspace/apps/index/src/index.ts`             | liveworkspace's index (liveworkspace/docs/specs/004-index/index-service.md): one Worker on liveworkspace.app/api/index holding where every Canvas, Plan, Document and Design is and who ca…                            |
| `liveworkspace/apps/index/src/items.ts`             | Items (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Items"): listing, making, reading, renaming and moving, the Trash, copies, opens and grants.                                                      |
| `liveworkspace/apps/index/src/item-scopes.ts`       | `POST /app/item-scopes`: the team and owner of up to 100 of the calling app's items, for a shared tab's drain (one-explorer-contracts.md "A shared tab stays in one scope")                                            |
| `liveworkspace/apps/index/src/local-db-hint.ts`     | A local database behind the migrations says so: in development a failed request on a missing table or column logs the fix                                                                                              |
| `liveworkspace/apps/index/src/items/shared.ts`      | What the item routes share: `clientIpOf`, `DEFAULT_TITLE`, `EMPTY_TRASH_MAX`                                                                                                                                           |
| `liveworkspace/apps/index/src/items/list-routes.ts` | Listing items and the Trash: filters, list specs, `handleList`, `handleTrash`                                                                                                                                          |
| `liveworkspace/apps/index/src/items/create.ts`      | Making an item: `createItem`, `insertItem`                                                                                                                                                                             |
| `liveworkspace/apps/index/src/items/item-routes.ts` | One item's routes, /items/:id and below: read, rename and move, the Trash, copies, grants                                                                                                                              |
| `liveworkspace/apps/index/src/items/opens.ts`       | Opens: recording an open, use days, `sharedWithUpsert`                                                                                                                                                                 |
| `liveworkspace/apps/index/src/lists.ts`             | The Explorer's lists (`GET /items`, `GET /trash`): one query per page, keyset-paged, each driven by an index that starts with the person (their scopes, their opens or sh…                                             |
| `liveworkspace/apps/index/src/merge.ts`             | A guest becoming an account (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Becoming an account"): accounts calls this with its own key, and everything the guest had moves…                            |
| `liveworkspace/apps/index/src/migration-handoff.ts` | The migration's handoff (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "The migration's handoff", docs/migration.md step 6): livediagram's api splits a browser's Local onl…                            |
| `liveworkspace/apps/index/src/notices.ts`           | What the index tells an item's app for its notification emails, and the one count it answers for them (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Notices"): someone ma…                            |
| `liveworkspace/apps/index/src/password-hash.ts`     | Share-password storage, as liveplanner keeps it (liveplanner/apps/api/src/auth/share-password-hash.ts): `pbkdf2-sha256$<iterations>$<salt>$<hash>`                                                                     |
| `liveworkspace/apps/index/src/notice-queue.ts`      | The retry rule the index's notice queues share (Work Tracker 1319): the give-up sweep, the due rows, confirming or marking a try.                                                                                      |
| `liveworkspace/apps/index/src/person-merges.ts`     | Telling the apps a guest became an account (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Becoming an account"): the merge moves the index's own rows, but each app may ke…                            |
| `liveworkspace/apps/index/src/person-notices.ts`    | Telling the apps about a closed account (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Closing an account"): the index anonymises its own rows, but the person's name is a…                            |
| `liveworkspace/apps/index/src/personal.ts`          | A person's own things about items (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Folders and defaults"): what they hid from Recent, and the folder Ne…                                                 |
| `liveworkspace/apps/index/src/purge.ts`             | Purging (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Purging"): a permanent delete, emptying the Trash, or the daily sweep of items 30 days in it                                                    |
| `liveworkspace/apps/index/src/rows.ts`              | Item rows and their wire shape                                                                                                                                                                                         |
| `liveworkspace/apps/index/src/share-fallback.ts`    | An item's editor address opened by someone with no access (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Opened by its editor address"): the grant's refusal names the item's least live link          |
| `liveworkspace/apps/index/src/share-guesses.ts`     | Share-password guesses (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Sharing and access"): each try at an item's password that this isolate hasn't already found right is…                            |
| `liveworkspace/apps/index/src/sharing.ts`           | Sharing (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Sharing and access"): share links, the share password, what a link opens, and Shared with me                                                    |
| `liveworkspace/apps/index/src/home-dash.ts`         | Home's dashboard on the items read (`dash`): the pins, Live Now, the layout and the answer's live calls                                                                                                                |
| `liveworkspace/apps/index/src/pins.ts`              | Home's pins and layout: `GET`/`PUT /pins`, `PUT`/`DELETE /pins/:itemId`, `PUT`/`DELETE /home-layout`                                                                                                                   |
| `liveworkspace/apps/index/src/event-key.ts`         | The person part of an event id made per person: a one-way key, never their id                                                                                                                                          |
| `liveworkspace/apps/index/src/events.ts`            | The event log (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "The event log"): recording, kept 30 days, the daily sweep                                                                                 |
| `liveworkspace/apps/index/src/event-push.ts`        | What apps (`edited`) and accounts (team events) report to the event log                                                                                                                                                |
| `liveworkspace/apps/index/src/history.ts`           | An item's History (`GET /items/:id/history`): its last 30 days of events, to whoever reaches it directly                                                                                                               |
| `liveworkspace/apps/index/src/visitors.ts`          | Opened by a Visitor and Copied by a Visitor (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "The event log"): who came in through a share link, in its owner's History                                   |
| `liveworkspace/apps/index/src/workbench-close.ts`   | Accounts' workbench service ending a pairing's access (liveworkspace/docs/specs/011-workbench/workbench.md "Ending access"): it asks here, with its merge key, to tell an app to close the roo…                        |
| `packages/index-client/src/app-client.ts`           | The index as an app's server calls it with its INDEX_KEY: what an item's api Worker or Durable Object pushes about it (`createIndexAppClient`)                                                                         |
| `packages/index-client/src/browser/fake-window.ts`  | A window for node tests: the two storages, a location whose assign and replace are recorded, and globals to set.                                                                                                       |
| `packages/index-client/src/browser/guest-token.ts`  | A guest's identity is liveworkspace's, the same guest in every app (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Guests")                                                                             |
| `packages/index-client/src/browser/index.ts`        | The browser side of an app on the index: what every editor needs to be a guest, hold an item's grant, and read the person's teams from their token                                                                     |
| `packages/index-client/src/browser/item-grants.ts`  | The index's grant on an item (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Grants"), as an editor holds it: a ten-minute token naming the item, the level and the tab, wh…                            |
| `packages/index-client/src/browser/token-teams.ts`  | The teams an access token names (its `teams` claim, liveworkspace/docs/specs/003-accounts/accounts.md "Teams"), read without checking the signature: for the Explorer's team list                                      |
| `packages/index-client/src/client.ts`               | The index as the Explorer and the editors call it (liveworkspace/docs/specs/004-index/one-explorer-contracts.md): one typed method per call; a 2xx whose body can't be read (a cancelled call) rejects, never null     |
| `packages/index-client/src/constants.ts`            | The index's fixed names and numbers (liveworkspace/docs/specs/004-index/one-explorer-contracts.md)                                                                                                                     |
| `packages/index-client/src/grant.ts`                | Checks a grant inside an app (its api Worker or an item's Durable Object): an ES256 JWT the index signed, saying who may open which item at what level                                                                 |
| `packages/index-client/src/index-error.ts`          | How the index refuses: `IndexError` with its code and `Retry-After` (`retryAfterMsOf`), and the query string every call builds                                                                                         |
| `packages/index-client/src/index.ts`                | The One Explorer index's shared contract (liveworkspace/docs/specs/004-index/one-explorer-contracts.md): the names and limits, the wire types, a typed client for browsers and apps' serve…                            |
| `packages/index-client/src/item-agent.ts`           | An agent writing for its person (Work Tracker 1381): `cleanItemAgentName`, `parseItemAgent`, `isItemAgentVia`                                                                                                          |
| `packages/index-client/src/notices.ts`              | What the index tells an item's app, and asks of it, for the app's notification emails (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Notices")                                                         |
| `packages/index-client/src/testing.ts`              | Test helpers                                                                                                                                                                                                           |
| `packages/index-client/src/types.ts`                | The index's wire shapes (liveworkspace/docs/specs/004-index/one-explorer-contracts.md)                                                                                                                                 |
| `packages/index-app/src/activity.ts`                | The owner's newest save, reported to the liveworkspace accounts Worker for its onboarding series (whether they have made anything yet, and when they were last active, in …                                            |
| `packages/index-app/src/anonymise.ts`               | A closed account's name off the work they leave in other people's items (liveworkspace/docs/one-explorer- contracts.md "Closing an account"): the index anonymises its own…                                            |
| `packages/index-app/src/cards.ts`                   | An item's cards in the Inbox (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "What an item pushes"): the open cards assigned to someone, and every card's comment thread, pu…                            |
| `packages/index-app/src/forms.ts`                   | A public form's code, as an app's Worker finds the item behind it (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "What an item pushes")                                                                 |
| `packages/index-app/src/image-grants.ts`            | Which images an item may serve, answered in the item's own SQLite (its Durable Object): placement grants (liveworkspace/docs/specs/006-media/media.md "References"; an app's images spec, …                            |
| `packages/index-app/src/import-item.ts`             | The import door's work every app shares (liveworkspace/docs/specs/005-drive/drive.md "Contracts > The apps"): read the file, make the index's item as its owner's personal item in the fol…                            |
| `packages/index-app/src/index.ts`                   | The server side every app on liveworkspace's index shares (liveworkspace/docs/specs/004-index/one-explorer-contracts.md): its grants and clients, the index's doors into its items, purgin…                            |
| `packages/index-app/src/internal.ts`                | /api/internal/items/**: the index's doors into an app's items (liveworkspace/docs/specs/004-index/one-explorer-contracts.md).                                                                                          |
| `packages/index-app/src/item-db.ts`                 | An item's own SQLite behind the D1 surface, for an app whose items each live in a Durable Object (a plan, a document, a design)                                                                                        |
| `packages/index-app/src/item-head.ts`               | An item's owner and team, as its Durable Object keeps them (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Grants")                                                                                     |
| `packages/index-app/src/item-agent.ts`              | Which agent a request writes for its person (`itemAgentOf`: an API token's, named by its client or token, by its door)                                                                                                 |
| `packages/index-app/src/item-tab-order.ts`          | An item's tab order and folders on its link rows (`itemTabOrder`, `readReorderEntries`, `normalizeReorderEntry`), bound by each app's `db/tabs.ts`                                                                     |
| `packages/index-app/src/item-tab-reads.ts`          | Reading an item's tabs in its Durable Object (`itemTabReads`): one tab, a page in order, a body, a row with its version, the element count backfill                                                                    |
| `packages/index-app/src/item-tab-tables.ts`         | The tables an app's tabs live in (`ItemTabTables`: the item row, its link table and key), checked as bare identifiers                                                                                                  |
| `packages/index-app/src/item-tab-writes.ts`         | Writing an item's tabs (`itemTabWrites`): a write's statements, upserts at a revision, rename, seed, delete, body swap; each app hands in its size cap, stats and reference indexes                                    |
| `packages/index-app/src/lists.ts`                   | What the routes an API client (the MCP server, the CLI, any script with an `lwt_` token) still calls on an app's api share, answering from the index: its refusals as the …                                            |
| `packages/index-app/src/migration-door.ts`          | The migration door's body (docs/migration.md "The apps' migration door"; @liveworkspace/migration contract.ts MigrationRoomPayload): checked field by field before anythin…                                            |
| `packages/index-app/src/migration-room.ts`          | The migration door's write into one item's Durable Object (docs/migration.md "The apps' migration door"; the contract is @liveworkspace/migration contract.ts): an old liv…                                            |
| `packages/index-app/src/notifier.ts`                | The notification emails every app sends about its items, written once (docs/specs/014-identity/ profile-and-email-notifications.md in each app): the two milestones (the t…                                            |
| `packages/index-app/src/notify-claims.ts`           | The once-only rules of an item's notification emails (@liveworkspace/auth-client notify.ts holds the numbers), for every app: - Once per key: someone joined (one email p…                                             |
| `packages/index-app/src/outbox.ts`                  | What an item's Durable Object owes the index (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "What an item pushes"): its summary (`PUT /app/items/:id/summary`), each change…                            |
| `packages/index-app/src/outbox-parked.ts`           | The outbox's parked keys (one-explorer-contracts.md "When a push fails"): `outboxParkingStep` (the schema step), `tendParkedOutbox` (bounds, and the retry after a healthy drain)                                      |
| `packages/index-app/src/purge.ts`                   | Dropping items' content for good (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Purging"): the index has already removed the rows (a permanent delete, the Trash's sweep, …                            |
| `packages/index-app/src/request.ts`                 | The index's grant on the item a request is about (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Grants"), as an app's worker settles it before the request goes to the ite…                            |
| `packages/index-app/src/room-ticket.ts`             | A socket's ticket into an item's room (`…/ws?t=`) and its renewals: the index's grant, encrypted for a workbench or a view-only client (`{ pairing: null, cap }`, opened as `cap`; one-explorer-contracts.md "Grants") |
| `packages/index-app/src/service.ts`                 | An app's api reaching liveworkspace's index (liveworkspace/docs/specs/004-index/one-explorer.md, one-explorer-contracts.md): where every item is and who may open it                                                   |
| `packages/index-app/src/tab-link.ts`                | "Add to <Item>": `POST /api/<items>/:target/tabs/:tabId/link {from}` shares a tab of another of the caller's items (`from`) into `target` (tab-shares.ts)                                                              |
| `packages/index-app/src/tab-share-scopes.ts`        | A shared tab stays in one scope: `sameItemScope`, and the drain's short-lived cache of the index's answers (`POST /app/item-scopes`)                                                                                   |
| `packages/index-app/src/tab-shares.ts`              | A tab shared between items: one tab in several of a person's items at once, an edit in any reaching the others (each app's "Add to <Item>", its `tab-<item>-many-to-many.m…                                            |
| `packages/index-app/src/tabs.ts`                    | An item's tabs alone (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "An item's tabs"): `GET /api/<items>/:id/tabs` answers `{ tabs: [{ id, name, kind }] }`, in the item's …                            |
| `packages/index-app/src/teams.ts`                   | Team access for an app on the index (liveworkspace/docs/specs/003-accounts/accounts.md "Teams"): an app keeps no copy of teams.                                                                                        |
| `packages/index-app/src/testing.ts`                 | Tests only (`@liveworkspace/index-app/testing`): node:sqlite stand-ins for what the kit's Durable Objects run on.                                                                                                      |
| `packages/index-app/src/timing-safe.ts`             | Constant-time string comparison for keys and share secrets: both sides are hashed (so length is hidden and the compared buffers are always 32 bytes) and the digests diffe…                                            |
| `packages/index-app/src/worker-http.ts`             | Small pieces every liveworkspace service Worker answers with (index, media, Community, telemetry), kept once.                                                                                                          |

## Constants and configuration: the Worker

`liveworkspace/apps/index/wrangler.toml`, account `851be7d244b76a6557bcbe6c4ded80f5`, main `src/index.ts`, compatibility date `2026-05-29`.

**Production**

| Setting                                  | Value                                                              |
| ---------------------------------------- | ------------------------------------------------------------------ |
| Worker name                              | `liveworkspace-index`                                              |
| Route                                    | `www.liveworkspace.app/api/index*`, `liveworkspace.app/api/index*` |
| D1 `INDEX_DB`                            | `liveworkspace-index`, migrations `migrations`                     |
| Service `DRIVE`                          | `liveworkspace-drive`                                              |
| Rate limit `MIGRATION_LIMITER`           | 60 per 60 s                                                        |
| Rate limit `SHARE_GUESS_VISITOR_LIMITER` | 10 per 60 s                                                        |
| Rate limit `SHARE_GUESS_ITEM_LIMITER`    | 30 per 60 s                                                        |
| Crons                                    | `23 4 * * *`, `*/15 * * * *`                                       |
| Var `ENVIRONMENT`                        | `production`                                                       |
| Var `ACCOUNTS_URL`                       | `https://www.liveworkspace.app`                                    |
| Var `INDEX_AUDIENCES`                    | `https://livediagram.app/api,https://liveplanner.…`                |
| Var `APP_ORIGIN_LIVEDIAGRAM`             | `https://www.livediagram.app`                                      |
| Var `APP_ORIGIN_LIVEPLANNER`             | `https://www.liveplanner.app`                                      |
| Var `APP_ORIGIN_LIVEDOCUMENTS`           | `https://www.livedocuments.app`                                    |
| Var `APP_ORIGIN_LIVEDESIGN`              | `https://www.livedesign.app`                                       |
| Var `APP_ORIGIN_LIVEHUDDLE`              | `https://www.livehuddle.app`                                       |

**`env.staging`**

| Setting                                  | Value                                                  |
| ---------------------------------------- | ------------------------------------------------------ |
| Worker name                              | `liveworkspace-index-staging`                          |
| Route                                    | `staging.liveworkspace.app/api/index*`                 |
| D1 `INDEX_DB`                            | `liveworkspace-index-staging`, migrations `migrations` |
| Service `DRIVE`                          | `liveworkspace-drive-staging`                          |
| Rate limit `MIGRATION_LIMITER`           | 60 per 60 s                                            |
| Rate limit `SHARE_GUESS_VISITOR_LIMITER` | 10 per 60 s                                            |
| Rate limit `SHARE_GUESS_ITEM_LIMITER`    | 30 per 60 s                                            |
| Crons                                    | `23 4 * * *`, `*/15 * * * *`                           |
| Var `ENVIRONMENT`                        | `staging`                                              |
| Var `ACCOUNTS_URL`                       | `https://staging.liveworkspace.app`                    |
| Var `INDEX_AUDIENCES`                    | `https://staging.livediagram.app/api,https://stag…`    |
| Var `APP_ORIGIN_LIVEDIAGRAM`             | `https://staging.livediagram.app`                      |
| Var `APP_ORIGIN_LIVEPLANNER`             | `https://staging.liveplanner.app`                      |
| Var `APP_ORIGIN_LIVEDOCUMENTS`           | `https://staging.livedocuments.app`                    |
| Var `APP_ORIGIN_LIVEDESIGN`              | `https://staging.livedesign.app`                       |
| Var `APP_ORIGIN_LIVEHUDDLE`              | `https://staging.livehuddle.app`                       |

Env fields (`env.ts`): `ACCOUNTS_URL`, `APP_ORIGIN_LIVEDESIGN`, `APP_ORIGIN_LIVEDIAGRAM`, `APP_ORIGIN_LIVEDOCUMENTS`, `APP_ORIGIN_LIVEHUDDLE`, `APP_ORIGIN_LIVEPLANNER`, `DRIVE_KEY_INDEX`, `ENVIRONMENT`, `GRANT_SIGNING_KEY`, `INDEX_AUDIENCES`, `INDEX_ENABLED`, `INDEX_KEY_DRIVE`, `INDEX_KEY_LIVEDESIGN`, `INDEX_KEY_LIVEDIAGRAM`, `INDEX_KEY_LIVEDOCUMENTS`, `INDEX_KEY_LIVEHUDDLE`, `INDEX_KEY_LIVEPLANNER`, `MERGE_KEY`.

## Data and persistence

One D1 database (`INDEX_DB`). Each table's indexes, and what writes and reads it, are in the feature file that owns
it: items, folders, opens and use days in [items.md](items.md); links, passwords and Shared with me in
[sharing.md](sharing.md); the collab tables in [inbox.md](inbox.md); the event log in [events.md](events.md);
tombstones, purges and notices in [trash.md](trash.md); placement defaults in [default-folders.md](default-folders.md);
person merges and aliases in [guest-merge.md](guest-merge.md); pins and Home layouts in [items.md](items.md); `drive_people` above. Foreign keys to `items` cascade, so a purged
item takes every row about it.

Migrations, in order:

- `0001_index.sql`
- `0002_person_app_notices.sql`
- `0003_person_app_merges.sql`
- `0004_form_codes.sql`
- `0005_drive_people.sql`
- `0006_person_app_merges_legacy.sql`
- `0007_use_days_opens.sql`
- `0008_webhooks.sql`
- `0009_items_livehuddle.sql`
- `0010_connections.sql`
- `0011_team_audit.sql`
- `0012_webhook_app_events.sql`
- `0013_livediagram_mode_defaults.sql`
- `0014_document_webhooks.sql`
- `0015_archived.sql`
- `0016_items_new.sql`
- `0017_events.sql`
- `0018_calendar_feeds.sql`
- `0019_approvals.sql`
- `0020_thread_mentioned_by.sql`
- `0021_person_aliases.sql`
- `0022_access_requests.sql`
- `0023_drop_favourites.sql` (drops the unread `favourites` table, Work Tracker 1199)
- `0024_person_notice_guests.sql` (a closed account's merged guests, for its notices, Work Tracker 1241)
- `0025_assistant_notices.sql` (a revoked AI tool's notices to the apps, Work Tracker 1294)
- `0026_items_liveknowledge.sql`
- `0027_collab_suggestions.sql` (a tab's suggested edits for the Inbox, Work Tracker 1362)
- `0028_item_updates.sql` (updates on watched pages for the Inbox, Work Tracker 1340)
- `0029_automation_steps.sql`
- `0030_plan_sends.sql`
- `0031_item_calls.sql`
- `0032_diagram_sends.sql`
- `0033_item_calls_spaces.sql`
- `0034_knowledge_sends.sql`
- `0035_linked_tabs.sql`
- `0036_item_calls_made.sql`
- `0037_inbox_ai_reads.sql`
- `0038_action_due.sql`
- `0039_home_dashboard.sql` (Home's pins and layout; only adds tables)

| Table                  | Columns                                                                                                                                                                                                                                                                 | Created in                                       |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| `assistant_notices`    | `person_id`, `client`, `app`, `item_id`, `created_at`, `attempts`, `last_attempt_at`                                                                                                                                                                                    | `0025_assistant_notices.sql`                     |
| `calendar_feeds`       | `person_id`, `app`, `token_hash` (UNIQUE `calendar_feeds_token`), `created_at`                                                                                                                                                                                          | `0018_calendar_feeds.sql`                        |
| `collab_actions`       | `app`, `item_id`, `tab_id`, `tab_name`, `element_id`, `action_id`, `element_label`, `name`, `description`, `status`, `assignee_id`, `assignee_name`, `assigner_id`, `assigner_name`, `team_id`, `card`, `created_at`, `updated_at`, `due` (0038)                        | `0001_index.sql`, `0038_action_due.sql`          |
| `collab_form_reads`    | `person_id`, `item_id`, `tab_id`, `seen`                                                                                                                                                                                                                                | `0001_index.sql`                                 |
| `collab_forms`         | `app`, `item_id`, `tab_id`, `heading`, `board_tab_id`, `responses`, `latest_at`, `code (0004)`                                                                                                                                                                          | `0001_index.sql`                                 |
| `collab_suggestions`   | `app`, `item_id`, `tab_id`, `tab_name`, `suggestion_id`, `owner_id`, `agent`, `reason`, `kind`, `before_text`, `after_text`, `created_at`                                                                                                                               | `0027_collab_suggestions.sql`                    |
| `collab_thread_people` | `app`, `item_id`, `tab_id`, `element_id`, `person_id`                                                                                                                                                                                                                   | `0001_index.sql`                                 |
| `collab_threads`       | `app`, `item_id`, `tab_id`, `tab_name`, `element_id`, `element_label`, `resolved`, `comment_count`, `participant_ids`, `mentioned_ids`, `latest_text`, `latest_author_name`, `latest_author_color`, `card`, `first_at`, `latest_at`; `latest_author_id`, `mentioned_by` | `0001_index.sql`, `0020_thread_mentioned_by.sql` |
| `drive_people`         | `person_id`, `since`                                                                                                                                                                                                                                                    | `0005_drive_people.sql`                          |
| `events`               | `id`, `app`, `item_id`, `actor_id`, `actor_name`, `type`, `title`, `detail`, `occurred_at`                                                                                                                                                                              | `0017_events.sql` (from 0001)                    |
| `folders`              | `id`, `name`, `parent_id`, `owner_id`, `team_id`, `scope`, `created_at`, `updated_at`                                                                                                                                                                                   | `0001_index.sql`                                 |
| `home_layouts`         | `person_id`, `layout`, `updated_at` (0039)                                                                                                                                                                                                                              | `0039_home_dashboard.sql`                        |
| `items`                | `id`, `app`, `kind`, `owner_id`, `team_id`, `scope`, `folder_id`, `title`, `source`, `intent`, `summary`, `created_at`, `updated_at`, `trashed_at`, `trash_reason`, `empty_swept_for`                                                                                   | `0001_index.sql`                                 |
| `opens`                | `person_id`, `item_id`, `last_opened_at`, `hidden`                                                                                                                                                                                                                      | `0001_index.sql`                                 |
| `person_aliases`       | `guest_id`, `person_id`, `merged_at`                                                                                                                                                                                                                                    | `0021_person_aliases.sql`                        |
| `person_app_merges`    | `guest_id`, `user_id`, `app`, `created_at`, `attempts`, `last_attempt_at`, `legacy (0006)`                                                                                                                                                                              | `0003_person_app_merges.sql`                     |
| `person_app_notices`   | `person_id`, `app`, `item_id`, `created_at`, `attempts`, `last_attempt_at`                                                                                                                                                                                              | `0002_person_app_notices.sql`                    |
| `person_notice_guests` | `person_id`, `guest_id`                                                                                                                                                                                                                                                 | `0024_person_notice_guests.sql`                  |
| `person_purges`        | `person_id`, `team_ids`, `requested_at`, `finished_at`, `runs`                                                                                                                                                                                                          | `0001_index.sql`                                 |
| `placement_defaults`   | `person_id`, `default_key`, `folder_id`, `updated_at`                                                                                                                                                                                                                   | `0001_index.sql`                                 |
| `pins`                 | `person_id`, `item_id`, `position`, `pinned_at` (0039)                                                                                                                                                                                                                  | `0039_home_dashboard.sql`                        |
| `purge_tombstones`     | `item_id`, `app`, `created_at`, `attempts`, `last_attempt_at`, `last_error`                                                                                                                                                                                             | `0001_index.sql`                                 |
| `share_links`          | `code`, `item_id`, `level`, `tab_id`, `expiry`, `expires_at`, `created_at`, `public`                                                                                                                                                                                    | `0001_index.sql`                                 |
| `share_passwords`      | `item_id`, `hash`, `updated_at`                                                                                                                                                                                                                                         | `0001_index.sql`                                 |
| `shared_with`          | `person_id`, `item_id`, `share_code`, `last_seen`                                                                                                                                                                                                                       | `0001_index.sql`                                 |
| `use_days`             | `person_id`, `item_id`, `day`                                                                                                                                                                                                                                           | `0001_index.sql`                                 |

## Constants and configuration: named constants

| Constant                        | Value                                                                                  | File                                  |
| ------------------------------- | -------------------------------------------------------------------------------------- | ------------------------------------- |
| `ANONYMISED_PERSON`             | `'deleted'`                                                                            | `constants.ts` (index-client)         |
| `CHUNK`                         | `500`                                                                                  | `account-purge.ts`                    |
| `LINGER_MS`                     | `2 * 60 * 60 * 1000`                                                                   | `account-purge.ts`                    |
| `FREQUENT_CRON`                 | `'*/15 * * * *'`                                                                       | `account-purge.ts`                    |
| `TOMBSTONES_PER_FREQUENT_RUN`   | `300`                                                                                  | `account-purge.ts`                    |
| `TOMBSTONE_RETRY_AFTER_MS`      | `60 * 60 * 1000`                                                                       | `account-purge.ts`                    |
| `CALL_BUDGET`                   | `{ ms: 5_000, calls: 300 }`                                                            | `account-purge.ts`                    |
| `CRON_BUDGET`                   | `{ ms: 30_000, calls: 300 }`                                                           | `account-purge.ts`                    |
| `DRIVE_DELEGATE`                | `'drive'`                                                                              | `auth.ts`                             |
| `SHARE_CODE_LENGTH`             | `14`                                                                                   | `codec.ts`                            |
| `D1_COMPOUND_MAX`               | `5`                                                                                    | `packages/api-kit/src/d1-compound.ts` |
| `API_PATH`                      | `INDEX_API_PATH`                                                                       | `config.ts`                           |
| `MAX_BODY_BYTES`                | `512 * 1024`                                                                           | `config.ts`                           |
| `ID_MAX`                        | `128`                                                                                  | `config.ts`                           |
| `INTENT_MAX`                    | `100`                                                                                  | `config.ts`                           |
| `DEFAULT_KEY_MAX`               | `100`                                                                                  | `config.ts`                           |
| `JWKS_MAX_AGE_S`                | `300`                                                                                  | `config.ts`                           |
| `SWEEP_ITEMS_MAX`               | `500`                                                                                  | `config.ts`                           |
| `TOMBSTONES_PER_RUN`            | `200`                                                                                  | `config.ts`                           |
| `EMPTY_SWEEP_MAX`               | `1000`                                                                                 | `config.ts`                           |
| `PURGE_NOW_MAX`                 | `25`                                                                                   | `config.ts`                           |
| `APP_CALL_CONCURRENCY`          | `6`                                                                                    | `config.ts`                           |
| `APP_CALL_TIMEOUT_MS`           | `10_000`                                                                               | `config.ts`                           |
| `HANDOFF_MAX_BYTES`             | `32 * 1024 * 1024`                                                                     | `config.ts`                           |
| `HANDOFF_APP_TIMEOUT_MS`        | `30_000`                                                                               | `config.ts`                           |
| `INBOX_LIMIT_DEFAULT`           | `100`                                                                                  | `config.ts`                           |
| `OPEN_MEMORY_MAX`               | `5_000`                                                                                | `config.ts`                           |
| `PASSWORD_MEMORY_MAX`           | `1_000`                                                                                | `config.ts`                           |
| `SHARE_GUESS_RETRY_AFTER_S`     | `60`                                                                                   | `config.ts`                           |
| `SHARE_PASSWORD_ITERATIONS`     | `100_000`                                                                              | `password-hash.ts`                    |
| `PERSON_ITEMS_PER_CALL`         | `100`                                                                                  | `person-notices.ts`                   |
| `NOTICE_RETRY_AFTER_MS`         | `60 * 60 * 1000`                                                                       | `notice-queue.ts`                     |
| `NOTICE_GIVE_UP_MS`             | `7 * 24 * 60 * 60 * 1000`                                                              | `notice-queue.ts`                     |
| `ITEM_COLUMNS`                  | `'i.id, i.app, i.kind, i.owner_id, i.team_id, i.scope, i.fold…`                        | `rows.ts`                             |
| `LIVE_LINK`                     | `(alias: string) =>`                                                                   | `rows.ts`                             |
| `FUTURE_SLACK_MS`               | `5 * 60 * 1000`                                                                        | `events.ts`                           |
| `EVENT_SWEEP_CHUNK`             | `500`                                                                                  | `events.ts`                           |
| `EVENT_SWEEP_ROUNDS`            | `40`                                                                                   | `events.ts`                           |
| `TEAM_AUDIT_SWEEP_CHUNK`        | `500`                                                                                  | `team-audit.ts`                       |
| `TEAM_AUDIT_SWEEP_ROUNDS`       | `200`                                                                                  | `team-audit.ts`                       |
| `TEAM_AUDIT_SWEEP_MS`           | `60_000`                                                                               | `team-audit.ts`                       |
| `WORKBENCH_CLOSE_MAX_ITEMS`     | `500`                                                                                  | `workbench-close.ts`                  |
| `WORKBENCH_CLOSE_CONCURRENCY`   | `10`                                                                                   | `workbench-close.ts`                  |
| `GUEST_TOKEN_REFRESH_BEFORE_MS` | `15 * 24 * 3600 * 1000`                                                                | `guest-token.ts`                      |
| `GUEST_HANDOFF_BACKOFF_MS`      | `5 * 60_000`                                                                           | `guest-token.ts`                      |
| `GRANT_RENEW_BEFORE_MS`         | `60_000`                                                                               | `item-grants.ts`                      |
| `GRANT_REFUSAL_MEMORY_MS`       | `30_000`                                                                               | `item-grants.ts`                      |
| `GRANT_RETRY_MS`                | `15_000`                                                                               | `item-grants.ts`                      |
| `GRANTS_HELD_MAX`               | `32`                                                                                   | `item-grants.ts`                      |
| `APPS`                          | `['livediagram', 'liveplanner', 'livedocuments', 'livedesign', 'livehuddle'] as const` | `constants.ts`                        |
| `KINDS`                         | `['canvas', 'plan', 'document', 'design'] as const`                                    | `constants.ts`                        |
| `APP_KINDS`                     | `(object or list, see file)`                                                           | `constants.ts`                        |
| `LEVELS`                        | `['view', 'participate', 'edit'] as const`                                             | `constants.ts`                        |
| `FOLDER_PREVIEW_IDS_MAX`        | `60`                                                                                   | `constants.ts`                        |
| `FOLDER_PREVIEW_ITEMS`          | `4`                                                                                    | `constants.ts`                        |
| `FOLDER_PREVIEW_COUNT_CAP`      | `1000`                                                                                 | `constants.ts`                        |
| `INDEX_API_PATH`                | `'/api/index'`                                                                         | `constants.ts`                        |
| `INDEX_API_URL`                 | `https://www.liveworkspace.app${INDEX_API_PATH}`                                       | `constants.ts`                        |
| `INDEX_APP_HEADER`              | `'X-Index-App'`                                                                        | `constants.ts`                        |
| `INDEX_PERSON_HEADER`           | `'X-Index-Person'`                                                                     | `constants.ts`                        |
| `INDEX_TEAMS_HEADER`            | `'X-Index-Teams'`                                                                      | `constants.ts`                        |
| `DELEGATED_TEAMS_MAX`           | `50`                                                                                   | `constants.ts`                        |
| `ITEM_GRANT_HEADER`             | `'X-Index-Grant'`                                                                      | `constants.ts`                        |
| `SHARE_CODE_HEADER`             | `'X-Share-Code'`                                                                       | `constants.ts`                        |
| `SHARE_PASSWORD_HEADER`         | `'X-Share-Password'`                                                                   | `constants.ts`                        |
| `GRANT_LIFETIME_S`              | `600`                                                                                  | `constants.ts`                        |
| `GRANT_RENEW_BEFORE_S`          | `60`                                                                                   | `constants.ts`                        |
| `GRANT_ALG`                     | `'ES256'`                                                                              | `constants.ts`                        |
| `GRANT_ISSUER`                  | `INDEX_API_URL`                                                                        | `constants.ts`                        |
| `GRANT_JWKS_URL`                | `${INDEX_API_URL}/jwks`                                                                | `constants.ts`                        |
| `LIST_LIMIT_DEFAULT`            | `50`                                                                                   | `constants.ts`                        |
| `LIST_LIMIT_MAX`                | `200`                                                                                  | `constants.ts`                        |
| `SUMMARY_MAX_BYTES`             | `2048`                                                                                 | `constants.ts`                        |
| `COLLAB_MAX_THREADS`            | `500`                                                                                  | `constants.ts`                        |
| `COLLAB_MAX_ACTIONS`            | `500`                                                                                  | `constants.ts`                        |
| `COLLAB_CARDS_TAB`              | `'~cards'`                                                                             | `constants.ts`                        |
| `TITLE_MAX`                     | `500` (what is read of a title before it is cut to the 60-character name cap)          | `constants.ts`                        |
| `FOLDER_NAME_MAX`               | `500`                                                                                  | `constants.ts`                        |
| `SHARE_PASSWORD_MAX`            | `256`                                                                                  | `constants.ts`                        |
| `SHARE_PASSWORD_MIN`            | `6`                                                                                    | `constants.ts`                        |
| `SHARE_LINKS_PER_ITEM`          | `100`                                                                                  | `constants.ts`                        |
| `SEARCH_MAX`                    | `200`                                                                                  | `constants.ts`                        |
| `SEARCH_WORDS_MAX`              | `16`                                                                                   | `constants.ts`                        |
| `FILTER_VALUES_MAX`             | `8`                                                                                    | `constants.ts`                        |
| `INTENT_WORD`                   | `/^[a-z0-9-]{1,32}$/`                                                                  | `constants.ts`                        |
| `ITEM_OWNERS`                   | `['me', 'others'] as const`                                                            | `constants.ts`                        |
| `TRASH_RETENTION_MS`            | `30 * 24 * 60 * 60 * 1000`                                                             | `constants.ts`                        |
| `EMPTY_ITEM_STALE_MS`           | `30 * 24 * 60 * 60 * 1000`                                                             | `constants.ts`                        |
| `OPEN_DEBOUNCE_MS`              | `60 * 1000`                                                                            | `constants.ts`                        |
| `USE_WINDOW_DAYS`               | `90`                                                                                   | `constants.ts`                        |
| `MOST_USED_MAX`                 | `12`                                                                                   | `constants.ts`                        |
| `ITEM_EVENT_TYPES`              | `(object or list, see file)`                                                           | `constants.ts`                        |
| `ACCOUNT_EVENT_TYPES`           | `(object or list, see file)`                                                           | `constants.ts`                        |
| `EVENT_TYPES`                   | `(object or list, see file)`                                                           | `constants.ts`                        |
| `APP_EVENT_TYPES`               | `['edited'] as const`                                                                  | `constants.ts`                        |
| `ITEM_AGENT_VIAS`               | `['mcp', 'cli', 'api'] as const`                                                       | `constants.ts`                        |
| `ITEM_AGENT_NAME_MAX`           | `80`                                                                                   | `constants.ts`                        |
| `PLATFORM_APP`                  | `'liveworkspace' as const`                                                             | `constants.ts`                        |
| `EVENT_RETENTION_MS`            | `30 * 24 * 60 * 60 * 1000`                                                             | `constants.ts`                        |
| `COLLAB_EVENTS_MAX`             | `100`                                                                                  | `constants.ts`                        |
| `HISTORY_PAGE`                  | `30`                                                                                   | `constants.ts`                        |
| `HISTORY_LIMIT_MAX`             | `100`                                                                                  | `constants.ts`                        |
| `APP_EVENTS_MAX`                | `100`                                                                                  | `constants.ts`                        |
| `SHARE_LINK_EXPIRIES`           | `['never', 'week', 'month', 'sixMonths'] as const`                                     | `constants.ts`                        |
| `SHARE_LINK_EXPIRY_MS`          | `(object or list, see file)`                                                           | `constants.ts`                        |
| `DEFAULT_LINK_LEVEL`            | `'edit'`                                                                               | `constants.ts`                        |
| `ITEM_SOURCES`                  | `['person', 'ai', 'import', 'template'] as const`                                      | `constants.ts`                        |
| `ITEM_VIEWS`                    | `(object or list, see file)`                                                           | `constants.ts`                        |
| `INDEX_ERRORS`                  | `(object or list, see file)`                                                           | `constants.ts`                        |
| `OWNED_COUNT_MAX`               | `1000`                                                                                 | `notices.ts`                          |
| `ANONYMISED_PERSON`             | `'deleted'`                                                                            | `constants.ts` (index-client)         |
| `ANONYMISED_NAME`               | `'Deleted account'`                                                                    | `anonymise.ts`                        |
| `FORM_PLACE_TTL_MS`             | `60_000`                                                                               | `forms.ts`                            |
| `FORM_PLACE_CACHE_MAX`          | `1_000`                                                                                | `forms.ts`                            |
| `IMAGE_GRANT_SCHEMA`            | `(object or list, see file)`                                                           | `image-grants.ts`                     |
| `JOINED_TELEMETRY_TYPE`         | `(object or list, see file)`                                                           | `internal.ts`                         |
| `EXPORT_FORMATS`                | `['svg', 'file'] as const`                                                             | `internal.ts`                         |
| `IMPORT_MAX_BYTES`              | `32 * 1024 * 1024`                                                                     | `internal.ts`                         |
| `IMPORT_NAME_MAX`               | `1000`                                                                                 | `internal.ts`                         |
| `PERSON_ITEMS_MAX`              | `100`                                                                                  | `internal.ts`                         |
| `MIGRATION_MAX_BYTES`           | `IMPORT_MAX_BYTES`                                                                     | `internal.ts`                         |
| `LIST_PAGES`                    | `5`                                                                                    | `lists.ts`                            |
| `NOTIFY_QUOTA_KIND`             | `'notify-email'`                                                                       | `notify-claims.ts`                    |
| `FLUSH_IDLE_MS`                 | `2_000`                                                                                | `outbox.ts`                           |
| `FLUSH_MIN_GAP_MS`              | `60_000`                                                                               | `outbox.ts`                           |
| `FLUSH_RETRY_MS`                | `60_000`                                                                               | `outbox.ts`                           |
| `DRAIN_TABS`                    | `50`                                                                                   | `outbox.ts`                           |
| `PUSH_CONCURRENCY`              | `6`                                                                                    | `outbox.ts`                           |
| `OUTBOX_MAX_ATTEMPTS`           | `12`                                                                                   | `outbox.ts`                           |
| `RETRY_MAX_MS`                  | `60 * 60_000`                                                                          | `outbox.ts`                           |
| `PARKED_RETRY_MS`               | `24 * 60 * 60_000`                                                                     | `outbox.ts`                           |
| `PARKED_KEEP_MS`                | `30 * 24 * 60 * 60_000`                                                                | `outbox-parked.ts`                    |
| `PARKED_KEEP_MAX`               | `500`                                                                                  | `outbox-parked.ts`                    |
| `FINAL_STATUSES`                | `new Set([400, 403, 413, 422])`                                                        | `outbox.ts`                           |
| `ROOM_PURGE_TIMEOUT_MS`         | `3_000`                                                                                | `purge.ts`                            |
| `ROOM_PURGE_CONCURRENCY`        | `10`                                                                                   | `purge.ts`                            |
| `BULK_PURGE_MAX`                | `100`                                                                                  | `purge.ts`                            |
| `ROOM_GRANT_MAX_LENGTH`         | `8192`                                                                                 | `room-ticket.ts`                      |
| `GRANT_CACHE_MAX`               | `1000`                                                                                 | `service.ts`                          |
| `MAX_TAB_HOLDERS`               | `20`                                                                                   | `tab-shares.ts`                       |
| `DRAIN_SHARES`                  | `50`                                                                                   | `tab-shares.ts`                       |
| `SCOPE_CACHE_MS`                | `60_000`                                                                               | `tab-share-scopes.ts`                 |
| `SCOPE_CACHE_MAX`               | `1000`                                                                                 | `tab-share-scopes.ts`                 |
| `ITEM_SCOPES_MAX`               | `100`                                                                                  | `index-client` `constants.ts`         |
| `ITEM_TABS_SEGMENT`             | `'tabs'`                                                                               | `tabs.ts`                             |
| `MISS_RECHECK_MS`               | `2_000`                                                                                | `teams.ts`                            |
| `FRESH_TEAMS_MS`                | `30_000`                                                                               | `teams.ts`                            |
| `TEAM_NAME_MAX`                 | `80`                                                                                   | `teams.ts`                            |
| `TEAM_ORGANISATION_MAX`         | `80`                                                                                   | `teams.ts`                            |

## Testing

The Worker's suites run against an in-memory SQLite that refuses what D1 refuses (`compound.test.ts`). Each
feature file names the suites that pin it; these pin the Worker as a whole.

`corepack pnpm --filter @liveworkspace/index-service test:coverage` runs the suites with v8 coverage over `src/` and
fails below the floor in `liveworkspace/apps/index/vitest.config.ts` (a little under what the Worker measures: 94
statements, 91 branches, 96 functions, 97 lines), then the speed budgets. CI runs it for the workspace. Raise the floor as gaps close, never lower it:

| Test                                                   | Pins                                                                                                                                                            |
| ------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `liveworkspace/apps/index/src/delegate.test.ts` (5)    | an app acting for a person: its own items only, refused without the key or for a guest                                                                          |
| `liveworkspace/apps/index/src/drive.test.ts` (11)      | the Drive mirror's reach, the `drive_mirrored` flag, the change signal                                                                                          |
| `liveworkspace/apps/index/src/fresh-teams.test.ts` (2) | a team made or joined since the token was minted                                                                                                                |
| `liveworkspace/apps/index/src/workbench.test.ts` (5)   | accounts acting for a workbench token's account; `POST /internal/workbench-close`                                                                               |
| `liveworkspace/apps/index/src/http.test.ts` (3)        | `readObject`: oversized, cut off, not an object                                                                                                                 |
| `liveworkspace/apps/index/src/codec.test.ts` (5)       | `isId`, `isPartId`, ids on the wire                                                                                                                             |
| `liveworkspace/apps/index/src/compound.test.ts` (2)    | the test database refuses what D1 refuses, and runs a nested union of any length (`unionAll` itself: `packages/api-kit/src/d1-compound.test.ts`)                |
| `liveworkspace/apps/index/src/app.test.ts` (15)        | app pushes, the Inbox, the guest merge, the daily purge, the empty clean-up, merges told to apps                                                                |
| `packages/index-client/src/*.test.ts`                  | the client's routes and errors, the constants, grant verification, browser guest tokens, held grants, token teams                                               |
| `packages/index-app/src/*.test.ts`                     | each app's side: doors, outbox, grants on requests, room tickets, teams, purges, tabs, tab shares, forms, notifier, migration door, import, export, timing-safe |

## Defaults ledger

- `IDX1`: the spec names no isolate memory for opens or checked passwords; the code bounds them at 5,000 and 1,000
  keys, oldest out first.
- `IDX2`: the spec leaves the cron minutes open; the daily run is `23 4 * * *` and the frequent one `*/15 * * * *`.
- `IDX3`: a cron step that throws is logged and the run goes on to the next step.
