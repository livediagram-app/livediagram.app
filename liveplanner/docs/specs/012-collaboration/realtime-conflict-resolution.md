# Realtime conflict resolution

Make simultaneous multi-user editing **robust**: two people working the same tab
at the same time must not clobber each other, and a dropped connection must
recover cleanly. Two mechanisms shipped for this. A third, a full field-level
CRDT for concurrent edits to the _same_ element, was scoped and **deliberately
dropped** (see the decision at the end). Same-element collisions therefore
remain last-writer-wins; the advisory selection lock makes them rare, it does
not prevent them. The lock lasts until the holder's change to an element has
landed, not just while it is selected ([Editor app](../007-editor/editor-app.md) "Held until the holder's
change lands"): a peer's label typed just after the owner moved and let go of a box would otherwise be replaced by
the owner's save of the move, because the lock was gone before that save reached the room
(Work Tracker 862, `realtime-peer-label.spec.ts`).

## The problem it fixed

The realtime room (`apps/api/src/plan-room/plan-room.ts`) was a **stateless relay**: it
broadcast ops between peers and tracked presence, but held no project state and
merged nothing. The conflict unit was a **whole tab**: editing anything on a tab
broadcast the tab's entire element array and receivers **replaced** their copy.
So if A moved element X and B moved element Y on the same tab within the sync
window, whichever op landed last overwrote the other's whole element set. One
edit silently vanished.

The **selection lock** ([Editor app](../007-editor/editor-app.md)) already soft-locks an element for peers while
someone has it selected, heading off most _same-element_ collisions. The gap was
_same-tab, different-element_ edits (the common case), plus messy recovery when
a socket dropped.

## What shipped

### Element-level ops

The whole-tab broadcast is replaced by granular, id-addressed element ops, so
different elements merge instead of clobbering. The room orders element ops and
relays them; it does not merge them.

- Wire (`packages/api-schema/src/room-messages.ts`): `{ kind: 'el'; tabId;
op: ElementOp }` and `{ kind: 'tab-meta'; tabId; patch }` alongside the kept
  `tab` op (back-compat fallback). `ElementOp` (add / update / remove / reorder)
  lives in `@liveplanner/project` so it's shared and unit-tested off-socket.
- Derivation is free: `diffToElementOps(before, after)` diffs the tab's
  elements before and after each commit. Apply
  is `applyElementOp(elements, op)` by id; an op for an already-removed id is a
  safe no-op.
- `update` replaces the whole element by id (simple + correct). Two peers editing
  the same element are still last-writer-wins per element, in room order, on every screen
  ([Same-element edits converge](#same-element-edits-converge)). The
  selection lock makes that rare; it is advisory and client-only, so it does not
  prevent it. Only the multi-writer fields (answers, ideas, checklist ticks,
  comments, dots) survive a same-element collision, because they travel as
  `el-delta` / `vote` deltas and receivers keep their own copy of them
  ([Collaboration race hardening](collab-race-hardening.md)).
- The emit side is `tabBroadcastOps` (in the autosave path); it falls back to a
  whole-`tab` op for a new tab or a bulk change. A meta field that was
  _cleared_ serialises to `undefined`, which JSON drops on the wire, so it
  travels by name in the `tab-meta` op's `clear` list rather than forcing a
  whole-`tab` op, which would replace every element on every receiver
  ([Collaboration race hardening](collab-race-hardening.md)).

### Same-element edits converge

Last-writer-wins in room order holds on every screen, including the writer's own. A save derives its element ops at
its snapshot, writes the tab, then sends them, so the room orders them after any peer op it already had. A peer's
`update` or `patch` of an element this editor is writing, arriving before the room confirms our op, was therefore
ordered first, and our op replaces it on every other screen. So it is not applied here: from the snapshot until the
room confirms the element ops (they go through `sequence`, its `ref` echoed in the `cursor` frame), the elements a
save writes are **held** (`own-element-writes.ts`), and a peer's update of a held element is left out of the screen
and the save baseline alike. A peer's `remove` is never held back (our later update of a removed element is a no-op
everywhere), and a hold ends when the room confirms, when the write fails (the retry still carries the change, since
the skipped op never reached the baseline) or when the room cannot say (a closed socket, the confirm timeout).

Before this, two people dragging one element at once each ended up seeing the other's position, and stayed that way
until a reload (`realtime-same-element.spec.ts` locks it).

### Live drags

A drag writes nothing until it ends; while it lasts, the dragger's preview travels as presence (a
`drag-preview` op: unordered, never logged or replayed) and collaborators draw it without writing
it. The real change follows on release as ordinary element ops ([Drag preview](../008-canvas/drag-preview.md)).

### Ordered room + reconnect catch-up

The room stamps every **mutation** op with a monotonic `seq` inside an `epoch`
(a random id minted when the room is first created, then kept in its storage)
and rebroadcasts
`{ op, seq, epoch }`. Because every mutation passes through one single-threaded
DO that assigns a total order, all peers converge. Ephemeral presence ops
(cursor / select / tab-focus) stay unordered.

**Which an op is has one definition.** `PRESENCE_OP_KINDS`,
`MUTATION_OP_KINDS` and `SYSTEM_OP_KINDS` live in `@liveplanner/api-schema`
beside the room message types, because the classification decides three things
at once: an op's ordering, its role gate ([API app](../015-api/api.md) drops non-presence ops from a
view-role sender), and whether a client may originate it at all. The wire payload
itself stays `unknown`, so this shares the vocabulary without coupling the room
to the editor's op shapes.

One shared list matters because the mutation branch is the FALL-THROUGH: a presence kind nobody classified would
become a logged, ordered, replayed mutation. A viewport presence op published on every pan at 10 Hz would fill all 256
log slots in about 26 seconds of one person scrolling and push the replay floor past every real mutation, so the next
peer whose socket blipped would be told to `resync` and re-hydrate every tab. Two tests bracket it:
the room's suite compares the presence and mutation lists directly (a mutation
kind in the presence set hands read-only visitors a write path), and
`room-op-vocabulary.test.ts` in the editor checks the third list: every kind the
editor actually sends or handles, against the schema, the direction a
viewport op would slip through.

- The DO keeps a bounded in-memory op log, capped at 256 ops and at 4 MiB of their JSON, oldest first
  ([Item store](../026-plan/blueprints/item-store.md) "Catch-up log cap"). On reconnect a client sends
  `{ epoch, lastSeq }`; the DO replays the delta or answers `resync: true` when
  it can't bridge the gap (behind the trimmed log floor, or a stale epoch), and
  the client re-fetches its loaded tabs from the plan's store in place (`useRoomResync`), with
  a `RealtimeResync` telemetry ping ([Resync without reloading the page](resync-without-reload.md)).
- `epoch` and `seq` are persisted in Durable Object storage and restored on
  every wake, so hibernation does not strand a reconnecting client. The op log
  lives in memory only: a client that fell behind across a wake finds the log
  empty and re-fetches, which is the safe path and never loses data.
- The client (`apps/editor/lib/api/room.ts`) gained auto-reconnect with capped
  backoff + seq/epoch tracking. The backoff's six attempts span about 30
  seconds; once they are used up the client waits for the browser to come back
  online or the tab to be shown again and starts a fresh round then, so an
  outage longer than the attempts (a laptop asleep, wifi gone a while) does not
  end live collaboration for the rest of the session.
- **Offline drops the socket at once.** When the browser says it is offline (the `offline` event), an open
  room socket is ended as a drop there and then, without waiting for the keepalive. A socket whose network is gone
  still reads as open for up to half a minute (the keepalive's 20 seconds idle and 10 seconds unanswered), and every
  change made in that window was sent into it and reached nobody: not the room, its ledger or any peer. Ended at
  once, those changes go to the outbox instead and are sent once on the reconnect. While the browser stays offline
  the client spends no reconnect attempts (each would only fail): it waits, and the `online` event starts a fresh
  round.
- **A ticket mint that gets no answer opens no socket.** Each reconnect mints a fresh room ticket first. When
  that mint never reaches the api (no response after its own retries, or a 5xx or 429 each time), the client
  spends one reconnect attempt and waits out the backoff, without opening a socket. A socket with no ticket
  is always refused, and the editor reads a refused join as a reason to ask whether the plan was trashed,
  so a laptop waking before its wifi used to send the mint three times, a doomed upgrade and a trash check
  on every attempt. A mint the api refuses (a 4xx) still opens the socket, so the refusal path runs as before.
- **The cursor must include the client's own ops.** The relay skips the
  sender, so a client learning seqs only from other people's ops would ask for its
  own ops back on a reconnect, and a session that had heard nothing would ask for the
  whole log. Re-applying ops is harmless for element ops (by id),
  but a dot vote ([Session tools (timer + voting)](session-tools.md)) is a delta, so every replayed dot would count twice. The
  room sends a `{ kind: 'cursor', epoch, seq }` frame on `hello` and to the
  sender of each ordered op, and the client folds it into its cursor (ignoring
  a different epoch, which the `sync` / `catchup` exchange reconciles). An op
  frame may carry a `ref` (a positive integer the client picks); the room echoes
  it on that op's `cursor` frame, which is how a save knows the room has
  sequenced the deltas it sent before writing ([Collaboration race hardening](collab-race-hardening.md#a-plan-boards-set-up-travels-as-deltas)).
- **A whole-`tab` op keeps the receiver's dots.** It carries the sender's votes
  map as of their autosave, without dots still in flight, so the receiver keeps
  its own map unless the round itself changed (`mergeRemoteTab`).
- **The save baseline follows remote ops** ([Collaboration race hardening](collab-race-hardening.md)). `lastSavedTabsRef` is
  the "before" for both the save diff and the broadcast diff, so it must
  hold what peers already have. Every applied remote op is folded into it
  through the same pure `applyRoomOpToTabs` the receiver uses, and a save
  that lands re-folds any op that arrived while it was in flight. The save
  diff compares tab content when identity differs, so a remote-only change
  is not mistaken for a local one, and a peer's op never cancels a local save.

**The plan's stored tabs stay the system of record.** Tab content is persisted by clients (each
editor PUTs its whole copy of a changed tab); the op log is a warm catch-up
cache, not a second writer. The room is on the persistence path in one way, without holding the project: the tab
PUT merges the room's collaboration ledger in before writing
([Collaboration race hardening](collab-race-hardening.md#the-store-keeps-multi-writer-fields)).

### A malformed op

The room relays an Editor's op as it was sent and keeps it in the catch-up log, so every receiver checks a
project-changing op's envelope before applying it (`roomOpIsWellFormed`, `room-op-shape.ts`): a `tab` carries a
tab with its elements, an `el` an element op (an add or update an element with an id and a type, a remove an id, a
reorder a list, a patch an id and its fields), an `el-delta` an element id and a delta, a `changeset` a list of
element ops if any, a `vote` an element and a voter, a `tab-meta` a patch, a `dashboard-delta` a patch, a `project-meta`
a name and a list of tabs with ids and names; each but `project-meta` names its tab. One that does not is dropped
and logged (`[room] malformed op dropped`), so it never stops every editor in the room, or each one that
reconnects, from rendering. What an element or a patch holds is the stored-element migrations' to settle; a kind
this build does not apply passes, to be ignored as before.

### An invalid element

The envelope check above leaves what an element holds to the receivers' migrations, and a migration repairs only
the shapes it knows. So the room checks every element an Editor's op carries before relaying it: each element of a
`tab` op's tab, and the element of an `el` add or update (`judgeRoomElementOp` in
`@liveworkspace/api-kit/room-element-ops`, bound to this product's validator in `apps/api/src/room-element-rules.ts`).
It judges an element as the tab save does, migrated first (`migrateIncomingTab`, `migrateIncomingElements`), then by
`elementValidationIssue` (`packages/project/src/validate.ts`). It relays the op as it was sent, since every receiver runs the
same migrations.

- Whatever its kind, an element needs an `id` (a non-empty string) and a `type` (a string). A tab's element ids are
  unique, and a tab holds at most `MAX_ELEMENTS_PER_TAB` elements.
- **An unknown kind passes.** A `type` the room's build does not know is relayed unjudged, so a newer client's new
  kind reaches its peers during a deploy as it always has.
- **An unknown field passes.** The validator checks only the fields it names, so a field it does not name is never
  judged and a newer build's new field on a known kind relays unchanged. A named field that breaks its rule is
  refused: the tab save refuses it too, so the room drops exactly what would make each peer's next save fail.
- **A refused op goes nowhere.** It is not relayed, sequenced or kept for catch-up. The sender gets an `op-refused`
  frame naming the op's kind, the reason (`invalid-element`, `duplicate-element`, `too-many-elements` or `room-made-op`), the
  element and the field, and echoing the op's `ref`, so a save waiting on that op stops waiting. The editor logs
  `[room] op refused`.
- **The log is bounded.** The room logs `[room] element op refused` with the op's kind, the reason and the field,
  never the element: at most 10 lines a minute per room, the first line after a full minute counting the lines held
  back (`suppressed`), so a client sending bad ops in a loop cannot flood the logs.
- A Participant's `el` op is unchanged: it goes through the participant content rule and never relays as sent.
  `tab-meta`, `el-delta`, a `remove` and a `reorder` carry no element and are not judged.
- **A patch is the room's alone.** An `el` op of kind `patch` (some fields of one element) is what the room relays
  for a Participant's change, made from the stored element it has just written. No editor sends one, so a patch that
  arrives on a socket, an Editor's included, is refused (`room-made-op`, field `kind`) and goes nowhere. The room
  needs no element state to judge it: there is nothing a client's patch may say.
- **What the room still cannot judge.** It keeps no copy of the elements, so it judges each element op on its own:
  an `update` is checked as a whole element, never against the one it replaces (a change of `type` under the same
  id passes when the new element is valid), and a `remove` or `reorder` naming an id the tab does not hold is relayed
  and is a no-op on every peer. Each peer's next save and the tab save's own checks still apply.

One case is accepted. A newer build that widens a named field's rule (a new value in a closed list) is refused by
an older room. Each product's api deploys before its editor (docs/ci.md "Order"), so the room learns the wider rule
first; only a rollback runs the older rule, and then the older api's tab save refuses the same element anyway.

### Keepalive

A socket can die without a close event: a laptop asleep, a NAT or proxy that dropped an idle
connection. It then reads as open while nothing arrives, so collaborators' changes stop reaching
the editor until a reload, and nothing says so. The client therefore checks its socket:

- After 20 seconds with nothing heard (`ROOM_KEEPALIVE_IDLE_MS`, `apps/editor/lib/api/room.ts`) it
  sends the bare text `ping` (`ROOM_PING` in `room-messages.ts`). Any traffic resets the clock, so
  a busy room sends none.
- The room answers `pong` through the runtime's `setWebSocketAutoResponse`, which never wakes a
  hibernating room, so a keepalive costs the room nothing.
- A ping with no answer at all within 10 seconds (`ROOM_KEEPALIVE_TIMEOUT_MS`) ends the socket as a
  drop, and the reconnect and catch-up above take over. Only an unanswered ping counts, never
  silence alone: a background tab whose timers the browser slows to once a minute is never dropped
  for being quiet.
- `ping` and `pong` are plain text, never JSON, so neither side's message handler reads them as ops.

## Mass card removals

A stale or buggy client must never be able to wipe a board (Work Tracker 950). Cards never travel as a whole board:
each card write is one operation on one card (or a named list of cards), guarded by the card's rev. So the guard is
a limit on how many cards one caller takes off a board in one run, held by the plan's room, where every item write
already runs.

- **What counts as a removal.** A card deleted (`DELETE /items/:id`) or moved into the Trash (a patch, a many-patch
  or a many-move that sets its status to `trash`), by any caller: a person's editor, a share link, an API token, the
  CLI or the MCP server. A card already in the Trash counts for no board, so emptying the Trash is never held.
  Archiving is not a removal.
- **A board's cards** are the cards a Board tab's board shows when the run begins: those whose status is one of its
  columns and whose type it takes (an All Cards board shows every live card; an Archive board counts none). A card
  on two boards counts on both.
- **A run** is one caller's removals while they keep coming less than a minute apart
  (`REMOVAL_GUARD_WINDOW_MS`, 60 seconds). The caller is the person (their card id, the hash cards are signed with)
  or the API token. The boards are counted once, as the run's first removal finds them, so the limit never shrinks
  as cards go. A run ends after a minute with no removal.
- **The limit.** A run may take up to the smaller of 20% of a board's cards and 50 cards off it, and never less
  than 10 (`REMOVAL_GUARD_SHARE`, `REMOVAL_GUARD_MAX`, `REMOVAL_GUARD_FLOOR`), so a tidy-up of a small board is
  never held. A write that would take the run past the limit on any board is **quarantined**: nothing of it is
  written, it answers `409 removal_held` with `reason: 'over-threshold'`, and it is kept in the room's log (below).
- **Emptying a board.** A write that would take every card off a board that had three cards or more
  (`REMOVAL_GUARD_EMPTY_MIN`) when the run began is **refused** the same way, with `reason: 'empties-board'`, whatever
  the limit says. Clearing a board of one or two cards is never held.
- **The answer** says which board, how many cards the run would remove from it and its limit:
  `409 { error: 'removal_held', reason, board, count, limit, message }`. The message reads "This would remove 60 of
  the 100 cards on Sprint Board at once, so it was held. Confirm it in liveplanner to go ahead." (for an empty board,
  "This would remove every card on Sprint Board, so it was held. ..."), so a script or an agent can say why.
- **Going ahead anyway.** A person's request marked `?confirmRemoval=1` is not judged, nor counted in the run: it is
  what the editor sends once the person confirms (below and [Offline changes](../007-editor/offline-changes.md)
  "Held for review"). An API token's never passes: a script or an agent cannot confirm its own mass removal.
- **The quarantine log.** Each held write is kept in the room's Durable Object storage (`removal-quarantine`, never
  a D1 table): when, who (the person's card id and name, or the token's id), the board, the reason, the count and
  limit, and the card ids it named (up to 200). The log keeps the last 50. Each also logs
  `[items] removal.held` with the plan, the reason, the board's card count, the run's count and the caller's kind.
  The log is lost with the plan, and the run counts (in memory) start over when the room hibernates: a burst of
  removals keeps the room awake, so a run in progress is never forgotten mid-burst.
- **A refused write is kept, never lost.** The editor keeps a held change in the plan's queue under a Needs Review
  banner, still shown as made, until the person confirms it (sent again with `confirmRemoval`) or keeps the cards
  (the change is dropped and the board read again) ([Offline changes](../007-editor/offline-changes.md) "Held for
  review").

### Roles

| Role        | Removals                                                                                    |
| ----------- | ------------------------------------------------------------------------------------------- |
| Editor      | Judged by the limit; may confirm a held removal from the editor                             |
| Participant | Never removes a card (a delete or the Trash is an Editor's), so nothing of theirs is judged |
| Viewer      | Writes nothing                                                                              |
| API token   | Judged by the limit; can never confirm                                                      |

### The sync paths, audited

Every way a card or a board's content reaches the server, and why none overwrites a whole board:

- **Card writes** (`routes/item-routes.ts` and its siblings): one operation per card, or a named list of at most
  `ITEM_BULK_MAX` cards, each guarded by the card's rev. A create or bulk create (Offline Mode's sync, an import, a
  plan's first cards) only adds cards; it never replaces the store. Deletes and moves into the Trash are judged by the
  limit above.
- **The offline queue** replays the person's own card writes one by one, in order ([Offline changes](../007-editor/offline-changes.md)):
  a stale client reconnecting sends operations on the cards it knew, never its copy of the board. A card a peer added
  meanwhile is not named by any of them, and a card a peer already deleted answers `item_not_found`, which the queue
  counts as landed.
- **Tab saves** (`PUT /tabs/:tabId`) write a tab's elements: a board's set-up (its columns, card types and widgets),
  never its cards. A save that would blank a tab holding content is refused unless the editor marks it intentional
  (`empty_tab_overwrite_blocked`, `X-Allow-Empty`). A column removed from a board sends its cards to the Trash as a
  many-patch, which the limit judges.
- **Room ops** change tab elements by id (`el`, `tab-meta`, a whole `tab` for a new tab). The `items` op that
  carries card changes is a system op the room makes from a landed write; a client sending one is refused.
- **New plans** (a copy, a Drive file, a template, a migration) write a fresh store and touch no existing board.
- **Not yet judged**: an Automation's own writes (they run in the room, not through the item routes) and deleting a
  Board tab, which removes the board but leaves its cards in the store. Both are later parts of Work Tracker 950.

## Locked decisions

1. **Undo is local, not global.** Undo/redo affects the current user's own
   changes only and never rolls back a peer's edit. Every peer op (and every
   agent changeset) is applied to each undo and redo snapshot as well as to
   what is on screen, so a restored snapshot already holds the peer's change:
   undoing takes back your own edits alone, never a collaborator's element or a
   tab they added, and the resulting element ops are broadcast as yours. A
   resync's re-read content replaces only what is on screen. A peer's arrow
   attached to an element your undo takes back (the box you added) stays, its
   end freed where it was drawn (`freeDanglingEnds`, `@liveworkspace/element-model/arrow-free-ends`),
   never naming an element that is gone.
   A snapshot takes the ops when it is restored, not when they arrive: the history keeps the peer ops in
   arrival order (`@liveworkspace/workbench/lib/remote-op-log`) and the log position each snapshot was
   taken at, and Undo, Redo or a cancelled gesture applies only the ops that snapshot lacks, in order, which
   is exactly what applying them on arrival gave. A run of element ops on one tab (peers' `el` ops, a
   changeset that creates no tab and rebuilds no Dashboard) is applied in one pass over the tab. The log
   reaches back only to the oldest snapshot still held and keeps at most `REMOTE_OP_LOG_LIMIT` (500) ops;
   past that, the snapshots behind take its oldest half and it is dropped. So a peer op costs one pass over
   the present however deep the history, snapshots keep sharing their unchanged tabs, and a restore replays
   at most 500 ops. Card (item) undo steps are unaffected: they are closures over the card store, not tab
   snapshots, so a peer's card change never has to be replayed into them.
2. **The plan's stored tabs are the system of record.** The room's ordering and collaboration
   state (epoch + seq, the op log, the collaboration ledger) sits beside them in the same Durable Object, never a
   second copy of the project. REST reads, exports, and offline durability read the stored tabs.
3. **The selection lock stays advisory.** The [Editor app](../007-editor/editor-app.md) lock soft-locks a
   selected element for peers on the client. It makes same-element concurrent
   editing rare, not impossible: the room does not enforce it between people.
   Such collisions stay last-writer-wins over the whole element, which is the
   cost accepted in dropping the field-level CRDT below. An agent is the
   exception: a changeset targeting an element a person holds is refused
   ([Agent changesets](../024-agents/agent-changesets.md#held-elements)), so
   people outrank agents.

## Considered and dropped: a full field-level CRDT

A third mechanism was built out and then removed: a Yjs CRDT so two people
editing _different fields of the same element_ at the same instant (one moves a
box while another recolours it) would both survive, merged field-by-field.

It was dropped because the cost outweighed the benefit:

- **The benefit is narrow.** The selection lock (decision 3) makes two people
  grabbing the same element at once rare, though it does not prevent it, and the
  fields many people write at once already merge as deltas. So the case the CRDT
  uniquely rescues is uncommon. And it can't help when two people change the
  _same_ field, someone's value still has to win.
- **The cost is paid by everyone, always.** It pulled in a third-party CRDT
  library (~60 KB gzipped) that shipped in the editor bundle regardless of use,
  added a permanent second sync path to maintain alongside the element-op path,
  and made the room hold a live copy of the whole project in memory: a second
  copy beside the stored tabs, which the room otherwise never holds.
- **It was unverified.** It was never exercised with two live clients, so
  keeping it meant carrying risk that a future change flips it on and corrupts
  projects.

If same-element field-level merge ever becomes a real need, revisit it then,
verified end-to-end and turned on properly, not carried as dormant code.

## Implementation map

- `packages/project`: `element-ops.ts`: `ElementOp`, `diffToElementOps`,
  `applyElementOp` (pure, unit-tested).
- `packages/api-schema/src/room-messages.ts`: `el` / `tab-meta` ops; `seq` /
  `epoch` on the op frame; the `sync` + `catchup` frames.
- `packages/api-schema/src/room-messages.ts`: `PRESENCE_OP_KINDS` /
  `MUTATION_OP_KINDS` / `SYSTEM_OP_KINDS`, the one classification of every op.
- `packages/project`: `element-deltas.ts` (`applyElementDelta`,
  `mergeIncomingElement`), `collab-ledger.ts` (the ledger's entries and the
  save merge), `comments.ts` (`opForTheWire`, `stampCommentAuthor`),
  `dashboard-patch.ts` + `dashboard-ledger.ts` (a Dashboard's layout as deltas:
  [Collaboration race hardening](collab-race-hardening.md#a-dashboards-layout-travels-as-deltas)).
- `apps/api/src/plan-room/plan-room.ts`: the role / class gate, seq + epoch
  (persisted as `order-state`), the bounded in-memory op log (`op-log.ts`) and the
  `sync` → `catchup` handler (`resolveCatchup` in `project-room-rules.ts`). It
  rewrites comment authors in every mutation it relays and keeps collaboration
  state in Durable Object storage: the per-element ledger
  (`@liveworkspace/api-kit/room-ledger-store`). The full description is
  [API app → Realtime model](../015-api/api.md#realtime-model).
- `apps/api/src/room-client.ts`: the worker's calls into the room: the ledger
  merge on a tab PUT (`fetchRoomLedger` + `applyRoomLedger`, driven by `X-Room-Cursor`), the
  view-role comment relay (`relayElementDelta`) and share-link broadcasts.
- `apps/editor`: `tab-broadcast-ops.ts` (emit), `tab-save-flow.ts` (a save's
  ledger deltas sequenced before its PUT, its element ops after) + the room
  `onOp` handler (apply); `lib/api/room.ts` (auto-reconnect, seq/epoch
  tracking, the outbox, `sequence` and its `ref`);
  `useRoomConnection` (`onResync` → `useRoomResync`, an in-place re-fetch, +
  telemetry).

See also [Editor app](../007-editor/editor-app.md) (selection lock),
[API app](../015-api/api.md) (api + room), [Telemetry + public transparency dashboard](../017-telemetry/telemetry.md) (events),
[Auth + guest access](../014-identity/auth-and-guest-access.md) (guest access).
