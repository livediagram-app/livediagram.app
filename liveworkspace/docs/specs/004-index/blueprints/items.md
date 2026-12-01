# Items, folders and lists: blueprint

Derived from [one-explorer-contracts.md "Items"](../one-explorer-contracts.md#items) and
["Folders and defaults"](../one-explorer-contracts.md#folders-and-defaults). The spec decides; this
file only adds engineering precision, read from the code. The Worker as a whole (callers, access, grants) is in
[index.md](index.md); defaults are cited as `IDXn` from [DEFAULTS.md](DEFAULTS.md). Paths are relative to the
repository root.

Scope, by file:

| File                                                               | Role                                                                                                                                                                                                            |
| ------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `liveworkspace/apps/index/src/items.ts`                            | Re-exports `items/`: filters, list specs and the Trash (`list-routes.ts`); create and `insertItem` (`create.ts`); read, update, copy, grant (`item-routes.ts`); open, use days, `sharedWithUpsert` (`opens.ts`) |
| `liveworkspace/apps/index/src/lists.ts`                            | `buildListQuery` (`buildSearchQuery`), `filterClauses`, `buildMostUsedQuery`, `buildMineCountQuery`, `buildAnyQuery`, `buildNewestQuery`, `listItems` (with `dash`)                                             |
| `liveworkspace/apps/index/src/rows.ts`                             | `ItemRow`, `ITEM_COLUMNS`, `directAccess`, `toItem`, `LIVE_LINK`, `decorate`                                                                                                                                    |
| `liveworkspace/apps/index/src/folders.ts`                          | Folder routes, `reachableFolder`, `teamFilter`, `readName`                                                                                                                                                      |
| `liveworkspace/apps/index/src/folder-previews.ts`                  | `GET /folders/previews`                                                                                                                                                                                         |
| `liveworkspace/apps/index/src/home-dash.ts`                        | Home's dashboard on the items read (`dash`): `buildPinsQuery`, `buildLiveNowQuery`, `buildLayoutQuery`, `buildCallsQuery`, `liveCallsOf`, `editorOf`, `layoutOf`                                                |
| `liveworkspace/apps/index/src/pins.ts`                             | `GET`/`PUT /pins`, `PUT`/`DELETE /pins/:itemId`, `PUT`/`DELETE /home-layout`                                                                                                                                    |
| `liveworkspace/apps/index/migrations/0039_home_dashboard.sql`      | `pins`, `pins_person`, the `pins_max` trigger, `home_layouts`                                                                                                                                                   |
| `liveworkspace/apps/index/migrations/0016_items_new.sql`           | `items_new`, `items_new_app` (Home's New)                                                                                                                                                                       |
| `liveworkspace/apps/index/src/lookup.ts`                           | `POST /items/lookup`                                                                                                                                                                                            |
| `liveworkspace/apps/index/src/personal.ts`                         | Hide from Recent (placement defaults: [default-folders.md](default-folders.md))                                                                                                                                 |
| `liveworkspace/apps/index/src/visitors.ts`                         | Opened and Copied by a Visitor                                                                                                                                                                                  |
| `liveworkspace/apps/index/src/notices.ts`                          | `tellApp`, the first-visit check, `GET /app/people/:id/count`                                                                                                                                                   |
| `packages/index-client/src/client.ts`                              | `listItems`, `createItem`, `getItem`, `updateItem`, `copyItem`, `recordOpen`, `grant`, folder and Hide from Recent calls, `listPins`, `pinItem`, `unpinItem`, `orderPins`, `saveHomeLayout`, `resetHomeLayout`  |
| `liveworkspace/apps/index/migrations/0009_items_livehuddle.sql`    | The items rebuild that let in livehuddle's Spaces ([Rebuilding items](#rebuilding-items))                                                                                                                       |
| `liveworkspace/apps/index/migrations/0026_items_liveknowledge.sql` | The second rebuild, which let in liveknowledge's Knowledgebases; `LATEST_REBUILD_MIGRATION`, the one the rehearsal runs                                                                                         |
| `liveworkspace/apps/index/scripts/items-rebuild-check.ts`          | `snapshot`, `compare`, `foreignKeyProblems`, `itemsDescendants`: what a rebuild must leave unchanged                                                                                                            |
| `liveworkspace/apps/index/scripts/items-rebuild-counts.ts`         | The rehearsal CLI: `rehearse <export.sql>`, `snapshot`, `compare`                                                                                                                                               |

## Domain and naming

| Term    | Identifier                                                                         | Meaning                                                                 |
| ------- | ---------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| View    | `ITEM_VIEWS`: `all`, `recent`, `shared`, `trash`, `archived`, `unsorted`, `search` | Which list                                                              |
| Filters | `ListFilters { apps, words, source, since, owner, intent, modes, space }`          | The Explorer's lens; values of one combine with or                      |
| Source  | `ITEM_SOURCES`: `person`, `ai`, `import`, `template`                               | How it was made                                                         |
| Intent  | `<mode>:<kind>[:<family>]`, ≤ 100 chars                                            | What it was made as; its last word is the `intent` filter               |
| Use day | `use_days (person, item, day, opens)`                                              | A UTC day the person opened or edited it, and how many opens: Most Used |
| Open    | `opens (person, item, last_opened_at, hidden)`                                     | Recent; `hidden = 1` is Hide from Recent                                |

`Item` on the wire: `{ id, app, kind, title, ownerId, teamId, folderId, source, intent, createdAt, updatedAt,
trashedAt, trashReason, archivedAt, summary, access, lastOpenedAt, hiddenFromRecent, hasLinks, sharedVia }`.
`Folder`: `{ id, name, parentId, teamId, ownerId, createdAt, updatedAt }`.

## Behaviour and state

### Making an item (`POST /items`), in order

1. A body object; `app` an `App` (`400 invalid_app`); a delegate may make only its own app (`403 wrong_app`).
2. `title` absent is `Untitled`; else text with something in it once trimmed (`400 invalid_title`), shortened to
   the one name cap (below), never refused for length.
3. `teamId`, `folderId` an id or null (`invalid_team`, `invalid_folder`); `id` if sent an id (`invalid_body`);
   `intent` a string ≤ 100; `source` one of `ITEM_SOURCES`.
4. A team must be joined now (`403 not_team_member`); a folder must be in the item's scope (`404 folder_not_found`).
5. No `folderId` key, no team and an intent: the person's default folder ([default-folders.md](default-folders.md)).
6. No signing key: `503 grants_unavailable` before any row.
7. A named id with a `purge_tombstones` row: `drainTombstonesSoon([id])` first (the app asked to drop the content
   now). `insertItem`: the row and its `created` event (`synced` when `synced: true`, an offline item put back) in one
   batch, the row inserted `WHERE NOT EXISTS` a tombstone for its id; none inserted is `ItemPurgingError` →
   `409 item_purging`, and no event (the event reads the row). A taken id is `409 item_exists`. A non-`person` source puts `{ source }` in the event's detail.
8. `201 { item, grant }` (an `edit` grant for the maker); logged `[index] created { app, team, filed }`.

### The name cap

An item's title is kept as long as its app keeps the name: `NAME_MAX_LENGTH`, 60 characters
(`packages/model-core/src/names.ts`, the cap every app applies to a document's stored name), so the editor's header
and the Explorer show the same name. On create, rename, copy and the migration handoff the index applies
`truncateName` to the title it is given (whitespace collapsed, cut at a word with an ellipsis); it shortens, as the
apps do, rather than refusing. The input is first limited to `TITLE_MAX` (500) characters, so a huge title costs no
more than a long one. A copy's default title cuts the original's name (`copyName`) so " (copy)" always survives.
The cap applies to new writes only: stored rows are never rewritten, and a rename that sends back the title the
item already has (an app echoing a name stored before the cap) leaves it as it is.

### Reading and changing

| Route                   | Need             | Effect                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| ----------------------- | ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /items/:id`        | `view`           | `{ item, tabId, publicCode }` (the tab a link confines to; the public code when that is the way in)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `PATCH /items/:id`      | `edit`           | `title` (shortened to the name cap; a title equal to the stored one is kept as stored); `folderId`, `teamId` only for owner or team (`403` through a link); a link confined to one tab renames nothing (`403`). Into or out of a team needs both teams joined; leaving one makes it the mover's own; changing team clears the folder. A rename moves `updated_at`; a move doesn't. Events: `renamed { from }`, `moved { folderName, teamId }` after moving its events' scopes. A rename then tells the app `POST /items/:id/title {title}` (`waitUntil`, `item-title.ts`; one retry while the row still holds that title), so its room and open editors take the name (one-explorer-contracts.md "An item's name"). |
| `POST /items/:id/copy`  | `view`, a person | New row `"<title> (copy)"` (the title cut so the whole fits the name cap) or `title` (shortened to it); own or team's stays in place, a link's lands in the root of the copier's space; `created { copiedFrom }`; then the app's `POST /items/:from/copy-to/:to { tabId, by, code, ip, title }`, `title` the new row's, which the app keeps as the copy's name so its first open shows what the Explorer lists (an app that ignores it starts the copy as `Untitled`, as before). The app failing deletes the row: `502 copy_failed`. Through a link: `copied_by_visitor` in the owner's History. `201 { item }`.                                                                                                   |
| `POST /items/:id/open`  | `view`           | `204`. No person: nothing. Debounced per isolate (60 s, 5,000 keys) and in SQL (`opens` rewritten only after 60 s); the day's open counted (`use_days` upserted, `opens + 1`), pruned once a UTC day per person to the last 14 days. Through a non-public link: `shared_with` upserted and, the first time, the app told `{ type: 'joined', personId, level }`.                                                                                                                                                                                                                                                                                                                                                     |
| `POST /items/:id/grant` | `view`           | `mintGrant` with `sub` the person or `link:<code>`, `trashed` and `link` set; `503` without a key; through a non-public link, `opened_by_visitor` once per visitor, item and UTC day; refused `404` (or `401 unauthorized` to no one) with no code, by no delegate or mirror, the answer names the item's least live link (`share-fallback.ts`, sharing.md "Opened by its editor address")                                                                                                                                                                                                                                                                                                                          |

`DELETE /items/:id` and `POST /items/:id/restore` are in [trash.md](trash.md).

### Lists (`GET /items?view=`, `GET /trash`)

`parseListSpec`: `app` (`invalid_app`), `limit` 1 to 200 (default 50), `cursor` (`invalid_cursor`), `team`
(`personal`, a joined team, or all), `folder` (an id the person can file into, else `404 folder_not_found`), `deep=1`
with a folder only, the filters, `used` 1 to 8 on `recent`, `mine` 1 to 200, `any=1` (never the mirror). The mirror's
lists are its personal scope only.

| View       | From                                                                                                                          | Where                                                         | Sort                       |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- | -------------------------- |
| `all`      | `items i`                                                                                                                     | the scopes (or `folder_id =` / the subtree with `deep`), live | `updated_at DESC, id DESC` |
| `unsorted` | `items i`                                                                                                                     | the scopes, live, `folder_id IS NULL`                         | the same                   |
| `trash`    | `items i`                                                                                                                     | the scopes and `a:<me>`, trashed                              | the same                   |
| `archived` | `items i`                                                                                                                     | `a:<me>`, live ([archive.md](archive.md))                     | the same                   |
| `search`   | the scopes' (and `a:<me>`'s) newest live items `UNION ALL` live links' items outside them, each taken in order up to the page | live                                                          | the same                   |
| `recent`   | `opens o JOIN items i`                                                                                                        | the person, `hidden = 0`, live, reachable                     | `last_opened_at DESC`      |
| `shared`   | `shared_with` and live `share_links`                                                                                          | the person, live, not in their own scopes                     | `updated_at DESC`          |

Filters (`filterClauses`): each search word (≤ 16 words, ≤ 200 chars) in the title or the name of one of the
person's folders (`instr(lower(…), ?) > 0` per spelling of the word, `titleSpellings` in `title-match.ts`: SQLite's
`lower` folds ASCII alone, so a word with other cased letters is also looked for in capitals and with a capital first
letter, each lowered as SQLite lowers, one bound JSON list through `json_each`; never a bound `LIKE`, which D1 refuses
past 50 bytes); `apps`, `source`, `intent` (`intent = w OR intent LIKE '%:' || w`, each
`^[a-z0-9-]{1,32}$`) up to 8 values; `modes` (the same word rule, up to 8: `json_extract(i.summary, '$.mode')` in
the list, the mode the item's app last reported, such as livediagram's `diagram`, `draw`, `workshop`; read from the
row the page already holds, so no index); `since` (`updated_at >=`); `owner` `me`/`others`; `space` (`mine`, `shared`,
`team:<id>`, teams joined now else `403 not_team_member`). The answer is `{ items, nextCursor }` plus, on a first
page: `mostUsed` (items opened in the last 14 days with `useOpens`, `useDays` and `useHistory`, the opens on each of the
14 UTC days oldest first, read from the same `use_days` rows in the same statement (`GROUP_CONCAT` of day and opens), by opens in the window, then last open,
then id, hidden ones left out), `mine { count, more }` (the live items in every scope the person has: their own and
each joined team's, each item in one scope so counted once), `any` and `newest` (Home's New, below). One batch; the page, Most Used and
`newest` decorated together.
`any` is two existence checks, each stopping at its first row: a live item in the person's scopes (in `app`), or one
reached through a live link they opened.

`newest` (`buildNewestQuery`, `newest=N`, 1 to `NEWEST_MAX` 8) is one statement over `json_each(scopes)`: per scope (the
person's own and each joined team's, or the `team` filter's), a walk of `items_new_app (scope, app, created_at DESC,
id DESC) WHERE trashed_at IS NULL` (`items_new` without `app`) that stops at N, then the newest N of those by
`created_at DESC, id DESC`. Three bound parameters whatever the number of teams (the scopes as one JSON array, no
`UNION`), and a cost of N rows a scope. Archived items are in `a:<owner>`, a scope no person lists, and link-reached
items in other people's scopes, so neither is there.

The scope lists (`all`, `unsorted` and `trash` without a folder, and `search`'s scopes and `any`'s) name their index
(`INDEXED BY items_live`, `items_live_app` with `app`, `items_unsorted`, `items_trash`): where a few scopes hold most
items (a small workspace once `ANALYZE` has run), the planner would otherwise scan the table and sort it.

### Looking items up (`POST /items/lookup`)

`{ ids }`, 1 to `ITEM_LOOKUP_IDS_MAX` (200) ids (`400 invalid_body` otherwise), a person only. One read of the rows,
then each kept by `GET /items/:id`'s rule: an app acting for a person its own app's only, the Drive mirror its
personal items only, the owner and joined members of its team (teams joined since the token asked of accounts), and
anyone else through a live link they opened, while the item is out of the Trash and has no share password (a lookup
carries none, so `GET /items/:id` would refuse it `401`). `200 { items }` decorated in one batch, in the order asked,
each once; ids missing or out of reach are left out.

### Folders

| Route                               | Effect                                                                                                                                                                   |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `GET /folders?team=&limit=&cursor=` | the scopes' folders by `created_at, id` ascending, `limit` default 200                                                                                                   |
| `POST /folders`                     | `name` trimmed 1 to 500 (`invalid_name`); `id` optional (`409 folder_exists`); `teamId` joined; `parentId` in the same scope (`404 folder_not_found`); `201 { folder }`  |
| `PATCH /folders/:id`                | the whole body checked first; a move's cycle check is inside its `UPDATE` (a recursive walk up), `409 cycle`; then the name                                              |
| `DELETE /folders/:id`               | its folders and items move up to its parent, then it goes; `204`                                                                                                         |
| `GET /folders/previews?ids=&app=`   | ≤ 60 ids of the person's folders; per folder its 4 newest live items, a count capped at 1000 and `apps` (every app's count, subfolders included, 1000 in all); one batch |

Every folder route needs a folder the person can file into (their own scope or a joined team's), else `404`.
`GET /spaces/previews` stays for pages loaded before the dashboard shipped (no client asks any more); it goes in a later release.

### Home's dashboard

`dash=1` (Live Now over the past hour, `LIVE_NOW_MINUTES` 60; any other value `400 invalid_dash`; the Drive mirror and the data export
`400 invalid_query`) on any first page adds three statements to the page's batch, decorated with the page in the one
`decorate` call, and one after it:

| Part     | Statement                                                                                                                                                                                                                                                                                                                                                                                     |
| -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pins`   | `buildPinsQuery`: `pins INDEXED BY pins_person` joined to `items` by key; own personal items, the token's team scopes or a live link in `shared_with`; `trashed_at` and `archived_at` null; `app = person.app` only for an app acting for the person; `ORDER BY position, pinned_at LIMIT 6`                                                                                                  |
| `live`   | `buildLiveNowQuery`: `json_each(scopesOf(person))`, per scope `items INDEXED BY items_live_app` (`items_live` without `app`) `WHERE scope = s.value AND trashed_at IS NULL AND updated_at >= now - M min ORDER BY updated_at DESC, id DESC LIMIT 12`, then the newest 12; `editor` the newest `edited` event (`events_item`) as `json_array(actor_id, actor_name)`, `deleted` read as id null |
| `layout` | `SELECT layout FROM home_layouts WHERE person_id = ?`, `normaliseHomeLayout`d, null for none                                                                                                                                                                                                                                                                                                  |
| `calls`  | `buildCallsQuery`, after the batch and only with any item: `json_each(ids)` of every item in the answer; per id the newest live call about it (`item_calls_item`) or else its Space's newest row (`item_calls_space`), kept when live (`isLive`); `{people, names, link}` from `callOf`                                                                                                       |

### Pins and layout

| Route                  | Effect                                                                                                                                                                                                                                                                                                                                                                                                              |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /pins`            | `{pins}`: `buildPinsQuery`, decorated                                                                                                                                                                                                                                                                                                                                                                               |
| `PUT /pins/:itemId`    | `{replace?}` (an id, else `400`). `reachesItem(…, {live: true})`: `404` out of reach, missing or in the Trash; `409 archived`. Pinned already: `204`. `replace` pinned: one batch deletes it and inserts this one at its position. Else `INSERT … SELECT … HAVING COUNT(*) < 6`; none inserted: pins the person no longer reaches are deleted and the insert tried once more, then `409 {error: 'pins_full', pins}` |
| `DELETE /pins/:itemId` | `204`, pinned or not                                                                                                                                                                                                                                                                                                                                                                                                |
| `PUT /pins`            | `{order}` ≤ 6 ids (`400 invalid_order`); the named pins first, the rest after in their order; one `UPDATE` setting each position from `json_each`                                                                                                                                                                                                                                                                   |
| `PUT /home-layout`     | `isHomeLayout` (`400 invalid_layout`); upsert of `{main, side}`                                                                                                                                                                                                                                                                                                                                                     |
| `DELETE /home-layout`  | `204`; the row goes                                                                                                                                                                                                                                                                                                                                                                                                 |

The Drive mirror, the data export and a guest's grant-only delegate reach none of these (`index.ts`); an app acting for
a person reaches its own app's items only (`reachesItem`). The merge moves a guest's pins after the account's own
(`ROW_NUMBER` over the guest's, skipping the account's, up to six) and their layout when the account has none; the
account purge deletes both (`byPerson`).

### Hide from Recent

- `PUT /recent-hidden/:itemId`: the item must be reachable (`404` otherwise, as missing); `opens` row with
  `hidden = 1` (`last_opened_at 0` if never opened).
- Favourites are gone (one-explorer.md "Favourites removed"): no `/favourites` route (`404`), no
  `view=favourites` (`400`), no `favourite` on an item.
- `DELETE /recent-hidden/:itemId`: removes a never-opened row, else clears `hidden`.

## Data and persistence

| Table          | Key                         | Indexes                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Written by                                                          | Read by                            |
| -------------- | --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- | ---------------------------------- |
| `items`        | `id`                        | `items_live (scope, updated_at DESC, id DESC) WHERE live`; `items_live_app (scope, app, …) WHERE live`; `items_new (scope, created_at DESC, id DESC) WHERE live`; `items_new_app (scope, app, created_at DESC, id DESC) WHERE live`; `items_trash … WHERE trashed`; `items_unsorted … WHERE live AND folder_id IS NULL`; `items_folder (folder_id, …) WHERE folder_id IS NOT NULL`; `items_trashed_at`; `items_empty (updated_at) WHERE live AND empty`; `items_owner` | create, update, delete, restore, copy, summary push, merge, purges  | every list, access, Inbox, History |
| `folders`      | `id`                        | `folders_scope (scope, created_at, id)`; `folders_parent`; `folders_owner`                                                                                                                                                                                                                                                                                                                                                                                             | folder routes, merge, purge                                         | lists, search, defaults, previews  |
| `opens`        | `(person_id, item_id)`      | `opens_recent (person_id, last_opened_at DESC, item_id DESC) WHERE hidden = 0`; `opens_item`                                                                                                                                                                                                                                                                                                                                                                           | open, Hide from Recent, merge                                       | `recent`, Most Used, `decorate`    |
| `pins`         | `(person_id, item_id)`      | `pins_person (person_id, position)`; trigger `pins_max` (`RAISE(ABORT, 'pins_full')` on a seventh)                                                                                                                                                                                                                                                                                                                                                                     | pin routes, merge, purge                                            | `dash`, `GET /pins`                |
| `home_layouts` | `person_id`                 | none                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | layout routes, merge, purge                                         | `dash`                             |
| `use_days`     | `(person_id, item_id, day)` | `use_days_person_day (person_id, day)`; `use_days_item`                                                                                                                                                                                                                                                                                                                                                                                                                | open (`opens + 1`), `edited` reports (the day only), merge (summed) | Most Used                          |

`items` columns: `id`, `app` (CHECK the six apps), `kind` (CHECK the six kinds, `space` livehuddle's and `knowledgebase` liveknowledge's), `owner_id`,
`team_id`, `scope`, `folder_id` (`ON DELETE SET NULL`), `title`, `source` (CHECK), `intent`, `summary` (JSON ≤ 2 KB,
default `'{}'`), `created_at`, `updated_at`, `trashed_at`, `trash_reason` (CHECK `deleted`/`empty`), `empty_swept_for`.
Foreign keys from `opens`, `use_days` and `pins` cascade. The `favourites` table, unread since Favourites were removed
(one-explorer.md "Favourites removed"), was dropped with its two indexes by `0023_drop_favourites.sql`.

### Rebuilding items

`items` is the parent of eleven tables that cascade on delete (`opens`, `use_days`, `events`,
`share_links`, `share_passwords`, `shared_with`, `collab_threads`, `collab_thread_people`, `collab_actions`,
`collab_forms`, `collab_form_reads`); 0009's rebuild carried a twelfth, `favourites`, which 0023 dropped. Until 0017 `events` was `timeline_events`, the parent of two more
(`timeline_event_scopes`, `timeline_dismissals`), which 0009's rebuild carried. No table has a trigger, view or virtual table. SQLite can't change a CHECK in place, D1 keeps
foreign keys on inside a migration and has no `writable_schema`, so the usual rebuild (make the new table, drop the
old, rename) would cascade-delete every child row when the old table drops; renaming the old one aside first doesn't
help, as SQLite rewrites the children's `REFERENCES` to follow it. A migration
that changes `items`' columns or CHECKs (the first: `0009_items_livehuddle.sql`, which let in livehuddle) therefore,
in one transaction:

1. copies each of the fourteen children aside (`CREATE TABLE aside_<t> AS SELECT * FROM <t>`: no keys, nothing
   references it);
2. drops the children, leaf first, so no drop cascades;
3. builds `items_next` with the new DDL, fills it with one `INSERT … SELECT`, drops `items` (nothing references it
   now) and renames `items_next` to `items`, then makes its eight indexes;
4. makes each child again with its DDL as it stands (columns added by later `ALTER TABLE`s kept last, where they
   were), refills it from its copy with one `INSERT … SELECT`, parents before children, then makes its indexes;
5. drops the copies.

Every statement is a plain `INSERT … SELECT` or DDL: no compound SELECT, no bound parameters, so D1's five-term and
100-parameter limits never apply. A new table that references `items` (or one of its children) joins the list:
`livehuddle-migration.test.ts` fails until it does. The second rebuild, `0026_items_liveknowledge.sql`, carries the
seventeen tables that reference `items` when it runs (`access_requests`, `approvals`, `approval_people`,
`collab_actions`, `collab_form_reads`, `collab_forms`, `collab_thread_people`, `collab_threads`, `connections`,
`events`, `opens`, `share_links`, `share_passwords`, `shared_with`, `use_days`, `webhooks`, `webhook_deliveries`),
each made again with the DDL it has by then (`collab_suggestions`, made later by `0027_collab_suggestions.sql`, joins
the next rebuild's list); `liveknowledge-migration.test.ts` fails if a table that references
`items` before it is not in it, and the rehearsal CLI runs this one (`LATEST_REBUILD_MIGRATION`). Before such a migration deploys it is rehearsed on a copy of
production: `wrangler d1 export liveworkspace-index --remote --output prod.sql` (which only reads), then
`node scripts/items-rebuild-counts.ts rehearse prod.sql` in `apps/index`, which applies the migration to the copy as
D1 would and compares every table's row count and rows (a SHA-256 in key order), columns, foreign keys, CHECKs and
indexes before and after, checks `PRAGMA foreign_key_check`, and exits 1 on any difference. Its `snapshot` and
`compare` commands do the same around wrangler's own local D1. The rebuild rewrites every row of the fifteen tables
and holds the database for as long as it runs. Measured locally on a file database: 0.4 s for 10,000 items with
89,000 child rows, 4.8 s for 100,000 with 886,000, 89 s for 1,000,000 with 8.9 million. The rehearsal prints the time
on the real copy; one that runs far past 30 s is the sign to split the rebuild before it deploys.

## Errors and edge cases

| Case                               | Answer                                                     |
| ---------------------------------- | ---------------------------------------------------------- |
| A link editor moving an item       | `403 forbidden` (rename only)                              |
| A folder in another scope          | `404 folder_not_found`                                     |
| A folder move into its own subtree | `409 cycle`, even with two crossing moves                  |
| Starring an item out of reach      | `404`, as a missing id                                     |
| The app can't copy                 | the row deleted, `502 copy_failed`                         |
| A public link's visitor            | not added to Shared, no visitor events, the owner not told |

## Performance and limits

A page is one statement on an index starting with the person, a scope or a folder; `search` walks the scopes' index
and the person's links each in order and stops at the page, so it never gathers everything they reach (at 80,000
reachable items, a page went from 757 ms to under 2 ms, and `any` from 220 ms to under 0.01 ms, in the local bench).
Decoration is one batch of four statements. Home's five reads (`used`, `mine`, `any`, `newest`, `dash`) ride on the first page;
`newest` reads at most 4 rows a scope (1.5 ms for 50,000 items in 51 scopes among 100,000 rows: `newest.test.ts`).
`dash` adds three bounded statements to the batch and one after it (Home's whole read with `dash=1`, 100,000 items
in 51 scopes and 30,000 events: about 20 ms CPU locally, `home-dash.test.ts`). A folder preview is two statements for up to 60 folders; a lookup is one read and one decoration for up to 200 ids.

## Testing

| Test                                                               | Pins                                                                                                                                                                                                                                                                                          |
| ------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `liveworkspace/apps/index/src/items.test.ts` (35)                  | who gets in; making and reading; renaming and moving; the Trash; copies; opens; grants; tokens                                                                                                                                                                                                |
| `liveworkspace/apps/index/src/item-title.test.ts` (5)              | a rename tells the app once, a move or the same title nothing, a copy's rename too; one retry, never an older name                                                                                                                                                                            |
| `liveworkspace/apps/index/src/lists.test.ts` (20)                  | views and filters (the `modes` lens included); search, merged from scopes and links; query plans, after ANALYZE too; at 2,000 items                                                                                                                                                           |
| `liveworkspace/apps/index/src/livehuddle-migration.test.ts` (11)   | the items rebuild keeps every row, index, key and cascade; Spaces go in, unknown apps don't                                                                                                                                                                                                   |
| `liveworkspace/apps/index/src/liveknowledge-migration.test.ts` (6) | the second rebuild keeps every row, index, key and cascade; Knowledgebases go in, unknown apps and kinds don't                                                                                                                                                                                |
| `liveworkspace/apps/index/src/home-reads.test.ts` (5)              | Home's reads beside the first page, and their bound                                                                                                                                                                                                                                           |
| `liveworkspace/apps/index/src/newest.test.ts` (5)                  | Home's New: newest made first, the app filter, team items, reach (left team, Trash, Archived, links), the bound and its plan                                                                                                                                                                  |
| `liveworkspace/apps/index/src/most-used.test.ts` (8)               | recording use days; Most Used beside Recent; the bound; Hide from Recent                                                                                                                                                                                                                      |
| `liveworkspace/apps/index/src/personal.test.ts` (9)                | folders, tags, Hide from Recent, placement defaults                                                                                                                                                                                                                                           |
| `liveworkspace/apps/index/src/folder-previews.test.ts` (6)         | `GET /folders/previews`: per folder, the app filter, reach, every app's count through subfolders, the query plan, the bound                                                                                                                                                                   |
| `liveworkspace/apps/index/src/home-dash.test.ts` (6)               | Home's dashboard: Live Now (own and team items in the window, the app filter, the last editor, a closed account's, never a link's, another's, the Trash's), its cap, `invalid_dash`, the answer's calls (an item's, a Space's, an ended one left out), the plans, 100,000 items within budget |
| `liveworkspace/apps/index/src/pins.test.ts` (8)                    | pins: order, idempotent, unpin, a seventh refused with the pins, replace in place, six at once, the trigger, reach (a link's Viewer, 404, `archived`, the Trash, a team left), room made from unreachable pins; the layout saved, refused, normalised and reset; the guest merge of both      |
| `liveworkspace/apps/index/src/lookup.test.ts` (6)                  | `POST /items/lookup`: the access rule per item, its bound, one decoration                                                                                                                                                                                                                     |
| `liveworkspace/apps/index/src/visitors.test.ts` (2)                | visitors in History, the owner's alone                                                                                                                                                                                                                                                        |
| `liveworkspace/apps/index/src/notices.test.ts` (6)                 | notices; a person's count of items made                                                                                                                                                                                                                                                       |

## Constants and configuration

`LIST_LIMIT_DEFAULT` 50, `LIST_LIMIT_MAX` 200, `TITLE_MAX` 500, `FOLDER_NAME_MAX` 500, `SEARCH_MAX` 200,
`SEARCH_WORDS_MAX` 16, `FILTER_VALUES_MAX` 8, `INTENT_WORD` `/^[a-z0-9-]{1,32}$/`, `OPEN_DEBOUNCE_MS` 60 s,
`USE_WINDOW_DAYS` 14, `MOST_USED_MAX` 12, `NEWEST_MAX` 8, `FOLDER_PREVIEW_IDS_MAX` 60, `FOLDER_PREVIEW_ITEMS` 4,
`FOLDER_PREVIEW_COUNT_CAP` 1000 (`packages/index-client/src/constants.ts`); `PINS_MAX` 6, `LIVE_NOW_MAX` 12, `LIVE_NOW_WINDOWS` 10 and 60 minutes (`packages/index-client/src/home-dash.ts`); `INTENT_MAX` 100, `ID_MAX` 128,
`OPEN_MEMORY_MAX` 5,000 (`liveworkspace/apps/index/src/config.ts`); `DEFAULT_TITLE` `'Untitled'` (`items/shared.ts`).

## Defaults ledger

- `IDX4`: a copy reached through a link lands at the root of the copier's own space, in no team.
- `IDX5`: a move leaves `updated_at` alone; only a rename or a content push moves it.
