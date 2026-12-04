# Architecture: blueprint

Derived from [architecture.md](../architecture.md) and [integrating-an-app.md](../integrating-an-app.md). The spec decides; this file only adds engineering precision, read from the code. Defaults are cited as `ARCn`. Paths are relative to the repository root.

## Domain and naming

| Term             | Identifier                                                      | Meaning                                                                                                                                                                                                                                                                            |
| ---------------- | --------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Origin           | `https://www.liveworkspace.app`                                 | Production; staging is `https://staging.liveworkspace.app`                                                                                                                                                                                                                         |
| Path route       | `routes` in `wrangler.toml`                                     | A Worker on a path of the zone; wins over the site's custom domain                                                                                                                                                                                                                 |
| Router           | `<app>/apps/router`                                             | An app's front Worker; forwards the platform's paths on the app's address                                                                                                                                                                                                          |
| Workspace proxy  | `@liveworkspace/sites/workspace-proxy`                          | The routers' one shared forwarding table                                                                                                                                                                                                                                           |
| Workspace origin | `WORKSPACE_ORIGIN`                                              | Which platform a router forwards to                                                                                                                                                                                                                                                |
| Service binding  | `[[services]]`                                                  | A direct Worker-to-Worker call, inside the account                                                                                                                                                                                                                                 |
| Request guard    | `@liveworkspace/api-kit/request-failure`                        | `guardRequest`: every storage-owning Worker's one answer to a throw                                                                                                                                                                                                                |
| Storage outage   | `storageOutageOf(err)`                                          | `'d1'`, `'durable-object'` or null: the storage failing on its own side                                                                                                                                                                                                            |
| Route words      | `createApiRouteLabel` (`@liveworkspace/telemetry/error-tokens`) | Method and known path words (`Get.Index.Items.Share`), never an id                                                                                                                                                                                                                 |
| Bearer readers   | `@liveworkspace/api-kit/bearer-credentials`                     | `createTokenBearer`, `createWorkbenchBearer`: an app api's API token and workbench session reads, bound once in its `index.ts`                                                                                                                                                     |
| Room wire        | `@liveworkspace/api-schema/room-wire`                           | `CursorMessage`, `isRoomOpRef`, `FormatMessage`, the grant frames, `ACCESS_CHANGED_CLOSE` 4005, `WORKBENCH_ENDED_CLOSE` 4006, `GRANT_LAPSED_CLOSE` 4007, `INDEX_GRANT_HEADER`, `ROOM_PING`/`ROOM_PONG` (liveplanner and livehuddle keep their own `FormatMessage` or copy for now) |

### When a request fails

Each storage-owning Worker's `fetch` is `guardRequest(run, answer)`: an app's api around `routeApiRequest`, each
service around its own dispatch (`serve` in accounts, index, media, community, telemetry and status; `handle` in
Drive's `dispatch.ts`). `answer` is built only when `run` threw: the route words, the Worker's own `json` (so CORS and
caching headers are its usual ones: community adds CORS on public routes only, telemetry `*`, index and Drive
`private, no-store`, accounts `no-store`), and, in an app's api only, `reportCrash`, its `Error·Api·Internal.<Route>`
emit (kept in `apps/api/src/index.ts`, where the telemetry emitter scan reads it). `failedRequestResponse`:

1. `storageOutageOf(err)`: `'d1'` when the message matches D1's own failures (`D1_ERROR: internal error`, `network
connection lost`, `D1 DB is overloaded`, `cannot resolve D1 DB due to transient issue`, `D1 DB storage operation
exceeded timeout`, `internal error while starting up D1 DB storage`, `D1 DB reset because its code was updated`);
   else `'durable-object'` when the error carries `retryable === true` or `overloaded === true`; else null.
2. An outage: `console.error('[<outage>] unavailable route=<route>', err)`, then `503 { error: 'storage_unavailable' }`
   with `Retry-After: 5`. No crash is reported.
3. Anything else: `console.error('api error route=<route>', err)`, `reportCrash()` (a throw there logs
   `[telemetry] crash report failed` and is swallowed), then `500 { error: 'internal_error' }`.
4. With `answer.page` (given only for a browser page load: the accounts Worker's sign-in routes), a
   `failureReference()` (`XXXX-XXXX`, from Crockford base32 by `crypto.getRandomValues`) is appended to either log
   line as ` ref=<code>`, and the answer is `page({ status: 503 | 500, reference })` instead of the JSON. A throw from
   `page` logs `[request-failure] error page failed` and answers the JSON.

### A Durable Object's alarm (`packages/api-kit/src/room-alarm.ts`)

- `roomAlarmAt(due, now)`: `max(due, now + ROOM_ALARM_FLOOR_MS)`.
- `armRoomAlarm(storage, due, now)`: drops the nulls in `due`; none left, `deleteAlarm()`; else
  `setAlarm(roomAlarmAt(min(due), now))`. It keeps the time it set per `storage` object (a `WeakMap`, so a woken
  object starts empty) and skips the call when the time is the same and still ahead (or both are "none"). Answers the
  time set, or null. Each room's `armAlarm` (livediagram, livedocuments, livehuddle `document-room.ts`, livedesign
  `design-room.ts`, liveplanner `plan-room.ts`) hands it its list.
- `disarmRoomAlarm(storage)`: forgets the remembered time, then awaits `deleteAlarm()`. Each room's `purge` deletes
  its alarm through it, never `storage.deleteAlarm()` directly, so the next `armRoomAlarm` on that storage always
  writes (a stale remembered time would skip re-setting an alarm still ahead).
- The index's `WebhookDispatcher.alarm` sets `roomAlarmAt(nextAt, now)`; the Drive mirror's `nextPassAt` floors
  its time the same way (it was `max(now, …)`), before `alarm` compares it with the alarm already set.
- Left at now, on purpose: `kick()`, Drive's `connect`, `check` and folder adoption, the export's `start` and its next
  chunk.

A handler that catches broadly and would turn an outage into another answer rethrows it first: status's snapshot read
(else an empty status, edge-cached), accounts' session read (else `401 signed_out`) and Drive's open and import (else
`502 google_failed`).

### A room's collaboration ledger (`packages/api-kit/src/room-ledger-store.ts`)

- `new RoomLedgerStore(storage, rules, clock?)`: `rules` is the product's pure module (`ledgerKey`, `ledgerPrefix`,
  `recordInLedger`, `tabLedgerFrom`, and `ledgerEntryAccumulates` where it has entries that need every op of a round:
  livediagram and liveplanner, a tab's `:vote` key, and livediagram's an element entry holding idea cards). Each
  room (livediagram, livedocuments, livehuddle `document-room.ts`, livedesign `design-room.ts`, liveplanner
  `plan-room.ts`) builds one over its DO storage; the five `room-ledger-store.ts` copies it replaces differed only in
  their imports.
- `record(op, seq)`: chained on one queue, so entries apply in the room's order. Reads the key, takes the stamp off,
  hands the product's `recordInLedger` the entry, and puts the result with `ledgerStamp: { seq, at }` added; an
  entry past `LEDGER_VALUE_MAX_CHARS` (120,000, measured without the stamp) is not written. A throw is swallowed.
- `record` also keeps the entry's index row, `ledger-seq:<tab>:<seq padded to 16 digits>:<entry key>` valued with
  its `at`: the row of the entry's previous stamp is deleted and the new one put in the same write as the entry (no
  await between them, so the runtime lands them together). A key that names no tab (`ledger:<tab>:...`) gets no
  row. At most every `LEDGER_MARK_EVERY_MS` it appends `{ seq, at }` to `ledger-marks`, keeping every mark from the
  last `LEDGER_RECENT_MS` and the newest before it (about 26 at most).
- `read(tabId, since?)`: waits for the queue. With `since`, a tab id with no `:`, a product prefix of
  `ledger:<tab>:`, `ledger-indexed` set and a mark at or before `now - LEDGER_RECENT_MS`, it walks the tab's index
  rows after `min(since, that mark's seq)` and fetches their entries with batched gets (`LEDGER_GET_BATCH` 128);
  otherwise it lists the tab's prefix. Either way it drops each entry whose stamp has `seq <= since` and
  `at <= now - LEDGER_RECENT_MS`; an entry with no stamp always goes. No `since`: every entry. The stamps are taken
  off before `tabLedgerFrom`. A `since` below the stored floor (`ledger-floor`, read once per instance) logs
  `[ledger] stale cursor`. `ledger-indexed` and `ledger-marks` are read once per instance.
- The room's `GET /ledger?tab=&epoch=&since=` passes the save's cursor seq; the api's `fetchRoomLedger` sends it.
  The Participant answers write (`room-participant.ts`) reads with no `since`.
- `upkeep({ now, seq, tabs })`: on the queue, pages through every `ledger:` key (`LEDGER_UPKEEP_PAGE` 128, by
  `startAfter`, skipping any key not past the last one so a store that ignores the cursor still ends). An entry with
  no stamp is stamped `{ seq, at: now }`. An entry stamped at or before `now - LEDGER_RETENTION_MS` is deleted unless
  `ledgerEntryAccumulates` says so and its key starts with a stored tab's prefix (`tabs`, the ids in the room's
  `tabs` table; null when the room has no schema or no tabs, which keeps every accumulating entry). The highest seq
  deleted raises `ledger-floor`. A stamped or deleted entry's index row is put or deleted with it; until
  `ledger-indexed` is set, the pass also puts the row of every entry it keeps, and sets `ledger-indexed` once it
  finishes. Answers `{ dropped, stamped }`. Each room runs it first in its daily `maintain`,
  logged `[ledger] upkeep` when it changed anything, `[ledger] upkeep failed` on a throw, never stopping the rest.
- `settled()`: the queue; `purge` awaits it before `deleteAll`.

### One room, five products (`packages/index-app/src/room/`, `packages/api-kit/src/room/`, `packages/automations/src/room/`)

The rooms: livediagram, livehuddle, livedocuments, liveknowledge `apps/api/src/document-room/`, livedesign
`apps/api/src/design-room/`. A shared module imports no product package; it takes `RoomHost` (structural: the room's
`state`, `readSession(ws)`, `opRates`, and its send and close) and per-product hooks. A product calls a shared
function straight from where it is used; a product file stays only to hold what is its own (its hooks, its frame
rules, its session attachment).

#### Sessions

`packages/index-app/src/room/sessions/`, imported as `@liveworkspace/index-app/room/sessions/<module>`: in index-app,
not api-kit, because it runs on index-app's grant rules (room-ticket.ts) and index-app already imports api-kit, so
api-kit importing it back would make a package cycle. All five rooms run it. A room calls these functions itself (its
`broadcast` is `broadcastFramed(this, FRAME_RULES, ...)`); the product files keep only `FRAME_RULES` (liveknowledge's
`frameRules(room)`), `renewGrant`'s and `roomFetch`'s hooks, the positional `acceptSession`, `liveSessions`' holds,
`dropSession`'s leave work and `noteMultiplayer`'s report.

- `room-host.ts`: `RoomHost<S, M>`, the room as the session code sees it: `state` (its `getWebSockets(tag?)` and
  `acceptWebSocket`), `readSession(ws)`, `opRates` (only its `delete`) and the product's own `broadcast`. A module
  that needs more asks for it in its own type (`FramingHost` adds the `scopes` and `viewers` caches, `PresenceHost`
  the agents and the roster fan-out, `OrderedRoom` the epoch, seq, log and ledger).
- `sockets.ts`: `sendTo`, `closeSockets`, `closeSocket`; the closes a change makes (`closeSessionsOfChangedLink`,
  4003; `closeSessionsForAccessChange`; `closeAllIfTrashed` with the trashed op and code (`DOCUMENT_TRASHED` by
  default, livedesign's own `design-trashed`);
  `closeAllReverted`); `turnAwayIfFull` (people and `VIEW_ONLY_TAG` views counted apart; `viewOnly` null for a room
  that has no views) and `admitSocket`; and the framing: `scopeOf`, `viewerOf`, `frameFor`, `replayFor`,
  `broadcastFramed`, `sendToPresenceFramed`. Hooks (`FrameRules`): `opForScope` (every product's own), `opForSocket`
  and `opForViewer` (liveknowledge's draft filter and a page's people as a Viewer reads them).
- `order.ts`: the ordered stream. `sequenceMutation`, `broadcastSystemOp`, `restoreOrder` (documents, knowledge and
  design; diagram and huddle read the same `ORDER_STATE_KEY` inline, since their tests time the wake to the reads it
  awaits), and `sendCatchup`, which frames a resolved catch-up as the live relay does (each product keeps its own
  `resolveCatchup`).
- `grants.ts`: `nextGrantDue`, `checkGrants` (a lapsed socket closed directly, one pass for the room) and
  `renewGrant`. Hooks: the index service and env, `itemOf(session)`, `takeHead`, `armAlarm`, and `trashed` (`DOCUMENT_TRASHED` by default): a fresh
  grant on an item in the Trash ends the session with that close, in every room.
- `presence.ts`: `socketByPresence`, `sendFollowers`, `noteFollow`, `releaseSelectionLock`, `handleAgentPresence`,
  `clearAgentsFor` (the trashed op, `document-trashed` by default), `dropSession` (hooks `leaving` and `left` for a product's own leave
  work: diagram's relay, baton and service status; huddle's calls, knocks, bells, games, call meter, attendance and
  item call), `liveSessions` (a `more` hook adds documents', knowledge's and design's `holds`), `roomPeople`,
  `noteMultiplayer` (the product's `report`) and `broadcastPresence` (an early agent sweep that fails is logged in
  every room).
- `door.ts`: `openRoomDoor`, the room's `fetch`: internal endpoints, the upgrade, a full room (`turnAway`, diagram
  and huddle; the other three turn a full room away inside their `acceptSession`), a join its link change left
  behind, then the product's `accept` and `join`. `revokeLinkSessions` ends a revoked or rescoped link's sessions
  (every product's `revokeCodes`).
- `head.ts`: `sqlItemHeadSync`, the item's owner and team in its own row (`table`, `stored`, `before`, `taken`
  hooks); `namespace.ts`: `localNamespace`, the room's own binding answering its own id with itself.
- `testing.ts`: a fake room and sockets for these modules' tests (held at 100% coverage in index-app's
  `vitest.config.ts`).

What stays each product's own: its session attachment and the positional `acceptSession` that builds it, its
inbound frame switch (`room-message.ts`, `*-room-frames.ts`), the paragraph holds (documents and knowledge, all
article-hold rules of their own), the alarm's duty list, purge, drains and upkeep (`room-lifecycle.ts`,
`room-content-state.ts`, `*-room-content.ts`), what the constructor wires (`room-wiring.ts`: the facilitator, the call
meter, the internal surface) and the item doors in `room-rpc.ts` and `*-room-doors.ts` beyond `revokeCodes`.

#### Storage glue

`packages/index-app/src/room/storage/`, imported as `@liveworkspace/index-app/room/storage/<module>`, beside the
sessions and the outbox kit it runs on: index-app's own outbox, anonymise and connection functions are imported
directly, never passed in. The modules take the product's database and hooks, never the room. Only
`@liveworkspace/snapshots` sits above index-app, so its `clearSnapshotAuthors` is the one function a product passes.

The defaults every room shares: `roomTables(item)` names the item's table, its `<item>_tabs` link and the
`<item>_id` column, and `roomOutbox(item)` the `outbox` table (`item` is `document` unless the room is livedesign's
`design`); the Community listing is community's `COMMUNITY_LISTED_QUERY`; the owner's newest save goes to the
accounts Worker with the env's own credentials; parked keys are always tended; the tab cap is api-schema's
`MAX_TAB_BYTES`, logged as `drive-import`; a tab's connection is index-app's `storedTabConnection` and
`tabConnectionOf`; the fields a tab read adds are `<item>Id`, `orderIndex`, `updatedAt`, `rev`, `folder`,
`folderColor` (where tabs keep a hue) and `connection`; and the anonymised person is `ANONYMISED_PERSON`.

| Module         | What it holds                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Product hooks                                                                                                                                                                                                                                                                                                 |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `outbox.ts`    | `drainRoomOutbox`: the due keys pushed through `drainIndexOutbox` and the images to the media service at once, the sole editor named on what turned resolved or done, the keys settled, parked keys tended. `collabPushOf`, `readRoomContentSummary` (a count not yet known reads -1 and counts as content; a body is parsed only for a tab counted 0), `roomItemSummary`, `pushRoomImageRefs`, `syncRoomImageRefs`, `forgetRoomImageRefs`, `soleEditorPerson`, `elementsOfTabData`, `roomTables`, `roomOutbox`. | `item`, `collab` (the tab's Inbox rows and suggestions, the tab name on rows, the CollabWatch, a person's name; null: no Inbox, tab keys settled unpushed), `summary` (`statsSql`, `contentWhen`, `readStats`, and `of`, the summary under the product's mode), `images` (placed, grant, kept), `imagesKind`. |
| `comments.ts`  | `exportRoomComments`, `exportThreadsOfTabRow`, `exportThreadsOfElements`, `exportedComment`: the export door's threads, oldest comment first, an anonymised author dropped.                                                                                                                                                                                                                                                                                                                                      | `started`, `rows`, `more` (threads kept beside the tabs).                                                                                                                                                                                                                                                     |
| `file.ts`      | `envelopeTabOfRow`, `exportRoomFile` (`not_found`, `unchanged`, or the file), `readFileTabs` (a malformed tab `invalid_file`, one past the cap `too_large`), `copiedRulesOf`.                                                                                                                                                                                                                                                                                                                                    | The tab body's migrations and check, `elements` (freeze sheet sources, cap actions), `folderColour` (off in liveknowledge), `item`, the name, the drawn count, the envelope's `body`.                                                                                                                         |
| `snapshots.ts` | `snapshotRouteOf`, `snapshotCallerOf` (an Editor of the whole item, never a workbench session; a token is refused), `isSnapshotTaken`, `snapshotTextOf`, `revertedTabsOf`.                                                                                                                                                                                                                                                                                                                                       | `workbench`, `mayEdit`, `person`. The product wires them to `serveSnapshots` and its own revert writes.                                                                                                                                                                                                       |
| `anonymise.ts` | `anonymiseRoom`: every id they had off the tabs, changesets, owner, email claims and snapshots' authors in one batch; with `versions`, Version History's authors in the batch and its bodies after it (`tabVersionAuthorsWrite`, `anonymiseTabVersions`).                                                                                                                                                                                                                                                        | `clearSnapshotAuthors` (snapshots'), `item`, `writes` (rows only the product keeps, in the batch), `versions` (livedocuments' and liveknowledge's named versions, last).                                                                                                                                      |
| `route.ts`     | `roomRouteIdentity` (the caller as plain data across the RPC), `roomRouteContext` (rebuilt in the room), `isItemCreate`.                                                                                                                                                                                                                                                                                                                                                                                         | None: the product's own context type receives it.                                                                                                                                                                                                                                                             |

Every room uses each module (livediagram, livehuddle, livedocuments, liveknowledge, livedesign). What each product
keeps on its own:

- livediagram and livehuddle count an article's writing and a former Form tab's form as content; livedocuments and
  liveknowledge an article's writing; livedesign only its elements. Each names its own Details mode.
- livehuddle has no Inbox (`collab: null`); livedesign names the tab on its Inbox rows and keys its images push
  `media`; liveknowledge titles a note by its words, pushes its pages' suggestions and its sources folder, and exports
  its page threads.
- liveknowledge's tabs carry no folder hue; livehuddle's snapshots know no workbench sessions; liveknowledge asks no
  snapshot retention of the owner's tier.
- The migration door (`document-migration.ts`, `design-migration.ts`), the Community post (`community-post.ts`),
  the connected tab (`connected-tab.ts`) and tab shares (`tab-shares.ts`) were already thin over index-app's and
  community's kits and stay each product's binding; `room-community.ts` acts on the room itself and stays with it.

#### Automations kit steps

The steps themselves (add a tab, mail, snapshots, sends, the cross-app door) were already
`@liveworkspace/automations/room`'s; what each room still repeated was the glue round them. It is shared in two
places, because `@liveworkspace/automations` reaches `@liveworkspace/index-app`, which depends on api-kit: api-kit
can't import the engine, so what needs the engine's classes lives beside them.

- **`@liveworkspace/api-kit/room/automations/kit-outline`**: `roomItemOutline(stored, url, reads)` builds the outline
  a run reads (the name, or Untitled; the link; the owner; the tabs; the people; `editedAt` once saved) from the
  room's stored outline. `outlinePeople` names the team's joined accounts (`Someone` for no name, at most
  `OUTLINE_PEOPLE_MAX`, 200) and then the owner (`The owner` with no profile) once. `itemTabUrl(itemUrl, tabId)` is
  the editor's `#t=` pin. Hooks (`OutlineReads`): `team(teamId)` and `ownerName(ownerId)`.
- **`@liveworkspace/api-kit/room/automations/kit-text`**: `itemText({ tabs, tab, render, max }, tabId?)` is Summarise
  with AI's text: one tab's render, or every tab under `# <name>` in order, a tab at a time, stopped once `max`
  (`AI_SUMMARISE_TEXT_MAX`) is held. `pagesWords(rendered)` keeps only the words of a `pages` view (no header, no
  layouts line, no coordinates note), for livedocuments, liveknowledge and livedesign; livediagram and livehuddle
  render their `outline` view whole.
- **`@liveworkspace/automations/room` `room-wiring.ts`** (`src/room/app/`): the room through one structural shape,
  `AutomationsRoom` (`state` with its SQL, `put` and `waitUntil`; `schemaReady`; `armAlarm`; `tier`; `standing`;
  `automations`; `collab?`). `newRoomEngine(room, { kinds, kit })`, `newRoomCollabWatch(room, { item?, rows })`
  (it follows every rule write; the links are `<item>_tabs`, `document_tabs` by default),
  `newRoomStanding(room, { item?, itemWord, collab? })` (kept under `standingKey(item)`, `documentStanding` by default;
  `collab` defaults to true, livehuddle alone has no comment watch),
  `roomDoors(room, { started, ensure })`, `restoreRoomAutomations`, `runRoomAutomations` and
  `forgetRoomAutomations` (each touches the watch only where the room has one; a room calls them directly). `roomKitShared(room, input)`
  (`itemId`, `app`, `baseUrl`, `index`, `env`, `telemetry`) is the half of the kit every room binds alike: `sends`,
  `crossApp`, `ai` with its gateway, `telemetry`, `hookUrl`, `putAway` and `defer`. `crossAppAuthor(id, profile)` names a step's author from
  another app, `Someone` where the profile can't be read.
- **`@liveworkspace/automations/room` `version-steps.ts`**, for the rooms whose tabs keep named versions
  (livedocuments and liveknowledge): `queueVersionEvent(host, kinds, kind, input)` for Version Named and Version
  Restored, `personWho` and `ruleWho` for who did it, `versionStepRunners(input)` for Name This Version and Restore a
  Version, and `namedVersionsOf(db, ids)` for the kit's `owns`, 40 ids a query. Hooks: the app's kind names
  (`VersionKinds`), `namedMax`, `truncateName`, and its version routes (`nameCurrent`, `readDocument`, `readVersion`,
  `versionName`, `restore`). Agent Made Changes is the platform's `queueAgentChanged` (`host.ts`), which each room's
  `version-events` re-exports.

Each room's `automations/` keeps its file names and exports, each now a few lines over these: `document-automations`
(livehuddle `space-automations`, livedesign `design-automations`), `document-kit` (`space-kit`, `design-kit`),
`kit-outline`, `kit-text`, `cross-app-door`, and in livedocuments and liveknowledge `kit-versions` and
`version-events`. What stays the product's: its kinds, its stored outline and link,
its agent view, the template compiler and tab write behind `kit-add-tab`, its accounts and email reads behind
`kit-mail`, its snapshot door behind `kit-snapshots` (each already one call into the platform's step), the steps and
events of its own (livehuddle's Suggestion Box and visits, liveknowledge's knowledge, questions and reviews,
livedesign's components, livediagram's polls), and the schema calls (`hasSchema` and `ensureSchema` in livediagram and livehuddle, `storedSchema` and the content module's
`ensureSchema` in the rest). Two differences between the copies are kept as each product had them: the kit's
`itemWord` (livediagram says `canvas` and livedocuments `document`; the rest their kinds' word) and livehuddle's
standing, which has no comment watch.

## Behaviour and state

### How a request reaches a service

1. On `liveworkspace.app` (and `staging.`), a Worker's `routes` path pattern wins over the site's custom domain, so
   `/api/auth/*` reaches accounts, `/api/index*` the index, and so on (the table under "The services"); every other
   path is the site.
2. Between services, a call goes over a service binding (`[[services]]`, never leaving the account) where one is
   declared, else over the public route.
3. On an app's address, its router first answers its platform paths through `routeToWorkspace`
   (`packages/sites/src/workspace-proxy.ts`), and everything else goes to the app's own Workers.
   Every app's router is one routing table, `createAppRouter` (`packages/sites/src/app-router.ts`), which each
   app's `apps/router/src/index.ts` binds once to its name, its editor's routes, its help categories and its own
   old addresses; its tests are one suite too (`packages/sites/src/app-router-testing.ts`), run by each app.

### A router's forward (`routeToWorkspace`, in order)

1. The first route whose `prefix` matches the path (as itself, anything under it, or a file beside it); none: `null`,
   and the router carries on.
2. The target is the path with `prefix` swapped for `target`, the query kept, on `WORKSPACE_ORIGIN` (unset is
   production's). The fragment never leaves the browser.
3. A request already carrying `X-Liveworkspace-Proxy`, or a target on this same host, is answered `508` (`router:
already forwarded once` or `router: WORKSPACE_ORIGIN is this site`), so a misconfigured origin can't loop.
4. Cookies by the route's mode: `drop` removes them; `flow` sends only the sign-in's own `lw_flow.`-prefixed cookies,
   under their own names; `pass` sends them as they are.
5. Headers set: `X-Liveworkspace-Proxy: <app>`, `X-Liveworkspace-Client-IP` from `CF-Connecting-IP`,
   `X-Liveworkspace-Proxy-Secret` from the router's `WORKSPACE_PROXY_SECRET` (`proxySecret`; any copy the caller sent
   is removed first, and none is sent when the router has no secret), and `X-Forwarded-Host`. Method, body and
   `Authorization` come along; redirects are not followed.
6. The answer: a `Location` inside a forwarded route is turned back to the app's address (`locationOnApp`); a
   `Set-Cookie` is removed, except on a `flow` route, where each is renamed `lw_flow.<name>`, scoped to the route's
   path, `HttpOnly`, `Secure`, `SameSite=Lax`, and capped at 900 s (a cleared cookie stays cleared).

| Route         | Prefix → target                                            | Cookies |
| ------------- | ---------------------------------------------------------- | ------- |
| Explorer      | `/explorer` → `/explorer`                                  | drop    |
| Site assets   | `/_liveworkspace` → `/_liveworkspace`                      | drop    |
| Sign-in pages | `/sign-in`, `/sign-up`, `/consent` (with an OAuth request) | drop    |
| Accounts API  | `/api/workspace/auth` → `/api/auth`                        | flow    |
| Account API   | `/api/workspace/account` → `/api/account`                  | drop    |
| Workbench     | `/api/workbench` → `/api/account/workbench`                | drop    |

The index (`forwardToIndex`, `INDEX_ORIGIN`), Drive (`forwardToDrive`) and previews (`previewsTargetFor`) have their
own forwards in the same file, each dropping the app's cookies and carrying the visitor's address. The index's also
carries the router's secret; Drive's and previews' never do (they count no address), and drop any copy the caller sent.

### Which Worker a forward reaches

A router reaches liveworkspace's Workers over service bindings (`WorkspaceBindings` in `workspace-proxy.ts`), declared
in each router's `wrangler.toml` at the top level and again, `-staging`, under `[env.staging]`. `[env.local]` declares
none.

| Binding               | Production Worker         | Staging Worker                    | Carries                                                                     |
| --------------------- | ------------------------- | --------------------------------- | --------------------------------------------------------------------------- |
| `WORKSPACE_SITE`      | `liveworkspace-site`      | `liveworkspace-site-staging`      | the Explorer, the Community page, the sign-in pages, `/_liveworkspace`      |
| `WORKSPACE_ACCOUNTS`  | `liveworkspace-accounts`  | `liveworkspace-accounts-staging`  | a workspace route whose target is under `/api/auth` or `/api/account`       |
| `WORKSPACE_INDEX`     | `liveworkspace-index`     | `liveworkspace-index-staging`     | `/api/index/*` (`forwardToIndex`)                                           |
| `WORKSPACE_DRIVE`     | `liveworkspace-drive`     | `liveworkspace-drive-staging`     | `/api/drive/*` (`forwardToDrive`)                                           |
| `WORKSPACE_MEDIA`     | `liveworkspace-media`     | `liveworkspace-media-staging`     | previews and the share doors (`routeToPreviews`), `/oembed`'s card          |
| `WORKSPACE_COMMUNITY` | `liveworkspace-community` | `liveworkspace-community-staging` | the Community page's post head and sitemap reads (`routeCommunity`'s fetch) |

`routeToWorkspace` picks the binding by the target path, as the zone's routes would (`workspaceBindingFor`: accounts
for `/api/auth` and `/api/account`, the site otherwise). `viaBinding(binding)` gives the forward its fetch: the
binding's when there is one, else the public route. The request is unchanged either way: the URL (so the host the
Worker sees) is the target on `WORKSPACE_ORIGIN` or the service's origin, with the same headers and body, so
`X-Forwarded-Host`, the visitor's address and the proxy secret arrive as over the public route. `forwardOr502`'s
deadline applies to both. A binding that throws is answered `502`, never retried over the public route (a request's
body can be read once, and a write must not go twice).

An app API's workbench forward (`/api/workbench/*` in livediagram's, liveplanner's, livedocuments' and livedesign's
`src/index.ts`) passes `routeToWorkspace` `fetch: accountsFetch(env.ACCOUNTS)` (`@liveworkspace/auth-client`), so it
reaches accounts over the API's own binding. `accountsFetch` hands the binding the `Request` itself (its method,
headers, body and signal, never only its URL), and keeps a clone of a request with a body for the public-route
fallback when local dev answers that the accounts Worker isn't running; a binding that throws on a request with a
body is rethrown (`forwardOr502` answers it `502`), never retried, as above.

## Interfaces and contracts

The tables below are read from each `wrangler.toml`, the root `package.json`, `apps/site/next.config.ts` and
`packages/sites/src/workspace-proxy.ts`.

## Security and trust

Forwarded requests from a router carry the visitor's address in `X-Liveworkspace-Client-IP`, set from
`CF-Connecting-IP` and never copied from the caller. The Explorer's, the index's and Drive's forwards drop the app's
cookies, so no app cookie reaches the platform.

accounts and the index are publicly routed, so anyone can send them `X-Liveworkspace-Client-IP`. They count a named
address as the visitor's (`trustedClientAddress`, `@liveworkspace/sites/network`) only when the request's
`X-Liveworkspace-Proxy-Secret` matches their own `WORKSPACE_PROXY_SECRET` (compared in constant time); otherwise they
count the connection's own `CF-Connecting-IP`, so a direct caller can't rotate a made-up address past a per-network
limit. The secret is one value, set on every app's router and on accounts and the index, per environment. A receiver
with no secret set trusts the named address as before, so the code deploys safely in any order; the secret goes on
the routers first, then on the receivers (on a receiver first, every app's visitors would count as their router's one
address until the routers have it too).

A server request to a URL someone gave (connections, live status, `upload_image` by URL, link unfurls) holds its host
to `@liveworkspace/model-core/private-host` (architecture.md "Fetching a URL someone gave"): `classifyHost(hostname)`
lower-cases it, drops IPv6 brackets and one trailing dot, reads it left to right as an IPv4 address (four decimal
parts of 0 to 255, no leading zeros), an IPv6 address (eight hextets, one `::`, an optional IPv4 tail) or a name, and
answers `{ host, kind: 'address' | 'name', private }`. An address is private when `isPrivateAddress` holds; a name
when `isInternalHostName` does (single label, `localhost`, `INTERNAL_HOST_SUFFIXES`, or a numeric last label); a host
that has a colon or bracket yet no IPv6 address is private. `parsePublicHttpsUrl` refuses every `address` as well,
`checkPublicHop(raw, resolve, schemes)` (`@liveworkspace/api-kit/public-fetch`) lets a public `address` through
without a lookup and resolves a public `name` (`resolvesPublic`), refusing a private answer, credentials in the URL,
and a scheme outside `schemes` (`'https'`: https on 443; `'http'`: http or https on any port). `fetchPublicBytes` runs
it with `'https'` and `unfurl` with `'http'`, each on every hop, following redirects with `redirect: 'manual'`.
`isBlockedHost` is `classifyHost(hostname).private`, the unfurl route's check before any lookup. `@liveworkspace/api-kit/public-address` re-exports `isPrivateAddress` for its
callers. One parity test (`packages/api-kit/src/private-host-parity.test.ts`) runs every private, internal and metadata
host through all three, and a CPU-time test holds the parser linear on 50,000-character hosts.

## Performance and limits

One origin means no CORS preflight for the site's own calls. Each service's blueprint holds its budgets.

## Observability

Every storage-owning Worker logs a request that threw as `[d1] unavailable route=<route>`, `[durable-object]
unavailable route=<route>` or `api error route=<route>`, with the error; the route never carries an id.
Each Worker's own logs are in its blueprint. The status service checks every service hourly
([009-status](../../009-status/README.md)).

## The services

Production names and bindings (staging adds `-staging` to every Worker, database and bucket name and routes on
`staging.liveworkspace.app`), from each `apps/<service>/wrangler.toml`:

| Service      | Worker                       | Routes                                                                                                            | D1                           | R2                    | Durable Objects  | Service bindings              | Crons                        | Dev port |
| ------------ | ---------------------------- | ----------------------------------------------------------------------------------------------------------------- | ---------------------------- | --------------------- | ---------------- | ----------------------------- | ---------------------------- | -------- |
| accounts     | `liveworkspace-accounts`     | `/api/auth/*`, `/api/account/*`, `/.well-known/openid-configuration*`, `/.well-known/oauth-authorization-server*` | `liveworkspace-accounts`     |                       | `WorkbenchStore` | `INDEX`, `TELEMETRY`, `DRIVE` | `17 * * * *`, `*/15 * * * *` | 8787     |
| index        | `liveworkspace-index`        | `/api/index*`                                                                                                     | `liveworkspace-index`        |                       |                  | `DRIVE`, `ACCOUNTS`           | `23 4 * * *`, `*/15 * * * *` | 8793     |
| drive        | `liveworkspace-drive`        | `/api/drive*`                                                                                                     |                              |                       | `DriveMirror`    | `INDEX`, `ACCOUNTS`           | (alarms per Durable Object)  | 3011     |
| media        | `liveworkspace-media`        | `/api/media*`, `/api/previews*`                                                                                   | `liveworkspace-media`        | `liveworkspace-media` |                  | `INDEX`                       | `41 3 * * *`                 | 8792     |
| community    | `liveworkspace-community`    | `/api/community*`                                                                                                 | `liveworkspace-community`    |                       |                  |                               |                              | 8791     |
| subscription | `liveworkspace-subscription` | `/api/subscription*`                                                                                              | `liveworkspace-subscription` |                       |                  | `ACCOUNTS`                    | `17 * * * *`                 | 8794     |
| telemetry    | `liveworkspace-telemetry`    | `/api/telemetry*`                                                                                                 | `liveworkspace-telemetry`    |                       |                  |                               | `17 3 * * *`                 | 8790     |
| status       | `liveworkspace-status`       | `/api/status*`                                                                                                    | `liveworkspace-status`       |                       |                  |                               | `7 * * * *`                  | 3010     |
| site         | `liveworkspace-site`         | `liveworkspace.app`, `www.liveworkspace.app` (custom domains)                                                     |                              |                       |                  |                               |                              | 3000     |

Every route is on the `liveworkspace.app` zone and every `wrangler.toml` pins `account_id =
"851be7d244b76a6557bcbe6c4ded80f5"`. `apps/migrate` has no `wrangler.toml`: it is never deployed.

Each product's API Worker (`<product>-api`, `-staging`) binds `ACCOUNTS` to `liveworkspace-accounts` and `INDEX` to
`liveworkspace-index` (`-staging` each), and fetches accounts' token keys and the index's grant keys through them
(`@liveworkspace/auth-client` `keysFrom`), its items' Durable Objects included; the public route is the fallback
when a binding is missing, throws or takes over 2 s (`BOUND_KEYS_TIMEOUT_MS`), as on a local run without that service.

Each product's API Worker, media and the index also read the four subscription vars (`SubscriptionEnv` in
`packages/subscription`): `PRO_ENABLED` (`"false"` in every `[vars]`; our own deploys turn it on, `PRO_ON` in
`.github/scripts/deploy-group.mjs`), the secret `SUBSCRIPTION_KEY`, `SUBSCRIPTION_URL` (staging's own in
`[env.staging.vars]`) and the `SUBSCRIPTION` binding to `liveworkspace-subscription` (`-staging`). Both bindings are
on; without one the client fetches the public route. The subscription Worker deploys like any other; its first production deploy
creates its database ([019-subscription/blueprints](../../019-subscription/blueprints/README.md#before-the-first-deploy)).

## Root scripts

From the root `package.json`:

| Script             | Runs                                                                                   |
| ------------------ | -------------------------------------------------------------------------------------- |
| `dev:workspace`    | the site, the help centre and all eight services in one `wrangler dev` (below)         |
| `dev:site`         | `@liveworkspace/site` alone (`next dev --port 3000`)                                   |
| `dev:accounts`     | `@liveworkspace/accounts` (`wrangler dev --port 8787 --local-upstream localhost:3000`) |
| `dev:telemetry`    | `@liveworkspace/telemetry-service` (`--port 8790`)                                     |
| `dev:community`    | `@liveworkspace/community-service` (`--port 8791`)                                     |
| `dev:subscription` | `@liveworkspace/subscription-service` (`--port 8794`)                                  |
| `dev:media`        | `@liveworkspace/media-service` (`--port 8792`)                                         |
| `dev:index`        | `@liveworkspace/index-service` (`--port 8793`)                                         |
| `dev:status`       | `@liveworkspace/status-service` (`--port 3010`)                                        |
| `dev:drive`        | `@liveworkspace/drive-service` (`--port 3011`)                                         |

Inspector ports, one per Worker when each runs alone: 9130 accounts, 9131 telemetry, 9132 community, 9133 media, 9134 index, 9135 status, 9136 drive, 9138 subscription. Status runs with `--test-scheduled`, `ENVIRONMENT=development` and `PLATFORM_ORIGIN=http://localhost:3000`; accounts with `--local-upstream localhost:3000`.

### One process (`packages/local-workers`)

`dev:workspace` sets `LOCAL_WORKERS=workspace` (the one group, `groups.mjs`) and turbo runs
`@liveworkspace/local-workers`' `dev` beside the site and the help centre; turbo passes the variable through (`turbo.json`).
`start.mjs`:

1. Reads each Worker's package `dev` script (`workers.mjs`): the steps before `wrangler dev` (`.dev.vars`, local D1
   migrations, seeds) and that command's `--port`, `--var` and `--local-upstream`. Wrangler gives `--var` to the first
   Worker only, so each Worker gets `local-workers.wrangler.json` (gitignored) beside its wrangler.toml: its top level
   with its `--var` values folded in and its routes and environments dropped. A Worker whose `dev` names an `--env`
   can't join (one `wrangler dev` takes one for all). A port with no `--port` comes from `[dev] port`.
2. Links each Worker's `.wrangler/state` to `liveworkspace/.wrangler/local-workers/state` (`state.mjs`), since one
   Miniflare keeps one state folder; a Worker's own state is copied in first, never over the shared copy, and its old
   folder kept as `state.before-shared`. Migrations, seeds and `wrangler d1 execute --local` in a Worker's folder
   reach the same data. Then runs each Worker's steps, one Worker at a time (two migrations at once on the one state
   folder fail with `SQLITE_BUSY`).
3. Runs `wrangler dev -c <gateway> -c <each Worker> --persist-to <shared state>` on the gateway port (3009), with the
   inspector on accounts' old port (9130). `LOCAL_WORKERS_PORT_OFFSET` moves all of them, to run or measure a second
   copy beside a running one (with its own `WRANGLER_REGISTRY_PATH`: its vars still name the usual ports).
4. Once the gateway answers, pipes each Worker's own port to it over TCP (`forward.mjs`, on 127.0.0.1 and ::1), bytes
   unchanged, so WebSocket upgrades pass through.

The gateway (`gateway.mjs`) picks the Worker by the request's port (its URL, else its Host header), rebuilds the URL
on the origin that Worker saw alone (`http://localhost:3000` for accounts), and calls it over a service binding.
`/__scheduled?cron=...` on any Worker's port runs that Worker's `scheduled()`, which `--test-scheduled` gave status
alone. Every Worker is in wrangler's dev registry, so a product's own `wrangler dev` reaches them over its service
bindings (its api's `ACCOUNTS` and `INDEX`), as before.

## The site's dev forwards

`apps/site/next.config.ts` rewrites, in development only, each path to its Worker, each origin overridable by an
env var:

| Path                                                          | Default target          | Override                  |
| ------------------------------------------------------------- | ----------------------- | ------------------------- |
| `/api/auth/*`, `/api/account/*`, `/.well-known/*`             | `http://localhost:8787` | `ACCOUNTS_DEV_ORIGIN`     |
| `/api/telemetry/*`                                            | `http://localhost:8790` | `TELEMETRY_DEV_ORIGIN`    |
| `/api/community/*`                                            | `http://localhost:8791` | `COMMUNITY_DEV_ORIGIN`    |
| `/api/previews/*` (not `/api/media/*`: no site page calls it) | `http://localhost:8792` | `MEDIA_DEV_ORIGIN`        |
| `/api/index/*`                                                | `http://localhost:8793` | `INDEX_DEV_ORIGIN`        |
| `/api/status/*`                                               | `http://localhost:3010` | `STATUS_DEV_ORIGIN`       |
| `/api/drive/*`                                                | `http://localhost:3011` | `DRIVE_DEV_ORIGIN`        |
| `/api/subscription/*`                                         | `http://localhost:8794` | `SUBSCRIPTION_DEV_ORIGIN` |

## The routers' forwards

`packages/sites/src/workspace-proxy.ts`, used by all four routers:

| On the app's address                                              | Goes to on liveworkspace.app       | Constant                                   |
| ----------------------------------------------------------------- | ---------------------------------- | ------------------------------------------ |
| `/explorer`, `/explorer/*`                                        | the same path                      | the explorer route (`prefix: '/explorer'`) |
| `/_liveworkspace/*`                                               | the site's build assets            | `SITE_ASSET_PREFIX`                        |
| `/sign-in`, `/sign-up`, `/consent`                                | the same pages                     | the sign-in page list                      |
| `/api/workspace/auth/*`                                           | `/api/auth/*`                      | `ACCOUNTS_ON_APP_PATH`                     |
| `/api/workspace/account/*`                                        | `/api/account/*`                   | the account route                          |
| `/api/workbench/*`                                                | `/api/account/workbench/*`         | the workbench route                        |
| `/api/drive/*`                                                    | the same path, cookies dropped     | `DRIVE_PATH`, `forwardToDrive`             |
| `/api/previews/*`, `/api/share/<code>/image.svg\|image.png\|card` | `/api/previews/…`                  | `PREVIEWS_PATH`, `previewsTargetFor`       |
| `/status`                                                         | the status page at the app's group | `STATUS_PATH`, `statusPageUrl`             |

The visitor's address travels as `X-Liveworkspace-Client-IP` (`WORKSPACE_CLIENT_IP_HEADER`), set from
`CF-Connecting-IP`, never from what the caller sent. `workspace-proxy.test.ts` holds all four routers to this.

Every forward goes through `forwardOr502`, over the target's service binding when the router has one ("Which Worker a
forward reaches"): `502` (`no-store`) when the origin can't be reached, and `504` (`no-store`)
when its headers haven't come back within `FORWARD_DEADLINE_MS` (30 s). The deadline is the request's own timer
(`forwardDeadlineFor`), cleared once the headers arrive, so a streaming body is never cut; it is skipped for an
`Upgrade`, a body over `FORWARD_UPLOAD_BYTES` (1 MiB) and a loopback origin (a local stack). `forward-or-502.test.ts`
drives it with fake timers.

## Errors and edge cases

| Case                                            | Answer                                                |
| ----------------------------------------------- | ----------------------------------------------------- |
| A forward that arrives at a router again        | `508 router: already forwarded once`                  |
| `WORKSPACE_ORIGIN` naming the app itself        | `508 router: WORKSPACE_ORIGIN is this site`           |
| A redirect leaving the forwarded routes         | passed through as it is                               |
| A malformed `Set-Cookie` name on a flow route   | dropped                                               |
| A storage-owning Worker's D1 down               | `503 storage_unavailable`, `Retry-After: 5`           |
| A Durable Object marked retryable or overloaded | `503 storage_unavailable`, `Retry-After: 5`           |
| Anything else a request throws                  | `500 internal_error`; the body never echoes the error |

## The shared element model (`packages/element-model`)

`@liveworkspace/element-model` has no barrel: `package.json` exports `./*` only, one subpath per module. It depends on
`@liveworkspace/model-core`, `@liveworkspace/icons` and `perfect-freehand` (the pen strokes).

- `src/element.ts`: the structural types (`Element`, `BoxedElement`, `ShapeElement`, `TextElement`,
  `FreehandElement`, `OtherBoxedElement`, `ArrowElement`, `Anchor`, `Endpoint`, `PathHandleMode`) and `isBoxed`, which
  is true for the eleven boxed kinds any product has (`shape`, `text`, `freehand`, `sticky`, `image`, `path`, `table`,
  `annotation`, `link-card`, `video`, `article-note`). A field joins a type only when a shared module reads it.
- The modules, each from the products whose copies were byte-identical (D livediagram, O livedocuments, H livehuddle,
  S livedesign, P liveplanner): `anchors` (DOSP), `arrow-reciprocal` (DS), `arrow-scale` (DOSP), the auto-layout
  graph (`auto-layout-crossings`, `-long-edges`, `-shared`, `-tidy-graph` DOSP; `-mindmap`, `-route` DOP;
  `-tidy-rank` DOS; `-tree` DSP), `element-display-label` (DOSP), `element-grid`, `geometry-guides`, `label-body` and
  `layer-order` (all five), `hierarchy` (DOS), `legacy-groups` (DS), `legacy-stroke-points` (DO), `malformed-bends`
  (DOSP), `malformed-chart-rows` (OSP), `malformed-ids` (OHS; livediagram's and liveplanner's also check
  `flowchartId`, so they keep their own), `nearest-towards` (DSP), `path-geometry` (DS), `sankey-model` (DO),
  `shadow` (DHSP), `tab-folders` (DOH) and `tag-colours` (DOSP). `entity-geometry` (DP) reads no element, so it is
  `@liveworkspace/model-core/entity-geometry`.
- From livedocuments and liveknowledge, whose copies were byte-identical and read neither product's union, tab or
  page: `stat-count` (a stat's trend, its colours and its count-up frames) and `article-draw-ops` (an article's
  writing as draw operations, and those as SVG), each with its test. The rest of the two models is typed on each
  product's own `Tab` and `Page`, which differ (a flashcard page in one, the continuous page and the page tree in
  the other), so it stays in each product.
- Each of those products keeps `src/<module>.ts` as the binding `export * from '@liveworkspace/element-model/<module>'`
  (the copies guard leaves such a file out).
- Generic over the caller's own type: `bringToFront`, `sendToBack`, `bringManyToFront`, `sendManyToBack`,
  `bowReciprocalEdges`, `reanchorArrow`, `routeTidyArrows` (and `RouteInput`, `RouteRequest`), `nearestElementTowards`,
  the element grid (`ElementGrid<E>`, `buildElementGrid`, `updateElementGrid`, `queryElementGrid`, `elementGridFor`,
  `createElementGridTracker`), `dropMalformedBends`, `settleChartRows`, `dropMalformedIds`, `migrateLegacyGroups`,
  `migrateLegacyStrokePoints` and `withTagAccent`.
- The tests that were identical beside a moved module moved with it; a product's own test of a moved module stays in
  the product and runs through its binding.
- Settled, then moved (part 2; the version every product took is named, and each behaviour a product gained is in its
  own specs): `svg-render-primitives` (D's, with S's plain-text fast path; P gains emoji-safe word breaking),
  `svg-render-labels` (D's; P gains the mid-word run glue), `arrow-style` (D's `arrowheadLengthPx`), `colour-math`
  (split out of each `colors.ts`, D's: O, S and P gain shorthand, alpha and named colours in contrast, P in every
  read), `readable-colour` (D's: O, S and P gain the shorthand label pick, P the walk back past a mid grey),
  `pen-colours` (D's), `shape-geometry` (D's table, every product's kinds; `DRAWN_GEOMETRY_KINDS`, each product's
  `SHAPE_GEOMETRY_KINDS` the ones it holds), `shape-outline`, `geometry` (D's: the entity field ends, never reached
  where a product has no entity) and `svg-shape-role` (each `svg-render-shapes.ts`'s role paint). With them, the
  groups they held back: `actor-figure` (DHP), `anchor-choice`, `anchor-layouts`, `arrow-dash`, `arrow-path`,
  `arrow-path-hits`, `arrow-snapping`, `auto-layout-placement`, `er-heads`, `sankey-text` (DOSP), `concept-ramp`
  (DOSP), `page-ink-contrast` (OS) and `standard-colours` (all five). livehuddle keeps its own `geometry`,
  `shape-geometry` and `shape-outline` (its furniture and retired kinds).
- `ElementIndex<E>`, `buildElementIndex`, `elementIndexFor`, `isElementIndex` and `pinnedBoxedElement` are generic;
  each product's index binds `ElementIndex` to its `Element`.
- Settled, then moved (part 3, each behaviour a product gained in its own specs): the finish and its drawing
  (`finish` D's with every product's finish kinds, `self-painting` the union of every `SELF_PAINTING_SHAPES`, `sketch`,
  `sketch-element`, `sketch-backdrop`, `marker`, `marker-element`, `marker-face` P's with its optional frame budget,
  `svg-render-face-finish`, `svg-render-border`, `svg-render-page`, `svg-shape-fit`); strokes and paths
  (`freehand-points`, `pen-stroke` D's, `stroke-fit`, `stroke-loop-fill`, `path-element` S's, `drawn-outline-finish`,
  `hand-drawn`, `svg-render-sketch`, and `export-shape`, the export's shape and resolver types out of each
  `svg-render-describe.ts`); the web components (`web-components`, `card`, `concept`, `concept-timeline`, their
  `svg-render-*`, O's funnel split; `diagram-key`, `boundary`, `person-node` DP); containment and the arrow layout
  family (`containment` D's, `arrow-endpoint-spread` O's, `arrow-orthogonal`, `arrow-label-layout`, `arrow-bend`,
  `arrow-behind`, `arrow-rebind-swap` D's, `arrow-body-drop`, `chip`); attachment and layout (`attachment` S's, pointer
  notes settling first; `pointer-note`, `svg-render-pointer-note`, `svg-render-chip`, `geometry-snapping`, `stack`
  D's, `rotation` and `unturnable-rotation` OSP, livediagram keeping its own for its retired furniture;
  `auto-layout` D's, `auto-layout-tidy` S's, `auto-layout-tidy-flow`); and `data-shapes` with `chart-palettes`, every
  product's self-drawing kinds, livediagram wrapping `isSelfDrawingShape` for its retired pieces. livehuddle keeps its
  own `finish`, `sketch-element`, `sketch-backdrop`, `svg-render-sketch` and `colors` (its furniture and placeholder
  kinds). New generics: `settleChips`, `settleStacks`, `dropUnturnableRotation`, `autoLayoutElements`,
  `tidyLayoutElements`, `withOrthogonalBends`, `withFacingBends`, `settleDiagramKeys`, `migrateLegacyCallouts`,
  `isChip`, `renumberSteps`, `withStepSequence`, `fillStrokeLoop` and the path reshapers.
- `text-presets` (livedocuments' Write text styles, moved when livedesign took them too): the `TextPreset` shape and
  `TextPresetId` vocabulary (title, subtitle, heading, subheading, paragraph, quote, caption), `presetTextFields`,
  `splitTextPx`, `textBoxFor`, `NEW_TEXT_ALIGN`, and the generic `restyleText<E>` and `textPresetOf`. A style is data:
  each product keeps its own table and factory in its `text-presets.ts` (livedocuments' six at a written page's 24 to
  72 px, livedesign's seven at a screen's 12 to 40 px) and binds the helpers to it; livedocuments'
  `label-text-scale.ts` re-exports `splitTextPx`. Nothing a product stores changed.
- Settled, then moved (part 4, each behaviour a product gained in its own specs): the element defaults
  (`element-colours`, out of each `colors.ts`: every product's kinds, the control skin of the buttons, picker and
  reveal cover; livediagram's `colors.ts` wraps the three defaults for its retired pieces, livediagram's and
  liveplanner's pass `hasOwnFace` to `acceptsInlineIcon` and `positionsInlineIcon`); the themes (`themes`,
  `themes-data`, `theme-halves`, `theme-presets`, `quick-swatches`; O's `themedForTab` and page-paper read,
  `ThemedElement`, `switchThemeBackdrop` generic over a product's patterns; livehuddle binds `themes-data` only, its
  retired tables keep its own); tables and readouts (`cell-colours` with D's shorthand-safe `readableInk`,
  `table-header-colours` D's, `svg-render-table` D's with O's comparison tables behind `{ comparison: true }`, which
  only O's `svg-render-table.ts` passes, and their `table-marks`; `progress-colours`, `page-ink-rules` S's with O's
  quote, OS); arrows in the
  export (`svg-render-arrows` with D's `finishArrowEnds` (O's line motion retired with the tab window), `stock-colours` D's, `mind-flow`,
  `mind-connector-route` DP); and the charts (`chart-types`, `chart-marks` D's below-zero layout with O's
  not-a-number guard, `chart-values` D's with O's decimals, `chart-axis` O's tick decimals, `chart-frame` and
  `svg-render-charts` O's page ground, `chart-mark-ink` the pure half of O's and S's `chart-ink`, `sankey-layout`,
  `svg-render-data`, `glyph-width` P's; S and P bind `sankey-model`). New shared types: `TableElement` and
  `TableCellLook`; a chart's, a progress element's and a rating's fields on `ShapeElement`; an arrow's `finish`,
  `font`, `textColor` and `labelFill`; a path's `closed`. `arrow-types` (each product's own `ArrowElement`, with
  D's and P's entity `field` and S's `componentMember`) and `svg-render-describe` (each product's faces, retired and
  Collaborate kinds) stay per product.
- `src/testing/elements.ts`: product-neutral builders for the package's own tests (`createShape` at the products'
  default sizes, `createText`, `createTable`, `createSticky`, `createFreehand`, `createArrow`, `createPinnedArrow`).
  With them, 24 tests moved in from the products (one copy each, the identical copies deleted); the package's floor
  is what they reach.
- Moved (part 5, the model packages' remaining copies that read no product-only module): `element-action`,
  `comment-thread` (D's put-back `before` for every product, generic over a product's `Comment`), `custom-colours`,
  `legacy-text-sizing`, `legacy-links`, `malformed-styles` (D, H, P; O and S keep their `textScale` check),
  `tab-has-drawing`, `whiteboard`, `retired-custom-themes`, `quick-swatch-rederive` and `theme-graph` (H keeps its
  arrow-swatch rederive and its own themes), `accent-edge` (every product's straight-edged kinds), `shape-variants`,
  `element-field-values` (O and S; D, H and P keep the lists of their own kinds), the entity rules and rows
  (`entity-fields`, `entity-look`, `svg-render-entity`, D and P), the sequence diagram's rows and text
  (`sequence-element`, `sequence-text`, D and P; `SequenceElementDiagram` is assignable to each product's Mermaid
  `SequenceDiagram`), the wordmark (`wordmark`, `svg-render-wordmark`, D and H), the Sankey frame and export
  (`sankey-frame`, `svg-render-sankey`: S's page ground, unused by D and P), the export's image and icon bodies
  (`svg-render-image-icon`, `svg-render-inline-icon` with O's and S's `textScale`), the table helpers (`table`, D, S and P,
  over `TableGrid`; O keeps its comparison-table copy), and `element-fingerprint` as `fingerprintsFor`, bound in each
  product's `element-fingerprint.ts` to its `LIVE_ELEMENT_FIELDS`. `@liveworkspace/model-core` gains `civil-dates`;
  livediagram's and livehuddle's `slug.ts` bind model-core's. New shared fields: a shape's icon size, weight and
  position, its Sankey fields, its sequence rows and its entity fields as `EntityField`; a text's wordmark type; a
  label's underline and strikethrough. Each product's `MAX_TABLE_*` is the shared `TABLE_*_MAX`.
- Moved (part 6, D and P): the flowchart (`flowchart`, `flowchart-layout`, `flowchart-spread`, `flowchart-settle`,
  `flowchart-grow`) and `lane-gutter` (D's, so P gains `laneDrawnSize`). The reads that hand elements back are generic
  (`flowchartSteps`, `flowchartLanes`, `flowchartConnectors`, `flowchartAnchor`, `applyFlowchartLayout`,
  `relayoutFlowchart`, `settleFlowcharts`, `applyFlowchartStep`, `retypeFlowchartStep`, `setFlowchartDirection`,
  `moveStepToLane`). What makes a step or a lane takes the product's own shape factory: each product's
  `flowchart.ts` binds `flowchartStepMakers(createShape)` (`createFlowchartStep`, `createFlowchartStart`) and its
  `flowchart-grow.ts` binds `flowchartGrowth<Element>(createShape)` (`planFlowchartStep`, `addFlowchartLane`). New
  shared fields: a shape's `flowchartId`, `flowDirection` and `flowLaneId`. `src/testing/flowchart.ts` binds the same
  factories to the test builders, and the flowchart's tests moved in with it.
- Left per product, and why: `mind-grow` and `component-factories` (D, P) build with each product's own `createShape`
  and factories; `svg-render-sequence` and `svg-render-temperature` (D, P) draw through each product's renderer and
  Collaborate kinds; `label-backdrop` reads livediagram's wrapped or livehuddle's own colours; `savable` and
  `malformed-ids` read each product's validator and catalogue keys; the page modules (`page-lock`, `page-of`,
  `page-paint`) and `indicator-placement` (O, S) read each product's page model and hit outlines.
- Moved (round 12): `collab-index-rows` (D, H, S) as `collabIndexRowsFor(isBoxed)`, each product's
  `collabIndexRowsFromElements` bound to its own boxed test (O keeps its copy over its own `element-action`);
  `page-ink-ground` (O, S) as `pageGroundFor(pageFillTone)`, each product binding its own fill tone; and the page half
  of O's and S's `chart-ink` as `chart-page-grounds` (`chartPageGroundsFor(deps)`, deps the product's `isBoxed`,
  `pageAt`, `elementAnchorPoint`, `pageFillTone`, `layerBands` and `pageGroundUnder`). `tab-as-seen` (D, H) as
  `tabAsSeenFor(() => deps)`, each product handing in its own themes, theme halves, stock colours and label inks; the
  deps are read once on first use, since livehuddle's themes are still settling in its index cycle when the binding is
  built. Each binding is built once at module scope.
- Retired themes: `retired-themes` is the role-by-role rewrite (`bindRetiredThemes(retired, deps?)`, deps the
  product's `half` and `colourFields` when its theme engine is its own, livehuddle's; `UML_AS_RETIRED`, frozen), and
  `retired-uml` the retirement four products share (`RETIRED_THEME_IDS`, `THEMES` less UML, `RETIRED_THEMES` with UML
  to Mono, `migrateRetiredTheme`). liveplanner's and livedocuments' `themes-data.ts`, `themes.ts` and
  `retired-themes.ts`, and livedesign's and livehuddle's `themes-data.ts`, re-export it; livedesign's and livehuddle's
  `retired-themes.ts` add their Autumn and Jewel to its table. livediagram keeps UML and its own `retired-themes`.
- The field table and the shape checks (round 9, all five): `element-fields` holds `fieldsOf<E>()`, the build-time
  check that a list names every field of its type, `elementFieldLookup(table)`, and the runs of fields many types
  list together (`BOX_FIELDS`, `TEXT_STYLE_FIELDS`, `NOTE_FIELDS`, `ARROW_FIELDS`, ...). Each product's
  `element-fields.ts` keeps its own lists, spreading the runs in place, so the order an `unknown_field` refusal offers
  is unchanged. `shape-field-checks` holds the helpers (`isStrUpTo`, `rowsOf`, `dataArray`, `flag`, `finite`,
  `oneOf`, `MAX_DATA_ARRAY`), the written-out refusal lists, `shapeIssue(el, checks)` and the checks two or more
  products hold the same way, in runs (`chartRowChecks(isSlice?)`, `CODE_CHECKS`, `CARD_CHECKS`, `STACK_CHECKS`,
  `SANKEY_CHECKS`, ...). Each product's `validate-shape.ts` keeps its list and its own checks, so which refusal comes
  first is unchanged; what differs is passed or stays: livediagram passes its own slice test (a slice needs a finite
  value), livedocuments keeps its stats check (a stat's change), liveplanner lists no `stepSequence`.
- The state every product kept a near-copy of (round 9, all five). In the api Workers:
  `@liveworkspace/api-kit/room-client` (`createRoomClient`: the room calls, under each product's room binding, id key
  and meta op), `@liveworkspace/auth-client/app-auth` (`createAppAuth`: the `/api/auth` routes, under each product's
  cookies, return-path rule and PKCE codec; options for a family name, a token age and an ASCII `Location`) and
  `@liveworkspace/email/layout` (`createEmailLayout`: the notification emails' shell and footer, pinned by each
  product's `templates-golden.test.ts`). In the editors: `@liveworkspace/workbench/hooks/persistence/useAutosaveCore`
  (each `useAutosave.ts`), `@liveworkspace/workbench/lib/offline/offline-store-core` (each `offline-store.ts`, whose
  IndexedDB backend, names and versions stay its own) and `@liveworkspace/workbench/lib/api/tab-calls` (each
  `lib/api/tabs.ts`). Each product's file keeps its old path and names, binds the shared one once, and lists what
  it hands in.
- `@liveworkspace/workbench/hooks/persistence/useIdentityBootstrapCore` and `useUnloadFlushCore` are the open and the
  unload flush of all five editors (Work Tracker 1243). Each `app/<item>/[id]/useIdentityBootstrap.ts` keeps its path,
  props and names and hands in its setters (the two named for its item, `notFoundKey` for the warm open's not-found
  guard), its seed and warm paint, its two arrival doors, its workbench load (livehuddle has none), its address
  (livedesign's corrects an old `/diagram/<id>` in the bar) and its load progress, telemetry and timing, each read at
  call time so its tests can mock them; liveplanner adds `paintsCopy`, `onWarmPaint` and `onWarmDropped` for its warm
  plan. Each `useUnloadFlush.ts` hands in its tombstone check, save diff, beacon and Participant relay (livediagram and
  livedesign claim placed pictures first), and livedocuments and livedesign `saveChanges`, what each tab's save changed.
  The load's progress and watchdog the bootstrap reports to are one copy too, `@liveworkspace/workbench/lib/load-progress`
  (`createLoadProgress`): each `lib/load-progress.ts` binds it once with the step that loads its item (`document`,
  `design`, `project`), its telemetry name (`DocumentLoad`, `DesignLoad`, `ProjectLoad`) and its self-healing reload's
  storage key, and keeps its old exports.
- `@liveworkspace/workbench/components/canvas/useFaceFinishPass` is the canvas finish pass of all five editors.
  liveplanner hands it a board (`FaceFinishBoard`: `ownerOf` seeds a part by its card or column, `unseen` leaves a
  busy board's off-screen card for `face-arrivals.ts` to take when it scrolls into view, `ignore` skips the pointer's
  own feedback), and a face given a board counts its frames apart from its other parts; the other four pass none
  and keep one count.
- `@liveworkspace/workbench/components/chrome/NewVersionPrompt` is the new version prompt of all five editors, with
  its wait for a newer editor (`hooks/ui/useNewerEditorLive` over `lib/live-editor-build`: one GET of the page, its
  build meta against the editor's build id). Each editor's `components/chrome/NewVersionPrompt.tsx` binds it with its
  name, format number, server release store, build meta name and build id (`docs/specs/016-platform/new-version-prompt.md`
  in each product).
- `@liveworkspace/ui`'s `TextInput` and `TextArea` (`packages/ui/src/TextInput.tsx`, Work Tracker 1171): `invalid`
  sets `aria-invalid="true"` beside the rose border (left off when valid); `hintId` names the element that says why
  (or the hint) and joins the field's `aria-describedby`, after any ids the caller passed in it. A caller's own
  `aria-invalid` wins over `invalid`. Callers that show a line under an invalid field pass its id: liveplanner's
  `PanelField` hands its children the hint's id with the control's (`children(id, hintId)`), so Email Received's
  **From** and Add or Remove Label's **Label** are described by their hint, and the sheet's Custom Number Format
  field by its Preview line (which turns into "That format code can't be read").
- `@liveworkspace/ui`'s `SegmentedToggle` (`packages/ui/src/SegmentedToggle.tsx`, Work Tracker 1384): the track is
  `flex flex-wrap max-w-full`, each label `whitespace-nowrap`. A `ResizeObserver` on the track sets
  `data-segments-wrapped` while its first and last segments sit on different rows (`segmentsWrapped`, offsetTop); under
  it each segment (its `HoverCard` and its button) grows (`in-data-segments-wrapped:grow`) and, under a coarse
  pointer, is `h-11`. On one row a segment is `h-7` with `relative touch-target-y`. Callers no longer add
  `whitespace-nowrap`, `flex-wrap` or a scroller of their own (Live Data's Source and Needs Attention dropped theirs).
  `fill` (Work Tracker 1427) marks the track `data-segments-fill` and makes each segment's `HoverCard` `flex-1 basis-0`
  and its button `w-full`.
  Tested in `SegmentedToggle.test.tsx` (narrow, normal and wide tracks; filling and not).

## Testing

| Test                                                                                         | Pins                                                                                                                                                                                                                                                                                                |
| -------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/sites/src/workspace-proxy.test.ts`                                                 | every router's forwards: routes, cookies, loop guard, visitor address and proof (a caller's copy removed), redirects, the status page                                                                                                                                                               |
| `packages/sites/src/network.test.ts`                                                         | a named address trusted only beside the right secret, a spoofed one ignored, and trusted as named while no secret is set                                                                                                                                                                            |
| `packages/sites/src/previews-proxy.test.ts` (3)                                              | the previews forward and the share link's picture doors                                                                                                                                                                                                                                             |
| `packages/sites/src/cache-policy.test.ts`                                                    | every router's caching rules: pages `no-store`, hashed build assets immutable for a year, a missing one a plain 404, redirects and upgrades untouched                                                                                                                                               |
| `.github/scripts/duplicate-guard.test.mjs`                                                   | the copies guard: candidates, bindings left out, a new group or a new copy failing, a gone or shrunk group failing with the `--update` hint, the committed baseline matching the tree                                                                                                               |
| `packages/api-kit/src/request-failure.test.ts` (27)                                          | D1 and Durable Object outages named, bugs left to the 500, the answers and their logs, a page load's page and reference, the guard (held at 100%)                                                                                                                                                   |
| `packages/api-kit/src/room-alarm.test.ts`                                                    | the floor, the earliest time, none due, a repeat skipped, a time passed or changed set again, an arm after a disarm set again (held at 100%)                                                                                                                                                        |
| `packages/api-kit/src/room-ledger-store.test.ts`                                             | stamps, the save's read by cursor and by age, upkeep's cut, accumulating entries kept while their tab lives, legacy entries, paging, the stale-cursor log, storage counts before and after, the index read matching the listing for every cursor, rows read per save on a busy board (held at 100%) |
| each room's `*-grants.test.ts`                                                               | a time stuck in the past arms the alarm a second from now, and again a second on once it fires                                                                                                                                                                                                      |
| index `webhooks/dispatch.test.ts`, Drive `mirror/pass.test.ts`                               | the dispatcher's next alarm and the next pass, already past, set a second from now                                                                                                                                                                                                                  |
| `<app>/apps/api/src/request-failure.test.ts` (4 each)                                        | an outage and a bug before any route (the token lookup) and inside one, CORS and the release on the answer                                                                                                                                                                                          |
| each service's `request-failure.test.ts`, `index.test.ts`, `api.test.ts` or `routes.test.ts` | its D1 or mirror outage answered 503 with its own headers and route words, through `unavailableD1()` (`@liveworkspace/api-kit/testing/unavailable-d1`)                                                                                                                                              |

Each service's own tests are in its blueprint.

## Constants and configuration

`PRODUCTION_WORKSPACE_ORIGIN`, `PRODUCTION_INDEX_ORIGIN`, `PRODUCTION_DRIVE_ORIGIN`, `PRODUCTION_PREVIEWS_ORIGIN`
`https://www.liveworkspace.app`; `WORKSPACE_PROXY_HEADER` `X-Liveworkspace-Proxy`; `WORKSPACE_CLIENT_IP_HEADER`
`X-Liveworkspace-Client-IP`; `ACCOUNTS_ON_APP_PATH` `/api/workspace/auth`; `FLOW_COOKIE_PREFIX` `lw_flow.`;
`FLOW_COOKIE_MAX_AGE_SECONDS` 900; `SITE_ASSET_PREFIX` `/_liveworkspace`; `DRIVE_PATH` `/api/drive`; `PREVIEWS_PATH`
`/api/previews`; `STATUS_PATH` `/status`; `LOOP_DETECTED` 508; `FORWARD_DEADLINE_MS` 30,000; `FORWARD_UPLOAD_BYTES`
1,048,576 (`packages/sites/src/workspace-proxy.ts`). Each router's
`WORKSPACE_ORIGIN` and `INDEX_ORIGIN` vars. `WORKSPACE_PROXY_SECRET_HEADER` `X-Liveworkspace-Proxy-Secret`, and the
`WORKSPACE_PROXY_SECRET` secret on each router, accounts and the index. `UNAVAILABLE_RETRY_AFTER_SECONDS` 5
(`packages/api-kit/src/request-failure.ts`): the `Retry-After` of every storage and accounts outage; long enough for a
short D1 or Durable Object reset, short enough that a caller's retry lands soon after one; safe from 1 to 60.
`ROOM_ALARM_FLOOR_MS` 1,000 (`packages/api-kit/src/room-alarm.ts`): the soonest any re-armed alarm goes; it caps a
stuck time at one alarm a second, and every wait it can add to is seconds or more already; safe from 100 to 5,000.
`LEDGER_RECENT_MS` 24 h (`packages/api-kit/src/room-ledger-store.ts`): an entry changed this recently goes with every
save whatever its cursor; it covers a comment's author save and an idea's first save landing late; safe from 1 h to
7 days. `LEDGER_RETENTION_MS` 30 days: an entry untouched this long is cut by upkeep; the Trash's and the changesets'
retention; safe from 7 to 365 days. `LEDGER_UPKEEP_PAGE` 128: keys per upkeep page, bounding the memory one page holds. `LEDGER_MARK_EVERY_MS` 1 h: how often the room notes its seq for the index; a save walks up to this much more than the last day; safe from 1 min to 6 h.

## Defaults ledger

- `ARC1`: a forward loop is answered `508 Loop Detected` as plain text, never retried.
- `ARC2`: a sign-in's cookies live on an app's address for at most 15 minutes, whatever liveworkspace set.
