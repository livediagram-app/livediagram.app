# Read-only embeds (`/embed`)

Tracked as issue #8. [Purpose](../001-project-vision/purpose.md) says "diagrams may be embedded elsewhere"; this spec makes a shared project iframe-able in Notion, wikis, and docs. Every embedded project is a distribution channel for a free product whose growth model is distribution ([Business model + licence](../002-project-scope/business-model-and-licence.md)).

## URL shape

`/embed?s=<share-code>`.

The issue sketched a path segment (`/embed/<code>`), but the static export ([Dedicated route for new-project creation](../007-editor/new-project-route.md)) would need a second worker rewrite rule to serve it, and the existing share view already uses the query form (`/project/shared?s=<code>`). The embed route follows the share view: one statically exported page (`apps/editor/app/embed/page.tsx`), the code read client-side from `?s=`. No new infrastructure.

## What renders

The embed route mounts the same editor page component with an `embed` flag. The flag:

- **Honours the share code's role.** A view-role or Participant code renders a read-only viewer (an embed has no identity screen to put a name on what someone adds, [Share roles](share-roles.md)); an **edit-role code renders an editable embed**: direct manipulation, text editing, and context menus work inside the iframe, with the same zen-style chrome (the palette and panels stay hidden; the full editor is one badge-click away for heavier work). The index's grant for the link sets the role and the api enforces it on every write, so the embed adds no new authorisation surface. (Originally embeds forced read-only regardless of role; that rule was reversed so an edit link pasted into a wiki lets teammates fix a diagram where they read it.) **`&readonly=1` overrides it**: the embed opens as a viewer whatever the code's role (its session role is `view`), which is what a pasted share link unfolds into ("Pasting a share link" below).
- **Hides all chrome**: header, TabBar, every floating panel (the same gates zen mode uses, [Zen mode](../007-editor/zen-mode.md)). What remains: the canvas (pan / zoom / pinch), the ZoomControls dock (without the zen toggle), and the two embed affordances below. An embed draws no element indicators ([Element indicators](../008-canvas/element-indicators.md)): they are editor chrome. A view-role embed's selection toolbar also has no Add Comment button (a reader there has no comments panel to open); comment pins and comment panels are content and stay.
- **Defaults to the Hand (pan) tool** on every viewport (`useCanvasTool({ defaultPan })`): an embed is read-first even when editable, so a drag on empty canvas pans rather than starting a marquee. Editable embeds still select / edit by clicking elements, and tool shortcuts work as usual.
- **Suppresses the visitor identity screen.** A "what's your name" card inside a README iframe is wrong; embed sessions keep their default guest identity silently, and a visitor with none yet never leaves for one: the guest handoff would take the frame to `/auth/guest`, which refuses to be framed, so the frame would show the browser's "refused to connect" page. It opens as a link visitor instead, whose share code is enough ([Guests](../../../../liveworkspace/docs/specs/004-index/one-explorer-contracts.md#guests)). They still join the realtime room like any view-role visitor, so embedded projects **live-update** as the project is edited (the room's whole-tab ops; [API app](../015-api/api.md)). If the WebSocket can't connect, the embed simply shows the fetch-time content, which is the existing degradation path.
- **Keeps its own address.** The share view (`/project/shared?s=<code>`) puts the plan's address (`/project/<id>?s=<code>`) in the bar once it opens; an embed's frame stays on `/embed?s=<code>`, since only `/embed` may be framed and a frame restored at the editor's address (Back to the host page, a reload) would show the browser's "refused to connect" page.
- Renders, bottom-left, an **"Open in liveplanner" badge** linking to the full share view (`/project/shared?s=<code>`, new tab; the acquisition loop) and, only when the project has more than one tab, an **embed tab switcher**. The switcher is a compact hamburger button showing the current tab's name; tapping it opens a dropdown **above** listing the tabs. The dropdown is as tall as the room between the switcher and the frame's top, so it never runs off a short frame, and as wide as its longest name up to 18rem or the frame's right edge. Every row keeps its full height and the list scrolls past that, opening on the current tab; the arrow keys keep the row they reach in view (Work Tracker 1600). Every app draws the one shared chrome (`EmbedChrome` in `@liveworkspace/workbench`), binding its own name and share view. A fixed-width button (rather than a horizontal pill row) keeps the chrome from stretching across the canvas and colliding with the bottom-right ZoomControls dock when a project has many tabs.

The share-password gate ([Share password](share-password.md)) renders inside the iframe exactly as it does on the share view. The password is kept for the tab's session, so a visitor enters it once per visit, which is acceptable for a password-protected artifact. NotFound (revoked code) and the API-error card render minimal versions inside the frame, without the app header or Explorer.

## Frame headers

The editor worker (`apps/editor/src/worker.ts`) sends `X-Frame-Options: DENY` on every response as clickjacking defence. It can only do that because `apps/editor/wrangler.toml` sets `run_worker_first = ["/*", "!/_next/*"]`: Static Assets otherwise serves a matching file before the worker runs, so every real page (the MCP OAuth consent screen included) would ship without the header. Embed responses (`/embed` and anything under it) are the **one path-scoped exception**: the header is omitted so any site can frame them. This is safe because the embed carries no authenticated actions to clickjack: its only authority is the share code already present in the URL the host page chose to embed (framing an edit-role embed grants nothing the embedding page didn't already hold), and no owner session or credential lives inside the frame; the editor and every other route keep DENY. The one embed that does hold a credential, the
[workbench embed](workbench-embeds.md) under `/embed/workbench`, is safe for a second reason: its credential comes
only from a ticket minted with the person's own API token, and the page mounts only for the origin that minted it. No `Content-Security-Policy: frame-ancestors` is added (absence means frameable, and the CSP cycle is still deferred per the worker's comment).

## Getting the code

The Share dialog is the shared one from `@liveworkspace/explorer` ([Editor app → Share dialog](../007-editor/editor-app.md#share-dialog)), which offers no embed menu. An embed is built from a link by hand: `/embed?s=<code>` on liveplanner's origin (`embedUrlFor`, `../packages/workbench/src/lib/embed.ts`), in an `<iframe>` of a sensible size. A password-protected link prompts for its password inside the embed.

## Telemetry ([Telemetry + public transparency dashboard](../017-telemetry/telemetry.md))

- `track('Session', 'Opened', 'Embed')` once when the embed route hydrates.
- `UI·Copied·EmbedCode` counted the snippet's copy button, which went with the old Share dialog.

## Other origins

Works with zero external services: the embed page is part of the editor app's static export, and the snippet builds its URL from the live origin, so every deployment (staging, local development) emits embed URLs on its own origin.

## Pasting a share link (oEmbed)

Most people paste the share link itself into Notion, Slack, Medium or Ghost, not an iframe, and those tools find
embeds through oEmbed. The share page (`/project/shared?s=<code>`) carries the discovery tag
(`<link rel="alternate" type="application/json+oembed">`) whenever its head names the plan, and the router answers
`GET /oembed?url=<share link>` with a `rich` iframe of this embed, the plan's name and its share card as the
thumbnail, the same code in every app ([Previews: Pasting a share link](../../../../liveworkspace/docs/specs/006-media/previews.md#pasting-a-share-link-get-oembed)).

- **Read-only.** The iframe is `/embed?s=<code>&readonly=1`, so an edit link unfolds as a viewer, never an editable
  embed: a public page must not hand every reader edit rights. View and Participant links open as viewers anyway.
- **Only what the share card shows.** A password-protected, revoked, expired or trashed link answers `404`, as its
  share card does, and its share page carries no discovery tag.
- **Sizes and caching.** 800 x 500, scaled down to fit the host's `maxwidth` and `maxheight`; `cache_age` 300
  seconds, so a revoked link's unfurl lingers five minutes at most and its frame shows the not found card at once.

## Out of scope

- Embedding a single element or region rather than a tab.
- Hiding the "Open in liveplanner" badge (it is deliberately not configurable).
- A signed-in editor inside a developer tool: that is a [workbench embed](workbench-embeds.md), served under `/embed`
  so it may be framed, and admitted by a workbench ticket rather than a share code.

## Embed File on a Dashboard

A Dashboard shows a file from any of our apps live, read-only, in a slot (Work Tracker 1375; [Live
embeds](../../../../liveworkspace/docs/specs/004-index/live-embeds.md)): a plan is a host as the canvas apps are, with
the slot in place of an element.

- **Making one.** **Embed File** sits in the palette's Layout on a Dashboard tab and in Add to Slot's Utilities. Placed,
  it fills the slot with an empty embed (`{ type: 'embed' }`) and opens the **Embed File** dialog at once: the role
  (Editor, Participant, Viewer, as Connect File asks it), this plan's connected files, the person's Recent in the five
  apps and a field for a pasted share link. Picking writes `liveItem`, `liveName` and `livePoster` on the slot's
  content (and `liveTab`, `liveTabFixed` when a tab was chosen), one undo step (`Plan · Changed · DashboardContent`,
  `Element · Added · LiveEmbed`). The slot's Slot Settings
  offer **Change File**, and a double-click on the embed opens the dialog too. Only an Editor chooses.
- **The role.** The embed is read-only whatever the role. A file the person may share and this plan is not yet
  connected to is first connected one way at the role, as Connect File does: a connected tab at the end of the tab bar,
  the way in for readers who cannot open the file themselves. A file they may not share is embedded with no tab.
- **What readers see** is the platform's face (`LiveEmbedView`), filling the slot under the slot's own frame: the
  file live with the reader's own access, or its snapshot made unreadable with **Open in <App>** for anyone who cannot
  open it (a Participant, a Viewer, a guest and a link's reader alike, when the file is not theirs to open), or "No
  file chosen yet" before one is chosen. **Use the file** and **Open** sit on the embed's top row.
- **A tab.** A file of several tabs is embedded whole or at one tab, chosen in Embed File's **Choose a tab** and changed
  after from the tab chip on the embed's name row, as on the canvas apps ([Choosing a
  tab](../../../../liveworkspace/docs/specs/004-index/live-embeds.md#choosing-a-tab)): an Editor's pick is kept on the
  slot (one undo step), anyone else's moves only their own frame, and a Fixed tab keeps every reader on it.
- **A fresh snapshot.** An Editor's live frame redraws the slot's `livePoster` when the file has changed, outside undo
  history ([Kept fresh](../../../../liveworkspace/docs/specs/004-index/live-embeds.md#the-snapshot-picture)).
- **Limits.** At most three frames are live in the page at once, and none off screen, as for every host.
- **Exports** (image, PDF) draw the snapshot. A Community copy drops `liveItem` and keeps the snapshot.

## Live embeds of a plan

Another app's item can show a plan live, read-only, inside it ([Live embeds](../../../../liveworkspace/docs/specs/004-index/live-embeds.md),
Work Tracker 930). The frame is this app's [workbench embed](workbench-embeds.md) (`/embed/workbench?d=<id>&live=1`) opened by
an **embed ticket**: minted by the host page with the reader's own access, always at the view level, bound to the host
app's origin, and renewed through the host before its 30 minutes run out. The page is the workbench page at a view session,
in this embed's look rather than the workbench's (`live=1`, Work Tracker 1386): the plan alone, read-only, opened
on its board, with only the tab switcher for several tabs ("What renders" above), and no zoom controls, header, footer
(Tools, Settings, Inbox), tab bar, palette, panels, Map, tour or Open in liveplanner badge, as the host's own row holds
**Open**. A developer tool's workbench (no `live=1`) keeps the workbench's chrome. A reader without their own access never
reaches this frame: the host shows its snapshot instead. Like every workbench frame it asks liveworkspace's index
nothing: no grant, no share links, no recorded open (the index refuses the session, and the api resolves its access
itself), and it reads no route its allow-list confines (the Automations rules), so its console shows no 401 or
confined refusal (Work Tracker 1138).
