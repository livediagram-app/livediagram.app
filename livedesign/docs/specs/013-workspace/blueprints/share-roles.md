# Share roles: blueprint

Share links, their levels and who may reach a design are liveworkspace's index's
([One Explorer: contracts](../../../../../liveworkspace/docs/specs/004-index/one-explorer-contracts.md#sharing-and-access)), and the
Share dialog is the shared one from `@liveworkspace/explorer`. This blueprint covers what livedesign builds on them:
the level on a session, the room's op gate and the participant content rule.

Derived from [Share roles](../share-roles.md), with the room of
[Realtime conflict resolution](../../012-collaboration/realtime-conflict-resolution.md) and
[Collab race hardening](../../012-collaboration/collab-race-hardening.md), the room's queued tab write,
the pass and pill of [Live app](../../007-editor/live-app.md#share-dialog), [Embeds](../embeds.md), and the share
types of [Telemetry](../../017-telemetry/telemetry.md). The code sites it answers are catalogued in
`docs/research/access-levels/current-abilities.md`. The spec decides; this file only adds engineering precision.
Defaults applied where the spec is silent are ledgered in [DEFAULTS.md](DEFAULTS.md) and cited as `SRn`.

## Scope, by file

| File                                                                                                                                                                         | Role                                                                                                                                 |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `../packages/api-schema/src/access-levels.ts`                                                                                                                                | `ACCESS_LEVELS`, `AccessLevel`, the ladder, `parseStoredLevel`, `LEVEL_TELEMETRY_TYPE`                                               |
| `packages/design/src/participant-content.ts`                                                                                                                                 | The participant content rule: `applyParticipantOp`, `participantTabChange`, field sets                                               |
| `packages/design/src/element-types.ts`, `validate.ts`                                                                                                                        | `addedBy?: string` on `StickyElement` and `TextElement`; validated                                                                   |
| `apps/api/src/routes/context.ts`                                                                                                                                             | `gateEdit`, `gateParticipate` on the index's grant                                                                                   |
| `apps/api/src/adder-key.ts`                                                                                                                                                  | `adderKeyFor(designId, ownerId)`                                                                                                     |
| `apps/api/src/routes/design-room-routes.ts`                                                                                                                                  | The ticket carries `adderKey` for a Participant; the upgrade forwards `X-Verified-Adder`                                             |
| `apps/api/src/design-room/design-room.ts`, `apps/api/src/design-room/design-room-frames.ts`, `room-op-gate.ts`, `design-room-rules.ts`                                       | Level on the session; op gate by kind; participant `el` ops through the tab write queue                                              |
| `apps/api/src/room-participant.ts`                                                                                                                                           | The per-socket pending cap (`PARTICIPANT_PENDING_MAX`)                                                                               |
| `apps/api/src/participant-write.ts`                                                                                                                                          | `writeParticipantOp`: compare-and-swap writes of the rule's output                                                                   |
| `packages/agent-verbs/src/mcp/schema.ts`                                                                                                                                     | `share_design.role` takes three levels, default `participate`                                                                        |
| `apps/live/lib/editor-capabilities.ts`                                                                                                                                       | `resolveEditorCapabilities`, `EditorCapabilities`                                                                                    |
| `apps/live/app/design/[id]/*` (`useParticipantSession`, `useEditorState`, `tab-save-flow`)                                                                                   | `sessionRole: AccessLevel`; `can`; the participant save flow                                                                         |
| `apps/live/lib/collaborator-roster.ts`                                                                                                                                       | Participant badge                                                                                                                    |
| `../packages/api-kit/src/hidden-people.ts` (new)                                                                                                                             | Ids a Viewer sees: `peopleForReader`, `hidePeople`, `copyDataWithoutPeople`, `frameForViewer`, `viewerOwnIds`, `restoreHiddenPeople` |
| `apps/api/src/routes/design-subresource-routes.ts`, `component-redact.ts`, `routes/component-routes.ts`, `routes/comment-routes.ts`                                          | A Viewer's reads go through `peopleForReader`                                                                                        |
| `apps/api/src/design-room/design-content.ts`                                                                                                                                 | A non-owner's copy through `copyDataWithoutPeople`                                                                                   |
| `apps/api/src/design-room/design-room-presence.ts` (`../packages/index-app/src/room/sessions/sockets.ts`), `design-room/design-room-frames.ts`, `design-room/design-room.ts` | `viewerOf` (cached per socket on `viewers`); Viewer frames and catch-ups hide ids                                                    |
| `apps/api/src/routes/tab-put-route.ts`, `changesets/submit.ts`                                                                                                               | Saves put hidden ids back with `restoreHiddenPeople`                                                                                 |

The Share dialog's three cards (`LEVEL_PASS`, `RolePicker`) are `packages/explorer/src/dialogs/share/`'s.

## Domain and naming

| Term                | Identifier                                                                        | Meaning                                                                       |
| ------------------- | --------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| Access level        | `AccessLevel`, `ACCESS_LEVELS` (ascending); wire and column field `role` (SR1)    | What a link or embed admits                                                   |
| Viewer              | `'view'`; card **Viewer**, stub `VIEWER`, pill **Viewing**                        | Looks only; writes nothing                                                    |
| Participant         | `'participate'`; card **Participant**, stub `PARTICIPANT`, pill **Participating** | Takes part and changes content                                                |
| Editor              | `'edit'`; card **Editor**, stub `EDITOR`, pill **Editing**                        | Changes anything                                                              |
| Participant content | `applyParticipantOp`                                                              | The rule a Participant's element change is applied under                      |
| Adder               | `addedBy` (element), `adderKeyFor`, `adderKey` (ticket), `X-Verified-Adder`       | Who added an element, as a server-derived key; only stamped for a Participant |
| Capabilities        | `EditorCapabilities` (`can`)                                                      | The editor's per-level flags; render only, never the rule                     |

Banned: "Collaborator" for the level (it was the working name; "collaborator" stays the roster's word for anyone
present), "commenter", "permission", "createdBy".

## Behaviour and state

The ladder is **view < participate < edit**. `levelAtLeast(level, min)` compares ranks. `parseStoredLevel(x)` is `x`
when it is one of the three, else `view`.

Doors by level (server):

| Door                                                                                    | Needs                             |
| --------------------------------------------------------------------------------------- | --------------------------------- |
| Reads (design, tabs, images, comment threads, the Timeline); share resolve; make a copy | view                              |
| Room: presence (cursor, select, laser, follow, focus); never `reaction`                 | view                              |
| Comments: add, reply, resolve, reopen, delete own                                       | participate (`deniedParticipate`) |
| Room: `reaction`                                                                        | participate                       |
| Room: `el` (`add`, `update`, `remove`) through the participant rule                     | participate                       |
| Placement claim (`POST /api/images/grants`): the caller's own pictures                  | participate                       |
| Tab PUT, tab DELETE, design PUT; room `tab`, `tab-meta`, `design-meta`, `el` `reorder`  | edit                              |
| Room: `el-delta` `check`, `comment-*`; `drag-preview`                                   | edit                              |

An Editor's `el` op is relayed as today. A Participant's `el` op takes the participant path:

1. **Gate.** The session's level is `participate`, the op's tab passes the tab-scope check, and the op kind is `add`,
   `update` or `remove`. A `reorder` is dropped.
2. **Queue.** The op joins the room's tab write queue (`tabWriteQueue`, SR2), so
   participant writes on a design run one at a time.
3. **Write.** `writeParticipantOps(env, { designId, tabId, ops: [op], adderKey })` reads the stored tab, runs
   `applyParticipantOp` and compare-and-swaps the result (up to `TAB_CAS_MAX_ATTEMPTS`).
   The ops waiting on one tab drain together (`TabChangeQueue`, `@liveworkspace/api-kit/tab-swap`): one read, each op
   applied in order to the tab the op before it produced, one write. Each op is answered exactly as it would be
   alone, a rule that throws fails its op alone, and a drain the tab's cap refuses is answered op by op. The swap
   guards on the row's version (`rev` with `updated_at`), which the `tabs_rev_advances` trigger advances on every
   write of `data`, so the stored body is never bound again to be compared.
4. **Relay.** An `applied` op is sequenced from the sender to everyone but the sender when it equals what the sender
   sent, and to everyone including the sender when the rule changed it (SR3). A `refused` op sends the sender its
   `correction` alone. A failed write sends the sender `catchup { resync: true }`.

`applyParticipantOp(tab, op, adderKey)` (pure), returning `{ result: 'applied', tab, op } | { result: 'refused',
correction: ElementOp | null, reason }`:

| Op        | Applied when                                                                            | Result                                                                                                                                                                              | Refusal correction                       |
| --------- | --------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| `add`     | `addableOn(element)`; `adderKey` present; id unused; layer (if any) exists and unlocked | The element with `addedBy = adderKey`, inserted at `clamp(at)`                                                                                                                      | `remove` of the id (unless id existed)   |
| `update`  | The stored element exists, same type, not `locked`, its layer not locked                | **Own** (`stored.addedBy === adderKey`): incoming, with `id`, `type`, `addedBy` and live fields kept from stored. **Other**: stored, with the permitted fields copied from incoming | `update` with the stored element         |
| `remove`  | The stored element exists, `addedBy === adderKey`, not `locked`                         | Element removed                                                                                                                                                                     | `add` of the stored element at its index |
| `reorder` | never                                                                                   | n/a                                                                                                                                                                                 | `reorder` with the stored ids            |

Permitted fields on another's element:

| Element                   | Fields                                                                                                      |
| ------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Any element carrying text | `label`, `richText` (`PARTICIPANT_TEXT_FIELDS`)                                                             |
| `table`                   | also `cells`, only when every row keeps its length and the row count is unchanged                           |
| `sticky`, `image`         | also `x`, `y` (finite), `width`, `height` (positive) (`PARTICIPANT_PLACE_FIELDS`, `isParticipantPlaceable`) |
| `sticky`                  | also `fillColor`, `strokeColor`, `textColor`, `penTextColour` (`PARTICIPANT_STICKY_FIELDS`)                 |
| `text` with `sizing` set  | also `width` and `height`: a text box that hugs its words follows them (SR10)                               |
| `image`                   | also `imageId`, `naturalWidth`, `naturalHeight`, `alt`, `credit` (`PARTICIPANT_IMAGE_FIELDS`): its picture  |

`addableOn(el)` (module-private): `sticky`, `text` and `image`. An own
element's update must leave it addable, else `refused` (`not-holdable`).

- An `update` whose merge equals the stored element is `applied` with no write (`unchanged`) and no relay.
- The applied tab must pass `isValidTab`; one that does not is refused with the stored element as correction.
- Live fields (`LIVE_ELEMENT_FIELDS`) always come from stored: they travel as deltas, never through an update.
- An applied update's `op` is an `ElementPatchOp` (`{ kind: 'patch', id, set, clear? }`) of the fields that changed
  between stored and merged, a room-only op (`RoomElementOp`, `applyRoomElementOp`) that peers apply over their live
  copy. It is never the stored element whole: the stored tab can be behind an Editor's unsaved change.
- On its own element a Participant cannot change `locked`, and an update that lands it on a locked layer is refused
  `locked`.

Adder key: `adderKeyFor(designId, ownerId)` is the first `ADDER_KEY_LENGTH` hex characters of
SHA-256(`livedesign:adder:v1:<designId>:<ownerId>`) (SR4). The ticket mint stores it on the ticket when the
effective level is `participate` and an owner resolves, and answers it beside the ticket (`RoomTicketResponse`) so the
editor knows which elements are its own; the upgrade forwards it as `X-Verified-Adder` and the design id as
`X-Verified-Design` (both set on every path, empty when none); the room keeps both on the attachment. A Participant
session always mints a ticket. A Participant session without one (an older
bundle's `?s=` upgrade, or a failed mint) may update but never add or remove (SR5).

Editor state:

| Flag          | Value                                                                        |
| ------------- | ---------------------------------------------------------------------------- |
| `sessionRole` | owner: `edit`; link: its level; embed: `edit` stays, anything else `view`    |
| `canEdit`     | `sessionRole === 'edit'` (unchanged)                                         |
| `isReadOnly`  | `!canEdit` (unchanged): every structural gate stays shut for a Participant   |
| `can`         | `resolveEditorCapabilities({ level, adderKey })`, in `useParticipantSession` |

`EditorCapabilities` for a session that is not an Editor; an Editor holds every flag:

| Flag            | participate                                     | view  |
| --------------- | ----------------------------------------------- | ----- |
| `addContent`    | true (sticky and text)                          | false |
| `writeText(el)` | true unless `el.locked`                         | false |
| `move(el)`      | a sticky, image or own; not locked              | false |
| `resize(el)`    | a sticky, image or own; not locked              | false |
| `recolour(el)`  | `el.type === 'sticky'` or own                   | false |
| `remove(el)`    | own (`el.addedBy === selfAdderKey`); not locked | false |

A Participant's commit: `editsBlocked` is false for a Participant (its gestures open through `can`), so every commit
passes `guardCommit`, which runs `participantTabChange(before, after, adderKey)`: the change lands, with `addedBy`
stamped on what it adds, only when the rule would take it unchanged; anything the room would refuse or trim is
held back.

A Participant's save: the autosave runs for a Participant, but takes the participant branch
(`relayParticipantChanges`): the ops are `diffToElementOps(before, after)` without `reorder`, sent over the socket as
`el` ops; no tab PUT, no tab delete, no design metadata, no whole `tab`. The socket being closed fails the save,
which the autosave retries as today; the unload flush sends the same ops at once.

Hooks that write a tab's structure, or write without passing `commit`, take `structureBlocked`
(`editsBlocked || isReadOnly`) or `structureCreateBlocked` (`createBlocked || isReadOnly`), never the opened
`editsBlocked`: layers, element helpers, tab canvas, images, swatch overrides, the page panel and the cleanup
preview.
A held-back commit shows `HELD_BACK_NOTICE` at most once per `HELD_BACK_NOTICE_MS`.

Gestures opened for a Participant, each beside `isReadOnly`: the palette strip in its `participant` variant (`ToolbarPalette participant`, `usePaletteCatalogue participant`): one category, `participate`, the selection modes in `PARTICIPANT_CANVAS_TOOLS`, no Search; inline text edit (`canWriteText`); a move drag (`canMove`, never a resize); the Delete, type-to-edit and Space-to-edit keys; the quick-style panel for what `recolour` admits (`canStyle`).

Invariants:

- **I1** Every level gate compares through `levelAtLeast`; no gate reads `role === 'edit'` by itself.
- **I2** Every reader parses through `parseStoredLevel`: an unknown level reads as `view`.
- **I3** A Participant's content change reaches the stored tab and peers only through `applyParticipantOp`.
- **I4** `addedBy` is written only by `applyParticipantOp`, from the room's verified adder key; an Editor's save
  keeps whatever the stored element carries.
- **I5** The server enforces every level; `can` only decides what renders.

Collab key ([spec](../share-roles.md#the-collab-key)): `collabKeyFor(person)` (`../packages/api-kit/src/collab-key.ts`)
is the first `COLLAB_KEY_LENGTH` (32) hex characters of SHA-256(`liveworkspace:collab:v1:<person>`). The upgrade sets
`COLLAB_KEY_HEADER` (`X-Verified-Collab-Key`) on every path, empty when no person resolves (a link code).
`newSessionAttachment` keeps `sessionCollabKey(header)`: the header when it `isCollabKey`, else `mintCollabKey()` (32
hex from `crypto.getRandomValues`). `helloPresence` sets `presence.key` from `session.collabKey`, never from the
`hello`. After each `hello` the room (`apps/api/src/design-room/design-room-frames.ts`) sends `{ kind: 'collab-key', key }` (`CollabKeyMessage`,
`../packages/api-schema/src/collab-key.ts`) to that socket alone; the connector hands a key that `isCollabKey` to
`onCollabKey`, and `useRoomConnection` sets `selfParticipant.key` to it. `gateClientOp` (`apps/api/src/room-op-gate.ts`) drops, at
every level and before the ladder, an op that `namesAnotherPerson(op, sender.key)`: a `vote` whose `voter`, or an
`el-delta` `response` whose `participantId`, is not the sender's key (no key: dropped). `stampCommentAuthor` sets a
reaction's `by` from `presence.key`.

## Interfaces and contracts

`../packages/api-schema/src/access-levels.ts`:

```ts
export const ACCESS_LEVELS = ['view', 'participate', 'edit'] as const;
export type AccessLevel = (typeof ACCESS_LEVELS)[number];
export const DEFAULT_LINK_LEVEL: AccessLevel = 'edit';
export const DEFAULT_MCP_SHARE_LEVEL: AccessLevel = 'participate';
export function isAccessLevel(value: unknown): value is AccessLevel;
export function parseStoredLevel(value: unknown): AccessLevel; // unknown -> 'view'
export function levelAtLeast(level: AccessLevel, min: AccessLevel): boolean;
export const LEVEL_TELEMETRY_TYPE: Record<AccessLevel, 'View' | 'Participate' | 'Edit'>;
```

`packages/design/src/participant-content.ts` (the field sets, `PARTICIPANT_ADDABLE_TYPES = ['sticky', 'text',
'image']`, `PARTICIPANT_TEXT_FIELDS`, `PARTICIPANT_PLACE_TYPES`, `PARTICIPANT_PLACE_FIELDS`,
`PARTICIPANT_STICKY_FIELDS` and `PARTICIPANT_IMAGE_FIELDS`, are module constants):

```ts
export function isParticipantPlaceable(el: Element): boolean;
export function addedByAdder(el: Element, adderKey: string | null): boolean;
export type ParticipantOpResult =
  | { result: 'applied'; tab: Tab; op: ElementOp; changed: boolean }
  | { result: 'refused'; correction: ElementOp | null; reason: ParticipantRefusal };
export type ParticipantRefusal =
  | 'tab-locked'
  | 'not-addable'
  | 'no-adder'
  | 'id-taken'
  | 'missing'
  | 'type-changed'
  | 'locked'
  | 'not-own'
  | 'reorder'
  | 'invalid';
export function applyParticipantOp(
  tab: Tab,
  op: ElementOp,
  adderKey: string | null,
): ParticipantOpResult;
export function participantTabChange(before: Tab, after: Tab, adderKey: string | null): Tab | null;
```

`../packages/model-core/src/adder.ts`: `ADDER_KEY_LENGTH = 32`.

`apps/api/src/participant-write.ts`:

```ts
export type ParticipantWriteResult =
  { ok: true; outcome: ParticipantOpResult } | { ok: false; status: 404 | 409 | 413 };
export function writeParticipantOp(
  env: Env,
  req: { designId: string; tabId: string; op: ElementOp; adderKey: string | null },
): Promise<ParticipantWriteResult>;
```

REST: links are made on the index ([One Explorer: contracts](../../../../../liveworkspace/docs/specs/004-index/one-explorer-contracts.md#sharing-and-access));
the api reads the session's level from the grant. `POST .../room-ticket` answers `RoomTicketResponse { ticket,
adderKey? }`, the key only for a Participant.

MCP: `share_design.role` is `z.enum(['view', 'participate', 'edit']).optional()`, default `participate`; the
description reads `"participate" (default): recipients comment, react, and add stickies and text, but cannot reshape
it; right for feedback on a design. "view": they only look, with no comments. "edit": they can change anything. No
sign-in is needed to open any.`

## Data and persistence

| Field                      | Class      | Notes                                                             |
| -------------------------- | ---------- | ----------------------------------------------------------------- |
| A link's level             | credential | The index's (`view`, `participate` or `edit`)                     |
| Room ticket `adderKey`     | ephemeral  | Answered with the ticket, only for a Participant                  |
| Element `addedBy`          | content    | Optional, ≤ `ADDER_KEY_LENGTH` chars; on `sticky` and `text` only |
| Room attachment `adderKey` | ephemeral  | Per socket, survives hibernation                                  |

Readers take `parseStoredLevel(level)`: an unknown level reads as `view`. Copies, exports, templates and duplicates
keep `addedBy` as data (it identifies nobody outside its design); a Make a copy lands in a new design, where no adder
key matches it.

## Errors and edge cases

- **E1** An MCP `share_design` with a `role` outside the three: refused by the schema, nothing written.
- **E2** A client that saves a Participant's tab whole: its tab PUT is refused 403 and `writesForbiddenRef` stops
  its autosave; its room ops outside the participant classes are dropped.
- **E3** A Participant adds a shape (crafted client): refused `not-addable`; the sender gets `remove`.
- **E4** A Participant deletes an Editor's sticky: refused `not-own`; the sender gets the sticky back at its index.
- **E5** A Participant resizes an Editor's shape while editing its label: applied as the label alone; the sender gets
  the merged element.
- **E6** A Participant edits an element an Editor deleted meanwhile: refused `missing`, no correction (the Editor's
  remove reaches the sender too).
- **E7** A Participant edits a locked element: refused `locked`, correction the stored element.
- **E8** The write loses the compare-and-swap `TAB_CAS_MAX_ATTEMPTS` times, the tab is gone, or the tab is over its
  cap: the sender gets `catchup { resync: true }`; nothing is relayed.
- **E9** A Participant socket without an adder key adds a sticky: refused `no-adder`.
- **E10** A Participant socket sends `tab`, `tab-meta`, `reorder`, `check` or `drag-preview`:
  dropped.
- **E11** A tab-scoped Participant link: its ops on another tab are dropped by the scope check first.
- **E12** An embed of a Participant link: renders as a Viewer (SR6).
- **E13** A Participant's text in a table reshapes `cells` (adds a row): the merge keeps the stored cells.
- **E15** A Participant edits an element an Editor added within its autosave window (not stored yet): refused
  `missing`; the sender re-hydrates.
- **E16** A socket with `PARTICIPANT_PENDING_MAX` writes waiting sends another: refused, the sender re-hydrates.
- **E18** An Editor duplicates or pastes a Participant's sticky: the copy has no `addedBy` (`freshCopyFields`).

## Security and trust

- The collab key is the server's (`X-Verified-Collab-Key`, set on every path): no session can publish, answer or react
  under another's key, at any level. An Editor's whole-tab save can still write any key into the stored tab.
- The level is resolved on the server (the index's grant, the ticket, `X-Verified-Role`) and enforced per door; the editor's `can` is
  presentation only (I5).
- Every trust header the upgrade forwards, `X-Verified-Adder` included, is set on every path so a client cannot
  supply its own.
- `addedBy` is derived from the caller's identity on the design and the design id, so it cannot be turned back
  into an owner id and differs per design; a Participant cannot claim another's element by writing `addedBy`
  (the rule keeps the stored value).
- Rate: room frames ride `OP_RATE_CAP`; each drain of a tab's waiting ops is one read and one compare-and-swap.

### Ids a Viewer sees (Work Tracker 1451)

The spec's "Ids a Viewer sees". One rule, `@liveworkspace/api-kit/hidden-people`, for every product.

- Who: a session whose level is below Participant (`view`, or no level), never the owner. `peopleForReader(value,
role, caller)` passes a Participant's and an Editor's value through untouched.
- What: the person fields (`userId`, `memberId`, `assignerId`, `componentEditBy`) always,
  and the key fields (`participantId`, `startedBy`, `voter`, `voters`, `votes`) only when they hold an account or guest
  id (`user_` or `guest_`). A hidden field reads `hidden`; a hidden list entry `hidden-<n>`. Names stay.
- Own id: kept, so For You and "mine" still work. On a read the caller's id; in the room, an id whose collab key is the
  session's (`ownIdsOfCollabKey`, a bounded cache of `sha256HexSync`).
- Where: the tab read (and the views and MCP reads built on it), the comment list, component mains, a non-owner's
  copy (every id but the copier's cleared, `someone-<n>` in a list), and the room's op frames and catch-up for a Viewer
  socket (`frameFor`, `viewerOf`).
- Restore: every save (`tab-put-route.ts`, so the delta save too, and `withServerRules` in `changesets/submit.ts`)
  runs `restoreHiddenPeople(incoming, stored)` first: a hidden value takes the stored one back by element id (or
  index), a hidden value with nothing stored is cleared, and a list keeps its stored ids. A save never stores a
  placeholder and never wipes an id.
- Fails closed: an unknown level hides; the regex pre-scan (`mayNamePeople`) can only say "maybe", never skip a field
  that names someone.
- Tests: `apps/api/src/routes/viewer-ids.test.ts` (each level's read, the comment list, the Viewer-copy save) and
  `apps/api/src/design-room-viewer-ids.test.ts` (frames and catch-up by level, own id kept); the rule in
  `packages/api-kit/src/hidden-people.test.ts`, with CPU budgets.
- Cost, measured: hiding a 2,000-element tab (541 KB) 1.9 ms CPU, 5,000 (1.4 MB) 4.6 ms, on Viewer reads only. Restore
  on every save: 0.26 ms at 2,000 and 0.71 ms at 5,000 when nothing was hidden, 1.9 ms and 4.9 ms when it was. A
  Viewer's frame with no id in it: one regex test, cached per frame (1,000 frames 0.1 ms).

## Performance and limits

- `isParticipationOp` and the op class check are constant-time on `op.kind` and `delta.kind`.
- A Participant op costs one read and one compare-and-swap write of the tab row (≤ `MAX_TAB_BYTES`), serialised
  per design on the tab write queue. Measured CPU for one op (parse, rule, stringify): 0.23 ms on a 200-element
  tab (23 KB), 2.2 ms at 2,000 elements (242 KB), 4.5 ms at 5,000 (611 KB). The editor's commit guard
  (`participantTabChange`) costs 0.10 ms, 1.5 ms and 1.6 ms on the same tabs, once per commit.
- The autosave's 600 ms debounce batches a person's typing into one op per element. A lone op still costs one read and one
  write of the whole tab, when nothing else waits on it.
- Ops that wait on one tab share its read and write (the Write step's drain), which waits one macrotask turn first so
  frames that reached the room while it was busy join it. Measured CPU for 50 ops from 50 Participants on a
  2,000-element tab: 3.6 ms drained against 140 ms one at a time (1 read instead of 50); 6,000 elements: 8.3 ms
  against 387 ms (livediagram's `participant-drain.test.ts` holds it to a budget).
- `applyParticipantOp` is linear in the tab's element count for one op.

## Presentation and UX

Share dialog cards, in `LEVEL_ORDER = ['edit', 'participate', 'view']`:

| Level       | Title / blurb                                                             | Stub          | Glyph            | Solid (stub)                                     |
| ----------- | ------------------------------------------------------------------------- | ------------- | ---------------- | ------------------------------------------------ |
| edit        | **Editor** / "Works with you in real time."                               | `EDITOR`      | `PencilLineIcon` | `bg-brand-700 text-white dark:bg-brand-600`      |
| participate | **Participant** / "Comments, votes and works on items. Can't reshape it." | `PARTICIPANT` | `VoteIcon`       | `bg-teal-700 text-white dark:bg-teal-600/60`     |
| view        | **Viewer** / "Watches along. Can't comment or change a thing."            | `VIEWER`      | `EyeIcon`        | `bg-violet-500 text-white dark:bg-violet-500/60` |

The cards' copy is the shared dialog's (`LEVEL_PASS` in `packages/explorer/src/dialogs/share/parts.tsx`), the same in
every app.

- Three cards, one per row at every width (SR8); the pass stub widens to fit `PARTICIPANT` (SR7).
- Arrow keys step through `LEVEL_ORDER`, wrapping; Home and End reach the ends.
- Pill: **Participating**, `bg-teal-100 text-teal-800 dark:bg-teal-500/15 dark:text-teal-200`, the vote glyph; static.
- A Participant's palette strip: the selection-mode dropdown (Select, Hand, Laser, Spotlight,
  Zen), the category picker holding **Participate** alone (ballot glyph, "Add stickies and text."),
  and its tiles; tab add, rename and delete and context menus' structural rows are absent.
- A Viewer sees no comment composer, resolve or delete (`CommentThreadPopover canComment`),
  no reactions. Its selection holds nothing
  (`RemoteSelector.holds`, `lockedByOther`).
- Badges: "Editor", "Participant", "Viewer". Shared-with-you chip: "Edit", "Participate", "View".

## Accessibility

- The cards stay one `role="radiogroup"` of `role="radio"` cards with roving `tabIndex`.
- `teal-700` under white 10 px bold: 5.47:1; `teal-800` on `teal-100`: 6.73:1. Each level has its own word and glyph.
- A control a Participant cannot use is absent, not disabled-and-unexplained.

## Web Experience

The Share dialog is a lazy chunk; a third card adds no request. A Participant's own edits apply locally at once
(INP unchanged); peers see them after the room's write.

## Observability

| Fingerprint                                               | Where                    |
| --------------------------------------------------------- | ------------------------ |
| `[access-levels] invalid role <value>`                    | api, share create (warn) |
| `[participant-write] refused <designId> <tabId> <reason>` | room (info)              |
| `[participant-write] failed <designId> <tabId> <status>`  | room (error)             |
| `[participant] change held back <tabId>`                  | editor (debugLog)        |

## Testing

| Rule                                                                             | Test                                                                                                        |
| -------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Collab key: derivation, shape, mint, `namesAnotherPerson`, CPU budget            | `../packages/api-kit/src/collab-key.test.ts`                                                                |
| Collab key: pinned at upgrade, stamped at hello, sent alone, gate at every level | `apps/api/src/room-session.test.ts`, the room rules, op gate and room tests                                 |
| Collab key adopted from the room                                                 | `apps/live/lib/api/room.test.ts`                                                                            |
| Ladder, `parseStoredLevel`, telemetry types                                      | `../packages/api-schema/src/access-levels.test.ts`                                                          |
| Op classes                                                                       | `packages/api-schema/src/room-messages.test.ts`                                                             |
| Every row of the participant rule, every refusal and correction                  | `packages/design/src/participant-content.test.ts`                                                           |
| `addedBy` validation                                                             | `packages/design/src/validate.test.ts`                                                                      |
| Write: applied, unchanged, refused, CAS retry, 404, 409, 413                     | `apps/api/src/participant-write.test.ts`                                                                    |
| Room: op gate per level; participant path; adder header                          | `apps/api/src/room-op-gate.test.ts`, `design-room-participant.test.ts`, `routes/design-room-routes.test.ts` |
| Pending cap                                                                      | `apps/api/src/room-participant.test.ts`                                                                     |
| Capabilities per level                                                           | `apps/live/lib/editor-capabilities.test.ts`                                                                 |
| Participant save branch                                                          | `apps/live/app/design/[id]/tab-save-flow.test.ts`                                                           |
| MCP default and enum                                                             | `packages/agent-verbs` MCP schema tests                                                                     |

## Constants and configuration

| Constant                    | Value                             | Provenance                    | Safe range          |
| --------------------------- | --------------------------------- | ----------------------------- | ------------------- |
| `ACCESS_LEVELS`             | `['view', 'participate', 'edit']` | Spec, ascending               | fixed               |
| `DEFAULT_LINK_LEVEL`        | `'edit'`                          | Spec: an omitted role is edit | fixed               |
| `DEFAULT_MCP_SHARE_LEVEL`   | `'participate'`                   | Spec                          | fixed               |
| `LEVEL_ORDER`               | `['edit', 'participate', 'view']` | Spec's card order             | fixed               |
| `PARTICIPANT_ADDABLE_TYPES` | `['sticky', 'text', 'image']`     | Spec                          | grows with the spec |
| `TAB_CAS_MAX_ATTEMPTS`      | 8                                 | The room's existing bound     | 3 to 20             |
| `ADDER_KEY_LENGTH`          | 32                                | 128 bits of hex (SR4)         | 16 to 64            |
| `PARTICIPANT_PENDING_MAX`   | 64                                | SR12                          | 8 to 512            |
| `HELD_BACK_NOTICE_MS`       | 4000                              | SR13                          | 1000 to 30000       |

No new environment variable or binding.

## Assets and external resources

No asset of its own. The Participant glyph is the shared dialog's `VoteIcon`, from Lucide (ISC licence).

## Defaults ledger

SR1 to SR13 in [DEFAULTS.md](DEFAULTS.md).
