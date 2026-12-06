# Tab ↔ project many-to-many

## Status

Shipped, with no way in from liveplanner any more. One tab can sit in several of a person's plans at once, and an
edit to it in either reaches the other. liveplanner does not offer **Add to Plan** (owner, 2026-11-13): a plan's
tabs show its cards, and a card's content is stored in the plan it came from, so a tab carried into another plan
would not take its cards with it. A tab already shared into another plan before then stays shared and in step,
so the mechanism below stays for it. Each plan's content lives in its own
SQLite-backed Durable Object ([API app, Storage](../015-api/api.md#storage)), so every plan holding a shared tab
keeps its own copy of it under the same tab id, and the plans keep their copies in step. The mechanism is
shared with livediagram, livedocuments and livedesign (`@liveworkspace/index-app` `tab-shares.ts` and `tab-link.ts`);
`apps/api/src/plan-room/tab-shares.ts` is liveplanner's part of it: how a tab taken in is stored, what a body
keeps beside it, and the sheet references it makes.

## Data model

In each plan's own SQLite (`apps/api/src/plan-room/plan-schema.ts`):

```sql
CREATE TABLE plan_tabs (
  plan_id  TEXT    NOT NULL,
  tab_id      TEXT    NOT NULL,
  order_index INTEGER NOT NULL,
  added_at    INTEGER NOT NULL,
  folder      TEXT,
  PRIMARY KEY (plan_id, tab_id),
  FOREIGN KEY (plan_id) REFERENCES plan (id) ON DELETE CASCADE,
  FOREIGN KEY (tab_id) REFERENCES tabs (id) ON DELETE CASCADE
);

-- The OTHER plans holding each shared tab (@liveworkspace/index-app tabSharesSchema, so `item_id`).
CREATE TABLE tab_shares (
  tab_id  TEXT NOT NULL REFERENCES tabs (id) ON DELETE CASCADE,
  item_id TEXT NOT NULL,
  PRIMARY KEY (tab_id, item_id)
) WITHOUT ROWID;

-- What this plan owes the other holders: a tab's body, a join, a leave.
CREATE TABLE share_outbox (
  id INTEGER PRIMARY KEY, kind TEXT NOT NULL, tab_id TEXT NOT NULL,
  to_item TEXT NOT NULL, member TEXT NOT NULL DEFAULT '',
  UNIQUE (kind, tab_id, to_item, member)
);
```

`plan_tabs` holds the tab's place in its plan: `order_index`, and the per-plan `folder`
([Tab folders](tab-folders.md)). Both stay per plan, so each plan can order and file a shared tab its own
way. `tabs` holds the body ([Per-tab storage](per-tab-storage.md)).

## Keeping the copies in step

- **A write** to a shared tab (a save, a rename, an agent's changeset) fills `share_outbox` with a
  `body` key per other holder, from a trigger on `tabs`, so no write path can forget it. The room's alarm sends
  them a few seconds after the plan goes quiet (`FLUSH_IDLE_MS`), each a `receiveShares` call to the holder's
  Durable Object carrying the tab's current name and body, its write time, and the holders the sender knows. It is
  not held to the outbox push's once a minute: it is a call between plans, not a push to the index.
- **The later write wins.** A holder takes a body only when it is later than its own copy, by write time, then (two
  holders writing in the same millisecond) by content, so every holder settles on the same one. A copy taken in
  updates the tab's stats, sheet references and the plan's outbox push as a local write does.
- **No echo.** A holder taking a copy sends it on only to holders the sender did not list; that is also how a
  holder that joined a moment ago hears of a write made by one that has not yet heard of it.
- **What the tab holds, and what the plan holds.** A body is the tab: a Dashboard's layout, a Form's questions.
  A board's cards and a Sheet's cells are rows of the plan ([Plan](../026-plan/), [Sheets](../029-sheets/)), so
  a tab showing them could never be carried across alone. A Form's link and its responses are the plan's too
  ([Forms](../030-forms/forms.md)): the Form in another plan takes responses once that plan publishes it. A Dashboard
  slot showing another of this plan's tabs reads as deleted in a plan without that tab. The sheet references a body
  makes are recorded in each holder as a local write's are.
- **Joining.** `POST /api/projects/:target/tabs/:tabId/link` with `{ from }` runs in the target's object. It reads
  the tab and its holders from `from` (`sharedTabCopy`), stores the copy at the end of the target's tab order, dated
  as the copy, then has `from` record the join (`shareJoined`): `from` lists the target, sends the other holders a
  `join`, and sends the target the tab again if it changed meanwhile.
- **Leaving.** Removing the tab from one plan (`deleteTabRow`) sends the other holders a `leave` and drops
  nothing of theirs. Purging a plan (the [Trash](../013-workspace/trash.md) purge, Take Offline, account
  deletion) sends each holder of each of its shared tabs a `leave` first. A holder that misses one answers `gone`
  the next time it is sent the tab, and is dropped then; so is any holder that no longer holds it.
- **Trash.** Trashing a plan changes none of this: its shared tabs stay in step until it is purged.
- **Failures.** A send that fails stays in `share_outbox` and is tried again after a wait that starts at a minute and doubles, at most an hour, so a holder that keeps failing is not called every minute; after 12 failures it is parked (kept, not sent, `[tab-shares] parked`) until the next write to the tab replaces it ([one-explorer-contracts.md](../../../../liveworkspace/docs/specs/004-index/one-explorer-contracts.md#when-a-push-fails)).

Cross-plan realtime is not part of this: a plan open in another window shows another holder's write on
reload, as it always did.

### One team, or one person's own

A shared tab never crosses a team's edge ([A shared tab stays in one scope](../../../../liveworkspace/docs/specs/004-index/one-explorer-contracts.md#a-shared-tab-stays-in-one-scope)): its
holders are all plans of one team, or all personal plans of one owner, as the index has them now.

- **Linking** refuses two plans in different scopes, 403 (`different_scope`), before anything is read or written.
  - **Sending.** Before a drain sends a body or a join, it asks the index for the scopes of this plan and of the
    holders it is about to call (`POST /app/item-scopes`, one call per drain, each answer kept a minute). A holder in
    another scope is detached: dropped from `tab_shares` with whatever was waiting for it, sent a `leave` so it drops
    this plan too, and logged (`[tab-shares] detached`). It is sent nothing of the tab, and each keeps its last copy as
    an ordinary tab. So a link made before the rule, or one left behind when a plan moves into another team or out of
    one, stops at the next write to the tab on either side.
- When the index cannot be asked, the keys that needed its answer wait and are tried again like a failed send.

### Shared-tab notice

`GET /api/projects/:id/shared-tabs` answers `{ sharedTabs: { tabs, projects } }`: how many of the plan's tabs
are also in other plans, and how many plans, read from its `tab_shares`
(`sharedTabsSummary`, `apps/api/src/plan-room/tab-shares.ts`). The Take Offline confirmation
(`fetchSharedTabsNotice`, `apps/editor/lib/shared-tabs-notice.ts`, waiting at most 1.5 s for it) adds a sentence
saying those tabs stay in the other plans. Delete asks nothing: it moves the plan to the Trash, where its
shared tabs stay in step, and Undo brings it back. It answers exactly the callers who may delete the plan, in the DELETE's order: 400 with no
caller, 404 when missing, 403 otherwise.

## Add to Plan

Not offered (owner, 2026-11-13; see "Status"). The tab menu has no Add to Plan row and the editor no picker for it.
The link route (`POST /api/projects/:id/tabs/:tabId/link`, `linkSharedTab`, `mayLinkTabs`) stays in the api for the
platform's shared mechanism and the tabs shared before; nothing in liveplanner's editor calls it.

### Cost

A save of a shared tab costs what any save does (the trigger's `tab_shares` check is a primary-key read). A tab is
held by at most 20 plans, so one write fans out to at most 19 calls. Sending a 1 MB tab to 19 holders measured
about 98 ms of CPU in the tests, every receiver included (`plan-room-store.test.ts`, budget 2 s). Opening a
plan costs nothing more for its shared tabs: each holder reads its own copy. Each join tells every earlier
holder, so a tab shared into _n_ plans has sent about n²/2 small `join` messages over its life (171 at the cap);
a drain sends at most 50 messages, and a body goes once per drain however many holders it is for.

## Copies

`POST /api/projects/:id/copy` copies the tab bodies into fresh tab rows of the new plan, shared with nothing, in one transaction in
the new plan's object (`importPlanCopy`, `apps/api/src/plan-room/plan-content.ts`), and re-points
any tab or element link, and any stored Tab Window's tab ([retired](../009-elements/tab-window.md)), from the source tab id to its copy's (`remapTabLinks`,
`@liveplanner/project`).

## Cross-references

- [API app](../015-api/api.md): the Storage section and the endpoint table.
- [Per-tab storage](per-tab-storage.md): why a tab body is a row of its own.
