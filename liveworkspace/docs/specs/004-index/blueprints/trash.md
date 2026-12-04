# The Trash, purges and closing an account: blueprint

Derived from [one-explorer-contracts.md "Items"](../one-explorer-contracts.md#items), "Purging" and
["Closing an account"](../one-explorer-contracts.md#closing-an-account). The spec decides; this file only adds
engineering precision, read from the code. Defaults are cited as `IDXn`. Paths are relative to the repository root.

Scope, by file:

| File                                                                                                     | Role                                                                                                                  |
| -------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `liveworkspace/apps/index/src/items/item-routes.ts`, `liveworkspace/apps/index/src/items/list-routes.ts` | `DELETE /items/:id`, `POST /items/:id/restore` (`item-routes.ts`), `GET`/`DELETE /trash` (`list-routes.ts`)           |
| `liveworkspace/apps/index/src/purge.ts`                                                                  | `purgeRows`, `drainTombstones`, `drainTombstonesSoon`, `sweepEmpty`, `sweep`, `sweepLooseEvents`                      |
| `liveworkspace/apps/index/src/trash-retention.ts`                                                        | `trashDaysOfHeads`, `stampPurgeDates`, `extendTrashDates`, `purgeDueOf`: the Trash's days by tier (Work Tracker 1582) |
| `packages/subscription/src/trash-retention.ts`                                                           | `trashDaysOf`, `trashDaysForHeads`: the one helper turning an owner's tier into Trash days                            |
| `liveworkspace/apps/index/src/account-purge.ts`                                                          | `POST /internal/purge-person`, `purgePerson`, `continuePurges`                                                        |
| `liveworkspace/apps/index/src/person-notices.ts`                                                         | `recordPersonNotices`, `drainPersonNotices`                                                                           |
| `liveworkspace/apps/index/src/assistant-notices.ts`                                                      | `POST /internal/assistant-revoked`, `recordAssistantNotices`, `drainAssistantNotices` (Work Tracker 1294)             |
| `liveworkspace/apps/index/src/notice-queue.ts`                                                           | `giveUpStale`, `dueRows`, `settle`: the retry rule the three notice queues share (Work Tracker 1319)                  |
| `packages/index-app/src/purge.ts`, `anonymise.ts`                                                        | Each app's side: drop an item's room, anonymise a closed account in its items                                         |

## Domain and naming

| Term          | Identifier                                      | Meaning                                                                 |
| ------------- | ----------------------------------------------- | ----------------------------------------------------------------------- |
| Trashed       | `trashed_at`, `trash_reason` `deleted`/`empty`  | In the Trash; purged on its purge date                                  |
| Purge date    | `purge_at` (NULL: `trashed_at` + 30 d)          | Set from the space's owner's tier on the way in; only ever moved later  |
| Purged        | the row deleted, a `purge_tombstones` row added | Gone from the index; the app still to drop the content                  |
| Tombstone     | `purge_tombstones (item_id)`                    | Kept until the app confirms; no item is made under its id meanwhile     |
| Person purge  | `person_purges (person_id)`                     | A closed account's purge, run again for 2 hours                         |
| Person notice | `person_app_notices (person, app, item)`        | What an app must hear about a closed account (`item ''` for the person) |
| Notice guest  | `person_notice_guests (person, guest)`          | A guest merged into a closed account, named in its notices' `guests`    |
| Tool notice   | `assistant_notices (person, client, app, item)` | What an app must hear about a revoked AI tool's token                   |
| Anonymised    | `ANONYMISED_PERSON` `'deleted'`                 | What a closed account's id becomes where it stays                       |

## Behaviour and state

### An item's Trash state

| From      | Event                                                     | To      | Effect                                                                                               |
| --------- | --------------------------------------------------------- | ------- | ---------------------------------------------------------------------------------------------------- |
| live      | `DELETE /items/:id`                                       | trashed | `trashed_at = now`, `trash_reason 'deleted'`, `purge_at` by tier; `trashed` event; `200 { purgeAt }` |
| live      | `DELETE ?reason=empty`                                    | trashed | reason `empty`; no event                                                                             |
| live      | daily empty clean-up                                      | trashed | reason `empty`, `empty_swept_for = updated_at`; no event                                             |
| trashed   | `POST /items/:id/restore`                                 | live    | all three cleared; `restored` event; `{ item }`                                                      |
| any       | `DELETE ?permanent=true`                                  | purged  | tombstone; the app told at once; `204`                                                               |
| live      | `restore` or `DELETE ?permanent=true`, `&from=trash`      | live    | `409 not_trashed`; nothing changes (an app's Trash door)                                             |
| trashed   | `DELETE ?from=live` (an app's delete door)                | trashed | `410 trashed`; `trashed_at` kept                                                                     |
| team item | a teammate's `DELETE ?reason=offline&permanent=true`      | trashed | the team's copy to its Trash (not purged); no event                                                  |
| own item  | `DELETE ?reason=offline&permanent=true`                   | purged  | no event (the item and its History go)                                                               |
| trashed   | `purge_at` (or `trashed_at` + 30 d) passed, tier confirms | purged  | daily sweep                                                                                          |
| trashed   | listed, or due, in a space whose tier keeps longer        | trashed | `purge_at` moved out to `trashed_at` + the tier's days                                               |

Delete and restore need `edit` and `manage` (owner or team, never a link). An archived item keeps `archived_at` and
its `a:<owner>` scope in the Trash, so a restore puts it back in Archived; the Trash's list and Empty Trash read the
person's `a:` scope with their own, and `sweepEmpty` passes archived items by ([archive.md](archive.md)).

A `DELETE` that moves a live item to the Trash, and a restore of a trashed one, tell its app where it stands after
the batch (`POST <app>/api/internal/items/:id/standing {archived, trashed, at}`, `waitUntil`, `standing.ts`; `afterTrashed`
and `afterRestored` in `items/trash.ts`, which also signal the knowledgebases reading it), so the
app's own clock stops in the Trash and starts again on restore (a call that fails is retried once, about a second later). One already in the Trash is not told again, and the
daily empty clean-up tells nobody ([one-explorer-contracts.md](../one-explorer-contracts.md) "Where an item
stands").

An API token's grant fetched before the trash is never cached once trashed, but one cached before it is: the item's
room refuses it as trashed on the next call, as it refuses an archived item's (Work Tracker 1323, [archive.md](archive.md)
"Other paths"), so every app answers its own `410 <noun>_trashed` at once. A restore's standing opens it again.

### The Trash routes

- `GET /trash`: the `trash` view ([items.md](items.md)).
- `DELETE /trash?app=&team=`: purges up to 1,000 (`EMPTY_TRASH_MAX`, `@liveworkspace/index-client`) trashed items of
  the scope (the team's when `team` is joined, else the person's), newest first; `app` narrows, and a delegate must
  name its own (`403 wrong_app`); the first 25 drained at once; `{ purged }`. A caller empties a whole Trash with
  `emptyWholeTrash` (`@liveworkspace/index-client`), which calls again while a call purged 1,000, at most 50 calls:
  the Explorer's Empty Trash and livediagram's and livehuddle's `DELETE /api/trash` do.

### Purging (`purgeRows`)

50 items a batch, two statements each: a tombstone (`ON CONFLICT DO NOTHING`) and the row's delete (its
opens, use days, links, passwords, Shared with me, collab rows and events cascade). `drainTombstones` asks each
app `DELETE <app>/api/internal/items/:id`, 6 at a time; a `404` counts as done; confirmed rows go, failed ones get
`attempts + 1`, `last_attempt_at`, `last_error`, all in one batch.

### The daily sweep (`23 4 * * *`, `sweep`), in order

1. `sweepEmpty`: one `UPDATE … RETURNING` moves up to 1,000 live items whose summary is `'{}'` or `hasContent = 0`,
   unchanged for 30 days, and not already swept for this `updated_at`, oldest change first (`items_empty`).
2. Up to 500 items whose purge date has passed (`COALESCE(purge_at, trashed_at + 30 d)`, on the partial expression
   index `items_purge_due`), the earliest date first. One trashed 30 days or more ago is purged whatever the tier. A
   shorter one is purged only when its space's owner's tier is confirmed to keep fewer days than it has waited: the
   tiers are read once a space (`trashDaysForHeads`, 6 at a time, on the entitlement cache), never once an item. A
   space whose tier keeps longer (an upgrade, or Pro off) has its items' dates moved out and stored; one whose tier
   cannot be learnt waits for the next run. No audit row: no person did it.
3. Drive signals for the owners of personal items moved or purged.
4. Up to 200 tombstones, longest waiting first, drained.
5. Up to 1,000 events about no item that no scope sees, deleted.
6. Up to 5,000 team audit rows older than a year, oldest first, deleted (`sweepTeamAudit`,
   [team-audit-log.md](team-audit-log.md)).
7. Logged `[index] sweep: <n> empty items to the Trash, purged <n> items, apps confirmed <n>`.

### Closing an account (`POST /internal/purge-person`)

`{ personId, teamIds? (≤ 200 ids) }` with `MERGE_KEY`. The request is recorded first (`person_purges`, renewing
`requested_at`), then `purgePerson` runs within 5 s and 300 D1 calls; `200 { done, items }` whatever is left. The
first 25 purged items are drained at once, and person notices sent.

`purgePerson`, every step in chunks of 500 rows and safe to run again:

1. Record person notices: one row per app (`item ''`), and one per item of someone else's that names them (threads,
   actions, edits), up to 5,000 per source per pass; and the guests merged into them (`person_aliases`, read before
   step 4 deletes them) into `person_notice_guests` (Work Tracker 1241).
2. Items and folders in a team that outlives them: owner becomes `deleted`.
3. Their own items (including those in teams closed with them): tombstones in, rows out.
4. Everything else theirs: folders (defaults cascade), opens, use days, Shared with me, placement defaults,
   form reads, thread people; their id in threads' participants and mentions becomes `deleted`; actions assigned to
   or by them name `deleted`, their name beside it null; an `action_assigned` event's and delivery's detail naming
   them as `assigneeId` take `deleted` and `assigneeName` null (the events through the `aa:` id range); their old `favourited` events deleted, then `actor_id
'deleted'` and `actor_name NULL` on the rest of their events; on account events (`item_id` null) whose detail's `personId` is
   them, `personId 'deleted'` and `memberName NULL`; their `drive_people` row; `actor_id 'deleted'`, `actor_name NULL`
   on webhook deliveries they did (`webhookDeliveryPurgeStatement`). Then the team audit log
   (`teamAuditPurgeStatements`): the rows of teams closed with them go; `actor_id 'deleted'`, `actor_name NULL` where
   they acted; `subject_id 'deleted'` and the detail's `personId 'deleted'`, `memberName NULL` where a team event is
   about them.
5. `settleRequest`: a finished request older than 2 hours is forgotten; else `finished_at` and `runs + 1`.

The frequent cron (`continuePurges`): up to 20 recorded purges oldest first within 30 s and 300 calls; then up to 300
tombstones never tried or not tried for an hour; then `drainPersonNotices`.

### Person notices (`drainPersonNotices`)

Rows older than 7 days are given up (logged). Up to 20 due (person, app) groups a run (never tried, or not for an
hour); each `POST <app>/api/internal/people/:id/purge { items, guests }` with up to 100 items and the person's
`person_notice_guests` (at most `PERSON_ALIASES_MAX`, 32); confirmed rows go; an app not configured counts as
confirmed; a failure gets `attempts + 1`. Each run then deletes the `person_notice_guests` of every person with no
notice left (confirmed or given up).

### AI tool notices (`assistant-notices.ts`)

[One Explorer contracts "Revoking an AI tool's token"](../one-explorer-contracts.md#revoking-an-ai-tools-token).
`POST /internal/assistant-revoked {personId, client, teamIds}` (merge key; `personId` a `user_` id, `client` 1 to 80
characters, `teamIds` at most 200 ids, else `400`) records one row per item of `ASSISTANT_APPS` (`['liveplanner']`)
in one batch, `INSERT OR IGNORE`, each source capped at `RECORD_MAX` (5,000): `items` by `owner_id` (`items_owner`),
the teams' live items by `scope` and `app` (`items_live_app`), `shared_with`, `opens` and `events` by the person
(`events_actor`). It answers `200 { items }` (the rows the batch added) and drains in `waitUntil`; the frequent cron
drains too (`step('assistant notices')`). A drain gives up rows older than 7 days (logged), then takes up to 20 due
(person, client, app) groups (never tried, or not for an hour); each
`POST <app>/api/internal/people/:id/assistant-revoked { client, items }` with up to 100 items; confirmed rows go; an
app not configured counts as confirmed; a failure gets `attempts + 1` and `last_attempt_at`. A run makes at most
`ASSISTANT_CALLS_PER_RUN` (50) calls across its groups; a group goes on in calls of 100 until its due rows run out or
a call fails, and only that call's rows are marked.

### The shared retry (`notice-queue.ts`)

The three queues that tell the apps about a change (`person_app_notices`, `person_app_merges` in
[guest-merge.md](guest-merge.md), `assistant_notices`) keep their own tables, payloads, grouping and per-run budgets,
and share one retry rule (Work Tracker 1319), so a fix to it is made once:

- `giveUpStale(db, queue, now, ...after)`: one batch deleting the rows created more than `NOTICE_GIVE_UP_MS` (7 days)
  ago, then any statements the queue adds (person notices: their orphaned guests); logs the queue's `givenUp` line.
- `dueRows(db, queue, columns, limit, now)`: up to `limit` distinct `columns` of rows never tried or last tried more
  than `NOTICE_RETRY_AFTER_MS` (1 hour) ago (`DUE_SQL`, `dueBefore`).
- `settle(db, queue, outcome, { confirm, fail }, now)`: a confirmed call (`ok`, or `app_not_configured`, an app this
  deployment does not run) deletes the `confirm` scope; any other outcome sets `attempts + 1` and `last_attempt_at` on
  the `fail` scope and logs the queue's `notTaken` line. A scope is a key (column to value) and optionally the
  `item_id`s it covers. Person notices confirm the items sent (and the `''` row) and mark the whole (person, app)
  group; merges confirm the row only while its `user_id` is the one sent and mark the (guest, app) row; AI tool
  notices confirm and mark only the call's items.

Each queue keeps its own per-run limit (20 groups, 50 merges, 20 groups and 50 calls), so a large account closure
cannot crowd out merges. Merging the three tables was set aside: a two-deploy D1 migration, in-flight purge notices
at risk, and one shared limit letting one queue starve the others.

## Data and persistence

| Table                  | Key                                 | Indexes                                          | Written by               | Read by                 |
| ---------------------- | ----------------------------------- | ------------------------------------------------ | ------------------------ | ----------------------- |
| `purge_tombstones`     | `item_id`                           | `purge_tombstones_due (last_attempt_at)`         | every purge              | drains                  |
| `person_purges`        | `person_id`                         |                                                  | purge request; settle    | the frequent cron       |
| `person_app_notices`   | `(person_id, app, item_id)`         | `person_app_notices_due (last_attempt_at)`       | `purgePerson`            | `drainPersonNotices`    |
| `person_notice_guests` | `(person_id, guest_id)`             |                                                  | `purgePerson`            | `drainPersonNotices`    |
| `assistant_notices`    | `(person_id, client, app, item_id)` | `assistant_notices_due (last_attempt_at)`        | `recordAssistantNotices` | `drainAssistantNotices` |
| `items` (Trash)        | `id`                                | `items_trash`, `items_trashed_at`, `items_empty` | delete, restore, sweeps  | the Trash, sweeps       |

`person_purges.team_ids` is a JSON list (default `'[]'`); `finished_at` null while work remains; `runs` default 0.

## Errors and edge cases

| Case                                   | Behaviour                                                |
| -------------------------------------- | -------------------------------------------------------- |
| An app never had the content           | its `404` counts as done                                 |
| An app unreachable                     | the tombstone waits; retried hourly by the frequent cron |
| A purge call runs out of time          | `done: false`; the cron finishes it                      |
| Writes with an old token after closing | the purge runs again for 2 hours and catches them        |
| An item restored unchanged             | not swept empty again for the same `updated_at`          |

## Testing

| Test                                                        | Pins                                                                                            |
| ----------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `liveworkspace/apps/index/src/items.test.ts` (35)           | the Trash among items                                                                           |
| `liveworkspace/apps/index/src/app.test.ts` (15)             | the daily purge; the empty clean-up                                                             |
| `liveworkspace/apps/index/src/account-purge.test.ts` (9)    | `POST /internal/purge-person`; telling the apps about a closed account, its merged guests named |
| `packages/index-app/src/purge.test.ts`, `anonymise.test.ts` | each app dropping rooms and anonymising                                                         |
| `liveworkspace/apps/index/src/notice-queue.test.ts`         | the shared retry: give-up, due rows, confirm and mark scopes, `app_not_configured` confirmed    |
| `liveworkspace/apps/index/src/standing.test.ts`             | the app told on trash and restore, once, a failed call retried once                             |
| `packages/index-app/src/standing-door.test.ts`              | the app's `standing` door: the body, no handler, a handler that throws                          |

## Constants and configuration

`TRASH_RETENTION_MS` 30 d (the longest any tier keeps, and the date of an item with no `purge_at`), `TRASH_DAYS_FREE` 7, `TRASH_DAYS_PRO` 30 (`packages/api-schema/src/trash.ts`), `TIER_READS_AT_ONCE` 6 (`packages/subscription/src/trash-retention.ts`), `EMPTY_ITEM_STALE_MS` 30 d (`packages/index-client`); `SWEEP_ITEMS_MAX` 500,
`TOMBSTONES_PER_RUN` 200, `EMPTY_SWEEP_MAX` 1000, `PURGE_NOW_MAX` 25, `APP_CALL_CONCURRENCY` 6, `APP_CALL_TIMEOUT_MS`
10 s (`config.ts`); `ITEMS_PER_BATCH` 50, `EMPTY_TRASH_MAX` 1000, `LOOSE_EVENTS_SWEEP_MAX` 1000 (`purge.ts`,
`items/shared.ts`); `ANONYMISED_PERSON` `'deleted'` (`@liveworkspace/index-client`), `CHUNK` 500, `TEAMS_MAX` 200, `LINGER_MS` 2 h, `FREQUENT_CRON`
`*/15 * * * *`, `TOMBSTONES_PER_FREQUENT_RUN` 300, `TOMBSTONE_RETRY_AFTER_MS` 1 h, `PURGES_PER_RUN` 20,
`CALL_BUDGET` 5 s / 300, `CRON_BUDGET` 30 s / 300 (`account-purge.ts`); `PERSON_ITEMS_PER_CALL` 100, `RECORD_MAX`
5,000, `GROUPS_PER_RUN` 20 (`person-notices.ts`); `NOTICE_RETRY_AFTER_MS` 1 h, `NOTICE_GIVE_UP_MS` 7 d (`notice-queue.ts`);
`ROOM_PURGE_TIMEOUT_MS` 3 s, `ROOM_PURGE_CONCURRENCY` 10, `BULK_PURGE_MAX` 100 (`packages/index-app/src/purge.ts`).

## Defaults ledger

- `IDX11`: an app that does not answer a tombstone is retried hourly with no give-up; person notices and merges give
  up after 7 days.
- `IDX12`: a person purge is kept and run again for 2 hours after the request, the life of an access token.
