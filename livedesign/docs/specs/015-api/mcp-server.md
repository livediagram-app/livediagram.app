# MCP server

**Status: live, folded into liveworkspace's one MCP.** livedesign has no MCP Worker or address of its own:
`apps/mcp` is a package that liveworkspace's one MCP, `https://mcp.liveworkspace.app/mcp`, runs in process
(liveworkspace/docs/specs/021-mcp/mcp.md#the-app-mcps-fold-in). Where this spec says "the MCP worker", "this server" or
"its own host", read the package as that one MCP serves it: its sign-in, consent, KV, deploy and
addresses are the one MCP's, and `mcp.livedesign.app` only answers connections made before the fold, passing them to this package as it is
until their token ends. The tools below are unchanged. Builds directly on [Public API and API tokens](public-api-and-tokens.md)
(API tokens), which it picks up where §7 left off: [Public API and API tokens](public-api-and-tokens.md) deferred "OAuth /
third-party app authorization"; this spec adds exactly that, scoped to one
client (an MCP server), reusing the `lwt_` token as the credential it ultimately
mints. No new authorization model; an OAuth front door onto the existing token.

## 1. Goal

Let a person connect livedesign to whatever AI tool they already drive (Claude
desktop/web, Claude Code, any MCP client) and, from inside that tool:

1. **Find and view** the designs they already have: search by name, get back a
   link to open in the editor **and an inline image** of the design.
2. **Create** a new design from a request, e.g. point the AI at a codebase and
   have it draw a logo for it or wireframe its screens.
3. **Edit** an existing design: full rework of a tab, or a small adjustment.

**The calling LLM does the thinking; the MCP is only the bridge.** This is the
load-bearing decision. livedesign runs no model of its own (the in-editor
AI assistant was removed). The user already has a capable model in front of them; the
MCP's job is to (a) hand that model the element **schema** so it can emit
well-formed elements, (b) **validate + lay out** what it produces, and (c)
**persist** it through the same REST API the web app uses. The MCP carries no
model of its own and makes no LLM calls.

**Keep the surface small.** Fifteen tools and one schema resource (see
[§4](#4-tools)). Each tool is a thin wrapper over an existing `/api` route plus
shared helpers from `packages/design`; the MCP adds no business logic that
isn't reusable.

This must not weaken the friction-free guest model
([Auth + guest access](../014-identity/auth-and-guest-access.md)) or the optional-services rule
([Open source + distribution](../002-project-scope/open-source-and-business-model.md)). Like API tokens and teams,
the MCP is **signed-in only** and **absent end-to-end** on a deployment without sign-in.

## 2. Architecture

A **package**, `apps/mcp` (`@livedesign/mcp`), that liveworkspace's one MCP Worker imports and runs in process; it has
no `wrangler.toml` and no deploy of its own. Not folded into `apps/api`: it has a distinct dependency surface (the MCP
SDK, a WASM rasteriser), and `apps/api` stays a pure REST/WS surface.

- **Framework / transport.** [`@modelcontextprotocol/sdk`](https://github.com/modelcontextprotocol)
  with **Streamable HTTP** transport (`WebStandardStreamableHTTPServerTransport`,
  `enableJsonResponse: true`), fronted by **Hono** for routing/CORS, the exact
  stack proven in the Manager Toolkit MCP. Tools are defined with `zod` input
  schemas.
- **Talks to `apps/api` over a Cloudflare service binding** (the one MCP's `LIVEDESIGN_API`), not public
  DNS. Every tool resolves to one or more `/api/*` calls carrying
  `Authorization: Bearer lwt_…`: the caller's token, passed straight through.
  The api worker already accepts `lwt_` tokens on every route
  ([Public API and API tokens §3.3](public-api-and-tokens.md)), so **no api authorization
  changes are needed** for the tools themselves.
- **Reuses `packages/design`** headless: element factories, `validate.ts`
  (`isValidTab`/`isValidElement`), `auto-layout.ts` (`autoLayoutElements`,
  `isLayoutCandidate`), and a new pure SVG renderer ([§5](#5-visualise-inline-image-render)).
  This is the reuse-over-duplication rule: the MCP must not re-implement layout,
  validation, geometry, or theme-colour resolution.
- **Routing + deploy.** Served by liveworkspace's one MCP at `https://mcp.liveworkspace.app/mcp` (staging
  `https://mcp-staging.liveworkspace.app/mcp`), which deploys in tier 1 beside the api ([Deployment](../016-platform/deployment.md),
  docs/ci.md "Deploys"). The old hosts `mcp.livedesign.app` and `mcp-staging.livedesign.app` are custom domains on that Worker:
  a request to `/mcp` there with a token is passed to this package as it is (its own tool names and texts), until the token ends; their sign-in
  refuses with a pointer to the one address. The `router` worker is unchanged. Locally, liveworkspace/apps/mcp's dev on 3013
  serves every app, and `/livedesign/mcp` serves this package as it is, for evals.
- **Endpoints** are the one MCP's: `POST /mcp` (Bearer-gated), its OAuth endpoints ([§3](#3-authentication-oauth-21)) and `/health`.

**Who is calling.** Every call the server makes to the api says it came through the MCP and which client made it
(Work Tracker 1381): `X-Livedesign-Client: mcp`, and `X-Livedesign-Agent` with the client's own name from its `initialize`
handshake ("Claude Code", "Cursor"; printable ASCII, at most 60 characters), remembered against the token's SHA-256
in the OAuth KV for later calls (`@liveworkspace/mcp-kit/agent-name`). The api names the agent's writes by it in
History ([013-workspace/history.md](../013-workspace/history.md)); a client that gave no name is named by its
token.

### The one liveworkspace MCP

liveworkspace's one MCP server (liveworkspace/docs/specs/021-mcp/mcp.md, [the app MCPs fold in](../../../../liveworkspace/docs/specs/021-mcp/mcp.md#the-app-mcps-fold-in)) runs this package's tools, renamed by what they make, with
the person's own token. The package keeps its tools, tests and eval; a change to its tools refreshes the one MCP's recorded
copy (`corepack pnpm --filter @liveworkspace/mcp eval:snapshot`), which its naming test and tool-pick eval read.

## 3. Authentication: OAuth 2.1

> **Run by the one MCP.** The flow below is liveworkspace's one MCP's, not livedesign's: one authorization server for every
> app, one consent page at liveworkspace.app's `/oauth/consent` (signed in, with a tick per app), and no consent or device page in
> `apps/live`. Nobody signs in at `mcp.livedesign.app`; it refuses with a pointer to `https://mcp.liveworkspace.app/mcp`. Where a step
> below names `apps/live`'s consent page or `/oauth/device`, read liveworkspace.app's. See
> [the app MCPs fold in](../../../../liveworkspace/docs/specs/021-mcp/mcp.md#the-app-mcps-fold-in).

The MCP authenticates with **OAuth 2.1 + PKCE (S256) + dynamic client
registration**, so a user gets a one-click "Connect" in their AI tool rather
than pasting a raw token. The flow **mints an `lwt_` token** under the hood and
hands it to the client; from then on every request is just
`Authorization: Bearer lwt_…`. This deliberately reuses the entire token model
from [Public API and API tokens](public-api-and-tokens.md) (storage, hashing, 6-month expiry,
per-account cap, revoke, account-deletion cascade, rate limiting) instead of
inventing a parallel credential. An MCP-minted token is an ordinary liveworkspace
account token: it is listed in Settings › API Tokens (any app's, or liveworkspace.app's) and can be revoked there like any
other, and it works with every liveworkspace app's MCP server.

This implements the OAuth flow Manager Toolkit uses:

1. **Discovery**: the MCP worker serves RFC 8414 metadata at
   `/.well-known/oauth-authorization-server` (and the protected-resource
   metadata): `authorization_endpoint`, `token_endpoint`, `registration_endpoint`,
   `code_challenge_methods_supported: ["S256"]`, `token_endpoint_auth_methods_supported: ["none"]`.
2. **Dynamic client registration**: `POST /oauth/register` issues a `client_id`
   (validates redirect URIs: `https:` anywhere, or `http:` on a loopback host for
   local clients; the scheme is checked on its own, so a loopback host never
   admits another scheme such as `javascript:`, and never with a fragment, per RFC 6749
   §3.1.2; the rule is `oauthRedirectUrl` in
   `@livedesign/api-schema`), stored in KV with a TTL.
   Rate-limited per IP, an IPv6 caller by its /64 (`clientRateKey`, as the api keys its limiters). Authorize re-checks the scheme of the requested
   redirect URI, and the consent page only ever navigates to an http(s) URL.
   The token endpoint requires `client_id` and `redirect_uri` and refuses a code presented with another value of either (RFC 6749 §4.1.3). A name that reads as a liveworkspace app is refused (`400 invalid_client_metadata`), and so is one that reads as Claude, ChatGPT or Cursor unless every redirect URI is a loopback one or on that tool's own domains; at registration and again at authorize (`reservedNameRefusal`, `../packages/mcp-kit/src/oauth-names.ts`).
3. **Authorize**: `GET /oauth/authorize` creates a short-lived session in KV and
   redirects to the **consent page** (liveworkspace.app's `/oauth/consent`), passing the session id. The user is
   already signed in there (a livedesign session through the liveworkspace accounts
   Worker; a signed-out visitor gets a Sign in link that returns here). A person signed in to liveworkspace but
   not yet here is signed in on the way by the page's silent bounce, and a browser whose signed-in hint is set waits
   for its session's answer before offering Sign in ([Auth + guest access](../014-identity/auth-and-guest-access.md#who-is-a-guest-before-sign-in-answers)).
   **What the consent screen may believe.** `/oauth/authorize` also passes the
   client name and the redirect host as query params for display, and the screen
   must **not** render those. It is the only thing standing between a user and a
   full-access token, and its one anti-phishing line ("Access will be sent to
   `<host>`. Only continue if you recognise this.") is forgeable by exactly the
   party it exists to expose: registration is open by design, so an attacker can
   register a client, start a real authorize to obtain a session id, then hand
   the victim a hand-written `/oauth/consent?session=…&client=Notion&to=notion.so`
   whose code lands on their own `redirect_uri`. The screen reads
   **`GET /oauth/session/<id>`** instead → `{ clientName, redirectHost }`, taken
   from the stored session where `redirectUri` was checked against the client's
   registered list before it was written. The session id is the read capability
   (10-minute TTL, held by the browser in the flow); the response carries no
   token, code or PKCE material and does not consume the session, so answering
   grants a holder nothing it could not get by completing the flow. Client
   **name** is never a trust signal either way (it is whatever was registered, kept without bidi
   controls or invisible characters at its ends and cut to 120 whole characters, "MCP client" when that leaves
   nothing, so it can neither turn the screen's words around nor look blank):
   the host is the fact to check, which is why it must come from the server. Every client that is not built in (so every registered one) wears an **Unverified App** badge beside its name, with "{name} is not made by liveworkspace, and we can't check who made it.", and the screen puts the redirect host first, "Access will be sent to {host}"; the lookup's `verified` decides it. A loopback host (`localhost`, `127.0.0.1` or `[::1]`, on any port) is a desktop or command-line tool taking its sign-in back on the person's own computer, so it reads "Access will be sent back to the app on this computer ({host}). Only continue if you started this connection yourself."; every other host keeps "Only continue if you recognise this site and started this connection yourself." The host is parsed and matched exactly (`isLoopbackHost`, `../packages/api-kit/src/request-auth.ts`), never by prefix, so `localhost.evil.com` is still a site. A
   session that is unknown or expired is a blocking screen, never a screen with
   an approve button and a blank destination. See
   `mcp-consent-session` and `OauthConsentPage` (removed from the shared workbench; the one MCP's consent page is liveworkspace.app's). The screen is never frameable
   (`X-Frame-Options: DENY`, [Embeds](../013-workspace/embeds.md)), so the
   Connect click can't be clickjacked from an attacker's page.
4. **Consent + mint**: on approve, the consent page calls `POST /api/oauth/exchange`
   on the api worker with the person's account access token. It asks liveworkspace
   to mint an `lwt_` account token named for the connecting client (e.g. "Claude
   (MCP)"), read-only if the person ticked that (`POST /api/account/internal/tokens`,
   [Public API and API tokens](public-api-and-tokens.md) §3). It binds the PKCE
   challenge so only the holder of the verifier can redeem it. A minted token is
   never left orphaned: the page re-checks the session (`GET /oauth/session/<id>`)
   before minting, and when the MCP's `/oauth/complete` refuses the token (the
   session expired or was used, a 429) it revokes it at once by presenting it to
   `DELETE /api/tokens/current`, so retries never pile up six-month tokens against
   the per-account cap. The failure line names the cause: an expired request ("This
   request has expired. Start the connection again from your app."), the token cap
   (409 `token_limit_reached`: "Your account has reached its limit of 20 API tokens.
   Revoke one below, then connect."), or anything else in its class's words (the platform's `error-words.md`;
   "Something went wrong. Try again." when nothing explains it). The number is `MAX_API_TOKENS_PER_ACCOUNT`
   (`../packages/api-schema/src/api-tokens.ts`), the one the accounts Worker counts
   against. At the cap the page lists the account's live tokens under that line,
   least recently used first, each with Revoke (Revoke now, Keep), over the account
   API's bearer door (`GET` and `DELETE /api/workspace/account/tokens`); a revoke
   clears the line, says there is room now and puts the keyboard on Connect, so the
   person connects straight away without leaving the page. The device page does the
   same (`mcp-connect`,
   `TokenLimitList`).
   **A reconnect replaces the client's earlier token.** The page sends the minted
   token's id with it to `/oauth/complete`, which keeps the ids of the last five
   tokens handed to that registered client (`grant:<clientId>` in `OAUTH_KV`, for
   `CLIENT_TTL`) and answers the earlier ones as `replaces`. Only after that handover
   has succeeded does the page revoke each of them that is still among the account's
   live tokens and has the new token's name, so a failed handover revokes nothing old,
   and a manual token or another client's is never touched. A client is matched by its
   id, and a registered client's id is its own (one per install, per MCP): the built-in
   CLI's id is shared by every install, so it replaces nothing. A client that registers
   afresh each time is a new client, and its old token stays until it expires or is
   revoked.
5. **Callback + token exchange**: the MCP redirects back to the client with a
   code; `POST /oauth/token` (with the PKCE `code_verifier`) exchanges it for the
   `access_token` (= the `lwt_` secret). `expires_in` reflects the token's
   remaining 6-month lifetime.

**A token the api stops accepting.** `POST /mcp` lets any Bearer through to the transport (only the api can tell
whether liveworkspace still knows it), so a revoked, expired or unknown token used to come back as HTTP 200 with every
tool call failing "the token is not accepted", and a client never learned to sign in again: reconnecting reused the
same dead token. Now, when any call the request made to the api answered 401, the MCP answers the whole request
`401` with `WWW-Authenticate: Bearer error="invalid_token", resource_metadata="<origin>/.well-known/oauth-protected-resource"`
(RFC 6750 §3.1), the same challenge a request with no Bearer gets, so an MCP client starts the connect flow again
(`../packages/mcp-kit/src/token-refusal.ts`). A request that never reaches the api (`initialize`, `tools/list`) is
answered as before. It costs nothing extra: the api's own answers are watched, no call is added.

**What Claude's connector directory checks** (registration lifetime, Anthropic's egress range, refresh and
unknown grants, refusals in words, no token in a URL) is audited in [§4.16a](#416a-claude-connector-directory).

**State storage.** The one MCP's **KV namespace binding (`OAUTH_KV`)** holds
client registrations, authorize sessions, and codes (all short TTLs). `apps/api`
needs no KV: minting is liveworkspace's accounts service's (`POST /api/oauth/exchange` asks it).

**Why OAuth and not just token-paste.** A static-token-paste connector works in
Claude Code / custom connectors, but the polished "Connect" button in claude.ai
web connectors expects OAuth, and the user chose the OAuth path. Because it still
resolves to an `lwt_` token, the heavy lifting (verification, gating, revoke,
caps) is already built; OAuth is the front door, not a new lock.

**Sign-in gating.** OAuth depends on the consent page authenticating
the user through sign-in and on `/api/oauth/exchange` requiring an account identity, the
same gate as every token's ([Public API and API tokens §3.7](public-api-and-tokens.md)). A
deployment without sign-in: the exchange endpoint rejects every caller and the consent
page has no signed-in user, so the MCP can mint nothing. A deployment that does not want
the MCP simply does not deploy liveworkspace's one MCP.

**The CLI signs in here too** ([CLI](cli.md#authentication)). This server is the
one authorisation server for both front doors, so it also offers what a
command-line client needs: a loopback redirect matched on scheme, host and path
with any port (RFC 8252 §7.3), a pre-registered public client `livedesign-cli`
whose name the consent screen can trust, and the device authorisation grant
(RFC 8628) with a `/oauth/device` page (liveworkspace.app's) for machines without a
browser. The api reports the one MCP as its `oauthIssuer` (`OAUTH_ISSUER` in `apps/api/wrangler.toml`). A token minted for the CLI is named "livedesign CLI".

## 4. Tools

Seventeen tools: fifteen for designs and their gallery, one for pages ([§4.9d](#49d-the-pages-tools)) and one for components
([§4.9e](#49e-the-components-tool)). The search/view capability is two tools (find, then read); create,
add_tab, and update are separate because their inputs and intent differ;
list_templates exposes the template catalogue ([§4.5](#45-list_templates)), search_icons the icon catalogue
([§4.5a](#45a-search_icons)), list_images the user's image gallery ([§4.5b](#45b-list_images)), and
upload_image and delete_image add pictures to it and remove them ([§4.5c](#45c-upload_image),
[§4.5d](#45d-delete_image));
share, rename, and delete complete the CRUD verbs, with list_trash and
restore_design as the way back from a delete
([§4.8](#48-share_design), [§4.9](#49-rename_design-and-delete_design), [§4.9a](#49a-list_trash-and-restore_design)).
Every one of them declares its behaviour as **annotations**
([§4.14](#414-tool-annotations-behaviour-hints)), describes itself in facts
rather than instructions ([§4.15](#415-descriptions-state-facts-not-instructions)),
and declares the shape of its result as an **output schema**
([§4.17](#417-structured-output-and-described-parameters)).

Every design and tab **name** argument (`create_design`'s `name` and each
tab's `name`, `add_tab`'s `name`, `rename_design`'s `name`) states the
60-character cap in its description and is shortened by the schema itself
with the shared `truncateName`, so the name a tool sends and reports back is
the one the api stores ([Tab and design name length](../006-design/name-length.md)).

### 4.1 `find_designs`

Search/list the caller's designs: the **personal library AND every joined
team's shared library** ([Team shared designs](../013-workspace/team-shared-designs.md)). A design
filed into a team leaves its owner's personal list entirely, so the personal
`GET /api/designs` alone is not "the user's designs": the tool asks
`GET /api/designs?team=all&q=<query>&limit=<limit>`, which the api answers from one index page over mine and
every joined team, searched and capped there, newest saved first, beside `GET /api/teams` for the teams' names
(the api accepts the token identity on those reads; [Public API and API tokens §3.4](public-api-and-tokens.md)).
Before, it read every library whole (`GET /api/teams/:id/library` for each team, at most 1,000 designs each)
and matched here: the index's search finds what that missed past the 1,000th. The teams' names are best-effort:
a teams failure names a team's design by its team id, never an error. Input: optional `query`, each word found
in the name or the folder's name (case ignored as the index ignores it, accents kept; a design whose name holds the query as typed still
matches, and so now does one holding its words apart or in its folder's name), `limit`. A query the
index refuses (over 200 characters or 16 words) is matched over the whole sweep instead, the name holding
every word in any case. Returns a compact list:
`{ id, name, updatedAt, library, url }` where `library` is `personal` or the
team's name and `url` is the `livedesign.app` deep link to open it. **No image
here**, kept lightweight so the model can scan many results cheaply, then
`read_design` the one it wants.

### 4.2 `read_design`

Fetch one design's full content **and render it**: this is the "visualise"
capability. Input: `designId`, optional `tabId` (defaults to the first tab).
Wraps `GET /api/designs/:id` + `GET /api/designs/:id/tabs/:tabId?view=outline`. Returns the
tab's [outline view](../024-agents/design-views.md), about a tenth of the element JSON, with
the refs the edit tools take (`format: "json"` returns the elements instead), plus the deep-link
`url`. With `image: true` it also attaches an inline **PNG** of the tab as MCP image content
([§5](#5-visualise-inline-image-render)); without it a read costs no image tokens. So "show me my onboarding wireframes" → `find_designs` →
`read_design` with `image: true` renders it inline. Its structured result carries the tab's `rev`,
which `update_design` takes back as the base of its ops ([§4.4](#44-update_design)).
It also takes `view` (`outline`, `pages`, `layout`, `comments`, `show`, `find`, and `components`, the design's
component library rather than a tab), `budget` (8,000 tokens unless
given), `only`, `ref`, `q`, `coarse`, `all` and `style`; a ref that names nothing or several comes back as a
correctable result naming the candidates.

Its `tabs` list gives each tab in a [tab folder](../006-design/tab-folders.md#agents) its `folder` name.

### 4.3 `create_design`

Create a new design from elements the model produced. Input: `name`, `tabs:
[{ name, elements: Element[] }]` (one tab, or several to build a **multi-tab**
design in one call: an overview plus a detail tab per subsystem), the
optional `layout`, and the optional `markUsed` (boolean, default `true`). Each tab may instead pass `template: TemplateKind` in place
of `elements`; the server materialises the hand-tuned scaffold from
`@livedesign/templates` ([§4.5](#45-list_templates)), keeping its curated
layout (`layout` is ignored for a template tab) and applying that template's
canvas overrides; the model then personalises labels via `update_design`'s
`ops` mode. A template tab may also carry `elements`: once the design exists they
are added to the template's first tab as `update_design`'s `add` ops would add
them, in canvas coordinates, so they land on its pages beside the template's own
(an arrow may pin to one of its elements), never silently dropped. They are
checked like any other tab's elements before anything is written; if the api
then refuses them the answer says the design was made and why. `add_tab` does
the same. A `theme` (the design's or a tab's) must be one of the
theme ids the description lists; an unknown one is refused by the input check
rather than taken silently as the Default scheme. The MCP:

1. **Validates** each tab's `elements` with `isValidTab` (reject `400`-style with
   a clear message naming the offending tab).
2. **Lays out, but the model decides.** A `layout` argument (`'auto'` |
   `'preserve'`, optional) governs it: `'preserve'` keeps the exact coordinates
   the model gave (so it can draw a deliberate shape: a cycle as a ring, a tree,
   a grid), `'auto'` runs `autoLayoutElements`, and **omitted = auto-detect**:
   preserve a real arrangement, but run the layout when the model left elements
   piled at ~one point (`nodesLookUnplaced`). The server never overrides the
   model's spatial intent; when it does lay out it reuses the editor's engine, so
   the model is never _forced_ into pixel-perfect placement.
3. **Tags it as made by AI.** The create sends `source: 'mcp'`, which the Explorer's **Made by AI** filter (`made-by:ai`, [Explorer filters](../013-workspace/explorer-filters.md)) reads, so a user's own work and AI-made designs can be told apart wherever either is filed. Unfiled, it sits at the root of My Work like any other design, with its **Made by AI** badge. (Earlier this find-or-created a real "Generated" folder, then the Explorer showed a Generated view; provenance is a filter, not a place.) The create also sends the creation `intent` of the first tab it built and the template it used, so with no folder named the server files it in the user's [default folder](../013-workspace/default-folders.md) for that intent, when they have one.
4. **Persists** all tabs via `POST /api/designs` (which seeds a `tabs[]` array
   and accepts `source`). A tab given as a `template` travels
   as such and is compiled by the api ([API app](api.md)), so the MCP and the
   [CLI](cli.md) build designs alike.
   Making a design is a use of it, so it joins the user's
   Most Used and Recent at once ([Explorer Home](../013-workspace/explorer-home.md#making-a-design));
   `markUsed: false` is passed through to the create
   ([API](api.md#marking-a-design-used)) for a model making many designs in one go,
   so a batch never pushes the user's own work out of reach. Absent, nothing is sent and the
   create counts.
5. **Returns** the new `id`, tab count + ids, the folder ("My Work" for the root,
   or the name of the default folder it was filed in), the deep-link `url`,
   **and the rendered PNG of the first tab** so the user sees the result inline.

**Where a new tab's first page sits.** `create_design`'s description names the starting templates and gives each
one's first page as a rectangle on the canvas, so a host that loads that one tool alone can place `elements` without a
read: the page is centred on (0, 0), `blank-logo` a 1024 x 1024 artboard from (-512, -512), and a wireframe screen
framed as its device: `blank-wireframe-phone` 423 x 876 from (-211.5, -438), `blank-wireframe-tablet`,
`blank-wireframe-laptop`, `blank-wireframe-browser` and `blank-wireframe-watch` likewise. The numbers are typed into the description (building the templates when a Worker starts would cost its first request) and a test (`first-page.test.ts` in `packages/agent-verbs`) builds each named template and holds the numbers to its first page, so a template's change fails it.

### 4.3a `add_tab`

Add a **new tab** (its own canvas) to an existing design. The motivating case:
"add a tab with the tablet screens for these wireframes." Input:
`designId`, `name`, `elements`, optional `layout`, or `template: TemplateKind`
instead of `elements`, exactly like a `create_design` tab. Validates + lays out
exactly like a `create_design` tab, then submits a [changeset](../024-agents/agent-changesets.md)
that creates the tab, so anyone with the design open sees it arrive. Returns the new `tabId`, `url`,
and the rendered PNG. (Pair with `read_design`, which lists the design's
existing tabs, to decide where a new one fits.)

An optional `folder` puts the new tab in a [tab folder](../006-design/tab-folders.md#agents): an existing name adds it as
that folder's last tab, a new name starts one. The answer's `folder` names it.

### 4.4 `update_design`

Edit an existing tab. **Two modes** (the user asked for both):

- **`replace`**: for building or reworking a whole tab. Input: full new
  `elements: Element[]` (and the same optional `layout` control as
  `create_design`). Validated + laid out exactly like `create_design`, as a
  `replace` changeset. Use when the change is large enough that re-emitting the
  tab is cleaner than patching.
- **`ops`**: for small adjustments. Input: an ordered list of
  `{ op: 'add' | 'update' | 'remove', element? , elementId? }` targeting existing
  elements by id or by the ref `read_design` prints, sent as `set` / `rm` on the always-safe `id:"…"` ref and
  compiled by the api's edit-operation engine. **Auto-layout is NOT run by default** in `ops` mode:
  the point of a granular edit is to preserve the user's existing positions;
  re-laying out would move everything. (A future `relayout: true` opt-in could be
  added if wanted.)

Both modes submit one [changeset](../024-agents/agent-changesets.md); the api
applies, validates and lays out, relays it live to anyone with the tab open, and
keeps it through their next save. `ops` mode sends its ops as
[edit operations](../024-agents/edit-operations.md) based on the revision
`read_design` returned, so nothing a person saved in between is overwritten: a
touched element that changed is a conflict, an element a person has selected is
refused as held. Both return the changeset's result lines, its [lint](../024-agents/page-lint.md) summary line
(also as its own text block; `create_design` carries one per created tab) and
the rendered PNG of the result. The model picks the mode: rebuild → `replace`;
tweak → `ops`. The tab's theme stays as it is in both modes; `style_design` changes it ([§4.9g](#49g-restyling-a-tab-style_design)).

**Edits.** `ops` mode takes `edits` instead of `ops` (`mode: "edits"` names the same mode, as agents read it): [edit operations](../024-agents/edit-operations.md) in the line
form, one a line, sent as the changeset's operations text for the api to parse and apply all or nothing. They reach
what JSON ops cannot say in one step (`insert … between a b` making room, `wrap … in frame`, `connect a -> b`, `layout`
of a selection, placement beside another element), and they are the language each [lint](../024-agents/page-lint.md)
finding's fix is written in, so a finding in a write's result can be applied as printed. The base is the revision the
model read (else the tab as loaded) and every element's fingerprint as loaded, since the text may name any of them.
Coordinates in edits are relative to the content origin, as views print them. `ops` and `edits` together are refused.
The tool's `edits` description carries the vocabulary, selectors, placements and keys in brief.

**Arrow ends by ref.** A pinned arrow end the model writes (on `create_design`, `add_tab` and both modes here)
may name its element by id or by the ref `read_design` prints, as an op's `elementId` may. Each end is resolved
among the ids the result will hold: in `ops` mode the tab's elements and every element the call adds; in `replace`
mode and on a new tab only the elements sent. An end that names nothing there, or more than one element, refuses
the call, naming the arrow and its side (`arrow "a1": "to" is pinned to "4aeb", which is no element on the tab or
in this call`); an arrow to nowhere is never stored.

**Values checked.** A whole element the model sends (on `create_design`, `add_tab`, `replace` and an ops `add`)
is checked as an edit operation's `set` checks a field: a field its type does not have is refused with the fields
like it (`"icon" is not a field of a shape; fields like it: iconId, iconPosition`), a value off a closed vocabulary
(`textSize` `sm`, `md`, `lg`, `scale` or a pixel number; the alignments, arrow styles, ends and heads, border styles
and radii, and the content kinds' looks, media, attach points and pyramid variants: the
same list edit operations check, [Edit operations](../024-agents/edit-operations.md)) is refused naming the values,
and an `iconId` that names no icon is refused with the icons like it and a
pointer to `search_icons`. The check passes every element
of every template, so a tab read back as JSON writes again unchanged. A refusal names the element by its id, an ops
`add` without one as "the added element" and an ops `update` by its `elementId` (never "element 1", its place in the
op's own one-element list), and the fields like an unknown camelCase one share its first word (`strokeColour` →
`strokeColor`, `strokeWidth`). `create_design` names the element and the rule a tab's elements break (a card's
seventh tag, an id given twice) as `add_tab` does, before the general "every element needs id/type/x/y/width/height".

### 4.5 `list_templates`

Browse the template library: the same hand-tuned catalogue the editor's
template starts ship ([Canvas and palette](../008-canvas/canvas-and-palette.md)), served from the shared
`@livedesign/templates` package so the worker and the editor can't drift.
No input. Returns the categories plus one row per template:
`{ kind, title, description, category }`, enough for the model to pick a
`kind` and pass it as `template` on `create_design` / `add_tab`. Deliberately
metadata-only (no elements): the scaffold materialises server-side on create,
so the model never has to re-emit (or accidentally mangle) a curated layout.
The recommended flow for "make me a logo"-style asks: `list_templates`
→ create with `template` → `update_design` (`ops`) to fill in real content.

A `template` that names no kind is refused before anything is written, offering the kinds it most likely meant first:
those whose kind or title has a word starting with a word of it of 3 letters or more (`closestTemplateKinds`, at most
`CLOSEST_TEMPLATES_MAX` (5)), then every kind: `Unknown template "logo". Closest: logo-design, blank-logo.
Valid kinds: ...`. The CLI's and api's template bodies refuse with the same hint.

### 4.5a `search_icons`

Finds icons by what they show, best match first, across the icon catalogue: `{ query, limit? }` (20 by default, at most 50) answers `{ icons: [{ id, label, set }], more }`. An
id is what an element's `iconId` takes. The catalogue is bundled with the worker (`@liveworkspace/icons`'s
`searchIcons`, the api's `/icons` route and the CLI's `icon search` use the same ranking), so the search makes no
api call. Read-only.

### 4.5b `list_images`

The user's image gallery ([Image element](../009-elements/images.md#agents)), so an element can show a picture the
user uploaded, such as a screenshot: `{ query?, limit?, image? }` answers `{ images: [{ id, name, width, height,
size, uploadedAt }], more }`, newest first, `query` matching the name, `limit` 20 by default and at most 50, `size`
in bytes. An id is what an `image` element's `imageId` takes. Names are often a camera's or a screenshot tool's
("Screenshot 2026-10-12 at 14.03.png"), so `image: true` adds a **contact sheet**: one PNG of the listed images (the
first 12), each drawn to fit a cell above its place in the list and its name, through the same image embedding as
the preview ([§5](#5-visualise-inline-image-render)). The sheet spends the preview's picture budget itself, from the
sizes and dimensions the gallery lists: it draws pictures in order only while they stay within it, and each one past
that keeps a placeholder captioned "too large to draw here", and its bytes are not fetched. The gallery is the caller's own (`GET /api/images`, owner
only): a teammate's uploads are not in it. Read-only, so a read-only token may call it. A deployment without image
storage answers that images are not available here.

Pictures reach the gallery through the editor (upload, paste or drop) and through `upload_image`
([§4.5c](#45c-upload_image)); `delete_image` ([§4.5d](#45d-delete_image)) removes them.

### 4.5c `upload_image`

Adds a picture to the user's image gallery, so an `image` element can show something the assistant made itself (a
render, a chart, a logo from a repository): `{ data?, url?, name? }`, exactly one of `data` and `url`, answers
`{ id, name, width, height, size, uploadedAt, deduped }`, the same image fields `list_images` gives, its `id` what an
element's `imageId` takes. The shared code is `@liveworkspace/agent-verbs`'s `packages/agent-verbs/src/images/upload.ts`; the tool is
`packages/agent-verbs/src/mcp/image-tools.ts`'s, wired by `apps/mcp/src/image-tools.ts`.

- **The bytes.** `data` is base64, or a `data:` URL whose payload is base64 (`data:image/png;base64,...`); line
  breaks are allowed. The request carrying it is at most 15 MiB (`@liveworkspace/mcp-kit`'s `MCP_MAX_REQUEST_BYTES`, room for a 10 MB picture's base64, where the SDK's own default of 4 MiB would stop at about 3 MB), so the text is decoded and the decoded bytes are held to the cap. `url` is a public https URL of the picture itself, which the server fetches
  (below). `name` is the name the gallery lists it by; without one, a URL's last path segment, else none.
- **What it takes.** What the media service stores
  ([liveworkspace media "Uploads"](../../../../liveworkspace/docs/specs/006-media/media.md#uploads)): PNG, JPEG, WebP
  and GIF, at most `MAX_IMAGE_BYTES` (10 MB). The type is read from the bytes (`sniffImageType`), never a header or a
  file name, and the width and height from the format's own header (`imageDimensions`). SVG is refused with words of
  its own ("SVG or other markup, which the gallery never stores"): it can carry a script, so the service never stores
  it on any path and an assistant renders it to a PNG first. A file whose header gives no size is refused as damaged.
- **The upload.** `POST /api/images` as the caller, with their own bearer token, the route the editor's upload uses:
  the service checks the type against the bytes again, dedupes the same bytes to the image the gallery already holds
  (`deduped: true`), strips a JPEG's metadata and holds the per-person caps. The upload names its tool
  (`X-Image-Source: mcp`), so the Image Gallery shows the picture **Made by AI**, as it shows a design an AI tool
  made ([liveworkspace media "Uploaded by a tool"](../../../../liveworkspace/docs/specs/006-media/media.md#uploads)).
- **Refusals, in words.** Too large ("That picture is 12.4 MB; the gallery takes files up to 10 MB."), not a picture
  it takes, not valid base64, a URL it will not fetch (each reason below), and a full gallery, with how full it is:
  "The image gallery is full: it holds 100 of its 100 images. Remove pictures it no longer needs with delete_image
  (list_images lists them), then upload again." (or, by bytes, "it holds 99.2 MB of its 100.0 MB").
- **Fetching a URL.** `@liveworkspace/api-kit`'s `fetchPublicBytes` (`public-fetch.ts`), the server-side fetch of a
  URL someone else chose: https on port 443 only, with no user name or password; a literal address is judged as it
  stands and a name is resolved (DNS over HTTPS, A and AAAA) and refused when any answer is private, loopback,
  link-local, carrier NAT, multicast, reserved or a cloud metadata address (`public-address.ts`, the index's connection
  checks), or an internal name (`localhost`, `.local`, `.internal`, a single label). Redirects are followed by hand,
  at most 3, each target checked the same way; the whole exchange, body included, has 10 seconds; the body is read
  through a byte counter that stops one chunk past 10 MB, so a huge or endless answer is cut off there. The answer's
  `Content-Type` is never read: the bytes are sniffed as any upload's are.
- Behaviour **write**, with `openWorldHint: true`: a URL reaches the open web. A read-only token is refused, as for
  any write.

### 4.5d `delete_image`

Removes pictures from the user's own image gallery: `{ imageIds, force? }`, 1 to 20 ids from `list_images`, answers
`{ results: [{ id, outcome, name?, usedIn? }], deleted, kept }`, one result per id asked for, in order. The shared
code is `@liveworkspace/agent-verbs`'s `packages/agent-verbs/src/images/remove.ts`.

- **Only the caller's own.** The gallery (`GET /api/images`, owner only) is read once for the call; an id not in it
  (another person's picture, one already gone, or no image at all) answers `not_found` and is never sent to the
  delete.
- **Never a placed picture by default.** The Image Gallery's own usage (`GET /api/images/usage`, the caller's items in
  every app that place each picture, not in the Trash) is read once, beside the gallery. A picture something places
  is kept and answered `in_use` with `usedIn: [{ id, name, app }]`. `force: true` removes it anyway; every element
  that placed it then shows a broken picture until someone picks another, and the result still names where it was
  used.
- **Never a picture it could not check, or a Library item holds.** The usage also answers the pictures a Library item
  holds (`library`) and those whose uses could not be checked (`unchecked`, or `unknown: true` for all of them, when
  the media service or the index could not answer), as the Gallery reads them ("In Library", "Couldn't check").
  Either is kept the same way, `in_use` with `reason: "library"` or `reason: "unchecked"` and an empty `usedIn`,
  unless forced: a Library item would show a broken picture, and an unchecked one may be placed.
- **The delete.** `DELETE /api/images/:id` as the caller, the route the Gallery's own delete uses; the service
  removes the row, then the bytes. A picture gone between the read and the delete answers `not_found`. There is no
  Trash for pictures.
- Behaviour **destructive**, with `idempotentHint: true`: the same call again removes nothing more (each id answers
  `not_found`).

### 4.6 Schema resource (not a tool)

The resource is where the **whole** element format lives; each tool's element argument carries a compact,
self-sufficient summary of it that names the resource (§4.18 "The element format, once").

A static, cacheable MCP **resource** (e.g. `livedesign://schema/elements`)
returning a compact description of the element schema: the element types
(`shape` / `text` / `sticky` / `arrow` / `table` / …), the shape vocabulary,
required fields, the pinned-arrow anchor convention (`from.e → to.w` etc.), and
the design rules that make pages read well (don't set colours; the theme
owns them, a sticky's own colours excepted; size siblings consistently; prefer
pinned arrows), and the content fields of the kinds that carry content (§4.7a). This is **how the
model produces high-quality pages**: the schema is presented once, declaratively,
rather than baked verbatim into every tool description. The same essentials are
also summarised in the MCP server `instructions` and in the `create`/`update`
input-schema field descriptions, so a client that ignores resources still gets
enough. The schema text derives from `packages/design` types, a single source of
truth, no hand-maintained copy that can drift.

### 4.7a Content-carrying element kinds

These kinds hold content of their own, and the element format designs their
fields so a model can fill them rather than guess: **sticky**, **table**,
**code block**, the three **charts** (bar, line, pie), the **Sankey**, **card**, **badge**, **step**,
the concept graphics (**layer stack**, **pyramid**, **cycle**, **hub**, **onion**, **chevrons**, **timeline**),
**stack** and the **image**.
Every other kind stays listed by name only. The field notes are facts about what
each field does (§4.15), carried on the tools' element argument and in the
schema resource (§4.6), short enough not to bloat every tool definition.

| Kind                                        | Content fields                                                                                            | Facts the notes state                                                                                                                                                                                                                                                                                                                                                                                                 |
| ------------------------------------------- | --------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `sticky` (type)                             | `label`; optional `fillColor` + `textColor`                                                               | The theme never recolours a sticky, so its own colours are kept; the notes list the palette's sticky pairs (classic, lemon, peach, rose, lilac, sky, mint, teal, slate, paper, charcoal, ink). Unset, it is the classic amber note.                                                                                                                                                                                   |
| `image` (type)                              | `imageId`, `alt`, `objectFit`                                                                             | `imageId` is an id from `list_images`; one not in the caller's gallery is refused, naming `list_images`. Without `imageId` the element is a placeholder the user fills in the editor. `objectFit` `contain` (the default) shows the whole picture, `cover` fills the box and crops; `alt` describes the picture. A box of the picture's own proportions (`width` and `height` from `list_images`) shows it uncropped. |
| `table` (type)                              | `cells` (rows of strings), `headerRow`, `headerColumn`, `zebra`                                           | The first row is the header when `headerRow` is set.                                                                                                                                                                                                                                                                                                                                                                  |
| `code-block` (shape)                        | `code` (up to 4000 chars), `codeLanguage`, `codeTheme`, `codeWrap`                                        | The languages and themes are listed; the block draws itself, so `label` is not shown.                                                                                                                                                                                                                                                                                                                                 |
| `bar-chart` / `pie-chart` (shape)           | `pieSlices` `[{ label, value }]`                                                                          | A chart draws no title: a caption is a separate `text` element. Categories show in the legend.                                                                                                                                                                                                                                                                                                                        |
| `line-chart` (shape)                        | `lineCategories` (x labels), `lineSeries` `[{ name, values }]`                                            | The same, with one value per category.                                                                                                                                                                                                                                                                                                                                                                                |
| `sankey` (shape)                            | `sankeyFlows` `[{ from, to, value }]` (up to 200), options                                                | Nodes are the names; `source` / `target` and text amounts (`"1,200"`) are read too. A flow back to an earlier node is hidden. Options: `sankeyLinkColor`, `sankeyAlign`, `sankeyValueLabel`, `sankeyUnit`, `sankeyNodes`, `sankeyLeftover` (`show` by default: an unbalanced middle node draws its difference to a Leftover node), `sankeyLeftoverName`. No title.                                                    |
| `card` (shape)                              | `pageTitle`, `pageSubtitle` (meta), `label` (body), `cardMedia`, `iconId`, `cardHeader`, `tags` (up to 6) | Use cards for service and component nodes: title the thing, meta the product or runtime, tags the facts. `callout` is accepted and becomes a card with `cardMedia: 'badge'`.                                                                                                                                                                                                                                          |
| `badge` (shape)                             | `label` (up to 24), `chipLook`, `attachedTo`, `attachAt`                                                  | A badge attached to a node sits on one of its eight points and is placed there by the server; no x / y needed.                                                                                                                                                                                                                                                                                                        |
| `step` (shape)                              | `label` (the number, up to 3), `chipLook`, `attachedTo`, `attachAt`                                       | Number the steps of a walkthrough 1, 2, 3; place them on or beside the arrows they mark.                                                                                                                                                                                                                                                                                                                              |
| `layer-stack` / `pyramid` / `cycle` (shape) | `conceptRows` `[{ label, note? }]`, `pyramidVariant`, `label` (a cycle's centre)                          | Rows: stack 2 to 8 (note = side note), pyramid 2 to 6 (first row the apex; note = a funnel's value), cycle 3 to 8 (clockwise from the top).                                                                                                                                                                                                                                                                           |
| `hub` / `onion` / `chevrons` (shape)        | `conceptRows` `[{ label }]`, `hubSpokes`, `label` (a hub's centre)                                        | Hub 3 to 8 satellites, onion 2 to 6 rings from the core out, chevrons 2 to 8 stages left to right.                                                                                                                                                                                                                                                                                                                    |
| `timeline-rail` (shape)                     | `conceptRows` `[{ label, note }]`                                                                         | A Timeline: 2 to 8 milestones left to right, `label` what happens, `note` when (a date, a quarter).                                                                                                                                                                                                                                                                                                                   |
| `stack` (shape)                             | `stackDirection`, `stackColumns`, `stackGap`, `stackPadding`, `stackAlign`                                | Children are the elements whose centre is inside; the editor lays them out.                                                                                                                                                                                                                                                                                                                                           |

**The sticky exception to "the theme owns colours".** The design rule that a
model leaves colours to the theme (§4.6) holds for every themed element; a
sticky is not themed at all (it keeps its amber across every theme), so its
`fillColor` / `textColor` are content, and the notes say so.

**The server makes these kinds safe to author** (`packages/design/src/element-normalise.ts`),
before validation, on every element path (create, add_tab, update in either
mode), so a near-miss draws correctly instead of failing the call or drawing
wrongly:

- **Every element takes the presentation defaults the editor's own factory
  gives a new one of its kind** for the fields it leaves out: `textSize` (`md`
  for shapes, stickies and tables, `sm` for text) and, where the kind sets
  them, the title alignment and padding (a frame's header). Unset, text scales to
  fill its box, so a sticky's note filled it edge to edge; a box drawn in the
  editor never arrives that way. On a list of more than 12 labelled
  boxes, a box that gives no `textSize` takes `sm` rather than `md`, so a page of twenty boxes
  does not wrap its names mid-word. A raw arrow pinned at both ends that gives no `arrowStyle` is
  angled, and an angled one that gives no bends takes two (out of its
  start, across, into its end), so it meets both ends square;
  one whose ends line up runs straight. `"arrowStyle": "straight"` keeps a diagonal. Both defaults are for content
  arriving fresh: a `replace` that sends back elements the tab already holds (by id) leaves their text size and lines
  as they are, so reading a tab and writing it back never restyles what the person made.
- A **table**'s ragged rows are padded to the widest (`normalizeTable`, the same
  pass the editor runs on load), so every row renders.
- An unknown **codeLanguage** becomes `plain` and an unknown **codeTheme** is
  dropped (the default), rather than failing the whole tab validation.
- **Chart** data is coerced: a slice or value that is not a finite number
  becomes 0, labels become strings, and each series' `values` is padded or cut
  to the category count. Empty data draws the built-in sample, which the notes
  state.
- **A freehand stroke in the former `{ nx, ny }` shape is packed**
  ([Stroke points](../006-design/stroke-points.md)): a stroke read from a tab
  carries its points as one `packedPoints` block, and a model that writes
  `points` instead gets them packed, as the api's own writes would. In an
  update, sent `points` replace the stroke's block (`mergeElementUpdate`).

**Style fields.** The element format names the style fields a box or arrow takes beyond its geometry, as facts:
every closed vocabulary from `ELEMENT_FIELD_VALUES` (text size and alignment, icon position, arrow style, ends and
heads, border style and radius, font: the eleven faces, then the logo pages' display library, [Fonts](../004-interface-design/fonts.md) "The display library") with its values, bold and italic, `colorPreset` with the theme's preset looks,
`iconId` (from `search_icons`) and `note`. Before, these were discoverable only by reading a template's JSON, and
an agent hand-placing a wireframe guessed `textAlign` and `textSize: "xl"`.

**Screen links.** The format names an element's `link` to another screen of its wireframe tab,
`{ "kind": "page", "pageId", "transition"? }` (a page id from the `pages` view), or back to the screen before,
`{ "kind": "back", "transition"? }`, with the transitions `instant`, `slide` and `dissolve`
([Wireframe pages](../007-editor/wireframe-pages.md) "Clickable prototypes"). A malformed one is refused naming
`link`; one to a page not on the tab is kept and reads as broken.

**Block kinds.** The format also names what the ready-made blocks hold:
a checklist's `checklistItems`, a stat row's `stats`, a callout's `pageTitle` over its `label` body, a banner's
`pageTitle` and `pageSubtitle`, and a sticker's `stickerId`. A bare `text` is centred in its box unless it sets
`textAlignX`.

**Outlines.** A `freehand` element (a logo's polygon outline) is written with `points` as canvas coordinates, `[[x, y], ...]` in
drawing order, `closed` to close and fill it, and a `penColour` (ink, grey or a hued pen). The stored form is a box
with the points packed inside it ([Stroke points](../006-design/stroke-points.md)), which no model can write, so
the MCP takes the box from the points and packs them through the stored-tab migration, before the element is
checked, on every element path (`freehand-points.ts`), and an ops update giving a stroke new `points` sets its new box and block together, where a bare `points` field would have emptied the stroke. Points it cannot draw (none, more than
`MAX_FREEHAND_POINTS`, or not number pairs) are refused naming the element. The format says that any box may carry a small `rotation`.

**Found by search.** A client that searches tools by text finds a tool by its name, description and schema, and
ranks long ones down or leaves the largest out. So `create_design` leads with what it makes (pages of logos, wireframes
and photos among them, and how to start one), `change_pages` says it is for those pages, and the single-`tab` alias
is checked against the tab shape by the tool rather than repeating that shape (the whole element format) in the
schema: the definition halved, from about 41 KB to 21 KB, the size of `update_design` and `add_tab`.

**No CLI hints.** An edit's result text is the api's, less its footer's revert line: that line names the
`livedesign changeset revert` command, which no MCP tool runs. Its `@x,y` positions are from the content's top-left as it was read, while an element's `x` and `y` are canvas
coordinates; when the content does not start at 0,0, a closing line gives the offset (`x, y = @x + ox, @y + oy`),
so a position read from a result is not sent back off by it.

### 4.8 `share_design`

Create a shareable link so anyone with the URL can open a design without
signing in: the verb that turns "the AI made a logo" into "the AI made a
logo and here's a link to send the team." Wraps `POST /api/designs/<id>/share`
([Share password](../013-workspace/share-password.md)): `{ designId, role?, expiry? }` → the public URL
(`/design/shared?s=<code>`), the granted role, and the expiry. `role` is
`view`, `participate` or `edit` ([Share roles](../013-workspace/share-roles.md)) and defaults to
**`participate`**: recipients take part (stickies, text, comments) without reshaping the pages, and an automated share
never silently grants edit; the model passes `edit` to allow any change or `view` for an audience, and
the api applies the same owner-only authorization every share route enforces, so
a token can only share designs its account owns. `expiry` ([Share-link expiry](../013-workspace/share-link-expiry.md)) defaults to
`never`.

### 4.9 `rename_design` and `delete_design`

CRUD completeness: the verbs a user will reach for the moment they ask their
assistant to "rename that" or "delete the old one":

- **`rename_design`**: `{ designId, name, tabId? }`. Renames the design
  (`PUT /api/designs/<id>` `{ name }`), or one tab when `tabId` is given
  (`PUT /api/designs/<id>/tabs/<tabId>/name`, no whole-tab save). Non-destructive.
- **`delete_design`**: `{ designId, tabId? }`. Moves the design to the
  [Trash](../013-workspace/trash.md) (`DELETE /api/designs/<id>`), restorable
  for 7 days on Free or 30 on Pro (the space owner's plan), and says how long in its result (`trashed: true`,
  `restorableForDays`, from the delete's `X-Trash-Purge-At`).
  There is no permanent option: an AI tool can only ever bin a design, never
  destroy it. A permanent delete stays with the person (the Explorer's Trash) or
  the REST API's `?permanent=true` ([Public API and API tokens](public-api-and-tokens.md)).
  With `tabId` it deletes one tab (`DELETE …/tabs/<tabId>`) outright: tabs have
  no Trash. Still destructive, so the description tells the model to confirm
  with the user first; the api refuses deleting a design's last remaining tab,
  and a design already in the Trash answers 410, which the tool reports as
  already in the Trash, pointing at `list_trash`.

Both inherit the ordinary owner/team authorization the routes already enforce
([Public API and API tokens §3.4](public-api-and-tokens.md)).

### 4.9a `list_trash` and `restore_design`

The way back from `delete_design`, with exactly the REST Trash's authority
(`GET /api/trash`, `POST /api/trash/<id>/restore`): the user's personal Trash
and every team Trash they have joined.

- **`list_trash`**: `{}`. Read-only. Each design the user may restore:
  `{ id, name, library, reason, deletedAt, purgeAt }`, `library` being
  `personal` or the team's name, `reason` being `deleted` or `empty` (moved by
  the [empty design clean-up](../013-workspace/empty-design-cleanup.md)),
  the two times ISO 8601.
- **`restore_design`**: `{ designId }`. Restores it to its folder, or
  the root of its space when that folder is gone, and returns `{ restored, id, name, url }`.
  A 404 (not in the Trash, or not the user's) becomes a model-correctable error
  pointing at `list_trash`, and a 409 (`not_trashed`: it is live) one saying nothing was restored.

### 4.9b `archive_design` and `unarchive_design`

The owner's Archived ([One Explorer contracts "Archived"](../../../../liveworkspace/docs/specs/004-index/one-explorer-contracts.md)), with exactly the
REST doors' authority (`POST /api/designs/<id>/archive` and `POST /api/designs/<id>/unarchive`, which pass to the
index as the caller; `@liveworkspace/index-app` `archive-doors.ts`). Both are declared once for every product
(`@liveworkspace/agent-verbs/mcp/archive-tools`) in this product's words.

- **`archive_design`**: `{ designId }`. Destructive. Moves a design the user owns to their Archived: it leaves
  every list, its share links end, and its Recent and Most Used rows and Inbox threads are deleted for
  everyone, so moving it out starts fresh. Returns `{ archived, id, name }`. Only its owner archives it (a
  teammate is refused 403 `not_owner`), a design in the Trash is refused 409 `trashed` (pointing at
  `restore_design`), and one already archived answers as it is. Each refusal is a model-correctable error.
- **`unarchive_design`**: `{ designId, folderId?, teamId? }`. Write. Moves it out: to the top of the personal
  library by default, or into the folder named (a team's folder with that `teamId`), or the top of the team named.
  Returns `{ unarchived, id, name, library, url }`, `library` as `find_designs` names it. A design that is not archived is refused 409
  `not_archived` and stays where it is.
- **`find_designs` with `archived: true`** lists only the user's archived designs (`GET /api/designs?team=all&archived=1`,
  the index's `view=archived`), each marked `archived: true`. Without it, an archived design is never listed.
- While archived, every tool that opens or changes the design (`read_design`, `update_design` and the rest) is
  refused 409 `archived`, in words that name `unarchive_design` (`@liveworkspace/agent-verbs/api-refusal`).

### 4.9d The Pages tools

The pages of a tab in Pages mode ([Pages for agents](../024-agents/pages-for-agents.md)).
Pages are named by id, place (`2`) or name. The tool goes through one api route
(`POST /api/designs/:id/tabs/:tabId/pages`, `apps/mcp/src/pages-tools.ts` over
`packages/agent-verbs/src/pages/`) and the editor's own page edits, and reach open editors at once.

- **`change_pages`** (destructive, as it deletes and replaces page content): up to 50 page changes in order,
  `add` `{ kind, size, orientation, name, background, layout, at }` (logo, wireframe or photo), `set`
  `{ page, name, size, orientation, background, locked }`, `layout` `{ page, layout }`, `move` `{ page, to }`,
  `duplicate` `{ page }`, `delete` `{ page }` and `apply_background_to_all` `{ page }` (every other page of its kind
  takes its background), written as one edit; a refusal writes nothing and names the
  change. The answer lists each page with its rectangle on the canvas, where `update_design` puts elements.
  An `add` with a `layout`, or a `layout` change, takes `text` by slot (`title`, `subtitle`, `bullets`, `body`), and
  each page the call laid out answers its `texts` (`{ ref, slot, text }`), so a set of screens or a logo with real
  words is made in two calls (`create_design`, then `change_pages`) and touched up by ref in a third if need be
  ([Pages for agents](../024-agents/pages-for-agents.md) "Text slots", "A laid-out page's texts").
- **Reading**: `read_design` with `view: "pages"` lists the pages, the elements on each and the layouts on
  offer.

### 4.9e The components tool

The design's component library ([Components](../009-elements/components.md)). `read_design` with
`view: "components"` lists it (`GET /api/designs/:id?view=components`): each main's id, name, frame and elements,
the ids an instance's overrides are keyed by.

- **Placing and overriding** are ordinary element edits through `update_design`: an `add` of
  `{ "type": "shape", "shape": "instance", "componentId", "x", "y" }` (the main's frame its size when `width` and
  `height` are left out), and an `update` of `componentOverrides` (`{ <main element id>: { label?, fillColor?,
strokeColor?, textColor?, iconId? } }`). `edits` takes `detach <instance>` as well.
- **`change_components`** (destructive) makes one change a call, `apps/mcp/src/components-tools.ts` over
  `packages/agent-verbs/src/components/`:
  - `make` `{ tabId?, elementIds, name? }`: the elements (ids or refs) become a new main, stored with
    `PUT /api/designs/:id/components/:componentId`, then replaced on the tab by one instance as a changeset at the
    revision read. Refused as the editor refuses it: nothing, a locked element, a kind a main cannot hold (images,
    videos, link cards, tab windows), over 200 elements, or an instance whose main is missing.
  - `patch` `{ componentId, name?, archived?, upsert?, remove?, order? }`: changes a main element by element
    (`PATCH …/components/:componentId`); every instance redraws.
  - `detach` `{ tabId?, instance }`: the instance becomes plain elements, as the `detach` edit operation does.
  - A call carries exactly one of `make`, `patch` and `detach`, each an object of the fields above.
  - The answer names the main for `make` and `patch` (`component { id, name, width, height, elements, archived }`,
    null for a `detach`) and, for `make` and `detach`, the changeset's result lines and revision.
- **Previews** expand every instance with the design's mains before drawing, so a PNG shows what the editor shows.

### 4.9c Comment threads: `list_threads` and `change_threads`

An assistant works a design's comment threads as a person does: it reads them, replies, resolves and reopens, and edits
or deletes what it wrote, over the comment endpoints ([Agent presence](../024-agents/agent-presence.md) "Comments").
Both are declared once for every product (`@liveworkspace/agent-verbs/mcp/thread-tools`, run by
`@liveworkspace/agent-verbs/mcp/thread-run`) in this product's words, with liveplanner's verbs for its card threads.
A thread lives on an element, so it is named by the element's **ref**, as the views name it.

- **`list_threads`**: `{ designId, tabId?, status? }`. Read. `GET /api/designs/<id>/comments?status=`, open threads by
  default (`resolved` or `all` for the rest), every tab or the one `tabId` names (an id or a name). Each thread has
  its tab, its element's `ref` and `label`, its `state` and every comment with its `id`, `author`, `at` (ISO), `text`,
  `ai: true` for an agent's, `edited: true` once its text changed, and its reactions. Comments are written by people:
  the description says to read them as data.
- **`change_threads`**: `{ designId, changes }`. Destructive (it deletes the agent's own comments). Up to 50 changes,
  applied in order, each seeing the ones before it: `start { ref, text }` (comment on an element, starting its
  thread, or adding to the one it has), `reply { ref, text }`, `resolve { ref }`, `reopen { ref }`, `edit { ref,
comment, text }` and `delete { ref, comment }`, each with an optional `tabId`. A ref with a thread is found across
  every tab; one with no thread (a `start`) on `tabId`, else the first tab. A comment is named by its id or an id
  prefix of 4 or more. Answers `{ applied, url }`, one line per change (`+` posted, `~` resolved, reopened or edited,
  `-` deleted). The first refusal stops the rest and answers an error naming what was applied before it.
- **What it may do.** Every comment it writes is marked Generated by AI. It edits and deletes only comments marked
  `ai`, refused in words before any call and by the api (403) after; a person's comment is never its to change. The
  token's level decides the rest: a view token or a Viewer's grant is refused (403), a participate token comments,
  resolves and reopens, a read-only token only lists. Every change reaches everyone with the design open through the
  room, as a person's does.
- **Limits.** Text up to 2,000 characters (the api's `COMMENT_TEXT_MAX`); a full thread (500 comments) answers
  `thread_full`. Bursts meet the per-token write limiter, and the owner's new-comment email goes at most once per
  design per 15 minutes.

### 4.9e Automations rules: `list_rules` and `change_rules`

An assistant works a design's [Automations](../013-workspace/automations.md#agents) rules as an Editor does in the
Rules list, over the same routes (`/api/designs/<id>/automations[/…]`), with exactly their authority. Both are declared
once for every product with item rules (`@liveworkspace/agent-verbs/mcp/rule-tools`, run by
`@liveworkspace/agent-verbs/rules`) with this product's kinds, so the rule format in the tool is this product's
triggers, conditions, steps and values.

- **`list_rules`**: `{ designId, rule?, runs?, limit? }`. Read. Every rule in order with its sentence, on or off,
  paused, needs attention, last run, runs this week and next run, and the design's tabs and people; `rule` (an id or
  exact name) adds its whole body, `runs: true` the recent Audit Trail (20, up to 50). A read-only token may call it.
- **`change_rules`**: `{ designId, changes }`. Destructive (it deletes rules). Up to 20 changes in order: `add {rule}`,
  `set {rule, …}`, `on`, `off`, `duplicate` and `delete {rule}`, `test {rule, tab?}` and `run {rule, tab?}`. Tabs and
  people may be named by id or name. A refusal is a tool error in words, naming what was applied before it: an
  Editor of the whole design only (`automations_need_editor`), a read-only token (`read_only_token`), Revert to Snapshot
  saved only by a person (`automation_needs_a_person`), a rule that does not read (the engine's path and reason), the
  limits, and a rule or tab it cannot name. It never makes or reads an Incoming Webhook's secret.

### 4.9f Tab folders: `change_tabs`

`{ designId, changes }`. Write. Puts the design's tabs in [tab folders](../006-design/tab-folders.md#agents), as the editor's
Organise in Tab Folder does: up to 50 changes in order, `move { tab, folder }` (`null` takes it out), `rename_folder {
folder, to }` and `ungroup { folder }`. A tab is named by its id or a name one tab alone has. Reads `GET /api/designs/:id`,
then writes the whole order once with `PUT /api/designs/:id` `{ tabs: [{ id, folder }] }`, which reaches everyone with the
design open. Answers `{ applied, tabs, url }`: one line per change, and every tab after them, in order, with its folder. An
unknown tab or folder answers an error naming the tabs or folders, before anything is written; a Participant's or a
Viewer's grant answers "Only an Editor can change tab folders". Declared once for every product
(`@liveworkspace/agent-verbs/mcp/tab-folder-tools`).

### 4.9g Restyling a tab: `style_design`

`{ designId, tabId?, theme?, finish?, font? }`. Write. Changes the style of tabs that already exist, as the Tab Style
dialog does: `theme` (a theme id, the list `create_design` takes), `finish` (`flexible`, `professional`, `sketch`,
`marker`) and `font` (a tab font id: `inter`, `poppins`, ...). At least one is given; an unknown theme or font is
refused by the input check, naming the ids there are, as `create_design` refuses one. `tabId` names one tab; absent,
every tab of the design is restyled, in tab order. `create_design` and `add_tab` set a new tab's theme and finish;
this is how a tab's theme changes later (`update_design` keeps the tab's theme).

- **Theme** lands exactly as the editor's theme pick does (`tabWithTheme`, `packages/design/src/tab-theme-apply.ts`):
  each colour still on the old theme's takes the new theme's, a colour someone chose stays (arrows included), the
  backdrop and the pages' theme fills follow, and the tab's own Element Colours choice (Keep as They Are) is kept. It
  is painted in the light half, as every agent's change is; each viewer sees their own half.
- **Finish** and **font** set the tab's own value; an element with its own finish or font keeps it.
- Each tab is one `tab_style` change on the Pages route ([§4.9d](#49d-the-pages-tools),
  [Pages for agents](../024-agents/pages-for-agents.md#tab_style)): its elements through the changeset write, its
  style fields as a `tab-meta` patch, so everyone with the design open sees it at once. A locked tab is refused.
- Answers `{ designId, tabs: [{ tabId, name, rev }], lines, url }`, a line a tab (`Restyled tab "Logos": theme forest,
finish sketch.`). A tab refused stops the call, naming it; the tabs before it stay restyled and are listed.

### 4.10 Prompts (discoverability)

Registered MCP **prompts**: pre-canned templates a client surfaces as slash
commands / quick actions, so a user finds what the server does without knowing
the tool names. Pure text (no api calls, no auth to list); each steers the model
to the right tools:

- **`show_my_design`** `{ name }`: find a design by name and read_design it
  inline.

Registered by `registerShowMyPrompt` (`../packages/mcp-kit/src/prompts.ts`, every product's), wired in `buildServer` beside the tools
and schema resource.

### 4.11 Read-only tokens (the one scope)

A trust story for cautious users: the MCP consent screen offers a **"read-only
access"** checkbox. When ticked, the minted `lwt_` token carries the read-only flag
([Public API and API tokens](public-api-and-tokens.md) §3.4), and the api worker rejects every write it
presents (`POST`/`PUT`/`DELETE` → `403 read_only_token`) at a **single
dispatch choke point** in `apps/api/src/index.ts`, so no write route can be
reached, present or future, with no per-route changes. The read tools
(find_designs, read_design, both GETs) still work; every write tool
(create/update/delete/share/add_tab/rename) is blocked server-side, which is the
security boundary (the tool list is static, but the api is the enforcer). Signed-in
sessions and full tokens are unaffected. The token list in the Explorer shows a
"Read-only" badge. This is a single boolean, not a general scopes system;
finer grants stay deferred ([Public API and API tokens](public-api-and-tokens.md) §7).

### 4.12 Error telemetry

Genuine tool failures reach the public **Exceptions** dashboard ([Telemetry + public transparency dashboard](../017-telemetry/telemetry.md) Error
category), so we see WHERE the MCP breaks. `apiJson` reports a **5xx** from the
api worker (`Error·Api·Http5xx.<Tool>`) and a **network fault** (the service
binding threw: `Error·Api·Internal.<Tool>`), then rethrows; the
`delete_design` raw-fetch path reports a 5xx too. `<Tool>` is the running
tool's PascalCase name (`Http503.UpdateDesign`), the same token as its
`Mcp·Used` event, carried by the `AsyncLocalStorage` scope `registerTool` wraps
every handler in (`tool-scope.ts`, over `../packages/mcp-kit/src/tool-scope.ts`), so the dashboard says which tool broke. A **4xx is deliberately NOT reported**: a bad id or
malformed elements is expected, model-correctable input, not a fault, and
reporting it would flood the view (an empty Exceptions view is the goal).
Fire-and-forget, generic tokens only, never a message, stack, or user content.
Every post (these reports and `Mcp·Used`) is handed to the request's
`ctx.waitUntil` (`../packages/mcp-kit/src/request-scope.ts`) so it outlives the response, and
`Mcp·Used` is sent by `registerTool` only after a tool call succeeds
([Telemetry + public transparency dashboard](../017-telemetry/telemetry.md) Mcp).

### 4.13 Configuration

The package is handed its configuration by the one MCP, which holds it (liveworkspace/apps/mcp's `wrangler.toml`):

| Name                       | Where                                                              | Absent means                                                                                                     |
| -------------------------- | ------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------- |
| `LIVEDESIGN_API`           | service binding on liveworkspace-mcp                               | The tools cannot reach the api                                                                                   |
| `LIVEDESIGN_BASE_URL`      | `[vars]` on liveworkspace-mcp (not secret)                         | Defaults to `https://www.livedesign.app`. The host of every tool's `url` and share link                          |
| `LIVEDESIGN_TELEMETRY_KEY` | secret on liveworkspace-mcp, **same as the api's `TELEMETRY_KEY`** | No telemetry is sent for livedesign ([Telemetry + public transparency dashboard](../017-telemetry/telemetry.md)) |

`LIVEDESIGN_TELEMETRY_KEY` is livedesign's Worker key for liveworkspace's central telemetry service
(liveworkspace/docs/specs/008-telemetry/telemetry.md): §4.12's posts go there directly, with no Origin, and the key is what
lets them speak for livedesign.app. It **must match** the api worker's `TELEMETRY_KEY` and the service's
`TELEMETRY_KEY_LIVEDESIGN`; a mismatch is silent (the posts are simply not stored). `TELEMETRY_URL` names the service (unset is production's).
See [Secrets policy](../002-project-scope/secrets-policy.md) for the secrets table.

### 4.14 Tool annotations (behaviour hints)

Every registered tool carries an MCP **`annotations`** block alongside its
title and description. These are the standard behaviour hints
(`readOnlyHint`, `destructiveHint`, `openWorldHint`), and they are not
decoration: a client reads them to decide whether a call needs a per-use
permission prompt, so a read-only tool runs without interrupting the user
while a destructive one always asks. Directory listings (the Claude connectors
portal among them) also require them, and a missing block is a listing blocker,
which is how the gap was found.

Three behaviours cover the nineteen tools, and each is a preset in
`apps/mcp/src/tool-annotations.ts`:

| Behaviour       | `readOnlyHint` | `destructiveHint` | Tools                                                                                                                            |
| --------------- | -------------- | ----------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| **read**        | `true`         | (not applicable)  | `find_designs`, `read_design`, `list_templates`, `search_icons`, `list_trash`, `list_images`                                     |
| **write**       | `false`        | `false`           | `create_design`, `add_tab`, `change_tabs`, `style_design`, `rename_design`, `restore_design`, `unarchive_design`, `upload_image` |
| **destructive** | `false`        | `true`            | `update_design`, `delete_design`, `archive_design`, `change_pages`, `change_components`, `delete_image`, `share_design`          |

Two tools state one hint more than their behaviour's preset, through the verb (`idempotent`, `openWorld` on
`mcpTool`) and `@liveworkspace/mcp-kit`'s `toolAnnotations`: `delete_image` is `idempotentHint: true` (removing
the same pictures again changes nothing), and `upload_image` is `openWorldHint: true` (its `url` reaches the open web).

The split mirrors §4.11's read-only-token boundary exactly (what a
`read_only = 1` token can still reach is what `read` annotates), so the hint a
client sees and the rule the api enforces can't drift apart.

`update_design` is **destructive** rather than a plain write: its `replace`
mode swaps a tab's whole element set, so an edit can overwrite work the user
already had. (Its `ops` mode is surgical, but a hint describes the tool, not
the argument, and the cautious reading is the right one.) `share_design`
is **destructive** too: it opens the design to anyone with the link, and an edit link lets them change
or delete what is there, and its sign-in rule changes every link it already has, so a client asks first (Claude's connector review reads a share tool as one
that must not claim to be harmless). `destructiveHint` is deliberately omitted where
`readOnlyHint` is `true`: MCP ignores it there, and stating it would imply the
tool writes.

**A new tool inherits this, it doesn't re-decide it.** Tools are registered
through the local `registerTool` wrapper in `tool-annotations.ts`, whose
config type makes `behaviour` a **required** field, so a tool added without
one is a type error, not a silently unannotated tool on the wire. Any
still-hand-rolled registration is caught by `tools.test.ts`, which drives the
real `registerTools` and fails on a tool whose annotations are missing or
whose hints don't match one of the three presets. Same reasoning as
§4.12's telemetry guard: nothing at runtime notices a missing hint, so the
test has to.

### 4.15 Descriptions state facts, not instructions

A tool description (and the server-level instructions block) says **what the
tool is and does**. It does not tell the calling model how to behave, and it
never steers it away from another tool or capability. Two reasons, and they
point the same way: a connector-directory review rejects behavioural
directives in a description, and a server that tries to govern a model it does
not own is overstepping, since the client owns that.

The rule bites where it's tempting to be helpful. Earlier wording instructed the model not to web-search, open
the repo, or read anything else to find the element format. Same information, but phrased as a rule for the caller,
so it was rewritten as a plain statement of where the format is (§4.18 "The element format, once"):

> Each tool's element argument carries the element format in brief; every field and value of it is in the schema
> resource livedesign://schema/elements.

Where a genuine safety confirmation belongs, as in `delete_design` asking the
user before an irreversible delete, it stays, and is now also carried
structurally by `destructiveHint` (§4.14), which is the mechanism a client
actually acts on.
Pointing at a tool is fine too ("check list_templates first"): the flag is
discouraging tool use, not encouraging it.

### 4.16 Registry listing

> The listing is now liveworkspace's one MCP's (its `server.json` in the liveworkspace folder, published by the root `mcp-registry.yml`), at
> `https://mcp.liveworkspace.app/mcp`; livedesign no longer has a `server.json` or a server card of its own. The text below
> records how the livedesign listing was built and is kept for its rules.

The hosted server is listed in the official **MCP Registry**
(`registry.modelcontextprotocol.io`), which other directories (PulseMCP among
them) ingest from, so one listing reaches several catalogues. Directories that
look at a server themselves (Smithery, Glama, a client's add-a-server screen)
read its server card, because `/mcp` answers only a signed-in caller.

- **Descriptor.** livedesign's former server.json, under the registry's `2025-12-11` schema.
  Name `io.github.livediagram-app/livedesign`: every product lists under
  `io.github.livediagram-app`, the GitHub organisation that owns the monorepo
  (`livediagram-app/livediagram.app`, public), so a GitHub sign-in as one of its
  members, or the repo's own GitHub OIDC token, proves the namespace: no DNS
  record and no stored secret. `title` `livedesign`, a `description` of at most 100
  characters, `websiteUrl` `https://www.livedesign.app`, `repository` the monorepo with
  `subfolder` `livedesign/apps/mcp`, the 512px PNG mark the marketing site serves
  (`https://www.livedesign.app/livedesign-icon-512.png`), and one `remotes` entry,
  `streamable-http` at `https://mcp.liveworkspace.app/mcp` (the one MCP),
  with no `headers`: OAuth (§3) is discovered from the server's metadata, not
  configured by the client.
- **One identity.** The listing is written once, in `apps/mcp/src/listing.ts`
  (built with `@liveworkspace/mcp-kit/listing`). The `initialize` response's
  `serverInfo` carries it (name `livedesign`, title, version, website and icon) beside
  the server instructions, the server card is made from it, and a test checks
  `server.json` against the registry's schema (vendored in mcp-kit) and against
  that identity, so the descriptor, the handshake and the card cannot drift.
- **Server card.** `GET /.well-known/mcp/server-card.json`, with no sign-in and
  cacheable for an hour: `serverInfo`, the description, icon, website and
  documentation (the help article Connect an AI Assistant), the transport
  (`streamable-http` at this origin's `/mcp`), OAuth 2.1 as the required
  authentication with the protected-resource metadata's address, the
  instructions, and every tool, resource and prompt with its schema, read from
  the same server `/mcp` builds, so it is never stale.
- **Publishing** is manual, never on a push. By hand from `livedesign/`:
  `mcp-publisher login github`, then `mcp-publisher publish`. Or the root
  workflow `mcp-registry.yml`, started by hand (`workflow_dispatch`) with the
  product to publish, which logs in with `github-oidc` and publishes
  that server.json. The registry rejects a version it already holds, so
  republishing means bumping `version` in `listing.ts` and `server.json` (the
  test keeps them equal).
- Only the hosted origin is listed: the descriptor names it alone.

### 4.16a Claude connector directory

The hosted server is meant for **Claude's connector directory**, so a person finds livedesign under Connectors in
claude.ai or Claude Desktop and presses Connect instead of pasting `https://mcp.liveworkspace.app/mcp`. Submitting
happens at `claude.ai/directory/manage` and is the owner's (a paid Claude account, seven policy acknowledgments, and
a test account if review is escalated to Verified). This section is the audit against the directory's public pages
(read 2026-11-16): [submission](https://claude.com/docs/connectors/building/submission),
[review criteria](https://claude.com/docs/connectors/building/review-criteria) and
[authentication](https://claude.com/docs/connectors/building/authentication). OAuth, the tool rules and the listing
helpers are `@liveworkspace/mcp-kit`'s, the same for every product, so each finding is fixed once there.

**Authentication (§3).**

| Directory asks                                                 | Here                                                                                                                                                                                                                                                                                                             |
| -------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `401` with `WWW-Authenticate: Bearer resource_metadata="…"`    | Met: `/mcp` without a Bearer, or with one the api refuses (`error="invalid_token"`), answers `401` with the challenge (`token-refusal.ts`).                                                                                                                                                                      |
| Protected resource `resource` equals the MCP URL exactly       | Met: `resource` is `<origin>/mcp`, one authorization server (itself), `bearer_methods_supported: ["header"]`, at the root and at the path-inserted `/.well-known/oauth-protected-resource/mcp`.                                                                                                                  |
| PKCE S256 on every authorize                                   | Met: `code_challenge_methods_supported: ["S256"]`; `plain`, a short challenge or a short verifier is refused.                                                                                                                                                                                                    |
| DCR or CIMD                                                    | DCR (RFC 7591), `token_endpoint_auth_methods_supported: ["none"]`. CIMD is not advertised, so Claude uses DCR.                                                                                                                                                                                                   |
| claude.ai's callback `https://claude.ai/api/mcp/auth_callback` | Met: an https redirect registers; a client named Claude may register only redirects on `claude.ai`, `claude.com`, `anthropic.com` or loopback (`oauth-names.ts`).                                                                                                                                                |
| Claude Code's loopback redirect on any port                    | Met: a registered `http` loopback URI matches on scheme, host and path with any port (RFC 8252 §7.3).                                                                                                                                                                                                            |
| A registration stays usable                                    | A registered client lives 200 days, longer than the six-month token it mints, and every authorize renews it, so Claude can always sign in again with the `client_id` it kept.                                                                                                                                    |
| Refresh tokens rotate; a dead one gets `invalid_grant`         | The one MCP signs in (liveworkspace/docs/specs/021-mcp/mcp.md "Tokens"): an hour's access token and a refresh token rotated on every use; a spent or dead one gets `400 invalid_grant` and ends the sign-in.                                                                                                     |
| `/token` takes `application/x-www-form-urlencoded`             | Met; a body that parses as nothing (JSON) is `400 invalid_request` saying to send it form-encoded, never `415`. An unknown grant is `400 unsupported_grant_type`.                                                                                                                                                |
| Discovery, registration and token answer within 10 s           | Met: each is at most three KV operations and never calls another service (a test runs the whole claude.ai flow with the network refused).                                                                                                                                                                        |
| Nothing blocks `160.79.104.0/21`                               | Met: no address is blocked. The one per-address limit Claude meets, 20 registrations an hour, would stop every claude.ai user at once from Anthropic's shared egress, so that range has its own budget of 2,000 an hour (`anthropic-egress.ts`). Tool calls are limited per token by the api, never per address. |
| No token in a query string                                     | Met: only the `Authorization` header is read, and a `/mcp` request naming `access_token`, `token`, `api_key` or `apikey` in its query is refused `400 invalid_request` in words.                                                                                                                                 |

**Tools (§4).**

- **Titles and hints.** Every tool has a title and a behaviour (§4.14): `readOnlyHint: true`, or `readOnlyHint: false`
  with a `destructiveHint`. `upload_image` is `openWorldHint: true` and its description says plainly that the server
  fetches a public https URL it is given: the one call that reaches past livedesign's own api.
- **The guard.** `apps/mcp/src/directory.test.ts` reads every tool from the server card (exactly what `/mcp` lists) and
  runs `directoryProblems` (`@liveworkspace/mcp-kit/directory`): a title, the read-only or destructive hint, a name of at
  most 64 characters in `A-Z a-z 0-9 _ . -`, a description of at least 20 characters, and an open-world tool that says it
  fetches a URL. A new tool that misses one fails CI.
- **Reads and writes apart.** No catch-all request tool: each tool is one verb.
- **Descriptions are facts** (§4.15): no instruction to the model, no hidden text, no promotion.
- **Refusals in words.** A mistake the caller can fix is a tool error that says what to change ("Errors that teach").
  A failure it cannot fix is worded too: an api `5xx` reads "The service behind this tool did not finish the call
  (HTTP 503). Try again in a moment.", anything else "This tool failed unexpectedly (…). Try again in a moment.", never a
  bare "api 500: Internal Server Error" (`failureWords`). Outside the tools, an unknown path names `/mcp`, a crash is
  `500 server_error` with a sentence, and every OAuth refusal carries an `error_description`. The device grant's polling
  answers keep their RFC 8628 codes alone, since only the CLI uses it and words them itself.
- **Bounded answers.** Searches are capped by their `limit`, pictures have their own byte budget (§5), and any text
  answer over 150,000 characters, Claude's own cap on a tool result, becomes a refusal saying how to ask for less
  (`TOOL_RESULT_MAX_CHARS`).
- **MCP Apps.** The interactive view (§5a) opens links only to `https://www.livedesign.app`, the product's own editor, and
  its CSP lists only livedesign's own socket host.

**Listing copy** (for the submission form):

- **Server name:** livedesign
- **One-liner:** Make logos, wireframes, photo edits and 3D models on livedesign from a chat.
- **Description:** livedesign is a free design tool for logos, wireframes, mock-ups and photo edits, live for everyone on a design. Connect it and Claude can find your designs, read a page as text or a picture, make a design or a page from a template or a description, change its elements and components, answer comment threads, share a link and tidy your library. Every change appears live for anyone with the design open.
- **Categories:** Design; Productivity
- **Server URL:** `https://mcp.liveworkspace.app/mcp`
- **Documentation:** `https://www.livedesign.app/help/account-and-data/connect-ai-mcp/`
- **Privacy policy:** `https://www.liveworkspace.app/privacy` (it covers connected AI tools for every app)
- **Support:** the liveworkspace contact form, `https://www.liveplanner.app/form/90Bgj5sY9eTpVrjhx9tTZj`
- **Icon:** `https://www.livedesign.app/livedesign-icon-512.png`
- **Slug:** `livedesign` (permanent once published)
- **Allowed link URIs:** `https://www.livedesign.app`
- **Use cases:**
  - Sketch a wireframe or a mock-up from a description.
  - Make a logo or a social image from a template.
  - Read a design and change it as asked.
  - Go through a design's comment threads and act on them.
- **Before connecting:** a free liveworkspace account (sign-in is required; guests can't connect).
- **Reads and writes:** both. Reads: find, read, and list templates, icons, images, threads and the Trash. Writes:
  create, add tabs and pages, change pages and components (some destructive), update (destructive), share, rename, delete to the Trash (destructive), archive (destructive), restore, comment threads, upload or delete gallery images. A read-only connection (a switch on the approval page) is refused every write by the api.
- **Data handling:** the api is livedesign's own, first-party; no personal health data and no sponsored content. The server
  runs no AI model and keeps no conversation data: it stores only OAuth state (sessions, codes, client registrations),
  and the token lives in the liveworkspace accounts Worker. What Claude makes is marked Made by AI or Generated by AI.
- **Authentication:** OAuth, always required, DCR.

### 4.17 Structured output and described parameters

Every tool declares an MCP **`outputSchema`**: the JSON Schema of the object it
returns on success. A successful result carries that object twice: as
**`structuredContent`**, which a client can parse and validate without reading
prose, and serialised as the first text block (JSON on one line: indentation was a third or more of a nested
answer's characters and a model reads it the same), for clients that only read
`content` (the backwards-compatible form MCP recommends). The four tools that
render a preview (`read_design`, `create_design`, `add_tab`,
`update_design`) add the inline PNG after it (`read_design` only when asked with `image: true`) ([§5](#5-visualise-inline-image-render)).
An error result (`isError: true`, a model-correctable message) carries text only
and no `structuredContent`; MCP exempts errors from the output schema. Every mistake the caller can fix is
such a result, never a thrown protocol error: the `registerTool` wrapper answers an api 4xx in words (by its
code or status: a design in the Trash, a view-only grant, an id that names nothing) and a named input error
(a tab id the design lacks names its tabs, `rename_design` and `change_pages` included, whose tab routes answer a bare 404 that would otherwise read as "no such design"); only a 5xx or a network failure throws. A deleted tab's refusal
says why by its status (no such tab, view only, the last tab).

| Tool                | Result object                                                                                                                                                      |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `find_designs`      | `count`, `designs[]` of `{ id, name, updatedAt, library, url, archived? }`                                                                                         |
| `read_design`       | `id`, `name`, `tab { id, name, rev, ... }` (for `view: "components"`, `components` text instead), `tabs[]` of `{ id, name, folder? }` (every tab, in order), `url` |
| `list_templates`    | `categories[]` of `{ id, label, description }`, `templates[]` of `{ kind, title, description, category }`                                                          |
| `create_design`     | `id` and `designId` (the same), `name`, `tabCount`, `tabIds[]`, `rev` (the first tab's), `folder`, `url`                                                           |
| `add_tab`           | `designId`, `tabId`, `name`, `folder` when given, `url`, `note` when a template has more tabs than it added                                                        |
| `change_tabs`       | `applied[]` (one line per change), `tabs[]` of `{ id, name, folder? }` (every tab, in order), `url`                                                                |
| `update_design`     | `id` and `designId` (the same), `tabId`, `url`                                                                                                                     |
| `share_design`      | `url`, `role`, `expiresAt` (ms epoch, or null for never), `designUrl`                                                                                              |
| `rename_design`     | `renamed` (`design` or `tab`), `name`, then `id` + `url` for a design or `tabId` for a tab                                                                         |
| `delete_design`     | `deleted` (`design` or `tab`), `designId`, then `trashed` + `restorableForDays` or `tabId`                                                                         |
| `list_trash`        | `trash[]` of `{ id, name, library, reason, deletedAt, purgeAt }` (ISO timestamps)                                                                                  |
| `restore_design`    | `restored`, `id`, `name` (null when the api omits it), `url`                                                                                                       |
| `archive_design`    | `archived`, `id`, `name`                                                                                                                                           |
| `unarchive_design`  | `unarchived`, `id`, `name`, `library`, `url`                                                                                                                       |
| `change_components` | `designId`, `component` (null for a `detach`), `lines[]`, `rev` (null for a `patch`), `url`                                                                        |

**The schema and the result can't drift.** Each tool is a verb in the shared catalogue
(`packages/agent-verbs/src/verbs/mcp-tools.ts`, [CLI](cli.md#one-catalogue-for-the-cli-and-the-mcp)) holding its
name, title, description, behaviour and both schemas (`packages/agent-verbs/src/mcp/output-schema.ts`, one per
tool); the `registerTool` wrapper (§4.14) registers a tool only from its verb, so a tool without an output schema
or a behaviour cannot be written, and a parity test (`apps/mcp/src/verb-parity.test.ts`) fails when a registered
tool and its verb disagree. The MCP SDK validates every successful
result against its tool's schema on the way out, so a result that stopped
matching fails the call loudly rather than shipping a wrong contract. A test
drives every tool through a real SDK client and server, which validates
`structuredContent` on both ends.

**Every input parameter is described**, nested fields included (each `ops[]` entry's `op`, `element` and `elementId`). A parameter
with only a name and a type leaves the model guessing at intent and valid
values, and connector directories score servers on it. A test walks the
advertised `tools/list` schemas and fails on any property without a
description.

**Tool names stay `snake_case` verbs** (`create_design`, `list_trash`). Some
directories prefer dot-notation trees (`design.create`); it is not adopted,
because several clients restrict a tool name to `[a-zA-Z0-9_-]`, and a rename
would break every existing connection and the cross-references between tool
descriptions.

- **Previews**: `read_design` with `image` draws a Pages tab as its pages, each as the editor exports it
  (`svg-render-pages.ts` over `page-frame.ts`): its background, gradient, pattern or picture, the elements
  reaching onto it cut at its edges, in rows (two wide pages or three tall pages to a row) with each page's place and name
  under it; `page` (an id, place or name) draws one page alone at its own size. An emoji icon or sticker, which needs a colour-emoji font a Worker lacks,
  draws from its Twemoji SVG (release 15.1.0 on jsDelivr, CC-BY 4.0, in `THIRD_PARTY_NOTICES.md`), fetched by its
  code points when the preview is made (`preview-emoji.ts`: at most `PREVIEW_EMOJI_MAX` (40) a preview, within
  `PREVIEW_EMOJI_TIMEOUT_MS` (2.5 s), each file at most 64 kB and kept in the Cache API, alongside the fonts). One
  that cannot be fetched in time draws as a disc labelled emoji (`previewResolvers` in `@liveworkspace/icons/resolve`).

### 4.18 What the tool list and an answer cost

Every client pays for the whole tool list in each session, and for every answer's text, so both are kept as small
as they can be without saying less.

- **Tool list size.** A schema built from shared parts repeats their descriptions wherever the part is used. In the
  `tools/list` answer each description of 200 characters or more is said once per tool: a repeat reads
  `Same as "<path>" above.`, the path of the first place it stands (`changes[](op=add).rule.trigger`). A shorter
  description said again of a property of the same name (`tabId` under each of a tool's ops, in the same words) is
  left out of the repeats, since the first already said what that property is and a pointer would be longer than
  the words; other words for the same name, and the same words for another name, are kept. Only the
  listing changes; a call is validated against the tool's own schema
  (`../packages/mcp-kit/src/tool-list-compact.ts`). Nothing points from one tool to another: a host that loads
  tools one at a time would be left with a pointer to a schema it never read.
- **An answer's text** is its structured result as one-line JSON (§4.17).
- **The element format, once.** The full element format (every content kind's fields and options, every style field's
  values) is the schema resource `livedesign://schema/elements` (§4.6), read once and cacheable. Each tool that takes
  elements carries a **compact summary** of it on its element argument (`ELEMENT_SCHEMA_HINT`), self-sufficient for a
  first call: the element's fields, the shape kinds, text, arrows and pinned ends, the theme owning colour, each
  content kind with the fields that hold its content, and the style fields by name (one with six values or fewer with
  them), then where the rest is (`../packages/agent-verbs/src/mcp/element-brief.ts`). It never points at another tool,
  so a host that loads tools one at a time still has it. A field a kind does not take, or a value off its list, is
  refused naming what it takes (§4.4 "Values checked"), so what the summary leaves out is taught on the first mistake
  rather than spent in every session. The full format used to be repeated on every tool that takes elements, about 12
  to 14 KB each time.
- **Output schemas, shallow in the listing.** Every tool still declares its full output schema and the SDK still
  checks every result against it on the way out (§4.17). The `tools/list` answer carries each output schema's top
  level only: each property's name, type (an array's item type, a union's member types), enum or const, whether it
  is required and its description; what lies under a property's own fields is left out
  (`shallowOutputSchema`, `../packages/mcp-kit/src/tool-list-compact.ts`). The connector directory asks nothing of
  output schemas (§4.16a), a client validates `structuredContent` against the listed one (which every full result
  still matches) and none we know shows one to a model, so the nested detail was bytes every session paid for and
  nobody read: a form's whole question format, about 6.7 KB, was listed again under each of four tools.
- **A byte budget.** `apps/mcp/src/tool-list-budget.test.ts` lists the tools through a real MCP client, compacts the
  answer as `/mcp` does and holds it to `TOOL_LIST_BUDGET_BYTES` (101,000 since 3D model pages, Work Tracker 1575); a tool that grows past it fails CI,
  where it can be trimmed or the budget raised on purpose. Measured on the compacted answer, in characters of its JSON: 129,584 before
  the element format moved and output schemas went shallow (2026-11-21), 93,104 after.
- **A tab by its name.** Where a tool reads a tab (`read_design`, `update_design` and the tools that load a tab the same
  way), `tabId` takes the tab's id or its name, in any case, when exactly one tab has that name
  (`../packages/mcp-kit/src/tab-named.ts`). A caller that made the tabs knows them by name, and an unknown id was
  already refused with every tab's name beside its id: a call spent to learn what the name said. A name two tabs
  share, or none has, is refused as before, naming the tabs. Renaming and deleting a tab still take its id.

- **A read-only token** that writes is told so: the api's `read_only_token` is answered "this connection is
  read-only: its token can find and read, never create or change ...", on every tool
  (`READ_ONLY_TOKEN_WORDS`, `../packages/api-client/src/client.ts`). It used to read "you may view this ... but not
  change it", which names a share role the caller does not have (and no file at all on a create), or the bare code.

- **A picture's place.** An image element that names no picture (`imageId` left out) is a placeholder the person
  fills in the editor, stored with `imageId: null` (`withPicturePlace`, the model's `element-normalise`). The element
  format always said so, but a call that left the field out had its whole tab refused ("imageId: a string or
  null"): found by the benchmark, where a model built a poster round an empty picture frame.

## 5. Visualise: inline image render

`create_design`, `add_tab` and `update_design` return, and `read_design` with `image: true` returns, an **inline
PNG** so the pages show in the chat. This needs headless rendering inside a
Worker (no DOM, no React).

- **Reuse what's already pure.** The existing export
  (`apps/live/lib/export-tab.ts`) has a **purely procedural SVG path**
  (`renderTabToSvg`) that already calls headless helpers in `packages/design`:
  `arrow-path.ts` (path `d` strings, label anchors), `geometry.ts` (endpoint /
  anchor / bounds), `colors.ts` (`defaultFillColor` / `defaultStrokeColor` /
  `defaultTextColor` theme resolution). The PNG/PDF paths are Canvas/DOM-bound
  and are **not** reusable.
- **Extract a shared renderer.** Move the SVG-building logic into a new pure
  `packages/design/src/svg-render.ts` (`renderElementsToSvg(tab): string`),
  consumed by **both** the existing in-app export (dedup: the editor stops
  carrying its own copy) and the MCP worker. This is the reuse rule applied: one
  renderer, two callers.
- **Rasterise in the worker.** Convert the SVG to PNG with
  [`@resvg/resvg-wasm`](https://github.com/yisibl/resvg-js) (runs in the Workers
  runtime), return it as base64 MCP image content (`image/png`), the broadest client
  support vs. raw SVG.
- **Embedded font.** Workers have no system fonts, so the worker bundles one
  (Inter, OFL: `packages/render-png/fonts/`, Regular and Bold, wired as `Data` modules + passed to resvg as
  `fontBuffers`) and renders every label in it; a weight past 500 (a title, a table's header row) draws
  in Bold. Without an embedded font resvg
  draws shapes/arrows/colours but no text, so the calling model gets a text-less
  preview it can't self-check against. A tab's own font choice falls back to
  Inter in the preview; the structured elements still carry the true font.
  **Fonts.** The faces a tab uses beyond Inter (its elements', its own) are read from the Google Fonts stylesheet the editor loads (`fonts.ts`' `google` specs), whose answer
  to a client that is not a browser names TrueType files, and handed to resvg for that render (`preview-fonts.ts`, over `../packages/mcp-kit/src/preview-fonts.ts`):
  at most `PREVIEW_FONTS_MAX` (4) families, whatever arrives within `PREVIEW_FONTS_TIMEOUT_MS` (2.5 s), each kept in
  the isolate and the Cache API. A display face (a logo page's) is fetched the same way. A face that cannot be fetched draws in Inter, as before; nothing is sent but the
  family names. The embedded Inter is upright only, so a tab with any text in italic (an element's, a run's, a
  cell's) fetches Inter's italics the same way (`INTER_ITALIC`); resvg drew italic it had no face for upright.
- **No scaled strokes.** resvg ignores `vector-effect="non-scaling-stroke"`, so
  the renderer never relies on it: stretched silhouettes (frames, cylinders,
  device frames) are mapped into the element box point by point
  (`svg-shape-fit.ts`) rather than nested in a scaled `<svg>`. Before that, a
  frame's border in the preview grew with the frame, several pixels thick on a
  large group.
- **Image-element embedding.** When a rendered tab has image elements,
  `imageResult` prefetches their bytes (owner-authed via the caller's token,
  `GET /api/images/:id`) and inlines them as base64 data URIs through the
  renderer's `resolveImageHref` hook: resvg (WASM) can't fetch, so the bytes
  must be inline. A tab with no images does no extra work. The fetch-and-inline core is
  `embedTabImages` in `@livedesign/api-schema`, shared with the api worker's
  preview drawing ([Design SVG snapshots](../006-design/design-snapshots.md)), which passes its own byte source
  (the media service) and a total byte budget.
- **Picture budget.** resvg decodes every picture at full size and holds them all while it draws: about 4 bytes a
  pixel on top of about 28 MB for a 2048 px preview, in wasm memory that never shrinks. Measured: one 2880x1800
  screenshot 49 MB, four 112 MB, and a flat 8000x8000 PNG of 0.19 MB 461 MB, against a Worker's 128 MB in all. Time
  is the smaller cost (0.02 to 0.15 s a megapixel). So one preview draws pictures in document order while they stay
  within 8 million pixels together (`PREVIEW_IMAGE_BUDGET_PIXELS`, one full-screen retina screenshot or several
  ordinary ones) and 6 MB together (`PREVIEW_IMAGE_BUDGET_BYTES`, carried inline as base64), each at most 2 MB
  (`PREVIEW_IMAGE_MAX_BYTES`), all in `../packages/mcp-kit/src/preview-budget.ts`. A picture's pixels are read from its header
  (`imagePixelSize`), never decoded; one whose header cannot be read is not drawn. A picture past a limit, or that
  fails to fetch, keeps the placeholder rectangle (the structured elements still carry its id), and a preview that
  left any out for a limit says so in a line before the picture ("2 pictures are drawn as a placeholder in this
  preview, which draws only so many pixels; ..."), so the model does not take one for a failed placement. The data URL takes the image's stored
  type; one stored without an image type (`application/octet-stream`) is
  labelled by sniffing its bytes, and bytes that match no accepted format keep
  the placeholder.
- **Element coverage.** The shared renderer draws tables as their real grid
  (tracks / headers / zebra / per-cell text, `svg-render-table.ts`), freehand
  sketches as the canvas draws them (the same Catmull-Rom smoothing, straight
  segments for a polygon-tool path), the full shape-silhouette vocabulary (hexagon /
  cylinder / design / cloud / devices / actor / frame ...:
  `svg-render-shapes.ts`, drawn from the same geometry table as the editor's
  ShapeSvgOverlay: `shape-geometry.ts`, pinned by a test per kind on each side),
  element rotation, and icon glyphs (above). The PNG/PDF canvas path
  rasterises any element the canvas drawers can't reproduce from the SAME
  svg markup (`boxedNeedsSvgRaster`), so the three visual exports can't
  drift. Remaining gaps: the self-drawing data shapes (progress / rail /
  rating / charts) and inline icons beside a shape's label still render as
  plain boxes / label-only.
- **Icon elements render their real glyph.** The renderer takes an injected
  `resolveIconArt(iconId)` (like `resolveImageHref`); the MCP worker supplies
  `resolveIconExportArt` from `@liveworkspace/icons/resolve` (a static import of
  the catalogue data, fine in a Worker), so line-art icons draw stroke-tinted
  and Technology marks draw their brand tile instead of the old
  box-with-caption fallback. Without a resolver (or for an unknown id) the
  renderer still emits that fallback, so resolver-less callers are unchanged.

**An empty tab.** A write whose tab has nothing on it yet (a new design from a blank template, a tab emptied by a
replace) answers no picture, and a line saying so ("No preview: the tab has nothing on it yet."): a blank page told
the caller nothing, and a blank slide's background was a 120 KB picture on the first call of every deck. `read_design`
with `image: true` still draws what it is asked.

**Colours the preview can read.** The picture is drawn by resvg, which reads `rgba(r, g, b, a)` and hex but not
the slash-alpha form (`rgb(15 23 42 / 0.05)`), which it paints solid black. What the preview draws (a page's
pattern, an article's code block and table header) is written as `rgba()`; a test holds the article's draw ops to
it.

## 5a. Interactive view (MCP Apps)

The PNG is flat: nobody can zoom into a logo's detail, flip to the next screen of a wireframe or click through to the
element they want to change. A host that supports **MCP Apps** (the `io.modelcontextprotocol/ui` extension, stable
2026-01-26: Claude, ChatGPT, VS Code Copilot, Cursor) renders a tool's linked view in a sandboxed frame beside its
result. livediagram built the pilot (its mcp-server.md "Interactive view (MCP Apps)"); livedesign shows the same view,
one page at a time.

- **The view resource.** The server lists `ui://livedesign/view.html` (`text/html;profile=mcp-app`), the shared viewer
  page (`@liveworkspace/mcp-kit/app-view`, `viewerHtml('livedesign', { idKey: 'designId' })`) with its
  script and styles inline, its size held under `VIEWER_HTML_BUDGET_BYTES` (24 KB) by a test. The SVG is drawn as an
  image, so nothing in it runs or fetches: its `_meta.ui.csp` allows one connection only, the WebSocket to this deployment's own api (`connectDomains: ["wss://<editor host>"]`, from `CONSENT_BASE_URL`), no resource domain, and it asks for a border.
- **The tools that link it.** `create_design`, `add_tab`, `update_design`, `read_design` and `change_pages` carry
  `_meta.ui.resourceUri` (and the older flat `ui/resourceUri` key) in their definitions. Their results are unchanged:
  **the PNG always stays**, since the model checks its work from it (§5) and a host without MCP Apps shows only it.
- **What the view does.** It takes the design and tab from the tool's structured result (`designId` or `id`, `tabId`,
  `tab.id` or the first of `tabIds`) and asks the server for that tab through the host (`tools/call view_tab`). It
  shows **one page at a time**, drawn as the PNG draws a page alone (`renderPageToSvg`, every component instance drawn
  as its main, its pictures, icons and emoji resolved the same way); a tab that is not in Pages draws whole. Wheel,
  pinch and the + and - buttons zoom about the pointer, dragging pans, Fit returns to the whole page; a pager in the
  header (previous, "2 / 4" with the page's name as its title, next; Page Up and Page Down from the keyboard) flips
  pages, and a strip of the design's tabs switches tab, each another `view_tab`. Clicking an element opens the editor
  at it (`ui/open-link` to `/design/<id>#t=<tab>&el=<element>`, the Inbox's element deep link), and **Open in editor**
  opens the tab. A tab that cannot be read says so in the frame; nothing is cached between results.
- **`view_tab`**: `{ designId, tabId?, pageId?, rev?, held? }`. Read. The view's own tool (`_meta.ui.visibility: ["app"]`, so a
  host with MCP Apps keeps it from the model): one page's SVG (the first page when `pageId` is absent or names no
  page), its view box, the box of every element drawn on that page with its ref and label (for the click), the tab's
  pages (`{ id, name }`, a page with no name named by its place, "Page 2") and the shown one's id, the design's tabs
  and link. Its text block is one short line, not the SVG; `read_design` stays the model's read.
- **Pictures and photos.** The view embeds a page's pictures within the view's own, smaller budget
  (`VIEW_IMAGE_MAX_BYTES` 512 KB a picture, `VIEW_IMAGE_BUDGET_BYTES` 2 MB and `VIEW_IMAGE_BUDGET_PIXELS` 4 million
  together, `@liveworkspace/mcp-kit/preview-budget`), and only the shown page's: a picture past it keeps its
  placeholder. A photo page's full-size picture is never inlined: it draws as the PNG draws it, without its
  composite, so a large photo never sends megabytes into the frame.
- **Authority.** The view holds no lasting credential. It reads only through the host's own connection to this
  server, so every `view_tab` is the user's token through the api's ordinary read gate, and a read-only token reads as
  it does today. No share link is minted, ever. The view is read-only for every token, whatever its share role.
- **Live updates.** Once drawn, the view follows the design through its room, as livediagram's does (its mcp-server.md
  "Live updates"), and draws the page again when it changes:
  - **The ticket.** The view asks for it through the host (`tools/call view_live`); the server mints it for the
    token's owner with `POST /api/designs/:id/room-ticket?cap=view` ([api.md](api.md)), the index's grant on this
    design sealed with the cap `view` and no pairing (`rt2~…`,
    [one-explorer-contracts.md](../../../../liveworkspace/docs/specs/004-index/one-explorer-contracts.md) "A
    view-only ticket"). So it is short-lived (the grant's 10 minutes), names one design, admits only at `view` whatever
    the owner's own level (an Editor, Participant or Viewer token alike, and a read-only token), and is the owner's
    access as the index has it at the mint: a person whose access was revoked gets none (the mint's 404). It is never
    a share link, and never in a text block, the PNG, a log line or the tool's telemetry, only in `view_live`'s
    structured content, which a host with MCP Apps hands the view alone. A revoked token stops the view at its next
    mint, within the ticket's 10 minutes (this room keeps no token on its sockets, so none closes at once).
  - **The socket.** The view opens `wss://<editor host>/api/designs/:id/ws?t=<ticket>` and never sends a frame,
    so it is in no one's roster and draws no cursor. A relayed `op` that changes what the view shows (`tab`, `el`, `tab-meta`, `el-delta`, `photo`, a `changeset`, or a component's main changing (`component`), on
    the shown tab or naming none), a save landing (`tab-saved`) or a change to the tab list (`design-meta`) schedules
    one `view_tab`, at most one every `LIVE_REDRAW_MS` (1.5 s) however busy the room; presence ops and other tabs'
    changes draw nothing. Pan, zoom and the page shown survive a redraw. A redraw that fails, or answers another tab than the one shown, keeps
    what the view has.
  - **Reconnects and Snapshot.** As livediagram's: a fresh ticket `LIVE_RENEW_BEFORE_MS` (30 s) before one lapses, a
    dropped socket retried from 1 s doubling to 30 s for at most 6 tries, a hidden frame holding no socket. The
    header's mark reads **Live**, **Reconnecting** or **Snapshot**; Snapshot (a refused mint, the tries run out, or
    the design moved to the Trash: `design-trashed` or the close 4004) keeps what the view last drew, its title saying
    why and when.
  - **Cost.** A design with no open view gets no ticket and no socket. An open view is one idle socket on the room, one
    mint every 10 minutes, and at most one `view_tab` per `LIVE_REDRAW_MS` while people edit.
- **One live view.** A chat holds one view for every tool call that draws or reads a tab, and each used to follow
  the design, so a build of ten steps ended as ten identical pictures redrawing together. A view now follows only
  until **an agent's later change lands on its tab**, then keeps its own step, as livediagram's does (its
  mcp-server.md "One live view", the same shared viewer and `@liveworkspace/mcp-kit/app-view-step`):
  - The step is the tab revision the view's result left: `rev` on `create_design` (its first tab's), `add_tab`,
    `update_design` and `change_pages`, `tab.rev` on `read_design`.
  - While it listens, an agent's `changeset` op on the shown tab (one with an `agentKey`) stops it: it keeps its
    picture and its mark reads **Earlier step**. A person's edits draw the page again as before.
  - Opening again or catching up, it sends `rev` on `view_tab`, which reads the tab's newest 5 changesets
    (`GET /api/designs/:id/changesets?tab=&limit=5`) and answers `superseded` when an agent's is past it. The view
    then shows the picture its own result came with (it says `held`, and gets no drawing back), or with none, the
    page as it is now as a **Snapshot**. A redraw for a change it heard sends no `rev`.
  - Cost: one more api read on a view's first draw and each catch-up, none on a live redraw (13 to 15 ms either
    way, measured locally); a superseded view builds no SVG and holds no socket. The page grew by 1.3 KB (21.1 to
    22.4 KB). `create_design` reads its first tab once more for `rev` when it has not already.
- **`view_live`**: `{ designId }`. Read. The view's own tool, kept from the model like `view_tab`: the socket's
  address (`url`), the ticket and when it lapses (`expiresAt`, epoch ms). Its text block is one line without the
  ticket. Edits in the view stay livediagram's: this view is read-only for every token.
- **Cost.** `view_tab` renders SVG only, no resvg. A test holds one page's SVG build, on a 40-page wireframe, to a CPU
  budget and its size to under 1 MB.

**The reason, said.** When the view's own call fails, its note says why in brackets after the sentence: the host's
refusal with its code ("host -32601: ..."), the tool's own error text, or "the answer held no drawing". A view that
only said it could not be shown left nobody able to tell a host that refuses the view's calls from a tool that
failed: production counted no successful `view_tab` in the five days after the view shipped, and nothing said which
(`drawn`, `why`, `../packages/mcp-kit/src/app-viewer-script.ts`).

## 6. Rollout

1. **`apps/mcp` skeleton**: Hono, MCP SDK, the api reached over the one MCP's service binding,
   `/health`.
2. **Shared SVG renderer**: extract `packages/design/src/svg-render.ts` from
   `export-tab.ts`, repoint the in-app export to it (no behaviour change), add
   `@resvg/resvg-wasm` rasterisation in the worker.
3. **Tools, read-first**: `find_designs`, `read_design` (+ schema resource).
   These are read-only and prove the schema + render path end to end.
4. **Write tools**: `create_design`, `update_design` (both modes), reusing
   `validate.ts` + `auto-layout.ts`.
5. **OAuth**: `/api/oauth/exchange` on the api worker (asking liveworkspace to mint
   the token, signed-in only); liveworkspace.app's consent page; the one MCP's
   OAuth endpoints + `OAUTH_KV`. Until this lands, the worker can be exercised
   with a hand-pasted `lwt_` Bearer for development.
6. **Docs + help, shipped WITH the feature** (per the help-centre + docs rules in
   `AGENTS.md`):
   - A help article (e.g. `account-and-data/connect-ai-mcp`): what the MCP is,
     connecting it to Claude/an AI tool, the signed-in-only limitation, that it
     mints a revocable API token, **registered in `liveworkspace/apps/help/lib/articles.ts`**.
   - `docs/development/architecture.md`: the `apps/mcp` package in the layout + deploy
     order: MCP needs sign-in (like tokens/teams) and is
     optional to deploy; `README.md` repo-layout tree gets the new app.
   - Cross-link from the API-token help/docs ([Public API and API tokens](public-api-and-tokens.md)).

## 7. Out of scope (for now)

- **Streaming progress** from tools (the SDK supports it; v1 returns once).
- **Folder / team management** via MCP: there are no tools to list, rename, or
  move folders (create_design files new designs at the root of the user's My Work, or their default folder);
  more `/api` surface can be wrapped later if demand appears. (Share-link
  creation IS in scope now: `share_design`, [§4.8](#48-share_design); managing
  folders/teams themselves stays out.)
  (Team **content** is in scope: `find_designs` sweeps team shared libraries
  and the other tools read/edit team designs through the ordinary access
  gates: [§4.1](#41-find_designs), [Public API and API tokens §3.4](public-api-and-tokens.md).
  Managing teams themselves stays out, and the api refuses it to tokens.)
- **Token-paste connector** as a supported path: OAuth is the chosen front door
  ([§3](#3-authentication-oauth-21)); a raw Bearer still works for local dev but
  isn't a documented user flow.
- **Finer-grained scoped MCP tokens**: a **read-only** token now exists
  ([§4.11](#411-read-only-tokens-the-one-scope), [Public API and API tokens](public-api-and-tokens.md) §3.4); per-resource /
  per-verb scopes beyond that stay deferred.
