# Tab ↔ document many-to-many

## Status

Shipped. One tab can sit in several of a person's documents at once: **Add to Another Canvas** puts the active tab into
another document, and an edit to it in either reaches the other. Each document's content lives in its own
SQLite-backed Durable Object ([API app, Storage](../015-api/api.md#storage)), so every document holding a shared tab
keeps its own copy of it under the same tab id, and the documents keep their copies in step. The mechanism is
shared with liveplanner, livedocuments and livedesign (`@liveworkspace/index-app` `tab-shares.ts` and `tab-link.ts`);
`apps/api/src/document-room/tab-shares.ts` is livediagram's part of it: how a tab taken in is stored, what a body
keeps beside it, and the images it carries.

The migration sequences as items #13 → #14 → #15 → #16 in the post-prototype haul. #13 adds the link table; #14 drops the now-redundant `change_log.document_id`; #15 denormalises participant metadata out of `change_log`; #16 ages out old `change_log` rows on a cron. (Migration 0064 later dropped `change_log` outright along with the Activity panel.)

## Data model

In each document's own SQLite (`apps/api/src/document-room/document-schema.ts`):

```sql
CREATE TABLE document_tabs (
  document_id  TEXT    NOT NULL,
  tab_id      TEXT    NOT NULL,
  order_index INTEGER NOT NULL,
  added_at    INTEGER NOT NULL,
  folder      TEXT,
  PRIMARY KEY (document_id, tab_id),
  FOREIGN KEY (document_id) REFERENCES document (id) ON DELETE CASCADE,
  FOREIGN KEY (tab_id) REFERENCES tabs (id) ON DELETE CASCADE
);

-- The OTHER documents holding each shared tab (@liveworkspace/index-app tabSharesSchema, so `item_id`).
CREATE TABLE tab_shares (
  tab_id  TEXT NOT NULL REFERENCES tabs (id) ON DELETE CASCADE,
  item_id TEXT NOT NULL,
  PRIMARY KEY (tab_id, item_id)
) WITHOUT ROWID;

-- What this document owes the other holders: a tab's body, a join, a leave.
CREATE TABLE share_outbox (
  id INTEGER PRIMARY KEY, kind TEXT NOT NULL, tab_id TEXT NOT NULL,
  to_item TEXT NOT NULL, member TEXT NOT NULL DEFAULT '',
  UNIQUE (kind, tab_id, to_item, member)
);
```

`document_tabs` holds the tab's place in its document: `order_index`, and the per-document `folder`
([Tab folders](tab-folders.md)). Both stay per document, so each document can order and file a shared tab its own
way. `tabs` holds the body ([Per-tab storage](per-tab-storage.md)).

## Keeping the copies in step

- **A write** to a shared tab (a save, a rename, a Q&A board vote, an agent's changeset) fills `share_outbox` with a
  `body` key per other holder, from a trigger on `tabs`, so no write path can forget it. The room's alarm sends
  them a few seconds after the document goes quiet (`FLUSH_IDLE_MS`), each a `receiveShares` call to the holder's
  Durable Object carrying the tab's current name and body, its write time, and the holders the sender knows. It is
  not held to the outbox push's once a minute: it is a call between documents, not a push to the index.
- **The later write wins.** A holder takes a body only when it is later than its own copy, by write time, then (two
  holders writing in the same millisecond) by content, so every holder settles on the same one. A copy taken in
  updates the tab's stats, image references and the document's outbox push as a local write does.
- **No echo.** A holder taking a copy sends it on only to holders the sender did not list; that is also how a
  holder that joined a moment ago hears of a write made by one that has not yet heard of it.
- **Images.** A body carries the images it places that the sending document may serve, and the document taking it
  in is granted those ([Images, Placement grants](../009-elements/images.md)), as a copy is.
- **Joining.** `POST /api/documents/:target/tabs/:tabId/link` with `{ from }` runs in the target's object. It reads
  the tab and its holders from `from` (`sharedTabCopy`), stores the copy at the end of the target's tab order, dated
  as the copy, then has `from` record the join (`shareJoined`): `from` lists the target, sends the other holders a
  `join`, and sends the target the tab again if it changed meanwhile.
- **Leaving.** Removing the tab from one document (`deleteTabRow`) sends the other holders a `leave` and drops
  nothing of theirs. Purging a document (the [Trash](../013-workspace/trash.md) purge, Take Offline, account
  deletion) sends each holder of each of its shared tabs a `leave` first. A holder that misses one answers `gone`
  the next time it is sent the tab, and is dropped then; so is any holder that no longer holds it.
- **Trash.** Trashing a document changes none of this: its shared tabs stay in step until it is purged.
- **Failures.** A send that fails stays in `share_outbox` and is tried again after a wait that starts at a minute and doubles, at most an hour, so a holder that keeps failing is not called every minute; after 12 failures it is parked (kept, not sent, `[tab-shares] parked`) until the next write to the tab replaces it ([one-explorer-contracts.md](../../../../liveworkspace/docs/specs/004-index/one-explorer-contracts.md#when-a-push-fails)).

Cross-document realtime is not part of this: a document open in another window shows another holder's write on
reload, as it always did.

### One team, or one person's own

A shared tab never crosses a team's edge ([A shared tab stays in one scope](../../../../liveworkspace/docs/specs/004-index/one-explorer-contracts.md#a-shared-tab-stays-in-one-scope)): its
holders are all documents of one team, or all personal documents of one owner, as the index has them now.

- **Linking** refuses two documents in different scopes, 403 (`different_scope`), before anything is read or written.
  The Add to row lists only the documents in the same scope as this one (`addToDocumentTargets`), and its error toast says
  so when the api refuses one anyway ("... can only be added to a canvas in the same team").
- **Sending.** Before a drain sends a body or a join, it asks the index for the scopes of this document and of the
  holders it is about to call (`POST /app/item-scopes`, one call per drain, each answer kept a minute). A holder in
  another scope is detached: dropped from `tab_shares` with whatever was waiting for it, sent a `leave` so it drops
  this document too, and logged (`[tab-shares] detached`). It is sent nothing of the tab, and each keeps its last copy as
  an ordinary tab. So a link made before the rule, or one left behind when a document moves into another team or out of
  one, stops at the next write to the tab on either side.
- When the index cannot be asked, the keys that needed its answer wait and are tried again like a failed send.

### Shared-tab notice

`GET /api/documents/:id/shared-tabs` answers `{ sharedTabs: { tabs, documents } }`: how many of the document's tabs
are also in other documents, and how many documents, read from its `tab_shares`
(`sharedTabsSummary`, `apps/api/src/document-room/tab-shares.ts`). The Take Offline confirmation
(`fetchSharedTabsNotice`, `apps/editor/lib/shared-tabs-notice.ts`, waiting at most 1.5 s for it) adds a sentence
saying those tabs stay in the other documents. Delete asks nothing: it moves the document to the Trash, where its
shared tabs stay in step, and Undo brings it back. It answers exactly the callers who may delete the document, in the DELETE's order: 400 with no
caller, 404 when missing, 403 otherwise.

## Add to Another Canvas

The tab menu's **Add to Another Canvas** row opens `AddTabToDocumentDialog`, a filterable tile grid of the caller's other
documents with their snapshot previews ([Document SVG snapshots](document-snapshots.md)). Picking one calls
`apiLinkTab` (`apps/editor/lib/api/tabs.ts`), the link route above with this document as `from`. The route answers
`{ tab }` as the target now holds it; a repeat answers the tab as it is. It is the caller's to make on both sides
(`linkSharedTab`, `mayLinkTabs`): they must edit the target and `from` as their own, an edit grant from the index on
each (the request's for the target, one fetched for `from`) that no share link gave and no tab scope narrows, and not
from a workbench session; and `from` must hold the tab. So nobody links a tab they cannot edit, or into a document
they cannot edit: 403 otherwise, 404 for a tab or `from` that is not there, 400 with no `from` or `from` the target
itself, 409 (`too_many_holders`) when the tab is already in 20 documents (`MAX_TAB_HOLDERS`). The row is offered for the documents `addToDocumentTargets` lists
(`apps/editor/lib/add-to-document-targets.ts`).

### Cost

A save of a shared tab costs what any save does (the trigger's `tab_shares` check is a primary-key read). A tab is
held by at most 20 documents, so one write fans out to at most 19 calls. Sending a 1 MB tab to 19 holders measured
about 52 ms of CPU in the tests, every receiver included (`document-room-store.test.ts`, budget 2 s). Opening a
document costs nothing more for its shared tabs: each holder reads its own copy. Each join tells every earlier
holder, so a tab shared into _n_ documents has sent about n²/2 small `join` messages over its life (171 at the cap);
a drain sends at most 50 messages, and a body goes once per drain however many holders it is for.

## Copies

`POST /api/documents/:id/copy` copies the tab bodies into fresh tab rows of the new document, shared with nothing, in one transaction in
the new document's object (`importDocumentCopy`, `apps/api/src/document-room/document-content.ts`), and re-points
any tab or element link, and any Tab Window's tab, from the source tab id to its copy's (`remapTabLinks`,
`@livediagram/document`).

## Cross-references

- [API app](../015-api/api.md): the Storage section and the endpoint table.
- [Per-tab storage](per-tab-storage.md): why a tab body is a row of its own.
