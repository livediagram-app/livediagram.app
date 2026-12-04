# Automations blueprint

Derived from [Automations](../automations.md). Phase 1 (#711), Phase 2 (#712), and Phase 3's agent and CLI rule
tools, AI actions and Incoming Webhook trigger (#713).

## Domain and naming

| Spec term           | Identifier                                                                                   |
| ------------------- | -------------------------------------------------------------------------------------------- |
| rule                | `AutomationRule` / `AutomationRuleBody` (`packages/items/src/automation/types.ts`)           |
| trigger             | `AutomationTrigger` (`kind`: `card_created`, `form_response`, `card_moved`, `field_changed`, |
|                     | `comment_added`, `manual`)                                                                   |
| condition           | `AutomationCondition` (`type`, `column`, `field`, `who`, `saved_filter`)                     |
| step / action       | `AutomationStep` / `AutomationAction`; If / Else is the step `{ kind: 'if' }`                |
| run                 | `AutomationRun` (`result`: `done`, `no_match`, `skipped`, `failed`)                          |
| value               | `{{…}}` placeholders, `packages/items/src/automation/values.ts`                              |
| Automation (person) | `automationPerson(ruleName)`: `{ id: 'automation', name: <rule name>, color: '#7c3aed' }`    |
| history tag         | `ItemHistoryTag` gains `'automation'`                                                        |
| a waiting trigger   | `AutomationEvent` (`packages/items/src/automation/matches.ts`, queued by the api)            |

## Files

Everything in the engine that is not about cards is `@liveworkspace/automations` (`packages/automations`), which
every app's rules share ([its blueprint](../../../../../liveworkspace/docs/specs/018-automations/blueprints/engine.md)):
the rule shell and its limits, the check's shell and reading primitives, values' scanner and one-pass fill, the
schedule's sums, Incoming Webhook's secret and paths, typed-in addresses, the AI helpers, and, under
`packages/automations/src/room/`, the tables, the store, the queue's wake, the Audit Trail, Waits, sends and the
day's counts. The files below hold a plan's own kinds (its card triggers, conditions and actions) and bind the shared
parts to a plan: where one is marked **shared**, the logic is the package's and the file re-exports it, typed for a
plan.

```
packages/items/src/automation/
  types.ts            the card shapes and limits (written first; the contract both sides build on); the rule shell,
                      stamps, runs and shared limits are the package's types.ts and limits.ts, instantiated here
  validate.ts         readRuleBody(v) → { body } | { error, path, message }: every limit, every kind, values known,
                      on the package's readRuleShell (validate.ts: name, time zone, chain, the shared caps, Wait, a
                      message step, If / Else); ruleNameTaken / freeRuleName for names are the package's (what the
                      plan lacks is attention.ts's, never a refusal)
  validate-read.ts    shared: the reading primitives (id, ids, text, day, clock, whole) and the Refused they throw,
                      `text` bound to the card value names and `day` to a card's day
  validate-conditions.ts
                      readTrigger / readConditions: a rule's trigger and its conditions, read the same way
  outline.ts          AutomationOutline { types, statuses, people, savedFilters, formTabs }: the plan as rules read it
  attention.ts        ruleNeeds(rule, outline) → string[]: what a rule names that the plan lacks (a Set Field on a
                      Person field whose text names no one in the plan by id or name needs that person)
  set-value.ts        setValueOf: the value a Set Field writes, read as its field's kind (fieldKind; Flagged and
                      Archived read as a Checkbox, `checkboxOf`: Yes/No, true/false, On/Off, any case; a person by id
                      or name, `personNamed`, a picked one who left failing with `gone`)
  set-field-check.ts  setFieldRefusal(rule, types) → { path, message } | null: a Checkbox's Set Field given text
                      that is no Yes or No (and no value filled in), a number, a day or a list, refused on save
                      ("Signed Off is a Checkbox: set it to Yes or No", `automation_invalid` at `steps.N.value`);
                      ruleSetsFields(rule), so the create and save routes (and Test on a Card, its path under
                      `rule.`) read the plan's types only then
  values.ts           VALUE_NAMES, valuesIn(text), fillValues(text, ctx) and the {{now ± Nd}} day maths, in the
                      rule's time zone (the scanner, the fill and the names every app shares are the package's
                      values.ts; the card names are here); a filled text past its limit is cut by the
                      shared cutText (@liveworkspace/model-core/text-cut), never through an emoji
                      (text-cuts.test.ts)
  conditions.ts       holds(condition, ctx) → { ok, text }: one condition, with the line the Audit Trail shows
  matches.ts          AutomationEvent; eventOfWrite(before, after, changes, source) → the event a landed write makes
                      (or null); triggerMatches(trigger, event, ruleId) → boolean; TRIGGER_EVENT_KINDS
                      A moved event carries the card's `type` (as the write left it); Card Moved's `types`
                      (absent or empty: any type) hears only a card of one of them, so an event without a type (one
                      queued before the field) is not heard by a rule that names types
  plan-actions.ts     planActions(steps, ctx) → { patch, comments, created, emails, lines } | { failed, lines }:
                      the pure run: walks steps and If / Else, folds every change to the triggering card into ONE
                      patch (set / clear, in order), marks "Already so", never touches storage; a Set or Clear
                      Field naming a field gone from the plan fails (never hidden data); a Set Field on a field the
                      card's type lacks (`typeHasField` false, the plan holding it) writes nothing and logs the ok
                      line `setFieldLacked(type, field)` "Skipped: a Note card has no Finish Date", the run going on
  sentence.ts         ruleSentence(rule, outline) → chips[]: the Rules list's "When Card Moved to Done then …"
  index.ts            re-exports; packages/items/src/index.ts exports './automation'
  *.test.ts           one per module; 100% branches (the package's thresholds)

packages/api-schema/src/automations.ts
                      AutomationsListResponse { rules: (AutomationRule & { stats, needs: string[], attention })[],
                        runsToday: number, runsPerDay: number },
                      AutomationRunsResponse { runs: AutomationRun[] }, AutomationRunResponse { run: AutomationRun },
                      AutomationRunResponse { run: AutomationRun }, error codes below

packages/automations/src/room/
  automation-schema.ts   the tables (below), as named steps: the plan schema registers each at the version it
                         shipped under (plan-schema.ts V18, V19, V20, V22, V24, V26, V28, V42, V43)
  automation-fired.ts    the event ids a time rule has run on

apps/api/src/plan-room/automations/
  automation-store.ts    shared: rules CRUD on the room's SQL; an in-memory `kinds: Set<kind>` of the kinds some rule
                         that is on listens for, rebuilt on every rule write and on wake (the hot-path check); here,
                         PLAN_RULES tells it what a plan's triggers hear and when a time rule next runs
  automation-queue.ts    eventsOfWrites + enqueueStatement (appendItemHistory adds it to its own batch),
                         enqueueComment (the thread routes); AutomationSchedule (at / queued / due / restore / next /
                         done) as RepeatSchedule, and PlanAutomations, the room's `automations` and its env's
                         AUTOMATIONS, both over the package's automation-queue.ts
  automation-plan.ts     readAutomationPlan: the AutomationOutline, the plan's name and the account ids behind its
                         people's hashed ids (owner, joined team members, known_people), once per wake or request
  plan-room-automations.ts  the room's alarm step (runAutomations) and what a run needs from the room
  automation-copy.ts     the rules in a copy and in the plan's file; rulesFromFile checks a file's as a save does
                         (readRuleBody, ruleNameTaken, unheardFields, setFieldRefusal on the file's types)
  automation-runner.ts   one event against every rule it matches: run id, budget, chain, conditions, planActions,
                         then the writes (below), the Audit Trail row, the failure count and pausing
  automation-writes.ts   applies a planned run: one items patch for the triggering card via the shared write
                         loop with `by: automationPerson(name)` and tag 'automation'; a thread via the card-thread
                         store with Automation as author; Create Card via makeItem + insertItems; emails via the
                         notifier's send (opt-outs honoured, account people only)
  automation-log.ts      shared: Audit Trail insert and trim (2,000 runs and 500 No Matches, 30 days), the stats
                         query, today's count; here, the list read as a plan's runs

apps/api/src/routes/automation-routes.ts   the routes below, dispatched from project-subresource-routes.ts
apps/api/src/routes/automation-source.ts   writeSource(ctx) (who made a route's write, worked out only when a rule
                                           hears it) and queueComment

apps/api/src/routes/automation-routes.ts   the routes below; gate: whole-plan edit, signed-in person or their token
apps/editor/components/automations/
  automations-tools-item.tsx   the footer Tools menu's Automations row (useAutomationsToolsItem), count, amber dot
  AutomationsDialog.tsx       the screen: tabs, meter, Rules and Audit Trail views, phone sheet
  RefreshButton.tsx           Refresh beside the meter: reads the list and the open Audit Trail again
  RulesList.tsx, RuleRow.tsx, RulesEmpty.tsx
  RunLog.tsx, RunRow.tsx
  RuleBuilder.tsx             breadcrumb bar, step cards, add buttons, Rule Details accordion, Discard Changes?
  refusal-words.ts            a refusal as the builder says it: fixed words per code, else the api's message less
                              the leading path it names, as a sentence (refusalWords); an empty pick ("must name
                              one") as what to pick, by the path's last part ("Pick a field.")
  StepCard.tsx, StepPanel.tsx, step-panels/*.tsx   one panel per trigger, condition and action kind
                              (FieldActionPanel: a field of fixed values (fieldPick) offers its own Set To
                              option and a Select of its values, stored as text, the first picked as the field
                              is: Priority and a Choice field A Choice; the Assignee and a Person field A Person,
                              the plan's people by name, kept by id (a name an agent wrote shown as it is, any
                              other picked text "Someone No Longer Here"); a Checkbox Yes or No, kept as `true`
                              or `false`. Set Field lists neither Flagged nor Checklist, unless a step holds one;
                              Set Field, Clear Field and From Field offer fieldChangeFields, the fields a write
                              changes, plus the one a step holds)
                              (panel-parts' ChipToggles and each single pick keep a gone pick shown, "no longer here")
  ValueInsert.tsx             the chip-rendered text field and its Insert a Value button (ValueInsertMenu.tsx)
  TestOnCard.tsx              the card finder and the dry-run result
  RunRuleMenu.tsx             the card ⋯ menu's Run Rule submenu
  use-automations.ts          fetch, mutate and cache the list for the open plan
  useBusyIds.ts               the rules with a take-over or a switch under way, marked while the work runs
  automations-client.ts       the routes, typed with api-schema
```

## Storage (the plan's own SQLite)

```sql
CREATE TABLE automation_rules (
  id TEXT PRIMARY KEY, body TEXT NOT NULL,            -- AutomationRule JSON
  enabled INTEGER NOT NULL, position INTEGER NOT NULL,
  failures INTEGER NOT NULL DEFAULT 0);
CREATE TABLE automation_queue (
  id INTEGER PRIMARY KEY, event TEXT NOT NULL, at INTEGER NOT NULL);  -- rowid order, no AUTOINCREMENT
CREATE TABLE automation_runs (
  id TEXT PRIMARY KEY,                                 -- runId(event.id, rule.id): INSERT OR IGNORE = never twice
  rule_id TEXT NOT NULL, at INTEGER NOT NULL, result TEXT NOT NULL, body TEXT NOT NULL);
CREATE INDEX automation_runs_at ON automation_runs (at);
CREATE INDEX automation_runs_rule ON automation_runs (rule_id, at);
CREATE INDEX automation_runs_result ON automation_runs (result, at);   -- the two trims
```

The day's count is `SELECT COUNT(*) FROM automation_runs WHERE at >= <UTC midnight> AND result != 'no_match'`, indexed, so the budget needs no
table of its own. It leaves out the Audit Trail's own lines, whose ids are `burst:<now>` (`burstLineId`),
`time:<rule>:<moment>` (`timeLineId`) and `derived:<rule>:<moments>` (`derivedLineId`) where a run's is a hash. A rule's Last Run and This Week (`ruleStats`) count the
same rows, settled ones only. A plan never given a rule has empty tables and `onKinds` empty.

## The event

```ts
type AutomationEvent = {
  id: string; // `${cardId}:${card.rev}` for a card write; `c:${commentId}`; `m:${nonce}`
  kind: 'created' | 'moved' | 'changed' | 'comment' | 'manual';
  cardId: string;
  from?: string;
  to?: string; // statuses, for moved
  fields?: string[]; // changed field ids, for changed (a moved write can also be changed)
  form?: string; // the Form tab, when the history tag was 'form'
  by: ItemPerson;
  role: 'editor' | 'participant' | 'agent' | 'automation' | 'system';
  rule?: string;
  chain?: number; // set when by is Automation: the rule that made it and the chain length
  ruleId?: string; // manual: the one rule to run
};
```

- `appendItemHistory` (db/item-history.ts) takes a fifth argument, `source` (`{ role, rule, chain, form }`; `role`
  may be a function, called only when an event is built), and adds ONE insert to its own batch: it builds events from
  `historyChangesOf(before, after)` (created / moved / changed), skips the Trash and archive moves, and queues them
  **only when `kinds` holds a matching kind** (the hot-path cost for a plan with no rule that is on is one Set
  lookup and no statement). The insert is `INSERT … SELECT … FROM json_each(?) LIMIT MAX(0, 500 - COUNT(*))`, so the
  cap needs no read; its `meta.changes` says how many were dropped. A write with no `role` takes it from its tag
  (`ai` agent, `automation` automation, `form` / `repeat` system, else editor); `system` (a form response, a
  Repeat) is never an Editor, a Participant or an agent to Who Did It. A tag of `'automation'` carries the rule and chain from the write's context; a write
  whose rule has `chain: false` enqueues nothing but records the Skipped line for rules it would have met (runner).
- The comment write (card-thread-store / comment routes) enqueues `comment` for a new thread or reply whose author is
  not Automation.
- `POST …/automations/:ruleId/run` enqueues nothing: it runs at once and answers the run.
- Queue past `AUTOMATION_QUEUE_MAX`: the new events are dropped and one Skipped Audit Trail row says so (once per wake).
- After enqueueing, the room's schedule asks for a wake now (`noteWrite`), as Repeats do; the alarm drains up to
  25 events per wake, then asks again in 1 s while more wait.

## The run (automation-runner.ts)

For each event, for each rule that is on, in `position` order, whose trigger matches:

1. `runId = sha256(event.id + ':' + rule.id)` (@liveworkspace/model-core sha256).
2. Budget: today's count (`runsToday`, pending rows too; read once per wake, and again at a claim when the room's
   `AutomationStore.claims` moved since this wake's or request's last claim) ≥ `AUTOMATION_RUNS_PER_DAY` → drop (no
   row; the meter says why). Then `INSERT OR IGNORE` the run row as `pending` and `claims += 1`. Not inserted means it
   ran already: skip. Read and claim are one synchronous step of the room, so a wake and a Run Rule interleaved at
   their awaits (a card read, an AI call) never pass the day's budget between them, and a wake alone reads the count
   once (measured: `runsToday` over a full day's log is about 2.5 ms a read in node's SQLite, so a read per claim
   would cost a 1,250-check wake about 3 s).
3. Chain: the event's `rule === rule.id` → nothing (never its own changes). Event by Automation from a rule with
   `chain: false`, or `chain >= AUTOMATION_CHAIN_MAX` → **skipped** with its reason, only if the conditions hold.
4. Read the card; gone or trashed → **no_match** "The card is gone".
5. Conditions (`holds`), all must hold, else **no_match** with the lines.
6. `planActions` → the writes (automation-writes.ts), each with `{ rule, chain: (event.chain ?? 0) + 1 }` on the
   write context so the events they cause carry it.
7. The row is updated to its result, steps and `tookMs`; `failures` set to 0 on done, +1 on failed, and at
   `AUTOMATION_FAILURES_TO_PAUSE` the rule is turned off with `paused`.

A run never throws out of the wake: an unexpected error is a **failed** run with "Something went wrong" and the
error logged.

## Routes (inside the plan's room, `/api/projects/:id/automations`)

| Route                                   | Body / answer                                                  | Errors                              |
| --------------------------------------- | -------------------------------------------------------------- | ----------------------------------- |
| `GET    /automations`                   | → `AutomationsListResponse`                                    | 403 `automations_need_editor`       |
| `POST   /automations`                   | `AutomationRuleBody` → `{ rule }` (off until it has a trigger  | 400 `automation_invalid` + `path`,  |
|                                         | and an action; else on)                                        | `automation_value_unknown`,         |
|                                         |                                                                | 409 `automation_name_taken`,        |
|                                         |                                                                | 409 `automation_rules_full`         |
| `PUT    /automations/:ruleId`           | `AutomationRuleBody` → `{ rule }` (the rule read again after   | as POST, 404 `automation_not_found` |
|                                         | the body's reads: deleted meanwhile → 404, its on / off kept)  |                                     |
| `POST   /automations/:ruleId/toggle`    | `{ enabled }` → `{ rule }` (on clears `paused`, `failures`)    | 404                                 |
| `POST   /automations/:ruleId/duplicate` | → `{ rule }` ("<name> copy", off)                              | 404, 409 full                       |
| `DELETE /automations/:ruleId`           | → 204 (its runs stay in the log until they age out)            | 404                                 |
| `POST   /automations/order`             | `{ ids }` → 204                                                | 400                                 |
| `POST   /automations/test`              | `{ rule: AutomationRuleBody, item }` → `AutomationRunResponse` | 400, 404 `item_not_found`           |
| `POST   /automations/:ruleId/run`       | `{ item }` → `AutomationRunResponse` (manual rules only)       | 404, 409 `automation_not_manual`    |
| `GET    /automations/runs`              | `?rule&result&since&limit≤200` → `AutomationRunsResponse`      | 403                                 |
| `GET    /automations/summary`           | `?rule` or `?name` (+ `tabId`) → `AutomationSummaryResponse`   | 404 `automation_not_found`          |

**The summary** (`routes/automation-summary-route.ts`, Work Tracker 1049) is answered before the gate below: its gate is
the card read's (`itemCaller(ctx, id, 'read')`), so anyone who can read the plan reads it. Its body is
`automationRuleSummary` (`packages/items/src/automation/summary.ts`), a pure allow-list over the rule and the plan's
names (`readAutomationPlan` and `tabOutlines`), never the stored rule. A tab-scoped caller's rule must have acted on a
card in its scope (`actedOnCards`: an `item_history` row by Automation under the rule's name, or a
`card_threads` comment holding its `ruleId` on a linked card), else 404, as for a rule gone. The editor's
`RuleSummarySheet` (loaded on first open from `AutomationAuthorName`) reads it through `readRuleSummary`. Tests:
`summary.test.ts` (words, and every redacted part kept out), `automation-summary.test.ts` (each role, a tab link, a
rule gone, and the redacted parts through the real route), `RuleSummarySheet.test.tsx`.

Gate on every other route: `gateEdit` for the whole plan, a signed-in caller or an API token of one (Phase 3, "Agents and
the CLI" below, which also sets what a read-only token may do), never a workbench session, not a tab-scoped link
(403 `automations_need_editor`). An Offline plan never calls them. An unknown path under `/automations` is
not routed (the OpenAPI drift probe's clean 404), and every route is in the OpenAPI manifest under the tag
**Automations**. Run Rule past the day's budget answers 429 `automation_budget_spent` and runs nothing.

## As built (Phase 1 api)

- `planActions` answers `{ patch, comments, created, emails, lines }` or `{ failed, lines, done }` (no `ok` field); the
  patch holds only what differs from the card as it was (a Flag then Unflag writes nothing).
- A rule's comment carries `automation: { ruleId, rule }` on the Comment (@liveplanner/project comments.ts), by
  `authorId: 'automation'`, `authorName: 'Automation'`; it is written through the thread store, never the routes,
  so it starts no Comment Added rule.
- Send Email resolves the recipient's account by hashing the owner, the team's joined members and `known_people`,
  then sends only when `AutomationPlan.mayEmail(accountId)` holds: the owner, or one the plan's team people (the
  `teamPeople` read `accountPeople` already makes) hold, picked by @liveworkspace/auth-client `teamTargets` as the
  notifier's mention email picks them. Mention Someone's email takes the same check (its thread is written
  regardless). It honours the **assigned actions** email setting (`notifyActionAssigned`); a name typed onto a card has no
  account and gets nothing. The template is `automationEmail` (`EmailKind` 'AutomationEmail').
- Create Card needs a card type from the plan's catalogue: a plan whose types are not chosen fails the run with
  "Card type <id> is gone" (with `gone`, "What is gone, in the Audit Trail" below).
- The day's budget counts done, failed and skipped runs; a No Match is logged and never counted. The trim keeps the
  newest 2,000 of those and, apart from them, the newest 500 No Match rows, so a rule that matches nothing on every
  save never pushes a real run out of the log.
- `planActions`' failed answer carries `done`, the writes of the steps before the failed one; the runner applies
  them, then logs the run **Failed**. A refusal from the card store itself (a Calculated field, a required field
  emptied, the plan full on Create Card) fails at its write: the card's one patch lands first, then the card it makes,
  then its threads, so what was written before the refused write stays.
- Copies: a whole-plan copy that does not come through a link (its owner's or team's Duplicate) keeps the rules; a
  copy through a share link, of one tab, or of a Community post takes none, since the rules are an Editor's of the
  whole plan to see. The plan's file (`liveplanner.project`, the Drive mirror) carries `automations`; a file read
  into a new plan brings each back under a fresh id, off, checked by readRuleBody.
- Tables hold no `plan_id`: each plan's SQLite is its own.

## Phase 2 (Work Item #712)

### Shapes (packages/items/src/automation/types.ts)

```ts
type AutomationTrigger = … // Phase 1's, plus:
  | { kind: 'scheduled'; every: 'day' | 'weekday' | 'week' | 'month'; days?: number[]; // week: 0 Sun … 6 Sat
      dayOfMonth?: number; at: string } // month: 1 to 31; at: 'HH:MM', minutes 00/15/30/45
  | { kind: 'due_in'; days: number; at: string } // 1 to 30
  | { kind: 'overdue'; at: string };
type AutomationAssignee = … | { rotate: string[] }; // 2 to 10 person ids
type AutomationOutgoing = { kind: 'notify'; via: 'webhook' | 'slack' | 'teams'; webhook: string; text: string };
type AutomationRelated =
  | { kind: 'linked'; field?: string } | { kind: 'blocked_by' } | { kind: 'blocking' } | { kind: 'children' }
  | { kind: 'saved_filter'; tab: string; filter: string };
type AutomationBranch = { kind: 'for'; related: AutomationRelated; conditions: AutomationCondition[];
  then: AutomationAction[] }; // no if, for, create_card or notify inside
type AutomationStep = AutomationAction | AutomationOutgoing | IfStep | AutomationBranch;
```

New limits beside Phase 1's: `AUTOMATION_TIME_CARDS_MAX = 100`, `AUTOMATION_BRANCH_CARDS_MAX = 100`,
`AUTOMATION_BRANCH_ACTIONS_MAX = 10`, `AUTOMATION_OUTGOING_MAX = 5`, `AUTOMATION_ROTATE_MIN = 2`, `…_MAX = 10`,
`AUTOMATION_LATE_MAX_MS = 24 h`. `validate.ts` refuses Who Did It conditions and `{ trigger: true }` assignees and
recipients on a time trigger (`automation_condition_unsupported`), a branch's forbidden steps
(`automation_step_unsupported`), more than 5 notify steps, and a minute off the quarter hour. New values:
`{{trigger.title}}`, `{{trigger.key}}`, `{{trigger.url}}` (only inside a branch; elsewhere unknown).

Pure parts, each with its own tests: `schedule.ts` (`nextMoment(trigger, timeZone, after)` and
`latestMissed(trigger, timeZone, since, now)`, both through `Intl.DateTimeFormat` with the clock-change rules of the
spec, shared with card-repeats' local-day helpers rather than a copy), `related.ts` (`relatedCards(card, related,
items, ctx)`, capped and sorted by number), `templates.ts` (the 8 templates as `AutomationRuleBody` builders over a
plan outline, filling by role, returning the steps left to pick).

### Storage (plan schema V19)

```sql
CREATE TABLE automation_schedule (rule_id TEXT PRIMARY KEY, next_at INTEGER NOT NULL);  -- time triggers only
CREATE INDEX automation_schedule_next ON automation_schedule (next_at);
ALTER TABLE automation_rules ADD COLUMN turn INTEGER NOT NULL DEFAULT 0;              -- Assign in turn's place
```

- Saving, turning on or resuming a time-trigger rule upserts its `next_at = nextMoment(now)`; turning it off,
  deleting it or changing its trigger to a card one deletes the row.
- The room's alarm (plan-room-wiring's one schedule, as Repeats and the outbox share it) asks
  `MIN(next_at)` beside its other times: one indexed read, none when the table is empty.

### The wake

- Due rows (`next_at <= now`): for each, `latestMissed` gives the one moment to run (older than
  `AUTOMATION_LATE_MAX_MS` is dropped). The rule reads the plan's cards once per wake (shared by every due rule),
  keeps those its trigger and conditions match (`due_in`: due = local day + days; `overdue`: due before the local day
  and status not a done column), sorts by due date then number, takes 100, and enqueues one event per card with id
  `t:${ruleId}:${localDay}:${at}:${cardId}` (scheduled) or `d:${ruleId}:${cardId}:${due}` (due_in, overdue), so
  `runId` makes each once ever. Past 100, one Skipped line says how many waited. Then `next_at = nextMoment(now)`.
- `automation_fired` (step V26: `id` the event id, `rule_id`, `at`) keeps the `d:` and `k:` event ids a wake queued,
  apart from the Audit Trail, whose trim (30 days, 2,000 runs) would otherwise let an Overdue or Card Stuck card that
  still matches run again. `timeCards` leaves out the ids the rule has there before it takes 100, so cards past 100
  are reached on the next moments rather than the same 100 every time. One read of the rule's ids per due rule a
  wake; the newest 20,000 rows are kept (`AUTOMATION_FIRED_MAX`); a rule deleted, or its trigger kind changed, drops
  its rows. Scheduled ids (`t:`) are never kept: a moment's day never comes again.
- The event's `kind` is `time`, its `by` `automationPerson(rule.name)`, its `role` `system`, its `ruleId` the rule:
  the runner runs only that rule for it, skipping the trigger match (the scan did it) but not the conditions (a card
  changed since is checked again).
- Worst case, timed by a perf test: a full plan (ITEMS_MAX, 5,000 cards) and 50 time-trigger rules due at once, inside the
  wake's CPU budget (the test's limit 1,500 ms, as Phase 1's).

### Runner additions

- **Branches**: `relatedCards` per branch, then each related card's conditions and actions through the same
  `planActions`, one write per card. The run's lines gain `{ kind: 'branch'; text; ok; cards: number }`.
- **Rotate**: the run takes `turn % people.length` (skipping people who left), and on a done run writes `turn + 1`
  in the batch that records the run. A run under way holds the turns it planned in memory
  (`AutomationStore.take`, read and planned with no await between; `giveBack` as it settles), and `turn(id)` counts
  them, so two Run Rules at once take the next two people.
- **Notify**: after every step (its card writes and AI steps), the run's notify steps go in one `POST /app/items/:id/automation-sends`
  (index binding, the app's server credentials as card-moves uses), key `${runId}:${stepIndex}`, message filled by
  `values.ts`; each result marks its step done ("Queued for Launch Channel") or failed with the reason. The index
  unreachable is a failed step, "Couldn't reach webhooks: try again". A rule's `paused.webhook` holds the webhook id
  when it paused on a notify failure, for Fix Webhook.
- Test on a Card: branches list what they would do per related card; notify says "Would post to <name>: <text>";
  rotate names whose turn it is; time triggers run on the chosen card as at their moment.

### Editor

- Trigger panel: Scheduled (Every: Day, Weekday, Week with day chips, Month with a day; At: a quarter-hour select),
  Due In (days), Overdue; the time zone shown ("Times are Europe/London"). A time rule's row shows "Next: Mon 9:00".
- **+ For Related Cards** adds a branch card with its inset steps and its own + Add Condition / + Add Action.
- Notify panels list the plan's webhooks of their kind from `GET /api/index/items/:id/webhooks` (lazy, once per
  builder), with **Add a Webhook…** opening the existing Webhooks dialog and refreshing the list on close.
- Assign panel gains **People in Turn** (a person multi-picker, 2 to 10, order as picked).
- Templates tab and the empty state's gallery (`TemplatesGallery`, category chips, tiles); a picked template opens
  the builder unsaved with its left-to-pick steps marked.
- An Offline plan's footer button opens the **Rules Run on Our Servers** panel instead of the screen.

### As built (Phase 2 engine)

What the items package and the api do, where it differs from or adds to the design above (each a decision of the
build):

- **Files.** `packages/items/src/automation/` gains `schedule.ts` (`clockMinutes`, `clockWords`, `firesOn`,
  `momentOn`, `nextMoment`, `latestMissed`; a Scheduled rule's days are a Repeat's, through `repeat.ts occursOn`),
  `related.ts` (`relatedCards`), `time-cards.ts` (`timeCards`: the scan's pure part, the event ids and the 100 cap),
  `set-value.ts` and `plan-walk.ts` (split out of `plan-actions.ts`, which re-exports the Planned* types). The moment
  of a clock time on a day is `clockMoment(day, minutes, timeZone)` in `repeat-dates.ts`, beside `dayStart`, so
  the zone sums stay in one place. The api gains `apps/api/src/plan-room/automations/automation-time.ts` (the wake's scan) and
  `apps/api/src/plan-room/automations/automation-sends.ts` (the one push). `templates.ts` is not built here: it belongs with the
  Templates gallery.
- **`AutomationOutgoing.name`** (optional, up to 80 characters): the webhook's name when the builder picked it. The
  room holds no list of the plan's webhooks, so the Audit Trail's "Queued for Launch Channel" and "Would post to Launch
  Channel: …" read it; the sentence prefers the outline's current name (`RuleSentenceOutline.webhooks`).
- **Event kind `time`**: `TRIGGER_EVENT_KINDS` maps the three time triggers to `['time']`, which no write builds, so
  a plan whose only rules are time rules still pays nothing on a save. `triggerMatches` hears a time event for its
  `ruleId` alone, as a manual one.
- **Refusals.** Who Did It, Assign whoever triggered and Send Email to whoever triggered are refused on a time
  trigger wherever they stand (the rule's conditions, an If's, a branch's; its actions). An If / Else holds actions
  only: an outgoing action, a branch or an If inside one is `automation_step_unsupported`, as in a branch.
  Both new codes are in `AUTOMATION_ERRORS` (400). `{{trigger.…}}` outside a branch is `automation_value_unknown`.
- **The wake.** One alarm step does the time scan, then drains the queue the scan just filled.
  `AutomationSchedule.timeAt` is `MIN(next_at)` (read on restore, after every rule write through
  `AutomationStore.onSchedule`, and after each scan); `wakeAt` is the earlier of it and the queue's, which
  `armAlarm` takes. A due rule whose cards don't fit in the queue's room now is not dropped: its row stays due and
  the scan asks again in 1 s (`AUTOMATION_TIME_RETRY_MS`), so a moment never loses cards to the 500 cap; the run ids
  make the re-scan harmless. The Skipped "Ran on 100 of 340 …" row has id `time:<rule>:<moment>` and, as the Audit
  Trail's own line, spends none of the day's budget (`runsToday` leaves it out). A wake that throws pushes `timeAt` a minute on, as the queue's.
- **Copies** schedule each time rule they keep on, from the copy's moment (`copiedRuleStatements`).
  A copy's and a file's rules name the new tab ids (`ruleWithTabIds`, @liveplanner/items named.ts), the walk
  Describe a Rule's names take.
- **A closed account** (plan-anonymise.ts): the rules' `made.by` and `edited.by` and the queue's and waiting runs'
  `event.by` are set to Deleted account by `json_set` where the hashed id matches; Audit Trail rows that hold the hashed
  id are read and rewritten by `anonymiseRun` (the line's person, and their name in the run's line texts).
- **Branches.** The branch's actions count once toward the run's 20, not once per card. Its line reads "For each
  Child Card: on 3 related cards" (", failed on #12, #14" when any did; "on 100 of 340" past the cap); each related
  card's lines follow it headed by its number, and a card whose conditions don't hold gets one line naming the first
  that failed. A related card that fails keeps the writes of its steps before (as the top level does); the run goes
  on to its later steps and ends **Failed**, "Failed on #12, #14: <the first reason>". A write the card store
  refuses for a related card fails that card the same way. Linked Cards reads the card type's Card fields only;
  Cards Matching a Saved Filter leaves out the triggering card. A run reads the plan's cards only when the rule has a
  branch.
- **Assign in Turn.** Each assignment takes as many turns as it looked through (a person who left uses their turn),
  so a branch gives each related card the next person; a done run adds the turns taken (`advanceTurn`), a failed,
  unmatched or test run adds none. Test on a Card takes an optional `ruleId` (`AutomationTestRequest.ruleId`) to show
  the saved rule's turn.
- **Notify.** Sent after every card write, in one push, key `${runId}:${step}`, the card's link `cardUrl` (the
  app's own origin). A message whose filled text is blank is never sent and fails its step, "The message came out
  empty" (the index refuses a blank send, and with it the whole push). The index's reasons are shown as it words
  them. `paused.webhook` is set when the pausing failure was a webhook paused or gone, not one that was full.
  The index client's `pushAutomationSends` is declared in `automation-sends.ts` to the signature
  `packages/index-client` builds (`AutomationSend`, `AutomationSendResult`), read off the app client at run time,
  until the two branches meet; then it is that package's import.
- **`{{person}}`** reads "Automation" whenever the trigger is by Automation (a time trigger or another rule's change).
- **Needs Attention** names people in turn, a branch's saved filter and Card field, and its conditions' and
  actions' names; webhooks only when the caller passes the plan's webhook ids (`ruleNeeds(rule, outline, webhooks)`,
  the builder): the api's list does not, since the webhooks live in the index. A Link Cards step's chosen card is
  checked against `outline.cards`, the ids of the cards `readAutomationPlan` already read (no extra query); an outline
  without them leaves chosen cards unchecked. `ruleNeedItems` answers the needs as data (`AutomationNeed`: a kind and
  stored id, or `unheard` with the field's name); `ruleNeeds` words each by id (`needLine`) for agents. The api's list
  sends both (`needs`, `attention`); the editor's RuleRow words `attention` with `needsWords` (needs-words.ts), each
  kind once and counted, never an id. The editor's outline sets `goneWords`, so `outlineStatusName`, `outlineTypeName`,
  `outlineFieldName` and `outlineTabName` read a gone one as `GONE_NAMES` ("a column no longer here") instead of its id,
  and an empty id (a pick never made) as `UNPICKED_NAMES` ("a field"), never as gone.
- **The rule link on an Automation line** (`AutomationAuthorName`): a comment passes its `automation.ruleId`, which
  is always a link for an Editor, so a rule made or renamed since the list was read still opens; the screen reads the
  list as it opens and, while that read (`readAutomations`, which hands a second asker the read under way) has not
  settled, a rule id the list lacks shows the loading rows (`ruleWaiting`), never This Rule Was Deleted, which waits
  for the read (`fresh`, kept per scope, so a scope changed while open waits for its own) and for it to answer: a
  failed read shows Couldn't Load the Rules. A history line has only the rule's name: one the list lacks reads it again through
  `readAutomationsFor`, once per name per plan, so a rule really gone costs one read.
- **Refresh** (`RefreshButton.tsx`, beside `RunsMeter` in the dialog's `meter`, so it stands at the tabs' right
  on a wide screen and in the phone's foot): a ghost `Button` (`size-7`, `touch-target`, `px-0`) holding `RefreshIcon`,
  in `Tooltip` "Refresh" with `aria-label="Refresh"`. A press runs `readAutomations(scope)` (which resolves `true`
  unless the read settled as `error`, and hands the read under way to a second asker) together with the open Audit
  Trail's `reloadRef` (`RunLog` registers it while mounted: it reads `listRuns` for its current filters and
  replaces the runs only if the filters are unchanged, resolving `false` on a failure and leaving the runs as
  they were). Until both settle the button is `busy` and the glyph `animate-spin motion-reduce:animate-none`; a
  `false` toasts `REFRESH_FAILED` ("Couldn't refresh Automations. Check your connection and try again."). Neither read
  publishes `loading` over a `ready` list or swaps the runs for the skeleton, so nothing blanks. It never touches
  the builder: the builder reads its rule once, as it mounts.
- **A change answered during a read** (`use-automations.ts` `change`): the entry is marked `stale` when a read is
  under way, and `readAutomations` reads again until a read started after the last change, so a list served before
  a toggle, save or delete never lands over its answer. Each change folds into the scope it was made on (captured
  when asked), whatever plan the hook shows by the time it is answered.
- **Test on a Card** of a time rule runs on the chosen card as at its moment, without checking its due date.
- **Measured** (`automations.perf.test.ts`): 2,000 cards and 50 overdue rules due at once (5 hearing every card, 45
  checking a condition that never holds): the wake's CPU time is 165 to 191 ms on an M-series Mac, against the
  1,500 ms limit; 489 ms at 5,000 cards (`ITEMS_MAX`).

### As built (Phase 2 editor)

What the editor does, where it differs from or adds to the Editor list above (each a decision of the build):

- **Files**, in `apps/editor/components/automations/`: `StepAddButtons.tsx` (the add menus, top level and per
  holder), the panels `TimeTriggerPanel.tsx`, `BranchPanel.tsx`, `AssignPanel.tsx` and `OutgoingPanel.tsx` in its
  step-panels folder, `plan-webhooks.tsx` (the builder's webhooks state and context), `TemplatesGallery.tsx`,
  `NewRuleMenu.tsx`, `ScreenTabs.tsx`, `screen-clock.ts` (the minute clock and `localZone`, out of the dialog),
  `AutomationsSyncGate.tsx` and `use-automations-offline.ts`. `rule-draft.ts` treats an If / Else and a branch
  as one "holder" (`HolderStep`, `holderOf`, `sideOf`); a branch has no Else. `templates.ts` is in the items package,
  as designed, with `picksLeft(body, picks)`, which the builder runs on each change, so a mark goes as its step is
  filled.
- **Card Moved's Card Types** (`card-moved-columns.ts`): `cardMovedColumns(types, picked, columns)` lists the
  columns the picked types use (`typeStatusesOf` per type, legacy types as every column less their exclusions), in the
  plan's column order, every column when none is picked or every picked type is gone; `withCardMovedTypes(trigger,
types, outline)` sets the types and drops each From or To pick that the plan still has but no picked type uses (a
  column the plan deleted stays, shown gone). `TriggerPanel.tsx` puts the Card Types chips above From and To. The
  stored `types` is optional, so a rule without it reads as any type and an older editor's Card Moved panel, which
  spreads the trigger, keeps it through a save: no PROJECT_FORMAT bump (rules are not in the format's reads).
  `attention.ts` names each type, `named.ts` names it by the type's name, `sentence.ts` reads "for <types>".
- **Holders.** The `RulePart` paths are the api's (`steps.i.conditions.j`, `steps.i.then.j`) for both kinds, so a
  refusal inside a branch marks its step as one inside an If does. Add Action in a branch leaves out Create Card and
  the outgoing actions; at the top level the outgoing ones join the menu while the rule holds fewer than 5.
  Duplicate is greyed where the copy would pass a limit (`canDuplicate`).
- **Time rules.** The trigger list groups its kinds ("Something Happens to a Card", "A Time Comes Round"). Every is
  a SegmentedToggle; the week's chips run Monday first; Due In reads "Days Before It's Due". A rule saves with this
  browser's IANA zone (`timeZone`, the saver's), and the panel names it. The When card of a time rule with no
  conditions carries the one-line warning, the panel the full one. The first condition's label reads "For cards
  where". "Whoever triggered it" is left out of Assign and Send Email; an Assign added starts on the plan's first
  person. The Rules row adds "Next: Mon 9:00" (Today, Tomorrow, a weekday within six days, else the date) from
  `stats.nextAt` while the rule is on.
- **Webhooks.** The list is read once per builder, the first time an outgoing panel opens, and again when the
  Webhooks dialog it opened closes; Try Again after a failed read. A guest asks nothing (webhooks need an account).
  (Superseded: Connections is now a tab of the screen, see "The screen is the platform's".) The dialog held one Webhooks dialog, for **Add a Webhook…** and **Fix Webhook** (shown when `paused.webhook`
  is set), titled with the plan's name. The step's Preview header names the webhook ("To Launch Channel").
- **Templates.** The gallery's chips are the screen's own (not saved). A template opens as the target
  `{ view: 'rule', ruleId: null, template }`, built by `templateStart` with the outline's phases
  (`PlanContextValue.statusPhases`) and named by `freeRuleName`. Telemetry is `UI · Opened · AutomationTemplate.<id>`
  (an event has no value field); the site's catalogue declares the computed type and charts it as Automation
  Templates Opened.
- **Audit Trail.** A branch line wears its own mark (blue, a list tree; red when it failed on a card), and the lines after
  it that start with a card number are inset under it, the number in the card's weight (`insetLines`).
- **What is gone, in the Audit Trail.** `AutomationGone` (`{ kind: 'column' | 'type' | 'field' | 'person' |
'filter'; id; more? }`, types.ts) rides beside the text it explains: on a failed action line and an unheld condition
  line (`gone?`), on the run (`AutomationRun.gone`, with its `reason`) and on a pause (`paused.gone`). The engine
  fails a step on something the plan lost with `failGone(gone)` (set-value.ts), whose text is `goneLine(gone)`
  ("Field estimate_x is gone", the words `needLine` uses for agents); `Failed.gone` carries it through
  `planActions` (`{ failed, gone }`, a related card's `PlannedRelated.gone`) to the runner's `end(result, reason,
gone)`, the run's first related failure giving its own, and `store.settle(..., { webhook, gone })` to the pause.
  A condition's gone line is `goneLine(words, gone)` in conditions.ts, text `<words> (<id> is gone)`; one naming
  several gone of its kind (`goneOf`, each once) keeps the first as `id` and the rest in `more`, text
  `<words> (<id>, <id> are gone)` (`goneIdsWords`). A Card field
  the card's type lacks fails as gone when the plan lost it, else by the field's name. `settleWaiting` drops a
  stored `gone` with the reason it replaces. The editor's `goneText(text, gone)` (needs-words.ts) words each:
  a step line or reason keeps its start (`#12 `, `Failed on #12, #14: `) and says `GONE`'s one ("A field is
  gone"); a condition line keeps its words, the id (as a whole word) read as `a column no longer here` (person
  "Someone No Longer Here"), and ends "(a column is gone)", or for several each read so, ending "(2 columns are gone)". RunSteps (action and condition lines), RunRow's
  reason, TestOnCard's reason, RuleRow's Paused reason and Run Rule's toast use it; text without `gone` reads as
  stored. Size: a gone line adds `,"gone":{"kind":"field","id":"<id>"}` (32 bytes plus the id, measured) to the
  failed line and the run, so a failed run's row grows by 94 bytes for a 15-character id; no other run
  changes. `more` adds `,"more":[...]` (10 bytes plus 3 and the id for each further one) only to a condition
  line naming several gone, bounded by the condition's own list.
- **The gate.** `automationsGateFor` gives whoever could edit the whole plan (hydrated, not an embed, edit level,
  structure editable, no tab scope) a kind: `sync` on a plan kept Offline, `sign_in` for a guest on a server plan
  once sign-in has answered (`authLoaded`), else none; `automationsScopeFor` now also needs `signedIn`, so a guest
  never reads rules and never meets Only an Editor Can See Rules (the api's 403 for a guest, live in Phase 1). Either
  kind gives the footer an `AutomationsDoorContext` door without any `AutomationsContext`, so Run Rule and the list
  stay absent. The door opens the Share dialog's own gate, pulled out of `ShareOfflineGate` as
  `components/dialogs/SyncGateDialog.tsx` (header, `SyncProjectPrompt` with a `title`, Cancel held while syncing)
  and used by both; `AutomationsSyncGate.tsx` fills it with the spec's copy and is its own lazy chunk. Sync Plan is
  `syncToCloud`, waiting for the reader as Share's does; once synced the scope arrives and the same opening becomes
  the screen, as Share goes on to sharing. A guest's prompt offers Sign In instead (`signInHref`, a link styled as
  the Community section's Sign In to Share), back to the same page plus `?automations=1`, which the host reads on
  mount (as `?share=1`), opens the rules and drops from the address. Telemetry `UI · Opened · AutomationsOffline` or
  `AutomationsSignIn`.
- **Header band.** `HeroDialogHeader` from `@liveworkspace/ui/dialog-hero` (the platform's [dialog hero
  header](../../../../../liveworkspace/docs/specs/004-index/blueprints/dialog-hero-header.md)) with
  `automationsHeroArt` (`../packages/automations-ui/src/AutomationsHeroArt.tsx`: the dot grid fading toward the
  title, the cog and looping arrow in the bottom corners, the flow as its centre piece, the bolt as its glyph). The
  art is a module constant in the dialog's own chunk, so no other bundle carries it. While the builder replaces the
  header, a visually hidden `<h2>` keeps the dialog's name.
- **Labels.** The branch values' chips read Trigger Title, Trigger Number and Trigger Link
  (`AUTOMATION_BRANCH_VALUE_LABELS`).

## Agents and the CLI (Phase 3, Work Item #713)

Derived from the spec's "Agents and the CLI" and the API token bullet of "Who may do what".

### The api door (`apps/api/src/routes/automation-routes.ts`)

`gate(ctx, projectId)` lets a caller through when all of these hold, else 403 `automations_need_editor`:

| Caller                                        | Through                                                        |
| --------------------------------------------- | -------------------------------------------------------------- |
| signed in (`accountUserId`), no token         | when `gateEdit` passes for the whole plan (as Phase 1)         |
| API token (`ctx.token`, `verifiedUserId` set) | the same `gateEdit`, as the token's account                    |
| read-only API token                           | `GET` only (the list and `/runs`); any other method 403        |
|                                               | `read_only_token`, as the worker's choke point already answers |
| workbench session (`ctx.workbench`)           | never                                                          |
| guest, link visitor with no account           | never                                                          |
| tab-scoped grant, Participant, Viewer         | never (`gateEdit` for the whole plan fails)                    |

- `Gated` gains `ai: boolean` (`!!ctx.token`). A stamp made by a token is `{ by, at, ai: true }`
  (`AutomationStamp.ai?: true`, packages/items types.ts), on `made` for create and duplicate and on `edited` for
  create, save and duplicate; toggle and order write no stamp (as Phase 1). A person's save after an agent's writes
  a stamp without `ai`.
- Run Rule's and Test on a Card's manual event is `role: 'agent'` for a token, `'editor'` otherwise, so Who Did It's
  `{ role: 'agent' }` holds for an agent's Run Rule.
- `AutomationsListResponse` gains `people: { id, name }[]` (the plan's people as rules name them,
  `readAutomationPlan(…).outline.people`, read once by the list already): what an agent needs to name a person by
  name and to word a rule's people in its sentence. The editor ignores it.
- An outgoing action still needs an Editor of the whole plan: the gate is the one door, and a token's account is
  held to it as the person is. The webhooks themselves are the index's, listed only by that account.
- The editor's builder reads "Edited by <name> (Agent)" when `edited.ai` is set (`RuleBuilder.tsx`).

### The engine (`packages/agent-verbs/src/rules/`)

```
rule-state.ts      readRulesState(api, projectId) → { list: AutomationsListResponse, plan: PlanResponse }: the two
                   reads in parallel; rulesPath(projectId); readRuns(api, projectId, { rule?, limit })
rule-outline.ts    sentenceOutlineOf(state) → RuleSentenceOutline (types, statuses, people, tabs)
rule-names.ts      namedRuleBody(body, state) → AutomationRuleBody-shaped JSON with columns, card types, fields,
                   people and Form tabs given by name turned into their ids (an id, or a name the plan lacks, kept)
rule-ref.ts        resolveRule(ref, rules) → Found<AutomationListedRule>: id, then exact name (case aside)
rule-listing.ts    listedRule(rule, outline) (the list line), listedRun(run, refOf) (the run's card by `runCardRefs(items, types)`: its type's prefix, else the `ref` the run stored (`AutomationRun.card.ref`, set by automation-runner from the plan's types), `#N` for one gone from a run stored before refs; rule-read reads the cards only when a run names one), sentenceText(parts), ruleLine(listed)
rule-refusals.ts   ruleRefusalOf(err) → { code, message } | null: the api's code, its `path`, and the words
rule-changes.ts    applyRuleChanges(api, projectId, changes, state) → { applied, runs, refusal? }; RuleChange
index.ts           re-exports, from packages/agent-verbs/src/index.ts
```

- `listedRule`: `{ id, name, on, paused?, needsAttention?, trigger, sentence, lastRun, runsThisWeek, nextRun? }`;
  `sentence` is `ruleSentence(rule, outline)` joined, words and chips with one space; times are ISO.
- `RuleChange` = `add { rule }` | `set { rule, name?, trigger?, conditions?, steps?, chain?, timeZone? }` |
  `on|off|delete|duplicate { rule }` | `test { rule: string | body, card }` | `run { rule, card }`. `add` fills
  `conditions: []`, `steps: []`, `chain: false`, `timeZone: 'UTC'` when left out; `set` lays the given parts over the
  held rule's body. Each write answers the rule, which replaces the held one in the state, so a later change sees it.
  The cards are read (`GET …/items`) once, the first time a test or run names one.
- Applied lines: `+ rule <id> "<name>" (on|off)`, `~ rule "<name>" changed (on|off)`, `~ rule "<name>" on|off`,
  `+ rule <id> "<name>" (off, a copy of "<from>")`, `- rule "<name>"`, `? tested "<name>" on #12: <result>`,
  `> ran "<name>" on #12: <result>`, each write's line ending `, needs attention: …` when the saved rule does.
- Refusals: the api's body is read off `ApiError.body` for `path` and `message`. `automation_invalid`,
  `automation_value_unknown`, `automation_condition_unsupported` and `automation_step_unsupported` read
  "The api refused the rule at <path>: <message>." plus the code's words; the rest are words alone
  (`automations_need_editor`, `read_only_token`, `automation_name_taken`, `automation_rules_full`,
  `automation_not_found`, `automation_not_manual`, `automation_budget_spent`, `item_not_found`). Any other is
  `apiRefusalOf`'s; a 5xx throws.

### The MCP (`apps/mcp/src/rule-tools.ts`, `packages/agent-verbs/src/mcp/rule-schema.ts`)

- `mcpListRules` (read) and `mcpChangeRules` (destructive) in `packages/agent-verbs/src/verbs/mcp-tools.ts`,
  registered by `registerRuleTools(server, env)` from `apps/mcp/src/tools.ts`, after `change_card_types` in
  `MCP_TOOL_VERBS` (the order `verb-parity.test` holds the registered tools to).
- `list_rules` input `{ projectId, rule?, runs?, limit? }`; output `{ rules[], rule?, runs?, runsToday, runsPerDay,
count, url }`. `change_rules` input `{ projectId, changes[1..20] }`; output `{ applied[], runs?, url }`.
- The body's shape is a loose zod object (`name`, `trigger`, `conditions`, `steps`, `chain`, `timeZone`), its
  `.describe()` texts the whole format (`RULE_TRIGGER_FORMAT`, `RULE_CONDITIONS_FORMAT`, `RULE_STEPS_FORMAT`); the api's `readRuleBody` is the one check, so the tool
  and the api never disagree on what reads.

### The CLI (`packages/agent-verbs/src/verbs/rule.ts`)

`rule.ls`, `rule.get`, `rule.add`, `rule.set`, `rule.on`, `rule.off`, `rule.rm`, `rule.duplicate`, `rule.test`,
`rule.run`, `rule.log`, in `VERBS` after the thread verbs, the resource `rule` ("Automations rules: list, change,
test and run them") in `RESOURCES`; `add` and `set` read JSON from a file or `-` (stdin) as `type apply` does. The
CLI's `COMMAND_OF_TOOL` maps `list_rules` → `rule ls`, `change_rules` → `rule set`.

### Telemetry

`Mcp·Used·ListRules`, `Mcp·Used·ChangeRules` from `registerTool`; `Cli·Used·Rule<Verb>` from the CLI's counted
verbs. The liveworkspace site's liveplanner catalogue lists them (`liveworkspace/apps/site/app/telemetry/liveplanner/catalogue/connections.ts`
MCP_TOOL_METRICS, `liveworkspace/apps/site/app/telemetry/liveplanner/cli-commands.ts`).

### Tests

- api `automation-routes.test.ts`: every caller kind (owner, team, Editor link, token, tab Editor link, Participant,
  Viewer, guest, read-only token, Participant's token, workbench session, link visitor) against every route; a
  token's stamps carry `ai`; a token's Run Rule is an agent's to Who Did It; an outgoing action saved by a token
  whose account is an Editor of the whole plan, refused for one whose account is not.
- agent-verbs: each module to the package's thresholds (100%); `rule-listing.perf.test.ts` lists 50 rules within a
  CPU budget. **Measured**: 50 full rules (10 conditions and 20 actions each) list in 1.4 to 1.8 ms of CPU on an
  M-series Mac (the budget 20 ms), and naming a full rule's body takes 0.03 to 0.11 ms (the budget 5 ms). A call adds
  two api reads in parallel, never one a rule.
- mcp: the tool lists, annotations and telemetry suites name the two tools; a rule tools test drives both through
  a fake api.
- cli: the catalogue's examples route; a verb test per command through the fake api.

## Phase 3: AI actions (Work Item 713)

### Shapes (packages/items/src/automation/types.ts)

```ts
type AutomationAi =
  | { kind: 'ai'; task: 'summarise'; field?: string } // absent field: a comment
  | { kind: 'ai'; task: 'card_type'; set: boolean } // false: comment the suggestion
  | { kind: 'ai'; task: 'triage'; priority: boolean; labels: boolean }; // at least one true
type AutomationStep = AutomationAction | AutomationOutgoing | AutomationIf | AutomationBranch | AutomationAi;
// The step line a call made carries `ai: true` (the day's count reads it).
type AutomationStepLine = … | { kind: 'action'; ok: boolean; text: string; already?: true; ai?: true };
```

Constants beside Phase 2's: `AUTOMATION_AI_PER_DAY = 100`, `AUTOMATION_AI_STEPS_MAX = 3`,
`AUTOMATION_AI_SUMMARY_MAX = 600`, `AUTOMATION_AI_LABELS_MAX = 3`, and in `ai-steps.ts` the prompt's caps
(`AI_TITLE_MAX = 200`, `AI_DESCRIPTION_MAX = 2000`, `AI_CHECKLIST_ROWS = 20`, `AI_CHECKLIST_TEXT_MAX = 120`,
`AI_COMMENTS_MAX = 5`, `AI_COMMENT_TEXT_MAX = 400`, `AI_LIST_MAX = 50`) and output caps (`AI_MAX_TOKENS`:
summarise 300, card_type 40, triage 80). `ItemHistoryTag` gains `'automation_ai'`.

`validate.ts` reads `kind: 'ai'` through `readAiStep` (ai-steps.ts): an unknown task, a summarise field that is not an
id, card_type without a boolean `set`, triage with neither part on are `automation_invalid`; an AI step inside an If /
Else or a branch is `automation_step_unsupported` (`NOT_IN_IF`, `NOT_IN_BRANCH` gain `'ai'`); more than 3 at the top
level is `automation_invalid` at `steps`. An AI step counts as one action. `attention.ts` names a summarise field.

### Pure parts (packages/items/src/automation/ai-steps.ts)

- `planAi(step, index, walk)`: what `planActions` does for an AI step: the action counted, a `PlannedAi { step, ai,
line }` on the run (`PlannedWrites.ai`, present only when a rule has one, so every Phase 1 and 2 answer is
  unchanged), and a placeholder line the api settles.
- `aiCardInput(card, outline, comments)`: the card as sent (title, description, type and column names, checklist, the
  newest comments as the caller orders them), every part cut to its cap, empty parts left out; `planLabels(items)`: the labels the plan's cards use, most used first (ties by name), 50 at most.
- `aiRequest(task, input, lists)`: `{ messages: [system, user], response_format: { type: 'json_schema', json_schema:
{ name, schema, strict: true } }, max_tokens, temperature: 0 }`. The system message is fixed per task; the user
  message is `JSON.stringify({ card, choices })` alone.
- `readAiReply(raw)`: the reply's JSON object from any of the binding's shapes (`{ response: object | string }`,
  `{ choices: [{ message: { content } }] }`, a string), tolerating a fenced block; null when none parses.
- `aiOutcome(step, reply, ctx)`: the answer kept within the spec's bounds, as what the api writes (`{ comment, line }`
  or `{ patch, line, already }`), or `{ failed: reason }`. A summary (`plainSummary`): a string, control characters
  and markup (`<…>`, Markdown emphasis, headings, links and fences) stripped, whitespace collapsed, every link the
  card's own text lacks removed, cut at a word to 600; empty fails; into a field only a custom Text or Long Text field
  the card's type has. A card type: matched to the plan's types by name, case and spacing aside. Triage: priority one
  of `PRIORITIES` (case aside); labels matched to the plan's (case aside), deduped, the card's own skipped, 3 at most
  and within the card's 12, the rest dropped.
- `aiDryLine(step, outline, labels)`: Test on a Card's "Would …" line; `aiStepChip(step, fieldLabel)`: the
  sentence's chip (sentence.ts `stepChip` calls it).

### The api (apps/api/src/plan-room/automations/automation-ai.ts)

- `AutomationsAi = { run(model, inputs, options?) => Promise<unknown> }` is `PlanEnv.AI` (optional, the `[ai]` binding),
  `AI_GATEWAY` an optional var naming an AI Gateway (`{ gateway: { id } }` on every call).
  `AUTOMATION_AI_MODEL = '@cf/google/gemma-4-26b-a4b-it'`, `chat_template_kwargs: { enable_thinking: false }`,
  `AUTOMATION_AI_TIMEOUT_MS = 15_000` (a race with a timer, cleared after).
- `aiToday(sql, now)`: `SELECT COUNT(*) FROM automation_runs r, json_each(r.body, '$.steps') s WHERE r.at >= <UTC
midnight> AND s.value ->> '$.ai' = 1`, read into `RunState.ai` before a call when nothing is known yet or the
  room's `AutomationStore.aiAsks` moved since (another request asked; about 11 ms a read over a full day's log), with
  no await between the read and `markAiAsked(sql, runId, n)`
  (automation-log.ts), which writes the pending run row's body as `{ steps: [n × { ai: true }] }` so the call counts
  before its answer comes; the settled row replaces it with the run's lines, the same calls marked. Describe a Rule
  checks the count before each ask, its first too, after its plan reads. No
  schema step: the Audit Trail keeps every run of the day (at most 1,000 counted runs, under its 2,000).
- **Writes split at each AI step.** `planActions` cuts the run's writes at each top-level AI step into segments
  (`PlannedSegment`: the triggering card's one patch, its threads, the card it makes, its emails and mentions,
  Resolve Threads and the branches' related cards). The writes of the steps before the first AI step stay the
  `PlannedWrites` fields themselves (a rule with no AI step plans exactly as before); each `PlannedAi` carries
  `after`, the segment of the steps between it and the next AI step (or the end), planned from the card as the steps
  before it left it (`after.from`, the card `patchCard` rebases labels from). The run's created-card cap counts every
  segment's. Sends, turns and a Wait stay the run's own.
- The runner writes the first segment (`writeSegment`: `applyPlannedRun`, then each related card), then
  `runAiSteps` with an `after(p)` hook that writes `p.after` once that step answered or the day's cap skipped it; a
  refused write of the triggering card stops the run there, Failed with the write's reason, any later AI step "Not
  asked". At most four writes of the triggering card a run (three AI steps), each landing only when the steps before
  it did; measured by a perf test on a full plan.
- `heldCardSteps(lines, offset, from, to, skip)`: after a failed AI step, each card step's line after it (actions,
  branches and their related cards' lines; not the AI steps' or messages' own, which say "Not asked" and "Not sent")
  is settled `STEP_NOT_DONE` "Not done: a step before it failed" (`ok: false`). The run's reason is the first
  failure in step order: a related card's earlier failure, else the AI step's; a planned failure later in the rule is
  never reached, so its reason and `gone` drop.
- `runAiSteps(deps, input, planned, lines, offset, after?)`: after the first segment and its branches, before
  `sendMessages`.
  Per step: dry → the "Would …" line; after a failed step → the line `AI_NOT_ASKED` "Not asked: a step before it
  failed" (`ok: false`, nothing asked) and `failedStep` the first failed step's index (`failedLine` its line); no binding → `AI_NOT_SET_UP`;
  `state.ai >= 100` → that step's line `AI_CAPPED` and `skipped`, the next step going on; the runner folds `skipped`
  into the run's `capped` (as the addresses limit's), so a Wait still holds the run (**waiting**) and otherwise the
  result is **skipped** unless something failed (a skipped run still advances Assign in Turn, since its writes
  stand); `heldSends(sends, failedStep, lines, offset)` keeps the outgoing messages of steps before the failed one and
  settles the rest `SEND_NOT_SENT` "Not sent: a step before it failed" (`ok: false`); else the call marked (above), the card read again
  (`readItem`), its latest comments (`linksOfItem` home this plan, `readThreads`, newest 5 comments across them), the
  plan's labels (`listItems`, triage only), the call, `readAiReply`, the constraint, then the write:
  - summarise to a comment: `addComment(deps, rule, card, text, { ai: true })` (automation-writes.ts), the Comment
    carrying `ai: true` beside `automation`;
  - summarise to a field, card type set, triage: `patchCard(…, tag 'automation_ai')` with the run's `source`, so the
    events it causes chain as the rule's do (`patchCard` takes the card the patch was planned from and rebases a
    `labels` write onto the card as read for the write: the labels the step added and took off, applied to what is
    there now, `rebaseLabels`, so a person's label added meanwhile stays, as the run's own card writes and a
    branch's do); a patch that changes nothing is "Already so";
  - card type comment: `addComment`, "Suggested card type: Bug".
    The line is `{ kind: 'action', ok, text, ai: true }`; the first failure is the run's reason.
- Errors: `AI_NOT_SET_UP` "AI isn't set up here", `AI_FAILED` "The AI couldn't answer: try again later", `AI_SLOW`
  "The AI took too long to answer", `AI_UNREADABLE` "The AI's reply couldn't be read", `AI_CAPPED` "This plan has
  used its 100 AI steps today". Logged `[automations] ai` `{ task, ok, tookMs, reason? }`, the reason the line's own
  words (never the card's text or the model's answer).
- Telemetry: `reportServerEvent(env, 'Plan', 'Ran', 'AutomationAiSummarise' | 'AutomationAiCardType' |
'AutomationAiTriage')` per call, plus `AutomationAiFailed` on a failure after the call and `AutomationAiCapped`, each
  through `deps.defer`.
- The wake stops taking new triggers once it has run `AUTOMATION_WAKE_MS = 60_000` (wall time; three 15 s calls a run
  could otherwise hold a wake of 25 triggers for minutes); the rest wait for the next wake, at once.
- `wrangler.toml`: `[ai] binding = "AI"` and `[env.staging.ai] binding = "AI"`. Absent at run time (tests, a fork
  without it), every AI step fails "AI isn't set up here" and nothing else changes.

### Editor

- `StepAddButtons` lists **AI** after the other actions in + Add Action at the rule's top level, under its own heading
  ("AI", "100 a day per plan") with the sparkle on each row's tile (`StepTile` kind `ai`): Summarise Card, Suggest
  Card Type, Triage, left out once the rule holds 3 (`canAddAi` in rule-draft.ts) and never inside an If / Else or a
  branch. `step-defaults.ts` holds `AI_KINDS` and each one's first form (`defaultAi`).
- `apps/editor/components/automations/step-panels/AiStepPanel.tsx`: the task's panel. Summarise: **Write To** (a
  Select: A Comment, or one of the plan's custom Text and Long Text fields; a field the plan lost stays listed as "A field no longer here").
  Suggest Card Type: **Then** (Comment the Suggestion, Set the Card Type). Triage: **Sets** (chip toggles Priority and
  Up to 3 Labels; the last one on can't turn off). Each ends with the "Uses AI" note (`AiCostNote`): the sparkle,
  "Uses AI: counts toward 100 a day for this plan", that its writes are by Automation and marked Generated by AI, and
  that Test on a Card asks nothing. The step's card in the rule reads its chip and "Uses AI: counts toward 100 a day".
- `RunSteps` draws a line with `ai` with the sparkle (no Tooltip, "Generated by AI" for screen readers); `activity-timeline.ts` reads
  `automation_ai` as Automation and AI at once, so `CardActivity` shows the bolt author and the sparkle;
  `set-by-automation.ts` counts it as a rule's set; `comment-thread-parts` shows Generated by AI on an Automation
  comment that has `ai`.

### Tests

- items `ai-steps.test.ts`: every branch of the reader, the prompt (data never in the system message), each shape of
  reply, each constraint (injected text, made-up labels and types, links, markup, length), the dry lines; the prompt
  sizes measured for the cost table.
- api `automations-ai.test.ts` with a stand-in `env.AI`: each task end to end (writes, marks, tag, Generated by AI),
  no binding, a throwing model, a slow model (fake timers), an unreadable reply, a write refused after the call, the
  cap at 100 (counted from the Audit Trail, a failed call too), Test on a Card calling nothing, the gateway option.
  The refusals (an AI step in a branch or an If, a fourth one) are items' validate tests.
- editor `AiSteps.test.tsx`: the AI group in Add Action and its limit, each first form, each panel, the step's card
  and the sparkle line in a run; `AutomationAuthor.test.tsx` the Generated by AI mark on an AI action's comment.
- editor: the AI group in Add Action, each panel's states, the dry line, the sparkle line.

## Phase 3: Incoming Webhook (Work Item 713)

Derived from the spec's [Incoming Webhook](../automations.md#incoming-webhook). AI actions and the agent and CLI
tools are their own sections.

### Shapes (packages/items/src/automation)

```ts
type AutomationTrigger = … | { kind: 'incoming_webhook' };      // types.ts
type AutomationEventKind = … | 'incoming';                       // matches.ts; queued only by the hook route
interface AutomationEvent { …; webhook?: WebhookValues; cards?: number } // the values the rule names; how many
                                                                 // cards the call named, for the trigger line
type WebhookValues = Record<string, string | number | boolean>;  // incoming.ts, keyed by dot path
```

- `TRIGGER_EVENT_KINDS.incoming_webhook = ['incoming']`, which no write builds, so a plan whose only rules are
  incoming ones pays nothing on a save. `triggerMatches` hears an `incoming` event for its `ruleId` alone.
- `isPersonless(trigger)` (types.ts): a time trigger or `incoming_webhook`. validate.ts's person checks
  (Who Did It, `{ trigger: true }` assignees and recipients) run for every personless trigger, refusing with
  `automation_condition_unsupported` ("An incoming webhook has no person behind it to check").
- `INCOMING_WEBHOOK_PERSON = { id: 'incoming_webhook', name: 'Incoming webhook', color: AUTOMATION_COLOR }`: an
  incoming event's `by`, so `{{person}}` reads "Incoming webhook"; its `role` is `system` (never an Editor,
  Participant or agent, and nobody to assign).
- `incoming.ts` (pure): the constants `WEBHOOK_BODY_MAX = 16_384`, `WEBHOOK_CARDS_MAX = 10`,
  `WEBHOOK_CALLS_PER_MINUTE = 60`, `WEBHOOK_PATH_DEPTH_MAX = 5`, `WEBHOOK_PATH_NAME_MAX = 64`,
  `WEBHOOK_VALUE_MAX = 500`; `webhookPathOf(name)` (the segments of `webhook.<path>`, or null; a split and one
  anchored character-class test per segment, never a backtracking pattern), `webhookPathsIn(steps)` (every
  `{{webhook.…}}` the steps' text names), `webhookValues(payload, paths)` (each path read: a string cut at 500, a
  number, a boolean; anything else left out), `readHookBody(raw)` (`{ cards: number[] | null; payload }` or
  `{ error }`) and `runsWithoutCard(rule)` (no conditions; every step Create Card without `copy` or `linkField`, or
  `notify`). `incomingTriggerWords(cards)`: "Webhook received: 2 cards" / "1 card" / "no card".
- values.ts: `ValuePlace.webhook` makes `webhook.<path>` known; `ValueContext.webhook` fills it from the event's
  values (missing reads nothing); `ValueContext.cardless` makes every `card.…` value read nothing. Filling stays one
  pass, so a payload string is never read as a value. validate.ts passes `{ webhook: true }` to every text of an
  incoming rule (top level, If / Else and branch; Create Card's title too).
- sentence.ts: `AUTOMATION_TRIGGER_NAMES.incoming_webhook = 'Incoming Webhook'`; `triggerParts` reads
  `When a [Webhook Is Received]`.

### Storage (plan schema V20)

```sql
CREATE TABLE automation_hooks (
  rule_id      TEXT    PRIMARY KEY,
  hash         TEXT    NOT NULL,          -- hex SHA-256 of the whole secret, never the secret
  last4        TEXT    NOT NULL,          -- its last 4 characters, for "Ends in …Xf3k"
  made_at      INTEGER NOT NULL,
  used_at      INTEGER,                   -- the last verified call
  window_at    INTEGER NOT NULL DEFAULT 0,-- the rate limit's minute: when it started, and calls in it
  window_calls INTEGER NOT NULL DEFAULT 0
) WITHOUT ROWID;
```

A table of its own, so a rule's body (what every list, copy and file carries) never holds the hash. The step is
additive and `IF NOT EXISTS`. `AutomationStore.remove` deletes the rule's row; `insert` and `update` delete it when the
rule's trigger is not `incoming_webhook`. Copies and the plan's file never read the table.

### The secret

- `lwh_` + base64url(64 bytes from `crypto.getRandomValues`), 90 characters. **Why 64 bytes, not 32**: HMAC hashes a
  key longer than its 64-byte block first (RFC 2104 §2), so for a 90-character secret `HMAC(secret, body)` equals
  `HMAC(SHA-256(secret), body)`. The plan then stores only the SHA-256 and still checks a GitHub-style signature
  keyed with the secret itself. This holds only while the encoded secret is longer than 64 bytes: a shorter one is
  used as the key as it is, and every signature would fail. `automation-incoming.test.ts` pins both: a signature
  made independently with the raw secret (node:crypto) passes `provesSecret`, and `newHookSecret()` encodes to more
  than 64 bytes, so shortening `WEBHOOK_SECRET_BYTES` or the prefix fails loudly.
- Residual risk, stated: whoever reads the plan's own storage could sign calls with the hash (any HMAC scheme keeps
  key material server-side); the Bearer path still needs the secret itself.

### Routes

| Route                                               | Who                            | Answer                                      |
| --------------------------------------------------- | ------------------------------ | ------------------------------------------- |
| `POST /api/projects/:id/automations/:ruleId/secret` | the Automations gate, no token | 201 `AutomationSecretResponse` `{ secret,   |
|                                                     |                                | hook }`; 404, 409 `automation_not_incoming` |
| `POST /api/hooks/automations/:projectId/:ruleId`    | anyone holding the secret      | 202 `{ queued }`; 400, 401, 404, 405,       |
|                                                     |                                | 413, 415, 429                               |

- The listed rule (`AutomationListedRule`) of a saved incoming rule carries `hook: AutomationHookInfo`
  (`{ url, secret: { last4, madeAt, usedAt } | null }`, null before Make Secret); every other rule has no `hook`.
  `url` is `${appBaseUrl(env)}/api/hooks/automations/<plan>/<rule>`, so the panel shows the address before a secret
  is made.
- **The worker side** (`routes/automation-hook-routes.ts`), answered in index.ts before identity (as `internal`), so a
  `Bearer lwh_…` is never read as a person: path matching `/api/hooks/automations/<plan>/<rule>` exactly, ids of 1 to 200
  characters (`[A-Za-z0-9_-]`, one anchored regex, so the dispatch probe's vocabulary stays the projects'), else 404;
  then `WRITE_RATE_LIMITER` keyed `hook:<network>` (429), before anything else of the call is read; POST, else 405;
  `Content-Type` `application/json` (parameters allowed), else 415; a declared length past 16 KB, or a body that reads
  past it through the capped reader, 413. Then the plan's room: `PlanRoomRpc.incomingHook(planId, ruleId,
{ body, authorization, signature, timestamp })` (`timestamp` from `X-Liveworkspace-Timestamp`) answers `{ status,
body, retryAfter? }`, made into the response.
- **The room side** (`plan-room/automations/automation-incoming.ts`, `verifyHookCall` then `acceptHookCall`): a room
  with no stored schema answers 401 without making one. Otherwise, in order: the rule (on, `incoming_webhook`) and its
  hook row, else 401; the proof: Bearer → `timingSafeEqual(sha256hex(sent), hash)`; else signature →
  `timingSafeEqual(hmacHex(hashBytes, "<timestamp>." + body), sent)` (`@liveworkspace/index-app/timing-safe`), then
  the timestamp within 5 minutes of now; a missing row still hashes the sent value against a fixed dummy so the work
  is the same; a signature the rule took in the last 10 minutes (`hookReplayed`, `automation_hook_seen`, V42) is a
  replay; else 401. Then the minute window
  (`window_at + 60 s > now` and `window_calls >= 60` → 429 with `Retry-After`), in ONE `UPDATE … RETURNING` that also
  stamps `used_at`; then the day's budget (`runsToday >= 1000` → 429 until UTC midnight); then `readHookBody` (400);
  then the signature kept (`takeHookSignature`), with no await since the replay read; the named numbers to cards (`SELECT id, item_key FROM items WHERE plan_id = ? AND item_key IN (json_each)`, then
  the Trash left out); the events, id `w:<call uuid>:<card id | ->`, `kind: 'incoming'`, `by:
INCOMING_WEBHOOK_PERSON`, `role: 'system'`, `ruleId`, `webhook: webhookValues(payload, webhookPathsIn(rule.steps))`,
  `cards: named count`; `enqueueStatement` (the queue's cap) and `hook.queued(dropped)`; 202 with the inserted count.
- Logs: `[automations] hook` `{ answer: 'accepted' | 'unauthorized' | 'rate_limited' | 'budget' | 'invalid',
queued }`, never a secret, a signature, a hash or the body.

### Runner additions

- `triggerLine`: an `incoming` event reads `incomingTriggerWords(event.cards)`, with no `by`.
- An `incoming` event with `cardId: ''`: `runsWithoutCard(rule)` false → **skipped** "No cards named: this rule's
  steps need a card"; true → the run goes on with a blank card (`cardlessCard()`: no id, no fields), conditions none,
  `cardless: true` and the payload's values on the plan context, `card: null` on the run, the sends' `card: null`
  (the platform's contract allows it), the link the plan's own (`planUrl`).
- `[automations] run` gains `trigger: rule.trigger.kind`.
- Test on a Card of an incoming rule: an `incoming` event on the chosen card, `cards: 1`, no values.

### Editor

- `TriggerPanel` groups its kinds under "Something Happens to a Card", "A Time Comes Round" and "Another Tool Sends
  It" (Incoming Webhook), and draws `../packages/automations-ui/src/step-panels/IncomingWebhookPanel.tsx` for it: **Address** (the URL in a
  monospace field with Copy; before the first save, "Save the rule to get its address."), **Secret** (Make Secret, or
  "Ends in …Xf3k · Made 2 days ago · Last used 3 min ago" with Regenerate behind `ConfirmPopover`), the once-shown
  secret (a monospace field, Copy, "You won't see it again. Keep it where the other tool keeps its passwords.",
  Done), what it runs on (the `runsWithoutCard` line), and **How to Send** (an accordion, closed: a curl with the
  header and one with the signature). The rule's id and hook come from `IncomingRuleContext` (incoming-rule.tsx),
  provided by RuleBuilder; the call is `makeHookSecret` in automations-client.ts.
- `ValueTextField` reads `useIncomingRule().incoming` and its Insert a Value popover adds **Webhook Field…**: a line for the path
  (checked by `webhookPathOf`) with Insert and Back (`WebhookPathForm`). A webhook value's chip reads its path.
- Personless rules (time and incoming) leave out "whoever triggered" in Assign and Send Email, as time rules do
  (`isPersonless`).
- Telemetry: `Plan · Created | Changed | Copied · AutomationSecret`.

### Tests

- items: incoming.ts (paths, values, body, cardless, words), validate (webhook values only in incoming rules;
  person checks), values (fill, cut, missing, `{{card.title}}` in a payload stays literal, cardless), matches,
  sentence; to the package's 100% branches.
- api, `automations-incoming.test.ts` (security, through the real worker): wrong secret; old secret after Regenerate;
  off, paused, deleted and re-triggered rules; unknown rule and plan; missing auth; bad signature; a signature over a
  changed body; the compare is `timingSafeEqual` (spied); the secret absent from every response after Make Secret,
  from the list, the Audit Trail and every log line; body over 16 KB (declared and streamed); wrong content type;
  the 61st call in a minute (429, Retry-After) and the next minute; a payload with `{{card.title}}` and `<script>`;
  a 5-deep and a 6-deep path, a 16 KB string; cards from another plan and unknown numbers; the hash never in a list,
  a rule body or a file; the secret route's role tests (Owner, team, Editor link, tab Editor link, Participant,
  Viewer, API token, guest). The V20 step in plan-schema.test.ts.
- perf, `automations-incoming.perf.test.ts`: verifying a signature over a 16 KB body and filling a rule's values from
  it, inside `cpuBudgetMs` (`@liveworkspace/vitest-config/cpu-time`).
- editor: the panel's states (unsaved, no secret, made, revealed, regenerate confirm), Copy, Webhook Field….
- help: "Start a Rule from Another Tool" in plan/automations/page.mdx.

## The screen is the platform's (stage 3 of Automations everywhere)

The Automations screen, the builder, the pickers, Insert a Value, the Templates gallery, Describe a Rule, the Audit
Trail, the reader's sheet, the client and the list are `@liveworkspace/automations-ui` (`../packages/automations-ui`),
built once for every app: [the platform's blueprint](../../../../../liveworkspace/docs/specs/018-automations/blueprints/ui.md)
names its files and its seam (`AutomationsKit`). Where a section of this blueprint names one of those files, it is
that package's (`../packages/automations-ui/src/…`); what the section says it does still holds, for every app.

What stays in `apps/editor/components/automations/` is the plan's own:

| File                                                                                                                                                             | Holds                                                                                                                                                                                                                                   |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `plan-kit.tsx`                                                                                                                                                   | `PLAN_AUTOMATIONS_KIT`: the plan's kinds, panels, pictures, sentence, values, templates, Test on a Card, the Audit Trail's card, the GitHub view                                                                                        |
| `plan-plumbing.ts`, `plan-client.ts`, `plan-words.ts`                                                                                                            | the words, the routes as the screen calls them, each telemetry event written out; pick and refusal words, Describe a Rule's examples                                                                                                    |
| `PlanAutomationsHost.tsx`                                                                                                                                        | the platform's host with the plan's plumbing, its lazy screen and gate, and `apps/editor/components/automations/github/GithubReturn.tsx`                                                                                                |
| `PlanAutomationsScreen.tsx`, `PlanAutomationsGate.tsx`, `PlanRuleSummarySheet.tsx`                                                                               | the lazy chunks: the dialog with the kit, the sync gate, the reader's sheet                                                                                                                                                             |
| `plan-screen-parts.tsx`                                                                                                                                          | the GitHub seam's provider, the boards' email addresses, the Preview, the GitHub fix after Needs Attention                                                                                                                              |
| `automations-client.ts`, `use-automations.ts`, `rule-draft.ts`, `automation-glyphs.tsx`                                                                          | the platform's client, list, edit ops and glyphs, bound and typed for a plan                                                                                                                                                            |
| `trigger-groups.ts`, `action-groups.ts`, `step-defaults.ts`, `TriggerScene.tsx`, `ActionScene.tsx`, `TemplateScene.tsx`, `template-scenes/`                      | the plan's kinds, their lines, first forms and pictures                                                                                                                                                                                 |
| `step-panels/`                                                                                                                                                   | the plan's own panels: the trigger's fields, conditions, card actions, AI steps, the branch, Due In, Overdue and Card Stuck (Scheduled's fields, Wait, a message step, Incoming Webhook and the email panel's frame are the platform's) |
| `TestOnCard.tsx`, `use-run-rule.ts`, `RunRuleMenu.tsx`, `run-lines.tsx`, `StepPreview.tsx`, `needs-words.ts`, `value-insert-options.ts`, `automation-outline.ts` | Test on a Card, a card's Run Rule, a branch's inset lines, the Preview, Needs Attention's words, the values, the outline                                                                                                                |
| `github/`, `email-addresses.tsx`, `AutomationAuthor.tsx`, `PendingStarterRules.tsx`, `set-by-automation.ts`                                                      | GitHub, Email Received's addresses, a rule's name on a card, starter rules                                                                                                                                                              |
| `test-kit.ts`, `test-fixtures.ts`                                                                                                                                | tests only: the kit where no provider stands, the fixtures                                                                                                                                                                              |

Changed with the move, in every app: **Connections** is a tab of the screen (the Webhooks dialog is gone, with the
workbench's `ItemWebhooksDialog` and its gate); a message step's panel picks a **connection** and **Add a
Connection…** opens that tab with the rule kept (Back to Rule); a rule paused on one offers **Fix Connection**.
Test on a Card keeps its name here; the platform's is Test Rule. `plan-automations-lazy.test.ts` holds the editor's
first load to the door.

## Editor

- `ChromeControls` takes `onOpenAutomations?` and `automationsAttention?` (the amber dot); the editor passes them
  only when `canEditWholePlan && !isOffline`. Phone: icon-only 40 px target, as Search.
- The dialog uses the shared Dialog shell and `@liveworkspace/ui` primitives (Button, Switch, Tooltip/HoverCard,
  EmptyState, MenuActionRow); colours from the theme (slate surfaces, brand violet); Title Case everywhere.
- Pickers read the plan outline the editor already holds (types, statuses by board, fields, people).
- History: `CardActivity` renders tag `'automation'` with the bolt glyph, "**Automation**" and `by.name` (the rule).
  Comments by `id === 'automation'` render the bolt avatar and the violet card. The item panel's **Set by Automation**
  chip reads the panel's loaded history.
- `ItemPanelMenu` gains **Run Rule** (submenu `RunRuleMenu`) for an Editor when a manual rule is on.

## Tests

- items: each module to 100% branches; validate refuses every limit and kind; planActions folds patches and marks
  Already so; values fill and refuse unknowns; a two-rule loop test at the pure level (chain counting).
- api: routes' role tests (Owner, team, Editor link, tab-scoped Editor, Participant, Viewer, API token); the queue
  enqueues nothing when no rule is on (count statements); exactly once under a repeated wake; the chain stops at 5;
  pausing after 10 failures; the budget; a 50-rule plan's save path timed (`automations.perf.test.ts`, CPU budget).
- editor: each component's states (empty, list, paused, needs attention, builder steps, panels, test result, run log
  rows), the footer button's role gating, the card menu.
- help: an Automations article in liveworkspace/apps/help, its figures, the repo-paths and ui-labels tests.

## Add an Action picker and screen motion

The spec's "The rule builder" (Add an Action) and "Motion".

- `AddActionDialog.tsx`: the picker on the shared `Dialog` (size `3xl`, 60rem, with three columns of tiles from `lg`; `phoneSheet`). `action-groups.ts` holds the
  groups (`ACTION_GROUPS`: id, name, kinds), each kind's line (`ACTION_LINES`) and `pickerGroups(body, holder)`,
  which returns the groups for where the action goes: Other Tools and AI only at the top level, Create Card left out
  of a branch, and a group the rule has filled kept with its `full` reason (`canAddOutgoing`, `canAddAi`). The
  search matches a kind's name and line, case-folded, over 17 kinds at most, so it filters on every keystroke without
  a cost worth guarding. Arrow keys move a roving focus over the tiles in reading order (`Left`/`Right` by one, `Up`/`Down` by
  the grid's column count, read from the grid's computed columns); Enter picks.
- `StepAddButtons`: + Add Action (top level and in a holder) opens the picker; + Add Condition stays a menu (five
  kinds).
- Motion reuses the shared theme's utilities (@liveworkspace/tailwind-config theme.css), so it keeps to the motion
  budget and reduced motion with nothing new: `lvd-cascade` on the Rules list, the Audit Trail, the template grid, the
  picker's groups and the builder's step list (a list re-keyed on its filter remounts, so it cascades again; a new
  step mounts and rises alone); `animate-view-forward` on the builder and `animate-view-back` on the list it returns
  to; `animate-fade-in` on a tab's content (keyed on the tab) and the step panel's body (keyed on the step).
- `ScreenTabs`: the active underline is one absolutely placed bar moved by `transform` and sized to the picked tab's
  measured box (a layout effect, re-measured on resize and when the Rules count changes), over `duration-short`.
- Tests: the picker's groups for the top level, an If / Else list and a branch, the full-group reasons, search and
  its empty state, keyboard picking, and that picking calls `addAction` and closes.

## Template tiles: the living preview

- `TemplateScene.tsx` draws each template's scene (`SCENES`, keyed by template id, one small component each) from
  shared parts (`SceneColumn`, `SceneCard`, `SceneAvatar`, `ScenePill`, `SceneBubble`); every template id must have
  one (a type-level `Record<AutomationTemplateId, …>`, so a new template fails to compile without its scene).
- A move across columns is `NEXT_COLUMN` or `PREV_COLUMN` (scene-parts.tsx): one card slot, `100% + 20px` (the
  column's two 6px paddings and the stage's 8px gap; the column's ring is a shadow and takes no room). `Column` is
  `backdrop-blur`, so it is its own stacking context and the moving card's `z-10` reaches only its own column: a
  column holding an `.ats-drag` part is raised (`has-[.ats-drag]:z-10`), so the card it sends into a later column
  paints over that column's translucent surface. What a moving card gains stays inside the column it lands in: a
  Today pill sits inside the card's right edge (`right-1`), and a corner badge reaches at most `-right-1` past it,
  within the column's 6px padding.
- The motion is CSS only, in `../packages/automations-ui/src/automation-scenes.css` (the platform's, which every
  editor imports; a content illustration under motion.md, so its durations live there): `.ats-in` parts appear, `.ats-out` parts leave and `.ats-mv` parts move, on
  `[data-template]:hover` and `:focus-visible`, staggered by `--ats-d`. `(hover: none)` and reduced motion show the
  end state with no transition.
- `TemplatesGallery`: each tile is the scene over the body; the grid is `lvd-cascade`, keyed on the chip, so a chip
  change cascades the tiles in again.

- `ActionScene.tsx` draws each action's picture for the picker's tiles (`ACTION_SCENES`, a `Record<AddKind, …>`, so a
  new kind fails to compile without one) from the same `scene-parts.tsx` as the template scenes; the group sets the
  tone (`ACTION_GROUP_TONES`: the card groups blue, Labels, Flags and Timing orange, Checklists, Links and People emerald, Comments, Other Tools and AI violet). The
  scene CSS plays on `[data-action-tile]` as on `[data-template]`, never on a disabled tile.
- Ten more templates (the spec's table), and an **AI** category. `templates.ts` fills them by role with two more
  finders (`reviewStatus`, a column named like Review; the first to-do column), and `picksLeft` now also marks an
  empty Column condition, an empty Move to Column and an empty Create Card type.
- `ActionPanel`'s Action field is the action's tile and **Change**, opening `AddActionDialog` in its change mode
  (`mode: 'change'`, `current`): the groups for an If / Else list or a branch (`pickerGroups(null, …)`, so nothing
  reads as full), the current tile badged. It replaces the select.

## The actions after Phase 3

Change Card Type, Set Colour, Restore From Archive, Copy Card, Add a Checklist, Link Cards, Mention Someone, Resolve
Threads and Wait (spec "Actions", "Wait").

- **Change Card Type maps fields** (item-types.md "Changing a card's type"): `plan-actions.ts`'s `set_type`, once
  `plan.retype` changed the card, writes `typeChangeFields(plan.card.fields, from, to)` (`card-retype-fields.ts`)
  through `plan.write`, so the mapped values ride the same patch and a later step reads them as the new type's; the
  AI step's Set Card Type (`ai-steps.ts`) returns `withTypeChangeFields(card, { type }, types)`. The editor's writes
  (`usePlanItemWrites`: `patchItem`, `patchItems`, `moveItem`, `moveItems`) and agents' `change_items` `set`
  (`agent-verbs/src/plan/item-changes.ts`) add them the same way.
- **Map Fields** (item-types.md "Explicit mappings"): `set_type` takes `map?: { from, to }[]` (1 to
  `AUTOMATION_TYPE_MAPS_MAX` = 13, each `to` once, `to` a custom field id or `description`; absent on older rules,
  which read as before). `validate.ts` refuses a repeated target (`steps.N.map.K.to`); `named.ts` names `from` across
  every type and `to` within the step's type first; `attention.ts` needs each field; `sentence.ts` reads
  "Change to Work Item (Solution to Description)"; `rule-format.ts` describes it for MCP `change_rules`;
  `plan-actions.ts` passes the map to `typeChangeFields`. The editor's `SetTypePanel` (`CardActionPanels.tsx`) hosts
  `TypeFieldMapEditor.tsx`: a row per mapping (From: every type's custom fields, grouped by type; To: the new type's
  fields that can take it and Description), **Add Mapping**, and a remove button per row.
- **Shapes** (`packages/items/src/automation/types.ts`): `set_type`, `set_colour` (`#rrggbb` or null), `restore`,
  `copy_card` (`status?`), `add_checklist` (`items`, 1 to 20), `link_card` (`field`, `to: {card} | {trigger}`),
  `mention` (`to`, `text`), `resolve_threads`; and the step `AutomationWait` (`hours`, 1 to 720). `validate.ts` reads
  them: no Wait or Copy Card in a branch, no Wait in an If / Else, at most 3 Waits, `{trigger}` links inside a branch
  only, Copy Card counting as the run's one new card.
- **Planning** (`plan-actions.ts`): Change Card Type sets the patch's `type` (`Plan.retype`) after checking the column
  suits it; Set Colour writes the type's colour field (`colourFieldOf`); Add a Checklist appends the rows the card
  lacks by text, each filled in and cut to `ITEM_CHECKLIST_TEXT_MAX`; Link Cards writes the Card field and refuses a Blocked By loop (`blockingCycleOf`, so a rule with one
  reads the plan's cards); Copy Card plans a `PlannedCard` of the card's type and fields; Mention Someone and Resolve
  Threads plan `mentions` and `resolve`. A Wait ends the plan with `wait: {hours, from}`; `planActions(…, {from})`
  goes on from a step and `{through: true}` (Test on a Card) plans past every Wait.
- **Writes** (`apps/api/…/automation-writes.ts`): the patch carries `type` (a move too); a mention is a thread by
  Automation whose comment names the person in `mentions` (the Inbox reads it), and an email through
  `notifyMentions`; Resolve Threads resolves each of the card's threads through `writeThread` as the system.
- **Wait** (`automation-waits.ts`, the plan schema's step V22 `automation_waiting`): a run that reaches a Wait does
  its writes, settles as `waiting` with `waitsUntil`, and is held under its run id with a `resume` event (the step to
  go on from, the rule's `edited.at`, the hours waited, the run's id). `AutomationSchedule.restoreTimes` takes the
  earliest of the time triggers' and the waiting runs' moments, so the alarm wakes for both; `runWaits` queues each due
  run's resume event (or settles the run Skipped when its rule went, turned off or changed). A rule write that turns
  the rule off (Pause too), deletes it or changes it (a new `edited.at`) settles its waiting runs Skipped at once
  (`AutomationStore.update`/`remove` through `stopWaits`), so turning it on again never brings one back. The runner runs a resume
  on its one rule from that step, its trigger line "After waiting 2 days", Skipped when the card is gone, No Match when
  the conditions no longer hold, and settles the waiting run Done. A resume that never ran (its rule off or gone by
  the wake, the day's budget spent) settles the waiting run Skipped with why in the same wake, so none shows Waiting
  past its time. A derived trigger's resume (Card Unblocked, Related Cards Done, Column Over Limit) runs on the card
  it names, never worked out again. At most 500 wait.
- **Editor**: the picker's groups (`action-groups.ts`) are one thing each: Cards, New Cards, Archive, Labels, Flags, Checklists, Links, People, Comments, Timing, Other Tools and AI; each
  kind has a glyph, a default (`step-defaults.ts`), a scene (`ActionScene.tsx`) and a panel (`CardActionPanels.tsx`,
  `ChecklistActionPanel.tsx`, `LinkCardPanel.tsx`, `WaitPanel.tsx`, Mention in `TextActionPanel.tsx`). The Audit Trail
  shows Waiting in sky blue with "Goes on Mon 9:00".
- **Tests**: validate (each shape and refusal), plan-actions (each action, Already So, a Wait's `from`/`through`), the
  runner (a Wait held, resumed, rule changed, card gone, conditions no longer hold, the 500 cap), the writes (type
  patch, mention thread and email, resolve), and the editor's picker groups and panels.

## The Pick a Trigger picker

- `../packages/automations-ui/src/tile-picker/TilePicker.tsx` is the pickers' one shell (the forms builder's Add a Question gallery
  uses it too): `HeroDialogHeader` with the art passed in (`addActionHeroArt` from
  `AddActionHeroArt.tsx` for Add an Action, `automationsHeroArt` for Pick a Trigger; the centre piece at 4.5rem, as
  only the close stands beside the title), the search, the rail or
  chips, the grouped tile grid with its arrow keys, the empty state and the Current badge. Tiles carry
  `data-picker-tile`, which `automation-scenes.css` plays on hover. `../packages/automations-ui/src/tile-picker/tile-scene.tsx` holds the tiles'
  stage (`TileStage`: the tone's wash and fading dots), the tones and the moving-part helpers (`at`, `after`),
  which `scene-parts.tsx` re-exports. `AddActionDialog` and `ChangeTriggerField` map
  their groups into it.
- `trigger-groups.ts`: `TRIGGER_GROUPS` (card, time, tools), `TRIGGER_LINES` and `freshTrigger`; `TriggerScene.tsx`
  draws each trigger's picture (card triggers violet, time blue, tools emerald) from `scene-parts.tsx`.
- `ChangeTriggerField` replaces the When panel's select: the trigger's tile, name, line and **Change**. Its button,
  and `ChangeActionField`'s, is named by `aria-label` ("Change Trigger", "Change Action") and described by the name
  beside it, never by the field's `<label>` (which would name it "Trigger"); `LinkCardPanel`'s card button likewise
  ("Pick a Card", "Change Card"), its chosen card "A card no longer here" when the plan lost it.
- `StepCard`'s select button is described (`aria-describedby`) by the step's chips, so each "Then" reads apart.
- `RunRow`'s chevron spreads its hit area over the row (`after:absolute after:inset-0`, as `StepCard` does), so a
  click anywhere on the row opens it; its name says which run ("Expand run: <rule>, #<key>").

## The triggers after Phase 3

- **Shapes** (`types.ts`): `card_archived`, `card_restored`, `checklist_completed`, `threads_resolved`, `mentioned`
  (`people?`), `card_unblocked`, `related_done` (`related: 'children' | 'linked'`), `column_limit` (`status`, `limit`
  1 to 500) and the time trigger `stuck` (`days` 1 to 90, `at`, `statuses?`).
- **A card put back** (`automation-queue.ts` `eventsOfWrites`): a create tagged `undo` (the create route's
  `restores`, a bulk sync's `putBack`) makes no event, so an undo of a delete never starts Card Created (its rev is 1
  again, so its run id would otherwise collide with the first making's, or run on a rule made since).
- **Field Changed's fields** (`outline.ts` `changeNeverHeard`, `unheardFields`): a Time Spent Duration, a Votes,
  Comments or Calculated field (or one with a `calculation`), and the built-in `votes` and `comments`. The create
  and save routes (`bodyOf`) read the plan head's types only for a `field_changed` rule and refuse the first such
  field, 400 `automation_invalid` at `trigger.fields.N`; `ruleNeeds` adds "Field Changed never hears {name}"; the
  editor's When panel offers `fieldChangeFields` (outlineFields less those), as do Set Field's and Clear Field's
  panels; the run (`plan-actions.ts` `setField`) fails a Set or Clear Field on one, "{name} is never set by a rule"
  ("cleared"), after a Calculated field's own "{name} is worked out, never set".
- **Events** (`matches.ts`): `eventOfWrite` makes `archived` and `restored` events (the Trash stays quiet) and marks a
  `changed` or `moved` event `checklistDone` when the write ticks the last item. The thread routes queue `resolved`
  when a resolve leaves the card with no open thread (`SUM(open_comments) = 0` over its links), and a comment event
  carries `mentioned` (the mentioned people's person ids).
- **Worked out at run time** (`derived.ts`, `derivedTargets`): Card Unblocked hears a card moving into a done column
  or archived while still open (a done blocker freed its cards when it finished) and answers the cards it blocks that have no open blocker left; Related Cards Done hears a card moving
  into a done column and answers the cards it belongs to (its parents, or the cards whose Card fields hold it) whose
  related cards are all done; Column Over Limit hears a card created in or moved into its column and answers that
  card when the column now holds exactly limit + 1, or, past that, when the card is the (limit + 1)th of the
  column's live cards by `itemStatusSince` (then key): several in before one wake run it once, on the card that tipped
  it. Answered cards go in number order, at most `AUTOMATION_DERIVED_CARDS_MAX` (100), so a blocker of 2,000 cards
  runs each rule on 100, not 2,000 (`automations.perf.test.ts`); `derivedFound` gives the count before the cut, and
  past it the wake settles one Skipped line per rule and event, "Ran on 100 of 340 cards: at most 100 a move"
  (`derivedCapped`, id `derivedLineId(rule, sha256 of the runs' ids)`, so events reaching the same moments say it once; the Audit Trail's own line, it spends none of the day). The runner reads the plan's cards for such an event
  only when a rule on hears one; a branch or Link Cards reads them through `cardsNow`, again only once the store's
  `items_rev` has moved, so a wake of 25 triggers past 50 such rules reads them once while nothing writes. A run's own
  card writes go into the cards held through its relay (`noteWrite`), each only when it landed one rev past them (no
  write from elsewhere between), so a wake whose every run writes still reads them once (7,530 ms to 690 ms of CPU
  for 1,000 writing branch runs over 2,000 cards); any other write leaves them at their rev, and the next branch reads
  afresh. A move's place at the end of its new column (`patchCard`) comes from the same cards (`WriteDeps.cards`), so a
  branch moving 100 related cards reads the plan's cards once, not 100 times (910 ms to 85 ms of CPU over 2,000
  cards). Card Unblocked and Related Cards Done run the rule on each answered card under
  `d:${card.id}:${sha256(moment)}`, the moment (`derivedMoments`) being the card's blockers, children or linked cards
  as sorted `id@rev`, so two events read against the same cards make one run id. Column Over Limit runs under
  `${event.id}>${card.id}`, once per wake per rule and set of card ids in the column (`RunState.tipped`): every event a
  wake reads sees the column as it is then, and the rule's own write to the tipping card moves its rev on.
- **Card Stuck** (`time-cards.ts`): daily at its time, the live cards outside done columns (in its columns, when
  named) whose `updatedAt` is at least `days` before the moment, the run id `k:${rule}:${card}:${updatedAt}`.
- **Editor**: `trigger-groups.ts` gains Comments and Links; each trigger has a scene (`TriggerScene.tsx`) and its
  narrowing in the When panel (people for Someone Mentioned, the relation for Related Cards Done, the column and
  limit for Column Over Limit, days and columns for Card Stuck in `TimeTriggerPanel`).

- **Template scenes** live in `apps/editor/components/automations/template-scenes/` (`first.tsx`, `board.tsx`,
  `linked.tsx`, `github.tsx`); `TemplateScene.tsx` maps each template id to its scene.

## Trip Planner's templates (Work Tracker 1183)

- `flag-due-soon` (Due Dates): `due_in` 3 days at 9:00, a Column condition not in the done columns (left out when the
  plan has none), Flag and a comment naming `{{card.assignee}}`. No picks.
- `done-on-checklist` (Status): `checklist_completed`, Move to the first done column (else a column pick at
  `steps.0`). Both ids sit before the GitHub ones in `AUTOMATION_TEMPLATE_IDS`; their tiles reuse the Flag Blocked
  scene and a new `DoneOnChecklist` scene.
- Trip Planner's starters: `Starter.narrow` (`template-starter-rules.ts`) fits `done-on-checklist` to To Pack and
  Packed.

## GitHub templates (Work Tracker 806)

The spec's six GitHub rows of the Templates table, on the GitHub triggers of github-pull-requests.md part 4.

- `packages/items/src/automation/templates.ts` is now three files: `template-kit.ts` (the plan a template reads, the
  categories, ids and picks, and the role finders), `templates-github.ts` (`GITHUB_TEMPLATES`) and `templates.ts` (the
  rest, `AUTOMATION_TEMPLATES` ending with the GitHub ones, `picksLeft`, re-exporting the kit's public names). The
  category `github` ("GitHub", last of
  `AUTOMATION_TEMPLATE_CATEGORIES`) and the ids, appended to `AUTOMATION_TEMPLATE_IDS` (telemetry reads the list, so
  the site's Templates Opened chart gains them with no change of its own):
  - `review-on-open`: `pull_request_opened`, Move to `reviewStatus` (else a column pick at `steps.0`).
  - `done-on-merge`: `pull_request_merged`, Move to the first done column, then Set Field `finishDateField` to today
    (a column pick at `steps.0`, a field pick at `steps.1`, each only when the plan lacks it).
  - `flag-failing-checks`: `pull_request_checks` failing, Flag and a comment naming `{{card.assignee}}`. No picks.
  - `tell-checks-pass`: `pull_request_checks` passing, Unflag and a Mention of the assignee. No picks.
  - `back-on-close`: `pull_request_closed`, a not-in-done-columns Column condition (left out when the plan has no
    done column), Move to `inProgressStatus` (else a column pick at `steps.0`) and a comment.
  - `merged-to-slack`: `pull_request_merged`, Post to Slack with an empty webhook (a webhook pick at `steps.0`).
    None writes Who Did It or "whoever triggered", so each passes `checkPersonless`.
- `TemplatesGallery.tsx` reads `useGithubAutomations()?.enabled`: false (or outside the dialog) drops the `github`
  chip and its templates from All alike. The tile's tone is `TONE[id]`.
- `apps/editor/components/automations/template-scenes/github.tsx`: one scene per GitHub template, from `scene-parts.tsx`'s pull request pill
  (`PrPill`, `PR_PILLS` and the state marks, moved there from `TriggerScene.tsx`, which now imports them): the
  card's pill turning state, then what the rule does (the card sliding a column, the flag, the comment or the
  mention, the Slack message).
- The round trip keeps a template's picks: `GithubAutomations.keepDraft(body, picks)` and `draft()` answer a
  `KeptRule` (`{ body, picks }`, `github-hash.ts`); `keepGithubDraft` stores it whole and `takeGithubDraft` reads
  `picks` back only as a list of `{ path, pick }` strings (anything else is dropped, never the body). The target
  `{ view: 'rule', kept, keptPicks }` hands them to the builder as `picks`.
- Tests: `templates.test.ts` (each GitHub template's fill on a full and a bare plan, the api taking each once filled,
  the agents' round trip), `AutomationsTemplates.test.tsx` (no GitHub chip or tiles without `githubEnabled`; the chip
  and its six tiles with it; a GitHub template on a plan not connected opening on When with Connect GitHub First;
  nothing for a non-Editor, whom the screen refuses), `github-hash.test.tsx` (the picks kept and read back).

## GitHub rules on an unconnected plan (Work Tracker 764)

- `packages/items/src/automation/attention.ts`: `ruleNeedItems(rule, outline, webhooks?, github?)` adds
  the need `{ kind: 'github' }` when the rule's trigger is a GitHub trigger and `github` is `false`
  (`undefined`, not checked, adds nothing: the draft preview and any caller without the connection). `needLine`
  reads it "GitHub is not connected".
- `apps/api/src/routes/automation-routes.ts`: the list and a rule's answer read the connection once a call
  (`readConnection`), only where `githubConfig(env)` is set and a listed rule has a GitHub trigger, so a plan with
  no GitHub rule costs no query. A failed read checks nothing (no rule marked, logged
  `[automations] github.connection.failed`).
- `apps/editor/components/automations/needs-words.ts` words it "GitHub isn't connected"; `RuleRow.tsx`'s Needs
  Attention line adds **Connect GitHub** (the context's `openView`) when the need is there and the dialog offers
  GitHub.
- Tests: `attention.test.ts` (marked only when unconnected and a GitHub trigger), `automation-routes` (the list
  marks it, and reads no connection without a GitHub rule), `needs-words.test.ts`, `GithubTemplates.test.tsx`
  (the row's Connect GitHub opens the view).

## GitHub rules whose named repositories are all gone (Work Tracker 821)

- `ruleNeedItems`'s fourth argument is `github?: readonly string[] | false`: `false` the plan is not connected (the
  need `{ kind: 'github' }`, as above), a list the names of the repositories the connection hears (its chosen
  ones), `undefined` not checked. With a list, a GitHub trigger naming repositories (`trigger.repositories`) none of
  which the list holds (any case) adds `{ kind: 'repositories'; names }`, the names as the rule holds them. A trigger
  naming none, or naming one still heard, adds nothing.
- `needLine`: "Repository acme/old is not heard", "Repositories acme/old, acme/api are not heard".
- `automation-routes.ts` `githubConnected` answers the kept list (`readConnection`'s `repositories` where `chosen`,
  their `fullName`), read from D1 as before: no call to GitHub, so GitHub unreachable marks nothing; a failed read
  checks nothing.
- `needs-words.ts`: "acme/old isn't heard any more", "acme/old and acme/api aren't heard any more", past two
  "acme/old, acme/api and 2 more aren't heard any more" (`heardRepositories`' shortening, moved out of `GithubTriggerFields.tsx` into the pure
  `apps/editor/components/automations/github/repository-words.ts`, which both import).
- `AutomationNeed` in the api's OpenAPI schema gains the `repositories` shape (`pnpm gen:openapi`).
- Tests: `attention.test.ts` (some gone: unmarked; all gone: marked naming them; any case; not checked without the
  list), `needs-words.test.ts` (one, two, past two), `automation-routes.test.ts` (the list marks a rule whose named
  repositories all left the connection).

## Describe a Rule (Work Item 759)

The spec's "Describe a Rule": a request in words drafted into a rule body by the AI actions' model, answered to the
builder unsaved and off. Nothing here saves, enables or runs a rule.

### Pure parts (packages/items/src/automation/ai-draft.ts, named.ts)

- `AI_DRAFT_PROMPT_MAX = 500`, `AI_DRAFT_PER_DAY = 20`, `AI_DRAFT_MAX_TOKENS = 1500`, and the plan's caps:
  40 columns, 20 card types, 20 fields a type and 120 across them, 30 labels, each name 40 characters.
- `aiDraftPlan(outline, labels)`: what the model sees of the plan, names only: column names (once each), card types
  (each with its custom fields' names and kinds), the built-in field names and the labels. Never people, cards or
  webhooks.
- The catalogue is `rule-format.ts` (`RULE_TRIGGER_FORMAT`, `RULE_CONDITIONS_FORMAT`, `RULE_STEPS_FORMAT`), moved
  here from `packages/agent-verbs/src/mcp/rule-schema.ts`, which now reads it (its trigger line adds the MCP's naming sentence).
  `rule-format.test.ts` holds a typed record of every trigger, condition and step kind and fails until the format
  describes each (it found Incoming Webhook and the AI steps missing from the agents' format: both are described now).
- `aiDraftRequest(prompt, plan, previous?)`: `{ messages, response_format, max_tokens, temperature: 0 }` as
  `aiRequest` is. The system message is fixed: the task, the data rule, the naming and no-invention rules, the
  catalogue and the two outcomes. The user message is `JSON.stringify({ request, plan })` alone; a retry
  adds `{ previous: { refused: "<path>: <message>" } }` with the validator's words, never the model's earlier text.
  The schema: `{ outcome: 'rule' | 'not_a_rule', rule: { name, trigger, conditions, steps } }`, the rule's parts
  loose objects (the validator is the check, not the schema).
- `readAiDraft(reply, ctx)`: `{ off: true }` for `not_a_rule`; `{ body, picks }` for a rule that reads; `{ refused:
{ path, message } }` otherwise. In order: names put back to ids (`namedRuleBody`, moved here from agent-verbs as
  `named.ts` so the api and agents share one resolver), `chain: false`, `timeZone` the caller's, each outgoing step's
  webhook set to a placeholder for the check and back to `''` after (a `webhook` pick at its path), every text cut
  and cleaned (`draftText`: control characters, links the request lacks, via ai-steps' `dropForeignLinks`), then
  `readRuleBody`, then the name made free (`freeRuleName`, from "New Rule" when it came out empty). Lists are cut to
  25 before they are walked, a text to twice its limit before a pattern reads it: a hostile reply reads in linear
  time.
- `packages/agent-verbs/src/rules/rule-names.ts` keeps `namedRuleBody(body, state)` as a thin adapter over items'
  `namedRuleBody(body, names)`, its people `state.list.people` (the names `list_rules` lists).
- A person (`namer` over `names.people`): an id kept; else the one person whose name matches (`statusKey`, case and
  spacing aside); none, or two sharing the name, keeps the ref as written, so `ruleNeeds` flags it ("Person Ana Costa
  is gone"). It names the Mentioned trigger's `people`, the Who Did It condition's `who[].person`, Assign's
  `to.person` and `to.rotate`, Send Email's and Mention's `to.person`, and a Set Field's `value.text` when the field
  (named first) is the Assignee or a Person field of one of the plan's types and the text holds no `{{`.

### The api (apps/api/src/routes/automation-draft-route.ts, plan-room/automations/automation-ai.ts)

- `POST /api/projects/:id/automations/draft` `{ prompt, timeZone }` behind the Automations `gate` (an Editor of the
  whole plan, signed in or their token, never read-only). Answers `200 { rule, picks }`, or:
  `400 automation_draft_invalid` (empty or over 500, a bad time zone), `422 automation_draft_off_topic`,
  `422 automation_draft_unreadable`, `429 automation_ai_capped` (the day's 100, or 20 drafts, the message saying
  which), `503 automation_ai_unavailable` (no binding, a model error, slow: the message is `AI_NOT_SET_UP`, or
  `AI_DRAFT_FAILED` for a model that errs or is slow, since `AI_FAILED` and `AI_SLOW` are the Audit Trail's words).
- The ask goes through `ask()` (the 15 s race and the gateway) and `readAiReply`, with `AUTOMATION_AI_MODEL`.
- **Storage, plan schema V24**: `automation_ai_drafts (at INTEGER NOT NULL)`, indexed on `at`; one row per ask (so a
  retry is two), rows older than two days deleted on each insert (at most 40 a day are kept). `aiToday` adds that
  day's rows to the Audit Trail's count, so drafts and AI steps share the 100; `draftsToday` counts the distinct
  drafts (`retry = 0`, each draft's first ask) toward the 20. A second ask is not made once the first spent the
  day's last AI step.
- Telemetry and the log as the spec says, through `ctx.waitUntil`.

### api-schema and the manifest

`AutomationDraftRequest`, `AutomationDraftResponse` (`{ rule: AutomationRuleBody; picks: { path; pick }[] }`) and the
four new codes in `AUTOMATION_ERRORS`; the route in `openapi/manifest.ts`, `schemas.generated.ts` regenerated.

### Editor

- `automations-client.ts` `draftRule(scope, prompt, timeZone)`.
- `DescribeRuleDialog.tsx`: the dialog (the shared `Dialog` with `phoneSheet`, a sheet on a phone, `DialogHeader`, `TextArea`, the examples as secondary
  Buttons, the `AiNote` sparkle line shared with the AI steps' `AiCostNote`), its states (idle, drafting, said). A
  refusal says the api's `message` (fixed words from items); anything else "That didn't work. Check your
  connection and try again.".
- `DraftedNote.tsx`: the builder's note, passed as RuleBuilder's `notice` above the steps.
- `NewRuleMenu` gains **Describe a Rule**; `RulesEmpty` gains its button. `AutomationsDialog` holds the draft (`{ body,
picks, n }`) in state, the target `{ view: 'rule', ruleId: null, draft: true }`, the builder keyed `draft:<n>` and
  given `picks` as a template's are, plus `drafted` for the note (`DraftedNote` in RuleBuilder's header).

### Tests

- items `ai-draft.test.ts`: the request (the request and plan only in the user message, nothing personal), every
  catalogue kind described, the measured ask; the reader: off topic, a valid rule, names resolved, chain forced off,
  time zone forced, webhook picks, links and control characters cleaned, an injected request whose reply tries
  extra keys, unknown kinds, an enabled flag, a huge reply (linear time), every refusal.
- api `automations-draft.test.ts` with a stand-in `env.AI`: drafted, off topic, a retry that reads, a retry that
  doesn't, capped by the 100 and by the 20, no binding, a throwing and a slow model, roles (Participant, Viewer,
  read-only token, tab-scoped link refused), the prompt never logged, nothing written but the count.
- editor `DescribeRule.test.tsx`: the menu row and empty state button, the chips, the count, each refusal's
  words, the draft opening the builder with the note and its picks, Discard Changes? on leaving.

### Cost (measured in ai-draft.test.ts "measures the ask")

| Plan                                                          | System | User   | Schema | Tokens in   | Neurons (1,500 out) |
| ------------------------------------------------------------- | ------ | ------ | ------ | ----------- | ------------------- |
| Past every cap (60 columns, 32 types of 40 fields, 50 labels) | 7,848  | 11,287 | 509    | about 4,900 | about 86            |
| Typical (5 columns, 2 types, 5 labels)                        | 7,848  | 737    | 509    | about 2,260 | about 21 + output   |

Characters, four to a token; Neurons at 9,091 per million in and 27,273 per million out (spec "Cost"). A typical
draft's reply is about 300 tokens, so about 29 Neurons. Before the caps were added the first measurement was 145,503
characters for the wide plan; the field budget brought it to 19,603.

## Phones: drawers, the header, the filters and Insert a Value

Derived from the spec's "The rule builder on a phone", the screen's phone bullets and "Values". `phone` is the
dialog's `!useMediaQuery('(min-width: 640px)')`, as before; nothing below changes a desktop.

- `ScreenTabs`: on a phone the bar is `h-12 items-stretch`, each tab `flex items-center` (44 px of it a target).
  On a wide screen the bar is `items-stretch` too, the tab list `items-end` within it, and the meter's box
  (`data-automations-meter-box`) a bare `flex items-center` stretched to the bar's height, so the meter, its label
  and Refresh sit in the bar's vertical middle (Work Tracker 1563).
- `RuleFilters.tsx` (out of `RulesList`): the desktop row, the search at `SearchInput`'s `size="row"` (32 px, 13 px
  text, level with the `h-8` selects); its trigger options are `kinds`, which `RulesList` takes from
  `filterTriggerKinds(githubEnabled, used)` (trigger-groups.ts: GitHub's kinds only where the deployment has the App,
  as `offeredGroups`, or one a rule or the current filter is on); on a phone a column of the search (`SearchInput`
  at its `size="lg"`: 40 px, 14 px text) and a row of the trigger `Select` (`flex-1`, `PHONE_SELECT` = `h-10
rounded-lg pl-3 pr-8 text-[14px]`) and `SegmentedRadio` (`size="lg"`, All / On / Off, `h-10`).
- `AutomationsDialog`: on a phone, editing (`target.view === 'rule'`) keeps the rules screen mounted and renders the
  builder in `RuleDrawer.tsx`: the shared `Dialog` with `phoneSheet="tall"` (its height the full sheet's, the top bar
  and the notch kept clear, `PHONE_SHEET_TALL`), an sr-only title (New Rule or Edit Rule), `beforeClose` = the dirty guard (returns false and opens Discard Changes? when
  dirty), and `closeOnBack` (`useBackCloses`, @liveworkspace/ui: an entry in the browser's history while open, so Back
  dismisses it as a swipe would; tokens carry the page load's id, and one shared pass a task after the last close
  steps back off every closed sheet's entry, `history.go(-n)`). Discarding unmounts the drawer straight away (the question was the exit).
- `RuleBuilder` with `phone`: `PhoneRuleChrome.tsx` holds `PhoneRuleHeader` (back chevron, the shared `Switch`
  named `RULE_SWITCH_NAME` (Rule On) whichever way it is set, as the wide screen's, or the Off · Not Saved pill for an unsaved rule; the name in `RuleNameField`, a one-row `textarea` that grows with its text, Enter
  ignored, newlines folded to spaces), the steps scrolling, and `PhoneRuleFoot` (Rule Details, then the two buttons
  as `Button size="md"` `h-11` in a two-column grid, so Saved, which has no button's padding, is as wide; a saved rule with nothing changed shows **Saved** with a check, a `role="status"`, in Save Rule's place).
- `RuleDetails` takes `placement="foot"`: the accordion's bar sits in the foot and its body opens above the bar,
  `max-h-[40dvh] overflow-y-auto`.
- `StepDrawer.tsx`: on a phone `StepPanel` renders its shell into the shared `Dialog` (`phoneSheet`, `closeOnBack`, `size="lg"`) with
  the shell's tile and title as its header beside `DialogCloseButton`, the body `min-h-0 flex-1 overflow-y-auto
overscroll-contain`, and a foot holding **Done** (`useDialogDismiss`, so it slides out like the close). `RuleBuilder` holds `stepOpen`:
  set by a pick (`actions.select`), an add (a Duplicate from the step's menu too) and a refusal's `partAt`; never by
  the first render's trigger selection, and cleared by Move Up and Move Down. A move also sets `moved` (the part in
  its new place): `RuleSteps` draws cards by position, so the closing menu's focus return lands on whichever step
  took the old place; the `StepMenu` whose part is `moved` focuses its ⋯ in an effect (after that return) and clears
  it. Set Field's first value comes from `startText` (field-pick.ts); a field switched to another kind from
  `startValue` (a date's Today, a number's 0, else `startText`), and one picked where none was keeps a value that
  fits it (`fitsField`).
  The drawer takes the refusal's message as `fault` while the selected part is the one at fault (`samePart`), drawn
  as a `role="alert"` line at the top of its body.
- `ValueInsert.tsx`: `ValueTextField` draws `ValueInsertButton` inside the field's box (`absolute right-1.5 top-1.5`, the
  text padded `pr-10` on the textarea and its backdrop alike). `ValueInsertMenu.tsx`: `AnchoredPopover` (width 300,
  `pointer`) on a wide screen, the shared `Dialog` `phoneSheet` on a phone, both holding `ValueInsertList`: a
  `SearchInput` as a combobox over a `listbox` of `option`s grouped under `role="group"` headings, the active option
  moved by Up / Down (wrapping) and inserted by Enter, a click inserting too. `value-insert-options.ts` (pure):
  `valueInsertGroups(branch, fields, incoming)` and `filterValueGroups(groups, query)`. Webhook Field… swaps the list
  for `WebhookPathForm` (the old `WebhookFieldInsert` field, with Insert and Back). The field keeps the selection it
  had (a textarea keeps `selectionStart` / `selectionEnd` through a blur), so `insertValue` lands at the caret; a
  field never focused inserts at the end. Focus returns to the field after the insert, its caret past the value. A
  phone's sheet closing sets `quiet` on `ValueInsertButton` (its `HoverCard` `disabled`) until the button's blur, as
  the sheet's focus return reads as keyboard focus (`:focus-visible`) after Escape.
- `phone-board.ts`: `offColumnCard(card, view)` (the card's middle more than half its width from the view's middle)
  and `centreCardColumn(itemId, body, columnAttr)`; `PlanBoardView`'s open on a tap (the drag's `onClick` and the
  read-only press) calls it first when `look.columns === 'phone'`. It reads two rects on the tap, nothing per card.
- Tests: `RuleFilters.test.tsx` (the phone layout, the segmented filter), `RuleBuilderPhone.test.tsx` (the drawer on a
  phone and not on a desktop, the step drawer opening on a pick and closing on Done, the header, the foot, Saved, the
  Discard Changes? guard on Escape and Back), `ValueInsert.test.tsx` (the button, the keyboard, insert at the caret, no list
  under the field), `phone-board-tap.test.ts` (the off-column card centres its column and does not open).

## Run telemetry

- `apps/api/src/plan-room/automations/automation-telemetry.ts`: `AutomationTally`, a wake's buffer. `track(category,
action, type)` (a bound `track`, so the dashboard's emitter scan reads each literal call) pushes an event; `flush(env)`
  hands at most `TELEMETRY_BATCH_MAX` to `reportServerEvents`, results and trouble ahead of trigger kinds, and empties.
- `runAutomations` (plan-room-automations.ts) makes one per alarm, passes it to `runTimeTriggers` and
  `runAutomationWake`, and flushes it through `deps.defer` in a `finally`, so a failed wake still reports.
- `RunState.tally` (absent for Test on a Card and Run Rule): `runRule`'s `end` tracks the result and the trigger kind,
  the store's `settle` answering true tracks `AutomationPaused`, the catch tracks `AutomationCrashed`.
- The Incoming Webhook answer (automation-incoming.ts) sends its one event through `automations.deps()?.defer`, only
  once the address names a live webhook rule.
- The dashboard: `liveworkspace/apps/site/app/telemetry/liveplanner/event-explanations.ts` explains every pair, and
  `computed-emitters.ts` lists `AutomationTrigger.<Kind>` from `AUTOMATION_TRIGGER_KINDS`.

## Send Email to typed-in addresses

Spec: automations.md "Typed-in addresses". The owner's choice of abuse protection (2026-11-13) was "Cap and
unsubscribe": the emails go out at once, each with a one-click unsubscribe, within a low daily count per plan.

- **Shape** (`packages/items/src/automation/types.ts`): `AutomationEmailRecipient = AutomationRecipient | {
addresses: string[] }`, Send Email's `to` only (Mention Someone keeps `AutomationRecipient`).
  `AUTOMATION_EMAIL_ADDRESSES_MAX` (10) and `AUTOMATION_ADDRESS_EMAILS_PER_DAY` (50, the owner's figure).
- **Pure parts** (`packages/automations/src/email-addresses.ts`): `automationAddress` (the Email field's `isEmailAddress`, trimmed, lower case,
  refusing `<>,;:"()[]\`), `addressWords` ("ana@example.com and 2 more"), `splitAddresses` (commas, semicolons,
  white space). `validate.ts` `readAddresses` refuses an empty list, an 11th and a bad one at
  `steps.N.to.addresses[.i]`, and keeps each once. `planActions` plans `{ to: null, addresses, subject, body }` with
  the line "Send Email to ana@example.com and 1 more"; `actionChip` reads "Email ana@example.com and 2 More".
  `ai-draft.ts` turns a drafted `addresses` into `{ assignee: true }`. `rule-format.ts` (the MCP's and the AI's
  format) names the shape.
- **Who may**: the Automations gate (`routes/automation-routes.ts` `gate`) is already a signed-in Editor of the whole
  plan, in person or through their token; no other door saves a rule. Tests: `automations-addresses.test.ts` (owner,
  team, token allowed; Participant, Viewer, guest, tab Editor link, Participant's token, read-only token, workbench
  and link visitor refused).
- **Storage, plan schema V28** (`packages/automations/src/room/automation-schema.ts` `AUTOMATION_ADDRESSES_SCHEMA`):
  `automation_email_addresses (address PK, token UNIQUE, unsubscribed_at)` and `automation_email_days (day PK, sent)`.
- **The run** (`plan-room/automations/automation-addresses.ts`, `automation-writes.ts` `applyPlannedRun`): after the
  card writes, an addresses email is claimed synchronously on the room's SQLite (`claimAddresses`: unsubscribed ones
  passed over, the rest counted against the UTC day as far as the 50 go, a 32-byte base64url token made for an
  address's first email), then sent in the background (`sendToAddresses`, one `sendEmail` per address). A count that
  does not read as a whole number throws and nothing is sent ("Not emailed: today's email count couldn't be read").
  The outcome's `notes` (an unsubscribed address: "Not emailed: ana@example.com unsubscribed") and `skipped` (the
  limit's words) go to the runner, which logs the notes after the planned lines (a related card's with its `#key`)
  and ends the run **Skipped** when nothing failed and no Wait holds it. Email off (no binding): nothing claimed.
- **The email** (`email/templates.ts` `automationAddressEmail`, `EmailKind` 'AutomationEmail'): the subject and body,
  the fixed outro naming the rule and the plan, the card button, and the footer link to the unsubscribe page;
  `unsubscribeUrl` is the one-click door and `oneClick: true` makes `@liveworkspace/email` add
  `List-Unsubscribe-Post: List-Unsubscribe=One-Click`. From is always `EMAIL_FROM`.
- **The door** (`routes/email-optout-route.ts`, answered before identity in `index.ts`): `POST
/api/email-optout/:projectId/:token`, per-network write limit `optout:<network>`, then the
  room's RPC `emailOptOut` (plan-room.ts, plan-client.ts): false (404 `optout_not_found`) for a plan with no schema,
  a token not of the room's shape (43 base64url characters) or one it never made. A GET is 405, so a link scanner unsubscribes nobody. In the manifest under Automations.
- **The page** (`apps/editor/app/email-optout`, `components/email-optout/EmailOptOutPage.tsx`, `lib/api/
email-optout.ts`): static, reads `?p=&t=`, one **Unsubscribe** button that POSTs to the door; states for done, a
  link that doesn't work and a failed send (Try Again). `email-optout` is in `LIVE_ROUTE_SEGMENTS` so the router sends
  it to the editor.
- **The builder** (`components/automations/step-panels/TextActionPanel.tsx`, `EmailAddressesField.tsx`): **To** gains **Email Addresses**;
  the field is `@liveworkspace/community-ui/chip-field`'s `ChipField` (now with `invalidChip`, `invalidChipNote` and
  `onPaste`), splitting at Enter, commas, semicolons and spaces, a paste read from the clipboard before the input drops
  its line breaks.
- **Cost**: a run with no addresses email pays nothing new. One with one pays at most 10 primary-key reads and two
  writes on the room's SQLite, and one email per address in the background; the day's table keeps two rows, the
  addresses table at most 50 new rows a day.
- **The card's Email field** (spec "The card's Email field", Work Tracker 1583): `{ field: string }` joins
  `AutomationEmailRecipient`; `validate.ts` reads it as an id at `steps.N.to.field`. `planActions` (`emailField`)
  fails the step when the field is gone from the plan, reads the card's value through `automationAddress`, and plans
  `{ to: null, addresses: [address], fromField: true, subject, body }`, so it takes the typed-in path above (claimed,
  counted, unsubscribe link); no address plans nothing, with the line "Send Email (no address in <Field>)" and the
  run going on. `fromField` reaches `automationAddressEmail`, whose why reads "You got this because your address is
  on a card in the plan." `actionChip` reads "Email the Card's <Field>"; `ai-draft.ts` turns a drafted `field` into
  `{ assignee: true }`; the builder's **To** lists "The Card's <Field>" for each Email field (`TextActionPanel.tsx`
  `emailFieldRecipients`), and a gone one reads "A Field No Longer Here". Tests: `plan-actions.test.ts`,
  `validate.test.ts`, `sentence.test.ts`, `ai-draft.test.ts`, `templates.test.ts`, `TextActionPanel.test.tsx`.

## Put away (Work Tracker 785)

A plan archived or in the Trash runs no rule ([automations.md](../automations.md#put-away)). The index pushes where
the plan stands (`POST /api/internal/items/:id/standing {archived, trashed, at}`,
[one-explorer-contracts.md](../../../../../liveworkspace/docs/specs/004-index/one-explorer-contracts.md) "Where an
item stands"); the plan never asks, so a time wake costs no index call.

- **Decision: push, not pull.** Pull (the time wake asking the index first) would cost one index call per wake of
  every plan with a time rule, and stall each wake on the index. Push costs one call per archive, move out, trash or
  restore, which a person makes by hand, over the bindings the index already calls apps with.
- **The door**: `routes/internal-items.ts` `standing` → `planRoom(env, id).takeStanding(standing)` → the room's
  `PlanStanding` (`plan-room/plan-standing.ts`). It keeps `{putAway, at}` under one Durable Object storage key
  (`planStanding`), read once in the constructor's `blockConcurrencyWhile` before the schedules restore; a plan that
  never heard keeps no key and is live. A standing whose `at` is not newer than the stored one changes nothing.
- **Mending from grants**: `route()` (an API request's grant) and a session's grant renewal pass the grant's `iat`
  and `trashed` to `PlanStanding.fromGrant`: no grant is signed for an archived item, so one signed after the stored
  `at` says the plan is live (or in the Trash, with `trashed`). One comparison in memory per request; storage is
  written only when the standing changes.
- **While put away** the room's schedules read as empty: `RepeatSchedule` and `AutomationSchedule` are built with a
  `ready` that is false while put away, so neither restores a wake, and `PlanAutomations.kinds` answers an empty set,
  so no write, comment or GitHub delivery builds an event. The alarm clears both schedules first while put away (a
  wake that was running when the push came may have asked for more), and `answerHookCall` answers `202 {queued: 0}`
  after the secret check. `automation_schedule`, `automation_waiting`,
  `automation_queue` and `item_repeats` are left as they are.
- **The resume** (live again, `resumePlan` in `plan-standing.ts`): `item_repeats` all set `dirty = 1` (so each settles
  from `settledFloor`, yesterday at the latest, and makes at most today's copy); held runs whose `at` is more than
  `AUTOMATION_LATE_MAX_MS` past settle Skipped (`WAIT_PUT_AWAY`); then both schedules restore and the alarm is armed.
  `automation_schedule.next_at` is left at the moment the rule was waiting for, so the next wake finds it due and
  `latestMissed(next_at - 1, now)` picks the latest moment missed, a day late at most, exactly as after any long
  sleep; no other moment runs.
- **Cost**: the put-away check is one boolean read on each alarm, save and rule-kind check. A resume is three
  statements (`UPDATE item_repeats`, a `DELETE ... RETURNING` on `automation_waiting`, at most 500 rows) and the two
  `MIN` reads of a restore.
- **Tests**: `plan-room/plan-standing.test.ts` (archive, trash, restore, an older `at`, a grant that mends, a plan that
  never heard: the unreachable index), `routes/internal-items.test.ts` (the door).

## Starter rules (Work Tracker 1073)

From [Plan templates](../plan-templates.md#starter-rules). The engine is untouched: the rules are the Templates
gallery's builders run over the plan a template makes.

- `packages/templates/src/plan-template-kinds.ts`: `STARTER_RULE_KINDS`, `hasStarterRules` (import-free, asked on a
  create).
- `packages/templates/src/template-starter-rules.ts` (entry `@liveplanner/templates/template-starter-rules`):
  `TEMPLATE_STARTER_RULES` (kind to gallery ids, each on or off), `templatePlanOf` (the template's tabs built, their
  outline, phases and brought types), `starterOf` (a fill whose only picks left are top-level people steps: those steps
  dropped and the rule off; anything else left out), `STARTER_STEP_KINDS`/`starterSafe`, `templateStarterRules`.
- api: `routes/starter-rules.ts` `starterRulesAsked` (the body's `{ template, timeZone? }`, never a refusal) and
  `makeStarterRules` (the room's `AutomationStore.insert`, stamped by `writer`, `ai` for a token, names free), called
  by `project-create.ts` on a genuine create for the body's template, else the first seeded tab's
  (`compileSeededTabs().template`); `signedInCaller` is the Automations routes' own.
- editor: `lib/api/starter-rules-ask.ts` `starterRulesAskOf` (template plus the browser's time zone) rides the wizard's
  create (`app/new`, `create-in-place.ts`), the offline record (`OfflineProjectRecord.starterRules`, set by
  `offlineCreateProject` and `offlineSaveStarterRules`) and Sync Plan's create (`offline-sync.ts`). Start Planning on a
  first tab leaves the kind in `lib/pending-starter-rules.ts`; `components/automations/PendingStarterRules.tsx`, under
  `AutomationsHost`, makes them through the routes (`makeStarterRules` of Describe a Plan), keeps them on an offline
  record, or drops them for a guest.
- Tests: templates (every boarded template ships one rule on, every rule reads as a save reads it, no outgoing step),
  api `starter-rules.test.ts` (owner, token, guest, workbench, a named template, a re-commit), editor
  (`PendingStarterRules`, `pending-starter-rules`, `starter-rules-ask`, offline store and sync).

## Small rule gaps, steps after an AI step, Manage Repositories, unused Card Moved columns (Work Tracker 788, 846, 847, 855)

Each gap the overnight bug hunt (PR #1671) left is decided in the spec ([automations.md](../automations.md)):

- **A Wait counts each part (kept).** `runsToday` counts every run row that is not a No Match or one of the Audit
  Trail's own lines, so the waiting row (settled `done` once it goes on) and the run after it are two runs. Spec
  "Wait", "Each part counts". No code change; `automations-triggers.test.ts` "counts the run up to a Wait and the
  run after it as two of the day" pins it.
- **Assign in Turn keeps a removed teammate a card still names (kept).** `inTurn` passes over an id `personOf` no
  longer finds in `outline.people` (the owner, the team's joined members, `cardPeople`). Nothing the plan holds tells
  a removed teammate from a share-link Editor, so the spec defines "left" as the outline does. No code change;
  `plan-actions.test.ts` "keeps the turn of someone a card still names" pins it.
- **Link Cards' trashed card is gone (fixed).** `readAutomationPlan`'s `outline.cards` leaves out trashed cards
  (`isTrashed`), so `ruleNeedItems` marks the step `card`; `linkCard` fails "The card to link is gone" for a chosen
  card in the Trash. The editor's `LinkCardPanel` leaves trashed cards out of its finder and reads a trashed pick as
  "A card no longer here".
- **list_rules names saved filters (fixed).** `AutomationsListResponse` gains `filters?: { tab; id; name }[]` (the
  outline's `savedFilters`), filled by `automation-routes.ts` `list`; `sentenceOutlineOf` builds
  `RuleSentenceOutline.filters` from it with `savedFilterKey`.
- **change_rules takes a rule read back (fixed).** `rule-schema.ts`'s body and `set` accept `id`, `enabled`, `made`
  and `edited` (any value, described as ignored); `rule-changes.ts` `bodyParts` keeps only `name`, `trigger`,
  `conditions`, `steps`, `chain` and `timeZone` for `add`, `set` and `test`, so the api never sees the rest. The
  CLI's `rule add` and `rule set` go through the same engine.
- **An untouched New Rule leaves without asking (fixed).** `RuleBuilder` takes `blank` (the dialog's `'new'` key);
  `onDirty` reports `dirty && !(blank && sameBody(body, saved))`, while Save Rule still reads unsaved.
- **Column Over Limit across wakes (fixed).** `derivedMoments`' column moment holds each column card's id with
  `itemStatusSince` (`id@since`), and `derivedFor` gives Column Over Limit events the moment-hash id the other derived
  triggers take (`d:<card>:<sha256(moment)>`), so `claimRun` refuses a second run of one going-over in a later wake.
  The per-wake `tipped` set goes.

**Steps after an AI step (846).** `planActions` takes `carry?: { actions; turns; made }` (the run's counts so far),
and `PlannedAi` records `carry` at its step. In `automation-runner.ts` the AI hook, once a step answered or the cap
skipped it, reads the card again (`readItem`) and re-plans the rest,
`planActions(rule.steps, { ...ctx, card }, { from: p.step + 1, carry: p.carry })`, then `replanAfter`
(`packages/items/src/automation/replan.ts`) splices it into the run's live plan: the lines after the AI step's are
replaced by the new plan's, the later AI steps and outgoing messages by the new plan's (their lines shifted), and the
Wait, the planning failure and the turns taken by the new plan's; the hook writes the new plan's first segment. Notes
the writes add (typed-in addresses) are held apart and appended as the run settles, so a splice never moves them.
Test on a Card plans once: `aiDryLine(step, outline, labels, then)` adds ". The steps after it read the card as the
AI leaves it" when the step writes the card (`aiWritesCard`) and steps follow. Cost: one `readItem` and one
`planActions` per AI step (at most 3 a run), beside a model call of up to 15 s; `ai-steps.perf.test.ts` "re-plans
after each AI step on 2,000 cards" bounds the planning.
A write after an AI step that the card refuses (`stoppedBy`: the card deleted, or moved to the Trash, while the model answered:
`patchCard` and the hook's re-read both treat a trashed card as gone) holds the rest: `heldCardSteps` marks the lines from there "Not
done" and `heldSends` the messages "Not sent" (`automations-ai.test.ts` "a card deleted / moved to the Trash while the AI
answered").

**Manage Repositories (847).** `RuleRow.tsx` `NeedsNote` adds **Manage Repositories** (the GitHub context's
`openView`) when a need is `repositories`, as **Connect GitHub** for `github`; both only while the dialog offers
GitHub (`github.enabled`). The Rules list is reached only through `automationsScopeFor` (a signed-in Editor of the
whole plan), so no other role sees either.

**Unused Card Moved columns (855).** `card-moved-columns.ts` `unusedPicks(types, picked, columns, chosen)` answers
the chosen From or To columns the plan has that no picked type uses. `TriggerPanel` offers them as chips by name
after the types' columns, and `ChipToggles`' `note` says "The picked card types don't use Review." (several joined
with "or"). A column the plan lacks still reads `GONE_COLUMN`.

## Email Received (Work Tracker 1163)

Spec [Email Received](../automations.md#email-received). The trigger copies Form Response: no new event kind, the
created event carries what made the card.

### Shapes (packages/items/src/automation)

```ts
type AutomationTrigger = … | { kind: 'email_received'; board?: string; sender?: string }; // types.ts
interface AutomationEvent { …; email?: { from: string; board: string } }  // matches.ts, on a created event only
type EventSource = Pick<AutomationEvent, 'role' | 'rule' | 'chain' | 'form' | 'email'>;
interface AutomationOutline { …; boards?: readonly { id: string; name: string }[] } // outline.ts; absent: unchecked
const AUTOMATION_EMAIL_VALUE_NAMES = ['from'] as const;            // types.ts, label 'From Email'
```

- `packages/automations/src/email-trigger.ts` (pure): `EMAIL_SENDER_MAX = 254`; `emailSenderFilter(raw)` → the kept form or null: trimmed,
  lower case; an address passing `automationAddress` (the same package's email-addresses.ts) is kept as it is; else a domain, with or
  without one leading `@`, kept as `@domain`: 1 to 253 characters, at least two labels split at `.`, each 1 to 63
  of `a-z`, `0-9`, `-`, never starting or ending with `-` (a split and a per-character check, never a backtracking
  pattern). `senderHeard(filter, sender)`: no filter hears every sender; `@domain` hears a sender whose part after its
  last `@` equals the domain; an address hears that address; both sides trimmed and lower cased.
- `TRIGGER_EVENT_KINDS.email_received = ['created']`, so a plan whose only rule is an email one queues created events
  (the same single event Card Created would); `triggerMatches`: `event.kind === 'created' && event.email` and the
  board (absent: any) and `senderHeard(trigger.sender, event.email.from)`.
- `eventOfWrite` puts `source.email` on a created event (never a moved or changed one).
- `isPersonless(trigger)` includes `email_received`, so validate.ts refuses Who Did It and `{ trigger: true }`
  assignees, recipients and mentions ("Email Received has no person behind it to check"), and the builder leaves them
  out as for an Incoming Webhook.
- validate-conditions.ts `readTrigger`: `board` an id when present; `sender` through `emailSenderFilter`, refused at
  `trigger.sender` ("trigger.sender must be an email address or a domain"); empty or absent leaves it out.
- values.ts: `ValuePlace.email` makes `from` known; `ValueContext.email` (the sender) fills it; validate.ts passes
  `{ email: true }` to every text of an email rule. plan-walk.ts `PlanActionsContext.email` carries it into the values.
- attention.ts: Need kind `board`, checked only when the outline has `boards`; `WORDS.board = 'Board'`.
- sentence.ts: `AUTOMATION_TRIGGER_NAMES.email_received = 'Email Received'`; "When [Email Received] on [Board] from
  [@example.com]"; `RuleSentenceOutline.boards` (id → title), a gone one `GONE_NAMES.board` "a board no longer here".
- named.ts: `RuleNames.boards` (optional), `board` named by title (case and spacing aside) or kept.
- rule-format.ts: the trigger described, with `{{from}}`.

### The api

- `HistorySource.email`; `eventsOfWrites` passes it through. intake-delivery.ts appends with `{ role: 'system',
email: { from: sender, board: board.id } }`: one created event per email card, one enqueue.
- automation-runner.ts: `ctx.email = event.email.from`; trigger line "An email from <sender> made the card".
- automation-plan.ts: `outline.boards` from the plan's tabs' Plan boards (element id, title or "Board").
- automation-routes.ts: the list answers `boards` for agents; Test on a Card for an email rule builds a created
  event by `EMAIL_TEST_PERSON` (`{ id: 'email', name: 'Email' }`), role `system`, no `email`, so `{{from}}` reads
  nothing.
- openapi: regenerated (`gen:openapi`).

### Editor

- trigger-groups.ts: `email_received` after `form_response` in Cards, line "An email to a board's address makes a
  card."; TriggerScene: an envelope turning into a card.
- TriggerPanel: **Board** (Any Board, a gone one, each Plan board as "Title" or "Title · Tab" when titles repeat) and
  **From** (a text field kept as typed while focused, saved through `emailSenderFilter` on change, its hint "An
  address, or a domain like @example.com. Empty: anyone."; a value that is neither shows "Not an email address or a domain."
  and the save refuses it; the field carries `aria-invalid` then, and its hint, whichever it shows, is its
  `aria-describedby`), and the note on boards with Email to Board turned on.
- automation-outline.ts: `OutlineBoard.id`; the sentence outline's `boards`.
- value-insert-options.ts: an **Email** group (From Email) when the rule is an email one (incoming-rule.tsx `email`).
  This Card leaves out `person` (Who Did It) when the rule is an email or an incoming one (Work Tracker 1173).
- email-addresses.tsx (Work Tracker 1173): `useEmailAddressesState({ scope })`, held by RuleBuilder like
  plan-webhooks.tsx and given through `EmailAddressesProvider`: `status` (`idle`, `loading`, `ready`, `error`,
  `none` without an owner id), `available`, `known` (the board ids the api lists) and `addressed` (those with an
  address). `load()` reads `readEmailIntakes` the first time EmailTriggerFields mounts, once per builder;
  `turnOn(boardIds)` opens `EmailIntakeDialog` (next/dynamic, so its code loads on first use) over the builder, and its
  close reads again. EmailTriggerFields: `boardChoices(boards, missing)` suffixes " · No Address" for a known board
  without one; `emailBoardNote(...)` picks the note: the picked board's, Any Board's when none has one, else the
  default. Nothing changes without the provider, or when not `ready` and `available`.
- needs-words.ts: `board: ['A board', 'boards']`; refusal-words.ts: `sender: 'an address or a domain'`, `board: 'a
board'`.

### Tests

- `packages/automations/src/email-trigger.test.ts` (address, domain both ways, case and spaces, refusals, subdomain not heard, a long
  hostile input in a CPU budget); matches (heard, board, sender, a form card not heard, Card Created hears the same
  event: one event, two rules, one run each); validate (who refused, trigger assign refused, `{{from}}` known only
  here); values; sentence; attention; named; rule-format.
- api: intake delivery queues one created event with `email`; runner fills `{{from}}` and its trigger line.
- editor: trigger-groups, TriggerPanel, value-insert-options, needs-words.

## Snapshot steps (Work Tracker 1379)

Spec: automations.md "Snapshot steps". The shared definitions, words, panels and runners, with liveplanner's check,
planning and run loop around them (as its steps in other apps).

### Shared (packages/automations, packages/automations-ui)

- `packages/automations/src/item/actions.ts`: `SNAPSHOT_KINDS` (`take_snapshot`, `revert_snapshot`), `isSnapshotKind`, `readSnapshotStep(v,
path, check)` (the defineAction reads, for an app whose check is its own), `snapshotStepChip(step, name?)` (the
  sentence chip: `Take Snapshot “name”`, `Revert to “name”`, `Revert to Snapshot (pick one)`), `snapshotStepWould`,
  `snapshotActions()` (the two kinds, whose `format` rule-format.ts lists) and `snapshotStepSummary`. The item kinds'
  `words`, `would`, `read` and `summary` call them.
- `packages/automations/src/room/item/actions.ts`: `runTakeSnapshot(filledName, snapshots, author)` and `runRevertSnapshot(step, words,
revert)`, the bodies SHARED_RUNNERS ran, over a `kitSnapshots` binding (room/app/kit-snapshots.ts). The
  item engine wraps the revert in `withItemWriter({ silent })` as before.
- `packages/automations-ui/src/item/snapshot-kit.tsx`: `snapshotKitActions<Step, Outline>(itemWord)` (each kind's name, line,
  glyph, picture in the Snapshots tone, first form, the shared panel, `top`, revert `last`) and `snapshotGroup()`;
  `packages/automations-ui/src/item/snapshot-list.ts`: `snapshotListStore()` and `useSnapshotList(store, itemId, read, wanted)` (the read-once
  list, `ItemSnapshots`), which item/outline.ts uses too.

### Shapes (packages/items/src/automation)

- types.ts: `AutomationStep` gains `ItemTakeSnapshot | ItemRevertSnapshot`; `AutomationGone.kind` gains
  `snapshot`; `AutomationOutline.snapshots?: ReadonlySet<string>` (the plan's ids, when the caller read them).
- validate.ts: `readStep` reads both through `readSnapshotStep`; both join NOT_IN_BRANCH and NOT_IN_IF; `checkRule`
  refuses a revert that is not the last top-level step (`automation_invalid`, "Revert to Snapshot is the
  rule's last step"), and a snapshot step on a time trigger unless `runsForPlan` (Scheduled, no conditions, every step
  runs without a card).
- incoming.ts: `runsWithoutCard` takes the snapshot kinds; `runsForPlan(rule)`: a Scheduled rule that
  `runsWithoutCard` and holds a snapshot step; `holdsSnapshotStep`, `ruleReverts`.
- plan-walk.ts `PlannedSnapshot { step, filled, line }`; `PlannedWrites.snapshots?`. plan-actions.ts plans each
  (counted, a take's name filled from the card), its line the chip.
- sentence.ts, summary.ts: `snapshotStepChip`; summary words `Take Snapshot`, `Revert to Snapshot`.
- attention.ts: `{ kind: 'snapshot', id, name? }` against `outline.snapshots` (absent: not checked); `needLine`
  "Snapshot “name” is gone" (by id when the step kept no name). set-value.ts `GONE_WORDS` gains `Snapshot`.
- rule-format.ts: the two shared formats. ai-draft.ts: Take Snapshot's name cleaned; a revert's snapshot always a
  hole, back to '' with a `snapshot` pick (templates.ts `AutomationTemplatePick`).

### The api

- plan-room/automations/automation-snapshots.ts: `planKitSnapshots(env, planId)` (the shared `kitSnapshots` over
  `listSnapshots`, `takeSnapshot`, `revertToSnapshot` and plan-snapshots.ts's door) and `runPlanSnapshotSteps(run,
planned, lines, offset)`: after the cross steps, each in order; a test rewrites the line "Would …"; a failure stops
  there and fails the run (`gone` for a missing snapshot). Tallies `AutomationSnapshotTaken`, `Reverted`, `Failed`.
- plan-snapshots.ts: the door's `kept` is `ruleSnapshotIds(env.AUTOMATIONS.store.list())`.
- automation-runner.ts: a run with no card is an Incoming Webhook's with none, or a time event with none (a
  `runsForPlan` rule's); after a revert the run state's plan and cards are dropped.
- automation-time.ts: a `runsForPlan` rule queues one event a moment, `t:<rule>:<moment>:plan`, no card.
- automation-routes.ts: create, save and duplicate refuse a token's rule that reverts (403
  `automation_needs_a_person`) and a sixth kept snapshot (409 `automation_snapshots_full`); the list reads the plan's
  snapshot ids once when a rule names one, for Needs Attention.
- api-schema: the two codes. agent-verbs rule-refusals: their words.

### Editor

- plan-kit.tsx: the shared tiles (`snapshotKitActions('plan')`) and group after Comments; `previewText` shows a Take
  Snapshot's name; `useAutomationOutline` holds `snapshots` from the editor's snapshots door (`useSnapshotList`).
- TimeTriggerPanel `PlanTriggerNote` and the panel's note (`ForPlanNote`, the rule read from the builder's rule
  context): "Runs once for the plan, not for each card" for a `runsForPlan` rule, in place of the every-card warning.
- needs-words.ts: a snapshot by its name; plan-words.ts: the `snapshot` pick; the shared refusal-words.ts already
  words the two codes.

### Tests

- items: validate (read, last, top only, time rules, kept), plan-actions (planned, filled, dry), incoming
  (`runsForPlan`), sentence, summary, attention, rule-format, ai-draft (hole and pick).
- api: a weekly Scheduled revert on a fake clock (one run a moment, plan put back, safety snapshot, sockets closed);
  Take Snapshot named from values; a gone snapshot fails with `gone`; token refused; snapshots full; kept ids; a
  take and revert of 5,000 cards in one run inside a CPU budget (automations-snapshots.perf.test.ts).
- editor and automations-ui: the tiles, panels, outline list and the plan note.

## Tiers (Pro)

Spec "Tiers". The contract is `@liveworkspace/subscription` (liveworkspace/docs/specs/019-subscription); liveplanner
adds only what holds a plan's entitlement and where each limit reads it.

### The plan's tier (`apps/api/src/plan-room/tier/`)

- `plan-tier.ts` `PlanTier`: one per `PlanRoom` (`room.tier`), also on the room's env as `PlanEnv.TIER`. It holds the
  plan's entitlement in memory (`null` with Pro off, and until the first read), the owner's scope it was read for, and
  when. `limit(key, legacy)` is `limitOf(entitlement, key, legacy)`: a synchronous read, the only thing a hot path
  does. `fresh()` is true with Pro off, and with Pro on while the entitlement is under 60 s old
  (`ENTITLEMENT_FRESH_MS`) and the plan's owner has not changed; `refresh()` reads the owner from the room's `plan`
  row (`owner_id`, `team_id`, `name`: one synchronous SQL read) and asks `client.entitlement` for `itemPayer`'s scope,
  which never throws. The wake and the hook write `if (!tier.fresh()) await tier.refresh()` so a fresh tier, and
  every one with Pro off, adds no await at all. `tierOn(env)` (same file) does that for a route: it answers the tier
  with its limits current, or null with Pro off.
- **Who pays** is `itemPayer` of the row's owner and team (`@liveworkspace/subscription`, the one rule): an owner's
  scope, a guest (`tier.guest`: `limit` answers `GUEST_LIMITS`, Free's, and no call is ever made: `spend` refuses a
  meter Free has none of and counts no other, `claim` counts by the caller's `held`, `report` and `recheck` do
  nothing), or nobody (every limit the legacy one).
- `recheck()`: before a refusal at a tier's limit, the client's cached entitlement is forgotten and read again, at
  most once every `RECHECK_EVERY_MS` (5 s) a room; true when the limits changed, and the caller checks once more
  (`rulesAtLimit`, Run Rule's budget, the email day, a form's month, a roadmap's place). A spend's or a gauge's own
  answer naming another tier than the one held makes the held limits stale at once (`heard`).
- `spend(meter, amount)`, `claim(gauge, key)` and `release(gauge, key)` go to the client for the owner the row
  names NOW (null where nothing is metered). `report(meter, item, used, name?)` sends `reportItem` through the room's
  `waitUntil`, at most once a minute per meter and item (`REPORT_EVERY_MS`), the count read only when a report is due.
- `room-tier.ts`: `roomTier(room)` (the tier on the room's `plan` row), `automationLimitsOf(tier)` and
  `rulesCopyMax(env)`. `plan-meters.ts`: the plan's own counts (Email to Board's day). `tier-refusal.ts`:
  `tierRefusal(tier, limit, used, max)`, the marker a refusal carries with Pro on.
- The client is `subscriptionClientOf(env, 'liveplanner.app')` wherever it is asked for, on the package's one
  cache per isolate (an isolate's rooms of one owner share one read), dropped in tests by the package's
  `forgetEntitlementsForTests()`.
- With Pro off `PlanTier` makes no client call: `fresh()` is true, `limit` answers the legacy value, `spend` and
  `report` return at once.

### Runs and rules

- `AutomationStore` takes `limits: () => { runsPerDay, rulesMax }` (the room passes the tier's; the legacy constants
  without one) and exposes `runsPerDay` and `rulesMax` as getters. `runRule`'s claim reads `deps.store.runsPerDay`
  with no await before the claim, as before; `runAutomationWake`'s held-run settle and `answerHookCall`'s 429 read the
  same number.
- The tier is refreshed where an await already stands: `runAutomations` (once a wake, before the time triggers and
  the run loop), the routes' `gate` (once a request) and `answerHookCall` (once a call, after the secret is proved).
- `create` and `duplicate` refuse at `store.rulesMax`; with Pro on the 409 and Run Rule's and the hook's 429 carry
  `limit`, `used` and `max` (`tierRefusal`, tier/tier-refusal.ts). With Pro off the bodies are as they were.
- `automation-copy.ts`: `copiedRuleStatements` and `rulesFromFile` take `max`. A copy and a file land before the new
  plan has an owner (plan-copy.ts: `created_at` 0 until its first grant), so their callers pass `rulesCopyMax(env)`:
  the legacy 50 with Pro off, the largest tier's limit with it on.
- The list answers `runsPerDay` (the fixed 1,000), `rulesMax` (the fixed 50, Free's 25 for a guest's plan) and,
  with Pro on, `owner` (`routes/automation-tier.ts` `listTier`). The month's runs used are the subscription service's
  to say, read by the browser from the owner's summary, never the plan's.
- Rules: `create`, `duplicate` and Off to On ask `tier.count('rules', planId, held + 1, true)` (or `held` for Off to
  On, refused while the owner's total is over) after the plan's own 50; a delete tells `tier.recount`. The count is
  told again (`settleRuleCount`, ItemTier's `settle`, only where it changed) when a session joins (`plan-room-fetch.ts`,
  in the background) and in the daily upkeep (`maintain`), so a plan counted before Pro was on heals on its own.
- Runs: the runner spends one `automationRuns` through `tier.spend` once the conditions hold, before the first action
  (never for a resumed run); the month used drops the claim and writes the rule's `month:` line for the day; the
  wake's state keeps `monthUsed`, so the rest of the wake asks nothing.

### Messages to connections (`automation-sends.ts`)

- `sendMessages` takes `spend?: (amount) => Promise<SpendResult | null>` (the runner passes the tier's with Pro on, nothing
  for a dry run). Before the push it spends the sendable messages in one call; a refusal that leaves some (the
  service spends all or nothing) is asked once more for what is left, so a run makes at most two spend calls. The
  messages past what was spent (each one automation run) are not pushed: their lines read `MESSAGE_RUNS_USED`; when the service refused the request itself (`refusedByService`) every
  message goes uncounted, with no second call, and the outcome carries `skipped` (never `failed`, so the rule's failures are
  untouched). The
  runner ends such a run Skipped with that reason when nothing failed and no Wait holds it.

### AI credits (`automation-ai.ts`, `automation-draft-route.ts`)

- `runAiSteps` takes `spend?: () => Promise<SpendResult | null>`. After the day's cap is checked and before the call is
  marked it spends one credit; the day's count is read again after that await (another request may have asked), so
  the mark still follows its read with no await between. A refusal skips the step as the cap does, its line
  `AI_CREDITS_USED` (`@liveplanner/items`), or `AI_CREDITS_UNCHECKED` when the service refused the request.
- `draftRule` spends one credit per draft after its two caps pass and before the first ask; refused, 429
  `automation_ai_credits_used` with the marker, or 503 `automation_ai_unavailable` when the service refused the
  request.
- `plan-drafts.ts` and `form-drafts.ts` spend one of the signed-in person's credits (`personScope(accountId)`) after
  `spendPlanDraft`; refused, 429 `plan_draft_credits_used` / `form_draft_credits_used`. On the person's own key (or
  the plan's team's, for a rule) nothing is counted or spent: the caps and the credits are built-in AI's alone.

### Reports

- `runAutomations` reports `automationRuns` (the day's count, `reportRuns`) after a wake that ran, Run Rule after
  its run; `create`, `duplicate` and `remove` report `rules` (`reportRules`). Each through `tier.report`, so at most
  once a minute.

### The editor

Spec "What the editor shows". Nothing here holds a limit: every number is the api's, and Pro's own parts are the
kit's (`@liveworkspace/subscription-ui`).

- `apps/editor/components/tier/`: `plan-tier.ts` (`usePlanTier(owner)`: the owner view and, for the owner or the
  owning team, the owner's usage, from the kit's light half; `on` is false with Pro off in the build or no `owner`
  from the api; `voice` is how a sentence may name the tier and the tier above), `tier-words.ts` (every sentence, for
  automations, email, forms and roadmaps), `use-ai-credits.ts` (the month's credits around an AI ask) and
  `TierParts.tsx` (the offer button, See All Limits, the credits line and notice).
- `automations-tier.tsx`: the screen's `AutomationsTierContext` (`runsPerDay`, `rulesMax` and the plan's
  tier), provided by `AutomationsDialog` and read by the builder's panels and pickers. `AutomationsLimits.tsx` (the
  owner's month of runs meter and the two notices). `AutomationRefusal.tier` and `DraftRefusal.tier` carry a refusal's `limit`, `used` and `max`.
- Email to Board: `components/email-intake/EmailIntakeMonth.tsx`. Forms: `components/forms/FormMonth.tsx`. Roadmaps:
  `components/roadmap/RoadmapLimit.tsx` and `roadmap-limit.ts` (`RoadmapLimitReached`, thrown by `saveRoadmap` on the 409).
- Tests, each for the owner, a team's member and a collaborator, on `apps/editor/test/pro.tsx` (the kit's provider
  over a service stood in): `components/tier/tier-words.test.ts`, `components/tier/plan-tier.test.tsx`,
  `components/tier/AiCredits.test.tsx`, `components/automations/AutomationsTier.test.tsx`,
  `components/email-intake/EmailIntakeMonth.test.tsx`,
  `components/forms/FormMonth.test.tsx` and `components/roadmap/RoadmapLimit.test.tsx`.

### Tests

- `apps/api/src/plan-room/tier/test-tier.ts`: `fakeSubscription({ 'p:…': 'pro', 't:…': 'team' })`, a fetcher that
  answers the internal routes as the service does (entitlements by owner, spends and gauges counted against the
  tier's limits, items' counts summed); `proEnv(env, fake)`, which turns Pro on for a world's env before its plans are
  made; and `setPlanOwner(db, planId, ownerId, teamId)`. `automationWorld(planId, { pro: fake })` builds a world on it.
- `automations-tier.test.ts` (runs, rules, the list, the copy cap, what is asked and reported),
  `automations-tier-spend.test.ts` (runs and their messages, AI credits, Describe a Rule), `packages/subscription/src/item-tier.test.ts` (the
  tier itself), `routes/draft-credits.test.ts` (Describe a Plan and Describe a Form).
