# The index

The index is the One Explorer's service: one Worker at **liveworkspace.app/api/index**, with its own D1
database, holding where every Canvas, Plan, Document and Design is and who can reach it. It keeps
everything about an item except its content: title, owner, team, folder, Trash
state, opens and use days, share links and passwords, Shared with me, placement defaults, what the Inbox
needs about comments and actions, a short-lived event log (each item's History, the team audit log), and each
item's connections, the addresses its Automations send through ([webhooks.md](webhooks.md)). The content stays in each item's Durable Object in its app.

The plan is [one-explorer.md](one-explorer.md). The calls, types and tokens are
[one-explorer-contracts.md](one-explorer-contracts.md), and `@liveworkspace/index-client`
(`packages/index-client`) holds them as code: the types, a client for browsers and apps' servers, and
`createGrantVerifier` for apps.

```
apps/index/src/index.ts       routing, and the crons (daily, and every 15 minutes)
apps/index/src/auth.ts        people (access and guest tokens), link visitors, app keys, the merge key
apps/index/src/access.ts      the access rule: a personal item's owner, a joined team member, or a live link (+ password)
apps/index/src/grants.ts      ES256 grants and the public keys at /jwks
apps/index/src/lists.ts       the Explorer's lists, one indexed and keyset-paged query each
apps/index/src/items.ts       items: make, read, rename, move, Trash, copy, open, grant
apps/index/src/sharing.ts     share links, passwords, what a link opens, Shared with me
apps/index/src/personal.ts    Hide from Recent, placement defaults (folders.ts: folders)
apps/index/src/app-routes.ts  what an item pushes: its summary, each tab's comments and actions, its edits
apps/index/src/inbox.ts       the Inbox query
apps/index/src/events.ts      the event log: recording events, an item's History, the daily sweep
apps/index/src/purge.ts       purging, tombstones and the daily sweep
apps/index/src/merge.ts       a guest becoming an account (and the migration's legacy guest merge)
apps/index/src/migration-handoff.ts  the migration's handoff of a browser's Local only parts to another app
apps/index/src/account-purge.ts  a closed account's purge, and the 15-minute cron
apps/index/src/drive.ts       the Google Drive mirror's flag and change signal
apps/index/src/sheet-sources.ts  a chart's range read on the person's own access, and the sheet change signal
apps/index/src/webhooks/      connections (once webhooks): the routes, the outbox, the dispatcher (a Durable Object) and the messages
```

## Who calls it

- **A browser**, through its own app's router (`/api/index/*` on the app's origin is forwarded here), with
  an accounts access token or a guest token as `Authorization: Bearer`. Both are checked offline against
  accounts' keys (`${ACCOUNTS_URL}/api/auth/jwks`), and the token's `aud` must be one of
  `INDEX_AUDIENCES`. The keys come through the `ACCOUNTS` service binding, not the public route: a Worker's
  fetch to another Worker's route on its own zone is fragile (on 2026-11-13 those fetches stalled for 5 s
  each and every signed-in Explorer call waited 10 s, then failed). Without the binding, or when it throws (a
  local run without accounts), the public route is the fallback. `GET /jwks` is answered before any token is
  read, so it never waits on accounts. Team membership is the token's `teams` claim; the index keeps no copy of teams.
- **A link visitor**, with `X-Share-Code` (and `X-Share-Password` when the item has one), with or without
  a token.
- **An app's server acting for an account** it checked itself (an API token's), with its key, `X-Index-App`,
  `X-Index-Person` and `X-Index-Teams`: that account on the person routes, for the app's own items only
  (`auth.ts` `delegatedPersonOf`, `delegate.test.ts`).
- **An app's server**, with `Authorization: Bearer <INDEX_KEY>` and `X-Index-App: <app>`, to push an
  item's summary and its comments and actions. The index calls the app back with the same key, at
  `${APP_ORIGIN_<APP>}/api/internal/items/:id` (purge), `…/copy-to/:to` (copy) and `…/revoke`. The same doors take
  `…/export` (an item's drawing), on that key or the app's media key, for the previews ([previews.md](../006-media/previews.md)).
  For the one-time move from the old livediagram.app ([docs/migration.md](../../../../docs/migration.md)) each app also serves
  `PUT …/:id/migration` (one item's part, a `MigrationRoomPayload`, written in one transaction and answered
  `{ written, edited, meta }`), on that key or the move's own `MIGRATION_KEY`, and its people merge
  (`POST /api/internal/people/:guest/merge`) takes `{ into, legacy: true }` with a guest as `into`, for an old guest
  coming back; without `legacy` the target must be an account.
- **livediagram's api, for the migration**, with its key: `POST /api/index/app/migration/handoff` makes an item in
  another app for the person `X-Index-Person` names (a guest allowed on this route alone) and calls that app's
  `${APP_ORIGIN_<APP>}/api/internal/items/:id/migration` with the app's key
  ([one-explorer-contracts.md](one-explorer-contracts.md#the-migrations-handoff)).
- **A sheet source's app** (liveplanner), with its key, at `POST /app/items/:id/sheet-changed`, and the index calls it
  back at `…/sheets` and `…/sheet-range` through `@liveworkspace/app-doors` for a person's range read, and calls a
  reader app (livedocuments, livediagram, livedesign) at `…/source-changed` ([sheet-sources.md](sheet-sources.md)).
- **The media service's previews**, reading an item as the person asking (`GET /items/:id`, side-effect free) or a
  link anonymously (`GET /share/:code`), through its service binding: the index's answer is who may see a preview
  ([previews.md](../006-media/previews.md)).
- **Accounts**, with `MERGE_KEY`, at `POST /api/index/internal/merge` (a guest signing in, or with `legacy: true`
  a returning guest of the old livediagram.app claimed into a guest or an account,
  [one-explorer-contracts.md](one-explorer-contracts.md#guests)) and
  `POST /api/index/internal/purge-person` (an account closing). For workbenches ([workbench.md](../011-workbench/workbench.md))
  accounts also acts for an account it checked itself, as an app's server does, with `MERGE_KEY` in place of the
  app's key beside `X-Index-App`, `X-Index-Person` and `X-Index-Teams` (that app's items only), and asks
  `POST /api/index/internal/workbench-close` `{ app, pairingId, itemIds }` (up to 500) to close a pairing's sessions:
  the index calls `${APP_ORIGIN_<APP>}/api/internal/items/:id/workbench-close` `{ pairingId }` for each, ten at a
  time, with the app's key, and answers `{ closed, unreached }`.
- **The Google Drive mirror's service** ([drive.md](../005-drive/drive.md) "Contracts > The index"), with `INDEX_KEY_DRIVE`:
  - acting for an account with `X-Index-App: drive` and `X-Index-Person`, on the person routes `items`, `trash` and
    `folders` only (anything else, `/shared` and an item's `share` routes included, answers `404`). It reaches
    that person's **personal** items, in every app: lists aren't forced to one app (an `app` or `apps` filter it
    sends still applies), every list view is narrowed to their personal scope (a `team` filter is refused as for
    anyone outside the team, `view=shared` is empty, `any` is refused), and an item that is a team's or someone
    else's, shared with them or not, answers `404` to read and write. Folders are their own tree. `X-Index-Teams`
    and `X-Share-Code` are ignored; a guest id answers `403`, a wrong key `401` (`auth.ts`, `access.ts`,
    `drive.test.ts`);
  - setting the person's `drive_mirrored` flag (`drive_people`): `PUT` / `DELETE /app/people/:id/drive` (`204`),
    `GET` → `{ mirrored }`. Only its key opens these, and its key opens no other `/app` route. Purging a person
    clears it.

  The index calls it back: after any request that changed a flagged person's personal item or folder (made,
  renamed, moved between folders or into or out of a team, trashed, restored, copied, purged, the Trash emptied,
  a folder made, renamed, moved or deleted, a guest's work merged in, or a summary push that raised `updatedAt`),
  and after the daily sweep for the personal items it trashed or purged, it sends `POST /app/changes`
  `{ personId, at }` with `DRIVE_KEY_INDEX` through its `DRIVE` service binding, once per person per request,
  after the response (`waitUntil`). The request collects the people it touched; one read of `drive_people` by
  primary key picks the flagged ones. A failed call is logged (`index: drive-signal failed`) and dropped. Without
  the binding nothing is read or sent.

- **The media service** ([media.md](../006-media/media.md#team-galleries)), with `INDEX_KEY_MEDIA`, on `POST
/internal/item-teams { items: [{ app, id }] }` alone (at most 100): `{ items: [{ app, id, team }] }` for the items
  the index holds, in the Trash or not, `team` null for a person's own. Its one-off move of pictures from before team
  galleries asks it; nothing else is read or written.

- **The data export's service** ([data-export.md](../003-accounts/data-export.md#the-index)), with `INDEX_KEY_EXPORT`,
  acting for an account with `X-Index-App: export` and `X-Index-Person`, on `GET /items` alone (anything else answers
  `404`). Its lists are every app's (an `app` filter it sends still applies) and narrowed to one scope: the person's
  personal items, or the one team `X-Index-Teams` names (accounts checked the person is its admin before the export
  started; the index does not ask again); a `team` filter, `view=shared` and `any` play no part. A guest id answers
  `403`, a wrong key `401`, and more than one team `401` (`auth.ts`, `export-delegate.test.ts`).

## Decisions the contract left open

- The `team` list filter takes a team id or `personal`; without it, a list holds the person's own items
  and every joined team's. Lists sort by `updatedAt` (Recent by last opened, Shared with me by when it was
  last opened through its link).
- `POST /folders` takes an optional client-made `id`, as the apps' Explorers mint them; 409 `folder_exists` is that id taken. `GET /folders` is paged like every list.
- A team item answers to its maker only while they are in the team (`rows.ts` `directAccess`, and every list's and
  the Inbox's reach clause): removed or gone, they lose it like any former member, and the team keeps it.
- Moving an item out of a team makes it the mover's own. Moving it into or out of a team drops its folder
  (the folder belonged to the old scope).
- `DELETE /items/:id?reason=empty` trashes with `trashReason: 'empty'`. The index's own daily empty clean-up
  (purge.ts `sweepEmpty`, one-explorer-contracts.md "The empty clean-up") moves every app's empty items, from
  the summary's `hasContent`, so no app runs a sweep of its own.
- A link editor may rename an item but not move, share, trash or purge it. A copy needs a person to own
  it; a copy through a link lands in the person's root, and the app is told the link's tab so a
  tab-scoped link copies only that tab.
- A person who reaches an item only through a link they opened before (Shared with me) still needs the
  item's password when it has one. Setting or changing the password deletes the item's Shared with me rows and tells the app to
  reload every link's sessions (`revoke` with `reason: "rescoped"`), so earlier visitors enter it again; saving the
  same one again (checked against the stored hash) or removing it does neither.
- A share password is at least 6 characters (`SHARE_PASSWORD_MIN`, after trimming): a shorter new one is 400
  `password_too_short`, while one set before the rule keeps working. A password this isolate hasn't already found right
  is a guess (`share-guesses.ts`). It counts against the visitor's network (10 a minute) before it is checked; over
  that the answer is 429 `rate_limited` with `Retry-After: 60` and nothing is derived, so one network can't make the
  index spend more than 10 PBKDF2 derivations a minute. Then it is checked. The right password opens the item whatever
  anyone else is trying, so a stranger hammering a link can't lock its real visitors out; a wrong one counts against the
  item from any network (30 a minute) and, over that, is 429 rather than 403 `password_invalid`. The network is the
  address an app's router names (`X-Liveworkspace-Client-IP`, kept apart as `via:`) when the router proves it sent it
  (`WORKSPACE_PROXY_SECRET`), else the connection's (api-kit's `clientRateKey`). An app's server asking for a visitor (a
  `CF-Worker` subrequest, from Cloudflare's shared address) names no network: its guess counts against the item before
  it is checked, that being its only bound, and over it is 429 even for the right password. A visit with no password,
  or one already checked in this isolate (a visitor's grant renewals), spends nothing.
- Emptying the Trash purges up to 1,000 items per call; the rest wait for another call or the daily run.

## Secrets and settings

| Name                          | What                                                                                                                                                                    |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `INDEX_KEY_<APP>`             | secret, per app (`LIVEDIAGRAM`, `LIVEPLANNER`, `LIVEDOCUMENTS`, `LIVEDESIGN`); the app's `INDEX_KEY`                                                                    |
| `GRANT_SIGNING_KEY`           | secret: the private ES256 JWK, with its `kid`. Development makes one per isolate if unset                                                                               |
| `MERGE_KEY`                   | secret: accounts' `INDEX_MERGE_KEY`                                                                                                                                     |
| `INDEX_KEY_DRIVE`             | secret: the Drive mirror's `INDEX_KEY_DRIVE`, with which it acts for a person and sets their flag                                                                       |
| `INDEX_KEY_EXPORT`            | secret: the data export service's `INDEX_KEY_EXPORT`, with which it lists a person's or a team's items                                                                  |
| `INDEX_KEY_MEDIA`             | secret: the media service's `INDEX_KEY_MEDIA`, with which it asks which team each item placing a picture is (`POST /internal/item-teams`)                               |
| `DRIVE_KEY_INDEX`             | secret: the Drive mirror's `DRIVE_KEY_INDEX`, carried by the change signal                                                                                              |
| `DRIVE`                       | service binding to `liveworkspace-drive` (`-staging`); without it the index sends no change signal                                                                      |
| `ACCOUNTS_URL`                | var: the accounts origin; tokens are checked as `${ACCOUNTS_URL}/api/auth`, grants issued as `${ACCOUNTS_URL}/api/index`                                                |
| `INDEX_AUDIENCES`             | var: every app's API resource, comma-separated                                                                                                                          |
| `APP_ORIGIN_<APP>`            | var: where each app's internal routes are                                                                                                                               |
| `INDEX_ENABLED`               | var: `off` answers every route as missing                                                                                                                               |
| `WEBHOOK_KEY`                 | secret: base64 of 32 random bytes, the AES-GCM key connections' URLs and signing secrets are sealed with; without it the webhooks routes answer 503 and nothing is sent |
| `WEBHOOKS`                    | Durable Object binding to `WebhookDispatcher` (one instance), whose alarm sends connections' deliveries                                                                 |
| `MIGRATION_LIMITER`           | rate limit binding: the migration's handoff, 60 a minute per person; absent (tests), not limited                                                                        |
| `SHARE_GUESS_VISITOR_LIMITER` | rate limit binding: share-password guesses, 10 a minute per visitor's network; absent (tests), not limited                                                              |
| `SHARE_GUESS_ITEM_LIMITER`    | rate limit binding: share-password guesses, 30 a minute per item from any network; absent (tests), not limited                                                          |
| `WORKSPACE_PROXY_SECRET`      | secret: the one every app's router sends in `X-Liveworkspace-Proxy-Secret`; set, a named visitor's address counts only beside it. Unset, it is trusted as named         |

Without `GRANT_SIGNING_KEY` outside development, `/jwks` and grants answer 503 `grants_unavailable`, and
nothing can be made (there would be no grant to open it with).

To make a signing key (Node 22):

```sh
node -e "crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign']).then(k=>crypto.subtle.exportKey('jwk',k.privateKey)).then(j=>console.log(JSON.stringify({...j,kid:'grant-'+new Date().toISOString().slice(0,10)})))"
```

Rotating it: put the new one. Apps' verifiers refetch `/jwks` on an unknown `kid`; grants signed with the
old key stop checking, and editors fetch a fresh one (they renew every ten minutes anyway).

## Performance

Every list is one query, keyset-paged (`limit` ≤ 200), driven by an index that starts with the person
(their scopes, opens or shared rows) or one folder, never a scan of `items`; decorating a page
for the person (last opened, link access) is one D1 batch. `lists.test.ts` pins each
list's query plan and times 2,000 of a person's items among 20,000 others' (each page a few
milliseconds). Opens are written at most once a minute per person and item, in memory and in SQL. Comment
pushes go in through `json_each`, one statement per table. Most Used rides Recent's first page as one more
query on `use_days`' person index, its opens summed per item over 14 days (`most-used.test.ts`: 14 ms beside 100,000 other rows). An item's History
page is one statement reading one range of the events' item index, at most `limit + 1` rows; an event is recorded
in the batch of the change it is about, one statement more (two with its audit log). The
daily sweep deletes events past 30 days in chunks of 500, at most 20 a run (`events.test.ts` times it). Each list sorts the person's matching rows to
page them, so a page's cost grows with what that person holds (a few milliseconds at 2,000). The Drive mirror's
change signal costs a write request nothing before it answers: afterwards, one primary-key read of `drive_people`
for the people it touched (usually one), and a call per flagged person; without the `DRIVE` binding, nothing.
The legacy guest merge is the ordinary merge's one batch, with the same statements (each driven by an index on
`owner_id`, `person_id`, `scope` or `actor_id`); its flag rides the `person_app_merges` rows it already writes.
A share-password guess adds two rate-limit checks, made at once, before the PBKDF2 check (about 16 ms); a password
this isolate already found right (its bounded memory of 1,000) costs one SHA-256 and no check, so visitors already in
add nothing per request. The migration's handoff is one rate-limit check, one batch (the item and its event), the app call, and on a
failure one delete by primary key. Its body can be up to 32 MiB, parsed once and sent on once, so a request
holds about three copies of it in memory at worst (well under a Worker's 128 MB at the cap). A connection costs a write that records an event
nothing (it hears no events). A rule's send or Send Test writes its pending deliveries and, after it
answers, makes one indexed read and one Durable Object call only when something was queued; the
deliveries themselves happen in the dispatcher's alarm, never in a request ([blueprints/webhooks.md](blueprints/webhooks.md)).

## Running it locally

```sh
cd liveworkspace/apps/index
corepack pnpm dev                     # the API, http://localhost:8793/api/index
```

Its `dev` script makes `.dev.vars` from `.dev.vars.example` when there is none (never over one) and applies the
local migrations before it starts ([sign-in.md](../003-accounts/sign-in.md#local-clients)). A `wrangler dev` that
hot-reloads after a pull keeps the database it started with, so a read of a column added since (Most Used reads
`opens`, `0007_use_days_opens.sql`) would fail as a bare 500: in development only, a request that fails on a missing
table or column also logs `[index] the local database is behind the migrations`, naming the fix (`corepack pnpm
db:migrate:local` in `apps/index`, or restart `dev`). Remote migrations are never touched.

`corepack pnpm dev:workspace` from the repo root runs it with the other liveworkspace APIs, and
`corepack pnpm dev:index` runs it alone. Each app's router forwards `/api/index/*` to
`http://localhost:8793`, and its api Worker pushes with `INDEX_KEY=dev-<app>-index-key`. Tokens are checked
against the local accounts Worker (`http://localhost:3000`), for the local apps' resource
`http://localhost/api`.

## Deploys

CI's deploy ships it ([docs/ci.md](../../../../docs/ci.md#deploys) at the repository root): staging on every push to `main`, production through the manual gate, both on the liveworkspace Cloudflare account. The index is in the first tier, so its D1 migrations (`apps/index/migrations`) apply before its code.
Production is `liveworkspace-index` and staging `liveworkspace-index-staging`, with their database ids in
`wrangler.toml`, which also names each environment's app origins and API resources and the `DRIVE` service
binding to `liveworkspace-drive`.

Secrets are set once per environment by `corepack pnpm keys install` or a deploy's top-up (liveworkspace/docs/specs/001-platform-scope/service-keys.md) and survive every deploy: `GRANT_SIGNING_KEY`
(generated as above, a different one per environment), `MERGE_KEY` (the same value as accounts' `INDEX_MERGE_KEY`),
`INDEX_KEY_<APP>` for each app (the same value as that app's `INDEX_KEY`), and for the Drive mirror
`INDEX_KEY_DRIVE` and `DRIVE_KEY_INDEX` (the same values as the drive Worker's).

`WEBHOOK_KEY` (generated by `corepack pnpm keys install` or a deploy's top-up, 32 random bytes as base64, a different one per environment) seals connections' URLs and
secrets ([webhooks.md](webhooks.md)); changing it makes every existing connection unreadable, so it is set once.

The daily cron purges the Trash and retries missed purges; the 15-minute one finishes closed accounts' purges and
tells the apps what was purged.
