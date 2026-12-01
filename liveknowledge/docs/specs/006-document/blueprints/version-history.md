# Version history blueprint

Derived from [Version history](../version-history.md). Rules are numbered `VH<n>`; each maps to a test.

## Domain and naming

| Spec term         | Identifier                                                                                                                                             |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| version           | a `tab_versions` row, or a `tab_named_versions` row with its `snapshots` row; `VersionSummary` on the wire (`@liveknowledge/api-schema` `versions.ts`) |
| kind              | `VersionKind` = `'save' \| 'idle' \| 'agent' \| 'restore' \| 'manual'`                                                                                 |
| named version     | a `tab_versions` row whose `name` is not NULL, or a version in the snapshots' store (always named)                                                     |
| the two stores    | `tab_versions` (the old store) and the snapshots' store (`db/named-versions.ts` over `@liveworkspace/snapshots/server`)                                |
| automatic version | a row whose `name` is NULL                                                                                                                             |
| restore           | `restoreVersion` (`apps/api/src/versions/restore.ts`)                                                                                                  |
| make a copy       | `copyVersion` (`apps/api/src/versions/copy.ts`)                                                                                                        |
| what changed      | `versionChanges(version, now)` (`@liveknowledge/document` `version-changes.ts`)                                                                        |
| Version History   | `VersionHistoryPanel` (`apps/editor/components/versions/`)                                                                                             |

## Data and persistence

Schema step 8 (`document-room/document-schema.ts` `V8`, from `versions/version-schema.ts`):

```sql
CREATE TABLE IF NOT EXISTS tab_versions (
  id           TEXT    PRIMARY KEY,            -- 'v_' + 16 hex
  tab_id       TEXT    NOT NULL REFERENCES tabs (id) ON DELETE CASCADE,
  rev          INTEGER NOT NULL,               -- the tab revision it holds
  kind         TEXT    NOT NULL CHECK (kind IN ('idle', 'agent', 'restore', 'manual', 'save')),
  name         TEXT    NULL,                   -- named when not NULL
  author_id    TEXT    NULL,                   -- for anonymising; never on the wire
  author_name  TEXT    NULL,
  author_color TEXT    NULL,
  tab_name     TEXT    NOT NULL,               -- the tab's name then
  data         TEXT    NOT NULL,               -- tabs.data as it was (the body minus id and name)
  bytes        INTEGER NOT NULL,               -- length(CAST(data AS BLOB))
  element_count INTEGER NOT NULL,
  saved_at     INTEGER NOT NULL,               -- tabs.updated_at as it was
  created_at   INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS tab_versions_by_tab ON tab_versions (tab_id, saved_at);
CREATE INDEX IF NOT EXISTS tab_versions_by_rev ON tab_versions (tab_id, rev);
```

- **VH1 idle trigger.** `tab_versions_idle BEFORE UPDATE OF data ON tabs WHEN NEW.data IS NOT OLD.data AND
OLD.updated_at <= NEW.updated_at - VERSION_IDLE_MS` inserts OLD as kind `idle` unless a row for `(OLD.id,
OLD.rev)` exists. A statement the revision trigger aborts takes the insert with it.
- **VH1a save trigger.** `tab_versions_saved AFTER UPDATE OF data ON tabs WHEN NEW.data IS NOT OLD.data AND
instr(NEW.data, '"draft":') = 0 AND json_valid(OLD.data) AND json_valid(NEW.data) AND the saved flows differ`
  (`json_remove(json_extract(OLD.data, '$.articles'), '$.draft') IS NOT json_extract(NEW.data, '$.articles')`) inserts
  NEW as kind `save` unless a row for `(NEW.id, NEW.rev)` exists, naming `OLD.data`'s `$.draft.by` (or nobody). The
  idle trigger's WHEN also asks `instr(OLD.data, '"draft":') = 0`. The tab PUT stamps the saver
  (`saveVersionStampStatement`, in the batch that notes the page's writer: author id, name and colour of the row at the revision it wrote) when its save changed the saved
  page and left no draft.
- **VH1b schema step 34.** Rooms made before it rebuild `tab_versions` once (`VERSION_SAVE_STEP`): the CHECK takes
  `save`, rows copied as they are, the indexes and the three triggers made again.
- **VH2 prune trigger.** `tab_versions_prune AFTER INSERT ON tab_versions` deletes, for `NEW.tab_id`, unnamed rows
  past the newest `VERSION_AUTO_MAX` (by `created_at DESC, rowid DESC`), unnamed rows with `created_at < NEW.created_at -
VERSION_AUTO_MAX_DAYS`, and unnamed rows whose running byte total from the newest passes
  `VERSION_AUTO_MAX_BYTES` (a window `SUM`). The newest row is never pruned by bytes.
- **VH3 one per revision.** Every insert guards `NOT EXISTS (… tab_id = ? AND rev = ?)`; no UNIQUE index, so no
  conflict can abort the write that fired it.
- **VH4 agent capture.** `agentVersionStatement` inserts the stored row as kind `agent` before a changeset's tab
  write in the same batch (`writeChangeset`'s `preStatements`), when a token writes, the tab exists, and no
  `agent_changesets` row of that token on that tab has `created_at > now - VERSION_AGENT_BURST_MS`. The page route's
  page-only write runs it first, as its own statement.
- **VH5 restore capture.** The restore reads the version for the stored revision, or inserts one (kind `restore`)
  in the restore's batch with an id minted in the api; that id is `undoVersionId`.
- **VH6 upkeep.** `maintain` deletes unnamed rows with `created_at < now - VERSION_AUTO_MAX_DAYS` beside the
  changeset retention.
- **VH7 anonymise.** `anonymiseDocument` rewrites `tab_versions.data` through `anonymiseJsonText` where
  `instr(data, person)`, and sets `author_id`/`author_name` to the anonymised person.
- **VH8 copies.** A document copy (`exportCopy`) reads `tabs` only: no versions travel.
- **VH29 pictures a version holds.** Schema step 47 (`versionImagesSchema`, `@liveworkspace/api-kit`
  `version-image-refs.ts`): `version_images (version_id PRIMARY KEY, tab_id, image_ids)` WITHOUT ROWID, one row per
  scanned version of either store (`image_ids` a JSON array, `[]` for none). `version_images_gone` (AFTER DELETE ON
  `tab_versions`) and `version_images_named_gone` (AFTER DELETE ON `tab_named_versions`) delete the version's row;
  `outbox_version_images_gone` (AFTER DELETE ON `version_images` WHEN `image_ids <> '[]'`) keys the document's
  `images` push. `pushImageRefs` (`document-room/document-outbox.ts`) first runs `scanVersionImages`: one
  id-only probe for unscanned versions (none: no body read); one INSERT recording `[]` for every unscanned body
  without `"imageId"` text (a CASE asks the scan row before `instr`); then batches of `VERSION_SCAN_BATCH` (8)
  bodies through `imageRefIdsFromData`; then named versions, eight at a time with all their chunks in one read
  (short chunks fall back to `imageRefIdsFromText`). Each scan row is written only while its version exists. The
  set sent is the tabs' `documentImageIds` then `keptVersionImageIds`, deduplicated, capped at
  `MEDIA_REFS_PER_DOCUMENT_MAX`; grants are written for the tabs' ids alone. `maintain` sets the drain due when it
  pruned a version, so the push that frees its pictures does not wait for the next write.
- **VH25 the agent column, schema step 43.** `versionAgentSchemaStep` (`versions/version-schema.ts`) adds
  `author_agent TEXT NULL` to `tab_versions` when `PRAGMA table_info(tab_versions)` lacks it (as V18 asks before its
  ALTER), so it is safe however far a room got and runs again harmlessly. Rows from before it read NULL: a person's.
  The snapshots' store keeps no agent: a named version names whoever named it, always a person.
- **VH26 the agent's stamp.** After an agent's write lands (`notePageWriteAfter`, `routes/changesets.ts`: a changeset,
  a revert, the Pages route's `write_page`, a version restore), the batch that notes the page's writer also runs
  `agentVersionsStampStatement` (`db/versions.ts`): the `PageWriter`'s agent name (`writerOf`, the same name the page's
  Created and Updated keep) set as `author_agent` on (a) the `save` row at the tab's current revision, which the save
  trigger kept with nobody or a draft's writer, now named the token's person (`authorOf`: id, name, colour), and (b)
  the `agent` and `restore` rows of that person on that tab kept within `VERSION_AGENT_BURST_MS` that carry no agent
  yet: the version before this burst. Rows that already name an agent are left alone. One `UPDATE`, in the batch the
  write's stamp already sends: no extra round trip. A person's Save (`saveVersionStampStatement`) sets
  `author_agent = NULL`.
- **VH27 the wire.** `versionAuthorOf` answers `{ name, color, agent }` when `author_agent` is a non-empty string,
  `{ name, color }` otherwise.

Schema step 11 (`document-schema.ts` `V11`, from `versions/named-store-schema.ts`), additive and idempotent: the
platform's `SNAPSHOT_SCHEMA` (SN3, `CREATE ... IF NOT EXISTS`, the same SQL its store runs on first use), then

```sql
CREATE TABLE IF NOT EXISTS tab_named_versions (
  snapshot_id   TEXT    PRIMARY KEY,          -- the snapshots row ('s_' + 16 hex), item_id 'tab:' || tab_id
  tab_id        TEXT    NOT NULL REFERENCES tabs (id) ON DELETE CASCADE,
  rev           INTEGER NOT NULL,             -- the tab revision it holds
  tab_name      TEXT    NOT NULL,             -- the tab's name then
  element_count INTEGER NOT NULL,
  saved_at      INTEGER NOT NULL              -- tabs.updated_at as it was
);
CREATE INDEX IF NOT EXISTS tab_named_versions_by_tab ON tab_named_versions (tab_id, rev);
CREATE TRIGGER IF NOT EXISTS tab_named_versions_gone AFTER DELETE ON tab_named_versions
BEGIN
  DELETE FROM snapshot_chunks WHERE snapshot_id = OLD.snapshot_id;
  DELETE FROM snapshots WHERE id = OLD.snapshot_id;
END;
```

- **VH20 Name This Version through the snapshots' store.** `keepNamedVersion` reads the tab row once (`rev`, `name`,
  `data`, `element_count`, `updated_at`) and calls `takeSnapshot` (SN31) with item id `tab:<tabId>`, kind `manual`,
  `keep: null`, and `alongside` the `tab_named_versions` insert guarded `NOT EXISTS` for `(tab_id, rev)` followed by a
  delete of the snapshot row when no revision row names it (a lost race keeps nothing; the route names what holds the
  revision on the next try). A throw falls back to `copyTabStatement` (kind `manual`), logged `[versions] refused`
  `store`.
- **VH21 read both.** `listVersions` runs one query per store (`tab_versions` by `(tab_id, saved_at)`; `tab_named_versions`
  joined to `snapshots` by `tab_id`), merges by `saved_at DESC, rev DESC`, and drops an unnamed `tab_versions` row whose
  revision a snapshots' store version holds. `getVersion`, `versionAtRev` (the snapshots' store first) and
  `namedVersionCount` (the sum) read both. A throw from the snapshots' store reads as empty, logged `[versions] refused`
  `store`; `tab_versions` is always read on its own.
- **VH22 names in the snapshots' store.** A rename is `renameSnapshot` (SN32). Removing the name inserts the version
  into `tab_versions` (its id, kind `manual`, name NULL, its author, tab name, body, bytes, element count, saved and
  created times) guarded `NOT EXISTS` for `(tab_id, rev)`, and deletes its `tab_named_versions` row, in one batch; the
  trigger drops its snapshot rows. The answer is the `tab_versions` row now holding the revision.
- **VH23 gone with the tab.** Deleting a tab cascades to `tab_named_versions`, whose trigger deletes the snapshot and
  its chunks; the document's own snapshots (item id the document's) are never touched.
- **VH24 anonymise both.** `anonymiseDocument` also clears the author of every snapshots row they took, the named
  versions and the document's own snapshots alike (`clearSnapshotAuthors`, SN34, Work Tracker 1310), and rewrites
  each named version's text through `anonymiseJsonText` with `rewriteSnapshotText` (SN33) where it mentions the
  person. The document's own snapshots keep their text: it is the owner's file.

## Interfaces and contracts

`@liveknowledge/api-schema` `versions.ts`: the constants of the spec's table, `VERSION_NAME_MAX` (= the name cap),
`VersionKind`, `VersionSummary`, `VersionListResponse`, `VersionReadResponse`, `VersionRestoreResponse`,
`VersionCopyResponse`.

Routes (`apps/api/src/routes/versions.ts`, `handleVersionRoutes`, dispatched first among the tab subresources):

- **VH9 list / read** gate `gateGrant`; a Community grant, or a tab link on another tab, reads 404. Read answers the
  body through `rowToTab` (migrated) with the tab's id and the version's tab name, comment author ids redacted for a
  non-owner as the tab read does.
- **VH10 name current** gate `gateEdit`; body `{ name }` trimmed and capped (`truncateName`); empty is `400
invalid_name`. Renames the named version holding the stored revision (either store), or keeps a new one in the
  snapshots' store (VH20); `409 too_many_names` when 25 named versions exist across both stores and none holds the
  revision.
- **VH11 rename** gate `gateEdit`; `{ name: string | null }`; null or blank unnames. In `tab_versions` it sets
  `name` in place; in the snapshots' store see VH22. The editor replaces the row it renamed with the answer, by the id
  it sent, so an answer of another id (VH22's automatic version standing) replaces it too.
- **VH12 restore** gate `gateEdit`; see Behaviour.
- **VH13 copy** gate `gateEdit`, refused 403 for a tab link; `{ name? }`.
- Every route answers 404 for a tab the document lacks or a version of another tab.

## Behaviour and state

- **VH14 restored tab.** `restoredTab(stored, body)`: the version's body with the stored tab's `id`, `name`,
  `locked`, and, for each element present in both by id, the stored element's `LIVE_ELEMENT_FIELDS`. Migrated with
  `migrateIncomingTab`. Comment authors are not rewritten: the body came from the store.
- **VH15 restore.** Up to `SUBMIT_ATTEMPTS`: read the stored tab and `lastChangesetRev`; build the restored tab; when
  its JSON equals the stored body, answer `{ restored: null }`; an agent's restore checks held targets
  (`heldTargets` over the element ops) and answers `409 elements_held`; with element changes, `writeChangeset`
  (summary `Restored a version` or `Restored “<name>”`, cut to 80, `preStatements` the restore capture); with none,
  the capture then `upsertTabAtRev`. A stale write retries; past the attempts `409 tab_busy`. Then
  `relayPages(restoreRoomOps(stored, restored))`.
- **VH16 room ops.** `restoreRoomOps(before, after)`: one `tab-meta` patch of every body field other than
  `elements`, `articles`, `id`, `name`, `locked`, `folder`, `connection` that differs (`clear` for the absent ones,
  `pageSteps` when `pages` differ), then `tabArticleOps(before, after, { grow: true })`.
- **VH17 copy.** A new tab id (`crypto.randomUUID()`), the version's body under it without `locked` or the live element fields, named the request's name or `<tab name>
(copy)`, capped; written by `writeChangeset` with no stored tab at `nextOrderIndex(document.tabs)`.
- **VH18 editor restore.** The panel marks the tab as its own restore (`own-restores.ts`) for the request, so the
  relayed changeset raises no changeset toast on the restorer's screen; it then shows "Restored “<page>” to the
  version kept <when>" with Undo, which restores `undoVersionId` the same way and reads "Restore of “<page>” undone".
- **VH28 an agent's version on screen.** `VersionRow` and `VersionDetail` draw an author with `agent` as
  `agentForPerson(agent, name)` ("Claude for Priya Shah", `@liveworkspace/ui/agent-for-person`)
  and the shared `AiWriterMark` sparkle after it, worded by `aiVersionWords(kind)` (`version-words.ts`: `save` "Saved
  by AI", `agent` "Edited by AI", `restore` "Restored by AI", `manual` "Named by AI", `idle` "Changed by AI"). A
  person's author keeps their colour dot and name.
- **VH19 editor gate.** Name, Restore and Make a Copy render only when `can.edit` (Make a Copy also needs no tab
  scope); History renders when the document is server-stored, hydrated, not offline, not embedded and not in a
  workbench frame, no welcome is open and no Community visitor holds the session. It is the footer's
  (`useVersionHistoryInTools` in `ChromeControls`, from the tab bar's `onOpenHistory`, offering it to the Tools
  History row through `usePublishItemVersions`; footer-tools-menu blueprint FM9),
  never the header's: `EditorHeader` gets no `leadAction`.

## Errors and edge cases

| Case                                 | Handling                                                                           |
| ------------------------------------ | ---------------------------------------------------------------------------------- |
| Version of another tab, or gone      | 404 `not_found`                                                                    |
| Tab deleted while the panel is open  | The list read 404s: the panel says "This tab is gone."                             |
| Restore of content equal to now      | 200 `{ restored: null }`; the panel says "Already the current version of “<page>”" |
| Tab changes during a restore         | Retry from the read; 409 `tab_busy` after the attempts                             |
| Copy past the tab cap                | 413 `tab_too_large`                                                                |
| A version body that no longer parses | 404 on read and restore, logged `[versions] refused` `unreadable`                  |
| 26th name                            | 409 `too_many_names`                                                               |

## Security and trust

- Every route asks the grant first; writes ask `gateEdit` on the tab. A Community pass reads nothing.
- Comment author ids in a version are redacted for a non-owner, as in a tab read.
- A name is user text: capped to `VERSION_NAME_MAX`, whitespace collapsed, shown as text only.

## Performance and limits

- The idle trigger's WHEN is two integer reads on the hot autosave path; the copy is a row copy in SQLite.
- The save trigger's WHEN on a draft's autosave is a byte scan of NEW for the draft key; only a write with no draft
  parses both bodies. Measured on node:sqlite, 2.2 MB page: +0.8 ms a draft autosave, +3.7 ms a Save that keeps a
  version; 15 KB page: +0.006 ms and +0.025 ms (spec "The save check is cheap on a draft's autosave").
- The list reads summaries only (no `data`): one query per store, `tab_versions` by its `(tab_id, saved_at)` index and
  the snapshots' store by `tab_named_versions (tab_id, rev)` joined on the snapshot's primary key: at most 75 rows
  between them (50 automatic, 25 named), merged in memory.
- Name This Version reads the tab body into the api once (at most the 2 MB tab cap) to write it as chunks; the old store
  copied it inside SQLite. Measured on node:sqlite with a 1.9 MB tab: 5.8 ms to keep a named version (2.2 ms for the old copy), 0.8 ms to open one (0.5 ms), and 0.4 ms to list 60 versions from both stores.
- Storage per tab is bounded by VH2 plus 25 named versions (spec "What it costs").
- The editor reads one version body per selection, keeps 8, and renders its pages once per version (memoised); the
  change summary is one pass over each side's elements by id.

## Presentation and UX

As the spec's "In the editor". The panel is `fixed` over the whole editor (`inset-0`) at `--z-modal`, with its own bar; its rail is a `<nav>` with an
ordered list per day; each row is a button with `aria-current` when selected. Restore confirms in place (the
action bar swaps to "Restore this version? … Restore / Cancel").

## Accessibility

- The panel is a `role="dialog"` with `aria-modal="true"` labelled by its bar's heading; focus is trapped in it,
  Escape closes and focus returns to History.
- Outline colours are never the only signal: the summary line says the counts in words, and the legend names them.

## Observability

`[versions] kept`, `[versions] pruned`, `[versions] restored`, `[versions] copied`, `[versions] refused`; the
idle and agent captures inside SQL are logged by the restore and copy that read them, never on the save path.

## Testing

| Rule         | Test                                                                                                              |
| ------------ | ----------------------------------------------------------------------------------------------------------------- |
| VH1-VH3      | `apps/api/src/db/versions.test.ts`                                                                                |
| VH1a, VH1b   | `apps/api/src/versions/save-versions.test.ts`, `apps/api/src/routes/versions.test.ts` (a Save through the PUT)    |
| VH4          | `apps/api/src/db/versions.test.ts`, `apps/api/src/routes/versions.test.ts` (agent burst)                          |
| VH5, VH15    | `apps/api/src/routes/versions.test.ts` (restore)                                                                  |
| VH6          | `apps/api/src/db/versions.test.ts` (upkeep)                                                                       |
| VH7          | `apps/api/src/document-room/document-room-store.test.ts`                                                          |
| VH9-VH13     | `apps/api/src/routes/versions.test.ts` (roles: Viewer, Participant, Editor, tab link, Community)                  |
| VH14, VH16   | `apps/api/src/versions/restore-tab.test.ts`                                                                       |
| VH17         | `apps/api/src/routes/versions.test.ts` (copy)                                                                     |
| VH18, VH19   | `apps/editor/components/versions/*.test.tsx`                                                                      |
| VH25-VH27    | `apps/api/src/db/versions.test.ts` (step, stamp, by line), `apps/api/src/routes/agent-authorship.test.ts`         |
| VH28         | `apps/editor/components/versions/VersionHistoryPanel.test.tsx` (an agent's row and detail)                        |
| VH20-VH23    | `apps/api/src/db/named-versions.test.ts`, `apps/api/src/routes/versions.test.ts` (old store only, new only, both) |
| VH24         | `apps/api/src/document-room/document-room-store.test.ts`                                                          |
| VH29         | `packages/api-kit/src/version-image-refs.test.ts`, `apps/api/src/document-room/document-room-store.test.ts`       |
| what changed | `packages/document/src/version-changes.test.ts`                                                                   |
| storage      | `apps/api/src/versions/version-storage.test.ts` (typical and large tab bytes)                                     |

## Constants and configuration

The spec's Bounds table, in `@liveknowledge/api-schema` `versions.ts`, each with its safe range: idle 5 to 120
minutes, burst 1 to 60 minutes, auto max 10 to 200, days 7 to 90, bytes 4 to 64 MiB, named 5 to 100.
