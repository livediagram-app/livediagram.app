# Snapshots

Status: built (Work Tracker 948)

## What

A **snapshot** is a save point for a whole item: a plan, a livediagram document, a livedocuments document, a design or
a Space. Anyone who can edit the whole item takes one by hand, names it if they like, and can later **revert** the
item to it. A revert puts the item back for everyone with it open. An item's
[automation rules](../018-automations/automations.md) can take one and revert to one too
([Taken and reverted by a rule](#taken-and-reverted-by-a-rule)).

Snapshots are save points, not an activity log: nothing is taken unless a person or one of the item's rules asks, no
edit is recorded one by one, and nothing is kept beyond the latest five and the few a rule names. They replace the hourly snapshots, the operation log and the Free and Pro
retention ideas (the owner's direction, 2026-11-15). They are on every tier.

**With Pro on** ([subscription.md](../019-subscription/subscription.md) "Tiers and limits") the item's owner's tier sets
how much is kept: on Free the latest five, each for 7 days from when it was taken; on Pro and Pro for Teams the latest
50, with no age limit. A snapshot past its 7 days is dropped the next time the item's snapshots are listed or one is
taken, never while a revert to it is running. With Pro off nothing changes: the latest five, kept until pushed out.

While the item's owner's tier cannot be learnt (the item names no owner to the app, or the subscription service
cannot say), nothing is dropped for its age and the latest **five** are kept, as on Free: not knowing never gives an
item more than Free keeps. An item that already holds more than five keeps them (they can only be a paying owner's,
and a dropped snapshot cannot be brought back), up to 50. A snapshot one of the item's rules names is kept beside these, whatever the tier, and is never dropped for its age. The dialog then says how many are kept and nothing of a
tier.

livedocuments' Version History (its `006-document/version-history.md`) is a different thing kept beside them:
automatic versions of one tab, named or not, restored one tab at a time. A snapshot is the whole document, taken by a
person. The two share one store: a version named with Name This Version is kept in the snapshot tables, scoped to its
tab ("Save points of one part of an item" below).

## What a snapshot holds

- The item as **its app's own export file**, the same text the Google Drive mirror writes
  ([drive.md](../005-drive/drive.md) "The file"): liveplanner's `.liveplanner` envelope from `exportProjectFile`, and
  livediagram's, livedocuments', livedesign's and livehuddle's envelopes from their `export*File`. Every tab with its
  folder, and whatever else that app's file carries (cards, card types and Sheets in a plan; the slide deck where an
  app has one; a design's component library).
- A **name**: what the person typed, trimmed, at most 80 characters, or none. The list shows a snapshot without a
  name by its time.
- **When** it was taken and **who** took it (their name and colour as the item shows them; their id is kept only to
  say "You"). One a rule took is by the rule: its name, under the id `automation`, in violet (`#7c3aed`).
- Its **kind**: `manual` (Take Snapshot, a person's or a rule's step) or `before-revert` (the automatic one a revert
  takes first).
- Its **size** in bytes.

## Only the latest five

An item keeps at most **five** snapshots, manual and automatic alike. Taking a sixth removes the oldest in the same
transaction. The dialog says so ("The latest 5 are kept") and, with five already kept, names the one the next snapshot
will remove.

### Kept by a rule

A snapshot that one of the item's rules names in a **Revert to Snapshot** step
([automations.md](../018-automations/automations.md#revert-to-snapshot)) is **kept**, while any rule (on or off)
names it:

- It **does not count toward the latest five** and is **never removed to make room**: a take, a rule's take and a
  revert's safety snapshot remove the oldest snapshot no rule names, and "the one the next snapshot will remove" is
  that one.
- History marks it **Kept by a Rule** (a badge in the look of `Before revert`, which says on hover and focus: "A rule
  reverts to this snapshot. Change or delete the rule to let it go.") and offers **no Delete**. The route refuses a
  delete too (409 `snapshot_kept`). Revert stays.
- **Letting it go** is the rule's doing: deleting the rule, or picking another snapshot in it, puts the snapshot back
  among the five. Nothing is removed at that moment; the next take keeps the newest five and removes any older.
- **At most 5** snapshots are kept this way in an item. Automations refuses a rule that would name a sixth (409
  `automation_snapshots_full`), so an item holds ten snapshots at most.
- Which snapshots are kept is the rules' to say, never stored with the snapshot: the app's door reads the ids its
  rules name, on each request.

## Where they live

In the item's own Durable Object SQLite, beside its content, never in R2 or D1. A snapshot is two tables:

- `snapshots`: one row per snapshot, the fields above.
- `snapshot_chunks`: its file text in order, cut into pieces small enough that no row nears the Durable Object's 2 MB
  row limit, however the text encodes.

A snapshot larger than **32 MiB** is refused before anything is written ("too large to snapshot"), so the five and
the five a rule may keep stay well under the object's storage. Deleting the item deletes its snapshots with it, as its object goes.

### Pictures a snapshot holds

A snapshot keeps the item's file, which names its pictures by their gallery ids, not their bytes: those are in the
media service, which sweeps a picture once no document places it and it is older than 30 days
([media.md](../006-media/media.md) "Retention"). So an item counts the pictures its kept snapshots hold as pictures it
places, and a revert to any snapshot it still keeps never brings back a missing picture (the owner, 2026-12-01: the
sweep keeps any picture something still retained can restore, freed once that thing is pruned).

- **As long as the snapshot is kept.** A picture stays while the item or any of its own snapshots (the latest five,
  those a rule keeps, and with Pro on whatever the tier keeps) names it.
- **Then free.** Once the last snapshot naming it goes (pushed out by a sixth, deleted, dropped for its age) and the
  item no longer places it, the item's next report leaves it out, and the sweep takes it when it is old enough. A
  snapshot that goes naming no picture reports nothing.
- **Read once, off the take.** A take still writes the file without reading it. The item's next report of its
  pictures reads each new snapshot once, a few chunks at a time, and records the ids it names beside it
  (`snapshot_images`). Five snapshots of a 13 MB document take about 50 ms to read that once, and a report after that
  reads none. A snapshot's pictures
  never change (a closed account's name coming off rewrites people, not pictures), so the record stands until the
  snapshot goes, and goes with it.
- **Counted, never granted.** A snapshot's pictures keep their bytes; they earn the item no right to serve them. A
  revert puts them back on the item's tabs, and the item's own placement rules apply from there.
- **Every app.** livediagram, liveplanner, livedocuments, livedesign, livehuddle and liveknowledge each report their
  snapshots' pictures beside their own, through `@liveworkspace/api-kit` `snapshot-image-refs.ts` (blueprint SN41). An
  element app counts the ids its file names under `imageId`; liveplanner counts the ids its file names that it holds
  a grant for or last reported (its `docs/specs/026-plan/items.md` "Images in use").
- **Already kept.** A room that held snapshots before this shipped reports once on its next wake, so a picture only an
  older snapshot named is counted again before the sweep reaches it.
- livedocuments' and liveknowledge's named versions (below) are counted as versions (their
  `006-document/version-history.md` "Pictures a version holds"), not here.

### Save points of one part of an item

The same two tables also hold an app's save points of **one part** of an item, kept apart from the item's own
snapshots by a scoped item id. livedocuments' named versions (Name This Version, one tab's content; its
`006-document/version-history.md`, Work Tracker 1097) are the one use: each is a `manual` row under the item id
`tab:<tab id>`, so the item's list, its five, its revert and its delete never see them, and they never see the item's.

- **Their own cap.** A take may keep every row of its scope (no prune), when the app bounds them itself (livedocuments
  refuses a 26th name).
- **The app's own columns beside them.** What only the app knows of a save point (livedocuments: the tab revision and
  name it held) lives in the app's own table, keyed by the snapshot id and written in the same transaction as the take.
- **Rename and rewrite.** A save point's name can change in place, and its text can be rewritten whole (a closed
  account's name taken off it), under the same size cap and chunking as a take.
- **Gone with their part.** The app removes a part's save points when the part goes (livedocuments: with the tab).

## When an account closes

Closing an account deletes the person's own items in every app, and their snapshots go with them
([sign-in.md](../003-accounts/sign-in.md#closing-an-account)). A snapshot they took in someone else's item (as an
Editor of a colleague's plan, say) is the item's, and stays: its content is the owner's, and only the person's name
comes off it. Their id becomes `deleted` and their name "Deleted account", as team member lists and comments already
read (Work Tracker 1310). The colour stays, as it names no one.

- **Every snapshot in the item**, the whole item's five and the save points of one part alike (livedocuments' named
  versions), taken under the account's id or a guest id merged into it.
- **Only the author.** The snapshot's content, name, kind, size and time are left as they are, and so is every
  snapshot anyone else took.
- **Through the index's notice.** The index tells each app which of its items may name the person
  ([one-explorer-contracts.md](../004-index/one-explorer-contracts.md) "Closing an account", the items they opened or
  reached by a link among them) and each item's room clears the author as it takes their name off the item's
  comments. A room nobody has open is woken by that call, so the next person to open it, however much later, finds
  the name gone; a room the call could not reach is asked again an hour later.
- **Safe to run twice.** A second run finds no snapshot under their ids and changes nothing. A room that never took a
  snapshot has no snapshot tables, and none are made for it.

## Revert

Revert replaces the item's content in place with the snapshot's. Its steps, in order, all inside the item's object:

1. **Read the snapshot** being reverted to, whole. An unreadable one is refused and nothing changes.
2. **Take an automatic snapshot of the item as it is now** (`before-revert`, named `Before reverting to "<name>"`, or
   `Before reverting` for an unnamed one). This is the safety net and is **never skipped**: if it cannot be taken (the item is too large, the write
   fails), the revert is refused and nothing changes. With five kept it removes the oldest, which is never the one
   being reverted to: reverting to the oldest removes the next oldest instead, so it stays in History.
3. **Replace the content.** The tabs become the snapshot's, in its order and folders, with their own ids, so share
   links to a tab, connected tabs and comment threads keep pointing at the same tab. Every written tab's revision
   moves forward. A tab made since the snapshot is removed as a tab delete removes it; a tab removed since comes back.
   A connected tab removed since comes back connected, holding the connection it held, which its removal ended, so it
   offers Connect Again as an undone removal does ([connected-tabs.md "Removing"](../004-index/connected-tabs.md#removing));
   a connected tab still there keeps the connection it holds now, so a Connect Again made since is never undone and
   its link never left without a tab.
   The app's door replaces whatever else its file carries (see each app's spec).
4. **Advance the item's generation** (below) and **end every live session**: the room closes every socket with the
   `snapshot-reverted` close code (4009) and forgets its collaboration ledger, so nothing a client held before the
   revert is merged into a later save.
5. Every open editor that hears the close reloads the item and shows the reverted content, the person who reverted
   included.

A revert is undone by reverting to its `before-revert` snapshot.

## Taken and reverted by a rule

An item's [automation rules](../018-automations/automations.md#steps-every-app-has) use the same store and the same
revert, inside the item's object, with no request of their own:

- **Take Snapshot** (a step) takes one of the whole item: kind `manual`, named by the rule (its values filled in),
  its author the rule. It is an ordinary snapshot, one of the five, and removes the oldest as any take does.
- **Revert to Snapshot** (a step) runs the revert above, every step of it: the target read first, the safety snapshot
  never skipped (its author the rule), the content replaced, the generation advanced, every open editor reloaded. A
  snapshot that is gone or unreadable, or a safety snapshot that can't be taken, fails the run and changes nothing.
- A rule acts as an Editor of the whole item whoever started it, so the share roles below are about people's
  requests. An API token still can't take or revert, and can't save a rule that reverts.

## No stale writes after a revert

A revert must reach every open client cleanly, with nothing an editor held from before landing after it. Three things
make sure of it:

- **The generation fence.** Each item has a `generation`, 0 until its first revert and advanced by every revert. Every
  successful answer about the item carries it in `X-Snapshot-Generation`, 0 included, and the editor sends back the last
  one it saw on every request about that item. A write (any method but GET, HEAD and OPTIONS, other than the snapshot
  routes themselves) that names an older generation is refused with 409 `snapshot_reverted` before it reaches a
  handler, and the editor reloads on that answer. A request that names no generation (an agent's token, the CLI, an
  editor loaded before this shipped) is not fenced.
- **Revisions move forward.** A draft an editor kept of unsaved work is put back only while the stored tab is still at
  the draft's revision, and the revert moved every tab past it, so no draft is replayed over a reverted tab.
- **Sessions end.** Closing every socket stops live operations on the old content reaching the room; the editor
  reloads rather than reconnecting.

## Who may use them

Share roles as every app applies them (each app's `013-workspace/share-roles.md`):

| Who                                                                                                      | Snapshots                                                     |
| -------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| An **Editor** of the whole item: its owner, its team, an edit link to the whole item, a guest's own item | Sees the list, takes, reverts and deletes                     |
| An Editor through a link **confined to one tab**                                                         | Nothing: no button, and the routes answer as missing          |
| A **Participant** or a **Viewer**                                                                        | Nothing: no button, and the routes answer as missing          |
| An **API token** (agents, MCP, CLI)                                                                      | Refused (403 `snapshots_need_a_person`), an Editor's included |
| A Community visitor, a workbench frame, an item kept **Offline**                                         | Nothing: no button (an offline item has no Durable Object)    |

## In History

Snapshots live inside **History** in the footer's **Tools** menu ([The footer's Tools menu](../004-index/footer-tools-menu.md)),
which has one Versioning row, History (owner, 2026-11-17: merge Snapshots into History). There is no Snapshots row of
its own. History opens inside Tools, as every tool does, and what it shows depends on what the person may use:

| Who                                                                            | History shows                                                                                             |
| ------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------- |
| Signed in, on a stored item they may take snapshots of (the owner, their team) | a **Take Snapshot** button at History's foot, and each snapshot on the timeline at the time it was taken  |
| Signed in, may read History but not take snapshots (a Participant or Viewer)   | The timeline alone, as before                                                                             |
| May take snapshots but has no History to read (an Editor through a share link) | The snapshots on their own (the list below)                                                               |
| A guest who may take snapshots (a share link's Editor, signed out)             | The snapshots on their own, with "Sign In to see who changed this <item>, and when." under them           |
| A guest or an item kept **Offline**, with no snapshots to take                 | The Sign In or Sync <Item> prompt, as before (an offline item has no snapshots: it has no Durable Object) |

On the timeline:

- A **Take Snapshot** button (the camera) sits full width at the foot of History, always in reach (owner, 2026-11-17: the form is not always on show). It opens **Take a
  Snapshot** beside Tools (or beside the Snapshots dialog) as a popover, a drawer from the bottom on a phone
  (`SnapshotButton`, `ResponsivePopover` `placement="side"`): History's band art, a name field ("Name this snapshot
  (optional)") that takes the keyboard, and **Take Snapshot**, which closes the popover once taken. With five kept, a
  line under it says which snapshot the next one removes.
- Each snapshot is an entry on the rail among the item's events, newest first, under its day. It is pinned: a camera
  on the brand's wash in place of the event's disc, a small "Snapshot" label over it, then the same row as below
  (name or time, who took it, how long ago, its size, the `Before revert` and `Kept by a Rule` badges), with **Revert** (asked first, in the shared confirm popover beside it) and **Delete** (at once, no
  question; owner, 2026-11-17). A day's heading counts its snapshots beside its events ("4 events · 1 snapshot").
- History has no filter (owner, 2026-11-17): every event and snapshot shows, newest first. Its summary is four
  tiles: Created, Last Changed and Events, each a glyph on a soft tinted disc with the value over its name, and
  People, the faces of those involved alone (up to five, then +N; names on hover). Two by two in Tools, four across
  in a wide dialog.
- An item with snapshots but no events yet shows the snapshots, not the empty state.
- A failed list leaves the timeline as it is (no snapshots on it) and says so over it: "Couldn't load snapshots." and
  why ([Error words](../022-interface-design/error-words.md)), with **Try Again** only where trying again can help;
  offline, the list loads again by itself once back online. A refused action shows its message under Take Snapshot.

On their own (no timeline), the same parts in a list:

- The take row, as above.
- The snapshots, newest first. Each row: its name (or its time), then who took it, how long ago and its size; a
  `Before revert` badge on an automatic one and a `Kept by a Rule` badge on one a rule names (on a phone the badges
  take their own line under the name). Two actions: **Revert** and **Delete** (a bin, named "Delete snapshot"); one
  kept by a rule has Revert alone.
- **Delete** goes at once, its bin spinning while it runs (owner, 2026-11-17: no question). **Revert** asks first in
  the shared confirm popover beside its button: "Revert to this snapshot?" over "Everyone's work since then is
  replaced. A snapshot of the <item> as it is now is taken first, so you can undo this.", with **Cancel** and
  **Revert**; the button then reads "Reverting…".
- Empty: "No snapshots yet" and "Take one before a big change, so you can come back to it."
- The list failed to load: "Couldn't load snapshots" and why, in the words of
  [Error words](../022-interface-design/error-words.md) (the server's own message where it gave one), never the empty
  state, which would say there are none. **Try Again** shows only where trying again can help (not for no access or
  gone); offline, it says so and loads the list again by itself once the browser is back online.
- While a request runs its button says so and the others wait; a refusal shows its message in the dialog.

With Pro on, where the item's owner's tier keeps snapshots for a time (Free), a quiet line says so:
"Free keeps snapshots for 7 days. Pro keeps them forever." and **See Pro**, wearing the Pro mark, for someone who may upgrade the owner (the
owner, or a team's admin; a team's member sees **Ask an Admin**). Anyone else (a collaborator, a signed-out visitor,
or while the owner's view is still loading) reads "Snapshots here are kept for 7 days." with no badge and no tier
named: a collaborator is never told the owner's tier ([subscription.md](../019-subscription/subscription.md) "Who pays
for an item"). It closes the list
in the Snapshots dialog and sits over the timeline in History. Each snapshot's line ends with when it goes ("Kept
until 27 Nov"), and the dialog's subtitle counts what the tier keeps ("The latest 50 are kept"). None of it is drawn
with Pro off or on Pro.

Either way, Escape inside a row's confirm cancels the confirm; the next Escape goes back to the Tools list. The data,
routes and telemetry names are unchanged: History draws the same list from the same calls.

## API

Under each app's item route (`/api/projects/<id>`, `/api/documents/<id>`, `/api/designs/<id>`):

| Method and path                          | Does                                | Answers                                                 |
| ---------------------------------------- | ----------------------------------- | ------------------------------------------------------- |
| `GET    …/snapshots`                     | Lists them, newest first, no bodies | 200 `{ snapshots, kept }` (`retention` with Pro on)     |
| `POST   …/snapshots` `{ name? }`         | Takes one of the item now           | 201 `{ snapshot }`, 413 `snapshot_too_large`            |
| `DELETE …/snapshots/<snapshotId>`        | Deletes one                         | 204, 404, 409 `snapshot_kept`                           |
| `POST   …/snapshots/<snapshotId>/revert` | Reverts to one (steps above)        | 200 `{ reverted }`, 404, 413, 422 `snapshot_unreadable` |

Each refuses a token (403) and answers 404 to anyone else who may not use snapshots.

With Pro on the list also answers `retention: { days, owner }` (`days` null where there is no age limit; `owner` the
item's owner as a scope, null for a guest's item), `kept` is what the tier keeps (5 or 50), and each snapshot on a
tier that keeps them for a time carries `expiresAt`. The tier is read by the server from the item's owner in the
index's grant, and only a tier the subscription service confirmed is applied: while the owner is not named, or the
service cannot say with nothing remembered, nothing is dropped for its age, the latest 50 stay and no `retention` is
answered. In the list each snapshot
carries `kept: true | false` (a rule names it); the list's own `kept` is the five.

## Telemetry

Each editor counts three events under its own app, from the shared dialog and only once the api accepted the call:
`Snapshot·Created` (one taken by hand), `Snapshot·Reverted` and `Snapshot·Deleted`. No type: never a name, an id or a
size. A refused call counts nothing, and the safety snapshot a revert takes first is not counted as a take. Read
Reverted against Created to see whether people come back to what they keep.

## Built once

Everything the apps share lives in `@liveworkspace/snapshots` (packages/snapshots): the store with its five-snapshot
cap, chunking and size check, the routes, the revert's order (`revertToSnapshot`, which the route and a rule's step
both call), the kept snapshots, the generation fence on both sides, and the editor's
parts (Take Snapshot, the row, the list on its own, the pins History lays on its timeline) and their state. Each app adds a thin door: how it exports its file, how it replaces its content from
one, its gate, the ids its rules keep, and handing `useHistorySnapshotsHost()` to the History host it already mounts. The tab replacement every app shares is `replaceTabs` in
`@liveworkspace/index-app` (item-tab-writes.ts), beside the other tab writes.

## Not in scope

- An operation log, per-edit history, retention tiers. (A snapshot on a schedule is a rule: Scheduled, then Take
  Snapshot.)
- Restoring a snapshot as a copy (Make a Copy already copies the item as it is).
- Snapshots of an item kept Offline.
- Agent access: no MCP tool or CLI verb takes or reverts a snapshot, or saves a rule that reverts to one.
