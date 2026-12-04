# Editor app

The planner: the Explorer and the project editor, where a team works a project's Board, Sheet, Dashboard and Form
tabs together ([Plan mode](../026-plan/plan-mode.md), [Plan tabs](../026-plan/plan-tabs.md)). Every tab is in Plan,
the one editor mode ([Editor mode](editor-modes.md)). Under a tab is the canvas host (viewport, selection, history and
element sync): a Board or a Sheet is a canvas element that fills its tab, so the canvas machinery stays even though no
one draws on it.

- **Workspace:** `apps/editor` (`@liveplanner/editor`).
- **Public URL:** `https://www.liveplanner.app`. The app serves at **clean routes** (`/project/...`, `/explorer/...`, `/new`, ...); the [router app](../016-platform/router-app.md) selects it by route. There's no `/live` URL prefix.
- **Tech:** Next.js (static export), React, TypeScript, Tailwind. No `basePath` (pages serve at clean root paths). A prod-only `assetPrefix: '/live'` keeps the bundled `_next` assets from colliding with marketing's `/_next`; the router strips `/live` from those asset requests (see [Router app](../016-platform/router-app.md)). Dev runs standalone with clean asset paths.

## Always available without sign-in

A guest can open `/new`, create a project, and use the whole planner without an account. See [Auth + guest access](../014-identity/auth-and-guest-access.md).

## Routes

- `/new`: welcome / template-picker flow for creating a new project (the app's entry point). See [New project route](new-project-route.md).
- `/project/<id>`: the editor itself, scoped to one project id. Static-exports a single `/project/placeholder` page; the editor worker rewrites all `/project/<id>` paths to it at the edge, and the client reads the real id from the path.
- `/explorer/*`, `/sign-in`, `/get-started`, `/embed`: the library, auth, and read-only embed surfaces. `/sign-in` and `/get-started` hand off to the liveworkspace accounts site ([Auth + guest access → Signing in](../014-identity/auth-and-guest-access.md#signing-in)).
- `/form/<code>`: a published form's page ([Forms](../030-forms/forms.md#filling-in-a-form)): one placeholder page
  backs every code (the editor worker rewrites `/form/<code>` to `/form/placeholder`, as it does `/project/<id>`), with
  none of the editor's chrome or code.

## Persistence

The editor talks to the Cloudflare Worker API documented in [API](../015-api/api.md). `apps/editor/lib/api-client.ts` is the single boundary: the editor never reads or writes project state to `localStorage`. The plan's Durable Object holds the durable snapshot; per-tab content is split into its own rows (see [Per-tab storage](../006-project/per-tab-storage.md)) so autosave scope shrinks to the tab being edited.

`localStorage` is still used for **identity bootstrap only**: a `crypto.randomUUID()` participant id under `liveplanner:v2:self-id`, plus a `liveplanner:v2:name-confirmed` flag once the user has named themselves. Everything else flows through the API.

The project shape follows [Project structure](../006-project/project-structure.md): a project has tabs, and elements can link across tabs.

## Layout

Three regions stacked vertically, filling the viewport:

```
┌────────────────────────────────────────────────────┐
│ Header: brand + project name + Share               │
├────────────────────────────────────────────────────┤
│                                                    │
│   Tab area: the tab's board, sheet, dashboard      │
│   or form on the canvas host, with corner panels,  │
│   popovers and the bottom-right cluster on top.    │
│                                                    │
├────────────────────────────────────────────────────┤
│  [ Tab 1 ] [ Tab 2 ] [ + ]            Tab bar      │
└────────────────────────────────────────────────────┘
```

- **Header:** brand wordmark (a link to the Explorer home, [Brand mark](../004-interface-design/brand-mark.md#links); a plain logo with no [site switcher](../../../../liveworkspace/docs/specs/010-site/site-switcher.md#where-it-shows), which stays on the Explorer and landing pages), project-name field (click to rename), and the Share button. The private/shared/team badge sits next to the title (Team when the project lives in a team library and has no share links, [Team shared projects](../013-workspace/team-shared-projects.md)). (The full-page `/explorer` library is reached from the AuthControls menu and the **Explorer** link in the marketing site header, and the header logo opens its Home.) The editor header carries no product menu: the product's surfaces (Home, Explorer, Help) are links in the Explorer panel's footer ([The editor's Explorer](../013-workspace/explorer-structure.md)); the other apps' headers keep the menu.
- **Tab area:** owns most of the viewport. A Board, Sheet, Dashboard or Form fills it ([Plan tabs](../026-plan/plan-tabs.md)); an empty tab shows Start Planning ([Start panel](start-panel.md)). Plan shows no palette ([Plan mode](../026-plan/plan-mode.md#no-palette)). The canvas host underneath is [Canvas and palette](../008-canvas/canvas-and-palette.md).
- **Tab bar (status bar):** horizontal row of tabs with `+` to add. Click to switch, double-click to rename (the field is named "Tab name" for a screen reader, a folder's "Folder name", the title's "Plan name"), drag to reorder. When the tabs run past the bar it scrolls sideways with no scrollbar, the edge with more tabs beyond it fading out rather than clipping a label mid-word: clear under that edge's scroll button, rising to full over the next 20px, so a label has faded before it reaches the button, and an edge with nothing beyond it stays sharp (`edgeMask`, driven by the strip's own scroll state, so it works in every browser). A **scroll button** (a chevron in a small round card, "Scroll Tabs Left" or "Scroll Tabs Right", with its tooltip) sits over each edge only while there are tabs beyond it: a click pages the row by about its width, stopping on the edge of a tab so none is left half hidden under the button, and a tab dragged over it scrolls the row that way. On a touch screen (a coarse pointer) there are no scroll buttons: the row scrolls freely under a finger, so they would only take room from the tabs. With no button to clear, the fade there has no clear band either: tabs run to the strip's very edge and fade over its last 16px, so the row fills the bar rather than stopping short of the controls (Work Tracker 1508; `edgeMask`'s touch form). Wheel, trackpad and swipe still scroll the row, and a phone's button has a full tap area. And **the active tab is always in view**: switching to a tab, or adding one, scrolls the row the least distance that shows all of it (the whole tab, its menu button and avatars included, clear of the edge fade and its scroll button), and so does a tap on the tab already open, and **Add tab** with it when it is the last tab (smoothly, or at once under reduced motion). To a screen reader the row is a toolbar of buttons named "Tabs", the open tab marked current (`aria-current="page"`), not a tablist, since each tab also holds its avatars and menu button; it is one Tab stop and the arrow keys reach every control in it, the menu button and avatars included ([Tab folders](../006-project/tab-folders.md) "Tab bar rendering"). Its right-hand cluster (`ChromeControls`, shared with the Explorer's bottom bar) holds the **Get Started** button left of Tools (only while a tour is on offer: "Start Boards Tour", "Start Forms Tour", ..., [Editor tours](editor-tour.md) "Where it appears"), **Tools** (one button holding Automations (an Editor's, on a plan saved to an account: [Automations](../026-plan/automations.md#the-footer-button)) and Snapshots, drawn only while it holds one: [The footer's Tools menu](../../../../liveworkspace/docs/specs/004-index/footer-tools-menu.md)), **Search**, **Settings**, **Report a Bug** (a bug glyph, icon only, that stays on a phone: [Bug reports](../../../../liveworkspace/docs/specs/007-community/bug-reports.md)), and the appearance toggle. The cluster's controls are evenly spaced, 4px apart from `sm` up, so no gap stands out (Work Tracker 1557; [Toasts](../../../../liveworkspace/docs/specs/016-notifications/toasts.md) "The footer button"). **On a phone the bar holds no notification list and no appearance toggle** (Work Tracker 1508), so the tabs have that room: the theme is Settings › Appearance › Theme, the Inbox is the Explorer's, and a leaving toast fades where it is, as it does wherever no bell is on screen ([Toasts](../../../../liveworkspace/docs/specs/016-notifications/toasts.md) "Collapsing into the bell"). In the editor each shows a text label beside its icon from `sm` up ("Search", "Settings", and the appearance in force: "Light" / "Dark" / "System") and is icon-only on a phone; the Explorer's bar stays icon-only. **Button Labels** in Settings › Appearance (`dockButtonNames`, on by default) turns those labels off on a desktop too; a phone never shows them, whatever it says. There is no keyboard-shortcuts button: the shortcut reference and the per-device on/off switch live in Settings' **Keyboard** category ([User preferences](user-preferences.md)), which the "Keyboard shortcuts" search command opens directly.

### How a tab looks

The tabs read as tabs, not buttons, and every editor draws them alike from `packages/workbench/src/components/chrome/` (`tab-shape.ts` for the classes, `TabFrame.tsx` for one tab, `TabStrip.tsx` for the strip):

- **They stand on the screen's bottom edge**, like sheet tabs in a spreadsheet: 40 px tall (a 44 px tap area on touch), their upper corners rounded at 10 px and their foot square, at the foot of the bar. The bar is slate-100 (slate-950 in dark), a shade below the open tab, so the open tab lifts off it.
- **The open tab is a card that joins the bottom edge.** It is white (in dark, slate-800 lifted 30% toward slate-600, so it stands clear of the bar and of a hover) with a hairline ring and a soft shadow cast upward, its foot running into the screen's edge, and its name is semibold in the tab theme's accent, made legible (AA) on the card. Nothing runs along its top: no accent line or bar. There is one card for the whole strip: opening another tab **slides it** from the tab you left to the tab you opened, over 250 ms on a light spring (its position and width move together; at once under reduced motion), passing over folder shelves and under every tab's name. When a folder easing open or shut moves the new tab in the same moment, the card aims at where the tab will stand once the folder settles. A change that only moves the open tab (a folder opening before it, a rename, presence avatars arriving, a reorder) moves the card with it at once, so it never lags its tab; when the strip first shows, the card is already in place (no slide in from the edge). Only its transform and width change, measured when the open tab or the strip's layout changes (a ResizeObserver), never on every frame. The tab's trailing slots, its presence avatars and (on the open tab) its menu button, are always in the tab and ease their width, opacity and a slight scale (75% to 100%) over the same 250 ms as the card, so a switch never makes a tab snap wider or narrower while the card travels; the card aims at the width the tab will have once they settle, and lands without a correction (at once under reduced motion).
- **The others are quiet.** No fill, no dividers between them, medium-weight slate ink readable whatever the tab's theme. Hovering one fills a soft rounded wash inset inside it and darkens its ink.
- **Long names truncate** with an ellipsis past 14rem (7rem on a phone, so the tab and its menu fit the strip); a truncated name shows in full in a Tooltip.
- **Focus** draws a 2 px brand ring inside the tab's name.
- **Locked** tabs carry a small padlock before the name, in the tab's own ink. **Renaming** swaps the name for a field the same height, inside the tab's own shape.
- **Dragging** dims the dragged tab, and a 2 px brand caret, rounded, stands in the gap where it will land.
- **Add tab** is a quiet `+` after the last tab, with the same inset wash on hover. Right of it, on a desktop, **Connect a File** (Work Tracker 1374): the liveworkspace logo drawn small, in its light or dark look with the bar's, in a button of Add tab's size and wash, its tooltip "Connect a File"; the prism turns while pointed at. A press opens the shared Connect list in a centred dialog ([Connected tabs](../../../../liveworkspace/docs/specs/004-index/connected-tabs.md) "From the tab bar"): the role, both ways, Find a file and Recent, as on Start Planning's Connect File, and a file pressed there is connected as a new tab at the end of the bar, which opens. It shows only where Start Planning's Connect File would (signed in, the plan on the server, an Editor's session that may change the tabs: never a Participant's, a Viewer's, a tab-scoped link's, an embed's or a workbench's), and never on a phone or below `md`, where Connect File stays under New Tab.
- A tab outside a tab-scoped share stands the same way, outlined dashed. Folders open in place in the strip: [Tab folders](../006-project/tab-folders.md#tab-bar-rendering).
- **No `Tabs` label** before the tabs: the row is plainly tabs, and the room goes to them.
- **No type icon.** A tab shows its name alone, at every width: no mode or kind icon before it. A lock still marks a locked tab, and the open tab keeps its menu button.
- **A connected tab** ([Connected tabs](../../../../liveworkspace/docs/specs/004-index/connected-tabs.md), the shared `ConnectedTab`) stands the same way, led by its file's app logo; another app's carries a small arrow after the name, a broken one an amber dot. Its name follows its file's until an Editor renames it, as any tab (its menu's Rename, or a double-click on the open tab): the name is then this plan's label for it, the file keeps its own, and pointing at the tab shows "Connected to <the file's name>"; renaming it to nothing (or to the file's name) makes it follow its file again ([Connected tabs](../../../../liveworkspace/docs/specs/004-index/connected-tabs.md) "A tab's own name"). It is dragged and foldered like any tab, and pressing it only shows its page: its file opens from Open under the file's preview, never from the press. Opened, its page stands in the board's place (`components/connect/ConnectedTabHost.tsx`): nothing is drawn on it, every edit is shut as on a locked tab, and Start Planning does not show. Its menu keeps Rename, Remove Tab (the file stays as it is), Organise in Tab Folder and, when it opens nothing, Connect Again: never Duplicate, Paste, Side by Side, Lock, Import, Export or Clear. Editors connect, rename, reorder and remove; Participants and Viewers open only.

## What the editor supports today

- Board, Sheet, Dashboard and Form tabs, started from Start Planning or a Plan template ([Plan mode](../026-plan/plan-mode.md)).
- Cards and their card types, plan views, sheets with formulas, dashboards, and forms whose responses become cards
  ([Plan board](../026-plan/plan-board.md), [Sheet](../029-sheets/sheet.md), [Forms](../030-forms/forms.md)).
- Comment threads, mentions and assigned actions ([Collaboration](../012-collaboration/README.md)).
- Real-time presence + selection + cursor broadcast via the per-project Durable Object room (see [API](../015-api/api.md)).
- Undo and redo (snapshot-based, personal to each editor; there is no activity log, see [Collaboration](../012-collaboration/README.md#no-activity-log)).
- Folders in the Explorer (see [Folders](../013-workspace/folders.md)).
- Themed templates (picked on Start Planning; [Templates](templates-by-mode.md)).

## Concurrent-selection lock

To cut down on two people fighting over the same element, an element another participant currently has selected is **locked** for everyone else: you can't select, drag, or edit it while they hold it.

- **Advisory, not authoritative.** The lock is driven entirely by the realtime presence layer (`remoteSelectionsByElement`, built from the room's `select` ops) and deliberately does no server-side enforcement. It is a UX guard that makes same-element collisions rare, **not** a mutual-exclusion guarantee: two clients can still race inside the presence-propagation window, the room relays an `el` update from any edit-role session whoever holds the selection, and REST writers (the MCP server, an API-token script) never see the lock at all. A collision that does happen is last-writer-wins over the whole element, in room order; only the multi-writer fields (answers, ideas, checklist ticks, comments, dots) merge, because they travel as deltas ([Realtime conflict resolution](../012-collaboration/realtime-conflict-resolution.md), [Collaboration race hardening](../012-collaboration/collab-race-hardening.md)). A field-level CRDT that would have merged such collisions was scoped and deliberately dropped; that residual is the accepted cost.
- **Shown as an outline, never a recolour.** A held element wears the holder's colour as its border (and their disc); a
  face that paints its content from the element's accent (a Card's header band and media, a banner's bar, a
  boundary's tab) keeps its own colours.
- **The whole selection holds** (Work Tracker 862, as livediagram). A participant holding several elements (a
  marquee, shift-clicks, Select All) holds every one of them: each wears their border and disc and is locked for
  everyone else, read from the `select` op's `elementIds` (at most `MAX_SELECTION_IDS`). A frame from an older client
  without it holds its single `elementId`. The same list carries the elements held until the holder's change lands
  (below), which have no primary element. Read through `@liveworkspace/workbench/lib/remote-selection`.
- **Self is never locked out.** Only OTHER participants' selections lock an element; your own selection never blocks you.
- **Auto-releases.** The lock is purely a function of live presence, so it clears the moment the holder deselects, switches tabs, or leaves the room; there's no sticky server state to clean up.
- **Held until the holder's change lands** (Work Tracker 862, as livediagram since Work Tracker 659). Letting go of
  an element the holder has just changed (moved, resized, retyped) does not free it at once: their change is still on
  its way (the autosave waits, writes the tab, then the room orders its element ops), and a peer who opened it in that
  window would have their edit replaced by the holder's whole-element write, on every screen and in storage. So an
  element the holder let go of stays in their `select` op's `elementIds` while it differs from their save baseline or
  their save of it waits for the room, and drops out once the room confirms it. It looks exactly like the selection
  did (the holder's border, disc and "Locked to <name>"), for about the autosave's delay plus a round trip. Bounded by
  `WRITE_HOLD_MAX_MS` (10 s) so an element whose save keeps failing is never held for good; a tab switch ends it with
  the rest of the selection. One shared home for every editor:
  `@liveworkspace/workbench/lib/selection-write-hold` (the hold and the selection broadcast) and
  `@liveworkspace/workbench/lib/own-writes` (the holds on our saves the room has not ordered yet).
- **Where it's enforced.** All local selection choke points respect it: single-click select, shift multi-select, and marquee (which filters locked ids out of its hit set), plus the element's own pointer-down / double-click-to-edit. A locked element shows a `not-allowed` cursor and the existing remote-selector badge's hover card reads "Locked to <name>" (each disc takes the pointer so the card opens; presses still reach the element).
- **A Viewer's selection holds nothing.** A Viewer only looks, so their selection shows its disc and border but locks nothing: the element stays selectable and editable, and the disc's hover card reads "Selected by <name>" with "They're only viewing, so you can still edit it." Every lock check reads the selector's `holds` flag (false for a Viewer).
- The user-set element **lock** (`element.locked`, the padlock badge) is a separate, persisted feature; this concurrent-selection lock is ephemeral and presence-only.

## SEO and indexing

The editor app is the product, not a content surface. Every page the editor app serves is one of:

- A signed-in workspace (`/explorer`, `/project/[id]`) carrying private user data that must not appear in search results.
- An auth flow (`/sign-in`, `/get-started`) that's worthless to crawlers and pointless to index.
- The new-project welcome flow (`/new`) that needs the user's runtime identity to mean anything.

`apps/editor/app/layout.tsx` declares `robots: { index: false, follow: false }` in the root metadata so every live-app route inherits the directive. Cascades correctly through the static-export pages: each rendered HTML head carries `<meta name="robots" content="noindex,nofollow">`.

This complements the marketing site's SEO policy (see [Marketing site](../019-marketing/marketing-site.md)): marketing is the indexable surface, the editor app is explicitly off-limits to crawlers. The two policies meet at the router worker, which serves them on the same hostname but distinct paths.

## Appearance (light / dark / system)

The editor ships with an **Appearance** control, distinct from the per-tab **themes** (`apps/editor/lib/themes.ts`, see [Canvas and palette](../008-canvas/canvas-and-palette.md)). A theme recolours CANVAS content (background, element fill / stroke / text) and is stored in the project, so every viewer sees it; Appearance recolours the editor CHROME (tab bar, editor header, panels, body backdrop) around it and lives only in this browser. A Pink-schemed project still sits on dark chrome when the control is flipped.

Two words, two owners, and the naming is deliberate: **Appearance** is yours, a **theme** is the project's. The stored names stay `theme` (`Tab.theme`, the MCP parameter, the `Theme` telemetry category, and the `liveplanner:v2:ui-mode` localStorage key) because they are data on the wire: renaming them would need a migration and would break saved projects and existing MCP callers for no user-visible gain.

- **Three settings, one button.** The control lives on the right edge of the TabBar and CYCLES Light → Dark → System (`AppearanceToggle`). The glyph shows the CURRENT setting (sun / moon / monitor), not the next one: as a two-state toggle it could get away with showing the target, but with three states, one of them deferring to the OS, the only readable thing is where you are, so the hover card and `aria-label` carry where the next click goes.
- **System follows the OS, live.** `system` resolves through `matchMedia('(prefers-color-scheme: dark)')`, and that query is WATCHED: a machine that turns dark at sunset takes the editor with it without a reload. An explicit Light / Dark ignores the OS entirely and never even reads the query.
- **System is the default.** A first-time visitor gets the chrome their device asks for, and `DEFAULT_APPEARANCE_SETTING` is the one line that says so; an unreadable or older-build value falls back to it too. The editor was light-by-default for as long as the control was a two-state toggle, on the reasoning that going dark should be asked for, but that reasoning only held while there was no way to say "follow my device". Now there is, and a reader whose machine is dark has already said it. An explicit Light or Dark still outranks the device: System is where the choice STARTS, not a rule.
- **Dark is its own palette.** The dark chrome is the blue-slate **Steel** palette ([Colour scheme](../004-interface-design/color-scheme.md#dark-palette-steel)), and the Default scheme's dark half is the canvas of the same hue ([Canvas and palette](../008-canvas/canvas-and-palette.md#default-scheme-dark-half)). Light mode's colours are not touched by it.
- **The Default theme follows it** ([Canvas and palette](../008-canvas/canvas-and-palette.md)). Default has hand-made light and dark halves, resolved per viewer at render time: nothing is written to the project when the appearance changes, so a colleague in light chrome reads the light half of the same tab. Every other theme derives its other half the same way ([Light and dark halves](../011-theme/light-and-dark.md)).
- **Unpainted elements take the canvas's ink.** An element carrying no colour of its own is drawn from `defaultStrokeColor` / `defaultFillColor` / `defaultTextColor`, which take a `CanvasSurface` (`'light' | 'dark'`, derived from the resolved backdrop by `canvasSurface`). That is what lets the Default scheme paint nothing onto elements and still read correctly on a charcoal canvas, and it fixes every dark scheme's unpainted elements as a side effect. The surface reaches the views through `CanvasSurfaceContext` rather than props, because the element views are `React.memo`'d and memo blocks a parent re-render but not a context update; the element MENUS read the same context, so a swatch can't show a light-canvas blue beside a grey shape. Exports derive it from the paper they are exporting onto, so what you export is what you see.
- **No match nudge.** Every theme has a light and a dark half ([Light and dark halves](../011-theme/light-and-dark.md)), so a tab never needs the viewer to switch appearance, and nothing prompts them to.
- **One setting for the whole origin** ([Appearance](../004-interface-design/appearance.md)). Stored in `localStorage` under `liveplanner:v2:ui-mode`. The value, its storage, the OS watch, the pre-paint script and the public-site toggle live in `@liveplanner/ui` (`packages/ui/src/appearance/`), shared with marketing, help and the dashboard, so a pick made on any of them holds in the editor. The shared `useAppearance` returns both the `setting` (what the user picked, what a control renders) and the resolved `appearance` (what the chrome is painted as, what a colour decision reads). The editor wraps it in `hooks/ui/useAppearance.ts` only to add its `UI / Toggled` telemetry, and `AppearanceToggle` draws the shared `AppearanceIcon`.
- The choice is applied on **every** route by a tiny inline script in the root layout (`app/layout.tsx`) that runs before first paint. This matters for two reasons. React mounts after first paint, so ANY hook-based application flashes light before it lands. And the hook is not mounted everywhere anyway: the TabBar, the appearance toggle and the scheme browser render it, but the standalone `/new` route renders none of them, so without the layout script it would paint light over a dark body and stay that way. The snippet is the shared `APPEARANCE_BOOT_SCRIPT`, a string a test EXECUTES against stub globals: what matters about it is not its text but which stored value ends up dark before first paint, and a string assertion happily passed while `system` painted light on a dark machine.
- **Dark Reader stands down.** The root layout declares `<meta name="darkreader-lock">` (through `metadata.other`), the opt-out the Dark Reader extension honours. The editor already paints its own dark chrome, so a reader running the extension gets that instead of a filter over it: without the lock, Dark Reader re-darkens the already dark chrome, muddies the template preview art, and rewrites inline SVG attributes before React hydrates, which React reports as a hydration mismatch. Every app paints its own dark appearance, so every root layout carries the lock (`DARK_READER_LOCK` in `@liveplanner/ui`). The meta carries a non-empty `content`, because Next drops a meta whose content is empty; Dark Reader keys on the name alone.
- The `@custom-variant dark (&:where(.dark, .dark *))` declaration in `../packages/tailwind-config/theme.css` configures Tailwind v4's `dark:` variant to use the class selector rather than the media query.
- **Surfaces covered:** body backdrop, TabBar, EditorHeader, the TemplatePicker modal (the welcome / "New Project" / "Pick a template" flow) and the `/new` backdrop. Template **preview tiles** and the export-format glyphs are light-canvas art (white fills, slate rules, dark ink). A light plate in dark chrome would leave the New Project screen reading as a grid of bright white cards on a near-black dialog, so they are re-lit instead of redrawn: `.preview-art-tile` (shipped by `@liveplanner/template-previews`) inverts lightness and spins the hue back under `.dark`, so the art lands on dark paper with its hues intact (a blue node stays blue, an amber sticky stays amber) and new previews inherit it for free. The paper it lands on is the dark canvas colour: the tile's plate and every white fill are clamped to `#f3faff` before the filter (`invert(0.95) hue-rotate(180deg)`, with a `mix-blend-mode: darken` veil), which the filter maps to `#0d1318`, the nearest it can reach to the canvas `#0d121a`. A thumbnail therefore previews the canvas you will get. The marketing template gallery uses the same rule. Colour-scheme swatches are deliberately EXCLUDED, those show a scheme's actual colours, so re-lighting them would be a lie. The **loading screen** (`ProjectLoading`) is dark-aware for the same reason: it is a whole screen between the click and the editor, and a white flash there is the appearance failing at the one moment the user is waiting. Panel chromes (`MovablePanel`) carry the effect on the outer frame, and each panel's content carries its own `dark:` variants.

## Header actions

The open plan has no header bar. Its actions are the top-right corner card's (`EditorCornerActions` in `../packages/workbench/src/components/chrome/`, [Toolbar layout](toolbar-layout.md)): Preview and Share Form while a form tab is open, Share (owner), Copy (visitor), and Sign in or the account control. The plan is named and renamed in the Explorer panel's Current card, also from the search's Rename command ([one-explorer.md "Rename from the search"](../../../../liveworkspace/docs/specs/004-index/one-explorer.md#the-explorer-on-each-apps-address)), and its visibility badge is the Explorer's.

**Share shows who can see the plan** (owner, 2026-11-19; `ShareVisibilityButton` in the workbench, the same in every
app: livediagram's [editor-app.md "Header actions"](../../../../livediagram/docs/specs/007-editor/editor-app.md#header-actions)).
Its words and glyph wear the plan's visibility in the shared visibility tones: Private green, Shared blue, Team violet,
Public pink, Offline grey. A plan can be several at once (Team and Shared for a team's plan with a share link, Shared and
Public, Team and Public, or all three; Private and Offline stand alone): the words and glyph then sweep from one hue to
the next in the scale's order (Shared, Team, Public), every point 4.5:1 on the card in both looks, and the word stays
Share, its accessible name listing every state ("Share, Shared and Team"). On a computer its hover legend marks every
state that applies, each stop filled in its own hue, and names them together at its top.

Only the pages that stand in for a plan (loading, not found, and a create that failed) keep a bar: `EditorHeader` in `../packages/workbench/src/components/chrome/`, bound in `apps/*/components/chrome/EditorHeader.tsx` with this app's logo and account control. It holds the logo, which goes to the Explorer, and the account control (`AuthControls` in the same folder: Sign in, or the account's picture and first name opening Account and Sign Out), and nothing else.

The account menu's **Account** item opens the host page's own Settings dialog on the Account category, in place (the editor via `openSettingsOn('account')`, the Explorer via its settings state); it navigates to `/explorer?settings=account` only when the host passes no handler.

## Share dialog

The header Share button opens the shared Share dialog, `ShareDialog` from
[`@liveworkspace/explorer`](../../../../packages/explorer/README.md), the same one every liveworkspace app and the
Explorer's item menu use (`apps/editor/components/dialogs/EditorTabDialogs.tsx`, loaded on first open). It talks
to liveworkspace's index directly: share links, their levels and the password are the index's
([one-explorer-contracts.md](../../../../liveworkspace/docs/specs/004-index/one-explorer-contracts.md) "Sharing and access"). Its look is livediagram's Share dialog from before the Explorer split, the same in every app ([livediagram's Share dialog](../../../../livediagram/docs/specs/007-editor/editor-app.md#share-dialog)).

- **New link**: three level cards, **Viewer**, **Participant** and **Editor** ([Share roles](../013-workspace/share-roles.md)),
  **Opens** (All tabs, or one tab, [Tab-scoped share links](../013-workspace/tab-scoped-share-links.md)), **Lasts**
  (Forever, 1 week, 1 month, 6 months, [Share-link expiry](../013-workspace/share-link-expiry.md)) and
  **Create and Copy Link**.
- **Links**: each link with its level chip, its address, a Level and an Opens picker, its time left (or Forever,
  or Expired) with **Extend**, **Copy**, and a turn-off button.
- **Password**: one password for every link ("Links need a password." / "No password: a link alone opens it."),
  with **Set Password**, **Change** and **Remove** ([Share password](../013-workspace/share-password.md)).
- A link's address is liveplanner's: `/project/<id>?s=<code>` (`shareUrl` in `apps/editor/lib/explorer-host.ts`).
- A project kept Offline opens the Sync Project gate instead (`ShareOfflineGate`,
  [Offline Mode](../006-project/offline-mode.md#sharing-an-offline-project)).

The dialog offers no embed code or live-image snippet. An embed is `/embed?s=<code>` ([Read-only embeds](../013-workspace/embeds.md))
and a live image `/api/share/<code>/image.svg` ([Live image](../013-workspace/live-image-share.md)), built by hand from a link.

## Destructive actions

Every irreversible flow (delete a folder) is gated by a branded confirmation. Deleting a project is not one: it goes to the Trash with an Undo ([Trash](../013-workspace/trash.md)). Nor is deleting a tab: one commit, so undo brings it back, and the tab menu asks first only when deleting does what an undo cannot take back (a Form tab's link, the forms sending their responses to a board or sheet; `deleteTabWarning`). Two forms:

- **Centre modal**: `../packages/ui/src/dialog/ConfirmDialog.tsx` (the Explorer's too; the editor's copy in `../packages/workbench/src/components/dialogs/ConfirmDialog.tsx` only adds the modal guard), wired in through the `useConfirm` hook (`../packages/workbench/src/hooks/ui/useConfirm.tsx`). The provider mounts once at the live root layout so any descendant can `await confirm({ title, message, confirmLabel })` and receive a boolean. Used where the action has no tight on-screen anchor.
- **Anchored popover**: `../packages/ui/src/ConfirmPopover.tsx` (the Explorer's too): a small popover beside the trigger with an arrow pointing back at it, so you confirm right where you clicked rather than being yanked to the screen centre. Portal-rendered (its `position: fixed` must escape transformed ancestors like the tab menu) and tagged `data-confirm-popover` so a host menu's outside-click handler can ignore it. Used by the tab menu's Delete row when it warns (`deleteTab` performs the delete directly). Esc cancels and hands focus back to the trigger, Enter confirms (Enter on a focused button presses that button, so Enter on Cancel cancels), and a press anywhere but the popover, its trigger or a popover opened above it cancels.

We never fall back to `window.confirm()`: the OS-default chrome reads as a non-liveplanner dialog and underplays the consequences.

Non-destructive everyday actions (delete an element, clear a comment, undo a stroke) stay unprompted: undo restores them, and adding a modal at every keystroke would shred the editing flow. The confirmation gate is reserved for actions where one of the following is true:

- The change is persisted to the server and not part of the undo stack.
- The change cascades (removes child rows, breaks cross-references, invalidates share links).
- The change is invisible to other participants in the same room.

Its confirm button is the brand primary button for every action, a delete included ([Destructive actions](../004-interface-design/destructive-actions.md): never red or yellow). Esc cancels, Enter confirms, backdrop click cancels, focus lands on the confirm button so keyboard-only users get the same muscle memory as `window.confirm`.

## Element dialogs and popovers

A dialog or popover opened for one element (its link, a table cell's link, line data, code, Sankey Flows, a
Sequence, comments, an action, a note) shows only while it can be shown for that element:
the element is on the active tab, of the kind the dialog edits, and the session may still use it. The moment that
stops being true (a collaborator deletes the element, an undo takes it away, the tab changes, the element locks, the
session turns read-only), the dialog **closes**, rather than hiding with its element still named, so it never
reopens by itself when the element, the lock or the role comes back (`useCloseVanishedDialogs`, with each dialog's own
check).

## Toasts

Asynchronous failures (link-tab, a background save) surface through a bottom-right toast stack: `apps/editor/hooks/ui/useToast.tsx` (`ToastProvider` + `useToast`). Three tones: `error` (rose), `success` (emerald), `info` (slate). Each toast auto-dismisses after 4 seconds, can be closed early, and dedupes against an identical message already on-screen so a tight retry loop can't drown the surface.

Toasts are NOT used for:

- Autosave progress / failures: the EditorHeader already carries a dedicated save-status pill.
- In-context errors that have a sensible place to live near the action (a dialog's own inline error line).

They ARE used for actions that finish off-surface from the gesture: clicking "Add to another project", duplicating a project, or any future flow whose UI has already navigated away by the time the network call resolves.

## Mobile chrome

**The top row on a phone** ([phone-apps-drawer.md](../../../../liveworkspace/docs/specs/011-workbench/phone-apps-drawer.md), Work Tracker 1407): the top-right corner card is not drawn and the palette strip takes its width; Explorer, Call, Share, Present, Copy Link, Inbox and the account open from **Apps** in a bottom drawer, each only where this editor and the viewer's role offer it; the menu card and the strip are 56 px with 44 px buttons. The menu card holds the logo (opening the Explorer panel), Apps and a maximised element's name; on a form tab Preview and Share Form show in the drawer's own-actions row in Share's place, and the header band takes the corner card's width.

On a phone-sized viewport the editor's chrome would crowd the canvas. It tightens so a mobile visitor can read the canvas and tap through:

- **A phone has the same layout as a desktop** ([Toolbar layout](toolbar-layout.md)), fitted to its width. A phone is below `sm:`, or a touch screen under 500px tall (landscape; `PHONE_MEDIA_QUERY`, the `phone:` variant). There the Palette is the strip across the top, the Explorer opens from the strip's menu button, and every other panel behaves as on a desktop: tool panels dock in their corners, and the session panels ([Session tools (timer + voting)](../012-collaboration/session-tools.md)) open from the Session strip, reachable by view-only participants too (a view-only participant watches the timer and vote results). (Per-element + tab formatting lives in the right-click context menus, so there is no Editor panel. The desktop-only [Quick style panel](../008-canvas/quick-style-panel.md) offers the few most-used choices beside a selection; it is not that panel, and the menus stay the complete home of every setting.) The `/explorer/` page and the AuthControls menu item are alternate routes to the library, open to guests and signed-in users alike.

  **Layers and Collaborate are buttons in the bottom-right cluster**, beside Undo and Redo. A popover opened from the cluster keeps the chrome's 16 px gutter at the right, so it lines up with the cluster rather than running closer to the edge. Left to right: Undo / Redo, the [Session strip](../012-collaboration/session-tools.md#the-session-strip) (Timer, Vote), the mode's own strip (Slides, Plan), Collaborate, then **Layers and the Theme & Canvas brush as one strip** (in every mode; a mode or session without one of the two keeps the other; in Diagram mode an Editor's strip starts with [Tidy Up](../008-canvas/layout-cleanup.md#the-tidy-up-button), left of Layers), then Zoom (Collaborate only while the tab has a comment thread or an action, [Assigned actions](../012-collaboration/assigned-actions.md) §5). On a Session tab the cluster drops Undo and Redo, and while the page shows an action bar the AI and Style buttons move into that bar ([Session tabs](../026-plan/session-tabs.md#the-action-bar)). Each button opens its panel as a **popover hanging above it** (`computeDockAnchor(..., 'above')`: from the button's left edge, kept on the canvas, arrow on the popover's bottom edge pointing at the button), and a second press closes it, as does a press anywhere outside it such as the canvas (`dismissOnOutside`; its own portalled menus and confirms count as inside). The popovers share one open-at-a-time slot with the Explorer popover, so opening one closes the others. **Named on a wide desktop** (1440 px and up, `useDockNames`): Contents, Slides, Timer, Vote, Poll, Layers, Tidy Up and the Plan strip's Trash, Find a Card and Card Types show their name beside their icon, and the Theme & Canvas brush is named **Style**, unless **Button Labels** in Settings › Appearance is off (`dockButtonNames`; `DockNamesProvider` in the editor, on outside one); narrower (a laptop at 1280 px, a tablet, a phone) they are icons alone, since the named strips would take the canvas's lower middle (at 1280 px they reach x 446). **A phone's zoom controls drop − and +** (`pinchOnly`): the cluster carries Undo, Redo and Layers, and pinch zooms. Fit stays.

- **EditorHeader** drops the `liveplanner` wordmark on mobile via the Brand component's new `wordmarkClassName` prop (set to `hidden sm:inline`). The mark stays for orientation. The header's reserved width shrinks accordingly so the project title centres correctly.
- **TabBar** has no leading `Tabs` label and drops the right-hand cluster's text labels to icons only. Tabs themselves, the +-add, Search, Settings and the dark-mode toggle stay. (There is no shortcuts button to hide: the shortcut reference lives in Settings' Keyboard category, [User preferences](user-preferences.md).)

### A phone held sideways

**The header and the tab bar fold away on a phone held sideways**, so the canvas fills the screen.
Held sideways, a phone is short: the header (56px) and the tab bar (48px) took 104px of an iPhone
15's 393px, leaving the canvas 289px, and 256px of a small Android's 360px (measured 2026-10-17).
Folded, the canvas gets all of it (393px, 360px). Sideways means a touch screen in landscape under
500px tall: `LANDSCAPE_PHONE_MEDIA_QUERY` in `../packages/workbench/src/lib/responsive.ts`,
`(pointer: coarse) and (orientation: landscape) and (max-height: 499px)`, with the CSS twin the
`landscape-phone:` variant (`app/globals.css`). The height is `PHONE_MAX_HEIGHT_PX`, the same 500px
that makes a sideways phone a phone at all (above): the tallest phone held sideways is about 440px
(a 6.9" iPhone Pro Max), and the shortest tablet held sideways is 744px (an iPad mini). A phone held upright, a tablet
and a desktop window however short (a fine pointer) never fold. `orientation: landscape` keeps an
upright phone whose layout shrinks for its keyboard (an older Android) from folding mid-typing.

- **What stays.** Everything else on the canvas stays where it is: the strip across the top (the
  palette, its Search), the bottom-right cluster (Undo, Redo, the Session strip, Layers, the Theme
  & Canvas brush, Fit), the menus and the dialogs.
- **What goes for good: the menu button and the Explorer.** At this height the Explorer has no
  room to be useful, so the menu button is not drawn (in the strip's row or, without a strip, the
  corner) and the strip starts at the left gutter in its place. Unlike the bars, nothing brings
  it back while the phone is sideways: not the handle, not a tour. An Explorer open when the
  phone turns closes. Turning the phone upright brings the button back. `EditorCanvasHost` sets
  `explorerHidden` from `useIsLandscapePhone` (`../packages/workbench/src/hooks/ui/useIsMobileViewport.ts`, the
  `LANDSCAPE_PHONE_MEDIA_QUERY` above), the same gate the workbench frame uses; the palette keeps
  the phone's swiping row without the menu card (`leading` of `null`).
- **The bars handle.** A small card at the canvas's top-right corner (12px in, and past a landscape
  notch's side inset and below the top inset; a 36px button with a 44px tap area) holds a chevron:
  **Show Header and Tabs**. Pressing it brings both bars back where they always are: the canvas
  shrinks to make room again, so nothing covers it or the chrome on it. The button, now under the
  header, turns into **Hide Header and Tabs** (`aria-expanded` says which) and folds them again. So
  what lives in the bars stays one press away: Share or Make a Copy, the project's name and
  badges, the tabs and their menus, Add Tab, Search, Settings and the appearance
  toggle. The
  choice lasts while the project is open in that window: not saved, not synced, and a
  fresh load starts folded.
- **The bars come back on their own** when something needs them: a rename asked for elsewhere (the
  Rename Project and Rename Tab search commands) shows them first, so the name field takes the
  focus; a tour on screen (any of them: a tour may point at the tab bar) keeps
  them shown; and a bar never folds while focus is inside it, so a layout that changes while a
  name is typed there (the on-screen keyboard resizing it) cannot fold the field away. Pressing
  Hide takes the focus to the handle, which ends a rename as any press outside it does.
- **Turning the phone** upright shows the bars at once and sideways folds them again (unless shown
  with the handle). The fold is CSS alone: a media query hides the two bars' wrappers
  (`display: contents` otherwise, so the column lays out as before), with no resize or orientation
  listener and no script on the hot path; a press of the handle re-lays the column out once.
- **Not drawn** where the bars are not there to fold: zen mode (it hides them already and keeps its
  own way out, [Zen mode](zen-mode.md)), embeds and the workbench frame, and the welcome flow.
- **Every share role** gets the fold and the handle alike, Editor, Participant and Viewer: it is a
  view of the editor, never of the project, and what is inside each bar keeps its own role gates.
- **Telemetry:** the handle sends `UI / Toggled / LandscapeBarsOn` when it shows the bars and
  `LandscapeBarsOff` when it folds them ([Telemetry](../017-telemetry/telemetry.md)); the automatic
  fold and unfold send nothing.

Implementation: `useLandscapeBars` (the shown flag, the rename and tour reveals, the telemetry),
`LandscapeBarFold` (the wrapper round each bar) and `LandscapeBarsHandle`
(`components/chrome/LandscapeBars.tsx`), wired in `EditorView`.

These don't change desktop layout. The strip and the popovers are what resolve the old "panels overlap when all four open" case on a phone: the Palette is one strip and the Explorer, Layers and Collaborate are one-at-a-time popovers. The mobile picker ([Dedicated route for new-project creation](new-project-route.md) responsive section) covers the template / identity surface the same way.

The routes that draw the canvas (`/project/<id>`, `/new`, which opens the editor in place, `/embed` and `/embed/workbench`) export `EDITOR_VIEWPORT` (`../packages/workbench/src/lib/page-viewport.ts`), which pins the page at `initialScale: 1` with `maximumScale: 1` + `userScalable: false`, so mobile browsers don't auto-zoom on top of the editor's own canvas zoom. The two paths this blocks: pinch-zoom on the whole page, and iOS Safari's automatic focus-zoom when a focused input's effective font-size is under 16px (every TabBar / Explorer / Palette field is well under). Without this, focusing a text input on iOS zooms the page in and leaves the chrome misaligned with the canvas-transform coordinate space the cursor / selection-ring math expects. The canvas zoom (pinch on the canvas surface, or the bottom-right zoom buttons) is the only zoom the editor wants users to drive.

With page zoom allowed, a pinch on the canvas
zooms the whole page (Chromium, 1.5x) instead of the canvas, which breaks the editor's core
gesture. Readability on a phone comes from the UI scale ([UI scale](ui-scale.md)) and the canvas
zoom instead.

The lock is the canvas's, so it covers only the canvas routes. Every other page of the editor app (the public form
page `/form/<code>`, the Explorer, sign-in, get-started, join and the rest) keeps the root layout's zoomable viewport
(`width: device-width`, `initialScale: 1`), so a phone can pinch to read it (WCAG 1.4.4 Resize Text). They have no
focus-zoom to do: `globals.css` already holds every field at 16px on a phone.

**Menus are bottom sheets on a phone.** Every context menu (an element's, a selection's: the
shared `ContextMenu`; and the tab menu, from a tab's `⋯` or a long-press on the canvas:
`TabMenu`) opens as a sheet (`BottomSheet`) docked to the bottom edge instead of a
card hung off the long-press point, which covered the element it was about and ran under the tab
bar. Full width (up to 32rem), at most 60% of the screen tall with its own scroll, clear of the
home indicator, rising in (`animate-sheet-up`). A grab handle across its top moves it, the sheet
following the finger: dragged up past 48px (or flicked up) it fills the screen below the top bar, its handle
still across its top; dragged down from there past 48px it returns to its own height; dragged down from its
own height past 80px (or flicked down) it closes; anything less springs back (`useSheetDrag`).
A closing sheet finishes its slide: from where the finger let go it carries on down until it is fully off
the screen, then goes, eased out over 180 to 250 ms (the motion ceiling) (quicker after a faster flick, `sheetExitMs`), moving by
`transform` alone; under reduced motion it fades out in 120 ms instead. A dialog sheet closed by its backdrop,
Escape, its close or a Done slides out the same way, and only then tells its host it closed (`onClose` fires once,
after the exit, which ends on `transitionend` or a timeout should that never come). A sheet that asks before
closing (unsaved changes) asks first and springs back, so nothing slides away under the question.
Outside taps and Escape close it as before. A section's flyout opens in place inside it.

**A dialog closes from the backdrop only on a press that starts there.** Clicking the dim
backdrop closes a dialog, but only when the press began on the backdrop: selecting text and
releasing the drag past the panel's edge lands the click on the backdrop too, and must never throw
away what was being edited (`Dialog`).

**Escape closes the dialog on top alone.** A dialog opened over another (a confirm asked from inside
Settings) takes Escape for itself: the press cancels the confirm and leaves Settings open, as a press
on the confirm's backdrop does (`Dialog`).

**Working dialogs rise as sheets on a phone.** A dialog you work in rather than answer, where
the thing being edited sits behind it (Edit Outline), opens on a phone as a sheet docked to the
bottom edge instead of filling the screen: full width, rounded at the top, at most 85% of the
screen tall with its own scroll, clear of the home indicator, rising in (`animate-sheet-up`), with
the same grab handle, which fills the screen, returns or closes it as a menu's sheet does (`useSheetDrag`). It stays a modal
dialog: the dim behind it, the focus trap, Escape and the backdrop tap all behave as on a
desktop, where it is the usual centred card (`Dialog`'s `phoneSheet`).

**A sheet is the default** (owner, 2026-11-23): every dialog rises as a bottom sheet on a phone unless it says
otherwise (`phoneSheet`, on by default in the shared `Dialog`), and a hero header runs its band up under the
sheet's grab handle by itself. Only the few top-level dialogs that are a screen of their own stay full screen
there: Share, Automations, Settings, Version History and Search.

**A dialog stays above the on-screen keyboard.** A touch screen's keyboard shrinks the visual
viewport, not the window a fixed layer and `vh` measure against, so a dialog centred in the window
(Edit Outline on an iPad) sat half under the keyboard, and moving the page or dragging the sheet put
it further under. While the visible area is smaller than the window (`visualViewport` height or
offset differs by more than 1 px), the dialog's dim layer covers just that visible band, following
its every resize and scroll, so the card centres in it and a phone sheet docks on top of the
keyboard. The panel is capped to the band (a card 1rem clear of each edge, a full-width phone panel
all of it) and scrolls inside the cap, over its own `max-h`; a sheet dragged taller stops at the
cap. The field being typed in is scrolled back into view inside the panel as the band changes.
When the keyboard goes the dialog returns to its own placement. With the whole window visible
(any desktop) nothing changes (`useVisualViewportBand`, `Dialog`).

**A dialog opened by touch takes focus on itself, not its first control.** With a keyboard or
mouse, an opening dialog focuses its first control so typing and Tab work at once. On a touch
screen (a coarse primary pointer: phones and tablets) that same focus highlighted the first control
(the card panel's type picker) and could raise the keyboard for a text field nobody tapped, so the
dialog panel itself takes focus instead: screen readers still land inside the dialog, and Tab still
moves into it. A field a dialog deliberately focuses (`autoFocus`, a rename box) keeps its focus on
every device (`useFocusTrap`).

**Focus never falls to the page under an open dialog.** A dialog that closes hands focus back to what
opened it; when that is gone (a template card that left the list once its rule was saved) or was the
page itself (a tap on the dim, which focuses nothing, before a Discard Changes? that was then
cancelled), focus goes to the dialog on top of those still open instead. While dialogs are stacked,
only the top one takes back focus that a control swapped out inside it dropped (Save Rule turning into
Saved), so it never jumps to a dialog behind (`useFocusTrap`).

**Back closes a sheet that holds work.** A phone sheet that opts in (the rule builder's rule drawer and
step drawer) takes an entry in the browser's history while it is open, so Back (Android's, an iPhone's
swipe, the browser's) closes it the way a swipe down does, asking Discard Changes? first where it would,
instead of leaving the page and dropping the work. Kept open after asking, it takes its entry again; closed
any other way, it steps back off its entry, so the next Back does what it did before the sheet opened.
Sheets that close together (the rule drawer with its step drawer over it) step back off every entry they
took, and an entry left by the page before a reload never passes for a sheet open now
(`Dialog`'s `closeOnBack`, `useBackCloses`).

**The keyboard never hides the caret.** The on-screen keyboard shrinks the visual viewport, not
the page, and the canvas never scrolls, so a label edited low on a phone was typed behind the
keyboard. While a text field inside the canvas has focus, each visual-viewport change re-checks
the caret: below the visible area (less a 24px margin) the canvas pans up by just the overlap
(`useKeyboardAvoidance`). Any touch screen, a tablet as a phone (`hover: none`, or a phone's width). The pan stays when the keyboard closes. Bringing an element into view (`scrollIntoView`: a new element on a phone, a label growing as it is written) keeps it in the band above the keyboard too, ending 24px above it, so it is never revealed into the strip behind the keyboard. A field in a popover, menu or floating panel stays in view too, by moving its surface ([On-screen keyboard](../004-interface-design/tooltips-hover-cards-popovers.md#on-screen-keyboard)).

**Haptics.** On a touch screen with a Vibration API (Android; Safari has none, so iOS stays silent)
the editor gives a short buzz for what a finger cannot see land (`../packages/workbench/src/lib/haptics.ts`): **press** (15ms)
when a long-press opens its menu or holds a path node, **snap** (8ms) once as a move catches an
alignment guide (not again while it stays on it), **delete** (a double pulse) when a selection is
deleted. Never with a mouse.

**Safe areas.** The edge chrome clears the device's safe-area insets (`../packages/ui/src/safe-area.ts`): the
header below the top inset and past the side insets, the tab bar above the home indicator and past
the side insets, the strip's row and the bottom-right cluster past a landscape notch. Inline
`env(safe-area-inset-*)` styles, at least the chrome's own gutters. The editor does not set
`viewport-fit=cover`, so the insets are 0 today and nothing moves; the rules keep the chrome clear
the day it goes edge to edge.

## Out of scope (next iterations)

- **Comments inbox / mentions**: comment threads exist per-element but there's no aggregated view yet. A cross-project inbox is sketched for assigned actions in [Assigned actions](../012-collaboration/assigned-actions.md) and not built either.
- **Per-user grants**: a project is private, shared via a per-link role, or in a team's shared library. Teams shipped ([Teams](../013-workspace/teams.md) + [Team shared projects](../013-workspace/team-shared-projects.md)), but every member can edit every team project; there are no per-project per-user grants.

Realtime merges concurrent edits to different elements ([Realtime conflict resolution](../012-collaboration/realtime-conflict-resolution.md)). There is no field-level CRDT for two people editing the SAME element: the advisory selection lock above makes that case rare, and when it happens it stays last-writer-wins.

The image exports (PNG / SVG / PDF) honour the tab's theme: per-element colours, or the same `defaultFillColor` / `defaultStrokeColor` / `defaultTextColor` the canvas uses for elements that defer to the theme, plus the tab's background colour. Above it, a live preview shows exactly what Download produces. To a screen reader it is one picture (`role="img"`), named "The tab as it will download", never the drawing's every word. An iOS-style toggle in the dialog tunes the image output: **Background Pattern** (on by default; paints the tab's backdrop pattern (grid, dots, …) via `backgroundPatternTile` in `canvas-backgrounds.ts`, shared by the SVG and the PNG/PDF rasteriser). A PDF prints at the size the tab shows: its page is the SVG export's CSS size at 0.75 pt per px (`pageMedia` in `@liveworkspace/vector-export/pdf-page-size`), drawn as vectors with real text ([Vector PDF](../../../../liveworkspace/docs/specs/013-export/vector-pdf.md)), and a page past the PDF limit of 14400 pt (`MAX_PDF_PAGE_PT`) shrinks uniformly to fit it. The PNG (and a PDF page the vector writer can't draw) draws at 2x, lowered for a big tab so the canvas stays inside what every browser can draw: no side past 16384 px (`MAX_EXPORT_CANVAS_SIDE`) and no more than 16,777,216 pixels in all (`MAX_EXPORT_CANVAS_AREA`, the iOS Safari limit), since a canvas past either comes out blank (`exportScale`, shared in `@liveworkspace/model-core/export-canvas`).
