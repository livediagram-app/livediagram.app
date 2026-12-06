# One Explorer: contracts

Status: agreed shape, October 2026. The plan is [one-explorer.md](one-explorer.md); this is what the
code builds against. Types live in `@liveworkspace/index-client` (`packages/index-client`), which every
side imports, so a change here is a change there.

## Names

| Term   | Meaning                                                                                      |
| ------ | -------------------------------------------------------------------------------------------- |
| item   | One Canvas, Plan, Document, Design, Space or Knowledgebase. Its id is a UUID the index gives |
|        | it when it is made.                                                                          |
| app    | `livediagram`, `liveplanner`, `livedocuments`, `livedesign`, `livehuddle` or `liveknowledge` |
|        | (below).                                                                                     |
| kind   | `canvas`, `plan`, `document`, `design`, `space` or `knowledgebase`: one per app, the word    |
|        | people see.                                                                                  |
| person | Who is asking: an account (`user_…`) or a guest (`guest_…`). The same id in every app.       |
| index  | The service at `liveworkspace.app/api/index` and its database. The only record of everything |
|        | about an item except its content.                                                            |
| grant  | A short-lived token, signed by the index, saying a person (or a link visitor) may open an    |
|        | item at a level.                                                                             |
| level  | `view` < `participate` < `edit`, as every app uses.                                          |

liveknowledge (its kind `knowledgebase`, a person's "Knowledgebase") is an app since its registration
([liveknowledge's platform registration](../../../../liveknowledge/docs/specs/016-platform/platform-registration.md)): every link level
(Editor, Participant, Viewer), Editor the default. The `items` table takes `liveknowledge` and `knowledgebase` since
its second rebuild (`0026_items_liveknowledge.sql`, rehearsed like the first:
[blueprints/items.md](blueprints/items.md#rebuilding-items)), and nothing pushes one until `INDEX_KEY_LIVEKNOWLEDGE` is
set.

livehuddle (its kind `space`, a person's "Space") was registered before its launch
([Registered before launch](../002-architecture/integrating-an-app.md#registered-before-launch)) and is listed since
it (Work Tracker #189): the contracts and the service take it as an app, and every Explorer lists it (`APP_NAMES` in
`@liveworkspace/sites` holds the listed apps). The `items` table takes `livehuddle` and `space` since its rebuild (`0009_items_livehuddle.sql`, rehearsed on
a copy of the data before it deploys: [blueprints/items.md](blueprints/items.md#rebuilding-items)). Until livehuddle's
launch it has no `INDEX_KEY_LIVEHUDDLE`, so nothing can push one.

## Reaching the index

Each app's router forwards `/api/index/*` on its own origin to `liveworkspace.app/api/index/*`, so the
Explorer calls its own origin: no CORS, and the browser never needs a liveworkspace.app cookie. Locally
the routers forward to `http://localhost:8793`.

Two kinds of caller:

- **A browser**, as a person: `Authorization: Bearer <token>`, where the token is either an account
  access token from liveworkspace accounts (its `aud` any of our apps' API resources) or a guest token
  (below). The index checks either against accounts' published keys, offline.
- **An app's server** (its api Worker or an item's Durable Object): `Authorization: Bearer <app key>` and
  `X-Index-App: <app>`, the same scheme the media and community services use. Its secrets are
  `INDEX_KEY_<APP>` on the index and `INDEX_KEY` on the app.
- **An app's server acting for an account** it has checked itself, when that account's access token is not in
  hand (an API token `lwt_…` from the CLI or an AI tool, which the app resolves with accounts): the app's key
  and `X-Index-App` as above, plus `X-Index-Person: <account id>` and `X-Index-Teams: <team ids,
comma-separated, ≤ 50>`. Every person route then answers as that account, but only for the app's own items:
  its lists are filtered to the app (the Trash among them, so `DELETE /trash` empties the app's items only),
  `POST /items` makes only the app's kind, and any other app's item answers 404. A link or a malformed person is
  refused (401). A guest id (`guest_<uuid>`) is taken for **one route alone**, `POST /items/:id/grant`: the
  guest's own grant on one of the app's items, at whatever the access rule gives the guest (an item they own, or
  one whose live link they opened before), for a [live embed](live-embeds.md) whose ticket accounts mints, and
  whose view session the target app's server serves, with the guest's own token behind it. `X-Index-Teams` is
  ignored for a guest (a guest has none) and every other route answers it `404`, so a guest's delegate lists,
  makes, changes and shares nothing. The routes no agent may use answer `403` before the item is read, so the
  refusal says nothing about it: managing connections ([webhooks.md](webhooks.md), `webhooks_need_account`) and making
  a connection ([connected-tabs.md](connected-tabs.md)); opening a connection answers `404`.
  `createIndexDelegateClient` in `@liveworkspace/index-client` makes these calls.
- **The Google Drive mirror's service acting for an account** ([drive.md](../005-drive/drive.md) "Contracts > The index"):
  `Authorization: Bearer <INDEX_KEY_DRIVE>`, `X-Index-App: drive` and `X-Index-Person: <account id>`. It answers
  as that account on `/items`, `/trash` and `/folders` only (every other person route, `/shared` and an item's
  `share` routes among them, is 404), for the account's **personal** items in every app: its lists are not
  filtered to one app (an `app` or `apps` filter it sends still applies) but every view is narrowed to the
  personal scope, so nothing shared with them or in a team is listed (`view=shared` is empty, a `team` filter is
  403, `any` is 400); a team's item, or anyone else's, answers 404 to read and write; it cannot move an item into
  a team or make one there (403). Folders are the account's own tree. `X-Index-Teams` and `X-Share-Code` are
  ignored. A guest id is refused 403; a wrong key, a link or a malformed person 401.

Errors are `{ "error": "<code>" }` with a 4xx status, save a request that threw: `503 storage_unavailable` (with
`Retry-After: 5`) when the index's database is down, `500 internal_error` otherwise
([When a request fails](../002-architecture/architecture.md#when-a-request-fails)). Lists are paged with `limit` (≤ 200) and an opaque
`cursor`; a response carries `nextCursor` when there is more.

## Guests

A guest's id lives on liveworkspace.app, so it is the same in every app.

1. The first time an app needs an identity, it sends the browser to
   `liveworkspace.app/api/auth/guest?client_id=<app's accounts client>&redirect_uri=<registered>&state=<random>`,
   in place of the page that asked (`location.replace`): the round trip leaves no history entry, so Back
   from where it comes back to never lands on the page that asked, which would only hand off again or, on `/new`,
   make another document.
2. accounts reads (or sets) its long-lived `lw_guest` cookie, and redirects to
   `<redirect_uri>#guest_token=<jwt>&state=<state>`. The fragment keeps the token out of logs.
   If it fails after checking the client and `redirect_uri`, it still goes back there, with
   `#error=server_error&state=<state>`, so the app carries on without a guest rather than the browser
   stopping on an error page.
3. The app keeps the token (local storage) and sends it as the Bearer token.

A page inside a frame (an embed, a Community post's preview) never hands off: the round trip would take the frame to
the app's `/auth/guest`, which refuses to be framed (`X-Frame-Options: DENY`), and the visitor would see the browser's
"refused to connect" page instead of the item. Without a token it carries on as a link visitor, its share code enough
for a grant (`@liveworkspace/index-client/browser` `createGuestTokens`; owner, 2026-11-10).

Guest token: a JWT signed with accounts' keys, `iss` the accounts issuer, `aud` the client's API
resource, `sub: guest_<uuid>`, `kind: "guest"`, valid for 45 days (a year before 2026-11). A newer one replaces it
silently. The app hands off again on the first page load that needs it once it has fewer than 15 days left
(`GUEST_TOKEN_REFRESH_BEFORE_MS`), and accounts' `lw_guest` cookie names the same guest again. Renewing a token it
still holds, the app presents that token in a form body (never a query string), so a guest whose cookie Safari
cleared keeps their id; the cookie wins when both name a guest, and a chain of renewals by token alone ends 180 days
after the cookie last vouched for the guest ([accounts.md](../003-accounts/accounts.md#renewing-without-the-cookie)).

**Becoming an account.** When someone signs in or signs up on liveworkspace.app with an `lw_guest`
cookie, accounts tells the index (`POST /internal/merge`, accounts' own key), which moves the guest's
items, folders, opens and placement defaults to the account in one batch, and clears the
cookie. The index then tells each app, `POST /api/internal/people/:guest/merge {into}` (at once, and from its
frequent cron until the app confirms, for up to a week), so the app moves what it keeps for the guest beside
their items, such as their images or its own per-person store (`personMerged` in `@liveworkspace/index-app`). A link visitor with no identity needs no redirect: a share code is enough for a grant.

**A guest's answers stay theirs.** A guest's dots, responses, answers and comment reactions are recorded under the
guest's collab key (each product's `docs/specs/013-workspace/share-roles.md` "The collab key"), inside documents
that are often other people's, so the merge never rewrites them: nothing lists every document a guest reacted in, and
a rewrite would touch other people's content. Instead the merge keeps the guest as an **alias** of the account
(`person_aliases`, in the merge's own batch, so a merge never lands without it): one row per guest, naming the
person it now belongs to. Guests merged into this guest before (a legacy merge's) follow it on, a person is never
their own alias, and a person keeps their newest 32 (one per browser they signed in on; the oldest go first). Every
grant for the person names the collab keys of their aliases (`aliases`, [Grants](#grants)), and each app's rooms
read an entry under any of them as the person's own (owner, 2026-11-15, Work Tracker 678). An adder is not a collab
key: a guest who signs in is still a different adder. The aliases go when the account closes.

**A returning guest of the old livediagram.app** ([docs/migration.md](../../../../docs/migration.md) step 6). Their
copied work is under `guest_<old uuid>`, which accounts merges into whoever claims it
([accounts.md](../003-accounts/accounts.md#returning-guests-of-the-old-livediagramapp)), a guest as well as an account. So the
merge has a second form, `{guestId, userId, legacy: true}`: `userId` may then be a guest (`guest_…`) too, and
everything else is the same (items, folders, opens, use days, the event log, Shared with me, placement
defaults, the Inbox's rows, one batch); an item or folder outside a team lands in `p:<userId>`, the target's own
space, guest or account. Without `legacy: true` a guest target is still refused (400). The apps hear it as
`POST /api/internal/people/:guest/merge {into, legacy: true}`, so an app can tell a legacy merge (whose `into` may
be a guest) from an ordinary one, which keeps its `{into}` shape. The index keeps the flag on each
`person_app_merges` row until the app confirms. A merge also points the rows still waiting to tell the apps of a
merge into the guest at its new target, so a chain (an old guest re-keyed, then claimed) reaches the apps' final
owner whatever order the rows are sent in. An app's door that takes only an account refuses a guest `into`
until it is taught the legacy form; the index retries it like any other refusal, for up to a week.

A guest's things stay until the guest deletes them, becomes an account, or goes 400 days unseen. By then its token
and cookie have lapsed, so no app can be handed the id again, and accounts asks for its purge
([accounts.md](../003-accounts/accounts.md#guests-who-never-come-back) "Guests who never come back"): every item it
owns goes, as a closed account's do ([Closing an account](#closing-an-account)).

## Items

```ts
type Item = {
  id: string;
  app: App;
  kind: Kind;
  title: string;
  ownerId: string; // the person who owns it
  teamId: string | null; // owned by a team when set: every joined member edits
  folderId: string | null;
  source: 'person' | 'ai' | 'import' | 'template' | null;
  intent: string | null; // app-defined creation intent (e.g. "plan:board"), for filters and defaults
  createdAt: number;
  updatedAt: number; // last content or title change
  trashedAt: number | null;
  trashReason: 'deleted' | 'empty' | null;
  archivedAt: number | null; // in its owner's Archived since (below)
  summary: ItemSummary; // pushed by the item, see below
  // For the person asking:
  access: Level; // what they may do
  lastOpenedAt: number | null;
  hiddenFromRecent: boolean; // the person hid it from Recent
  sharedVia: string | null; // the share code, when they reach it only through a link
};
type ItemSummary = {
  elements?: number;
  comments?: number;
  bytes?: number;
  mode?: string;
  empty?: boolean; // nothing to draw: no tab, or an empty first tab
  hasContent?: boolean; // anything on any tab; false (or never pushed) feeds the empty clean-up
  [k: string]: unknown;
}; // ≤ 2 KB
```

Ids the index keys by (an item's, a folder's, a team's, a person's) are 1 to 128 letters, digits, `-` and `_`:
every one is minted as a UUID, a `user_` or `guest_` id, a Clerk id or a hex hash, and anything else is refused
as malformed. The parts of an item an app names (a tab, the cards' `~cards`, an element, an action) are any 1 to
128 characters, because the apps' documents take any non-empty id there.

| Call                           | Who                 | Does                                                                                                                                                                                                       |
| ------------------------------ | ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /items`                   | person              | Lists. Filters: `app`, `view` (`all`, `recent`,                                                                                                                                                            |
|                                |                     | `shared`, `trash`, `archived`, `unsorted` (no folder: My Work's and a team's                                                                                                                               |
|                                |                     | roots; the Explorer has no Unsorted view), `search`: every live item the                                                                                                                                   |
|                                |                     | person can open, links and their own Archived included), `folder`                                                                                                                                          |
|                                |                     | (`deep=1`: its subfolders too), `team` and the lens's (below). Sorted by                                                                                                                                   |
|                                |                     | `updatedAt`, or by `lastOpenedAt` for `recent`. `used=N` (1 to 12, `recent`                                                                                                                                |
|                                |                     | only, first page) adds `mostUsed`: up to N items opened in the last 14 days, ranked by                                                                                                                     |
|                                |                     | how many times (ties: opened last first), each with `useOpens` (and                                                                                                                                        |
|                                |                     | `useDays`, and `useHistory`: 14 numbers, the opens on each UTC day of the window,                                                                                                                          |
|                                |                     | the oldest first and today last), in the same response (Most Used on Home). On any                                                                                                                         |
|                                |                     | first page,                                                                                                                                                                                                |
|                                |                     | `mine=N` (1 to 200) adds `mine: {count, more}`, the live items in `app` in                                                                                                                                 |
|                                |                     | every space the person is in (their own and each team's; each item once)                                                                                                                                   |
|                                |                     | counted up to N (Home's pill), and `any=1` adds `any`, whether                                                                                                                                             |
|                                |                     | they can open anything in `app` (Home's first run): Home's reads in one.                                                                                                                                   |
|                                |                     | `newest=N` (1 to 8, any first page) adds `newest`: up to N live items in                                                                                                                                   |
|                                |                     | `app` from the person's own space and each team's (never a link's, the                                                                                                                                     |
|                                |                     | Trash or Archived), the most recently made first (`createdAt`, then id),                                                                                                                                   |
|                                |                     | Home's New. Each scope walks `items_new_app` (`items_new` without `app`)                                                                                                                                   |
|                                |                     | and stops at N, the scopes going in as one `json_each` parameter.                                                                                                                                          |
|                                |                     | Home asks `used=12` and `limit=20` beside `newest=4`: four more most used                                                                                                                                  |
|                                |                     | and four more recent rows than it shows, so Most Used and Recent still fill                                                                                                                                |
|                                |                     | once New's items leave them (each item shows once). The cost is those eight                                                                                                                                |
|                                |                     | rows, in the same batch; each statement still stops at its `LIMIT`.                                                                                                                                        |
|                                |                     | `dash=1` (any first page) adds `dash`, Home's dashboard: the person's pins, Live Now over the past hour, the saved layout and the live calls of the answer's items ([Home's dashboard](#homes-dashboard)). |
| `POST /items`                  | person              | `{app, id?, title?, folderId?, teamId?, intent?, source?, agent?}` → 201                                                                                                                                   |
|                                |                     | `{item, grant}`. The index makes the id unless the client names the one it                                                                                                                                 |
|                                |                     | minted (409 `item_exists` when taken, 409 `item_purging` while a purged item                                                                                                                               |
|                                |                     | of that id still has content in its app); the item's Durable Object                                                                                                                                        |
|                                |                     | starts empty the first time it is opened with a grant. `agent`                                                                                                                                             |
|                                |                     | (`{name, via}`, an API client's create made by an agent) rides on                                                                                                                                          |
|                                |                     | its `created` event (The event log); a malformed one is 400.                                                                                                                                               |
| `GET /items/:id`               | person or link      | `{item, tabId, publicCode}`: the tab a link confines the caller to, and the                                                                                                                                |
|                                |                     | public link's code when that is their only way in (previews.md)                                                                                                                                            |
| `POST /items/lookup`           | person              | `{ids}` (up to 200) → `{items}`: each item `GET /items/:id` would answer                                                                                                                                   |
|                                |                     | the person without a share password, in the order asked; the rest left out.                                                                                                                                |
|                                |                     | One request for a page of names (the apps' Image Gallery usage).                                                                                                                                           |
| `PATCH /items/:id`             | editor              | `{title?, folderId?, teamId?}` → `{item}`. Moving into or out of a                                                                                                                                         |
|                                |                     | team needs joined membership. A link confined to one tab renames nothing (`403`):                                                                                                                          |
|                                |                     | the item's name is its structure, as in every app.                                                                                                                                                         |
| `DELETE /items/:id`            | owner / team        | To the Trash; `?permanent=true` purges (below). `&from=trash`: only from the Trash.                                                                                                                        |
| `POST /items/:id/restore`      | owner / team        | `{item}`; also for a live item, unless `?from=trash` ("The Trash's doors").                                                                                                                                |
| `POST /items/:id/copy`         | anyone who can view | `{title?}` → 201 `{item}`. The index makes the row, then asks the                                                                                                                                          |
|                                |                     | app to copy the content (`POST <app>/api/internal/items/:from/copy-to/:to`),                                                                                                                               |
|                                |                     | naming the row's title, which the copy opens with.                                                                                                                                                         |
| `POST /items/:id/open`         | person or link      | Records an open for Recent, and counts it on the day's row for Most Used                                                                                                                                   |
|                                |                     | (`use_days.opens`, kept 14 days). Debounced: at most one write a minute                                                                                                                                    |
|                                |                     | per person and item.                                                                                                                                                                                       |
| `POST /items/:id/grant`        | person or link      | `→ {grant, level, tabId, expiresAt, link?}`. A link visitor sends                                                                                                                                          |
|                                |                     | `X-Share-Code` (and `X-Share-Password` when set). `link` is the grant's `link` claim:                                                                                                                      |
|                                |                     | the code a link's access came through, sent or not, so an editor reopening the item by                                                                                                                     |
|                                |                     | its own address opens it as that link's visitor ("Grants"). Its refusal for a password                                                                                                                     |
|                                |                     | asked of a person who sent no code names the link: `401 {error: "password_required",                                                                                                                       |
|                                |                     | link}` (only the code, which that person opened it by; "Reopened without the code").                                                                                                                       |
|                                |                     | Its `404` to a person with no access and no code names the item's least live link,                                                                                                                         |
|                                |                     | `{error: "not_found", link}`, when it has one ("Opened by its editor address").                                                                                                                            |
| `POST /items/:id/archive`      | owner               | To its owner's Archived (below) → `{item}`.                                                                                                                                                                |
| `GET /trash` / `DELETE /trash` | person              | List, empty (`?team=`; `?app=` empties that app's items only).                                                                                                                                             |

**The lens's filters**, on `GET /items` and `GET /shared` (the Explorer's filter field and chips): `q`, words
(at most 16), each in the title or the item's folder's name, taken literally, case ignored in every script that has
one: a word matches a title written in small letters, in capitals or with a capital first letter ("école" finds
"École" and "ÉCOLE", "москва" finds "Москва"), though accents are not folded (`titleSpellings`); `apps`, the apps the items open in
(with `app` as well, both must hold); `source` (`ai`: made by an AI tool
through MCP); `since`, changed at or after (epoch ms); `owner`, `me` or `others`; `intent`, the creation intent's
last word (`plan:board:kanban` is `kanban`); `modes`, the mode the item's app last reported in its summary
(`summary.mode`, livediagram's `diagram`, `draw` or `workshop`; an item that never pushed a summary has none and
matches no mode), each value matching `INTENT_WORD`; and `space`, `mine`, `shared` (reached through a link) or
`team:<id>` of a joined team (403 otherwise). A filter's values are a comma list of at most 8, combined with or;
filters combine with and. Anything else is 400 `invalid_query`. What a person types is never refused for its
length: `@liveworkspace/index-client` asks for its first 16 distinct words in at most 200 characters
(`indexSearchText`), so a pasted sentence or long title narrows by its first words (the rest only narrowed further).

**A create that resumes.** An editor makes a new item in two steps under ids it minted: `POST /items` here, then
the content in its own api with the grant that answered. When the second step fails, the editor's Retry sends the
same ids again, so the index answers 409 `item_exists` for an item that is the caller's own. Every editor makes the
item through `createOrResumeItem` (`@liveworkspace/index-client`): on that one answer it asks for the item's grant
(`POST /items/:id/grant`, through the app's held grants) and, when it is an `edit` grant, hands it back with the
title the create asked for, so the content's create carries on. Any other refusal, a grant below `edit` or no grant
at all, throws the index's error as before. The index itself changes nothing: an id taken by someone else still
never gives its taker a way in.

**The Trash's doors.** The Explorer's and the editors' restore is idempotent: a second click, or the Drive mirror
restoring what is already back, answers `{item}` unchanged. Each app's REST Trash doors (`POST /api/trash/:id/restore`,
`DELETE /api/trash/:id`) and the MCP and CLI verbs over them speak for the Trash alone, so they ask with
`from=trash`: the index then answers `409 not_trashed` for an item that is not in the Trash, restoring and purging
nothing, rather than a restore that changed nothing or a purge of a live item (`@liveworkspace/index-client`
`restoreItem` and `deleteItem`, `fromTrash`). The other way, each app's delete door for API clients
(`DELETE /api/<collection>/:id`, the MCP's `delete_<noun>`) asks with `from=live`: an item already in the Trash is
`410 trashed` and keeps its purge date, rather than a 204 an agent reads as a fresh stay in the Trash.

- [x] TD1: a restore or a permanent delete asked `from=trash` of a live item answers `409 not_trashed` and changes
      nothing; without it a restore of a live item still answers `{item}`.
- [x] TD2: a delete asked `from=live` of an item already in the Trash answers `410 trashed` and leaves `trashedAt`
      as it was; without it the delete still answers `204`.

**How long the Trash keeps an item** (owner, Work Tracker 1582: "Free accounts get 7 days of Trash, Pro gets 30
days"). The Trash is a Pro limit (`trashDays`, [subscription.md](../019-subscription/subscription.md) "Tiers and
limits"), and it follows the **owner of the space** the item was deleted from: My Work's Trash keeps what the
account's own tier keeps, a team's Trash what the team's tier keeps, whoever deleted it. Free keeps an item 7 days;
Pro and Pro for Teams keep it 30. A guest's item is Free's (subscription.md "A guest's item"); an item that names no
owner keeps 30. With `PRO_ENABLED` off there are no tiers and every Trash keeps 30 days, as it always did.

- **The date is set when the item goes in.** Every move into the Trash (an Explorer Delete, an app's delete door,
  a teammate's Take Offline, the empty clean-up, a Space made by Call whose call ended) stores the item's purge date
  (`purge_at`) from its space's owner's tier, read then (one entitlement read a space, on the subscription client's
  minute cache). A tier that cannot be learnt (the service out of reach, no key) gives 30 days: not knowing never
  deletes sooner. A restore clears the date; trashing it again sets a new one.
- **Nothing already in the Trash goes sooner.** An item trashed before the date was stored has none, and keeps
  `trashedAt` + 30 days. A stored date is only ever moved later, never earlier.
- **Upgrading extends; downgrading never shortens.** When the Trash is listed, and in the daily sweep, an item whose
  date is under its space's tier's (a space that upgraded, or the flag turned off) is moved out to `trashedAt` + that
  tier's days and stored, so the later date holds after a downgrade. A downgrade leaves every stored date as it is:
  only items trashed after it get Free's 7 days.
- **Every item says its date.** The index's item carries `purgeAt` (epoch ms) while it is in the Trash, null
  otherwise; the Explorer, the editors' deleted card and each app's `GET /api/trash` read it rather than adding a
  fixed 30 days. Moving an item into the Trash answers `200 { purgeAt }` (still `204` for a purge), and each app's
  delete door for API clients answers its `204` with the date in `X-Trash-Purge-At` (epoch ms), which the MCP's
  `delete_<noun>` and the CLI's `rm` turn into the days they report.
- **Offline (This Browser)** keeps its own Trash in the browser for 30 days, on every tier: nothing there knows a
  tier, and nothing in it is the index's to purge.

- [x] TR1: with Pro on, an item deleted from a Free owner's space gets `purgeAt` = `trashedAt` + 7 days, and from a
      Pro or Pro for Teams owner's space + 30 days; a team's item follows the team's tier, never the deleter's.
- [x] TR2: with Pro off, every item gets 30 days, and a shorter date already stored is moved out to 30 days.
- [x] TR3: an item trashed before `purge_at` existed keeps `trashedAt` + 30 days on every tier.
- [x] TR4: an owner who upgrades sees every item in their Trash at `trashedAt` + 30 days; after a downgrade those
      dates stay.
- [x] TR5: a tier that cannot be learnt never shortens a date and never lets the daily sweep purge before 30 days.

**Purging.** A permanent delete, the daily sweep of items whose purge date has passed, or closing an account
(below) removes the index rows and asks the app to drop the content (`DELETE <app>/api/internal/items/:id`,
app key). Each purged item leaves a tombstone until its app confirms: the index tells the app at once for
the first few, and a cron every 15 minutes works through the rest, up to 300 a run, trying a failed one
again at most once an hour.

**No item under a purged id until its content is gone.** An app keeps content by item id and serves it to whoever
the index says may read the item, and an item's id is known to everyone who ever opened it. So while an id has a
tombstone, `POST /items` naming it (and the migration handoff) makes nothing: 409 `item_purging`. The check is part
of the insert itself, so a purge landing at the same moment cannot slip a row in. A create that names such an id
first asks the app to drop the content at once, so an offline item put back under its own id usually goes straight
through; when the app cannot be reached the answer is `item_purging` and the client tries again later.

- [x] PG1: with a tombstone standing, a create naming the id answers 409 `item_purging` for its old owner and for
      anyone else, and makes no row and no event.
- [x] PG2: with the app reachable, a create naming a tombstoned id has the app drop the old content first, then
      makes the item.

**The empty clean-up.** The same daily run first moves to the Trash every live item with nothing in it (its
summary's `hasContent` is false, or it never pushed a summary) that has not changed for 30 days, with
`trashReason: 'empty'` and the run's moment as `trashedAt`, so it waits its space's full Trash days there. It covers every
app, and a team's item goes to its team's Trash. The check and the move are one statement; an item restored
unchanged is not moved again until it changes. At most 1,000 a run, oldest change first. No event is recorded.

**Archived.** A document its owner has put away: out of every list but its owner's Archived view and Search, and
closed to opening and editing until it is moved out ([blueprints/archive.md](blueprints/archive.md)).

- `POST /items/:id/archive` is the owner's alone: a personal item's owner, or a team item's maker while they are in
  the team (another teammate is `403 not_owner`, a link `403 forbidden`). An item in the Trash is `409 trashed`; one
  already archived answers `{item}` unchanged. Folders are never archived, and Archived holds no folders.
- In one batch the item takes `archivedAt`, leaves its folder and its team (`teamId` null), and moves to its owner's
  archive scope (`a:<owner>`). Its share links and share password are deleted for good, with every Shared with me
  row they made; its opens (Hide from Recent's too) and use days are deleted for everyone; its Inbox rows
  (threads, the people in them, actions, forms and form reads) are deleted. Its History stays its owner's,
  and a `moved` event with `{archived: true}` is recorded (in its team's audit log when it left one). The app is told to end the
  sessions its links admitted (`POST <app>/api/internal/items/:id/revoke`); an owner's or teammate's open session
  ends when its grant is next renewed.
- `view=archived` lists the person's archived items that are not in the Trash, newest change first, with `app` and
  the lens. `view=search` includes them whenever it searches the person's own space (no `team`, `team=personal`, or
  `space` naming `mine`). Every other list leaves them out: their scope is in nobody's, and their open,
  use-day, link and Inbox rows are gone.
- `POST /items/:id/grant`, `POST /items/:id/open`, `POST /items/:id/copy`,
  `PUT /recent-hidden/:id`, `POST /items/:id/share` and `PUT /items/:id/share-password` answer `409 archived` to the
  owner (the only person who still reaches it); everyone else gets `404`. `GET /items/:id` answers as before, so the
  owner's preview (`006-media/previews.md`) still draws.
- `PATCH /items/:id` with only `title` renames it in place. Naming `folderId` or `teamId` moves it out: `archivedAt`
  is cleared and it lands in My Work (its root or a folder) or in a team the owner has joined, its scope following.
  It starts fresh there: no Recent, no links. An app's unarchive door (`POST /api/<collection>/:id/unarchive`, the
  MCP's `unarchive_<noun>` and the CLI's `unarchive`) asks with `?from=archived`: an item that is not archived is
  `409 not_archived` and nothing moves, so a live item is never taken out of its team and folder under the word
  "unarchived".
- `DELETE /items/:id` sends it to the Trash as any item, keeping `archivedAt`; the Trash lists and empties the
  person's archive scope with their own, and a restore puts it back in Archived. The empty clean-up passes archived
  items by. A collab push for one is accepted and dropped (`204`), so its Inbox stays empty; a summary push is kept,
  so its preview stays current.

**Where an item stands.** The index tells an item's app each time the item is put away or comes back, so work the
app does on its own clock for the item (liveplanner's time rules, Waits and repeating cards) stops while it is
archived or in the Trash. The index pushes; the app never asks (no call per wake, so a plan with a time rule costs the
index nothing while it runs).

- After the batch that archives the item, moves it out of Archived, sends it to the Trash or restores it, the index
  calls `POST <app>/api/internal/items/:id/standing` with the app's key, off its request's path (`waitUntil`):
  `{archived, trashed, at}`, both flags as the item stands after the change and `at` the moment it was written
  (epoch ms). An item already where the call would put it (archived again, trashed again) is not told twice. The
  empty clean-up tells nobody: an item with nothing in it has nothing to run.
- The app keeps the newest standing it has heard (a call with an older `at` than its stored one changes nothing, so
  two calls that cross land in order). It treats the item as **put away** while either flag is true.
- **Retried once, then fails open.** A call that can't be delivered (the app down, a timeout, a refusal) is tried
  once more about a second later, inside the same `waitUntil` (so a call that is lost twice takes at most about 20 s
  with the 10 s timeout). One retry only, never a loop, so an app that refuses every call is asked twice and no more.
  A call still undelivered is logged (`[index] standing not delivered`) and dropped: an app that has heard nothing
  runs the item as before. A grant says again where the item stands when it is signed (an archived item is never
  granted; a trashed one carries `trashed`), so the app takes a grant signed after its stored `at` as the item's
  standing too: a restore lost twice mends itself the next time anyone opens the item or renews a grant on it.
- Every app's door is `@liveworkspace/index-app` `handleInternalItems` (the `standing` handler); the body's type and
  parser are `@liveworkspace/index-client` `standing.ts`. An app without the handler answers `200 {ok: true}` and does
  nothing. Every app's item room keeps the standing (liveplanner's `plan-standing.ts`, the others'
  `@liveworkspace/automations/room` `ItemStandingKeeper`): its rules, time rules and Waits stop while it is put away
  ([automations.md](../../../../liveplanner/docs/specs/026-plan/automations.md) "Put away"), and it keeps whether the
  item was archived or trashed, for the refusal below.
- **A grant from before it was put away is refused** (Work Tracker 1323). An app's worker keeps a grant it fetched
  for an API token or a workbench session until a minute before it lapses ("Carrying a grant to the app"), and nothing
  at the index can reach every isolate's copy. So the item's room, the one place every request about the item meets
  whichever isolate it came through, checks each grant it is handed against its standing: while the item is put away,
  a grant signed before the stored `at` (its `iatMs`, else `iat`) is refused, `409 archived` for an archived item and
  the app's trashed answer (`410 <noun>_trashed`) for one in the Trash, on every REST and MCP call and on a room
  ticket the worker mints from a grant it fetched. A grant signed after `at` is never refused (none is signed for an
  archived item, and a trashed one carries `trashed`), and a standing that is not put away refuses nothing, so a move
  out or a restore opens the item again on the next call. The refusal carries `X-Item-Put-Away: archived|trashed`;
  the worker then drops the grant it holds for that caller and item, so the next call asks the index again, which
  answers the refusal itself, or a fresh grant that mends a move out lost twice. A room that never heard the standing
  refuses nothing (fails open), as before. The check is a comparison in the room's memory: no storage read and no
  call to the index.
- **Open sessions end.** Every app's handler also ends the item's live sessions when the standing puts it away: on
  `trashed: true` its room sends the product's trashed op and closes each socket with 4004; on `archived: true` (and
  not trashed) it closes each with **4010** (`ITEM_ARCHIVED_CLOSE`, reason `item-archived`) through the room's
  `/close-sessions` door (`{match: 'archived'}`, `closeArchivedSessions` in `@liveworkspace/api-kit/room-access-client`),
  telling nobody anything else (one-explorer.md "Archived from elsewhere while open"). A standing with neither flag (a
  move out of Archived, a restore) closes nothing. liveplanner's room closes only on a standing newer than the one it
  kept; the other apps keep no standing, so a late archive that crosses a quick move back can close sessions once, and
  their next open is admitted by its grant as usual.
  A malformed body is `400`; a handler that throws is `503`, which the index logs as not delivered.

**An item's name.** The index tells an item's app each time the item is renamed at the index, so the name the app
keeps in its own content (the one its editor shows, and its browser tab) is the Explorer's (Work Tracker 1567).
Before, a rename on the Explorer page, of a row in the editor's Explorer panel, or of a copy just made reached the
index alone: the editor kept the old name, and a copy renamed after Make a Copy opened under its copy's name while the
Explorer listed the new one.

- After the batch of a `PATCH /items/:id` that changes the title, the index calls
  `POST <app>/api/internal/items/:id/title` with the app's key, off its request's path (`waitUntil`): `{title}`, the
  title as stored. A move alone, and a rename to the title it already holds, tell nothing.
- **The app takes it.** Its room compares the name with the one it keeps (capped as the app caps every stored name,
  `capStoredName`) and writes it when it differs, on a started item and on a copy not opened yet alike (the copy's
  first open keeps the name it holds, so a copy renamed before anyone opens it opens under the new name). The item's
  last save stays. When the name changed on a started item, the app's worker sends the room the item's meta op
  (`document-meta`, `design-meta`, `project-meta`) as an agent's rename does, so every open editor, and a
  collaborator's, shows the new name and its tab title straight away; a name it already held relays nothing. The
  editor's own rename, which writes the room and the index itself, comes back as a name the room holds: nothing
  more happens.
- **Retried once, then dropped.** A call that can't be delivered is tried once more about a second later, as the
  standing is, but only while the row still holds that title (a newer rename tells its own, so a late retry never
  puts the app back on the older name). A call still undelivered is logged (`[index] title not delivered`) and
  dropped; the item keeps its old name in the editor until its next rename.
- Every app's door is `@liveworkspace/index-app` `handleInternalItems` (the `renamed` handler), and each room's write
  is `takeItemTitle` in the same package; the body's type and parser are `@liveworkspace/index-client`
  `item-title.ts`. An app without the handler answers `200 {ok: true}` and does nothing. A malformed or blank title
  is `400`; a handler that throws is `503`, which the index retries once.

### Home's dashboard

What Home's dashboard keeps and reads (one-explorer.md "[Home's dashboard](one-explorer.md#homes-dashboard)"). The
shapes and limits are `@liveworkspace/index-client`'s `home-dash.ts`.

- **`dash=1` on Home's items read** (first page, Live Now over the past hour; any other value 400 `invalid_dash`; the Drive mirror and
  the data export get 400 `invalid_query`, as for `any`) adds
  `dash: {pins, live, calls, layout}` in the same request:
  - `pins`: the person's pins they can still open, in their order, each a full `Item` (at most `PINS_MAX`, 6). Reach
    is Search's: their own items, their teams', and items reached through a live link they opened; nothing in the
    Trash or Archived. An app acting for a person sees its own app's pins only.
  - `live`: Live Now, `[{item, editedAt, editor, call}]`, the live items in the person's own space and each team's
    (never a link's, never Archived), in `app` when asked, whose `updatedAt` is within the last M minutes, the latest
    first, at most `LIVE_NOW_MAX` (12). `editor` is the actor of the item's newest `edited` event (`{id, name}`, id null
    once their account is closed), or null with none. Each scope walks `items_live_app` (`items_live`) newest first
    and stops at 12; the scopes go in as one `json_each` parameter.
  - `calls`: `{[itemId]: {people, names, link}}` for every item in the answer (the page, `mostUsed`, `newest`, the
    pins and Live Now) with a live call about it or in it (a call's Space): as `GET /items/:id/calls` answers it,
    `link` the call's Participant link. One statement over those ids (at most about 60), on `item_calls_item` and
    `item_calls_space`.
  - `layout`: the person's saved layout (`{main, side}`, `normaliseHomeLayout`), or null for none.
    The statements ride in the page's batch; `calls` is one more statement after it, asked only when the answer holds
    any item.
- **`GET /pins`** → `{pins}`, as `dash.pins`: for an item's menu away from Home.
- **`PUT /pins/:itemId`** `{replace?}` → 204: pins the item last. Already pinned: 204, nothing changes. 404 for an
  item the person doesn't reach or one in the Trash (the same answer as a missing one), 409 `archived` for one in
  their Archived. With six pinned already and no `replace`: the stored pins the person can no longer open (a team
  left, a lapsed link, the Trash, Archived) are dropped first, and only if all six still open is it 409 `pins_full`
  (`{error, pins: [ids]}`), so hidden pins never block a new one. `replace` (an item pinned now) unpins that one and
  puts this one in its place, both in one batch; a `replace` not pinned is appended when there is room, and 409
  `pins_full` when there is none. Any item the person can open can be pinned, whatever their level.
- **`DELETE /pins/:itemId`** → 204, pinned or not.
- **`PUT /pins`** `{order: [ids]}` → 204: the pins in that order (ids not pinned are ignored, pins not named keep
  their place after the named ones). At most `PINS_MAX` ids, else 400 `invalid_order`.
- **`PUT /home-layout`** `{main, side}` → 204: each of the four movable widgets exactly once across the two, and the
  widgets the person added (`cards`, `folder:<folderId>`, `knowledge:<itemId>`; at most one My Cards, four folders and
  four knowledgebases, none twice), each id at most 64 characters (`isHomeLayout`), else 400 `invalid_layout`. An
  added widget's folder or knowledgebase is checked when it is read, not when the layout is saved. **`DELETE /home-layout`** → 204: back to the default.
- **Stored** in `pins (person_id, item_id, position, pinned_at)`, primary key `(person_id, item_id)`, the item's row
  cascading, read by `pins_person (person_id, position)`, and a trigger refusing a seventh row for one person
  (`pins_full`) whatever writes it; and `home_layouts (person_id, layout, updated_at)`. Migration
  `0039_home_dashboard.sql`, which only adds tables.
- **Guests** have pins as anyone does (the index knows them). The Explorer keeps a guest's layout in their browser;
  the index would keep one sent for a guest like anyone's. **Signing up** moves a guest's pins to the account
  (`merge`: the account's own first, then the guest's, up to six), and a layout the account has none of.
- **Closing an account** deletes its pins and layout with the rest of the person's rows.
- **Agents.** The MCP and CLI have no pin or layout verbs: pins are a person's Home, not their work.

## Closing an account

When a liveworkspace account closes, accounts tells the index (`POST /internal/purge-person`
`{personId, teamIds}`, accounts' own key, the one the merge uses), and the index removes everything it
holds for that person:

- **Purged**, as a permanent delete is, with the content dropped by each app: every item they own in
  every app, the Trash included, and with each one its opens, share links, password,
  Shared with me rows and comment and action rows.
- **Deleted**: their folders, opens (Recent), use
  days (Most Used), Shared with me rows, placement defaults, their calendar feeds ([Calendar feeds](#calendar-feeds)),
  the suggested edits waiting on them by name on other people's items ([Inbox](#inbox)), the notices an
  automation's Notify step left in their Inbox, on anyone's items,
  their own old `favourited` events (what is left of Favourites, removed,
  [one-explorer.md "Favourites removed"](one-explorer.md#favourites-removed)), and the guests merged into them
  (`person_aliases`, [Becoming an account](#guests)), so no grant names those keys again (a copy stays only for
  the apps' notices, below).
- **Kept by the team**: an item or folder they made in a team stays with that team, its owner anonymised.
  `teamIds` names the teams that closed with the account (one it ran alone); their items and folders in
  those go too, while anyone else's stay theirs.
- **Anonymised**: on other people's items, a comment thread they are in or are mentioned in, an action
  assigned to or by them, an event they did (in a team, an edit of someone else's item, a visit through a link), a
  team's event about them (its detail's `personId`), an action given to them in the event log (its detail's
  `assigneeId`), and a connection's delivery of an event they did or of an action given to them (from when webhooks
  heard events), keeps its row, naming
  `deleted` (no account or guest) in their place, with no name (an action's `assignee_name` or `assigner_name` too).
  An event's own id is left as it is: the id has already gone out to webhook receivers, as each delivery's `eventId` and its delivery header, the key they tell repeats apart by.
  So an id made per person never holds the person's id: an edit's (`ed:<item>:<key>:<day>`) and an action given to
  someone's (`aa:…:<key>`) carry a one-way key of them (the first 32 hex characters of SHA-256 of
  `liveworkspace:timeline:v1:<person>`), the same every time, so a person's edits of a day still make one event. Ids
  made before the key came in (`ed:<item>:<person>:<day>`, `aa:…:<person>`) stay as they are; on the day it came in,
  a person editing an item on both sides of the deploy has two `edited` events that day, the old and the new.

- **Told to each app**: their name is also in the content of items that outlive them (their comments,
  cards, assignments and edits), which only the item's app holds, and an app may keep something of theirs
  beside their items (images, a workbench). Before it rewrites its own rows, the index records one notice
  per app, and one per item of someone else's (or of a team that outlives them) that may name them: one they
  commented on, were given or gave an action on, or did something to in the event log, and, since that log keeps
  only 30 days, any they opened or reached by a link (a superset; an item that turns out not to name them changes
  nothing). It then
  sends each app `POST /api/internal/people/:id/purge {items, guests}` with the app's key, at most 100 items a
  call. The app drops what it keeps for the person and takes their name off each item: their id becomes
  `deleted` and the name kept beside it becomes "Deleted account" (`@liveworkspace/index-app`,
  `anonymiseJson`), and their comment reactions (found by the reaction person each one stores) read "Deleted
  account" too. The notices go when the app confirms. An app that answers anything else is asked
  again an hour later, and given up on after a week.
- **Their guest days too** (Work Tracker 1241): what they left as a guest before they signed in (comments, reactions,
  a meeting visit) is recorded under the guest's id, or a key made from it, which the merge never rewrote
  ([Becoming an account](#guests)). So, in the same batch that records the notices and before the aliases go, the
  index copies the person's aliases into `person_notice_guests`, and every call names them as `guests` (the guest
  ids, at most 32). The app treats each guest id exactly as it treats the account's own: their id, their reaction
  person and their collab key are anonymised wherever the account's are. Only the guests merged into this account
  are named, never another person's; the copy goes once no notice for the person is left. Dots, done checks and
  answers carry only a collab key and no name, the account's as well as the guests', so nothing in them names the
  person and they are left as they are.

Their rows in the team audit log ([team-audit-log.md](team-audit-log.md)) are anonymised the same way: where they
acted, the actor is `deleted` with no name; where a team event is about them, its person is `deleted` and their name
leaves its detail. A team that closed with the account loses its log.

The connections they added ([webhooks.md](webhooks.md)) are paused, their creator `deleted`, for anyone who can edit
the document to delete or resume; those on their own documents go with the documents when those are deleted.

Their Google Drive mirror's flag (`drive_mirrored`, below) goes too; accounts tells the mirror's service itself.

Grants are not stored (they lapse within 10 minutes), and the link codes of their own items go with the
items. The request is recorded first and done in chunks of 500 rows, so it holds for any number of items:
what one call leaves, the 15-minute cron finishes. It answers `{done, items}`; running it again changes
nothing. The record is kept, and the purge run again, for two hours, so anything written with an access
token issued before the account closed goes too. A guest's things have no account to close; the same
purge serves a guest id when one is asked for.

## Revoking an AI tool's token

An AI tool is known in an app by its token's name and its person (a liveplanner plan remembers it and can hand it
cards, [Handing a card to an AI assistant](../../../liveplanner/docs/specs/026-plan/items.md#handing-a-card-to-an-ai-assistant)).
Once the person's last writable token under that name is revoked
([accounts.md "Revoking a token tells the apps"](../003-accounts/accounts.md#revoking-a-token-tells-the-apps)), every
item that knew it must forget it, and only the index knows which items the person reaches (Work Tracker 1294):

- **The door**: `POST /internal/assistant-revoked {personId, client, teamIds}` with accounts' merge key, as
  `purge-person` takes. `personId` is an account (`user_…`), `client` the token's name (1 to 80 characters),
  `teamIds` the teams the account is in (at most `TEAMS_MAX`). Anything else is `400`. It answers `200 {items}` once
  the notices are recorded, and tells the apps after the answer.
- **The notices** (`assistant_notices`, one row per person, tool, app and item): every item of an app that keeps
  assistants (`ASSISTANT_APPS`, liveplanner alone today) the person may have reached with the token: their own, their
  teams' that are not in the Trash, any shared with them, opened by them or in the event log as theirs. A superset,
  as a closed account's notices are: an item that never met the tool changes nothing. At most `RECORD_MAX` (5,000)
  items a source, recorded in one batch; the same revoke recorded twice keeps one row an item.
- **Telling the apps**: after the answer, and on the 15-minute cron, each (person, tool, app) that is due gets
  `POST <app>/api/internal/people/:id/assistant-revoked {client, items}` with the app's key, at most 100 items a
  call, at most 20 calls a run. The rows go when the app answers 2xx (or the app is not configured here). Any other
  answer, or none, is tried again an hour later, and given up on after a week, as a closed account's notices are.
- **The app**: drops the tool from each item's remembered assistants and hands each card it holds back to the person
  it worked for (liveplanner's [Items](../../../liveplanner/docs/specs/026-plan/items.md#when-its-token-is-revoked)).
  Doing it twice changes nothing, so every retry is safe. It answers `503` with the items it could not reach, so the
  index asks again.

## Folders and defaults

Folders are not per app: one tree per person, and one per team, holding items from any app.

- `GET/POST /folders`, `PATCH/DELETE /folders/:id`: `{id, name, parentId, teamId, ownerId, createdAt,
updatedAt}`; 409 `folder_exists`, `cycle`. Deleting moves children (folders and items) up a level.
- `GET /folders/previews?ids=a,b,…&app=`: what folder cards show of their insides: for each of up to 60 folders
  the person reaches, `{folderId, itemCount, items}` with its 4 newest live items (of `app`, when given) and a count
  that stops at 1000. One batch however many folders; folders out of reach are left out. Each also carries `apps`,
  `{[app]: n}`: how many live items each app keeps in the folder and every folder under it, whatever `app` asks
  (an app acting for a person: its own only), counting at most 1000 items per folder in all; an app with none is left
  out, so `{}` is a folder with no items at any depth (the folder badges, one-explorer.md "What a folder holds, at a
  glance").
- `GET /spaces/previews` is no longer read (Home's Spaces panel is gone, one-explorer.md "Home's layout", 2026-12-01). It
  keeps answering for pages loaded before the dashboard shipped, and goes in a later release.
- `PUT/DELETE /recent-hidden/:itemId`: Hide from Recent and Show in Recent: the person's own; a hidden item
  leaves their `view=recent` and Most Used, and says `hiddenFromRecent: true` everywhere else. A `PUT` for an item
  the person doesn't reach (not theirs, not their team's, no live link they opened) is 404, the same answer as a
  missing one, and writes nothing.
- Favourites are gone ([one-explorer.md "Favourites removed"](one-explorer.md#favourites-removed)): there is no
  `/favourites` route (404) and no `view=favourites` (400). The `favourites` table is gone too
  (`0023_drop_favourites.sql`).
- `GET /placement-defaults`, `PUT/DELETE /placement-defaults/:key`: default folders: where a person's new items
  land when made without a place, per app. The key is the app (`liveplanner`) for every new item of its kind,
  `<app>:kind:<kind>` for one whose first tab is that kind, `<app>:template:<family>` for one made from a template
  family, or `<app>:mode:<mode>` for one that opens in that mode. An intent is `<mode>:<kind>[:<family>]`
  (`draw:diagram`, `plan:board:kanban`), or one word naming a family. `POST /items` with no `folderId` key, no team
  and an `intent` files the item in the first working default of its kind's key, its template's, its mode's, then
  the app's (`placementDefaultKeysFor`); a default in a gone folder or a left team is skipped. The Explorer's
  Default Folders lists the app's entry, the app's modes and kinds (`defaultFolderOptions`), then its template
  families. An explicit
  `folderId: null` is the root chosen on purpose and wins over any default.
- **Mode-only apps** (`MODE_ONLY_PLACEMENT_APPS`, today livediagram): an app that files every new item by the mode
  it opens in alone. Its create tries its mode's key and nothing else (no kind, template or app key, no retired
  keys), and the Explorer lists only the app's mode options (`defaultFolderOptions`), with no app entry and no
  template families, whatever template families the host gives its filters. The intent is still recorded whole.
  livediagram's older app, kind and template keys were carried over and deleted by migration
  `0013_livediagram_mode_defaults.sql`; one written since by an older client is never read.
- **Retired default keys** (`RETIRED_PLACEMENT_KEYS`): a key an app no longer offers an entry for (livehuddle's
  `livehuddle:mode:workshop`, which repeated its app entry, and `livehuddle:template:retrospective`, whose templates
  left) is never dropped. It reads as the app's own key: a create tries it after the app's key, in the list's order,
  and the Explorer shows it as the app's entry while that holds none. Clearing the app's entry clears its retired
  keys too, so the entry says what a create does; setting it leaves them, since the app's key wins.

## Sharing and access

- `GET/POST/DELETE /items/:id/share`, `PATCH/DELETE /share/:code`, `POST /share/:code/extend`,
  `PUT /items/:id/share-password`: the share links, on the index. `ShareLink = {code, itemId,
level, tabId, expiry, expiresAt, createdAt, public}`. Managing them needs the owner or a joined team member.
  A new link's `expiry` is one of `SHARE_LINK_EXPIRIES` (`never`, `week`, `month`, `sixMonths`), `never` when left
  out; any other value is 400 `invalid_expiry`, as a bad `level` is `invalid_level`, never a link that lasts for ever.
  `POST /items/:id/share {public: true}` makes a public link (a Community post's): it never asks for the
  item's share password, and while one is set it opens nothing (404), as if closed.
- The levels a new link may grant are each app's (`APP_LINK_LEVELS`, most capable first) and so is the level a link
  made without one grants (`APP_DEFAULT_LINK_LEVEL`), both in `packages/index-client`: every app offers Editor,
  Participant and Viewer and starts at Editor, except livehuddle, which offers Editor and Participant and starts at
  Participant ([livehuddle Share roles](../../../../livehuddle/docs/specs/013-workspace/share-roles.md#what-a-new-share-offers)).
  `POST /items/:id/share` with a level the item's app does not offer is 400 `level_not_offered`, and so is a
  `PATCH /share/:code` that changes a link to one; a link already holding such a level (made before the app stopped
  offering it) keeps working, opens at its level and can be rescoped to another tab. A public link is always `view`,
  outside the table. The shared Share dialog reads the same table for the item's app: its role picker's card names the
  chosen level (the default at first) and unfolds only the other offered levels, never the chosen one again (owner,
  2026-11-19), and a pass whose level is no longer offered reads "Viewer (Legacy)". A public link is not a pass anyone was
  given: its band reads "Community Post" in the Public pink with the globe (never "Viewer"), it notes that unpublishing
  the post ends it, and it offers no Revoke and no tab choice, since either would break or reshape the live post.
  Each level's card carries a one-line blurb, the same for every app (`LEVEL_PASS` in
  `packages/explorer/src/dialogs/share/parts.tsx`) unless the app words it its own way (`APP_LEVEL_BLURBS`, keyed
  by app and level, read for the item's app): livehuddle's Participant reads "Walks, talks and uses the pieces; adds
  nothing." ([livehuddle Share roles](../../../../livehuddle/docs/specs/013-workspace/share-roles.md#a-participant-walks)),
  and liveknowledge's "Writes and verifies pages. Can't change the style or review period." (an Editor less three
  things, [liveknowledge Share roles](../../../../liveknowledge/docs/specs/013-workspace/share-roles.md)).
- `GET /share/:code`: public: `{item, level, tabId, public}` (`public`: a Community post's link); records the item under Shared for a person who
  opens it, except through a public link (no Shared entry, no "joined" notice, no visit in its History); 401
  `password_required`, 403 `password_invalid` (a public link: 404), and 401 `sign_in_required` or 403
  `domain_not_allowed` through a sign-in rule (below). A password not already found right
  is a guess, limited per visitor's network (10 a minute, before it is checked) and, for a wrong one, per item (30 a
  minute) on every door that takes one (this, `POST /items/:id/grant` and any read with `X-Share-Password`): over
  either, 429 `rate_limited` with `Retry-After` in seconds. Over the visitor's limit that is so even for the right
  one; the item's never turns the right one away, except for a request that names no visitor (an app's server).
- `PUT /items/:id/share-password {password}`: a new password is 6 to 256 characters after trimming
  (`SHARE_PASSWORD_MIN`, `SHARE_PASSWORD_MAX`): shorter is 400 `password_too_short`, longer `invalid_password`; one
  set before the minimum keeps working. Spaces alone, or null, clear it. Setting a new password or changing it holds for
  everyone who came in through a link before: their Shared with me rows go (the item leaves their Shared, Inbox and
  lists), and the app is told to reload every link's sessions (`revoke`, `reason: "rescoped"`, below), so they meet
  the password; entering it records them again. Saving the same password, or removing it, sends no one away.
- `PUT /items/:id/share-sign-in {requireAccount, domains}`: who may open the item's links, one rule over every link
  of the item as its password is (Work Tracker 1330, 1331). Off by default (`requireAccount: false`, no domains): a
  link opens for anyone who holds it, guests included, exactly as before the rule existed. **Require Sign In**
  (`requireAccount: true`) admits only a signed-in liveworkspace account: a guest token or no token is 401
  `sign_in_required`, so no guest session ever starts through the link. **Email domains** (`domains`, up to
  `SHARE_DOMAINS_MAX` (20) names such as `acme.com`) admit only an account whose verified email address
  (`email` with `email_verified: true` in its access token) is at one of them, exactly (`eng.acme.com` is not
  `acme.com`); any other account is 403 `domain_not_allowed`, and a guest or no token 401 `sign_in_required`.
  Domains imply Require Sign In. Both refusals carry `domains` (the list, possibly empty) so the visitor's page can
  say who the item is restricted to, and nothing else about the item. Domains arrive as a list or as typed text
  (spaces or commas between them, a leading `@` and a trailing `.` dropped, lower-cased, repeats dropped,
  `parseShareDomains` in `packages/index-client`); a name that is no domain (one label, a label over 63 characters or
  starting or ending in `-`, a character outside `a-z 0-9 - .`, over 253 characters) is 400 `invalid_domain`, more
  than 20 `too_many_domains`. A rule is checked before the password, on every door a link opens: `GET /share/:code`,
  `POST /items/:id/grant` (so every app's room join, embed and live read), reads with `X-Share-Code`, a person's
  Shared with me reopen and `POST /items/lookup`. The owner and every joined team member reach the item as ever, a
  rule never touching them. An app's server acting for an API token's account (`X-Index-Person`) carries no email:
  through a domain rule it is `domain_not_allowed`; Require Sign In alone admits it. A public link (a Community post's)
  opens nothing (404) while a rule is set, as behind a password, and the Share dialog locks the rule while a post is
  listed. A changed rule holds for everyone already in (any change but turning it off): the
  item's Shared with me rows go and the app reloads every link's sessions (`revoke`, `reason: "rescoped"`), so a guest
  already inside is sent to the restricted page; turning it off, or saving it unchanged, sends no one away. `GET
/items/:id/share` answers the rule as `signIn {requireAccount, domains}` and, for a team item, `suggestedDomain`:
  the domain of the asker's own verified email, unless it is a public mail provider's (`PUBLIC_MAIL_DOMAINS`: gmail.com,
  outlook.com, icloud.com and the like), where it is null; the dialog starts its domain box with it. A team item's
  answer also carries `teamName`, the team's name as the asker's own token names it (its `teams` claim), or null when
  the token names none (a delegated caller); the Team tab says it.
- **The Share dialog's access card**: Password Protection, Require Sign In and Anybody With Email Address Domain are
  three rows of one settings card, a hairline between them and no section rule, each with an icon tile (a lock, a
  person, an at sign), its words and its switch. Password Protection and Require Sign In carry a help icon beside
  their name (a hover card saying what it does, opening the help article), never a Learn More link.
- **The Share dialog's Sign In rows** (`packages/explorer` `SignInSection`), under Password Protection in that card:
  **Require Sign In** ("Only people signed in to a liveworkspace account can open a pass. No
  guests.") with its switch, and beneath it, in the same card, **Anybody With Email Address Domain** ("Only accounts
  with a verified email at these domains, such as @acme.com.") with its own switch, which opens a domain box (several
  domains, spaces or commas between them, `@` optional) with **Save**; a name that is no domain is named under the box
  and Save waits. Once saved the box shows the domains as chips with **Change** and the switch off removes them. The
  domain switch on turns Require Sign In on and holds it there (its switch reads on and disabled, the tooltip saying
  why). For a team item the box starts with `suggestedDomain` (the sharer's own, likely the organisation's). Both
  switches are locked, with the host's reason, while a Community post is listed, as Password Protection is.
- **The Share dialog's Team tab** (Work Tracker 1338): an item in a team (`teamId`) opens the dialog on a **Team** tab,
  first in the tab row (Team, Passes, the host's, Approval); a personal item opens on Passes as before, with no Team
  tab. The tab says everyone in the team, by name (the host's `teamName`, else the share answer's), can already open the item, with nothing to issue, shows the item's own
  address (the editor link a member opens, `itemUrl`) in a read-only field with **Copy Link**, notes that the link
  grants nothing (someone outside the team who opens it sees Not Found), and under it lists **Team Members**: the
  team's joined members (the host's `loadTeamMembers`, read when the tab first shows), each with their disc, name,
  "you" on the reader's own row, email and role (Admin or Member), admins first then by name. Invitations not yet
  accepted are left out, since they can't open the item yet. While it reads, placeholder rows; where the host has no
  read or it fails, the list is left out and the rest of the tab stands. A footer stays at the bottom of the tab
  while its content scrolls: **Sharing outside the team?** ("Issue a pass for non-team members to access this
  <item>.") with **Issue a Pass**, which switches to Passes in one click. The host's own start (`initialView: 'app'`, the Share legend's
  Everyone stop) and the Approval badge still win; Show Me still starts on Passes. Sharing is the owner's and a joined
  member's (no link level grants it), so a link visitor of any level, Editor, Participant or Viewer, never opens the
  dialog and never sees the tab.
- `GET /shared` (with the lens's filters), `DELETE /shared/:itemId`.
- **Publishing is not sharing.** An app that makes an item readable on the open web (liveknowledge's
  [Publish to the Web](../../../../liveknowledge/docs/specs/030-knowledgebase/publishing.md)) makes no share link and
  asks the index for nothing: the public reads a published snapshot the app keeps in the item's own storage, never
  the item, so a published reader is never a link visitor, has no grant, and appears in no Shared, Inbox or History.
  Who may publish is the app's rule (an Editor of the item). A share password, a link's expiry and revoking links
  leave a published snapshot as it is; deleting the item takes it down with the item.
- A connected tab's pass is a share link like these, made by `POST /items/:id/connections` and handed out only by
  `GET /connections/:id` ([connected-tabs.md](connected-tabs.md)).

Who gets what, the rule the grant applies: the owner of a personal item, and every joined member of a team item's
team, edit everything; anyone else needs a live share link (its level, and its tab when it is scoped to one). A
request that comes in through a public link (a Community post's, its code sent) opens at the link's level for everyone,
the owner and the team's members included: the post's viewer and embed are a viewing surface, so its author never
edits there, and the grant, `GET /share/:code` and every door read `view` (owner, 2026-11-10). Without the code their
own access stands, and an ordinary link of theirs opens as their own. A team
item is the team's: the person who made it (its `ownerId`) reaches it as a member like anyone else, so when they leave
or are removed from the team it stops answering to them as owner, in reads, grants, lists and the Inbox alike, and
the team's remaining members (its admins among them) run it. Team membership comes from the `teams` claim of the
person's access token, and from accounts for a team the claim does not hold yet, so the index keeps no copy of teams.

The same rule picks who an app tells about an item: every email, phone notification and notice an app sends to an
item's owner or about an item (a new comment, a form response, a suspended form, someone joining, an action assigned,
a reading reminder) goes only to someone who may read the item now. That is one shared check,
`createItemReaders` in `@liveworkspace/index-app` (`src/item-readers.ts`), never an `ownerId` comparison: the owner of
a personal item may; for a team item, a joined member of the item's team as accounts answers now (its team's people,
never a token's `teams` claim, which a notification sent on someone else's request does not carry and which can be up
to 15 minutes old), and otherwise whoever the index grants the item through a delegated ask (a share link they opened
before). The team read is held for a few seconds per team in the isolate (`TEAM_READERS_CACHE_MS`), so a burst of
form responses or comments makes one accounts call, not one a send; a read that fails is not held, and fails closed
(nobody from the team, the index ask still stands). A departed maker therefore hears nothing more of the item, its
name or what people write in it, unless a share link of theirs still opens it.

## Grants

A grant is a JWT, ES256, signed by the index's own key; its public keys are at `GET /jwks`. An app's API Worker
and its items' Durable Objects fetch them through an `INDEX` service binding (`liveworkspace-index`, `-staging`),
never waiting on the public route unless the binding is missing or throws (a local run without the index), and
check access and guest tokens against accounts' keys through an `ACCOUNTS` binding the same way
([integrating-an-app.md](../002-architecture/integrating-an-app.md#checking-the-token-in-the-api-worker)).
Every other call they make to the index goes through the same `INDEX` binding, with the public route behind it
in the same way: a grant fetched for a caller, an open recorded, what an item pushes, and the routes an API client
calls.

```json
{
  "iss": "https://www.liveworkspace.app/api/index",
  "aud": "liveplanner",
  "sub": "user_… | guest_… | link:<code>",
  "item": "<id>",
  "level": "edit",
  "tab": null,
  "team": null,
  "owner": "user_…",
  "trashed": true,
  "link": "<code>",
  "aliases": ["<collab key>"],
  "iat": 0,
  "iatMs": 0,
  "exp": 0,
  "jti": "…"
}
```

`iat` is when the index signed it in whole seconds, as JWT has it, and `iatMs` the same moment in epoch
milliseconds (`Math.floor(iatMs / 1000) === iat`), so an app can tell a grant from an event of its own in the same
second: liveplanner refuses a grant signed before its plan was purged, a create among them, without refusing the one
the index signs a moment after (Sync Plan's delete then same-id upload). `@liveworkspace/index-client`
`createGrantVerifier` passes `iatMs` on only when it is a whole number inside `iat`'s second, and drops it otherwise. A
grant signed before the index added it, or held from then (a grant lasts ten minutes, and an app may keep one it
was handed), has `iat` alone, so a comparison falls back to whole seconds and treats the purge's own second as the
older rules do.
`team` and `owner` are the item's team and owner as the index has them when it signs. `trashed` is there only for an
item in the Trash (granted to its owner and team alone; a link reaches nothing), so the app answers it as trashed
rather than missing (livediagram: 410 `document_trashed`); `POST /items/:id/grant` says `trashed: true` beside it.
An app never keeps such a grant in its cache, so a restore is seen on the next request. `link` is the share code the
access came through, on every grant a link gave, a signed-in person's included (one who opened the link before reaches
the item again through Shared with no code sent). An app reads link access from it, never from whether the request
carried `X-Share-Code`: the caller can leave a header off, so a link's limits (a Community post's content-only pass,
the owner-only "Add to <Item>") would fall away with it. The header only adds to a grant signed without the claim. The answer names the same code beside the grant (`link`), for the editor's chrome only: an editor that opens an
item by its own address, with no code, takes the visitor's role, tab and code from it, never the owner's
(`openOwnAddress` in `@liveworkspace/workbench/lib/editor-arrival`); the api and the room still read the claim.

**Reopened without the code.** A person whose link is behind a password and who reopens the item by its own address
(Shared with me, Recent, a bookmark) sends no code and no password, so the grant is refused `401 password_required`.
That refusal, and only it, names the link beside the error, `{error: "password_required", link: "<code>"}`, so the
editor can ask for the password: it opens the item through that link (`openShareLink`), which reads the password the
browser remembers under the code and, when there is none or it changed, shows the password gate, never Not Found.
While the gate is up its retries go straight through that link (`openOwnAddress` remembers it per reader and item,
bounded), and the editor's api client does not report that `401` as an error (`isPasswordRefusal`,
`@liveworkspace/workbench/lib/api/core`). It names only the code, never the item's title, owner or anything else, and only to the person the index already
found in `shared_with` for that live link: someone who opened that very link before (and entered the password since
it was last set, which clears `shared_with`). Anyone with no link, a revoked or expired one, a public link, or a
request that sent a code of its own hears what they heard before (`404`, or `password_required` with no `link`; a
`404` may name the item's least link instead, "Opened by its editor address" below). The item's Durable Object
keeps its own copy of both (for its emails, its pushes and its alarm), and takes it from every grant it is handed
(`@liveworkspace/index-app` `createItemHeadSync`), so a guest's merge into an account or a move to another team
reaches the item the next time anyone opens it.

**Opened by its editor address.** An owner often copies the editor's address from the browser's bar, meaning to
send the share link. Whoever opens that address with no access of their own (not the owner, not a member of the
item's team) and no live link in their Shared with me asks for the grant with no code, and is refused `404`. When the
item has a live share link, that refusal names one, `{error: "not_found", link: "<code>"}`, and the editor opens the
item through it (`openShareLink`), exactly as if the visitor had followed the link: through the link's own door
(`GET /share/:code`), so the item's sign-in rule (Require Sign In, its domains), its share password, the link's level
and its tab all hold, and nothing is checked twice or skipped. The link named is the one that gives least: the lowest
level (Viewer, then Participant, then Editor), at one level a one-tab link before a whole-item one, then the oldest. An
expired link and a public link (a Community post's) are never named, nor any link of an item in the Trash or
Archived. With none, the refusal is the plain `404` a missing item answers, so the address alone still reveals
nothing, not even that the item exists. A visitor with no token at all is named the link the same way on their
`401 unauthorized`. Only a person asking for themselves (or nobody) is named one: an app acting for a person, the
Drive mirror and a request that sent a code of its own hear what they heard before. The owner and a team member never
reach it: their own access opens the item as an editor, with no gate or prompt. Item ids are random (UUIDs, or an
app's own random ids), so an item's address is no easier to guess than a link's code, and holding it opens no more
than its least link already does.

`aliases` is there only on a person's grant (never a link visitor's) when guests have merged into them: the collab
key (`collabKeyFor`, `@liveworkspace/api-kit/collab-key`) of each guest in `person_aliases`, newest first, at most 32.
It holds keys, never guest ids, so it gives no id away. An app's room upgrade forwards them beside the session's own
key, so the person's entries from before they signed in read as theirs ([Becoming an account](#guests)). A grant
signed before an alias was recorded lacks it until its next renewal, ten minutes at most.

An archived item is never granted: `POST /items/:id/grant` answers its owner `409 archived` (everyone else `404`,
as for any item they don't reach), and the held grants remember it as the refusal (`refusal(id) === 'archived'`).
Every editor reads that refusal where it would show its not-found card and shows the archived card instead: the
item is archived and can't be opened or edited, with **Change Folder** (to
`/explorer/archived?move=<id>`, which opens the Explorer's Change Folder on it) and **Open Explorer**. An app's
API, MCP and CLI that ask a grant for a person or token (`requestGrant`) answer `409 archived` with a sentence
saying it is archived and how to move it out.

It lasts 10 minutes. The editor fetches it while the item's code loads and asks for a fresh one a minute
before it runs out; the item's Durable Object checks each against the cached keys and drops a socket
whose grant has lapsed without a renewal. Changing a link, a password or a team takes effect within
those 10 minutes; revoking a link also tells the item at once (`POST <app>/api/internal/items/:id/revoke`
`{codes}`), and so does rescoping one to another level or tab (the same call with `reason: "rescoped"`, so the app
reloads the link's visitors into what it now opens rather than send them away), and so does setting or changing the
item's password (every link's codes, `reason: "rescoped"`).

### Carrying a grant to the app

How an app takes the grant is its own business; liveplanner's is the first, and the others follow it:

- **REST**: the editor sends it as `X-Index-Grant: <grant>` beside its `Authorization` (the person's token,
  which still says who is asking). The api checks it offline with `createGrantVerifier` (`aud` the app),
  that `item` is the plan in the path, and the level the route needs (`view` < `participate` < `edit`, a
  `tab` confining it to one tab). A caller without one, such as an API token from the CLI or an AI tool,
  gets one from the index as a delegated caller (above), cached until a minute before it lapses. The item's room
  refuses a cached grant from before the item was archived or trashed ("Where an item stands"), and the worker then
  drops it.
- **WebSocket**: a socket cannot send headers, so the grant rides the upgrade as `?t=<grant>`. A session
  the app opens for a paired tool gets no grant it could read: its ticket is `rt2~<sealed>`, the grant, the pairing
  and the cap encrypted together (AES-GCM, key derived from INDEX_KEY), so the session can neither raise its limits
  nor take the owner's full-level grant out of the ticket and use it bare (`?t=` or `X-Index-Grant`). A room opens
  the seal with the same key. When the pairing ends (unpaired, its token
  revoked, its account closed), accounts asks the index to close its sockets and the index tells each item
  (`POST <app>/api/internal/items/:id/workbench-close` `{pairingId}`, [workbench.md](../011-workbench/workbench.md)).
- **A view-only ticket**: an app may seal a grant with a level cap and no pairing, for a client that may only
  watch the item and must never hold its person's full-level grant: an MCP server's interactive view in a chat
  host (each product's docs/specs/015-api/mcp-server.md "Live updates"). The app answers it for
  `POST …/room-ticket?cap=view`; the ticket is `rt2~<sealed>` like a paired session's, the grant and the cap
  `view` encrypted together, so the room admits it at `view` whatever the grant says, and the grant cannot be
  taken out and used bare. It names no pairing, so nothing closes it by one; it lives as long as the grant inside
  it (10 minutes) and is never renewed in place: the client mints a fresh one, through its own credential, which
  asks the index again. The room stamps such a session as no owner, whoever the grant's person is. Revoking the
  person's access closes it (`person`, 4005) and its next mint is refused; revoking the credential closes it at
  once (below). Every product's api answers it (livediagram, livedocuments, livedesign, liveplanner), each through
  the same two helpers in `@liveworkspace/index-app` (`room-ticket.ts`): `requestedRoomCap` reads `?cap=` (none,
  `view`, or anything else refused with 400 `invalid_cap`), and `isViewOnlyRoomTicketMint` is the one write a
  read-only API token may make besides revoking itself, since the mint writes nothing and admits only a watcher.
- **A token's ticket**: a ticket minted through an API token (a view-only one, or one with no cap at all) is sealed
  with the token's id too (`rt2~`, the sealed facts' `k`), and the room keeps it on the socket. The app notes the room
  at accounts against the token until the ticket lapses (`POST /api/account/internal/workbench/token-rooms`,
  [workbench.md](../011-workbench/workbench.md) "A token's rooms"). Revoking the token closes those rooms through the
  same index door: `POST /api/index/internal/workbench-close {app, tokenId, itemIds}`, and the app's
  `POST <app>/api/internal/items/:id/workbench-close {tokenId}` (`tokenClose` in `@liveworkspace/index-app`),
  which closes exactly the sockets that token's tickets opened (`{match: 'token'}`, 4005). The body names a pairing
  or a token, never both. An app that seals no token answers 404 for `{tokenId}`. Every product's api seals it
  (livediagram, livedocuments, livedesign, liveplanner and livehuddle), each noting the room through
  `noteTokenRoom` (`@liveworkspace/auth-client/workbench-sessions`) and closing through `closeTokenSessions`
  (`@liveworkspace/api-kit/room-access-client`), so revoking a token closes its views in every app at once.
- **Renewal**: the room sends `{kind: "grant-renew", expiresAt}` 30 seconds before a socket's grant runs out; the
  editor answers `{kind: "grant", grant}` with a fresh one (a paired tool's session answers with a fresh sealed
  ticket). A fresh grant saying the same moves the lapse on; one with another level, tab or pairing (a paired
  session's renewal must be sealed to its own pairing, and is held to its cap) closes the socket (4005) so it reconnects as what it now is; none in
  time closes it (4007). Revoking a link closes the sockets that link admitted. Only open sockets count: one the
  room has closed can stay listed until its peer answers the close (a laptop asleep never does), and it has nothing
  left to ask or lapse, so it never sets the room's alarm.

### An item's tabs

`GET /api/<items>/:id/tabs` on the app (`@liveworkspace/index-app` `tabs.ts`) answers `{tabs: [{id, name, kind}]}`
in the item's order, gated like a read of the item (a miss is 404, a grant confined to one tab sees that tab
alone), private and never cached. The Share dialog on liveworkspace.app reads it once per open for its tab picker,
from the address the sites registry gives (`itemTabsPath`), rather than the whole item. The app answers it from its
tab rows alone, never a tab's content: liveplanner keeps each tab's kind beside its stats at every write
(`tab_stats.kind`); every livedocuments tab holds pages, so its kind is null. An app that does not serve it yet
is read whole, as before.

## What an item pushes

Items push only what is derived from their content, from their Durable Object, on idle, at most once a
minute, with retries ([When a push fails](#when-a-push-fails)):

- `PUT /app/items/:id/summary`: `{summary, updatedAt}`. An `updatedAt` more than five minutes ahead is taken as
  now, as an event's `at` is: a clock running fast can't pin the item to the top of every list, where a later push
  could never bring it down.
  `updatedAt` is the item's newest content save, so it is also the item's revision: the index keeps it as the item's
  `content_at`, which only moves forward and nothing else writes, for an approval's Changed Since Approval
  ([approvals.md](approvals.md#changed-since-approval-the-items-revision)).
- `PUT /app/items/:id/collab/:tabId`: the tab's comment threads and actions, replacing that tab's rows:
  `{tabName?, threads: [{elementId, elementLabel, resolved, commentCount, participantIds, mentionedIds,
latestText, latestAuthorName, latestAuthorColor?, latestAuthorId?, resolvedById?, agentIds?, mentionedBy?,
latestAgent?, aiState?, card?, firstAt, latestAt}],
actions: [{elementId, actionId, elementLabel, name, description?, status, assigneeId, assigneeName?, assignerId,
assignerName?, teamId, doneById?, due?, card?, createdAt, updatedAt}]}`. `due` is an action's due day (`YYYY-MM-DD`, a calendar
  day with no zone; absent when it has none, a malformed one dropped, never the push refused): its Inbox row says it
  (inbox-reading.md). The same push makes the event log's
  collaboration events (below); the optional ids say who wrote, resolved or closed. The comment text itself stays in the content, beside what it is about; the index
  keeps what the Inbox needs: the latest comment's opening, the action's note, and the names on it. Shown text
  is cut to length rather than refused. `participantIds` are the people who wrote in the thread themselves;
  `agentIds` the people whose agent (an API token: the MCP, the CLI, a script) wrote in it while they never did. Both
  reach the thread, but only a comment of one's own is "you commented": a question an agent asked with my token
  still waits on me. `mentionedBy` says who mentioned each person: `{[mentionedId]: {id, name, color?}}`, keyed by
  the ids in `mentionedIds`, naming the author of the latest comment that mentioned them (a comment mentioning its
  own author names no one), so a reply in the thread, theirs or anyone's, never changes who mentioned them.
  `latestAgent` names the assistant when the latest comment is an AI's, and `aiState` is `quiet` for a thread only
  AIs wrote in with nothing asked (listed in nobody's Inbox) or `ask` while an AI's comment asking for a response
  is newer than every person's ([inbox-reading.md "AI comments"](inbox-reading.md#ai-comments)).
- The same collab push carries the tab's **suggested edits** where the app has them (liveknowledge: an agent's edit
  waiting on a page, its `030-knowledgebase/insights.md` "Edits suggested by agents"): `suggestions?: [{id,
ownerId, agent, reason, kind: 'replace' | 'append', before, after, createdAt}]`, at most 50
  (`COLLAB_MAX_SUGGESTIONS`, the knowledgebase's own cap), replacing that tab's suggestion rows as `threads` replace
  its threads; absent is none, so an app that has no suggestions never sends the field and a tab whose page is gone
  pushes none. `ownerId` is the person the suggestion waits on: the page's owner, or null for a page with no owner,
  which the index reads as the item's owner. `agent` is who suggested it as the app names them ("Claude"); `before` is
  the passage it replaces (empty for `append`, Markdown added at the page's end) and `after` what it puts there, each
  cut to 2,000 characters (`COLLAB_SUGGESTION_TEXT_MAX`) and `reason` to 500, so the Inbox shows the change without
  holding the page's writing; the whole suggestion stays in the app, which accepts it. A suggestion leaves the Inbox
  with the push after it is accepted or dismissed, or its page is deleted (the tab's push then holds none), and with its
  item when the item is trashed. A suggestion makes no event, no email and no webhook: the app's own Automations hear
  it ("Agent Suggested a Change").
- A collab push always fits the index's body limit (512 KiB, `INDEX_BODY_MAX_BYTES`): the push replaces the tab's
  rows, so it cannot be split, and one over the limit would be refused for good and park the tab's key, stopping its
  Inbox updates. Before sending, the item (`@liveworkspace/index-app` `capCollabPush`) cuts each row as the index
  would (texts to 500 characters, `COLLAB_TEXT_MAX`; each id list to its first 100 distinct ids, `COLLAB_PEOPLE_MAX`,
  where the index refuses more), keeps the newest 500 threads and 500 actions, then keeps threads and actions
  together, newest first, while the push's JSON fits the limit, and leaves out every older row. The order is fixed
  (time, then ids), so the same tab always pushes the same rows. A push that leaves rows out logs
  `[outbox] collab capped` with the item, the tab and the threads and actions kept of each (`drainIndexOutbox`), so a
  tab whose Inbox shows only its newest rows can be seen in the Worker's logs.
- A collab push is one request, never paged (Work Tracker 870, decided 2026-11-15). Nothing in production reported a
  capped push before the log above: the public telemetry summary has no outbox or collab-cap signal, and the index
  logs a refused push only once it is parked. By the design the byte cap only bites a tab already at hundreds of rows:
  with real ids (about 36 characters) and every text at its full 500 characters, a thread or action is about 1.1 KB
  (1.5 KB for a card's, which carries its board), so a push keeps at least its newest 340 rows (about 470 on a tab's
  own elements), and shorter texts keep more, up to the count caps of 500 threads and 500 actions, which leave older
  rows out anyway. The 17 threads of the synthetic worst case need 100 distinct 120-character ids on every row. A paged push would have to apply its
  pages atomically (a push replaces the tab's rows, so a half-applied set wipes part of the Inbox) and run old and new
  apps side by side during a deploy. Until the log shows real tabs losing rows, that risk buys nothing.
- Cards and their threads go under the tab id `~cards` (`COLLAB_CARDS_TAB`): each card assigned to someone is an
  action whose `elementId` is the card's id, and each of a card's comment threads a thread whose `elementId` is the
  thread's own id (unique across every item) and `elementLabel` its title, both with `card: {id?, key, ref?, type,
typeLabel, title, board: {tabId, elementId, title, tabName} | null, column?: {name, color?, done} | null, start?,
due?}` (`ref` the card's number as its plan shows it, its card type's prefix and its number, `WI-100`: the app
  works it out from the plan's card types as it pushes, since nothing reading the index across items has them; a
  reader shows `ref`, else `#` and `key` (`#100`), so a row pushed before refs, or by an app with no prefixes, reads as
  before; a prefix of 1 to 6 upper-case letters and digits starting with a letter, `-`, then `key` itself, else
  dropped, never the push refused; `start` and `due` the card's Start and Due days, `YYYY-MM-DD`, on an assigned card's action, for the person's
  calendar feed below; absent when the card has none, and a malformed one is dropped, never the push refused; `board`
  is where the row opens it; null when no board shows it; `column` the column on that board holding the card's
  status as of the push: its name, its colour (`#rrggbb`) when it has one, and whether it is a done column; null or
  absent when no column holds it, as on an All Cards board, or when the column is gone; `id` the card's id, given
  when the row's `elementId` is not the card's: a thread's). The item pushes again whenever a card moves, a
  board's columns change or the card goes, so the column is the card's current one, never the one it had when the
  comment was written. A
  thread on several of an item's cards is pushed once, on the first; a thread shared between items (a card thread on
  cards in two plans) is pushed by each, and the Inbox lists it once (below). An app whose cards name people by a hash matches it to a person id before pushing
  (`@liveworkspace/index-app` `cardsCollabPush`); a card whose assignee it cannot name is left out. A card may
  name several people to tell (liveplanner's notifying Person fields): one action a person, under the card's id as
  `actionId` for its Assignee and `{card id}~{field id}` for another field (a person two fields name is told once,
  by the first), so a card that names one person reads as before.
- A part of an element with a thread of its own (a liveplanner Sheet cell, docs/specs/029-sheets/sheet.md "Cell
  comments") is pushed as a thread whose `elementId` is `<elementId>:<part>`, at most 128 characters as any id
  (`INDEX_ID_MAX`, `@liveworkspace/index-client/constants`). The
  row's link carries that key as `el`, for the app to open the part; the reading pane matches it to the listed
  thread whose `elementId` and `cell` make it, and replies with that `cell`.
- `PUT /app/items/:id/forms/:tabId`: `{form: {heading, boardTabId, responses, latestAt, code?} | null}`: a form's
  heading, the tab its responses land on, how many it has taken and when the last came; `null` takes it off the
  Inbox (deleted, or the tab gone). Pushed by the app's server when a response lands, the form is published,
  deleted or renamed. `PUT /app/items/:id/forms/:tabId/seen`: `{personId, seen}`: that person has seen the
  first `seen` responses (a count only grows). Opening the form marks every response so far seen; publishing
  marks them seen for the publisher. `code` is the live link's public code, sent when the link is published
  (before anyone is given it); a push without one keeps the code held, and `null` drops it with the row. A push
  queues nothing for the item's connections: a rule's Form Response trigger says it, in the item's own room
  ([webhooks.md "No event subscriptions"](webhooks.md#no-event-subscriptions)).
- `GET /app/forms/:code`: `{itemId, tabId}`: the item and tab a live form's code names, for the app that pushed
  it (404 otherwise), so the app's Worker routes a public form request to its item without a table of its own
  (`@liveworkspace/index-app` `createFormPlaces` caches the answer a minute). `GET
/app/items/:id/forms/:tabId/seen/:personId`: `{seen}`: how many of the form's responses that person has seen
  (0 when none), for the app's own unseen count.

- `PUT /app/items/:id/updates`: `{updates: [{id, tabId, tabName, kinds, actors, actorCount, count, firstAt,
latestAt, people}]}`, the item's whole set of **updates** (what changed on a page someone watches, within its hour:
  liveknowledge's [Watching](../../../../liveknowledge/docs/specs/030-knowledgebase/watching.md)), replacing what the
  index held for the item; an empty list clears it. At most `UPDATES_PUSH_MAX` (50) updates, each: `id` (1 to 128
  characters, unique in the push), `tabId` and `tabName` (the page, its name cut to 200 characters), `kinds` (1 to 6
  distinct of `saved`, `review_due`, `approved`, `rejected`, `moved`, `deleted`, in the order they first happened),
  `actors` (who did it, newest first, at most `UPDATE_ACTORS_MAX` (5) `{id, name}`, a name cut to 80 characters; empty
  for a review that came due, which nobody did), `actorCount` (how many people in all, at least `actors.length`),
  `count` (how many changes it folds, at least 1), `firstAt` and `latestAt` (epoch ms, `firstAt` <= `latestAt`), and
  `people` (whom it is for: 1 to `UPDATE_PEOPLE_MAX` (200) distinct account ids; the app leaves out anyone whose own
  change is all it holds, and anyone who started watching after it). 204; 400 `invalid_updates` naming the first
  fault; 403 `wrong_app`; 404 for an item the index does not hold. One batch replaces the item's `item_updates` and
  `item_update_people` rows. A push asks nothing of the event log and of the item's connections.
- `PUT /app/items/:id/events`: `{events: [{type: 'edited', actorId, actorName?, agent?, at}]}`, up to 100: who
  wrote to the item and when, for its History and Most Used. Each person's `edited` lands on one event per
  item and UTC day (a later report moves its time on), and counts that day as one of their use days (one open
  when the day has none yet, so an item only edited still reaches Most Used; it never adds to a day's opens). Every app sends one per person who wrote since its last push, with the time of their latest
  write. A write an agent made for the person (Work Tracker 1381: any request with an API token, through the MCP
  server, the CLI or the API) is sent apart, with `agent: {name, via}`: the agent's name (its client's, else the
  token's, trimmed, control characters dropped, at most `ITEM_AGENT_NAME_MAX` (80) characters, longer cut) and the
  door it came through, `via` one of `ITEM_AGENT_VIAS` (`mcp`, `cli`, `api`). It lands on an event of its own per
  person, agent, item and UTC day, its detail `{agent, via}`, so the person's own edits and each agent's never merge.
  An `agent` that is not that shape refuses the push (400 `invalid_events`); one left out is the person's.
- `PUT /app/items/:id/card-moves`: `{moves: [{cardId, cardKey, card, from, to, actorId?, actorName?, at}]}`, up to
  100: a plan's cards that changed status (liveplanner), once sent to the plan's webhooks. It answers 204 and does
  nothing, for the item's own app, until liveplanner stops pushing them
  ([webhooks.md "No event subscriptions"](webhooks.md#no-event-subscriptions)).
- `POST /app/items/:id/automation-sends`:
  `{sends: [{key, webhookId, rule, subject?: {ref?, title, url} | null, card?: {key, ref?, title, url} | null, text, at}]}`,
  up to 5, from the item's room, in any app, as an automation rule runs: each queues one `automation` delivery on the
  named connection of this item
  ([webhooks.md "Automation sends"](webhooks.md#automation-sends)). 200
  `{results: [{key, queued: true} | {key, queued: false, reason, code}]}` in the order sent, `code` one of
  `webhook_not_found`, `webhook_paused`, `webhook_full`; 400 `invalid_sends`; 403 `wrong_app`.
- `DELETE /app/items/:id/connections/:connectionId?tab=<tabId>`: a connected tab has left its host
  ([connected-tabs.md "Removing"](connected-tabs.md#removing)). The host's tab delete writes an outbox key for it
  (`connection_left`, keyed by the connection id and the tab id together) in the delete's own transaction, so a
  removal the index does not take is tried again as any push is. 204 whether or not it matched.

### When a push fails

The item keeps a key per thing it owes in its outbox (`@liveworkspace/index-app` `outbox.ts`), and each key counts
its failed pushes (`attempts`) and when it may go again (`retry_at`). A row stored before they existed reads as 0,
never tried.

- **Done.** A push that succeeds, and a 404 (the index does not hold the item, never made there or purged), deletes
  its keys.
- **Final.** 400, 403, 413 and 422 say the push itself is wrong (malformed, not this app's to write, too large,
  unprocessable): sending it again changes nothing, so its keys are parked at once.
- **Tried again.** Anything else (401, 408, 429, 5xx, a network failure, and a media push that fails) keeps its keys
  and counts the attempt. A key waits a minute after its first failure, doubling each time, at most an hour
  (`retryDelayMs`). An answer with `Retry-After` (seconds, or an HTTP date; the index's client keeps it on the
  `IndexError` as `retryAfterMs`) waits the longer of the two, and never more than an hour (`RETRY_MAX_MS`), so a
  huge header cannot stall a key; one that does not parse is ignored (`failureDelayMs`).
- **Parked.** A key that failed 12 times (`OUTBOX_MAX_ATTEMPTS`, about six hours of trying) is parked too. A parked
  key stays stored and is left out of every drain, with a log line (`[outbox] parked`, its reason, kinds and count).
  The next write to the same thing (a save for the summary, an edit for its tab, a person's next write, an image
  placed, a Community post listed, hidden or taken down) deletes it and writes a fresh key, which starts again at 0.
  Every trigger that keys a change does so by delete-then-insert, never `INSERT OR IGNORE`, so a parked key never
  swallows a change.
- **Retried after a healthy drain.** A drain in which every push succeeded (none failed, at least one key done) says
  the index is healthy again, so the parked keys whose wait is over go back in: each gets one more try (its
  `attempts` set to one short of the limit, its wait cleared) in the next drain, at the usual pace. One that succeeds
  is done; one that fails is parked again at once. A key may go back in at most once every 24 hours
  (`PARKED_RETRY_MS`: parking sets its `retry_at` that far ahead), so a key the index keeps refusing never loops.
  Keys an outage parked (a summary, a tab's Inbox rows) are delivered once the index answers
  again, with no route to call and no write needed. There is no internal route for it.
- **Parked rows are bounded.** A parked row older than 30 days (`PARKED_KEEP_MS`, counted from when it was first
  parked, `parked_at`) is dropped, and an item keeps at most its newest 500 parked rows (`PARKED_KEEP_MAX`), so a
  lasting refusal (a card moving every few minutes under a 4xx) cannot grow the table without end. Both run with the
  drain's settle, in the same batch as the healthy drain's retry.
- **The next-due read** (`outboxDueAt`, run after every write) reads the earliest wait of the keys not parked through
  an index on `(attempts, retry_at)`, so its cost follows the keys owed, never the parked rows beside them.
- **The schema step** (`outboxParkingStep`, each app's room schema): adds `parked_at` (and `attempts` and `retry_at`
  where a room lacks them, as a room whose version ran ahead of its columns can), the `(attempts, retry_at)` index,
  and stamps the rows parked already with the time it runs, so they are dropped 30 days on. It asks SQLite which
  columns exist before each ALTER, so it is safe on a room made before the retry columns, and runs once by the
  room's version row. An app opts its drain in to the retry and the bounds (`tendParkedOutbox`) in the same change as
  the step.
- **The room's alarm** drains on idle and at most once a minute, and never before the earliest key's wait is over;
  a drain sends only the keys whose wait is over, so a key in backoff never holds back a fresh one. With nothing
  owed but parked keys, the alarm is not set for the outbox at all; the next write's drain, if healthy, is what lets
  them back in.
- **The room's one alarm** is the earliest of everything the room has due (the outbox, its shared tabs, grants to ask
  for or lapse, the Community check, upkeep), and never sooner than a second from now, whatever is due
  ([architecture.md](../002-architecture/architecture.md#a-durable-objects-alarm)).

A tab shared between items (each app's `tab-<item>-many-to-many.md`) keeps the same count on `share_outbox`: a
send the other holder fails waits a minute, doubling, at most an hour, and is parked after 12 failures
(`[tab-shares] parked`); the next write to the tab replaces it. The other holder is called only when a key is due,
never every minute.

### A shared tab stays in one scope

A tab shared between items never crosses from one team into another, or between a team and someone's own items:
its holders are all items of one team, or all personal items of one owner. Each item's **scope** is the index's:
its team when it has one, else its owner.

- **Linking** (`@liveworkspace/index-app` `linkSharedTab`) compares the scopes the two grants carry (`team`,
  `owner`) and refuses a link between items in different scopes with `403 {error: "different_scope"}`, before it
  reads or writes anything. A grant on a personal item that does not name its owner (one signed before grants
  named it) is refused the same way. The editor's Add to row offers only items in the same scope as the one the tab
  is in, and its error toast says why when the api refuses one anyway.
- **Sending.** Before a drain sends a `body` or a `join` to another holder, it asks the index for the scopes of
  this item and of every holder the drain is about to call, in one `POST /app/item-scopes`, and keeps each answer
  for a minute (`SCOPE_CACHE_MS`), so a drain makes at most one index call however many messages it sends, and
  none while its answers are fresh. A holder whose scope is not this item's is **detached**: its `tab_shares` row
  and everything waiting for it about that tab are dropped, it is sent a `leave` (best effort) so it drops this
  item in turn, and the room logs `[tab-shares] detached` with both items and the tab. Nothing of the tab is sent
  to it. Both keep the copy they hold as an ordinary tab of their own, no longer in step. This catches a link made
  before the rule, a personal item that changed owner, and an item moved into another team (or out of one) within
  a minute of the move, the next time either side writes the tab; while neither writes, nothing crosses.
- An item the index does not know (purged, or another app's) is not judged here: the holder's own `gone` drops it.
  When the index cannot be asked, the drain sends nothing that needed the answer: those keys wait and are tried
  again like a failed send. An app with no index key (local tests) skips the check.
- The holder receiving a body does not ask again: every holder runs the same check before it sends.

`POST /app/item-scopes` takes `{ids}` (1 to 100 item ids, `ITEM_SCOPES_MAX`) with the app's key and answers
`{scopes: [{id, team, owner}]}` for those of the ids that are items of the calling app, in the Trash or not; an id
it does not know, or another app's, is left out. Read only.

## The migration's handoff

For a browser's Local only documents from the old livediagram.app ([docs/migration.md](../../../../docs/migration.md)
step 6): livediagram's api splits one and hands each part that belongs to another app to the index, which makes
the item for the person and has that app write it.

- `POST /app/migration/handoff`, with **livediagram's** key (`X-Index-App: livediagram`; any other app's key is
  403 `wrong_app`) and `X-Index-Person: <the caller>`. On this route alone the person may be a guest
  (`guest_<uuid>`) as well as an account, since a Local only document's owner usually is one; `X-Index-Teams` is
  ignored. A missing or malformed person is 401.
- The body is `HandoffRequest` (`@liveworkspace/migration`): `{app, title, payload}`, where `app` is
  `liveplanner`, `livedocuments` or `livedesign`, `title` an item title, and `payload` a `MigrationRoomPayload` for
  that app (`v: 1`, `payload.app === app`, `payload.id` an id). Up to 32 MiB (413 `payload_too_large`); anything
  else is 400. Limited to 60 a minute per person (`MIGRATION_LIMITER`; absent, not limited): 429 `rate_limited`.
- The index makes the item as `POST /items` would: `id` the payload's, the given app's kind, owned by the person,
  no team, no folder (the top of their space, `p:<person>`), `source: 'import'`, created and updated now, with
  its `created` event in the same batch. An id already taken is 409 `item_exists`; one whose purged item's content
  is still in its app is 409 `item_purging` ("Purging").
- Then it calls the app's migration door, `PUT ${APP_ORIGIN_<APP>}/api/internal/items/:id/migration`, with that
  app's key, the payload as the body (`ownerId` set to the person and `teamId` to null, whatever was sent), and
  30 seconds to answer. If the app fails, the item row is deleted again (its events go with it) and the
  answer is 502 `migration_failed`. Otherwise `{id, app}` (201).

## The Google Drive mirror

The index's half of [drive.md](../005-drive/drive.md) "Contracts > The index" (`apps/index/src/drive.ts`):

- `PUT /app/people/:id/drive` and `DELETE /app/people/:id/drive` (`204`) set and clear the person's
  `drive_mirrored` flag; `GET` answers `{ mirrored }`. With `INDEX_KEY_DRIVE` only (an app's key is 401, and the
  Drive key opens no other `/app` route); a guest id is 403.
- **The change signal.** After any request that changed a flagged person's personal item or folder, the index
  calls its `DRIVE` service binding after the response (`waitUntil`): `POST https://drive/app/changes`
  `{ personId, at }` with `Authorization: Bearer <DRIVE_KEY_INDEX>`, once per person per request. What counts: an
  item made, renamed, moved (between folders, or into or out of a team, which signals its personal owner),
  trashed, restored, copied or purged (one by one, the Trash emptied, or the daily sweep, which also signals for
  the empty items it trashes), a folder made, renamed, moved or deleted, a guest's work merged into the account,
  and a summary push that raised the item's `updatedAt`. A team's item or folder never signals. The request
  collects the people it touched; one primary-key read of `drive_people` picks out the flagged ones. A failed
  call is logged (`index: drive-signal failed`, with the status) and dropped. Without the binding nothing is
  read or sent.

## Notices

What the index tells an item's app, and answers it, for the app's notification emails
([accounts.md](../003-accounts/accounts.md) "Notification emails"). The index sends no email: it says what happened, once,
after the change is written and off its own request's path (`waitUntil`). A notice that can't be delivered is
logged and dropped; an email is best-effort. Types and helpers are in `@liveworkspace/index-client`
(`notices.ts`); the index side is `apps/index/src/notices.ts`.

- `POST <app>/api/internal/items/:id/notices`, with the app's key, `{type: 'shared', actorId}`: someone made a
  share link on the item (the app's first-share milestone).
- The same, `{type: 'joined', personId, level}`: a person (an account or a guest) came into the item through a
  share link for the first time, whether by resolving the link's code or by opening the item with it. Read in
  the same batch as the `shared_with` write, so a person's first time is told once however the two doors race;
  the owner and someone with no identity are no one joining. The app decides who that emails (liveplanner: the
  owner, for an account visitor only).
- The same, `{type: 'access_requested', …}` and `{type: 'access_granted', …}`: someone asked for access to the item,
  and a manager granted it ([request-access.md](request-access.md#the-emails)).
- `GET /app/people/:id/count?limit=`, with the app's key: how many items that person has made in the calling
  app, the Trash's included, counted up to `limit` (1 to 1000, default 1000) → `{count}`. One walk of the
  owner index that stops at the limit, so an app asking whether the tenth was just made (`limit=10`) pays the
  same however many the person has. `countOwnedItems` makes the call.
- `POST /app/community/states`, with the app's key, `{posts: [{id, code, owner}]}` (1 to `COMMUNITY_STATES_MAX`,
  100): where each Community post's item stands, for the Community's sweep
  ([community.md](../007-community/community.md#the-sweep)) → `{states: [{id, state}]}`, one per post asked, in
  order. `gone`: no such item, another app's, archived, owned by a closed account (`deleted`), or its link `code` is
  no longer the item's; `away`: in the Trash, or its owner is not `owner` (unless `owner` is a guest: only the
  migration made guests' posts, and the index re-owns a guest's items to the account it becomes); `closed`: in a team or behind a share
  password; else `public`. Two reads (`items` and `share_links` by primary key, each one `json_each` parameter),
  whatever the number asked; nothing is written. The app's `communityStates` makes the call.
- `POST <app>/api/internal/items/community-states`, with the app's `COMMUNITY_KEY` (and no other key): the same
  question, from the Community service, which holds that key but no index key. The app's door
  (`@liveworkspace/index-app` `handleInternalItems`, `communityKey` and the `communityStates` handler) checks the body
  and passes it to the call above; an app without the key or the handler answers `404`.

## The event log

A short-lived record of what happened to items, kept 30 days (`EVENT_RETENTION_MS`). It is not a view of its own: it
feeds each item's History and its team's audit log
([team-audit-log.md](team-audit-log.md)), and an `edited` report counts towards Most Used. The audit log keeps its own
copy for a year, so the sweep never cuts it short.

- The index records `created` (with `source` when an AI or import made it, `agent` and `via` when an agent's API
  create named itself, as `POST /items` `agent` says, `copiedFrom` for a copy),
  `renamed` (`from`), `moved` (`folderName`, `teamId`, and `fromTeamId` when it changed team), `trashed`, `restored`,
  `shared` (`level`) and `unshared` in the same batch as the change. An approval request, decision or
  cancel records `approval_requested`, `approval_approved`, `approval_changes_requested` or `approval_cancelled`
  ([approvals.md](approvals.md#history-and-the-team-audit-log)). An empty item its app tidies away
  is not news. An item created with `synced: true` (kept offline in one browser, put back under its own id) records
  `synced` instead of `created`. An item taken offline for good (`DELETE /items/:id?permanent=true&reason=offline`)
  leaves no event: it is gone, and so is its History. A joined teammate taking a team item offline sends the team's
  copy to the team Trash (`trashed`) instead, since from the team's side it is a deletion.
- From each collab push, in the batch that replaces the tab's rows, the index compares the tab with what it
  held: a thread with more comments is `commented` (`text`, `count`, `reply`, `on`), one turned resolved
  `comment_resolved`, an action or open card with a new assignee `action_assigned` (`action`, `assigneeId`,
  `assigneeName`), one turned done `action_done`. Each id is made from what it says, so a push sent again records
  nothing new, and nothing dated before the item was made (a copy's threads) is news. At most `COLLAB_EVENTS_MAX`
  (100) a push, the newest. A deleted comment's words leave the log with it: a thread with fewer comments than it
  held drops its `commented` events past its count, and a thread that is gone drops its `comment_resolved` too (never
  read from a push at the thread cap).
- `opened_by_visitor` and `copied_by_visitor`: someone who came in through a share link, in the item owner's History
  alone. An open (a grant through a link) is one event per visitor, item and UTC day, its time moving on; a copy
  through a link is one per visitor and item. The actor is the visitor's account or guest id, or null for one with
  no identity (known by the link they came in through). Written off the response path, an open at most once a day
  per isolate.
- Apps report `edited` (above): a person's, or an agent's for its person, with `agent` and `via` in its detail.
  An event's `detail.agent` is how History tells an agent's doing from its person's (Work Tracker 1381); an event
  without one (a person's, or any recorded before agents were named) is the person's. No backfill: events last 30
  days.
- No event is handed to the item's connections: they hear nothing by themselves
  ([webhooks.md "No event subscriptions"](webhooks.md#no-event-subscriptions)).
- liveworkspace accounts reports its teams' events, `POST /internal/events {events}` with its key (up to 100, each
  `{id, type, actorId, actorName?, title, detail?, at}`): `team_invite_sent`, `team_joined`, `team_declined`,
  `team_role_changed`, `team_member_removed` (`left` when they left) and `team_renamed` (`from`), each naming its team
  in `detail.teamId`. Their app is `liveworkspace` (`PLATFORM_APP`). Accounts writes each to an outbox in the batch
  that makes the change and sends them after the response, resending until the index takes them; the ids make a
  resend change nothing. The index quietly drops the kinds it no longer keeps (`team_deleted`, `token_created`,
  `token_revoked`, `token_expiring`) and ignores `scopes`, so events an older accounts Worker left waiting in its
  outbox are taken, never refused.
- The team-level events among these (a team's own; and on a team's items `shared`, `unshared`, `moved` into, out of
  or between teams with `fromTeamId`, `trashed` and `restored`) are also copied, in the same batch, into the team
  audit log its admins read, kept a year ([team-audit-log.md](team-audit-log.md)). A share link's `shared` carries
  `public` for a Community post's.
- The daily run deletes events older than `EVENT_RETENTION_MS`, oldest first, through the events' time index, in
  bounded chunks (`EVENT_SWEEP_CHUNK`, 500, a statement and at most `EVENT_SWEEP_ROUNDS`, 40, a run: 20,000 events); a backlog past
  that waits for the next day. Deleting an event deletes nothing else: its audit rows keep their own copy.
- `GET /items/:id/history?limit=&cursor=`: `{events, nextCursor}`, one item's events of the last 30 days, newest
  first. `limit` `HISTORY_PAGE` (30) by default, at most `HISTORY_LIMIT_MAX` (100) (400 `invalid_query`; a bad
  cursor is 400 `invalid_cursor`). Only someone who reaches the item directly (its owner, or a member of its team)
  reads it, the Trash and Archived included; anyone else, a link visitor among them, gets 404 as for an item they
  can't reach. `opened_by_visitor` and `copied_by_visitor` show only to the item's owner, and an old `favourited`
  event (from before Favourites were removed) to nobody. Each event: `{id, app, type, actorId, actorName, itemId, title,
detail, occurredAt, item}`, `title` being the item's name then and `item` the item as it is now. One statement: a
  range of the events' item index (`item_id`, then time), at most `limit + 1` rows plus the few the person may not
  see.

The index keeps no names of people. An event shows its person as "You" to them; to anyone else, by the
name an app reported, or as a teammate.

## Inbox

`GET /inbox?app=`: `{threads, actions, forms, accessRequests, shares, suggestions, updates, calls}` across every app: open actions and cards assigned
to or by me; unresolved threads (an element's or a card's) on my items, where I commented, or where I am
mentioned; and forms with responses I haven't seen on items I own or reach through a team (not through a
link; and open access requests on items I manage ([request-access.md](request-access.md#in-the-inbox)), and my own requests granted lately (`shares`, [inbox-notices.md](inbox-notices.md#shares-in-the-inbox-read)), which no list row draws (an access request's row is below); all limited to items I can reach (through a link scoped to one tab, that tab's threads and actions and the
cards on its boards alone). Each row carries `app`, `itemId`, `itemTitle`, `itemTeamId`, `tabId`
and `tabName`, so opening it goes to that app; a thread says why it is there (`mentionsYou`, `youCommented`,
`onYourItem`), who wrote last (`latestAuthorId`, null when the app did not say) and, when I am mentioned, who mentioned
me (`mentionedBy`: `{id, name, color?}`, null when the app did not say). One read is three indexed queries in one batch: about 18 ms with 2,000 of my items among 22,000,
each with a form, a thread and an action (measured when a fourth, the old Timeline count, rode along).

The Explorer shows it as a list and a reading pane (`packages/explorer/src/explorer/InboxPane.tsx`), the same
component on the page and in every editor's panel:

- **Every app's rows, everywhere** (the owner, 2026-11-24, Work Tracker 1404: "make the inbox show inbox items from
  all apps not a single app, in explorer panel and pages"). The Inbox reads `GET /inbox` with no `app`, on the
  Explorer page (liveworkspace.app's and each app's) and in every editor's panel alike, so what waits on me in any
  app is in each. The header's app filter (this app or All) does not apply to it and is not drawn on the Inbox view,
  on the page or in the panel's header row; it still scopes every other view, and is back as the view changes.
  Every row, and the reading pane, shows the logo of the app the row opens (`AppMark`, its Living Prism in that
  app's colour, named for a screen reader and in its tooltip: "Diagram in livediagram"), always, so it is plain
  where a row goes; a row of another app opens at that app's address. The counts follow the list: the page's
  sidebar, the panel's rail and the editor's Explorer button count every app's rows
  ([inbox-notices.md "The count"](inbox-notices.md#the-count)).

- **Apps without an Inbox.** An app can have none: `APPS_WITHOUT_INBOX` (`packages/explorer/src/inbox-apps.ts`, read
  through `appHasInbox(app)`, like `APPS_WITHOUT_MCP`) holds livehuddle, which removed comments and actions (Work
  Tracker #714). Its Explorer, on its own address and in its editor's panel, shows no Inbox row in the sidebar, no
  section or count on the rail, no Inbox pill on Home, and never fetches `/inbox` (`useInbox` with `enabled` false). A
  remembered Inbox section, or an `/explorer/inbox` address, opens Home instead. The other apps keep the Inbox as
  below. The Inbox rows livehuddle pushed before it stopped (its comment threads, with the people in and mentioned in
  them, and its actions) are cleared once, by a cleanup only a person runs (`liveworkspace/apps/index/scripts/
livehuddle-inbox-cleanup.sql`, Work Tracker 736): it deletes the `collab_threads`, `collab_thread_people` and
  `collab_actions` rows whose `app` is livehuddle and nothing else, emits no event, and changes nothing a second
  time.

- **How a row reads, opens and is acted on** is [inbox-reading.md](inbox-reading.md): four lines (who and what
  happened, what it is, the words, the app and item), an unread dot, the whole thread in the pane, Reply and Resolve
  on every app's threads from every page, read state kept by the index and Mark All Read, and how AI comments reach
  it (Work Tracker 1466, Work Tracker 1472). What follows is the rest of the contract.
- **The list.** Every row newest first, under **Today**, **Earlier This Week** (the six days before) and **Older**.
  A card thread read through two items (shared between plans) is one row: its newest copy.
  Each row is three lines: who is behind it (who assigned it, who it waits on, who mentioned me, who wrote last;
  never me on a mention: a thread that names no one who mentioned me, and whose latest comment is mine, reads
  **A teammate**; semibold when it asks something of me: mine to do, a mention, a thread on my item, new responses), with its age ("12m", "3h", "2d", then
  the date); what it is (the action, the card's number (its `ref`, `WI-100`, else `#100`) and title, a card thread's title, the element a thread is
  on, the form's heading), and for a Plan card's row (a card, or one of its threads) the card's status chip after
  the title: its column's name on its colour's dot (a done column's without a colour is green, any other's grey),
  the tooltip naming it ("Status: In Progress"), no chip when the card's column is unknown;
  and why it is here as an icon and words (**To do**, **Waiting on Bo**, **Mentioned you**, **On your plan**,
  **Replied to you** or **You replied**, **Your agent wrote** for a thread only their agent wrote in,
  **6 new responses**), then the logo of the app it opens (its Living Prism, on every row) and
  the item's name, and the teal **Offline** pill for an item only this browser holds. The chosen row has a
  brand edge on its left. Rows are an ARIA listbox: focus stays on the list while j/k or the arrows move the choice.
- **The filter dropdown**: **All**, **My Actions** (assigned to me, a self-assignment included),
  **Assigned by Me** (waiting on others), **Comments** (mentions, threads on my items, threads I replied in) and
  **Form Responses**, each with its count. The choice is kept per viewer on this device
  (`liveworkspace:explorer-inbox-filter:<viewer id>`), as the Explorer keeps its other view choices. It is the
  header's one filter (the Inbox has no app filter: it lists every app's rows). It is one compact dropdown
  (`Select`, `@liveworkspace/ui`, a native select named **Inbox filter**) in the pane's header row, on the right,
  in the editor's panel and on the page alike (one style, no chips), each option reading its
  name and count ("My Actions (3)"), so the pane keeps one quiet row of controls; it shows only while the list does.
  **Access Requests** joins them while there is an open request on an item I manage (or it is the choice), so
  someone who never shares never sees it.
  Each change is `Activity·Changed` (`All`, `MyActions`, `AssignedByMe`, `Comments`, `FormResponses`,
  `AccessRequests`).
- **Access requests** ([request-access.md "In the Inbox"](request-access.md#in-the-inbox)): a row per open request
  on an item I manage, **Asked for access** by the requester, **Wants access**, counted in the badge; its pane quotes
  their note and offers **Share as Viewer** (the level menu beside it), **Decline** and Open in the app. Its verbs
  are the index's own (`grantAccessRequest`, `declineAccessRequest`), on every page with the Inbox.
- **Suggested edits** (Work Tracker 1362): a row per
  pending suggested edit on a page I own (`ownerId` mine, or null on an item I own), on a live item I still reach,
  newest first, at most 100. `InboxSuggestion` is `{app, itemId, itemTitle, itemTeamId, tabId, tabName, suggestionId,
agent, reason, kind, before, after, createdAt}`. Its row reads the agent ("Claude"), **Suggested an edit** with the
  violet pencil, and the page (`tabName`); it is counted in the badge, as it asks something of me. Its pane names the
  agent and when, quotes the reason, and shows the change as the lines it removes (struck, rose, a minus) and adds
  (blue, a plus), with **Accept**, **Dismiss** and Open in the app, which opens the page with the suggestion's popover
  open (`ItemPlace.suggestionId`, written `#t=<tab>&suggestion=<id>` by `placeHash`). Accept and Dismiss go through the
  app's own suggestion routes, as Reply and Resolve go through its comment routes: liveknowledge's `POST
/api/documents/:id/suggestions/:suggestionId/accept` and `…/dismiss`, a person's alone (an API token is refused
  `needs_a_person`) and an Editor's (403 for anyone less, said in the pane: "Only an Editor can accept or dismiss
  this."); a suggestion whose passage changed since answers 409 `suggestion_stale`, said in the pane ("The page has
  changed since this was suggested. Open the page to make the change by hand, or dismiss it."), and the row stays. A
  row done here leaves the list at once (`settle`), as a resolved thread does. **Suggested Edits** joins the filter
  while one is listed (or it is the choice), as Access Requests does (`Activity·Changed` `SuggestedEdits`;
  `Activity·Resolved` `Suggestion` on Accept and Dismiss).
- **Calls** ([Start a Call Here](./item-calls.md#invites)): `calls` answers my invites of the last
  `ITEM_CALL_INVITE_DAYS` (1 day), on items I reach and not in the Trash, newest first, each `{id, app, itemId,
itemTitle, itemTeamId, byName, at, live}`. One indexed query, from `item_call_invites (person_id, at)`. A row is
  **who** (the inviter), its age; **what** (**Call in progress** while the call is live, else **Call**) and the item;
  and **why** as a video icon and **Invited you to a call**. Its pane reads the call as it stands (`itemCalls`, once
  on open) and offers **Join Call** while it is on, opening the call's own tab, or says the call has ended. It is
  never counted in the badge. **Calls** joins the filter while one is listed (or it is the choice) (`Activity·Changed`
  `Calls`).
- **Automations** ([Notify steps](../018-automations/automations.md)): `notices` answers a rule's Notify steps to me,
  each `{id, app, itemId, itemTitle, rule, text, at}`. A row is **who** (the rule's name, **An automation** when it
  has none); **what** (the text's first line) and the item; and **why** as a bolt and **Automation**. Its pane shows
  the whole text and which rule sent it, with Open in the app (the item). It asks nothing, so it is never counted.
  **Automations** joins the filter while one is listed (or it is the choice) (`Activity·Changed` `Automations`).
- **Updates** (liveknowledge's [Watching](../../../../liveknowledge/docs/specs/030-knowledgebase/watching.md)):
  `updates` answers the rows pushed for me (`people` holds me) in the last `INBOX_UPDATES_MS` (14 days), on items I
  reach (as a thread: owner, scope or a live link, a link scoped to one tab reaching that tab's rows alone) and not in
  the Trash, newest first, at most the read's limit, each `{id, app, itemId, itemTitle, itemTeamId, tabId, tabName,
kinds, actors, actorCount, count, firstAt, latestAt}`. One indexed query, from `item_update_people (person_id,
latest_at)`. A row is **who** (the newest actor who is not me, **Someone** for a review come due), its age; **what**
  (the page's name); and **why** as an eye icon and words: **Edited**, **Verification Lapsed**, **Approved**,
  **Rejected**, **Moved** or **Deleted** for one kind, the first and **+N** past it ("Edited +1"), then the app's
  Living Prism and the item. It asks nothing of me, so it is never semibold and never counted in the badge. The
  **Updates** filter joins the dropdown while there is one (or it is the choice), like Access Requests. Its pane:
  where it is, the page's name, a sentence ("Priya and 2 others changed this page · 4 changes · 25 mins ago"), a line
  per kind in plain words ("Edited and saved", "Its verification lapsed: it is due for review", "Approved by Bo",
  "Rejected by Bo", "Moved to another place in the tree", "Deleted: it is in the knowledgebase's Trash"), and **Open
  in the app** (↵) at the page (`itemHref` with the tab; a deleted page's opens the item). A row nobody is behind (a
  review come due) shows an eye in place of a face, and its sentence reads "Its review came due". Under the lines:
  "You watch this page. Unwatch it from the page to stop hearing about it." No other verb, and no read state: the
  row leaves the Inbox when the app's next push no longer holds it, or after 14 days. An index from before updates
  answers no `updates`, read as none.
  `Activity·Selected` (`Update`), `Activity·Changed` (`Updates`).
- **The reading pane**, labelled by its title: where it is (the logo of the app the row opens, the team glyph, the item › the tab ›
  the element or board), the title, who and why in a sentence ("Priya mentioned you · 25 mins ago · Task"), the verbs
  with their keys, the item's thumbnail where the host draws one (the host's `renderThumbnail`, the item read from
  the index once the choice has rested 200 ms and kept, at most 64; an editor's thumbnail draws another app's item
  with no picture as the neutral box with that app's mark, `OtherAppThumbnail` from
  `@liveworkspace/explorer/other-app-thumbnail`, never its own app's empty sketch, as the Explorer page's preview
  shows its icon), then the thread, the action's note or the
  form's responses, and a reply field where Reply is offered.
- **The header's own doors.** An app may add quiet glyph buttons to the Inbox's header, beside the filter, through
  the host's `InboxHost.headerActions` (`{ id, label, icon, onClick }`, each a header icon button named by its label
  and tooltip): in the editor's panel in the panel's header row, on the page in the pane header. liveplanner's
  Subscribe to Calendar is one ([Calendar feeds](#calendar-feeds)). Shown whatever the list holds, empty or loading.
- **The verbs.** Open in the app (↵) is always there, through the host's `itemHref` with an `ItemPlace`: the tab and
  element, `open: 'action' | 'comments'` for the popover, `cardId` for a card, and `threadId` for a card's thread
  (`Activity·Selected`, by row kind). A row on the item already open (the editor's panel, its own item's row) has an
  address that differs from the page's only in its fragment, which a link would move without the editor noticing:
  Open loads that address in full instead, in place of the current history entry (as the editors' own tab switches
  are, since an editor never follows a Back that only moves the fragment), and the editor lands its deep link
  as it lands any other. Another item, this app's or another app's, opens as a link does.
  The rest come from the host's `InboxHost.actions` (`@liveworkspace/explorer/inbox-actions`), asked per row, so no
  page shows a verb it can't carry out:
  - **Reply** (r) and **Resolve** (e) on a thread, through the owning app's comment routes: an element's thread by
    `POST /api/<items>/:id/tabs/:tabId/comments` and `…/comments/:firstCommentId/resolve` (the thread named by its
    first comment, read from `GET /api/<items>/:id/comments?status=all`, which also gives the pane the whole thread),
    a card thread's by `POST /api/projects/:id/threads/:threadId/comments` and `…/threads/:threadId/resolve`. Every
    app's threads on every page: liveworkspace.app's workspace token is addressed to every app's api, and an app's
    page and editor ask accounts for one with their own bearer ([inbox-reading.md "Acting in place"](inbox-reading.md#acting-in-place-in-every-app-for-every-apps-threads)).
    Offered at `participate` or above on the item (a Viewer neither replies nor resolves). `Activity·Added`
    (`Reply`) and `Activity·Resolved` (`Thread`).
  - **Mark Done** (e) on a livediagram action, wherever the Inbox shows it: in an editor's panel for an action on
    the tab it has open, the canvas's own Mark Done; anywhere else through livediagram's action route,
    `POST /api/documents/:id/tabs/:tabId/actions/:actionId/status` with `{ elementId, status: 'done' }`, an Editor's
    (403 for anyone less), which the canvas's open editors hear live. On liveworkspace.app and on livediagram's
    address alike (the same token rules as Reply). `Activity·Resolved` (`Action`).
  - Nothing on an offline row (no page here reaches the offline store but the editor, which has no verbs for it
    yet), on another app's row where the token can't write, or on a Plan card (done is its board's column).
    A row whose work is done here leaves the list at once, and the sidebar's badge and the rail's count drop with
    it (`useInbox`'s `settle`, held while a re-read still lists the row unchanged), though the index may list it
    until the app's next push (an item's outbox drains at most once a minute, longer while a push is retried). The
    hold is the reader's, kept in this browser (`localStorage`, every tab of the address, at most 200 rows, each for
    an hour), so a reload in that gap does not list the row again, nor count it on an editor's Explorer button; a
    row that changes after (a new reply, reopened) comes back, and nobody else's Inbox is touched. The owner,
    2026-11-19: "I click "Resolve" to each and they disapear, but when I reload the page they are still there". A reply sent here joins the thread at once and its heading's count with it
    ("Thread · 2 comments"), before the thread is read again.
    The pane moves on to the next row (the one below it, or the one above when it was the last), never back to the
    first, so a run of resolves works down the list; with nothing left the list shows its empty state. On a phone
    and in the panel the pane stays open on that next row (Back still returns to the list), and closes only when
    no row is left.
    Read and unread are the index's, per person ([inbox-reading.md "Read and unread"](inbox-reading.md#read-and-unread-kept-by-the-index));
    there is no Later or Done of its own (one-explorer.md "Open questions").
- **Keys.** j/k or ↑/↓ move, Home and End jump, ↵ opens the row in its app (where the pane stands beside the list) or
  opens the pane (where it stands in for the list), r replies, e resolves or marks done, u marks it unread (or read),
  Esc returns from the pane.
  The keys show on the buttons, except on a touch screen.
- **Narrow.** Under 768 px, and always in the editor's panel, the list stands alone; choosing a row opens the pane in
  its place (on a phone, full screen) under the shared back bar to **Inbox** (`BackBar`, `@liveworkspace/ui`). The browser's Back (Android's, an iPhone's swipe) and
  Esc return to the list: opening the pane adds one history entry, keeping the page's history state as it was. If the
  open row disappears (done elsewhere, gone from a re-read), the pane closes and steps back off that entry, so the
  next Back leaves the list; opening a row while the pane's entry is still on top replaces it rather than adding
  another. The
  filter stays the header's dropdown (36 px tall; a phone's native picker opens from it); rows and Back are at least 44 px tall; the page keeps its 16 px gutter.

The sidebar's badge counts what waits on me and is unread: My Actions, the threads that ask something of me (a
mention, a thread on my item I have not written in myself, an AI's comment that asks for my response), the access
requests and the suggested edits waiting on my pages, each while unread ([inbox-reading.md](inbox-reading.md#read-and-unread-kept-by-the-index)). At 0 it shows no badge,
on the sidebar and the rail alike, in every app. The editor's panel rail counts its own app's rows, as the editor's
Explorer button does ([inbox-notices.md "The count"](inbox-notices.md#the-count)); the Explorer page's sidebar
counts the list it shows.
Work I handed out, threads I replied in and form responses are listed but not counted. Coming back to the browser tab reads it again (at most
every 30 seconds), keeping the list if that read fails. An app may add rows the index never sees (an app's items in
Offline) through the Explorer's `inbox` prop; they carry the Offline pill.

## Calendar feeds

A person's calendar feed of the open cards assigned to them in one app (liveplanner's My Work feed,
liveplanner/docs/specs/026-plan/calendar-feed.md "The My Work feed"): the app makes the link, keeps nothing and serves
the `.ics`; the index keeps the feed's token hash beside the cards it lists, and answers who a token is and which cards
are theirs, each asked fresh on every fetch.

- **One feed per person per app**: `calendar_feeds (person_id, app, token_hash, created_at)`, the token's SHA-256
  only (64 lowercase hex), never the token. A new hash over an existing feed is Reset Link: the old one stops at once.
  Dropped with the person by the account purge.
- **The person's own feed, through their app only.** `GET /calendar-feed` (`{feed: {createdAt} | null}`),
  `PUT /calendar-feed` `{tokenHash}` (make or reset: `{feed: {createdAt}}`) and `DELETE /calendar-feed` (`204`) are
  answered only to an app acting for an account (its key, `X-Index-App`, `X-Index-Person`), for that app; any other
  caller (a person's own token, a link, the Drive mirror, the export) gets `403 calendar_feed_app_only`. The app has
  already checked the person is signed in, in person.
- **Their cards**: `GET /calendar-feed/cards`, the same caller with the person's teams in `X-Index-Teams` (read fresh
  from accounts by the app): `{cards: [{itemId, itemTitle, cardId, card, updatedAt}]}`, the app's open card actions
  assigned to the person (`tab_id` `~cards`, `assignee_id` the person) whose card has a `start` or a `due`, on live items
  the person owns or reaches through one of those teams, never through a link; newest change first, at most
  `CALENDAR_CARDS_MAX` (1,000). One indexed read (`collab_actions_assignee`).
- **A token's person**: `GET /app/calendar-feeds/:tokenHash` (the app's key) answers `{personId}` for that app's feed
  with that hash, else `404`; a malformed hash is `404` too.

## Offline's list (in the browser, never the index)

Not an index contract: the shape every app's offline store and the Explorer on its address share in localStorage
([one-explorer.md "Offline, a Space"](one-explorer.md#offline-a-space)), `@liveworkspace/explorer/this-browser`.

- **`liveworkspace:this-browser:<app>`**: `{ v: 2, items: ThisBrowserItem[], folders: ThisBrowserFolder[] }`.
  `ThisBrowserItem` is `{ id, title, createdAt, updatedAt, lastOpenedAt, trashedAt, archivedAt?,
folderId? }`; `ThisBrowserFolder` is `{ id, name, parentId, createdAt, updatedAt }` (`parentId` null at the root).
  Items newest change first, at most 500; folders at most 200. Never content.
- **Version 1** (`{ v: 1, items }`, before folders) reads as version 2 with `folders: []` and every item at the root;
  the next write stores version 2. Any other version, or a garbled value, reads as empty.
- **Writes keep what the app doesn't know.** A write of the items (the app's `publish` and `note`) keeps the folders
  and each item's `folderId` and `archivedAt` the list already held. The key is removed only when there are no items
  and no folders.
- **`liveworkspace:this-browser-sync-place:<app>`**: `{ [itemId]: { folderId, at } }`, where a page's handed-over
  Sync should land in the account (an account folder id), kept at most a day and dropped once used.

## What goes away in each app, as it moves

Its tables for folders, opens, Trash state, share links, shared-with, placement
defaults, the collab index, its own Timeline (gone: the index's event log feeds History instead), the teams mirror and guest ids,
and the routes over them. Its
content tables move into the item's Durable Object.
