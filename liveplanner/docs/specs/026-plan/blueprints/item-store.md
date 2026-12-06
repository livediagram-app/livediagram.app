# Item store blueprint

Derived from [Items](../items.md). Implementation contract for the `@liveplanner/items` package, the api's item
store, the room op, and the editor's item slice.

## Domain and naming

| Spec term  | Identifier                                                   |
| ---------- | ------------------------------------------------------------ |
| item       | `Item` (`packages/items/src/item.ts`)                        |
| item type  | `ItemTypeDef`, catalogue `ITEM_TYPES`, id `ItemTypeId`       |
| field      | a key of `Item.fields` (`ItemFields`); kinds `ItemFieldKind` |
| item store | plan table `items`; editor slice `usePlanItems`              |
| item key   | `Item.key` (number), drawn `#${key}`                         |
| rank       | `Item.rank` (string), made by `rankBetween`                  |
| status     | `fields.status` (string)                                     |
| person     | `ItemPerson { id, name, color }`                             |

## Package `@liveplanner/items` (pure, no DOM, no dependencies)

```
src/item.ts          Item, ItemFields, ItemFieldValue, ItemPerson, ItemCreate, ItemPatch, ItemMove
src/item-types.ts    ITEM_TYPES, itemTypeOf(id) (unknown -> fallback def), ItemTypeId
src/fields.ts        KNOWN_FIELDS (field -> kind), PRIORITIES, validateFields, validateFieldKey
src/limits.ts        named constants (Constants table)
src/rank.ts          rankBetween(a, b), rankAfter(a), rankBefore(b), compareRank
src/apply.ts         makeItem, applyPatch, applyMove, applyTally (shared by api and offline store), rankInColumn,
                     itemPlacer (ranks a batch of creates: one sort per column, not one per create)
src/status-since.ts  STATUS_SINCE_FIELD, itemStatusSince (falls back to updatedAt), stampStatusSince (apply.ts's
                     stamp), statusSinceUndo (the old value an inverse puts back), cardAgeDays, cardAgeTone
src/write-checks.ts  readItemPlace, readItemCreate, readItemPatch, readItemMove, statusExcluded, readItemWrite,
                     writtenItemsRefusal: the api's body checks, run by an offline project on its own writes
src/board.ts         PlanBoardSetup, PlanColumn, SwimlaneBy, projectBoard
src/tab-items.ts     itemIdsShownOnTab(elements, items)
src/board-status-picks.ts the column picker's statuses: pickableStatuses(names, items, types), missingStatuses(setup,
                     names), missingBoardStatuses(setup, names, { items, types, boards }) (cards, boards, colour)
src/views.ts         itemSummary, itemAccessibleName: one-line text for agents and announcements
src/store.ts         ItemStoreState, applyItemWrite, mergeItemChanges, inverseItemWrites, writeLimitedTo, storeAsCreates
src/presets.ts       PLAN_BOARD_PRESETS, presetSetup, presetSetupOrBlank
src/person.ts        itemPersonId(ownerId): the hashed person id
src/assistant.ts     the AI assistant Assignee: ItemAssistant, assistantIdFor, assistantNameFor, itemAssistantFor,
                     isAssistantId, normaliseAssistant, itemAssistantOf, assistantPersonOf (items.md "Handing a
                     card to an AI assistant")
src/refs.ts          resolveItemRef(items, ref): #12, 12 or an id prefix
src/index.ts
```

### Types

```ts
type ItemFieldValue =
  string | number | boolean | null | ItemFieldValue[] | { [k: string]: ItemFieldValue };
type ItemFields = Record<string, ItemFieldValue>;
interface ItemPerson {
  id: string;
  name: string;
  color: string;
  via?: 'github'; // a GitHub-triggered rule's stamp (automations.md "On cards")
}
interface Item {
  id: string;
  type: string;
  key: number;
  rank: string;
  fields: ItemFields;
  rev: number;
  createdAt: number;
  updatedAt: number;
  createdBy: ItemPerson;
  updatedBy: ItemPerson;
}
interface ItemCreate {
  id?: string;
  type: string;
  fields: ItemFields;
  place?: ItemPlace;
  key?: number;
  votes?: Record<string, number>;
}
interface ItemPlace {
  status?: string;
  after?: string | null;
  before?: string | null;
}
interface ItemPatch {
  set?: ItemFields;
  clear?: string[];
  type?: string;
}
interface ItemMove extends ItemPlace {
  set?: ItemFields;
  clear?: string[];
  type?: string;
} // a swimlane drop
```

- `ItemCreate.key` and `votes` are accepted only to restore an item (undo, sync); `validateVotes` bounds the votes
  (`ITEM_VOTERS_MAX`, `ITEM_VOTES_PER_PERSON_MAX`).
- `ItemMove.set` / `clear` may name only `SWIMLANE_FIELDS` (`assignee`, `priority`), `LANE_FIELD_BUILT_INS`, a
  custom field id (Parent's `parent` among them) or `ARCHIVED_FIELD` (`archived`: a card dragged off an Archive
  board, and that move's undo): `isMoveSettable`; `type` moves a type swimlane.

### Validation (`validateFields(fields, mode)`)

Returns `{ ok: true, fields }` or `{ ok: false, error: ItemRejection, field, limit? }` (`FieldsRefusal`). Rejections are a closed union:
`title_required`, `title_too_long`, `field_key_invalid`, `field_value_invalid`, `fields_too_many`,
`fields_too_large`, `votes_read_only`, `comments_read_only`, `type_invalid`, `id_invalid`, `place_invalid`.

| Kind        | Accepts                                                                                                                                                                                                                                                              |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| text        | string, trimmed, 1..`ITEM_TITLE_MAX` (title); empty title rejected                                                                                                                                                                                                   |
| long text   | string ≤ `ITEM_DESCRIPTION_MAX`                                                                                                                                                                                                                                      |
| status      | string ≤ 40, trimmed, not empty                                                                                                                                                                                                                                      |
| person      | `{ id ≤ 64, name ≤ 80, color #rrggbb }`, other keys dropped; an id starting `ai-` refused unless it is the Assignee and reads as an assistant (below)                                                                                                                |
| assistant   | the Assignee only: `normaliseAssistant`, `{ id, name, color, assistant: { client, person } }` checked whole (below)                                                                                                                                                  |
| priority    | one of `PRIORITIES`                                                                                                                                                                                                                                                  |
| labels      | ≤ `ITEM_LABELS_MAX` strings ≤ 32, de-duplicated                                                                                                                                                                                                                      |
| number      | finite, 0..999                                                                                                                                                                                                                                                       |
| date        | `YYYY-MM-DD` that parses                                                                                                                                                                                                                                             |
| checklist   | ≤ `ITEM_CHECKLIST_MAX` rows `{ text ≤ 200, done boolean }`                                                                                                                                                                                                           |
| attachments | 1..`ITEM_ATTACHMENTS_MAX` (20) `{ id ≤ 200, name ≤ 120, size 1..25 MB (the most any tier uploads; an upload itself is held to 10 MB, or its tier with Pro on), type PNG/JPEG/WebP/GIF, cover? true }`, ids unique, one cover at most; empty is cleared, never stored |
| item ref    | id string matching `ITEM_ID_PATTERN`                                                                                                                                                                                                                                 |
| votes       | rejected in create/patch (`votes_read_only`)                                                                                                                                                                                                                         |
| comments    | rejected in create/patch and clear (`comments_read_only`)                                                                                                                                                                                                            |
| timestamp   | `statusSince` only: a finite integer ms epoch ≥ 0                                                                                                                                                                                                                    |
| stamps      | `createdAt`, `createdBy`, `updatedAt`, `updatedBy` (`STAMP_FIELDS`) refused as keys (`field_key_invalid`): they are the item's own stamps, never in `fields`                                                                                                         |
| unknown     | scalar (its own string ≤ `ITEM_LONG_TEXT_MAX`, 10,000: the store cannot tell a Long Text from a Text field), or array of ≤ 50 scalars (strings ≤ 2,000)                                                                                                              |
| rich        | `descriptionRich`, `<f-id>Rich`: runs whose text ≤ `richTextMaxOf(key)` (10,000 for both)                                                                                                                                                                            |

- Keys match `ITEM_FIELD_KEY_PATTERN`; at most `ITEM_FIELDS_MAX` keys; serialised fields ≤ `ITEM_FIELDS_BYTES`,
  measured without `comments` (`fieldsByteSize`); the thread is measured on its own (`commentsByteSize`).
- A type id matches `/^[a-z][a-z0-9-]{0,31}$/`.
- **The limit a refusal broke** (`field-limits.ts`, Work Tracker 944): a refused value is read again for its limit
  (`brokenLimitOf(shape, value, max)`, only once refused, so a valid write pays nothing), its shape the built-in's kind
  (`title`, `long-text`, `status`, `labels`, `checklist`), `rich` for a formatting key, or a custom field's own
  (`undefined`: its text, a checklist's rows, people, a scalar list). `FieldLimit = { unit: 'characters' | 'rows' |
'labels' | 'values', max, given, row?, entry?: 'row' | 'label' | 'value' }`; a value of the wrong shape has none.
  `fieldLimitWords(name, limit)` words it ("Solution is 12,412 characters; the most is 10,000", "Acceptance Criteria row
  3 is 230 characters; the most is 200 a row", "Acceptance Criteria has 51 rows; the most is 50"), and
  `readFieldLimit(raw)` reads one from a refusal's body. `textMaxOfKind(kind)` is a custom field's text limit by kind
  (Long Text 10,000, any other 2,000): the card panel's inputs, a CSV import and Edit Field's kind change cut to it, and
  the agents' naming refuses a Text past it (`plan-names.ts`).
- **The api's refusal names it** (`write-checks.ts` `fieldRefusalOf(error, fields, mode)`, `item-route-kit.ts`
  `rejectedRead`): a create, patch or move whose read is refused answers `{ error, id?, field?, limit? }`, the body's
  own fields checked again only on that path. The agents read `field` and `limit` (`agent-verbs` `apiRefusalOf(err,
nameOf)`, `fieldNamer(types, type)` naming the id as the change's card shows it). Decision: this stays in
  liveplanner's agent verbs, not `@liveworkspace/agent-verbs`, since only liveplanner's item store refuses a value by
  field and limit; the other products' apis refuse a whole file (`createApiRefusal`). A second product with
  per-field limits moves `readFieldLimit` and `fieldLimitWords` there.

### The AI assistant Assignee (`assistant.ts`)

The stored shape of [Handing a card to an AI assistant](../items.md#handing-a-card-to-an-ai-assistant). Pure and
synchronous, so the api, the offline store and the editor run the same check.

- `type ItemAssistant = ItemPerson & { assistant: { client: string; person: ItemPerson } }`.
- `ASSISTANT_ID_PREFIX = 'ai-'`; `isAssistantId(id)`: the id starts with it. Read alone, it is what keeps a value from
  ever being notified (`notify-fields.ts notifiedPeople` skips it beside `n-`), so a malformed one that reached the
  store unchecked is never told anything.
- `assistantClientKey(client)`: the trimmed client's slug cut to `ASSISTANT_CLIENT_SLUG_MAX` (`slug.ts`), or, when the slug is empty, `c` and the
  FNV-1a hash of the trimmed client in base 36 (the `personNamed` hash, D103).
- `assistantIdFor(personId, client)`: `ai-${personId}-${assistantClientKey(client)}`, at most 3 + 24 + 1 + 24 = 52.
- `assistantNameFor(client, personName)`: `${client} (${first word of personName})`, a blank name leaving the client
  alone, cut to 80 (D104).
- `itemAssistantFor(person, client)`: the value a hand-over writes, the person's colour as its colour (D105); undefined
  when the person is not an identity or the client is blank or over `ASSISTANT_CLIENT_MAX`.
- `normaliseAssistant(v)`: `{ id, name, color, assistant: { client, person } }` rebuilt from those keys alone, or
  undefined when any check fails: `id` equals `assistantIdFor(person.id, client)`; `person` passes the person kind
  and `isIdentityPersonId`; `client` trimmed is 1..`ASSISTANT_CLIENT_MAX`; `name` trimmed is 1..80; `color` is
  `#rrggbb`.
- `itemAssistantOf(item)`: the card's assistant read with that same check, for code that draws or lists one: a
  value that fails it is a plain person.
- `assistantPersonOf(assistant)`: the person a hand-back assigns.
- `validateFields`: the Assignee given an `ai-` id goes through `normaliseAssistant` (undefined is
  `field_value_invalid`); any other id is the person kind as before, so `assistant` on a person is dropped. A custom
  field's person (one, or one of several) with an `ai-` id is `field_value_invalid`.
- `planAssistants(held, remembered)` (`plan-people.ts`): the assistants cards hold, then the remembered ones, once
  each by id (the card's value wins), sorted by name; `planPeople` leaves every `ai-` id out, so no people list
  offers an assistant as a person.

### Assistants the plan remembers (`apps/api/src/plan-room/known-assistants.ts`)

[Who it can be handed to](../items.md#handing-a-card-to-an-ai-assistant). The plan room's schema step V39
(`KNOWN_ASSISTANTS_SCHEMA`):

```sql
CREATE TABLE IF NOT EXISTS known_assistants (
  id        TEXT    PRIMARY KEY,  -- assistantIdFor(person.id, client)
  client    TEXT    NOT NULL,
  person_id TEXT    NOT NULL,     -- the hashed person id, for forgetting a closed account
  person    TEXT    NOT NULL,     -- JSON { id, name, color }
  seen_at   INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS known_assistants_seen ON known_assistants (seen_at);
```

- `noteAssistant(ctx, caller, level)`: from `itemCaller` once a whole-project gate passed (never a tab scope or a
  Community read), as `ctx.waitUntil`, only for `ctx.token` that is not read-only and has a name `itemAssistantFor`
  takes. The id is worked out first (`itemPersonId(owner)`, no profile read); a row seen within
  `KNOWN_ASSISTANT_REFRESH_MS` (1 hour) ends it there. Otherwise a `read`-level caller must also pass
  `gateParticipate`, the person is `writer(ctx, owner)`, and one batch upserts the row and drops all but the newest
  `KNOWN_ASSISTANTS_MAX` (50). Logs `[items] assistant.noted` `{ projectId }`; a failure logs
  `[items] assistant.note-failed` and changes nothing.
- `knownAssistants(env)`: every row, newest first, each read back through `normaliseAssistant` of
  `itemAssistantFor(person, client)` (a row that fails is skipped).
- `GET /api/projects/:id/items/assistants` → `{ assistants: ItemAssistant[] }` (`ItemAssistantsResponse`): the read
  gate (`itemCaller(ctx, id, 'read')`); a tab-scoped or Community caller gets `[]`. In the OpenAPI manifest (tag
  Items).
- Account closing (`plan-anonymise.ts`): `DELETE FROM known_assistants WHERE person_id = ?` beside the cards'
  rewrite. Copies, exports, Community posts and snapshots never read the table.

### A revoked assistant (`apps/api/src/plan-room/assistant-revoked.ts`, Work Tracker 1294)

[When its token is revoked](../items.md#when-its-token-is-revoked). The index's
`POST /api/internal/people/:id/assistant-revoked { client, items }` (`@liveworkspace/index-app` `assistantRevoked`,
up to `PERSON_ITEMS_MAX` (100) items, `client` 1 to 80 characters, `:id` a `user_` id) runs the app's
`assistantRevoked(itemId, personId, client)` for each item through `purgeEach` (bounded), answering `200` or `503`
with `unreached`. liveplanner's handler (`routes/internal-items.ts`) calls the plan's Durable Object
(`PlanClient.assistantRevoked`, `plan-room-doors.ts` `assistantRevoked`), which skips a plan never started (no
schema made) and runs `handBackRevoked(env, planId, personId, client, relay)`:

- The assistant id is `assistantIdFor(await itemPersonId(personId), client)`; a client `itemAssistantFor` refuses
  (blank, past `ASSISTANT_CLIENT_MAX`) ends it with nothing done.
- `DELETE FROM known_assistants WHERE id = ?`.
- The cards: `SELECT id FROM items WHERE plan_id = ? AND fields ->> '$.assignee.id' = ?` (one scan of the plan's own
  rows), read whole (`readItems`), each kept only when `itemAssistantOf(card)?.id` is the assistant. Each is
  `applyPatch(card, { set: { assignee: assistantPersonOf(held) } }, { now, by: REVOKED_PERSON })` written through
  `updateItemsAtRev` in batches of `REVOKE_WRITE_BATCH` (100); a card that moved on is read again and checked again,
  up to `ITEM_WRITE_RETRIES`, so one a person re-assigned meanwhile is left alone. Each landed batch is relayed
  (`{ kind: 'items', upserts, removed: [], rev }` through the room's ordered broadcast) and its history appended
  (`appendItemHistory`, no tag), which is the card's note. Logs `[items] assistant.revoked { cards, retries }`.
- `REVOKED_PERSON` (`@liveplanner/items`, `assistant.ts`): `{ id: 'access-revoked', name: 'Access Revoked',
color: '#64748b' }`, a system author as `REPEAT_PERSON` is; never a person to notify.

### The assistant on the card (editor)

[The Assignee picker, the AI mark and progress](../items.md#handing-a-card-to-an-ai-assistant).

- `apps/editor/lib/api/plan-assistants.ts` `apiPlanAssistants(scope)`: the GET above, through the plan's items scope
  (owner, share code); a tab-scoped link, an offline plan and a workbench frame whose session may not read it (a
  live embed's, a project-scope workbench's: `workbenchAllows`, the client confinement's verdict asked quietly) read
  none, with no request, so a live embed of a board logs no `request-confined` and no `plan.assistants.load-failed`.
- `hooks/plan/usePlanAssistants.ts`: `planAssistants(held, remembered)` over the cards and the fetched list; fetched
  once a plan with Plan content and a server copy loads, and again on `refresh()` (the picker's open) at most once a
  `PLAN_ASSISTANTS_REFRESH_MS` (60 s). Kept as the same array until the assistants change (`peopleKey`). A failure
  keeps the list it had and logs `[plan] plan.assistants.load-failed`. `PlanContextValue.assistants` and
  `refreshAssistants`.
- `PersonDisc`: an `ai-` id draws `SparkleIcon` on the identity fill of its colour (`data-assistant-disc`), its label
  `<label>` when given, else hidden; `assistantLabel(person)` is "<name>, AI assistant".
- `PersonPicker` takes `assistants` (the built-in Assignee only): the rows are No one, the people, the assistants
  (after a `role="presentation"` heading **AI Assistants**, `AssistantMark` in the mark's place), then + Custom
  Assignee. A card's own assistant missing from the list joins the assistants. None: the heading and the quiet line
  "Connect an AI tool and ask it to look at this plan to hand it cards" (not an option). The rows themselves are
  `PersonOption` and `AssistantsHeading` (`PersonPickerRows.tsx`); an assistant row's name is `assistantLabel`. The
  list's opening calls `onOpen` (`refreshAssistants`). The closed field shows the sparkle before an assistant's name.
  Disabled for a Viewer as before. No telemetry: a pick is a card write, already counted.
- `SelectionBarMenus` Assign: the people, then the assistants, each with its disc.
- `AssistantProgress` (`components/plan/AssistantProgress.tsx`, its words from the pure `assistantProgress` in
  `assistant-progress.ts`), under the built-in Assignee in `ItemFieldEditor` when `itemAssistantOf(item)` reads one:
  a heading ("Waiting for <name>", or "<name> is on it" once it has written), the column line ("<column> for
  <spanWords>", the largest whole unit, from `itemStatusSince`), then
  the newest comment in `threadsOf(item.id)` with `ai` and `authorName === assistant.person.name` ("Latest note
  <relativeSince>: <first line cut to ASSISTANT_NOTE_MAX (80)>"), else "It picks the card up the next time it is
  asked to work its cards." `aria-live="polite"`; it redraws with `useRelativeNow`'s shared tick.
- The card face's assignee disc label: "Handed to <name>" for an assistant.

### Rank

Base-36 fractional keys over `0-9a-z`. `rankBetween(null, null)` is `'i'`; `rankBetween(a, b)` returns the
shortest key strictly between (midpoint digit, extending with a digit when adjacent). At an open end it steps
instead of halving: `rankAfter(a)` is the next key above `a` at its own width (the last digit runs `1-z`, the others
`0-z`, carrying), and once every key of that width is used it doubles the width with the smallest tail (`z` to `z1`,
`zz` to `zz01`); `rankBefore(b)` mirrors it (`1` to `0z`, `01` to `00zz`). So n appends cost O(log n) digits. Keys
never end in `0`, so a key between always exists. Ties (equal ranks after concurrent inserts) order by `key`.

### apply.ts

- `makeItem(create, ctx: { id, key, now, by, items })` places at `place` (default: end of `status`'s column, or
  end of all), ranks from neighbours with `rankBetween`.
- `applyPatch(item, patch, ctx)` merges `set`, deletes `clear`, `rev + 1`, stamps `updatedBy/At` when the write is an
  edit, `updatedBy` as `heldStampPerson(ctx.by, [item])` (card-stamps.ts: the writer in the colour the card's Created By
  or Last Edited By already holds for that hashed id, `heldPerson`; spec items.md "One person, one colour on a card";
  `applyMove` the same) (`isItemEdit(before, fields, type, touched)`, item-edit.ts; spec items.md "Created and Last Edited"): it is not
  when it touches a link field (`LINKED_FIELDS`, linked-fields.ts: the linked board's heal, a link left, a restore by
  the heal), or when it changes no field and not the type (a move within its column, a value set to what it was;
  `statusSince` alone is not a change). `applyMove` follows the same rule.
- `applyMove(item, move, items, ctx)` sets status, computes rank against the target neighbours (`after` wins
  over `before`; a missing neighbour id falls back to the column end), merges `set`.
- `makeItem`, `applyPatch` and `applyMove` pass their result through `stampStatusSince(before, next, written, now)`:
  a status change (or a create) stamps `statusSince` with `now`; a write that names `statusSince` keeps it; any
  other write on a card without one backfills it from the card's previous `updatedAt`, so an older card's age
  never restarts on an edit. `inversePatch` and the move branch of `inverseItemWrites` add the old
  `itemStatusSince` when the write changes the status, and `isMoveSettable` admits `statusSince` so a move's
  undo can carry it.
- `applyTally(item, tally, ctx, field = 'votes')` adds each voter's dots to what they had in `field`, caps a voter's
  count at `ITEM_VOTES_PER_PERSON_MAX`, admits no new voter past `ITEM_VOTERS_MAX`, `rev + 1`. The route picks
  `field` per card with `tallyFieldOn(type, body.field)` (comments-votes-fields.ts): the vote's field while the
  card's type offers it, else the built-in `votes`. It keeps `updatedAt`/`updatedBy`: a tally is not an edit. `itemVotes(item, field?)` / `itemVoteTotal(item, field?)` read
  one Votes field (the built-in by default).

### Board projection (`projectBoard(setup, items, quick?)`)

- `PlanBoardSetup = { title; columns: PlanColumn[]; doneColumnId?; swimlaneBy: SwimlaneBy;
cardFields: CardField[]; hideWriting: boolean }` (a stored `voting` is read past: a vote is the tab's session vote).
- `PlanColumn = { id; status; name; wipLimit?; color?; width?; done? }` (`done`: counts as done, plan-board.md "Done columns"); `SwimlaneBy = 'none' | 'assignee' | 'type' | 'priority' | 'status' | 'field'` (a stored
  `'parent'` reads as `'field'` with `swimlaneField: 'parent'`).
- No scope: a `scope` an older board stored is read past. Types are the one filter: the types `boardAddTypes(setup, types)`
  resolves (every type when `addTypes` is absent or names none still in the catalogue) drops an item of a type the board does not show, before columns, lanes,
  unplaced and counts, on every board kind (All Cards and Archive included, when they name types). The board's
  drop target refuses such a card (`accepts`) and such a palette type (`acceptsType`), refusal "This board shows
  <types> cards".
- Output: `{ columns: { column, count, overLimit, lanes: { laneKey, items[] }[] }[], lanes: LaneHead[],
unplaced: Item[], doneCount, total }` (`doneCount`: cards in every done column, `isDoneColumn`). Items sorted by `compareRank`, then `key`. Lanes ordered: assignee by
  name, type by catalogue order, priority by `PRIORITIES`, a Card field (Parent among them) by the linked card's key,
  any other field by `fieldLaneOrder`; the empty group last.
- `quick = { text?: string; mine?: string }` narrows (title/key/labels substring; `mine` = assignee id).

### Tab items (`itemIdsShownOnTab`)

Union of every `plan-card`'s `planCard.itemId` and every item any `plan-board` on the tab scopes (columns or
unplaced). Structural input `{ shape?: string; planBoard?: PlanBoardSetup; planCard?: { itemId: string } }[]`.

### Description formatting

- `descriptionRich` (`DESCRIPTION_RICH_FIELD`): `normaliseRichRuns` keeps runs `{ text, bold?, italic?,
underline?, strikethrough?, size? xs|sm|md|lg, color? #rrggbb, link? http(s)/mailto ≤ 2048, heading? 1|2|3 }`,
  at most `ITEM_RICH_RUNS_MAX` (2000) runs and `ITEM_DESCRIPTION_MAX` characters in all; anything else is
  `field_value_invalid`. `description` stays the plain-text mirror (search, card faces, agents).
- A Long Text custom field's formatting rides under `richFieldOf(id)` (`<id>Rich`); `isRichFieldKey(key)` accepts
  `descriptionRich` and `/^f-[a-z0-9-]{1,30}Rich$/` (custom ids are lower case, so no field id ends that way), and
  `validateFields` holds either to `normaliseRichRuns(v, richTextMaxOf(key))`: `ITEM_DESCRIPTION_MAX` for the
  description, `ITEM_UNKNOWN_STRING_MAX` (2,000) for a Long Text. The field's own value stays a plain string (≤ 2,000).
  `richRunsOf(fields, id)` returns the runs only while their text joined equals the plain value (else undefined: the
  value was rewritten plain since); `runsAreMarked(runs)` says whether any run carries a mark, so unmarked text is
  stored plain.

### Label usage

- `labelUsage(items, field = 'labels')` (`label-usage.ts`) → `LabelUse[]` `{ label, count }`: one pass over the
  cards, skipping `isTrashed`, reading the field with `labelsIn(field, item)` (`item.ts`: the built-in's
  `itemLabels`, else the custom field's strings), each card's labels deduplicated; sorted by count descending, then by lower-cased name, then code
  point. `planSpellingOf(text, uses)` → the first (most used) plan label equal to `text` case aside, else `text`.
  `labelUsageByField(items, fields)` → `ReadonlyMap<field, LabelUse[]>`: the same, for several fields in one pass
  (each card read once, a count map per field; every asked field present, empty when no card holds it).
  `labelFieldsOf(types)` → `'labels'` then every custom field of kind `labels` across the types, each id once (a
  custom field's id is shared by the types that have it, so one id is one pool; owner 2026-12-06, Work Tracker 1603).
  `matchLabels(uses, query, taken)` → `{ matches, creatable }`: the query trimmed, a leading `#` dropped, lower-cased;
  labels the card has (case aside) left out; with no query every label; else those starting with it, then those
  containing it, each in usage order; `creatable` when no plan or card label equals it.
- Cost: measured 1.5 ms median (5.5 ms worst of 20, a loaded machine) for 2,000 cards of 12 labels from 300 names,
  12 ms for a full plan (`ITEMS_MAX`, 5,000 cards);
  `matchLabels` over those 300 labels 0.03 ms median per keystroke. The host (`PlanSheetsHost`, through `useItemPanelReads`) memoises
  `labelUsageByField(items, labelFieldsOf([open card's type]))` on the cards map, the types and the open card's type,
  so it runs once per change of the cards while a card is open (not again on moving to a card of the same type), never
  per keystroke. Each Labels field adds about one built-in's worth: measured 3.6 ms median for the built-in alone, 6.8
  ms for two fields and 13.4 ms for four over a full plan of 12 labels each; `label-usage.test.ts` holds the full-plan case to a 250 ms budget.

### Colour

- `color` is a known field of kind `colour`: one of `PLAN_TYPE_COLOURS` (compared lower-case, stored as given in
  the palette), anything else is `field_value_invalid`; clearing removes the key. `itemColourOf(item)` returns the
  stored swatch or `undefined`, so a value written before validation (or by hand) never draws.
- Built-in Project fields: `title, description, status, assignee, priority, color, start, due, votes, labels` (+
  comments). Votes since Work Tracker 1114, so a Roadmap board's Projects show and sort by a public roadmap's
  upvotes; a project whose catalogue already holds Project keeps its own. `BUILT_IN_FIELD_IDS` lists `color` after `priority`, before `estimate`.
- Editor: `apps/editor/components/plan/ColourSwatches.tsx` puts Plan on the one colour picker: `TypeColourButton` (a
  swatch at the end of the type editor's Name field, opening the picker in a popover) and `ColourSelect` (the panel's
  Colour field, None first) (`patch { set: { color } }` or `{ clear: ['color'] }`, tracked `('Plan', 'Changed', 'ProjectColour')`).
  `ColourDot` draws an item's colour (8 px, ringed) beside a Parent chip and a Project swimlane header; the
  Gantt draws a project's bar and diamond in `itemColourOf(project)` else the Project type colour (overdue red
  still edges it) and a dot in the row's name.

### Archive

- `archived` is a known field of kind `flag`: `true` is stored, anything else is `field_value_invalid`; clearing
  removes the key. `isArchived(item)`.
- `projectBoard` skips archived items on an ordinary board (columns, unplaced, counts); with `setup.archive`
  it takes only archived items, all into `columns[0]`. `normaliseBoardSetup` keeps `archive: true` only.
- Preset `archive`: one column `archived` "Archived", Detailed cards, widgets count, types, filter.
- Board drop: onto an Archive board patches `{ set: { archived: true } }` (status kept; its own cards do not
  reorder); off one onto another board is one move carrying `clear: ['archived']` (one write, one undo step). An Archive board refuses
  palette cards and has no Add Card.
- Card Finder (`card-finder.ts`, items.md "Finding a card"): `findCards(items, { query, show, boardStatuses, types?,
typeLabel? })` keeps live cards of any type id (no catalogue filter), narrowed to `types` when non-empty;
  `cardMatches(item, query, typeLabel?)` also matches the type's name. `CardFinderPanel` holds the pressed types in
  component state and counts from the type-narrowed list.

## Data and persistence: the plan's store

The plan's schema, `apps/api/src/plan-room/plan-schema.ts`:

```sql
CREATE TABLE items (
  plan_id TEXT NOT NULL REFERENCES plan(id) ON DELETE CASCADE,
  id TEXT NOT NULL,
  type TEXT NOT NULL,
  item_key INTEGER NOT NULL,
  rank TEXT NOT NULL,
  fields TEXT NOT NULL,            -- JSON object
  rev INTEGER NOT NULL,
  created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL,
  created_by TEXT NOT NULL, updated_by TEXT NOT NULL,   -- JSON ItemPerson
  PRIMARY KEY (plan_id, id)
);
CREATE UNIQUE INDEX items_plan_key ON items(plan_id, item_key);
-- on the plan's own row:
--   plan.items_rev INTEGER NOT NULL DEFAULT 0
--   plan.items_next_key INTEGER NOT NULL DEFAULT 1
--   plan.items_bytes INTEGER NOT NULL DEFAULT 0   -- step V31: every card's fields bytes, kept by triggers
```

- Field classification: `fields` is user content (never logged); `created_by`/`updated_by` display identity;
  the rest structural.
- A purged plan's Durable Object drops its whole store (`PlanRoom.purge`), items with it.
- `copyProject` copies items verbatim to the new project id and copies `items_rev`/`items_next_key`.
- Writes: one `batch` per write in the plan's store: `UPDATE plan SET items_rev = items_rev + 1 [, items_next_key = ...]
WHERE id = ? RETURNING items_rev, items_next_key`, then the row write guarded by `rev = ?` (update) or
  `INSERT` (create). A lost `rev` race retries up to `ITEM_WRITE_RETRIES` from a fresh read, then `409 item_busy`.
- `apps/api/src/db/items.ts`: `getItemStoreHead`, `listItems`, `listItemPlaces`, `readItem`, `readItems`, `insertItems`,
  `updateItemAtRev`, `updateItemsAtRev`, `deleteItemRow`; `itemFromRow`: row ↔ `Item`.

## Interfaces and contracts: REST

All under `/projects/:id/items`, auth `guest-or-clerk`, token-usable, registered in `openapi/manifest.ts`
(tag `Items`), DTOs in `packages/api-schema/src/items.ts` (`ItemsResponse { items, rev }`, `ItemResponse { item, rev }`).

| Method | Path                   | Gate | Body                                                         | Answers             |
| ------ | ---------------------- | ---- | ------------------------------------------------------------ | ------------------- |
| GET    | `/items[?tabId=]`      | read |                                                              | `ItemsResponse`     |
| POST   | `/items`               | edit | `ItemCreate`                                                 | 201 `ItemResponse`  |
| POST   | `/items/bulk`          | edit | `{ items: ItemCreate[] }` ≤ `ITEM_BULK_MAX`                  | 201 `ItemsResponse` |
| POST   | `/items/import`        | edit | `{ importId, part, parts, items }` ≤ `ITEM_BULK_MAX` a part  | 202 / 201           |
| POST   | `/items/import/people` | edit | `{ emails: string[] }` ≤ `TRACKER_MATCH_EMAILS_MAX`          | `ItemsImportPeople` |
| POST   | `/items/patches`       | edit | `{ items: ({ id } & ItemPatch)[], undo? }` ≤ `ITEM_BULK_MAX` | `ItemsResponse`     |
| POST   | `/items/moves`         | edit | `{ items: ({ id } & ItemMove)[], undo? }` ≤ `ITEM_BULK_MAX`  | `ItemsResponse`     |
| POST   | `/items/:itemId`       | edit | `ItemPatch`                                                  | `ItemResponse`      |
| POST   | `/items/:itemId/move`  | edit | `ItemMove`                                                   | `ItemResponse`      |
| POST   | `/items/tally`         | edit | `{ items: { id, votes }[], field? }` ≤ `ITEM_BULK_MAX`       | `ItemsResponse`     |
| DELETE | `/items/:itemId`       | edit |                                                              | 204                 |

Comment writes (below, "Comments") add four more under `/items/:itemId/comments`.

`/items/import` is a whole import: its parts are held in the plan's SQLite (`item_import_parts`, 202
`{ staged }`) and the last one lands every card, with its threads, in one transaction (201 `ItemsResponse`), or
none (blueprint [tracker-import.md](tracker-import.md) "A whole import"). Its other answers: `409 import_incomplete`
(a part missing at the last), `413 items_full` (past the plan's room, held parts counted), `413 plan_full` (past
the plan fields budget, "Performance and limits"), `413 import_too_large`
(the import's JSON past `ITEM_IMPORT_JSON_MAX`, 26 MiB), and those of `/items/bulk`. `/items/import/people` matches an
agent's import's emails to the plan's team, answering only a joined member of it (blueprint
[tracker-import.md](tracker-import.md) "Matching people by email").

- Tab-scoped grants: GET requires `tabId` matching the grant and filters to `itemIdsShownOnTab` of that tab's
  stored elements; writes require `tabId` (query) and the target id in that set (create: always allowed into the
  tab's scope).
- Rejections: `400 { error: ItemRejection }`, `404 item_not_found`, `409 item_exists` (create with a taken id),
  `409 item_busy`, `409 removal_held` (below), `413 items_full`, `413 plan_full` (`{ error, message }`: the plan's
  cards would hold more than `PLAN_FIELDS_BYTES` together), plus the project gates' 403/404/410.
- `ItemCreate.key` is honoured only when `< items_next_key` and free; otherwise the store assigns one.
- `POST /projects` create body accepts `items?: ItemCreate[]` (sync to cloud), written in the
  same request after the tabs.
- The patch is a POST: the api's CORS admits GET, POST, PUT and DELETE only.
- `/items/patches` changes many items at once (a type's or a removed column's cards sent to the Trash): every id
  must exist (`404 item_not_found`, and in a tab-scoped grant be in scope), each patch is validated as a single
  one is, and every resulting item is checked (`status_excluded` and `field_required` unless `undo`, the field bounds) before anything
  is written, so one refusal refuses the whole request, naming the item (`{ error, field?, id }`). The updates go
  in one batch, each guarded by the rev read, with one `items_rev` raise; an item a concurrent write moved on
  is read again and retried (`ITEM_WRITE_RETRIES`), the rest kept. One room op relays every changed item. Logs
  `[items] patched` with the count. Every attempt checks all its items before writing its batch; a retry that then
  fails (an item refused as read again, or `item_busy` after the retries) answers its refusal with the items that
  already landed added (`items`, `rev`, as `ItemsResponse`), logging `[items] items.write.partial`. `/items/tally` shares
  the same loop (`routes/item-write-loop.ts`), so a busy tally names the cards already tallied and they are never resent. The editor's
  client (`lib/api/items.ts`) throws `ItemWritePartlyLanded { landed, code }` for that, or for a later request of
  a many-item write failing after earlier ones landed; `usePlanItems` keeps what landed and pushes one undo step for
  it alone (`writeLimitedTo`).
- `/items/moves` (`routes/item-moves-route.ts`, items.md "Move many") moves many items as one write: the body is
  read as `/items/patches`' is (`readItemMove` per entry, `400` naming the item), the gate is participate, and every
  id must exist (and be in a tab-scoped grant's scope). Each attempt reads every card's place (`listItemPlaces`: id, key, rank and status, no fields parsed) for the
  neighbours, lays each wanted item's stored copy over it, then applies the moves **in order** against that pool
  (`applyMoves`, packages/items `group-moves.ts`), so a move naming an earlier one (`after: <id>`) ranks after it as
  moved. Every resulting item is checked as a patch's are (`status_excluded`, `field_calculated`,
  `field_time_tracked`, `field_required`, `retiresItem` needing an Editor, the field bounds) before any is written;
  then `writeItemsWithRetry` writes the batch at the revs read, relays one room op, appends history, and retries an
  item a concurrent write moved on (it ranks again against the store as it then is). Logs `[items] moved` with the
  count; a refusal logs `[items] items.rejected` with the id.
- **Mass removals** (realtime-conflict-resolution.md "Mass card removals"): a `DELETE /items/:id`, and any patch,
  many-patch or many-move whose result moves a card into the Trash from outside it, asks the room's `RemovalGuard`
  (`env.REMOVAL_GUARD`, `plan-room/removal-guard-store.ts`) through `admitRemovals(ctx, caller, ids)`
  (`routes/item-removal-gate.ts`) before writing. The pure judgement is `judgeRemoval(boards, removed)` with
  `removalBoardsOf(outline.boards, items)` and `removalLimit(had)` in `packages/items/src/removal-guard.ts`. A refusal
  answers `409 { error: 'removal_held', reason, board, count, limit, message }` and keeps a `HeldRemoval` in storage
  key `removal-quarantine` (last `REMOVAL_QUARANTINE_MAX`, 50; card ids capped at `REMOVAL_QUARANTINE_IDS`, 200). An
  admitted write that does not land (a lost rev race, a 404) releases its ids (`ticket.release`); the many-item loop
  (`writeItemsWithRetry`) admits each attempt's trashed cards and releases those that did not land. A person's
  `?confirmRemoval=1` skips the guard; a token's is ignored. With no guard in the env (a unit test without a room)
  nothing is judged. Runs live in memory (`RemovalGuard.runs`, at most `REMOVAL_RUNS_MAX` (200), ended runs swept on each
  admit). A run's first removal reads the board tabs and the store once and counts each board: about 20 ms of CPU for
  ten boards over 10,000 cards (`removal-guard.perf.test.ts`); each removal after is O(boards x run size).
- A create, bulk create or seed (`createMany`) reads every card's place once per attempt (`listItemPlaces`; the
  api's routes; ranking takes a `RankedItem`, so a large plan's fields are never parsed to place a card): a named key is free when that
  read's keys lack it (a key a racing write took fails the insert, which retries), and one `itemPlacer` ranks every
  create, so n creates cost no per-create query and one sort per column.
- A move reads its neighbours' places (`listItemPlaces`) on every attempt (`writeItem`'s change may be async): a retry ranks against the
  column as it then is.
- Routes live in `apps/api/src/routes/item-routes.ts` (`/items/patches` in `item-patches-route.ts`, the parts they
  share, such as the caller, refusals and relay, in `item-route-kit.ts`, the creates they write in `item-creates.ts`), dispatched from
  `project-subresource-routes.ts`; `db/items.ts` holds `readItems` and `updateItemsAtRev` for the many-item write.
- A patch, a move or a patch among many that changes a card's type is mapped on the stored card before it applies
  (`mappedWrite(caller, item, write, undo)` in `item-route-kit.ts`: `withTypeChangeFields` against the project's
  types; an undo is never mapped), so an API script's type change carries same-name compatible fields
  (item-types.md "The REST API maps too").

## Comments

A card's comment threads (spec items.md "Comments"). A thread is stored once, in its home plan's SQLite, and named
on each card it is on by a link row in that card's plan.

### Pure core (`packages/project/src/card-threads.ts`, type-only imports of `@liveplanner/items`)

The shape, limits, ids, titles and checks are `card-thread-shape.ts`, which `card-threads.ts` re-exports.

- **Types**: `CardRef = { projectId, itemId, key: number | null, ref?: string, projectName?: string }` (`ref` the card's prefixed number when it was added, set by Add Thread to Card, read by another plan as `ref ?? '#' + key`); `ThreadPerson = { name,
color, authorId? }`; `CardThread = { id, title, resolved, resolvedBy?: string, resolvedById?: string, resolvedAt?: number, comments:
Comment[], createdAt, createdBy: ThreadPerson, updatedAt, home, cards: CardRef[], field?: string, rev }`. `field`
  is the Comments field it belongs to (item-types.md "Comments and Votes fields"), set at start and never changed;
  absent is the built-in `comments`. `isThreadFieldId(s)` (`comments` or a custom field id) checks it. `Comment` gains
  `ai?: true` (comments.ts) and `editedAt?: number`.
- **Constants**: `THREAD_COMMENTS_MAX` 200 and `THREAD_BYTES` 131,072 (the old per-card `ITEM_COMMENTS_MAX` /
  `ITEM_COMMENTS_BYTES`), `CARD_THREADS_MAX` 50, `THREAD_CARDS_MAX` 20, `THREAD_TITLE_MAX` 120,
  `THREAD_OPENING_MAX` 60, `THREAD_ID_PREFIX` `'th-'`.
- **Titles**: `autoThreadTitle(name, text)` (`{name}: {opening}`, the first line cut at a word to
  `THREAD_OPENING_MAX` with `…`, the whole cut to `THREAD_TITLE_MAX`); `threadTitle(thread)` (the stored title, or
  the automatic one from `createdBy.name` and the first comment when it is `''`, as a migrated thread is).
- **Ids**: `newThreadId(random)`; `isThreadId(s)` (`^th-[a-z0-9]{16}$`, or a migrated `c-<item id>`).
- **Writes**: `ThreadChange = add { comment } | edit { commentId, text, mentions, now } | remove { commentId } |
resolve { resolved, by } | rename { title } | react { commentId, emoji, by, name, on } | addCard { card } |
removeCard { projectId, itemId }`;
  `applyThreadChange(thread, change, now)` answers `{ ok, thread }` (rev + 1, `updatedAt` now except for card
  changes and reactions; `react` goes through `withReaction`/`commentWithReactions` from
  `@liveworkspace/model-core/comment-reactions`, `comments_full` only when one is added past the byte budget) or a refusal: `comments_full`, `comment_not_found`, `title_too_long`, `thread_on_card`,
  `thread_cards_full`, `unchanged`. `startThread({ id, home, card, comment, title?, field?, now })` makes one (title
  `autoThreadTitle` unless given; `field` stored unless it is `comments`). Who may is the caller's (routes), never here.
- **Reads**: `isCardThread(v)` (shape, caps, `field`), `openCommentCount(threads, projectId, itemId)` (the face
  count), `openCommentCounts(threads, projectId)` (every card's face count by item id, and each card's count in
  each Comments field a thread names under `fieldCountKey(itemId, field)`),
  `threadsOnCard(threads, projectId, itemId)`, `sortedThreads(threads)` (open first by `updatedAt` desc, then
  resolved by `resolvedAt` desc), `threadParticipants(thread)` (authors, first seen order).
- **Redaction**: `threadForViewer(thread, viewer)` (author and token ids on the viewer's own comments and
  `createdBy` only), `threadForRoom(thread)` (none), `keepOwnThreadAuthors(local, incoming)`,
  `readRestoredThread(raw, owner, card)` (a restore's thread, cleaned as a posted comment is; `null` when not one).
- **Legacy**: `legacyThreadOf(item, projectId)` reads an old `fields.comments` `CommentThread` into a `CardThread`
  (`c-<item id>`, title `''`, resolved kept); `withoutLegacyThread(item)` drops the field.
- `item-comments.ts` (the per-card `applyItemComment`, `itemThread`, `itemForViewer`, `itemForRoom`,
  `keepOwnCommentAuthors`) goes: an item no longer holds a thread. `readRestoredThread` (old shape) is kept only
  through `legacyThreadOf`.

### Items package

`comments` stays a built-in field id of kind `comments` (offered last in Overview, the card field after
checklist), still refused by `validateFields` / `validateClear`. `ItemCreate.comments` (a restore's old thread)
becomes `ItemCreate.threads` (restore: `unknown[]`, checked by the api); `itemCommentCount(item, counts?)` takes the
face count from a `ReadonlyMap<itemId, number>` (an item carries none); `itemsWithCommentCounts` is not added: the
renderers take the map.

A type's own Comments fields (custom kind `comments`) are read by `comments-votes-fields.ts`: `commentsFieldsOf(type)`
(the built-in and its own, in its order), `threadFieldOn(thread, type)` (the thread's field while the type offers it,
else the built-in when offered, else the type's first; `null` with none), `threadsInField(threads, type, field)` and
`storedThreadField(field)` (`{}` for the built-in). `tabsOf`'s default Overview tab ends with every Comments field in
the type's order. A Comments field is never required (`canBeRequired`), never written as a value (`resolveFields`
refuses it, pointing at change_threads) and has no CSV value.

### Storage (plan schema step V7, `plan-room/plan-schema.ts`)

```sql
card_threads      (plan_id, id, title, resolved, resolved_by, resolved_at, comments JSON, created_at,
                   created_by JSON, updated_at, rev, cards JSON, field NULL, resolved_by_id NULL)
                                                                            PK (plan_id, id)  -- the home's
card_thread_links (plan_id, item_id, thread_id, home, added_at, open_comments)
                                                                            PK (plan_id, item_id, thread_id)
                   INDEX (plan_id, thread_id)                                                  -- each card's
```

- `field` (step V9, `ALTER TABLE card_threads ADD COLUMN field TEXT NULL`, run only when `PRAGMA
table_info(card_threads)` lacks it, so the step runs again harmlessly; `STEPS` may hold a function step for this):
  the thread's Comments field, null the built-in; read back only when `isThreadFieldId`.
- `plan_id` is the home on `card_threads` and the card's plan on `card_thread_links` (`home` = `plan_id` for a
  thread stored here). `open_comments` caches the thread's comment count while open (0 resolved), for faces drawn
  without the thread (thumbnails, renders, agents' listings).
- **Migration** in the step itself: every item whose `fields.comments.comments` is a non-empty array gets a thread
  `c-<item id>` (title `''`, its comments, `resolved`, `created_at` / `created_by` from its first comment, `cards` the
  card), a link, and `fields.comments` removed (`json_remove`), in the step's one transaction.
- **Triggers**: `items_legacy_thread` (AFTER INSERT ON items WHEN `NEW.fields ->> '$.comments'` holds a thread): the
  same, for a copy, an import or an old restore that lands later; `items_threads_gone` (AFTER DELETE ON items):
  the card's links go (the threads are told by the route, below); `outbox_cards_threads` (AFTER INSERT, UPDATE or
  DELETE on `card_thread_links`): the `~cards` key, so the Inbox push follows.
- **`db/card-threads.ts`**: `readThreads(env, home, ids)`, `readThread`, `insertThread`, `updateThreadAtRev` (guarded
  by `rev`; a lost race retried by the writer, `ITEM_WRITE_RETRIES`), `deleteThread`, `linksOfPlan(env, plan)`,
  `linksOfItem`, `linksOfThread`, `insertLink`, `deleteLinks(env, plan, threadId, itemIds?)`,
  `setOpenComments(env, plan, threadId, n)`, `threadCountsByItem(env, plan)` (`SUM(open_comments)` per card).

### Across plans (`plan-room/card-thread-store.ts`, RPCs on `PlanRoom`, plan-client.ts)

| RPC on the home            | Does                                                                                                      |
| -------------------------- | --------------------------------------------------------------------------------------------------------- |
| `threadsFor(ids, via)`     | the threads of `ids` that list a card of plan `via`, as stored                                            |
| `threadWrite(id, op, via)` | one `ThreadOp` (below) on a thread listing a card of `via`; answers `{ thread }`, `{ gone }` or a refusal |

| RPC on a plan holding a card | Does                                                                                                  |
| ---------------------------- | ----------------------------------------------------------------------------------------------------- |
| `threadLinked(link)`         | adds a link row for a card here (`thread_cards_full`, `threads_full`, `item_not_found` refused)       |
| `threadsRelayed(op)`         | keeps the links' `open_comments`, drops links of removed threads, keys `~cards`, broadcasts `threads` |

`ThreadOp = { change: ThreadChange | 'delete'; actor: { owner, editor, agent } }`. The home runs it through
`writeThread(env, home, id, op, via)` (`card-thread-store.ts`), the same function a write on the home itself runs
directly: the thread read, the actor's right checked against it (below), `applyThreadChange`, the guarded write,
the links' counts here, then `relayThread`: `threadsRelayed` on every other plan in `cards` (in `waitUntil`, each
failure logged `[threads] relay.failed`) and the home's own room. A plan that answers `gone` for a link is taken
off `cards` (`[threads] card.gone`).

Rights, against the thread as stored: a comment edit needs `authorId === owner` (and `ai` for an agent); a comment
delete `authorId === owner`, or `editor` (never an agent's); `delete` `editor` or `createdBy.authorId === owner`
(never an agent); `rename`, `react` and `addCard` never an agent. Refused: `403 forbidden`.

### REST (`apps/api/src/routes/card-thread-routes.ts`, dispatched by `handleProjects` on `segments[3] ===

'threads'`and by`handleItemRoutes`on`segments[5] === 'threads'`)

| Method | Path                                                    | Gate (on `:id`, the plan viewed)   | Body                                  | Answers                                                 |
| ------ | ------------------------------------------------------- | ---------------------------------- | ------------------------------------- | ------------------------------------------------------- |
| GET    | `/projects/:id/threads`                                 | read                               | `?item=` narrows to one card          | `CardThreadsResponse`                                   |
| POST   | `/projects/:id/items/:itemId/threads`                   | participate                        | `{ text, mentions?, title?, field? }` | 201 `CardThreadWriteResponse`                           |
| POST   | `/projects/:id/threads/:threadId/comments`              | participate                        | `{ text, mentions? }`                 | `CardThreadWriteResponse`                               |
| PUT    | `/projects/:id/threads/:threadId/comments/:c`           | participate; own                   | `{ text, mentions? }`                 | `CardThreadWriteResponse`                               |
| DELETE | `/projects/:id/threads/:threadId/comments/:c`           | participate; own, or edit          | none                                  | `CardThreadWriteResponse` (`thread: null` once it went) |
| POST   | `/projects/:id/threads/:threadId/comments/:c/reactions` | participate                        | `{ emoji, on, key }`                  | `CardThreadWriteResponse`, 204 if unchanged             |
| POST   | `/projects/:id/threads/:threadId/resolve`               | participate                        | none                                  | `CardThreadWriteResponse`, 204 if already               |
| POST   | `/projects/:id/threads/:threadId/reopen`                | participate                        | none                                  | the same                                                |
| PUT    | `/projects/:id/threads/:threadId/title`                 | participate                        | `{ title }` (`''` automatic)          | `CardThreadWriteResponse`                               |
| POST   | `/projects/:id/threads/:threadId/cards`                 | participate here and on the target | `{ projectId?, itemId }`              | `CardThreadWriteResponse`                               |
| DELETE | `/projects/:id/threads/:threadId`                       | participate; every comment own     | none                                  | 204                                                     |

- The thread is reached through `:id`: a link row of the plan for a card the caller's scope holds, else
  `404 thread_not_found`. Writes count against the write rate limit.
- `GET /threads` reads the plan's links once, its own threads in one query, and each other home's in one
  `threadsFor` per home (in parallel; a home that cannot answer is left out, `[threads] home.unreachable`).
  `?item=` reads one card's.
- A start, a reply, an edit: `newComment` (comment-routes.ts) stamps author, colour, id, token and `ai` (from
  `ctx.token`); a start or reply then runs `afterCommentPosted(ctx, caller, comment, itemId, threadId)`.
- A start counts the card's threads (`threads_full` at `CARD_THREADS_MAX`) after `newComment` has read the author's
  profile, with no other await between the count and the insert: the profile read is a call out of the room, and two
  starts counted before it would both pass the cap.
- **React**: `emoji` one of the six (`isReactionId`) and `on` a boolean, else `400` (`unknown emoji`, `missing on`);
  `by` is `collabKeyFor(caller.owner)` (`@liveworkspace/api-kit/collab-key`), and a `key` in the body, which an older
  client still sends, is ignored ([The collab key](../../013-workspace/share-roles.md)); the name is the caller's profile name
  (`getParticipant`, else "Someone"). Not activity: no timeline entry, email or Inbox change.
- **Add to card**: the target is always a card of `:id`; a body naming another plan (`projectId` other than `:id`)
  is refused `400 thread_other_plan` before anything is read. Then the card is linked here (`linkThread`) and the
  home's `addCard` runs (a thread shared in before the rule has another home; it is asked through it). Refusals:
  `400 thread_other_plan`, `404 item_not_found`, `409 thread_on_card`, `413 threads_full`, `413 thread_cards_full`,
  `403`.
- **Every answer** is `threadForViewer(thread, caller.owner)`; **every relay** `threadForRoom`.
- **Card delete** (`DELETE /items/:itemId`): the card's links are read before the row goes; after it, each thread
  takes a `removeCard` through its home (a thread left on no card is deleted there).
- **Card restore** (`POST /items`, `/items/bulk`, an Editor's): `threads: CardThread[]` (each `readRestoredThread`;
  bad: `field_value_invalid`): a thread this plan stores and still holds takes the card back (`addCard`); one it no
  longer holds is inserted, on this card alone; another plan's is asked back through its home (`addCard`, `via` this plan), and
  dropped when that home no longer holds it or lists no other card of this plan (`writeThread` also refuses an
  `addCard` whose card is neither `via`'s nor the home's). The old `comments` body (one `CommentThread`) is still read, as the
  card's legacy thread (the trigger takes it).
- The old `/items/:itemId/comments` routes are removed.

- **Start in a field**: `body.field`, when given, must pass `isThreadFieldId` and be one of
  `commentsFieldsOf(typeIn(typesOf(caller.doc.itemTypes), item.type))`, else `400 { error: 'field_invalid', message }`
  (the message names the type's Comments fields as `id (Name)`, or says the type has none), checked after the card is
  read and before the card's thread count. Stored through `startThread`'s `field`.

Refusals, by name: `400` text missing or too long, `400 title_too_long`, `400 field_invalid`, `403 forbidden`, `404 thread_not_found`,
`404 comment_not_found`, `404 item_not_found`, `409 thread_on_card`, `409 thread_busy`, `409 thread_has_others`,
`413 comments_full`, `413 threads_full`, `413 thread_cards_full`.

- **Thread delete**: the home's `threadRightRefusal` (card-thread-store.ts) refuses an agent `403 forbidden`, and
  anyone else `409 thread_has_others` unless `threadOnlyBy(thread, actor.owner)` (`@liveplanner/project`: every
  stored comment's `authorId` is the actor's; an empty thread passes), read from the thread as stored on each try,
  so a delete made through another plan is checked in the home the same way. 409, not 403: the person may delete
  threads; this one's content stands in the way, and resolving is the way on. The editor's Offline path
  (`offline-threads.ts`) refuses the same; the ⋯ menu shows Delete Thread… greyed, with the reason, when
  `threadOnlyBy(thread, selfId)` is false (the viewer's copy keeps only their own author ids, so another's comment
  reads as not theirs).

### Room op

`CardThreadsRoomOp = { kind: 'threads'; upserts: CardThread[]; removed: string[] }` (api-schema
`card-threads.ts`), broadcast ordered with no store rev. A tab-scoped session (`room-scope.ts`) hears it with both
lists empty and reads `GET /threads` again.

### Copies and offline

- `PlanCopy.threads`: the threads stored here on the copied cards (`threadForViewer` for `redactAuthorsFor`), each
  re-homed into the copy with only its copied cards (`projectId` the copy's); `importPlanCopy` inserts them and their
  links.
- **Offline**: `OfflineProjectRecord.threads?: CardThread[]`; `recordThreads(rec)` moves an old item's
  `fields.comments` into it on read (`legacyThreadOf`); `offlineWriteThread(projectId, op)` applies
  `applyThreadChange` (same rights) in `serializeOfflineWrite`. **Sync to cloud** sends `threads` with the create
  (`POST /projects` `threads`, each read as a restore); **Take offline** fetches `GET /threads` and keeps those whose
  `home` is the plan. A start's `field` is checked against the record's types as the api checks it
  (`field_invalid`).

### Inbox

`plan-cards-push.ts` reads the plan's threads (`planThreads`: its own and the other homes', as `GET /threads`) and
hands each card its threads (`InboxCardSource.threads`); `cardsCollabPush` pushes one Inbox thread per thread
(`elementId` the thread id, `elementLabel` its title, `card` its first card here, with `card.id`), once however
many of the plan's cards it is on.

### Editor

- `lib/api/card-threads.ts`: `fetchThreads(scope)`, `writeThread(scope, action)` (`ThreadAction = start { itemId,
text, mentions?, field? } | reply | edit | delete | resolve | rename | addToCard { projectId, itemId } | deleteThread`),
  offline through `lib/offline/offline-threads.ts`. In a workbench frame whose session may not read them (a live
  embed's read-only board: `workbenchAllows`), `fetchThreads` answers none with no request.
- `hooks/plan/useCardThreads.ts`: the plan's threads (`Map` by id), loaded with the items and again on a reconnect,
  kept live by `receive(op)` (`keepOwnThreadAuthors`), `countsByItem` (memoised `openCommentCount` per card), and
  `act(action)`: telemetry, applied now (a start shows at once under a temporary id), sent, settled on the answer;
  a refusal toasts and reloads. Mention notices as before (`onMentioned`).
- `components/plan/threads/`: `CardThreads.tsx` (one Comments field: `{ item, type?, field? }`, listing
  `threadsInField`, its New Thread starting in `field`; header, empty state, starter, list, Resolved disclosure;
  `ItemFieldEditor` draws one per Comments field the type offers, under the field's name), `ThreadTile.tsx` (one thread: header, meta, menu, body), `ThreadStarter.tsx`, `ThreadTitleEditor.tsx`,
  `ThreadSharedChip.tsx`, `AddThreadToCardDialog.tsx` (with `useThreadCardPicker.ts`: this plan's live cards and the
  search over them, never another plan's), `thread-words.ts` (counts,
  titles, announcements). `comment-thread-parts.tsx`'s `CommentComposer` takes `secondary` as a node or a function of the
  draft (`ComposerDraft`: text, mentions, clear); the tile's Resolve uses it to read **Comment and Resolve** and post the
  typed reply, then resolve (a failed reply resolves nothing and keeps the draft). Its `CommentRow` draws **Generated by AI** and **Edited**, and
  takes `onEdit`.
- `PlanContext.threads` (`{ byItem, counts, act, selfId, canComment, canEdit }`); `CommentsPill` reads
  `counts` through `useFieldThreadCount(store, itemId, type, field)` (thread-store.ts): a custom field's own key, and
  for the field unknown threads land in (the built-in, else the first) the whole less the type's other fields; a
  custom Comments field placed on the face draws the same chip, named `{Field}: N comments`; the Display tab's sample
  card has a store with two comments in each Comments field; exports get the counts map; `collab-deep-link.ts` reads `thread`.

## History

A card's history (spec items.md "History"): entries the plan appends as it applies each card write, kept in the plan's
own SQLite, read one card at a time.

### Pure core (`packages/items/src/item-history.ts`)

- **Types**: `ItemHistoryChange` = `{ kind: 'created', status? }` | `{ kind: 'moved', from: string | null, to: string |
null }` | `{ kind: 'trashed' }` | `{ kind: 'untrashed' }` | `{ kind: 'archived' }` | `{ kind: 'unarchived' }` |
  `{ kind: 'flagged' }` | `{ kind: 'unflagged' }` | `{ kind: 'type', from, to }` | `{ kind: 'set', field, value? }` |
  `{ kind: 'cleared', field }`; `ItemHistoryTag` = `'ai' | 'undo' | 'form'`; `StoredHistoryEntry = { at, by:
ItemPerson, tag?, changes }`; `ItemHistoryEntry = { at, by: { name, color }, mine?: true, tag?, changes }` (the wire).
- `historyChangesOf(before: Item | null, after: Item)`: `created` (with the status) for no `before`; else, in order, the
  status (`trash` in or out reads `trashed` / `untrashed`, any other change `moved`), `archived`, `flagged`, the type,
  then every other key of either `fields` whose JSON differs, skipping `status`, `trashedFrom`, `archived`, `flagged`,
  `votes`, `comments`, `example` and every formatting key (`isRichFieldKey`: a `descriptionRich` or `<id>Rich` change
  reads as its field). A set field carries `historyValueOf` of its value, or no value for a field with formatting;
  `cleared` when the value went (absent, null, '' or an empty list). Rank alone, or votes alone, give `[]`, and an
  empty list writes no entry. At most `ITEM_HISTORY_CHANGES_MAX` changes an entry.
- `historyValueOf(field, value)`: `undefined` (named, not copied) for `description`, `checklist`
  and any object or list of objects but a person; a person (an object with a string `name`) is its name; a string is
  cut to `ITEM_HISTORY_VALUE_MAX` characters (an ellipsis); a list of scalars keeps its first `ITEM_HISTORY_LIST_MAX`,
  each string cut to 40; numbers and booleans as they are.
- `groupHistory(entries)` (newest first in, newest first out): an entry joins the group before it when the author id
  and tag match (for Automation, whose id every rule shares, the author's name, the rule's, matches too) and it is within `ITEM_HISTORY_GROUP_MS` of the group's oldest entry. Changes merge by key (`created`,
  status, `archive`, `flag`, `type`, each field): a `moved` keeps the oldest `from` and the newest `to` and drops out
  when they meet; an on and off pair (flag, archive, trash) cancels; a field keeps its newest change; `created` stays
  first. A group left with no changes is dropped. The group's `at` is its newest.
- `historyForReader(entries, readerId)`: each entry's `by` as `{ name, color }`, and `mine: true` where `by.id` is the
  reader's `itemPersonId`.

### Storage (plan schema step V8, `plan-room/item-history-schema.ts`)

```sql
CREATE TABLE IF NOT EXISTS item_history (
  id      INTEGER PRIMARY KEY,           -- rowid: append order
  plan_id TEXT    NOT NULL,
  item_id TEXT    NOT NULL,
  at      INTEGER NOT NULL,
  by      TEXT    NOT NULL,              -- JSON ItemPerson, as items.updated_by
  tag     TEXT    NULL,                  -- 'ai' | 'undo' | 'form'
  changes TEXT    NOT NULL,              -- JSON ItemHistoryChange[]
  FOREIGN KEY (plan_id, item_id) REFERENCES items (plan_id, id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS item_history_item ON item_history (plan_id, item_id, id);
```

- Every statement is `IF NOT EXISTS`, so the step is idempotent: run twice, or renumbered past another step, it
  changes nothing. A step that lands beside it under the same number must be renumbered so each runs once.
- The foreign key deletes a card's history with the card (`DELETE /items/:itemId`, Empty Trash) and with the plan.
- `apps/api/src/db/item-history.ts`:
  - `appendItemHistory(env, projectId, writes: { before: Item | null; after: Item }[], tag?)`: one batch. A single
    `INSERT ... SELECT ... FROM json_each(?)` writes every write with changes (by `after.updatedBy`, or `createdBy`
    for a create; `at` = `after.updatedAt`), so a bulk of 40 cards is still one statement. Then, for each changed
    (not created) card, `DELETE ... WHERE plan_id = ? AND item_id = ? AND (at < cutoff OR id <= the id
ITEM_HISTORY_MAX back)`, which reads at most that card's `ITEM_HISTORY_MAX` + 1 index entries. A new card has
    nothing to trim. Each `moved` change also writes, in the same batch, one `INSERT OR IGNORE INTO outbox (plan_id,
kind, key) SELECT ?, 'card_moved', value FROM json_each(?)`: the key is `cardMoveKeyOf` (`@liveworkspace/index-app`)
    of `{cardId, cardKey, card (the title, '' when not text), from, to (a null status 'No Status'), actorName (the
writer's name), at}`. The room's drain pushes them to the index (`PUT /app/items/:id/card-moves`, at most 100 a
    drain) for webhooks (liveworkspace/docs/specs/004-index/webhooks.md). Never throws: a failure logs `[items]
history.append.failed` and the write stands.
  - `readItemHistory(env, projectId, itemId, now)`: `SELECT at, by, tag, changes FROM item_history WHERE plan_id = ?
AND item_id = ? AND at >= ? ORDER BY id DESC LIMIT ITEM_HISTORY_MAX`, rows that do not parse skipped.
  - `deleteOldItemHistory(env, cutoff)`: the daily upkeep's sweep (`PlanRoom.maintain`): deletes every row before the
    first (by id) at or after the cutoff, so it reads only the rows it deletes plus one. Logs `[items]
history.retention` with the count.
- Callers, in the plan's request path (`routes/`), each after its write landed: `writeItem` (patch, move), `create`
  and `bulk` (`item-routes.ts`), `patches` (through `writeItemsWithRetry`'s `history` option) and a form's response
  (`forms/respond.ts`, tag `form`). Tag: `undo` when the body's `undo` is true or a create restores (a key, votes or
  threads), else `ai` for an API token (`ctx.token !== null`), else none (`historyTagOf`). Not called by: `tally`, a
  project create's seed (`seedItems`), the copy and file imports (`plan-content.ts`, `project-file.ts`), the migration
  door, the schema's own steps and `anonymisePlan`.
- `anonymisePlan` sets the `by` of the rows the person wrote (`by ->> '$.id'` = their hashed `itemPersonId`) to the
  Deleted account author: history names authors by hashed id, so the raw-id `anonymiseJsonText` would miss them.
- It does the same for the cards' `created_by` and `updated_by` and a sheet's `updated_by`, which hold a JSON person
  keyed by the hashed id too. One `UPDATE items` sets each column that names them to the Deleted account person: the
  column's id is read through `CASE WHEN json_valid(col) THEN col ->> '$.id' END` and matched against the hash, or
  the whole column against the raw id (a row from before cards held a person). The rows are first narrowed by a
  `LIKE` on the hash or raw id, so JSON is read only on rows that mention them, and the `CASE` keeps a row whose
  column is not JSON from failing the batch. `parsePerson` (`db/items.ts`) reads a bare `deleted` as that same
  person, so a row an older anonymising wrote reads Deleted account, not Someone.
- A card thread's resolver and its comments' reactions are found by hashed id too: `resolved_by_id` (schema step
  V17, null on a thread resolved before it) is `itemPersonId` of whoever resolved it, set and cleared with
  `resolved_by` (the route's `resolve` change carries `byId`), and a reaction keeps `person` (the route stamps it;
  `@liveworkspace/model-core/comment-reactions` keeps it through `withReaction` and `cleanReactions`).
  `anonymisePlan` reads the threads whose `comments` or `created_by` mention the raw id, whose `comments` mention
  the hash, or whose `resolved_by_id` is the hash; it sets `resolved_by` to Deleted account and `resolved_by_id` to
  `deleted`, and each reaction whose `person` is the hash to name Deleted account, `person` `deleted`. Older rows
  without the id are left as they are.
- Every match above is over the person's ids, not one: the account's and those of the guests merged into it (the
  purge door's `guests`, at most 32; Work Tracker 1241), each raw id and its `itemPersonId` hash. The raw ids and the
  hashes go to SQL as one JSON list each (`IN (SELECT value FROM json_each(?))`, and `instr` over `json_each` to
  narrow), so the bound parameters stay a handful whatever the count.
- Copies (`exportPlanCopy`), project files and offline records carry no history: none of them reads the table.

### REST

| Method | Path                     | Gate | Answers                           |
| ------ | ------------------------ | ---- | --------------------------------- |
| GET    | `/items/:itemId/history` | read | `ItemHistoryResponse { entries }` |

- `routes/item-history-route.ts`: the caller (`itemCaller(..., 'read')`), a tab-scoped caller only for a card in scope,
  `404 item_not_found` for a card not in the store; then `readItemHistory`, `groupHistory`, `historyForReader`.
  Registered in `openapi/manifest.ts` (tag `Items`, token-usable); `ItemHistoryResponse` in
  `packages/api-schema/src/items.ts`. Logs `[items] history.read` with the entry count.

### Editor

- `lib/api/item-history.ts` `fetchItemHistory(scope, itemId)`: `'offline'` for an offline plan (no request), else
  the entries.
- `hooks/plan/useCardHistory.ts` `useCardHistory({ scope, itemId, rev, enabled })`: `{ status: 'loading' | 'ready' |
'error' | 'offline', entries, retry }`; reads when enabled and again when the card's `rev` moves (debounced
  `ITEM_HISTORY_REFETCH_MS`), dropping an answer for a card no longer shown.
- `components/plan/threads/CardActivity.tsx`: `CardActivityTab({ item, scope })`, keyed by the card, draws the
  **Activity** tab's timeline: `useCardHistory` (enabled while the tab is mounted, which is only while it is picked),
  then the day groups and runs `activityTimeline(entries, now)` makes (`activity-timeline.ts`, pure: `dayHeading`,
  runs of one author within `ACTIVITY_RUN_GAP_MS` on one day, and `previousValues`, each `set` / `cleared` change's
  earlier value from the same field's older entry), the first `ACTIVITY_ENTRIES_SHOWN` entries, **Show N More**, and
  the loading skeleton, empty, failed (Try Again), Offline and no-plan states (`CompactEmptyState`).
  `activity-words.ts` turns a change into a line (`changeLine`: its glyph kind and parts, values as chips with a
  status phase or a priority colour) from the plan's `statusNames` and `statusPhases`, the card's type (field labels)
  and its items (a Card field's title). The rail, disc and chip classes are `timeline-parts.tsx`'s, shared with the
  comment threads.
  An agent's run (`run.ai`) draws its sparkle (`AiWriterMark`, `@liveworkspace/ui/ai-writer-mark`,
  the one liveknowledge's Created, Updated and Version History draw, its words as its tooltip) named by `aiRunWords(run)` (`activity-ai-words.ts`, pure): every change
  kind across the run's entries mapped to a verb (`moved` Transitioned, `created` Created, `set`/`cleared`/`type`
  Edited, `set` of `title` alone Renamed, `trashed` Trashed, `archived` Archived, `untrashed`/`unarchived` Restored,
  `flagged` Flagged, `unflagged` Unflagged), one verb reading "{Verb} by AI", more than one "Changed by AI"
  (items.md "The AI sparkle's words"). Comment rows keep "Generated by AI".
- `ItemPanel` appends the Activity tab (`ACTIVITY_TAB`) after the type's tabs on every type, and on a phone the
  Details tab (`DETAILS_TAB`) after it; the panel opens on the type's first tab. Picking Activity sends `Plan ·
Toggled · ActivityOn`. The tab bar is `ItemPanelTabs.tsx`. `CardThreads` draws comment threads only, its header
  (label, open count, New Thread) on one line through `ItemPanelSection`'s `actions`. `useCardThreads` exposes its
  `scope` for the read.
- Maximise and Minimise go through `useAnimatedMaximise(maximised, save)` (`useAnimatedMaximise.ts`): the panel's
  size is local state, changed inside `startTypedTransition('item-panel-resize', ...)` (`@liveworkspace/workbench`,
  which applies it at once under reduced motion), then the preference is saved. `Dialog`'s `resizeTransition` wraps
  the panel in a React `<ViewTransition>` that animates only on that type; `globals.css` gives the
  `item-panel-resize` group the `short` duration (200 ms), compositor-only.

## Flow counts

The plan's daily flow counts (spec items.md "Flow counts"): how many cards of each type stood in each status at the
end of each UTC day, kept by triggers on `items` in the plan's own SQLite, read for a range by the flow charts (spec
plan-views.md "Flow charts"; their read route is [Flow read](#flow-read)).

### Pure core (`packages/items/src/flow-counts.ts`)

- `FLOW_DAYS_MAX` = 180, `FLOW_NO_STATUS` = `''`; `FlowCountRow = { day, type, status, cards }`; `FlowCounts = {
fromDay, days, countedFrom: number | null, byStatus: Map<status, number[]> }`.
- `flowDayOf(ms)`: `Math.floor(ms / DAY_MS)`, the numbering `plan-view-dates.ts` uses.
- `flowCountsOf(rows, fromDay, toDay, types?)`: the range clamped to its newest `FLOW_DAYS_MAX` days. Rows after
  `toDay` are ignored; each stored day's rows are summed per status over the card types in `types` (all when absent),
  `TRASH_STATUS` left out, a negative count read as 0. Day `i` reads its own stored day, else the last stored day before
  it (the newest stored day at or before `fromDay` seeds it). A status that is 0 on every day of the range is dropped.
  `countedFrom` is the index of the first stored day (0 when it is before the range), null with none by `toDay`.
  Linear in rows plus days times statuses.

### Storage (plan schema step V29, `plan-room/flow-counts-schema.ts`)

```sql
CREATE TABLE IF NOT EXISTS flow_counts (
  plan_id TEXT    NOT NULL,
  day     INTEGER NOT NULL,                -- flow day: whole UTC days since 1970
  type    TEXT    NOT NULL,                -- items.type
  status  TEXT    NOT NULL,                -- fields.status, '' for none (FLOW_NO_STATUS)
  cards   INTEGER NOT NULL,
  PRIMARY KEY (plan_id, day, type, status)
) WITHOUT ROWID;
```

- Today in SQL is `CAST(julianday('now') - 2440587.5 AS INTEGER)`, the same for a statement and every trigger it
  fires. A row's status is `COALESCE(json_extract(fields, '$.status'), '')`.
- The step seeds today's rows, `INSERT ... SELECT plan_id, today, type, status, COUNT(*) FROM items GROUP BY plan_id,
type, status`, only for a plan holding no row yet, so it runs again harmlessly.
- Three triggers, each first **carrying** the plan's newest stored day into today when it is before today (`INSERT
... SELECT ... WHERE day = MAX(day) AND day < today AND cards <> 0`: a zero is not carried), then applying its
  change with `INSERT ... ON CONFLICT (plan_id, day, type, status) DO UPDATE SET cards = cards + excluded.cards` (an
  upsert, as `item_repeats`' triggers use, never an `OR` conflict policy, which the firing statement's would override):
  - `flow_counts_insert` `AFTER INSERT ON items`: +1 for `NEW`.
  - `flow_counts_update` `AFTER UPDATE OF type, fields ON items WHEN NEW.type IS NOT OLD.type OR` the status differs:
    -1 for `OLD`, +1 for `NEW`. A rank, title, flag or archive edit does not fire it.
  - `flow_counts_delete` `AFTER DELETE ON items` (a delete for good, Empty Trash, a cascade): -1 for `OLD`.
- No foreign key: a plan's purge drops its whole database (`storage.deleteAll`), and a key to `plan` would make the
  delete trigger of a cascaded card fail the plan's own delete.
- `apps/api/src/db/flow-counts.ts`:
  - `readFlowCounts(env, projectId, fromDay, toDay)`: `SELECT day, type, status, cards ... WHERE plan_id = ?1 AND day
<= ?3 AND day >= COALESCE((SELECT MAX(day) ... WHERE day <= ?2), ?2) ORDER BY day`: the range's rows and its
    baseline day's, two seeks on the primary key.
  - `deleteOldFlowCounts(env, today)`: `DELETE ... WHERE day < (SELECT MAX(day) ... WHERE day <= today -
FLOW_DAYS_MAX)`, so the last day before the kept range stays as the baseline. Called by the daily upkeep
    (`plan-room-content.ts` `maintain`) after the history sweep; logs `[items] flow.retention` with the count.
- Copies, project files and offline records never read the table; a new plan's own inserts start its counts on the
  day it is made. Offline plans have no plan room and keep none.

### Flow read (part 2, `apps/api/src/routes/flow-route.ts`, `apps/api/src/db/flow-history.ts`)

`GET /projects/:id/flow?days=&types=[&tabId=]`, dispatched from `project-subresource-routes.ts`
(`handleFlowRoute`), answering `FlowResponse` (`packages/api-schema/src/flow.ts`):

```ts
type FlowResponse = {
  fromDay: number; // flow day of the range's first day
  toDay: number; // today, as a flow day
  counts: FlowCountRow[]; // readFlowCounts(fromDay, toDay), the asked types only
  cards: FlowCard[]; // each card that moved in the range, of the asked types, with its kept moves
};
// FlowCard = { id, type, createdAt, since, moves: FlowStep[] }; FlowStep = [at, from, to], oldest first. A tuple,
// grouped by card: a 2,000-card plan's 24,000 moves as { itemId, at, from, to } objects measured 1.9 MB, as tuples
// 1.06 MB (94 KB gzipped).
```

- Gate: `itemCaller(ctx, id, 'read')` (Editor, Participant, Viewer, an agent's token). A tab-scoped caller whose tab
  does not show every card (`scopeTakesNew` false) gets `403 flow_needs_every_card`; a Community post's link is
  never passed (`community` unset), so it is refused as any other non-reader. Only `GET` (else 405).
- Query (`flowQueryOf`): `days` absent is `FLOW_RANGE_DEFAULT`; otherwise digits only, 1 to `FLOW_DAYS_MAX`, else `400
flow_range`. `types` absent or empty is every type; otherwise comma-separated ids, at most `ITEM_TYPES_MAX`, else `400
flow_types`. Read with a split, never a regex.
- `toDay = flowDayOf(now)`, `fromDay = toDay - days + 1`, `kept = now - ITEM_HISTORY_MAX_AGE_MS`.
- `readFlowMoves(env, id, kept)` (`db/flow-history.ts`): one statement, `SELECT h.item_id, h.at, j.value ->>
'$.from', j.value ->> '$.to' FROM item_history h, json_each(h.changes) j WHERE h.plan_id = ? AND h.at >= ? AND
instr(h.changes, '"kind":"moved"') > 0 AND j.value ->> '$.kind' = 'moved' ORDER BY h.id, j.key`: the `instr`
  skips the JSON walk of every entry that holds no move. Never `by`, `tag` or a value.
- The cards that moved on or after `fromDay * DAY_MS`; `readFlowCards(env, id, ids, kept)`: `SELECT id, type,
created_at, (SELECT MIN(at) FROM item_history h WHERE h.plan_id = i.plan_id AND h.item_id = i.id AND h.at >= ?)
FROM items i WHERE plan_id = ? AND id IN (SELECT value FROM json_each(?))` (the ids as one JSON parameter). Cards
  outside `types` drop; each kept card takes its moves as `[at, from, to]` steps, in the moves' order.
- Logs `[items] flow.read { projectId, days, counts, cards, moves }`. Nothing is written.
- Cost (measured on node:sqlite, `flow-route.test.ts` holds the budget): a 2,000-card plan with 180 days of history
  (50,000 entries, 24,000 of them moves) and 12 count pairs a day answers the 180-day range in 135 to 150 ms of CPU,
  1.06 MB (94 KB gzipped); a full plan (`ITEMS_MAX`, 5,000 cards, 125,000 entries) in 296 ms, 2.46 MB, against the
  500 ms budget. The moves read is linear in the kept entries; the cards read one seek per moved card.
  `cycleTimesOf` over the same 2,000 cards takes 6 to 8 ms of CPU warm, 18 ms on the first call; over 5,000, 32 ms
  (`flow-metrics.test.ts`, a 100 ms budget).

### Parts still to build (Work Tracker 854)

- Part 3 (shipped): the three visualisations ([plan-views blueprint](plan-views.md#flow-charts)), drawn from
  `FlowResponse` through `flowCountsOf`, `cycleTimesOf` and `throughputOf`; the editor reads every type (no `types`).
- Part 4: the agents' doors and fold-back.

## Live: room op

`packages/api-schema/src/room-messages.ts` adds
`{ kind: 'items'; upserts: Item[]; removed: string[]; rev: number }`, a system kind (dropped from client sockets).
Sent by `relayItems(env, docId, op)` in `room-client.ts` through `/broadcast` with `ordered: true` after each
successful write. `room-scope.ts` hands a tab-scoped session the op with empty `upserts` and `removed`; its client
refetches.

Frame size (Work Tracker 986): a card holds up to `ITEM_FIELDS_BYTES` (64 KiB), so one write's op can run to many
MiB (200 full cards, about 12.5 MiB). Cloudflare's Durable Object limits page (read 2026-11-17,
developers.cloudflare.com/durable-objects/platform/limits) gives 32 MiB for a WebSocket message the object
**receives** and states no limit for one it sends, so the room keeps every frame it sends under
`ROOM_FRAME_MAX_BYTES` (1 MiB, `@liveplanner/api-schema` room-messages.ts), the safe size. The room's
`broadcastOrderedSystemOp` (`plan-room/plan-room-sockets.ts`) splits an `items` op with `splitItemsOp`
(`plan-room/items-op-split.ts`): its `upserts` in order, then its `removed`, packed greedily by UTF-8 JSON bytes
into parts whose op stays under `ROOM_FRAME_MAX_BYTES` less `ROOM_FRAME_ENVELOPE_BYTES` (1 KiB for the frame's
`kind`, `from`, `seq` and `epoch`). Each part carries the write's `rev`, is never empty, and takes its own `seq`
one after another, so the catch-up log replays the parts in order and a client applies them in order:
`mergeItemChanges` keeps the higher per-card `rev`, a part at the `rev` it already holds is no gap, and the removals
come last as in the whole op. An op that fits goes out whole, as before; a card larger than a part alone goes in a
part of its own. A reconnect's catch-up frame bundles the ops it missed: one that would pass `ROOM_FRAME_MAX_BYTES`
answers `resync: true` with no ops instead (`sendCatchup`, `plan-room-frames.ts`), and the client re-fetches.

Catch-up log cap (Work Tracker 1231): the room's in-memory catch-up log (`plan-room/op-log.ts`) is capped twice, at
256 ops (`OP_LOG_LIMIT`) and at 4 MiB (`OP_LOG_MAX_BYTES`, four times `ROOM_FRAME_MAX_BYTES`), dropping its oldest
ops first. An op's size is the length of the op frame's JSON text the room relays, measured from the one
serialisation the relay already makes (a floor on its UTF-8 bytes, so nothing is encoded twice). By count alone, a
burst of split parts (each up to 1 MiB) could hold about 256 MiB in the object's memory; the byte cap holds it to
4 MiB of JSON. A client whose `lastSeq` falls behind the trimmed log gets `resync: true` (`resolveCatchup`) and
re-fetches. The cap sends no extra client to a resync: a dropped op means the ops after it pass 4 MiB, so a catch-up
reaching it would already pass the 1 MiB frame and resync; the room keeps four frames' worth so a tab-scoped
session, whose catch-up holds only its own tab's ops, can still replay past other tabs' big writes. Presence on cards is a separate ephemeral op, `plan-presence` (`{ tabId, itemId | null, state }`), in
`PRESENCE_OP_KINDS`.

## Editor slice

- `apps/editor/lib/api/items.ts`: `fetchItems(scope)` and `writeItem(scope, write, by)` (one `ItemWrite`: create,
  patch, patches, move, moves (to `/items/moves`, in batches of `ITEM_BULK_MAX` like patches), vote, delete; a create of many goes to `/items/bulk` and a patch of many to
  `/items/patches`, each in batches of `ITEM_BULK_MAX`; a `whole` create, an import's, goes to `/items/import` in
  parts and lands all at once or not at all); each dispatches
  `isOfflineId(docId)` to `lib/offline/offline-items.ts`, which applies `applyItemWrite` to the record's store
  inside `serializeOfflineWrite`.
- `apps/editor/hooks/plan/usePlanItems.ts`: `{ store, items, status, self, write, receive, refetch }`. `self` is the
  person with the hashed id (`itemPersonId` of the editor's self id, the id the api resolves as owner).
  - Optimistic: a write applies `applyItemWrite` locally (creates carry client-made ids, `withCreateIds`), sends,
    then merges the answer. A failed write refetches the store and toasts "Couldn’t save the change to “Fix login”".
  - A read crossing a write never takes the written card away (a card added and opened at once would blink out,
    and its panel close with its address): the writes still on their way are laid back over the copy read, as the
    waiting ones are, and a copy older than an answer or room op that landed while it was asked for (its `rev`
    below `serverRevRef`, which moved during the read) is dropped and read again (`items.refetch.stale`).
  - A big change draws as a transition (plan-board.md "A big board's first draw"): a load, an own create, an answer
    or a room op touching `BIG_ITEMS_CHANGE` (200) items or more sets the store inside `startTransition`
    (`bigStoreChange`), so React builds the board between frames rather than in the change's task; `storeRef` moves
    at once as before, so a write that follows reads the new store. A smaller change sets it at once.
  - Room op `items`: `mergeItemChanges` keeps the higher `rev` per item; an item back at the rev it holds and alike
    field for field keeps its object, and a fold that changes no item keeps the store itself (plan-board.md "A drag
    stays smooth": the answer to a drop redraws nothing); `removed` deletes; a rev past
    `serverRevRef + 1`, or an op with no items (a tab-scoped session), refetches (`ITEM_REFETCH_DEBOUNCE_MS`). Room
    resync and reconnect (`onRoomJoined`) refetch.
- `apps/editor/hooks/plan/usePlanSlice.ts` composes the board actions into `PlanContext`; `usePlanPresence` sends
  and hears `plan-presence`.
- Offline record: `OfflineProjectRecord.items?`, `itemsRev?`, `itemsNextKey?`.
- Sync to cloud sends `storeAsCreates(items)` (column order kept, votes carried); Take offline fetches the store
  first and aborts without it; Duplicate copies it (cloud: the create body; offline: the new record); the Drive
  mirror's `ProjectEnvelope.project.items` (optional, so the file stays version 1).
- Tab JSON export: `tabToJsonText(tab, plan?)` (`@liveplanner/project`, `export-tab-text.ts`) adds
  `ExportedTabEnvelope.items` from `tabExportItems(tab, items)` (`export-tab-plan.ts`: `itemIdsShownOnTab`, the Trash
  dropped, `votes` and `comments` stripped from `fields`, key order) and `itemTypes` (the stored catalogue, only with
  items). `TabPlanData = { items, types, catalogue }` is what every text export takes; the Export dialog builds it
  from `usePlan()` once per item or type change and memoises the open format's text.
- Tab JSON import: `parseImportedTab` reads `items` through `isItemLike` (shared with `parseProjectEnvelope`) and
  `itemTypes` through `readItemTypeCatalogue`, as `ImportResult.plan`. `useTabImport` lands the tab, then calls
  `importPlanItems` (`hooks/plan/usePlanTabImport.ts`): `planTabItemsImport(incoming, catalogue, existing, types)`
  (`@liveplanner/items`, `tab-import.ts`) returns the file's types its fresh items use and the project lacks, the
  fresh items as `storeAsCreates` without `key`, and the skipped count; `itemTypes.addTypes(types)` then one undoable
  `write({ kind: 'create', creates })`. A refused write returns `failed: creates.length`, reported as the `Plan Cards`
  failure line (`planCardsFailure`) on the import's report. Logged as `[plan-tab-import]`.
- Markdown export: `tabPlanMarkdown(tab, plan)` appends `## Plan Boards` (`### title`, `#### Column · count`,
  `- #key Title (Type)` per card, `_No cards._` for an empty column) and `## Plan Cards`, shapes in y then x order.
- Board layout: `planBoardLayout(el, items, types)` (`plan-board-layout.ts`) places the columns and the cards that
  fit; `svgPlanBoard` reads it.

## Undo

`useProjectHistory` keeps two counters beside its snapshots: `depth` (steps behind the present, uncapped) and
`branch` (raised by every new step, which clears redo). `useItemUndo` wraps the history's undo and redo with a
journal (`hooks/plan/item-undo-journal.ts`, pure): each item step records the depth it was made at; undo runs the
item step when the depth still matches (no canvas step since), else the canvas's; redo mirrors it by the redo
side's length and branch. An item step's closures send the inverse writes (`inverseItemWrites`: the old values of
the touched keys, the old status and neighbour, a delete for a create, a restoring create for a delete, one `patches` of each item's inverse for a `patches`, and for a `moves` one `moves` putting each card back before the card it sat before (`inverseMoves`: the cards restored from the last in each column to the first, so each one's old neighbour is back in place first; a card that had no status then loses it in one `patches`)), and redo
replays the write with the keys the first write was given. Votes push nothing.

## Repeats

Derived from [Items](../items.md) "Repeating cards".

### Pure core (`packages/items/src/repeat.ts`, `repeat-dates.ts`, `repeat-copy.ts`)

```ts
type RepeatEvery = 'day' | 'weekday' | 'week' | 'month';
interface RepeatRule {
  every: RepeatEvery;
  days?: number[]; // week only: 0 (Sunday) to 6, ascending, unique, 1 to 7 of them
  date?: number; // month only: 1 to 31; past a month's end, its last day
  until?: string; // YYYY-MM-DD, on or after `from`; the last day a copy may be made for
  status?: string; // the chosen column; absent: the type's starting state
  from: string; // YYYY-MM-DD in timeZone: the day it was saved
  timeZone: string; // IANA, at most 64 characters (isRuleTimeZone, on date-time-fields.ts isTimeZone)
}
```

- `REPEAT_FIELD = 'repeat'`; `readRepeatRule(v)` normalises a rule or answers undefined (validateFields refuses it
  `field_value_invalid`); `itemRepeat(item)`; `hasRepeat(item)` (a key test, for card faces: no parse per render);
  `repeatChanged(before, after)` (the api's Editor gate).
- Days are `YYYY-MM-DD` strings; day arithmetic is on UTC day numbers (`dayNumber`, `dayOf`), so a day's weekday
  never depends on a time zone. `occursOn(rule, day)`; `nextOccurrence(rule, after)`: the first due day strictly
  after `after`, null past `until` or past `REPEAT_SEARCH_DAYS`; `latestOccurrence(rule, after, through)`: the last
  due day in (`after`, `through`], null when none; `previousOccurrence(rule, day)`: the last due day on or before.
- Time zones (`repeat-dates.ts`): `localDay(ms, tz)` reads the day with one cached `Intl.DateTimeFormat` per zone
  (`REPEAT_ZONE_CACHE_MAX`, oldest dropped); `dayStart(day, tz)` is the first instant of that day there: UTC
  midnight less the zone's offset, worked out twice (the offset at the guess can differ across a change), then
  stepped an hour at a time (at most 3) while the instant still reads the day before (a skipped midnight).
- `repeatSchedule(rule, settled, now)` answers `{ make: day | null, next: day | null, nextAt: ms | null }`: `make` is
  `latestOccurrence(rule, settled, today)` (one, however many were missed), `next` the first due day after
  `max(settled, make, today)`, `nextAt` its `dayStart`. `settledFloor(rule, settled, now)` is
  `max(settled ?? '', from, yesterday)`: what a first look, an edit or a restore starts from.
- `repeatCopy(source, rule, day, types)` (`repeat-copy.ts`) answers the copy's `{ type, fields }`: the source's
  fields less `repeat`, `status`, `statusSince`, `trashedFrom`, `archived`, `flagged`, `example`, `votes`,
  `comments`, the linked-card fields (`unlinkedFields`), every custom Votes and Time Spent field, with each
  checklist row `done: false` and `start` and `due` moved by `day - previousOccurrence(rule, from)` days.
  `repeatCopyId(sourceId, day)`: `r` and 23 base-36 characters of the SHA-256 of `${sourceId}/${day}` (the sync
  fallback digest), inside `ITEM_ID_PATTERN`. `REPEAT_PERSON`: `{ id: 'repeat', name: 'Repeat', color: '#64748b' }`.
- `repeatWords(rule)`: "every day", "every weekday", "every week on Mon and Thu", "every month on the 31st", then
  ", until 31 Dec 2026" (day, short month words and year; never a locale's numeric order). `repeatNext(rule, now)`:
  the next due day after today, for the panel.

### Storage (plan schema step V12, `plan-room/card-repeats-schema.ts`)

```sql
CREATE TABLE IF NOT EXISTS item_repeats (
  item_id   TEXT    PRIMARY KEY,
  last_made TEXT    NULL,     -- the last due day settled: a copy made for it, or the floor a look started from
  next_at   INTEGER NULL,     -- when the next copy is due (ms); NULL: none (ended, or the source is trashed)
  dirty     INTEGER NOT NULL DEFAULT 1  -- the rule or the state changed: work next_at out again
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS item_repeats_due ON item_repeats (dirty, next_at);
```

- Triggers keep it, so no write path (a patch, many patches, a create, a bulk create, a copy, an import, the
  migration door, an undo) can forget it: `item_repeats_insert` (AFTER INSERT ON items WHEN the row's `$.repeat` is
  not null) upserts the row dirty, keeping `last_made`; `item_repeats_update` (AFTER UPDATE OF fields WHEN
  `$.repeat` or `$.status` changed and either side has a repeat) does the same; `item_repeats_delete` (AFTER DELETE)
  drops the row. A card without a repeat costs each write the triggers' `json_extract` reads and nothing else.

### The room (`plan-room/card-repeats.ts` `RepeatSchedule`, wired into `plan-room.ts`)

- `at`: the next wake the schedule asks for (null: none), restored on construction from `SELECT MIN(next_at) ...
WHERE dirty = 0` and the presence of a dirty row (then now). `noteWrite()` (after every content write) asks
  `SELECT 1 FROM item_repeats WHERE dirty = 1 LIMIT 1` and, when one is, sets `at` to now and arms the alarm.
  `armAlarm` includes `at`.
- `run(now)` (the alarm, when `at <= now`), bounded to `REPEAT_COPIES_PER_WAKE` rows of each kind:
  1. Dirty rows: read the card; none or no rule: the row goes; trashed: `next_at` NULL, clean (parked until a change
     dirties it); else `last_made = settledFloor(...)`, `next_at` from `repeatSchedule`, clean.
  2. Due rows (`dirty = 0 AND next_at <= now`, oldest first): read the card; gone, no rule or trashed: as above.
     `repeatSchedule` gives `make`; none (an early wake): `next_at` again. Else the copy is made in one batch: the
     store's rev and next key raised, the copy inserted (id `repeatCopyId`, key the next free, rank the end of its
     column, `REPEAT_PERSON` as maker), and `UPDATE item_repeats SET last_made = ?, next_at = ? WHERE item_id = ?`.
     A primary-key collision (the copy is already there) settles the day without a copy. A full store
     (`ITEMS_MAX`) settles the day without a copy and logs `[repeats] items_full`.
  3. Each copy is relayed as an ordered `items` op and appended to history tagged `repeat`.
  4. `at`: now + `REPEAT_MORE_MS` while rows of either kind remain past the bound, else the earliest `next_at`.
- A purge drops the table with the rest of the storage (`deleteAll`).

### Api gate

- `writeItem`, `/items/patches` and a create refuse a write whose `repeat` differs from the stored one (a create:
  any `repeat`) unless the caller is an Editor (`isItemEditor`; 403). Bulk creates are an Editor's already.

### Editor

- `useItemRepeat` (`ItemRepeatLine.tsx`) hands `ItemPanel` three parts: the menu's `repeat` prop for `ItemPanelMenu`
  (`{ repeating, onRepeat, onStopRepeat }`, null unless the person is an Editor, `canRetire`, on a plan in an account,
  `useIsOfflineProject`), the Details line and the open dialog. `ItemPanelMenu` shows **Repeat**, or **Edit Repeat**
  and **Stop Repeating**, from it.
- `RepeatDialog.tsx` (`PlanModal`): Every as a segmented radio group, the week's days as seven toggle buttons
  (`aria-pressed`, Monday first, at least one kept on), the month's date as a select (1st to 31st, with a note past
  the 28th), Ends (Never, or On a date with `DateInput`, seeded 30 days out; a day before today is refused in words),
  Lands In (a select of Starting State and the tab's columns, keeping a column the rule names that no board shows).
  Its choices live in `repeat-draft.ts`; saving writes `repeat` stamped with the day the dialog opened (`from`) and
  `timeZone` from `Intl.DateTimeFormat().resolvedOptions()`.
- `ItemRepeatLine`: the repeat glyph, "Repeats" and `repeatRuleWords`, "Next" and `dayWords` (the year only when it
  is not this one), "Ended" past its end, and for an Editor Edit and Stop as small text buttons; offline it reads
  "Repeats only in plans saved to your account". Above the meta line in Details (the aside, and the phone's Details
  tab).
- `PlanCardFace`: `RepeatMark` (plan-card-parts.tsx) beside the flag at every size, from `hasRepeat`.
- Telemetry: `Plan · Toggled · RepeatOn` on a save, `RepeatOff` on a stop.

### Agents

- `planListing` lists `repeat: { rule, next, timeZone }` (words, the next day, the zone) beside `fields`, and drops the
  raw `repeat` from `fields`. change_items refuses a field named Repeat (`resolveFields`, `value_invalid`,
  `REPEAT_REFUSAL`, saying where an Editor sets one) unless the card's type has a custom field of that name; the
  api still checks and gates a `repeat` any caller writes.

## Errors and edge cases

| Case                                            | Handling                                                                                                                                                                    |
| ----------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Unknown type                                    | Kept; drawn with the fallback type (grey, generic glyph)                                                                                                                    |
| Card points at a missing item                   | "Item not found" face                                                                                                                                                       |
| Move relative to a neighbour that was deleted   | Falls back to the column end                                                                                                                                                |
| Undo patch after someone else changed the field | Writes the old value anyway (last write wins), as canvas undo                                                                                                               |
| Create at the cap                               | `413 items_full`; toast "This plan already holds 5,000 cards, the most it can"                                                                                              |
| A write past the plan fields budget             | `413 plan_full`; toast "This plan's cards are full: they hold 16 MB together, the most a plan can. Shorten long descriptions, empty or delete cards, or start another plan" |
| A field value past its limit (api)              | `400 field_value_invalid` with `field` and `limit`; toast names the field as the card shows it ("Solution is 12,412 characters; the most is 10,000.")                       |
| Comment on a full thread                        | `413 comments_full`; toast "This card holds the most comments it can"                                                                                                       |
| Delete a comment already gone                   | `404 comment_not_found`; the store refetches                                                                                                                                |
| Resolve a resolved thread                       | 204, nothing written or relayed                                                                                                                                             |
| Room copy lands after our answer                | Our own comments keep their author id (`keepOwnCommentAuthors`)                                                                                                             |
| A type stops offering comments                  | The thread stays stored, unshown (like votes)                                                                                                                               |
| Room op arrives before the GET answer           | Kept; GET merges by higher rev                                                                                                                                              |
| Offline record without `items`                  | Empty store                                                                                                                                                                 |

## Security and trust

- Every write passes the project gate; tab-scoped links are confined by `itemIdsShownOnTab`.
- Items never change from a client socket; `items` is a system op.
- Field values are validated and bounded; text is drawn as text, never HTML.
- Vote budget is a facilitation aid enforced in the editor only (stated, not a trust boundary).
- People on items (authors, voters) are keyed by `itemPersonId`, a one-way hash: a guest's owner id is their
  credential and never reaches an item.
- An AI assistant Assignee names its tool by the token's name and its person by that hash: no token id, secret or
  expiry is ever stored on a card. Anyone who may edit a card may hand it to any well-formed assistant, as they may
  assign any person; that gives the assistant nothing it can reach, since a token only reads plans its own account
  can open. Community copies and reads drop it with every person (`community-redact.ts` `PEOPLE_FIELDS`).
- Hide writing hides faces only; the api returns full items to anyone who may read.
- History entries keep their author as an `ItemPerson` (a hashed id); the read answers only name and colour, and
  `mine` to the author ([History](#history)). Nobody writes history through the api: only the plan's own item writes.
- Comment author ids are owner ids (a guest's credential): they reach only their author (`itemForViewer`), never
  the room (`itemForRoom`), and a restore cannot claim someone else's (`readRestoredThread`). Author name and
  colour are stamped server-side from the caller.

## Performance and limits

- **The cap** (`ITEMS_MAX`, 5,000; raised from 2,000 by the owner 2026-11-15, Work Tracker 672): storage is not the
  limit (a plan's Durable Object SQLite holds about 10 GB; 5,000 × 64 KB is 320 MB, about 3%), the editor is: it loads
  every card in one GET and keeps them all in memory, and boards, dashboards, Gantt and the plan views work over the
  whole set. Windowed loading and server-side projections are the next step past 5,000 and stay out of scope.
- **A card's 64 KB** (`ITEM_FIELDS_BYTES`, raised from 16 KB by the owner 2026-11-15, Work Tracker 944, so a custom
  Long Text holds 10,000 characters). The per-item cap bounds the row; SQLite's 2 MB row limit is never reached. A
  plan's cards together are bounded by the count (`items_full`, 413) and by the plan fields budget below. Measured GET
  `/items` at 5,000 cards on node:sqlite (CPU time, answer size, live heap the answer raised), one-off with the
  first-load test's cards plus each case's fields:
  - typical (the first-load card): 66 ms, 3.4 MB (0.67 KB a card), 17 MB heap;
  - a 2,000-character Long Text on every card: 62 ms, 13.5 MB (2.6 KB a card), 45 MB;
  - the old worst case, every card at 16 KB: 355 ms, 80 MB, 317 MB;
  - every card with a formatted 9,000-character Long Text beside a full formatted description: 845 to 1,008 ms,
    209.5 MB (41 KB a card), 823 to 887 MB;
  - every card at 64 KB: 1,313 ms, 340.5 MB, 1,412 MB.
    A Worker or Durable Object has 128 MB, so one GET of a plan answering past about 30 MB fails, as it already did at
    the old worst case (80 MB). At 64 KB a card that is reached by about 470 such cards (1,900 at 16 KB); a plan of
    ordinary cards with long Long Texts (a 2,000-character one on every card) stays at 13.5 MB. Agents read a plan in
    pages (`list_items`, about 200,000 characters a page).
- **The plan fields budget** (`PLAN_FIELDS_BYTES`, 16 MiB, Work Tracker 944): the sum of every card's stored fields
  JSON, so no plan can grow to a GET it cannot answer. Chosen from the measurements above: the live heap a GET raises
  is 3.3 to 5 times its answer (17 MB for 3.4 MB, 45 MB for 13.5 MB, 317 MB for 80 MB), and the answer is the stored
  fields plus about 0.2 KB a card of id, key, rank, people and dates (about 1 MB at 5,000 cards). Measured with a plan
  filled to 16 MiB in the shape that answers most for its bytes (5,000 cards sharing it): GET answers 17.1 MB in 78 to
  83 ms of CPU and raises 72 MB of heap (`item-plan-budget.test.ts`, GC exposed, two runs), inside the 128 MB with
  room for the object's own work; at 24 MiB it answers 25.1 MB and raises 103.5 MB, too close to the edge to allow. And
  16 MiB sits above every ordinary plan: 2.1 MB of fields typical at 5,000 cards, 12.2 MB with a 2,000-character Long
  Text on every card.
  - Kept on the store's head: `plan.items_bytes`, the running total, kept by three triggers on `items` (schema step
    V31, `plan-room/items-bytes-schema.ts`), so every write path keeps it without knowing: the api's creates, patches,
    moves, tallies and time writes, an import, a form response, an automation, a repeat's copy, a copy, the migration
    door, Anonymise, Empty Trash and a plan's delete. The step seeds the total from the cards as they stand. Bytes are
    `length(CAST(fields AS BLOB))`, the stored JSON's UTF-8 bytes, as `fieldsByteSize` counts them.
  - Checked where cards grow: `buildCreates` (a create, many creates, an import's landing, a form response),
    `writeItem` (one card's patch or time write), `writeItemsWithRetry` (many patches), an automation's Set Field and
    Create Card, and a repeat's copy. Each sums its growth (new bytes less old, by `fieldsByteSize`) and refuses
    `413 plan_full` only when the growth is above 0 and the head's total plus it passes the budget, so a plan already
    past it (none can be made past it now, but one could have been before) still loads, and an edit that shrinks it,
    a delete or a move between columns always lands. A change of column is not counted (`fieldsGrowth` takes the
    status and status-since as they were): a status is a short name, so it cannot grow a plan towards a failing read.
    Moves (`/items/moves`, `/items/:id/move`), many patches, tallies and time writes all pass through the same check,
    so a move that also sets a field, or a vote, is counted. Copies, the migration door and Anonymise are not refused:
    they carry cards that already fit, and the triggers count them. An automation refused records "The plan's cards
    hold as much as they may" on its run; a repeat settles its day without a copy and logs `[repeats] plan_full`.
  - Two writes racing past the check could overshoot it by at most one request (8 MB). The handler runs inside the
    plan's Durable Object and does no outside I/O between the check and its write, so in practice they cannot; even
    so, that worst case (24 MiB) measures 25.1 MB and 103.5 MB of heap, still under 128 MB.
  - Cost: the triggers add one primary-key `UPDATE plan` per card row written, lost in the noise of the writes
    themselves (`items-bytes-schema.test.ts`, the quicker of two runs each, full schema): 5,000 cards made in one
    transaction 631 ms without and 634 ms with; all 5,000 edited in one statement 32.8 ms and 34.7 ms; 200 single
    edits 64.3 ms and 66.2 ms (0.01 ms a write). The check reads the head's total
    only when a write grows the plan (one primary-key read), and measures the old and new fields it already holds.
- **The 413s at the cap**: `items_full` still counts cards, not bytes; a request still holds at most 8 MB
  (`MAX_BODY_BYTES`), and every many-card write is cut under it by size as well as by `ITEM_BULK_MAX`: creates and
  imports by `createBatches` (`ITEM_WRITE_BYTES`, 6 MB), and now the editor's many-card patches, moves and tallies too
  (`postInChunks`, 200 full 64 KB changes would be 13 MB). An import still holds at most `ITEM_IMPORT_JSON_MAX` (26 MB).
  A write's validation is linear in its fields: a card with every built-in at its limit beside a formatted 9,000-character
  Long Text is 53,268 bytes, and validating and measuring it takes 0.15 ms of CPU (`fields.test.ts`, 200 writes in 30 ms,
  budget 200 ms).
- **Measured at 5,000 cards** (M-series Mac, CPU time; every budget below holds with room, and each test reads
  `ITEMS_MAX`, so a change to the cap re-measures them):
  - First load: GET /items answers in 44 ms of CPU on node:sqlite, 3.4 MB (0.68 KB a card of a 260-character
    description, labels, a person and a date; `item-routes.test.ts` "a full plan's first load", budgets 500 ms and
    0.8 KB a card). In the editor, reading that answer, folding it into the store and projecting a Kanban board with
    lanes takes 35 ms, and a re-projection after a change 6 ms (`full-plan-load.perf.test.ts`, budgets 400 ms and
    100 ms). A board's first draw builds only the runs near the view: 411 ms in jsdom
    (`PlanBoardView.mount.perf.test.tsx`, budget 1,000 ms).
  - Label usage 12 ms (`label-usage.test.ts`, 250 ms). Card search 4.9 ms a keystroke (`search-plan.test.ts`,
    16 ms). Plan views (Gantt, calendar, status mix, breakdown, priority matrix) 48 ms over the whole store
    (`plan-views-budget.test.ts`, 250 ms).
  - Bulk changes: one request per `ITEM_BULK_MAX` cards, so a type of 5,000 cards is 25 requests; 200 moves over a
    full store 76 ms (`group-moves.test.ts`). A built-in's retype over the plan 6 ms (`field-retype.perf.test.ts`);
    an Edit Field over every card 4.8 ms (`field-kind-change.test.ts`).
  - Imports: a full plan of cards with ten comments each lands in one batch in about 1.0 to 1.2 s of CPU
    (`item-import-route.test.ts`, budget 2.5 s, was 1.5 s); an import at `ITEM_IMPORT_JSON_MAX` peaks at 61.5 MB of
    live heap against the 64 MB budget (57 MB at 2,000). A tracker file at the caps is read and planned in 520 ms
    (Trello) and 220 ms (Jira CSV) (`tracker-import.perf.test.ts`).
  - Dashboards: the fullest Dashboard image (48 charts and metrics) 120 ms (`thumbnail-dashboard.perf.test.ts`); 48
    Gantts in swimlanes 118 ms with one Gantt model per settings (`keptGanttModel`; 310 ms with a model a picture,
    past its 300 ms budget, so it is kept per cards and settings in this change) (`plan-view-art.perf.test.ts`); ten
    field widgets 15 ms (`field-widget-stats.perf.test.ts`); the flow chart's read 296 ms, 2.46 MB
    (`flow-route.test.ts`, 500 ms); the three flow charts drawn 230 to 300 ms in jsdom, a dot a card on Cycle Time
    (`FlowViews.test.tsx`, budget 600 ms, was 250 ms at 2,000).
  - Board redraws in jsdom, laid out as a browser lays them out (Work Tracker 987, 988: `test/board-layout.ts` stands
    in for the layout jsdom lacks, so a busy board draws the runs near the view and a placeholder for each far run, as
    the mount test does, instead of every card a change shows): a Tab Style pick that changes no card 5 to 13 ms, a
    theme that redraws the 355 near cards 210 to 340 ms (`PlanBoardView.busy.perf.test.tsx`, budgets 250 ms and
    1,500 ms, was 6,000; near faces under 600 of the 5,000); a remote filter change that redraws 66 to 78 near cards
    110 to 270 ms (`PlanBoardView.filter.perf.test.tsx`, budget 1,000 ms, was 3,000; near faces under 400 and above 0,
    so a stand-in that drew nothing fails). Before, with every card drawn: a theme 2.0 to 2.5 s (4.2 s inside the loaded
    full suite) and a filter change 1.6 to 2.1 s for 1,667 faces, each busy test 5.7 to 9.5 s of wall time (61 s under
    coverage); after, each takes 0.5 to 1.0 s (1.6 s under coverage, the longest). The projection and widget counts
    stay asserted, and `draws a busy board in runs, a quiet one without` keeps the unstubbed jsdom path.
  - Automations on a full plan: a wake of 25 triggers past 50 writing branch rules 2.2 s (budget 3 s), a blocker of
    the whole plan 2.0 s (4 s), 50 time rules due at once 0.5 s (1.5 s) (`automations.perf.test.ts`).
- Projection is O(n log n) per board render, memoised on `(setup, items map identity)`.
- Changing many cards at once (`patches`) is one request per `ITEM_BULK_MAX` cards and one batch, never a
  request per card; a type with 5,000 cards is 25 requests.
- A bulk create or a seed of n cards is one store read and one insert batch per `ITEM_BULK_MAX` cards, and ranks
  them in O(n log n): measured 2,000 creates at 5.3 ms CPU against 73 ms with a sort per create
  (`store-growth.test.ts` holds the growth ratio).
- Ranks stay short at an open end: 5,000 appends or prepends (`ITEMS_MAX`) end at 8 digits (halving the gap reached
  334 and 401 digits at 2,000, past `isValidRank`'s 64).
- Room op carries only the changed items. A card with a long thread (up to `ITEM_COMMENTS_BYTES`, 128 KB) sends
  its whole thread with every write to it: typical threads are a few KB; the cap bounds the worst case.
- Room op at 64 KB a card (Work Tracker 944): one request of 200 patches to full cards relays every whole card, a
  12.5 MiB frame (measured: serialised once in 44 ms of CPU, then sent to each socket). The editor's own many-card
  writes are cut by size (`postInChunks`, 6 MB), so its frames stay under about 6 MB; an api client sending 200 small
  patches to full cards reaches the 12.5 MiB. Whether the platform's WebSocket message limit takes a frame that size
  was not measured here (no deployed room to try it on; the local runtime is not the limit). If a send throws,
  `broadcast` catches it and drops that socket's frame alone: the client sees a revision gap on the next op and
  reads the store again (`items.refetch.gap`), so a card is late, never lost. Splitting the relay by size is the fix
  if a frame that size is refused.

- History: a card write adds one batch to its request, of one row insert (one table row and one index entry, about
  0.2 KB) and one bounded delete per card it changed; measured in `apps/api/src/db/item-history.test.ts` (rows
  written and time per append, held to a budget). A card at the cap answers `ITEM_HISTORY_MAX` entries before grouping,
  measured there at its worst case. Storage is bounded at `ITEMS_MAX` x `ITEM_HISTORY_MAX` rows, in practice far
  fewer (the age limit, and most cards change a few times).
- Repeats: a plan with no repeating card does no repeat work: no alarm, and per write the triggers' `json_extract`
  reads plus one indexed `LIMIT 1` probe of an empty table (measured in `card-repeats.test.ts`). A wake handles at
  most `REPEAT_COPIES_PER_WAKE` rows of each kind; the store is listed once per wake, not per copy.
- Flow counts: a write that changes no status or type pays the update trigger's two `json_extract` reads; one that
  does pays one primary-key seek (the carry's `MAX(day)`) and one or two upserts. Measured on node:sqlite with every
  schema step and the other `items` triggers (`db/flow-counts.test.ts` holds the budgets): 2,000 cards made in one
  transaction 12.4 ms without the triggers and 23 ms with them; all 2,000 moved in one statement 5.1 ms and 14.5 ms;
  one move 0.066 ms and 0.074 ms. At 5,000 cards (`ITEMS_MAX`): made 37 ms and 56 ms, moved 12 ms and 38 ms. Storage is a row per type and status a day holds, only on a day with a change:
  a real plan's dozen or two pairs over 181 days is about 4,000 rows; the bound is `ITEMS_MAX` non-zero pairs a day.
  `flowCountsOf` over that bound measures 51 ms at 2,000 cards (360,000 rows) and 190 ms at 5,000 (905,000 rows), over
  a real plan's 4,300 rows 0.4 ms (`flow-counts.test.ts` holds a 500 ms budget at the bound).

## Observability

Log fingerprints (console, `[items]`): `items.write.retry`, `items.write.busy`, `items.rejected <error>`,
`items.refetch.gap`, `items.refetch.stale`, `items.offline.write`, `items.offline.rejected`, `items.offline.comment`, `items.comment.failed` (editor), `items.write.partial` (api),
`comment added`, `comment deleted`, `comments resolved|reopened|unchanged`, `comments.full` (api), `history.read`,
`history.append.failed`, `history.retention`, `flow.retention`, `flow.read` (api), `items.history.failed` (editor), `[repeats] made`,
`[repeats] settled` (a copy already there), `[repeats] items_full`, `[repeats] plan_full`, `[repeats] failed` (api). Api logs never
include `fields` or comment text.

## Testing

| Rule                                                                | Test                                                                                                                                                                                                                                                                                                                                                      |
| ------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Validation per kind, every rejection                                | `packages/items/src/fields.test.ts`                                                                                                                                                                                                                                                                                                                       |
| A refusal's field and limit, worded, every door                     | `packages/items/src/field-limits.test.ts`, `fields.test.ts`, `write-checks.test.ts`, `plan-names.test.ts`, `apps/api/src/routes/item-field-refusals.test.ts`, `agent-verbs/src/plan/field-refusals.test.ts`                                                                                                                                               |
| Long Text formatting: key, limit, stale runs                        | `packages/items/src/rich-text-field.test.ts`, `apps/editor/components/plan/ParagraphField.test.tsx`, `apps/editor/components/plan/ItemFieldEditor.longtext.test.tsx`                                                                                                                                                                                      |
| Label usage, spelling, matching, a full plan                        | `packages/items/src/label-usage.test.ts`, `apps/editor/components/plan/LabelsEditor.test.tsx`                                                                                                                                                                                                                                                             |
| Rank always between, stable under repeats                           | `rank.test.ts` (property: 1,000 random inserts; 2,000 appends and prepends stay at most 8 digits)                                                                                                                                                                                                                                                         |
| Bulk create grows linearly, keeps column order                      | `packages/items/src/store-growth.test.ts`; no per-card key query: `apps/api/src/routes/item-routes.test.ts`                                                                                                                                                                                                                                               |
| Write checks shared with offline                                    | `packages/items/src/write-checks.test.ts`, `apps/editor/lib/offline/offline-items.test.ts`                                                                                                                                                                                                                                                                |
| Partial many-item write: answer, client, undo                       | `apps/api/src/routes/item-routes.test.ts`, `apps/editor/lib/api/items-patches.test.ts`, `apps/editor/hooks/plan/usePlanItems.undo.test.ts`                                                                                                                                                                                                                |
| Archive drag-off is one move                                        | `apps/editor/hooks/plan/usePlanBoardDrop.restore.test.ts`, `apps/api/src/routes/item-routes.test.ts`                                                                                                                                                                                                                                                      |
| apply functions                                                     | `apply.test.ts`                                                                                                                                                                                                                                                                                                                                           |
| Projection: columns, lanes, unplaced, quick                         | `board.test.ts`                                                                                                                                                                                                                                                                                                                                           |
| Tab-scoped set                                                      | `board.test.ts` (`itemIdsShownOnTab`)                                                                                                                                                                                                                                                                                                                     |
| Routes: gates, rejections, keys, cascade, copy                      | `apps/api/src/routes/item-routes.test.ts`                                                                                                                                                                                                                                                                                                                 |
| Room op redacted for a tab-scoped session                           | `apps/api/src/room-scope.test.ts`                                                                                                                                                                                                                                                                                                                         |
| Store transitions, inverses, sync order                             | `packages/items/src/store.test.ts`                                                                                                                                                                                                                                                                                                                        |
| Undo interleaving                                                   | `apps/editor/hooks/plan/item-undo-journal.test.ts`                                                                                                                                                                                                                                                                                                        |
| Agent verbs and tools                                               | `agent-verbs/src/verbs/item.test.ts`, `agent-verbs/src/verbs/thread.test.ts`, `agent-verbs/src/plan/card-threads.test.ts`, `apps/mcp/src/output-schema.test.ts`                                                                                                                                                                                           |
| Offline store                                                       | `apps/editor/lib/offline/offline-items.test.ts`                                                                                                                                                                                                                                                                                                           |
| Comments field: read-only, budget, restore                          | `packages/items/src/comments-field.test.ts`                                                                                                                                                                                                                                                                                                               |
| Thread ops, titles, redaction, restore, legacy                      | `packages/project/src/card-threads.test.ts`, `apps/api/src/plan-room/card-thread-schema.test.ts`                                                                                                                                                                                                                                                          |
| Thread routes: roles, agents, cross-plan, AI                        | `apps/api/src/routes/card-thread-routes.test.ts`                                                                                                                                                                                                                                                                                                          |
| Editor thread writes, room merge, refusals                          | `apps/editor/hooks/plan/useCardThreads.test.ts`, `apps/editor/lib/api/card-threads.test.ts`, `apps/editor/lib/offline/offline-threads.test.ts`                                                                                                                                                                                                            |
| Panel threads, Add to Card, shared chip, words                      | `apps/editor/components/plan/threads/*.test.tsx`, `apps/editor/components/plan/threads/thread-words.test.ts`                                                                                                                                                                                                                                              |
| History: changes, values, grouping, redaction                       | `packages/items/src/item-history.test.ts`                                                                                                                                                                                                                                                                                                                 |
| History: storage, bounds, cascade, no D1                            | `apps/api/src/db/item-history.test.ts`, `apps/api/src/plan-room/plan-schema.test.ts`                                                                                                                                                                                                                                                                      |
| History: writes tagged, roles, scope, redacted                      | `apps/api/src/routes/item-history-route.test.ts`                                                                                                                                                                                                                                                                                                          |
| Flow counts: carry, Trash, types, range, bound                      | `packages/items/src/flow-counts.test.ts`                                                                                                                                                                                                                                                                                                                  |
| Flow counts: triggers, seed, read, trim, a full plan                | `apps/api/src/db/flow-counts.test.ts` (step seed and rerun included)                                                                                                                                                                                                                                                                                      |
| Flow metrics: finish, start, percentiles, periods                   | `packages/items/src/flow-metrics.test.ts`                                                                                                                                                                                                                                                                                                                 |
| Plan fields budget: triggers, seed, refusals, GET                   | `apps/api/src/plan-room/items-bytes-schema.test.ts` (every write kind keeps the total, the seed, cost), `apps/api/src/routes/item-plan-budget.test.ts` (each door refuses `plan_full`, shrinking lands past it, a plan filled to the budget still answers GET under its heap)                                                                             |
| Flow read: query, roles, tab scope, types, 2,000                    | `apps/api/src/routes/flow-route.test.ts`                                                                                                                                                                                                                                                                                                                  |
| History: Activity tab, timeline, words, offline                     | `apps/editor/components/plan/threads/CardActivity.test.tsx`, `apps/editor/components/plan/threads/activity-words.test.ts`, `apps/editor/components/plan/threads/activity-ai-words.test.ts`                                                                                                                                                                |
| Item panel: tabs, phone order, Activity read, resize                | `apps/editor/components/plan/ItemPanel.tabs.test.tsx`, `apps/editor/components/plan/threads/activity-timeline.test.ts`, `apps/editor/components/plan/item-panel-size.test.ts`                                                                                                                                                                             |
| Tab export: items, catalogue, Markdown, layout                      | `packages/project/src/export-tab-plan.test.ts`, `apps/editor/components/dialogs/ExportTabDialog.plan.test.tsx`                                                                                                                                                                                                                                            |
| Repeats: rules, days, zones, DST, month ends                        | `packages/items/src/repeat.test.ts`, `packages/items/src/repeat-dates.test.ts`, `packages/items/src/repeat-copy.test.ts`                                                                                                                                                                                                                                  |
| Repeats: alarm, once a day, late, restart, stop                     | `apps/api/src/plan-room/card-repeats.test.ts`, `apps/api/src/plan-room/card-repeats.edges.test.ts` (full plan, retries, parked rows)                                                                                                                                                                                                                      |
| Repeats: Editor gate, roles                                         | `apps/api/src/routes/item-repeat-gate.test.ts`, `apps/editor/components/plan/ItemPanelMenu.test.tsx`, `apps/editor/components/plan/ItemRepeatLine.test.tsx`                                                                                                                                                                                               |
| Repeats: dialog, glyph, Activity line                               | `apps/editor/components/plan/RepeatDialog.test.tsx`, `apps/editor/components/plan/PlanCardFace.test.tsx`, `apps/editor/components/plan/threads/activity-words.test.ts`                                                                                                                                                                                    |
| AI assistant Assignee: shape, checks, notify, copies                | `packages/items/src/assistant.test.ts`, `packages/items/src/fields.test.ts`, `packages/items/src/notify-fields.test.ts`, `apps/api/src/routes/item-assistant-assignee.test.ts` (roles, copy, Community, Drive file), `apps/editor/lib/import-tab.test.ts`                                                                                                 |
| AI assistants the plan remembers, the picker, the mark and progress | `apps/api/src/routes/item-assistants-route.test.ts` (roles, read-only and nameless tokens, the hourly refresh, the cap, anonymise), `packages/items/src/plan-people.test.ts`, `apps/editor/components/plan/PersonPicker.test.tsx` (roles), `apps/editor/components/plan/assistant-progress.test.tsx`, `apps/editor/hooks/plan/usePlanAssistants.test.tsx` |
| Tab import: parse, plan, land, report                               | `apps/editor/lib/import-tab.test.ts`, `packages/items/src/tab-import.test.ts`, `apps/editor/hooks/plan/usePlanTabImport.test.ts`, `apps/editor/hooks/persistence/useTabImport.plan.test.ts`                                                                                                                                                               |

## Constants and configuration

| Constant                    | Value                     | Provenance / safe range                                                                                                                                                            |
| --------------------------- | ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ITEMS_MAX`                 | 5000                      | Spec (owner 2026-11-15, Work Tracker 672, was 2000); measured at the cap in "Performance and limits"; safe to 5,000 without windowed loading                                       |
| `ASSISTANT_ID_PREFIX`       | `ai-`                     | Spec (items.md "Handing a card to an AI assistant")                                                                                                                                |
| `ASSISTANT_CLIENT_MAX`      | 40                        | Spec; an MCP client's name fits                                                                                                                                                    |
| `ASSISTANT_CLIENT_SLUG_MAX` | 24                        | Spec; keeps the id at 52, inside the person kind's 64                                                                                                                              |
| `ITEM_FIELDS_BYTES`         | 65536                     | Spec (owner 2026-11-15, Work Tracker 944, was 16384): every built-in at its limit beside a formatted 9,000-character Long Text; 16 KB–64 KB                                        |
| `PLAN_FIELDS_BYTES`         | 16777216                  | Work Tracker 944: a plan's cards' fields together; keeps GET `/items` at 17.1 MB and 72 MB of heap at 5,000 cards ("Performance and limits"); 24 MiB raises 103.5 MB, too near 128 |
| `ITEM_FIELDS_MAX`           | 64                        | Spec                                                                                                                                                                               |
| `ITEM_TITLE_MAX`            | 500                       | Spec; raised from 200 for long card titles                                                                                                                                         |
| `ITEM_DESCRIPTION_MAX`      | 10000                     | Spec                                                                                                                                                                               |
| `ITEM_LONG_TEXT_MAX`        | 10000                     | Spec (Work Tracker 944, was 2000): `ITEM_DESCRIPTION_MAX`                                                                                                                          |
| `ITEM_UNKNOWN_STRING_MAX`   | 2000                      | A Text field, and each string in a custom field's list                                                                                                                             |
| `CARD_TEMPLATE_BYTES`       | 16384                     | One card template's values: a card's old budget, so ten fit `CARD_TEMPLATES_BYTES`                                                                                                 |
| `ITEM_LABELS_MAX`           | 12                        | Spec                                                                                                                                                                               |
| `ITEM_CHECKLIST_MAX`        | 50                        | Spec                                                                                                                                                                               |
| `ITEM_BULK_MAX`             | 200                       | A sync of a big offline doc batches                                                                                                                                                |
| `BIG_ITEMS_CHANGE`          | 200                       | `usePlanItems.ts`: a store change drawn as a transition                                                                                                                            |
| `ITEM_WRITE_RETRIES`        | 3                         | As changesets' retry                                                                                                                                                               |
| `ITEM_KEY_MAX`              | 1000000                   | A named key's ceiling; keeps the next key far from 2^53                                                                                                                            |
| `ITEM_COMMENTS_MAX`         | 200                       | Spec; a card's conversation, well past a real one                                                                                                                                  |
| `ITEM_COMMENTS_BYTES`       | 131072                    | Spec; 200 × typical 0.5 KB; 32 KB–512 KB                                                                                                                                           |
| `ITEM_REFETCH_DEBOUNCE_MS`  | 400                       | Coalesces a burst of gaps                                                                                                                                                          |
| `ITEM_ID_PATTERN`           | `/^[A-Za-z0-9_-]{6,32}$/` | Client ids are 12-char nanoid-style                                                                                                                                                |
| `ITEM_FIELD_KEY_PATTERN`    | `/^[A-Za-z0-9_-]{1,40}$/` | Spec                                                                                                                                                                               |
| `ITEM_HISTORY_MAX`          | 200                       | Card #122; a busy card's year of moves; 50 to 1000                                                                                                                                 |
| `ITEM_HISTORY_MAX_AGE_MS`   | 180 days                  | What a reader asks about; 30 to 365 days                                                                                                                                           |
| `ITEM_HISTORY_GROUP_MS`     | 60000                     | Spec "within a minute"                                                                                                                                                             |
| `ITEM_HISTORY_VALUE_MAX`    | 80                        | One readable line; 40 to 200                                                                                                                                                       |
| `ITEM_HISTORY_LIST_MAX`     | 12                        | `ITEM_LABELS_MAX`                                                                                                                                                                  |
| `ITEM_HISTORY_CHANGES_MAX`  | 16                        | Bounds one entry; a write changes a few fields                                                                                                                                     |
| `ITEM_HISTORY_REFETCH_MS`   | 400                       | As `ITEM_REFETCH_DEBOUNCE_MS`                                                                                                                                                      |
| `FLOW_DAYS_MAX`             | 180                       | Card 854 answer (b); `ITEM_HISTORY_MAX_AGE_MS` in days                                                                                                                             |
| `FLOW_NO_STATUS`            | `''`                      | The key is never null; no status a column can hold                                                                                                                                 |
| `FLOW_RANGES`               | `[14, 30, 90, 180]`       | Spec "Range"                                                                                                                                                                       |
| `FLOW_RANGE_DEFAULT`        | 30                        | Spec "Range": Last 30 Days                                                                                                                                                         |
| `FLOW_DAILY_MAX`            | 14                        | Spec: per day in Last 14 Days                                                                                                                                                      |
| `ACTIVITY_ENTRIES_SHOWN`    | 20                        | Spec; a tab's worth before Show More                                                                                                                                               |
| `REPEAT_COPIES_PER_WAKE`    | 25                        | Bounds one alarm's work; 10 to 100                                                                                                                                                 |
| `REPEAT_MORE_MS`            | 1000                      | The next wake while rows remain; 0.5 to 10 s                                                                                                                                       |
| `REPEAT_SEARCH_DAYS`        | 400                       | A year and a month: every rule meets a day within it                                                                                                                               |
| `REPEAT_ZONE_CACHE_MAX`     | 32                        | Zones a plan's rules name; 8 to 64                                                                                                                                                 |

## Many moves (`moves`)

- **Naming**: `ItemMoveOf = { id: string; move: ItemMove }`; the write `{ kind: 'moves'; moves: ItemMoveOf[];
undo?: true }` (`store.ts`). `applyMoves(items, moves, ctx)` (`group-moves.ts`) applies them in order against one
  pool and answers each moved item's last state; `groupMoves(ids, first, perCard?)` builds the chain a group lands
  with: the first id takes `first` (its status and `before`/`after`), each next one `{ status, after: <previous id> }`,
  and `perCard(id)` adds that card's own `set` / `clear` / `type` (a swimlane's field, an Archive board's restore).
- **State**: `applyItemWrite` applies `moves` through `applyMoves`; a missing id answers `item_not_found` and
  nothing changes. `itemIdsOfWrite` and `writeLimitedTo` treat it as `patches` (by id); `asUndoWrite` marks it.
- **Undo**: `inverseItemWrites` answers `inverseMoves(before, write)`: for each moved card its `placeOf` in `before`,
  lane fields put back as a single move's undo puts them (`inversePatch` over its `set`/`clear`/`type`, the status
  stamp through `statusSinceUndo`), ordered by column and then from the last card to the first, so each card's
  `before` neighbour is already back; cards that had no status are cleared after, in one `patches`.
- **Offline**: `checkItemWrite` (write-checks.ts) reads each move as a single move is read and checks each status,
  so an offline project refuses what the api would.
- **Blockers**: a move's lane fields can change a Blocked By field (a lane by it, or by type), so the route runs
  `blockersRefused` over the batch as `/items/patches` does: 403 for a Participant, 400 `blocks_cycle` for a loop
  (`item-blocks.test.ts`).
- **Limits**: at most `ITEM_BULK_MAX` (200) moves a request; the editor splits a larger write in order (each
  chunk's first move names the last card of the one before, which has landed). The pool is copied once per attempt;
  each move sorts one column (`columnItems`), so 200 moves over a full store (`ITEMS_MAX`) stay well under a Worker's
  CPU budget (76 ms at 5,000 cards, measured in `group-moves.test.ts`, `cpuBudgetMs`).
- **Tests**: `group-moves.test.ts` (the chain, in-order ranks, lane fields, the inverse putting every card back,
  cards from several columns, a card with no status), `store.test.ts` (`moves` through `applyItemWrite`, undo),
  `item-moves-route.test.ts` (participate gate, scope, every refusal naming its id, an Editor needed to archive,
  one relay, partial landing), `items-moves.test.ts` in the editor client (chunking, `undo` body).
