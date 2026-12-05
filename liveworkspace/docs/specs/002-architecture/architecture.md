# Architecture

How the platform's services fit together. Each service's own spec says what it does; this one says where it runs,
how it is reached, and how it ships.

## One origin

Every service is a Cloudflare Worker on a path route of liveworkspace.app (`staging.liveworkspace.app` for staging).
Path routes win over the site's custom domain, so Cloudflare sends each service its paths and the static site
everything else:

| Path                                                     | Worker                    | Spec                                                   |
| -------------------------------------------------------- | ------------------------- | ------------------------------------------------------ |
| `/api/auth/*`, `/api/account/*`, the two `/.well-known/` | accounts                  | [sign-in.md](../003-accounts/sign-in.md)               |
| `/api/index*`                                            | index                     | [index-service.md](../004-index/index-service.md)      |
| `/api/drive*`                                            | drive                     | [drive.md](../005-drive/drive.md)                      |
| `/api/media*`, `/api/previews*`                          | media                     | [media.md](../006-media/media.md)                      |
| `/api/community*`                                        | community                 | [community.md](../007-community/community.md)          |
| `/api/subscription*`                                     | subscription              | [subscription.md](../019-subscription/subscription.md) |
| `/api/telemetry*`                                        | telemetry                 | [telemetry.md](../008-telemetry/telemetry.md)          |
| `/api/status*`                                           | status                    | [status.md](../009-status/status.md)                   |
| everything else                                          | site (static assets only) | [site.md](../010-site/site.md)                         |

The site's pages therefore call `/api/…` on their own origin, with no cross-site requests and no CORS.

The subscription Worker answers only where Pro is on (`PRO_ENABLED`,
[subscription.md](../019-subscription/subscription.md#the-flag)): off, every one of its routes is a 404 and no other
Worker calls it, so a deployment without Pro need not deploy it. An app's pages call it across origins, at
liveworkspace.app, with CORS for the site and every app; no router forwards it.

## On an app's address

Each app's router (`<app>/apps/router`) puts the platform's pages and the calls they make on the app's own address,
through one shared helper, `@liveworkspace/sites/workspace-proxy`, so all four routers forward the same paths the
same way: the Explorer (`/explorer/*` and the site's assets under `/_liveworkspace`), the sign-in pages
(`/sign-in`, `/sign-up`, `/consent`, and `/api/workspace/auth` to `/api/auth`), the account API
(`/api/workspace/account` to `/api/account`), workbench pairing (`/api/workbench` to `/api/account/workbench`),
the index (`/api/index`), Drive (`/api/drive`), previews (`/api/previews` and the share-link picture doors), and the
old `/status` page to liveworkspace.app's. The Explorer's, the index's and Drive's forwards drop the app's cookies,
and forwards carry the visitor's address in `X-Liveworkspace-Client-IP`. The forwards to accounts and the index also
carry `X-Liveworkspace-Proxy-Secret`, the secret `WORKSPACE_PROXY_SECRET` the routers share with those two Workers:
they are publicly routed, so a named address counts as the visitor's only beside it, and a request without it is
counted by its own connection. Each router names its environment's platform with `WORKSPACE_ORIGIN`.

Each router reaches those Workers over **service bindings** (`[[services]]`, never leaving the account), one per
Worker it forwards to: `WORKSPACE_SITE` (the site's pages and assets), `WORKSPACE_ACCOUNTS` (the sign-in, account
and workbench calls), `WORKSPACE_INDEX`, `WORKSPACE_DRIVE`, `WORKSPACE_MEDIA` (previews and a pasted link's embed)
and `WORKSPACE_COMMUNITY` (the Community page's head and sitemap), each `-staging` under `[env.staging]`. A Worker's
fetch to another Worker's public route can stall (2026-11-13, 2026-11-15); a binding call doesn't take that path.
The request is the one the public route would get (the same URL, host, path, headers and body), so nothing
downstream can tell the two apart. Without a binding (a local run, whose `[env.local]` declares none, or a fork)
the router fetches the public route at `WORKSPACE_ORIGIN` and the other origins, as before.

## Who calls whom

- **A browser** calls a service with an accounts access token or a guest token as `Authorization: Bearer`, checked
  offline against accounts' keys (`/api/auth/jwks`).
- **An app's server** calls a service with its key for that service (`INDEX_KEY`, `MEDIA_KEY`, `COMMUNITY_KEY`,
  `TELEMETRY_KEY`, `SUBSCRIPTION_KEY`), over HTTPS. Each service holds one secret per app (`<SERVICE>_KEY_<APP>`).
  The subscription service is called over the `SUBSCRIPTION` service binding where an app's Worker has one, and
  media and the other platform Workers call it with the platform's own key, `SUBSCRIPTION_KEY_LIVEWORKSPACE`.
- **A service calls another** over a service binding where both are platform Workers (accounts to the index,
  telemetry and Drive; the index to Drive; Drive and media to the index; status to livediagram's router and MCP;
  every app's router to the site, accounts, the index, Drive, media and the Community).
- **The index, Drive and the Community call an app back** at the app's internal routes (`/api/internal/items/…`): the
  index with the app's `INDEX_KEY` to copy and purge, Drive with the app's `DRIVE_KEY` to export and import, and the
  Community's sweep with the app's `COMMUNITY_KEY` to ask where its posts' items stand
  ([community.md](../007-community/community.md#the-sweep)).

## Who is calling

Each app's api reads the caller's credential in one order: a person's own access or guest token, then an API token,
then a workbench session. The last two are read by one shared rule, `@liveworkspace/api-kit/bearer-credentials`,
which each api binds once to its own lookups: a bearer shaped like a token or a session that does not resolve is
refused (`401 invalid_token` or `invalid_session`), never read as a guest, and when liveworkspace can't say whether
it is good the answer is the api's `503 accounts_unavailable`, so a client retries rather than drops it. The room's
own wire pieces every product shares (the op `ref` echo, the format and grant frames, its close codes and keepalive)
are one copy too, `@liveworkspace/api-schema/room-wire`, re-exported by each product's `room-messages.ts`.

## Fetching a URL someone gave

Some Workers fetch a URL a person, an AI assistant or a stored document chose: the index's connections
([webhooks.md](../004-index/webhooks.md#security)), livediagram's live service status, an MCP's `upload_image` by URL
(`fetchPublicBytes`, `@liveworkspace/api-kit/public-fetch`) and every product's link-card unfurl (`isBlockedHost`,
`@liveworkspace/api-kit/unfurl`, then `checkPublicHop` on every hop). Each refuses the same hosts (SSRF), by one shared rule,
`@liveworkspace/model-core/private-host`:

- **Internal names:** `localhost`, a single-label name (`metadata`, `intranet`), and names under `.localhost`,
  `.local`, `.internal` (`metadata.google.internal`), `.lan`, `.home.arpa` and `.intranet`. A trailing dot changes
  nothing (`localhost.` is `localhost`).
- **Private addresses**, typed as IPv4 or IPv6 (bracketed or not, IPv4 carried in IPv6 judged as that IPv4): this
  network, private, carrier NAT, loopback, link-local and cloud metadata (`169.254.169.254`, AWS's `fd00:ec2::254`),
  IETF protocol assignments, documentation, benchmarking, multicast and reserved ranges, IPv6 unspecified, loopback,
  unique local, link-local, site-local, multicast, discard, documentation, and 6to4 (whose embedded IPv4 could be
  anything).
- **Anything that is neither** a public address nor a name a URL can carry: a host with a colon that is not an IPv6
  address, or a name whose last label is a number (a URL turns a real IPv4 spelling such as `0x7f.1` into dotted
  decimal, so such a name never reaches a fetch honestly).

Where the paths differ is deliberate, never in what they count as private:

- **A public IP literal**, such as `https://93.184.216.34/a.png`, stays allowed for an image upload and a link unfurl,
  judged by its address: image hosts and pages are reached that way today, and refusing them breaks those calls for no
  gain, since the address itself is checked. A connection and a live status URL refuse every IP literal, public or not
  (IDX15): they are stored and fetched again for months, so they must be names re-resolved before each send.
- **Names resolving to private addresses:** every one of them resolves the name (DNS over HTTPS, A and AAAA) before
  each request and refuses a private answer by the same address list. The image upload and the link unfurl follow
  redirects by hand, at most a few, putting every hop through that same check (`checkPublicHop`,
  `@liveworkspace/api-kit/public-fetch`), so a redirect can't step onto a private host either; Workers `fetch` never
  follows one on its own for them.
- **http:** the image upload takes `https` on 443 only. The link unfurl also takes `http` on any port, by an http
  variant of the same per-hop check: people paste `http` links and their cards preview today, and the scheme changes
  nothing about which hosts are reached, since every hop's address is checked the same way.

## When a request fails

Every Worker that owns storage (each service above but the site, and each app's api) answers a request that throws
itself, at any step from resolving who is calling to the route's own work, never leaving it to the runtime's bare
error page. One shared guard does it, `@liveworkspace/api-kit/request-failure`.

- **The storage is unavailable: `503 storage_unavailable`** with `Retry-After: 5`. It is the storage failing on its
  own side, not the request: D1 (an internal error, a lost connection, an overloaded or reset database, a storage
  timeout), or a Durable Object's infrastructure (an error it marks retryable or overloaded). The same call succeeds
  once the storage recovers, so the caller retries. Logged as `[d1] unavailable route=<route words>` or
  `[durable-object] unavailable route=<route words>` with the error.
- **Anything else: `500 internal_error`**, logged as `api error route=<route words>` with the error. A D1 error that
  names the query (a constraint, a type, SQL) and an error a Durable Object's own code threw are bugs, so they land
  here too. An app's api also counts it as a crash in its telemetry; the services only log it.
- Neither body echoes the error's text. The route words are the method and the path's known words, never an id.
- **A browser page load** can be answered with a page instead of the JSON, where the Worker gives one: the accounts
  Worker does for its sign-in routes ([sign-in.md](../003-accounts/sign-in.md#when-signing-in-fails-on-a-page)). The
  failure is then logged with a short reference (` ref=<code>` after the route words) that the page shows, so a
  screenshot finds the log line. The status stays 500 or 503. A fetch keeps the JSON.
- The answer carries the Worker's usual headers, CORS included where its routes have them.

## A Durable Object's alarm

A Durable Object has one alarm, and each one that re-arms it from a time it worked out (every app's room, the index's
webhook dispatcher, the Drive mirror) sets it through one shared rule, `@liveworkspace/api-kit/room-alarm`:

- **Never in the past.** The alarm goes at the earliest time due, but never sooner than a second from now
  (`roomAlarmAt`). A time already due, or one stuck in the past by a bug, waits that second rather than firing at
  once. Unfloored, such a time fired the alarm back to back, about 20 times a second, for as long as it stayed stuck
  (a closed socket's lapsed grant cost about 2.2 million billed alarms in a week); floored, the worst any such bug
  can do is one alarm a second per object.
- **Nothing people see waits on it.** What an alarm does (pushes to the index, a shared tab's copies, a Community
  check, upkeep, a lapsed grant's close, an agent's expiry, a webhook's send, a Drive pass) is already on a wait of
  seconds or more; a second more on a time that was already due changes nothing anyone can tell.
- **No write for an alarm already set.** An app's room arms its alarm on many writes, and an alarm set again at the
  same time is a storage write for nothing. The room remembers the time it last set while it is in memory and skips
  setting the same one, or deleting an alarm it already deleted (`armRoomAlarm`). A room woken from hibernation
  remembers nothing, so its first arm always writes. A room's purge deletes its alarm through the same helper
  (`disarmRoomAlarm`), which forgets the time too, so the next arm after a purge always writes.
- A request that asks for work now (a webhook queued, a Drive check or connect, an export started) still sets the
  alarm for now: it runs once per request, never in a loop. A data export's next chunk is set at once too: each chunk
  works up to 20 s, so a second's floor would only slow every export.

## A room's collaboration ledger

Every app's room keeps a collaboration ledger (each product's `docs/specs/012-collaboration/collab-race-hardening.md`):
the latest answer, tick, comment event or dot it sequenced, one storage key per element, which a whole-tab save is
merged with so a stale snapshot can't erase a change the room has seen. What an entry holds and how a save merges it
is each product's own pure module; how the entries are stored, read and kept is one shared store,
`@liveworkspace/api-kit/room-ledger-store`, so the five rooms can't drift:

- **Each entry knows when it last changed.** The store stamps every entry it writes with the room seq and the time of
  the op that last changed it. The stamp never leaves the room: a read hands the product's module the entry as it
  recorded it.
- **A save reads only what can change it.** A save's merge applies only what its saver hadn't seen (a seq past the
  cursor it sent), so the room hands it only the entries changed after that cursor, plus every entry changed in the
  last day (`LEDGER_RECENT_MS`): those may still hold something a save uses whatever its cursor, an idea card a
  stale snapshot lacks or the name a comment was posted under before its author's own save lands. An entry the saver
  had seen a day or more ago can change nothing in its save. Before, every save read and shipped every entry the
  tab ever had, so a long-lived workshop tab dragged months of comment text through each autosave. A read with no
  cursor (a Participant's answers, which take every answer the room holds) still reads the whole tab.
- **A save finds those entries without reading the rest.** The store keeps an index of each tab's entries by the seq
  that last changed them, and notes the room's seq about once an hour, so a save walks only the index rows after its
  cursor or after the room's seq a day ago, whichever is lower, and reads just those entries. Before, the room read
  every entry the tab held on each autosave to pick out the few it shipped: on a busy board, 1,000 entries read to
  ship 10. A room indexes the entries written before the index in its first upkeep; until then, and in a room's first
  day, a save reads the whole tab as before.
- **An entry nobody has touched for 30 days goes** (`LEDGER_RETENTION_MS`, the Trash's and the changesets' 30 days),
  once a day in the room's upkeep: whatever it protected reached the store long ago, through the saves of everyone
  who saw it. Two kinds stay while their tab lives, because their merge needs every op of the round: an entry the
  product names as accumulating (a vote's dots, an idea box's cards). A tab the room no longer stores loses those
  too, once they are 30 days old. An entry from before stamps is stamped at its first upkeep and ages from there.
- **Residual, stated plainly:** a save whose cursor is older than the oldest entry the upkeep cut (a socket that
  reopened after more than 30 days away and saved before its catch-up arrived) no longer has the cut entries
  re-applied, the same as a save past the changesets' retention. The room logs it (`[ledger] stale cursor`).

A save can also say what it changed by id, for the lists several people grow at once whose ops never pass through the
ledger (a tab's pages, an article's blocks): the `X-Save-Changes` request header
(`@liveworkspace/api-schema/tab-save-changes`, URI-encoded JSON under 8,000 characters), which the product's api
applies over the tab it has stored instead of storing the whole tab as sent. A header, not a body field, so an api
from before it ignores it. Its steps are `@liveworkspace/model-core/id-list-steps` (`diffIdList`, `applyIdListSteps`),
the same steps an op carries to a receiver, so the store and every screen end with the same list. What a product sends
in it is its own (each product's `collab-race-hardening.md` "A save is merged with the stored tab").

## One room, five products

Five products keep each item's live state in a Durable Object of their own: livediagram's, livehuddle's,
livedocuments' and liveknowledge's `document-room`, and livedesign's `design-room` (liveplanner's `plan-room` is
shaped differently and stays its own). They grew as copies of each other, so a fix to one had to be made four more
times, and the copies drifted. What is the same in every room is written once, beside the shared room code each
package already holds: the session code and the storage glue in `@liveworkspace/index-app` (`room/sessions` and
`room/storage`, beside the grant rules and the outbox kit they run on), and the Automations steps in
`@liveworkspace/automations` (`room`, beside the engine they bind); a product's room keeps only what is its own:

- **Shared, once**: a session's life in the room (its grant asked for, renewed or lapsed; holds; who is present;
  sending to one socket, to everyone, or closing them; the room's wiring of those), and the storage glue every room
  repeats (the outbox that tells the index what changed, snapshots, the item's file and its migration, comments for
  the data export, anonymising a person, a Community post, a connected tab, the route an API request takes into the
  room), and the Automations kit steps every room offers (add a tab, mail, outline, snapshots, text, the cross-app
  door).
- **The product's own**: its element and tab shapes, its schema and content reads, its ops and how they apply, its
  own doors and frames, and anything only that product does (livehuddle's calls and attendance, liveknowledge's
  page tree and drafts, livedesign's components).

A shared module never imports a product. It takes the product's room through one small structural interface
(`RoomHost`: its storage, its sockets and their sessions, how it sends) and the product's differences as named
hooks, so the same code runs in every room and a product's types stay its own. What every room does alike is the
shared module's default rather than a hook each product passes: the tables an item keeps (`document`, or livedesign's
`design`), the outbox table, the tab cap, the connection a tab carries, the anonymised person, the trashed close, the
Automations standing key and tab links, and the index's own outbox, anonymise and connection rules. A product passes
only what is really its own, and calls a shared function directly rather than through a wrapper of its own. Where two copies
had drifted, the shared module keeps the behaviour that is right for every room, and the products' existing tests run
against it unchanged.

## Environments and the account

Two environments, production and staging, each a `wrangler.toml` environment with its own Worker name (`-staging`),
routes, D1 databases and R2 buckets. Every Worker, the platform's and every app's, runs on the liveworkspace
Cloudflare account (`851be7d244b76a6557bcbe6c4ded80f5`), which each `wrangler.toml` pins as `account_id`.

## Deploys

CI deploys every Worker ([docs/ci.md](../../../../docs/ci.md#deploys) at the repository root): staging follows
`main`, production is a manual gate that ships what staging runs, and only the Workers a change reaches are rebuilt.
The services and apis deploy first, each applying its D1 migrations before its code; then the sites and liveworkspace's one MCP (an app's MCP is a package it runs, not a Worker);
then the routers. No one applies a remote migration or deploys by hand. Secrets survive every deploy; each
service's spec lists its own. The keys Workers share are generated, never copied by hand: install and every deploy
set the missing ones on exactly the Workers that use them, and an action rotates them
([service-keys.md](../001-platform-scope/service-keys.md)).

## Locally

`corepack pnpm dev:workspace` runs the site and every service, each on a fixed port, and the site's dev server
forwards each service's paths, so `http://localhost:3000` works as liveworkspace.app does
([README](../../../README.md#local-development)). The site takes 3000, the first port of liveworkspace's block (the
root AGENTS.md); the Workers keep their own ports (8787 and up, 3010 and 3011). Each app has a block of its own:
livediagram 3100, liveplanner 3200, livedocuments 3300, livedesign 3400, livehuddle 3500 and liveknowledge 3600 (its
api on 9287 and its MCP on 9288, outside the block as every product's Workers are).

`dev:workspace` runs liveworkspace's eight services in one `wrangler dev` (`packages/local-workers`): one wrangler,
one workerd and one bundler for all eight, where each used to start its own. Measured on 2026-11-23, peak while
starting then steady a minute later: 3.5 GB then 2.0 GB in 48 processes before, 1.3 GB then 1.1 GB in 8 after. Each
service keeps its port, its `.dev.vars`, its migrations and its local data, so nothing that calls it changes.
Wrangler serves only the first Worker of such a run, so that is a local gateway on 3009, and each service's own port
is piped to it. It is local only: no deploy, CI run or wrangler.toml changes, and each service's own `dev` script
still runs it alone. A product's router, api and MCP keep a `wrangler dev` each: run the same way they saved only 0.2
to 0.3 GB steady, too little for the work their `--env local` router would need.

Tests take a quarter of the machine's cores per run locally and turbo runs two workspaces at a time (the root `build`,
`lint`, `test`, `test:coverage` and `typecheck` scripts), so several agents testing at once can't run a laptop out of
memory. CI keeps Vitest's default, a worker per core but one, and its own turbo concurrency.

## Shared code

Code two or more products need lives once, in `packages/` as `@liveworkspace/*`, each module a subpath
([docs/structure.md](../../../../docs/structure.md)). A product keeps what is its own (its element model, its
vocabulary, its copy) and, where its package's surface must stay stable, a one-line `export * from
'@liveworkspace/…'` binding. A new copy of a source file across two or more products is refused in CI, and the
copies the products still hold may only become fewer ([docs/ci.md](../../../../docs/ci.md#copies-across-products)).
Each product's router reads one set of caching rules, `@liveworkspace/sites/cache-policy`.

### The shared text fields

Every app's single-line field and textarea is `@liveworkspace/ui`'s `TextInput` and `TextArea`. A field marked
invalid is told to a screen reader as well as drawn in rose: it carries `aria-invalid`, and the line under it that
says why (or the hint it shows) is tied to it with `aria-describedby`, so the reader hears the field, that its value
is wrong and what to type instead. A caller that sets its own `aria-invalid` or `aria-describedby` keeps it (the
hint is added to its own list, never in place of it).

### The shared segmented toggle

Every app's small "show this or that" switch (the Explorer's This app / All Apps, a dialog's Source, Live Data's
Sheet Range / Board Counts / Dashboard Metric) is `@liveworkspace/ui`'s `SegmentedToggle`. It fits any label without
a caller's layout help (Work Tracker 1384): a label never breaks inside itself, and when the segments don't fit
their place the track wraps whole segments onto another row. Wrapped, the segments share each row's width, so the
rows read as one grid, and every segment keeps the same height. On a touch screen each segment is a 44 px target
(`touch-target-y` on one row; 44 px tall once wrapped, where rows sit too close for a pad). At a width where its
segments fit on one row, it looks as it always has. A switch that spans its place, as a dialog's (livehuddle's Show on the Screen File | Video,
Work Tracker 1427), passes `fill`: every segment takes an equal share of the track, so it never draws as two small
tabs at one end of a long empty track.

### The shared element model

Each product's element union (`Element`, `BoxedElement`, `ShapeElement`, `ArrowElement`) differs: its kinds, its
shape kinds, its fields. Code that reads elements the same way in two or more products lives once in
`@liveworkspace/element-model`, written against a structural model that every product's union is assignable to:

- **The shared types** (`element-model/element`) name only the fields the shared modules read, each as widely as any
  product stores it: a shape's kind is any string, the boxed kinds are every product's (a product holds a subset), an
  arrow's pinned end may carry an entity `field`. A product's own union stays in its model package, exact and unchanged.
- **Reading** functions take the shared types. **Functions that hand elements back** are generic over them
  (`<E extends Element>(elements: E[]) => E[]`), so a caller keeps its product's precise type and no caller changes.
- **`isBoxed`** in the shared model is the union of every product's boxed kinds, so on any element a product holds it
  answers as that product's own `isBoxed` does.
- Each moved module is a subpath (`@liveworkspace/element-model/<module>`), and each product keeps a one-line binding
  at the module's old path, so its index and its importers did not change and an app bundles only what it imports.
- What still differs per product (its union and factories, its parsers and stored-data migrations that name its
  kinds, its vocabulary) stays in its model package. Where a product's copy differed only in an entry for a kind it
  does not have, it took the entry and moved; nothing a product draws or stores changed shape.
- **Drift is settled before a module moves.** Where the copies differ, each difference is one of three: a fix or
  improvement one product got and the others did not, which every product then takes (a product change, written in
  that product's specs first); a real product difference, which the shared module takes as data rather than by asking
  which product it is in; or wording, which is made one. A kind table (a shape's drawn geometry, its outline, its
  anchors) holds every product's kinds, each product naming the kinds it holds where it lists them
  (`SHAPE_GEOMETRY_KINDS` in its `shape-kind.ts`); a module that mixes shared rules with a product's own is split on
  cohesion (the colour maths is shared, each product's element defaults stay in its `colors.ts`).
- The element defaults are one table too (`element-model/element-colours`: the colours, padding and alignment an
  element has when it stores none, and which colour, border and icon controls it offers, for every product's kinds).
  Each product's `colors.ts` binds the colour maths and the defaults; a product with a look of its own wraps them in
  the same file (livediagram's retired pieces paint as placeholders first), and the kinds that draw a face of their
  own reach the inline-icon rules as a passed-in predicate (`ownFace`). livehuddle keeps its own `colors.ts`.
- The shared model's own tests build their elements with product-neutral builders
  (`element-model/testing/elements`: a shape at its kind's usual size, a text, a table, arrows), so a product's test
  of a moved module moves with it. A product's test that reads that product's validator, renderer or factories with
  their own extras stays in the product and runs through its binding.
- A generic shared type a product reads under its own union is bound in that product's index
  (`ElementGrid = ElementGrid<Element>`, `ElementIndex = ElementIndex<Element>`), and its modules import it from there.
- A product's own extra on a shared module sits beside its binding, in the same file: the binding re-exports the
  shared module and the product adds or wraps what is its own (livediagram's retired pieces in `isSelfDrawingShape`,
  liveplanner's Sheet charts beside `containment`). The shared module never asks which product it is in.
- A shared rule that reads a list each product keeps for itself takes the list as data, and the product binds it at
  the module's old path: the element fingerprint is the shared `fingerprintsFor(liveFields)` over each product's
  `LIVE_ELEMENT_FIELDS`, so the fields an agent's changeset ignores stay the ones that product's undo keeps. A limit
  every product holds the same way lives with the shared code that needs it (the table helpers' sizes), and each
  product's validator reads it from there.
- A theme some products retire while another still offers it stays in the shared catalogue data, and the products
  that retired it bind one shared retirement: `element-model/retired-uml` is the catalogue less UML and the read-time
  move of a tab on UML onto Mono (owner, 2026-11-12, Work Item 696; livehuddle, liveplanner, livedocuments and
  livedesign bind it, livediagram keeps UML). The rewrite itself, role by role over a retired theme frozen as it
  shipped, is `element-model/retired-themes`; a product with a theme engine of its own (livehuddle) binds it with its
  own halves and colour fields, and a product's own retired themes (Autumn, Jewel) join the table beside UML.
- A template's example content is one module too (`element-model/template-example`, Work Tracker 1181): what counts
  as an example value (a sticky's text, a checklist's rows and ticks, a table's body cells, a chart's numbers), the
  fingerprint a person-picked template marks each such element with, and Clear Example Content and Keep It over a
  tab. livediagram, livedocuments and livedesign bind it in their model package's index, and their editors mount the
  one tray `@liveworkspace/workbench` keeps for it (`TemplateExampleTray`). The detail is in
  [blueprints/template-examples.md](blueprints/template-examples.md).
- A shared module over a product's own record (a comment, a table cell's style) is generic over it, naming only the
  fields it reads (`threadWithComment<C extends { id: string }>`, the table helpers over `TableGrid`), so each product
  keeps its own types and gets them back.
- Editor code the same in three or more editors, and naming no product, lives once in `@liveworkspace/workbench`,
  which reads the shared element model where it needs element code; each editor keeps a one-line binding at the old
  path.
- Editor code that differs from its copies only by one product fact (a storage key, the product's theme lookup, a
  product's own union) moves too, and the fact stays in the editor: the shared module takes it, as a factory the
  editor's file at the old path binds with its own value (`laserConfigStorage('<product>:v2:laser-config')`), a hook
  handed the value the product resolves (`useEditorAccentStroke(accent)`), or constants each product's own type takes
  as they are (`SEASONAL_LOOKS` as each editor's `TabLook`). The shared module never imports a product.
- `@liveworkspace/model-core` stays the vocabulary below it, with nothing of an element union.

## Adding an app

An app joins by registering its OAuth client and API resource with accounts
([sign-in.md](../003-accounts/sign-in.md#registering-an-app)), adding itself to each service's app list and key, and
wiring its router and api to the shared packages ([integrating-an-app.md](integrating-an-app.md)).
