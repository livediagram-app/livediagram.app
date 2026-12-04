# One Explorer, and content in Durable Objects

The calls, types and tokens are in [one-explorer-contracts.md](one-explorer-contracts.md); the service is
[index-service.md](index-service.md).

The four apps (livediagram, liveplanner, livedocuments, livedesign) share one Explorer over one index on
liveworkspace.app: one set of folders, Trash, sharing, Recent, History and Inbox, so a folder can
hold a Canvas, a Plan, a Document and a Design, and an Explorer fix is made once. Each item's content lives
in its own Durable Object in its app, not in D1. This replaced a copy of the Explorer per app, each over its
own D1 database. It builds on the RFC "Move document content from D1 to
per-document Durable Objects" (livediagram discussion #508), and goes one step further: the small
index that RFC keeps in D1 leaves the apps and lives once, on liveworkspace.app.

## What each app calls its things

| App           | One item is a | Its Durable Object |
| ------------- | ------------- | ------------------ |
| livediagram   | Canvas        | `DocumentRoom`     |
| liveplanner   | Plan          | `PlanRoom`         |
| livedocuments | Document      | `DocumentRoom`     |
| livedesign    | Design        | `DesignRoom`       |

The names are used in the index rows and in what people see. livediagram's Durable Object keeps its
historical class name, `DocumentRoom`, which the migration from the historical livediagram.app writes into
(docs/migration.md at the repository root).

## The shape

```
                 liveworkspace.app
   ┌─────────────────────────────────────────────┐
   │ accounts   people, guests, teams, tokens    │
   │ index      items, folders, sharing,         │
   │            opens, Trash,                    │
   │            comments, actions, Inbox         │
   │ grants     short-lived "may open item X"    │
   │ explorer   the UI, as a package, and the    │
   │            one Explorer page, /explorer     │
   └─────────────────────────────────────────────┘
        ▲ register / rename / move     │ grant
        │                              ▼
   livediagram.app   liveplanner.app   livedocuments.app   livedesign.app
   the Explorer link opens liveworkspace.app/explorer?from=<app>, filtered to this app or All
   one Durable Object per item: tabs, elements, change log, presence
```

### 1. The index is the only record of where an item is and who can reach it

liveworkspace keeps one row per item: id, app, title, owner, team, folder, Trash
state, created, updated, last opened, and its share links and the people it is
shared with. Folders are not per app: a folder can hold a Canvas, a Plan, a Document and a Design.

The Durable Object never keeps its own copy of any of this. Renaming in the editor writes the
index. Moving, sharing, trashing and restoring happen only in the index. That removes the
"feed D1 from every object" problem the RFC reply called the bulk of the work: the only things an
app pushes are its content-derived summary (see 5). Its preview is drawn on request and kept by
liveworkspace ([previews.md](../006-media/previews.md)).

Search is title and folder search over the index. It does not search inside content.

### 2. Who may open an item: short-lived grants

When the editor opens an item, it asks liveworkspace for a grant: a token signed by the index
naming the person (or guest), the item, the app and the access (view, participate or edit), valid for
ten minutes. The app's Durable Object checks it against the index's published keys without calling
liveworkspace, and the editor asks for a fresh one before it runs out. Share-link visitors get a grant from the link. Removing someone's access takes effect
within those few minutes.

Because the index decides access, including team access, each app's copy of the teams (the mirror
added this month) is no longer needed and goes away.

### 3. One identity for guests across every app

A guest's id is not kept in an app's own browser storage, which other sites cannot read and which would make the
same person a different guest on each site. Guests live in liveworkspace accounts: the first
time an app needs an identity, it sends the browser through liveworkspace.app (a quick redirect, the
same hand-off sign-in uses), which keeps a long-lived guest identity there and hands the app a guest
token. Every app gets the same guest. Signing up keeps the guest's items: the guest becomes the
account.

That first visit costs one redirect, once per browser per app. Opening an item without any identity
(a share link, an embed) needs no redirect: the link grants view access on its own.

### 4. The Explorer is built once, by liveworkspace.app, and shown at every app's address

`@liveworkspace/explorer` is a package in liveworkspace holding the whole Explorer UI and its client
for the index API. The page is built once, by liveworkspace.app, and shown at liveworkspace.app/explorer and
at each app's own `/explorer` (see [The Explorer on each app's address](#the-explorer-on-each-apps-address)).
The page wears the colours of the app the person came from, its header shows the
liveworkspace logo and then that app's logo (which leads back), and the header's **scope toggle**, beside the account
menu, shows "this app's items" or "All Apps" (Work Tracker 1571). It is the one place the scope changes: no pane,
toolbar or Library page draws a switch of its own. Switching re-scopes every view in place, and the choice holds from
page to page of the Explorer (site.md "Which app"). Reached on liveworkspace.app from no app (its account menu's
**Explorer**, say), it is in no app and shows every app's items, with no scope toggle at all (there is no app to narrow
to, so no "liveplanner | All Apps" switch names one the person never chose), and a first run there greets the person to liveworkspace ("Welcome to
liveworkspace."), never to the app whose starts it shows. While the app's welcome is still loading it reads
"Welcome.", never a gap where the name goes. Opening an item goes to its app. The page is described in [site.md](../010-site/site.md#the-explorer-explorer).

Under All Apps each row, card and History entry wears its **app's mark**: the app's logo, the Living Prism, drawn at
rest in the app's accent with each face at its own opacity (`BrandGlyph` from `@liveworkspace/brand`), never a
letter. Its title and a screen-reader label say "<Kind> in <app>". It is a stateless drawing with no gradients or
motion, so a list of thousands pays for paths only. Wherever the Explorer names another app (the Details view's Type
cell, a folder's "isn't empty" note and its counts), it is that mark, never a coloured dot.

Every ⋯ menu (a row's, a card's, a folder's, the panel's) opens below its trigger, or above it when there is no room
below. When it fits on neither side (a long menu from a card halfway down a short window) it slides up until its
last row is on screen, over its trigger; one taller than the window keeps to the window and scrolls. A menu never
runs off the page, so every verb on it can be reached.

Every ⋯ menu is portalled to the page's body, outside every landmark, so each stands in a named region of its own
(named as the menu is, "Actions for <name>"), and so does a filter chip's list of choices ("Edited filter"): axe's "region" rule finds nothing outside a landmark and a screen
reader's landmark list reaches the open menu. The search box is a search landmark ("Search your work") for the same
reason: the bar's and the hero's sit outside the Explorer's main, and a host may give the Explorer no header of its own.
Both boxes are launchers of the host's Search panel (site.md "Search", Work Tracker 1574), never an inline search.

The Details view is a table to assistive technology, following the WAI-ARIA sortable table pattern: a table named
"Folders and <kind>" (folders and plans), a header row of column headers (Name, Type, Comments, Access, Size,
Created, Updated, and the ⋯ column, named Actions for a screen reader and blank on screen), each holding its sort
button, the sorted one carrying `aria-sort`; then a row group of one row per folder or item, its name cell the row's
header and every other a cell. A column hidden at the pane's width is hidden from both its header and its cells.
Its rows are windowed, so each says where it stands (`aria-rowindex`, the header row being 1) and the table how
many there are (`aria-rowcount`: every row while the list is whole, -1 while more are still to load). Nothing on
screen changes: the roles sit on the same grid of boxes.

Creating is aware of where the person came from: New from liveplanner makes a Plan, from livediagram a
Canvas, and so on. On liveworkspace.app in no app, where the list shows every app, New (the hero's and the pane's
Create) is a menu of every app's kind, each with its logo and its app's name; New Folder sits beside them where the
view takes one. Words about the person's whole collection follow the list: under All Apps they are **files** ("12
files", "Keep your files safe"), and the hero asks "what are you working on today?"; words about one item keep its
app's kind. In no app, where New offers every app's kind, the Explorer's own sentences say **files** too (the
Default Folders dialog, Use as Default, a folder's Delete words), never the kind of the app New would make by default;
what one app makes or keeps keeps that app's word (an import's line, Offline's tile). Help follows the same rule:
in no app the view Help button and the help in Search are liveworkspace.app's own
Explorer articles (site.md "Help": the overview, Folders, Teams, Moving Work, Sharing Across Apps and Guest or
Account), never one app's, which would speak of its kind alone; the Share dialog's help is always the item's own
app's. It goes to the app's new-item route, where the app creates the Durable Object and
registers it in the index in one step, then opens it.

An empty folder says "Add a <kind> or a subfolder", so its New is a menu of both, New <Kind> (each app's kind in no
app) and **New Subfolder**, as the header's Create is; elsewhere the empty state's New makes the kind alone.

#### The way back

A page below another (a folder, Recent) leads its title with **Back**, the back bar's
chevron (`BackChevron`, back-bar.md "The header chevron"), and has no breadcrumb row (owner, 2026-12-01). Back returns
to wherever the person came from, the browser's Back, while there is somewhere behind (a page of this site, or one that
linked here); a page opened fresh steps up to the level above instead. A top level (Home, My Work, a team's page) has
none. The editor's side panel keeps its back bar.

#### The page's width

The Explorer is an app, not a reading page, so it fills the window at every width (Work Tracker 1568): no centred
column, no cap. The header runs edge to edge with the page under it, the sidebar (16rem) is pinned to the window's
left edge under the header's logo, and the pane takes everything to its right. Before, the whole page sat in a
centred 80rem (1280 px) column, so a 2560 px monitor showed it in half the screen with the sidebar floating mid-page.
One rule in one place (`ui/classes.ts`'s `EXPLORER_MAIN`, which the skeleton shares so nothing jumps).

The pane is a size container, and what is in it follows the pane's width, not the window's (the sidebar takes its
share):

- **Cards** (a folder's Cards, Offline's folders, the skeleton) add columns as the pane widens (`CARD_GRID`): two
  below 40rem (a phone, a small window), three from 40rem, four from 64rem, five from 84rem and six from 104rem. So a
  1280 px window shows three, 1440 px four, 1680 and 1920 px five, and 2560 px six. A card's picture keeps its height,
  so a wider card shows more of its picture's letterbox, never a taller card.
- **The Assets tab's tiles** (Images, Shapes and a space's Library items) do the same on their own steps:
  the Gallery from two to six across, shapes and items from two to eight.
- **Home** is one column below 60rem, and from there Continue and Pinned over the main and side columns, the main
  column 8 of 12 parts and from 120rem 9 of 12 ([Home's layout](#homes-layout)).
- **Lists** (Details, List, Shared With Me, Invites, Inbox's list) run the pane's width up to a 1920 px window, as
  Linear's and Drive's do: their name column takes the room and the Details view shows more columns as it widens.
  From 72rem the Details view's data columns widen too (Type 8.5rem, Created 8.5rem and so on), so "Knowledgebase"
  or a full date shows whole while the name still has the most room. Past a 100rem pane (a 2560 px monitor) a list
  stops at 88rem (`WIDE_LIST`), so a row's columns stay near its name; the **Trash**, a name and two actions a row,
  stops at 64rem (`WIDE_TRASH`) so Restore and Delete Forever stay beside what they act on.
- **What is read or filled in keeps a readable measure** inside the wider pane (`READABLE`, 72rem, left-aligned
  under the pane's header): a team's People (the invite field, the list and its side cards) and Usage, and the
  Inbox's open message (48rem, centred in its reading pane). Lines of prose (Offline's note) stop at about 70
  characters.
- **Home's hero** runs the pane's width: its words on the left, the tiles under its Help and close at the right
  edge. Its backdrop's drawing is pinned beside the words (it shows once the hero is 80rem wide), and its stamps
  (livediagram's title block, livehuddle's LIVE · 5 HERE) to its bottom right corner, with the tiles. From 100rem
  the tiles' column widens to 44rem (an app's four stand in one row, All Apps' six stay three over three, wider), so
  the band between the words and the tiles is not left empty; the tiles' names stay at their small size in every
  column.

A phone and a window narrower than `sm` are unchanged: the sidebar is the drawer and the pane is the screen less its
16 px sides.

#### Home's layout

Home is a dashboard under its hero (owner, 2026-12-01, the approved Home redesign; it replaced the week-at-a-glance
timeline and rail of 2026-11-24):

- **The hero heads the pane, beside the sidebar**, not across the page above it: the sidebar runs from the header
  down, and the hero is the first thing in the pane, a rounded panel from `sm`. On a phone, where the sidebar is the
  drawer, it is a band flush to the screen's edges, as before. Its own layout follows its width, not the window's
  (a container query, `@4xl`, 56rem): the tiles stand in its right column once it is that wide, and under the search
  field below it.
- **The top row is fixed**: **Continue** on the left and **Pinned** on the right ([Home's dashboard](#homes-dashboard)).
  Neither moves.
- **Under it, two columns**: a wide **main** column on the left (8 of 12 parts, 9 of 12 from a 120rem pane, a 2560 px
  window) and a narrow **side** column on the right. The four movable widgets (**Recent**, **Inbox**, **Live Now**
  and **Most Used**) sit in them in the person's order; at first main holds Recent and side holds Inbox, Live Now and
  Most Used. Each widget has a **wide** and a **narrow** look and takes the look of the column it is in.
- **Equal heights, no gaps.** Panels side by side share one height: Continue fills to Pinned's (its preview takes
  what is left), and the main and side columns end level, the last panel of the shorter one reaching the bottom.
  Recent is the elastic one: it shows the whole rows of cards (or rows, narrow) that fit the height the other column
  gives it, never a cut card, and at least two rows (four in its narrow look). A column the person emptied (owner's
  choice A) is left out and the other column takes the full width.
- **One column** below a 60rem pane (a tablet, a phone, a narrow window): Continue, Pinned, then the main column's
  widgets, then the side column's, in the person's order, each in the look that suits the width (wide from 40rem,
  narrow below). On a phone Continue is compact (its preview over its words, the runner-ups left out), Pinned is a 3
  by 2 grid of small tiles, and Recent is rows.
- **Left off Home**: Shared With You Recently (it lives on Shared With Me) and Spaces (the sidebar lists them). New's
  items are not a section: what was made lately counts as activity for Continue and Recent.

#### What you can make, on Home's hero

Home's hero shows **what the app makes**: four small pictures, one per kind of work, each drawn in its app's brand
colour with its name under it (`WorkKinds` in `@liveworkspace/explorer`, fed per app from its `WORK_KINDS`; the
pictures are `@liveworkspace/ui/work-art`, the same miniatures every help centre draws a product's work with). Filtered
to an app it shows that app's four. Under All Apps it shows one per app, five tiles, that app's first kind in that
app's colour, named by the app's kind (Canvas, Plan, Document, Design, Space). Every app's set has the same layout,
size and spacing: from `lg` up the tiles stand two by two in the hero's right column; below `lg` they sit under the
search field, four across, a phone included (smaller there, so the hero stays short), inside the page's 16 px gutter.
All's five keep the same tile: below `lg` one row of five (so the hero is no taller than an app's, and no tile wraps to
a row of its own), a tighter 4 px gap and 11 px names below `sm` so the longest, Document, holds one line on a 390 px
phone; from `lg` three over two in the right column, the two centred under the three, each tile the same size. The same set shows on a first run, in the welcome's hero.

Each tile starts that kind of work: it is a link to the app's own New route with the template that makes it
(`/new?template=<template>`, the address the app's welcome uses), on the app's address (the host's `templateHref`;
without one, the host app's own `/new` on the same origin and another app's on that app's site). Hover lifts its edge
in the app's colour over `duration-micro`. The pictures are static SVG drawn in the page's light or dark look; nothing
is fetched to draw them. They took the place of each app's fan of template previews (`heroArt`, from the apps' hero
manifests), which differed in number and kind from app to app, showed only on a wide screen, and showed nothing under
All Apps.

| App           | Its kinds, and the template each starts                                                                                          |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| livediagram   | Flowchart (`flowchart`), Mind Map (`mindmap`), Whiteboard (`whiteboard`), Workshop (`blank-session`)                             |
| liveplanner   | Board (`kanban`), Sheet (`blank-spreadsheet`), Dashboard (`project-planner`, whose Overview tab is one), Form (`blank-form`)     |
| livedocuments | Article (`blank-article`), Slide Deck (`blank-slide-deck`), Infographic (`blank-infographic`), Poster (`event-poster`)           |
| livedesign    | Logo (`blank-logo`), App Wireframe (`blank-wireframe-phone`), Web Wireframe (`blank-wireframe-browser`), Photo (`photo-edit`)    |
| livehuddle    | Virtual Office (`virtual-office`), Team Pod (`team-pod`), Coworking Space (`coworking-space`), All-Hands Hall (`all-hands-hall`) |
| liveknowledge | Company Wiki, Team Handbook, Engineering Handbook, Runbooks: knowledgebase structures (`/new?structure=<id>`, 2026-11-21)        |

liveknowledge's kinds are pages a knowledgebase is often started from, each a template the fork carries from
livedocuments and each drawn as the article miniature until it has pictures of its own. Under All Apps the set is one
tile per listed app, six today, laid three over three at every width.

livehuddle's kinds are its four Spaces, in Popular's order: with Blank Space they are its whole catalogue
([templates by mode](../../../../livehuddle/docs/specs/007-editor/templates-by-mode.md)), and Blank Space is what the
hero's New Space makes. Each is drawn as its floor plan seen from above, its rooms and furniture as the template lays
them out, with a few people's avatars in it (an office of rooms either side of a corridor, a pod's desks beside its
team board, an open floor with phone booths, a hall's rows facing a stage). livehuddle's editor tests that each of
its kinds names a template its `/new` opens (`apps/editor/lib/explorer-work-kinds.test.ts`), so a kind never falls
through to a Blank Space.

#### Each app's backdrop, on Home's hero

The hero's words, pills, search and tiles are the same in every app; the **backdrop** behind them tells the apps apart
(`HeroBackdrop` in `@liveworkspace/explorer`). It follows the app the list is filtered to: under All Apps, and on
liveworkspace.app in no app, the hero keeps the dotted band. Which backdrop is whose, the heading's face and the
textures' measures are one theme (`@liveworkspace/explorer/hero-theme`, `APP_BACKDROP`), which every editor's start
header reads too ([The start header](#the-start-header-wears-the-same-theme)).

| App           | Backdrop                                                                                                                                                                                                                                                                                                                             |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| liveplanner   | **Board lanes**: four lanes run the band's full height, alternate ones a shade deeper, named at the foot from `md` with their counts ("TO DO · 4", "DOING · 2/3", "REVIEW · 1", "DONE · 12"); in the gap between the words and the tiles a card is mid-drag, tilted, over the dashed slot it will drop into. Picked in October 2026. |
| All Apps      | **Dots**: the brand-tinted band with a dot every 22 px, and a soft brand glow in dark. Also no app's.                                                                                                                                                                                                                                |
| livediagram   | **Blueprint**: engineering paper, a fine 24 px grid with a heavier line every five squares, crop marks in the band's corners, a dimension line in the gap between the words and the tiles, and a drawing's title block ("HOME · SHEET 1 OF 1", "1:1") in the bottom right. Navy in dark.                                             |
| livedocuments | **Typesetter**: warm paper with an 8 px baseline grid, the heading set in serif, and a large pilcrow (¶) behind the tiles' edge.                                                                                                                                                                                                     |
| livedesign    | **Shape kit**: a few bold primitives placed like a composition in progress: a circle (selected, with handles) and a square turned on its corner in the gap, a triangle beside the pills, a quarter disc in the bottom left and a ring in the bottom right.                                                                           |
| livehuddle    | **Huddle**: a room's voice: rings every 28 px spread from the band's top right corner, fading into the paper as they go; in the gap a round table seen from above, its seats taken and the one speaking ringed, a speech bubble over them, and a pill in the bottom right ("LIVE · 5 HERE").                                         |
| liveknowledge | **Tree**: plain paper with an index's two ruled hairlines down the left edge; in the gap a page with three pages under it, joined the way a page tree joins them. The heading keeps the page's own face. In a start header: the paper, and the page with two under it in the gap.                                                    |

The textures (dots, lanes, grid, baseline grid, rings) and the corner pieces run the band's full width at every size. The pieces
drawn in the gap between the words and the tiles show only from `xl`, where that gap is wide enough that they never
touch the words; the title block, the triangle and the huddle's pill show from `lg`. The serif heading is the system's serif (`ui-serif`,
Georgia, Times New Roman), so no font is fetched for it. Every backdrop is static SVG and CSS in the brand ramp, with no
motion and nothing fetched; it is hidden from screen readers and takes no pointer events.

#### The start header wears the same theme

Every editor's start panel (each product's start spec, "The header band") draws its header over the app's own
backdrop, redrawn at a header's height (`StartHeaderBand` in `@liveworkspace/workbench`): the same texture at the
same measures (the huddle's rings at half their pitch, to fit), the corner pieces, and one gap piece (the dragged card, the dimension line, the pilcrow, the selected
circle, the round table), with a title mark before the title holding the motif as one glyph and the title in the
hero's face (`startHeadingFace`: serif for the Typesetter). It reads the theme, never the hero's art: the hero paints
in the brand ramp under the chrome's light or dark class, the start header in the start palette (the app's own
light or dark colours, never the tab's theme). The All Apps dots are no app's, so no start header shows
them.

Dialogs that are an app's main screens (Automations, Share) wear the same band as a header of their own, in the brand
ramp and at the start header's height, mark and title: [The dialog hero header](./dialog-hero-header.md).

#### Home's dashboard

Under the hero, Home is one dashboard (`HomeDashboard` in `@liveworkspace/explorer`, its parts in `explorer/home/`):
two fixed panels, then four widgets the person arranges. The same in every app's Explorer and on liveworkspace.app;
the editors' panel keeps its own Home ("The editors' panel's Home" below), and a first run shows its starting points
in its place, as it does for the rest.

**Each item shows once**, in the top-most section that wants it: Continue, then Pinned, then the movable widgets in
the person's order (the main column top to bottom, then the side column's). Pinned always keeps what is pinned, so
Continue's runner-ups skip pinned items, and Recent, Live Now and Most Used leave out whatever a section above them
shows, each filling to its size from the next items in its own order. The Inbox lists messages, not items, and is
not part of it. The rule is one pure function (`homeDashboard`, `home/dashboard.ts`), run once per change of its
inputs, never per render; a CPU-time guard keeps it linear.

##### Continue

The top row's left panel: the one thing the person was last on.

- **Which.** The item they last opened or made, whichever is later (an item made and never opened counts from when
  it was made): from Recent's first page and New's items (`newest`), both in Home's one read, and Offline's opened
  items where the Explorer reads them. A pinned item is never Continue's: it is one click away already.
- **The card.** Its real preview (the host's thumbnail, `renderThumbnail`) large on the left, filling the panel's
  height; on the right its kind and app ("Canvas · livediagram", the app's mark before it), its name, where it lives
  ("Design Team"), when it was opened or made ("Opened 12 minutes ago"), and who is in it now: the people in its
  live call ("Priya and Sam are here", their faces over the preview's corner), or else who edited it last when that
  was someone else, from Live Now's read ("Edited by Priya 5 minutes ago"). **Continue** opens it. The tab the person
  was on is not kept anywhere per person today, so Continue opens the item as any open does (its editor's own last
  tab in that browser), and the card says nothing about a tab. Its ⋯ menu is the item's.
- **Before that.** Up to three runner-ups under it on a pane at least 72rem wide, the next items by the same rule
  (pinned ones skipped), each a small row with its thumbnail, name and when, under a rule and with no label of their own (owner 2026-12-01).
- **Nothing to continue** (nothing opened or made yet, or only pinned items): the panel is left out and Pinned takes
  the top row's width.

##### Pinned

The top row's right panel: up to six items the person chose (`PINS_MAX`), in their order, as tiles with a preview.

- **A tile** is the item's preview with its name (the app's mark before it) under it; the whole tile opens the item.
  A pinned item in a live call, or edited by someone else in the past hour, wears a small red **Live** mark on
  its preview's corner ("2 in the call" for a call), its tooltip saying who. Hovering (or focusing) a tile shows
  **Unpin** (×) on its corner; its ⋯ menu and right-click are the item's.
- **Nothing pinned** draws Pinned's empty panel (below). **Empty places** beside a pin show as dashed tiles, "Pin from
  any item's menu", so the panel always shows six places (three by
  two). The heading says how many are used ("4 of 6").
- **Pin and Unpin.** Every item's ⋯ menu has **Pin to Home** (or **Unpin from Home**), in every view, the panel's too;
  Recent's cards carry a pin button (filled when pinned). Any item the person can open can be pinned, a Viewer's and
  one reached through a link included: pins are the person's own and change nothing about the item. A pin the
  person can no longer open (a team left, a link lapsed, the item in the Trash or Archived) is not shown, and counts
  towards the six only until a new pin needs its place (it is dropped then) or the item is gone for good.
- **Pinned is full.** Pinning a seventh opens a centred dialog (the shared `Dialog` with its illustrated header,
  `pinsFullHeroArt`): "Pinned is full", "You can pin up to 6 things. Choose one to unpin to make room for <name>.",
  the six pins as a radio list (thumbnail and name), and **Replace <name>** (disabled until one is chosen) and
  **Cancel**. Replace takes the chosen pin's place, keeping its position. The index enforces the six (a second tab
  pinning at the same moment gets `pins_full`, which opens the same dialog).
- **Reorder.** **Reorder** at the heading's right turns on reordering: each tile shows a grip and Move Earlier / Move
  Later buttons (keyboard and touch), and tiles drag into place (a pointer drag, the others sliding aside; under
  reduced motion they jump). **Done** saves the order; Escape puts it back. In one column (a phone, a narrow pane)
  there is no grip: the buttons move the tiles, as a drag on a small tile would fight the page's scroll.
- **Loading** draws six tile placeholders. **A failed read** keeps the panel with "Couldn't load your pins." and Try
  Again.

##### The movable widgets

Recent, Inbox, Live Now and Most Used, each a panel (`DashPanel`) in the main or side column. Each has a wide look
(in the main column, or one column from 40rem) and a narrow one (in the side column, or a phone).

- **Heights.** The two columns end level: the last widget in each column stretches to meet the other. A list widget
  beside Recent keeps the height of its full list (`home/rows.ts`) whatever it is left with, so Recent's size never
  depends on what the lists above it took (Recent fits to its height, and they fill after it).

- **Recent.** What the person opened or made lately and no section above shows, newest first, up to 24. It takes
  only the items it has room to show, so the widgets after it get the rest.
  - Wide: app filter chips (All, then one chip per app with items here, each the app's prism mark and its logotype,
    "live" in the app's colour, with how many as the shared count pill, `CountBadge`: neutral, brand on the chosen
    chip, in both looks) over a grid of preview cards (the card grid's columns), showing only
    the whole rows that fit the panel's height. Each card is the item's preview, its name, "Opened 2 hours ago · My
    Work", its ⋯ menu and a pin button. The chosen chip is kept in this browser.
  - Narrow: rows (thumbnail, name, when and where, pin button), and the filter as a compact row of app marks.
  - Under one app's filter (not All Apps) the chips are left out: every item is that app's.
  - **See All** at the heading's right opens the Recent view.
- **Inbox.** The person's Inbox, newest first, from the Explorer's one Inbox read (no request of its own).
  - Narrow: the newest four, one line each: the sender's avatar with a small badge for the kind (a mention, a reply,
    an access request, an action), the line ("Priya mentioned you in Q1 Roadmap"), an unread dot, and when.
  - Wide: the newest eight in two columns, each with its snippet under the line.
  - The heading says how many are unread ("3 new"); **Open Inbox** at its right opens the Inbox. Clicking a message
    opens the Inbox with that message chosen, scrolled into view and highlighted (the `?at=` arrival, inbox-notices.md).
  - On livehuddle, which has no Inbox, the widget is left out.
- **Live Now.** Items in any of the person's spaces (My Work and each team) edited in the past hour, which
  the heading says (**Past Hour**). There is no window to choose.
  - Each row: thumbnail, name (the app's mark before it), and who: the people in its call now ("Sam, Jo and Alex in
    the call", with **Join** opening the call), or who edited it last and when ("Alex edited 8 min ago", their face).
  - Narrow: a list. Wide: a two-column grid.
  - Narrow: up to four rows; wide: up to eight (the index answers at most twelve, `LIVE_NOW_MAX`). With none left
    after the sections above, its empty panel (below).
  - Only what the person may see: their own space and the teams they are in (never an item reached only through a
    link, never another person's); the app filter applies.
- **Most Used.** The items opened most over the last 14 days and not shown above, ranked, each with its day chart
  (`DayChart`, as before: 14 squares, today on the right, filled in the item's app colour against the busiest day
  across the list) and how often ("31 opens").
  - Narrow: up to five rows, the chart beside the name. Wide: up to eight rows in two columns, larger charts.

##### Widgets you add

Three more widgets wait in **Add Widget**, offered only while the layout is edited: Home never shows them until the
person adds one. Each takes the same panel, the wide and narrow looks and the column heights as the four above, moves
the same way, and has **Remove** beside its moves. They stand apart from "Each item shows once": each shows what it is
set to show, whatever the sections above already hold, and takes nothing from them.

- **My Cards.** The open cards assigned to the person in every plan (liveplanner's cards; an action on another app's
  element is the Inbox's), from the Explorer's one Inbox read: no request of its own. A card in its board's done
  column is left out. Soonest due first (past due leads, in red, with "Due" in its words so it never rests on colour),
  then the undated by when they last changed. Each row: the card type's glyph, its number ("WI-100"), its title, its
  column as a coloured dot and name, its due day, and its plan ("Work Tracker · Board"). A row opens the card on its
  board in liveplanner. The heading counts them, with how many are past due ("12 · 3 overdue").
  - Narrow: up to five rows. Wide: up to eight in two columns.
  - Empty: a board with a ticked card, **Nothing assigned to you**, "Cards assigned to you in any plan land here,
    soonest due first."
  - Offered wherever the Explorer reads the Inbox, so not on livehuddle; signed in only.
- **Folder.** One folder's items, chosen when it is added (the folder picker, every folder of My Work and the
  person's teams) and changed with **Change Folder** at its heading. The heading is the folder's name with its
  team or My Work, and **Open** opens the folder. A person may add several, each its own folder (at most four).
  - Its items, last changed first, from one items read of the folder (`GET /items?folder=`), its subfolders as a
    quiet line under them ("3 folders inside"). The app filter applies.
  - Wide: preview cards in a grid (thumbnail, name, when it changed), up to eight. Narrow: rows (thumbnail, name,
    when it changed), up to five.
  - Empty: an open folder, **This folder is empty**, "New items saved here show up on Home." with **Open Folder**.
  - A folder deleted or out of reach: **This folder is gone**, with **Change Folder** and **Remove**. Outside Edit
    Layout, Change Folder and Remove save the layout at once.
- **Ask Knowledge.** A search over one knowledgebase the person can open, chosen when it is added (the person's
  knowledgebases, most recently opened first) and changed with **Change Knowledgebase**. The heading is the
  knowledgebase's name; **Open** opens it.
  - A field ("Search Engineering Handbook or ask a question"). Typing searches its pages as the knowledgebase's own
    search does (`GET /api/documents/<id>/search`, page titles first, then passages, verified pages preferred), a
    quarter second after the last key, the earlier request cancelled. Each result: the page's title with the words
    marked, its trust (**Verified** with a tick, or **Needs Review**), and its passage. A result opens the page.
  - **Ask** (Enter on the field) opens the knowledgebase's Ask with the question asked (`?view=ask&ask=`), in this tab.
  - Before typing: up to five of the knowledgebase's pages, verified first, as starting points. Wide shows results in
    two columns; narrow, one, up to five.
  - Read from liveknowledge's API as the person, through the same caller the Inbox's verbs use (`InboxActions.api`,
    [Inbox reading](inbox-reading.md) "Acting in place, in every app, for every app's threads": on another app's address, the workspace token traded for
    liveknowledge's). A knowledgebase gone or out of reach says so, with **Change Knowledgebase** and **Remove**.
  - Offered signed in, wherever the page reaches liveknowledge's API that way (so not on livehuddle).

**Add Widget** sits in the bar over the widgets while editing, beside Reset. It opens a centred dialog with its own
header art: a card per widget (its picture, name, one line of what it shows, and **Add**). A widget already added is
marked **Added** (Folder and Ask Knowledge stay addable for another folder or knowledgebase). Adding one that needs a
choice goes straight to its picker; the widget then lands at the top of the side column (the main column when the
side column is hidden), slides in, and is announced. Done saves it with the rest; Cancel and Escape drop it.

##### Empty panels

A panel with nothing in it is never a bare line of text: it draws a small purpose-made picture (inline SVG in the brand
palette, its own in light and dark, `home/DashEmpty.tsx`), a short headline, one line of help and, where one helps,
an action. Each stays compact, so the panel keeps the height its place gives it and the columns still end level.

| Panel     | Picture                                   | Headline                    | Help                                                                          | Action                                        |
| --------- | ----------------------------------------- | --------------------------- | ----------------------------------------------------------------------------- | --------------------------------------------- |
| Pinned    | cards fanned out, a pin in the front one  | Keep your go-tos close      | Pin up to six from any item's ⋯ menu, or with the pin on a card in Recent.    | **Pin "<Continue's item>"** when there is one |
| Inbox     | an open tray, a tick over it              | You're all caught up        | Mentions, replies and anything assigned to you land here.                     | none (Open Inbox is in the heading)           |
| Live Now  | a quiet screen with a calm pulse, a clock | All quiet right now         | Nothing else was edited in your spaces in the past hour.                      | none                                          |
| Most Used | day bars growing, a star on the tallest   | Your favourites gather here | What you open most over two weeks rises to the top, with a chart of each day. | none                                          |
| Recent    | a stack of cards and a clock              | Nothing more to show        | What you opened lately is already above. Recent lists every one.              | **See All Recent**                            |

A short Recent in a tall panel fills the room under its cards the same way ("More lands here as you work"), once at
least 200px is left. A failed read keeps its plain line with what to do.

##### Edit layout

**Edit Layout**, at the right of the row over the widgets, turns on arranging. It is there only with two columns (a
pane 60rem and wider): in one column (a phone, a narrow pane) the button is left out, a pane that narrows while
arranging leaves it without saving, and the saved layout shows in its stacked order (main, then side). Pins are
still pinned, unpinned and reordered there.

- Each widget shows a grip and its buttons: **Move Up**, **Move Down**, and **Move to Main** or **Move to Side** (by
  keyboard and touch, each a real button with its name and tooltip). Dragging a widget by its grip moves it within
  its column or to the other one, the others sliding aside to show where it lands (a pointer drag; under reduced
  motion nothing slides). Only the dragged panel moves per pointer move; the widgets re-render only when the drop
  place changes, and on drop.
- **Done** saves; **Reset** puts the default back (main: Recent; side: Inbox, Live Now, Most Used; every added
  widget removed); Escape leaves without saving.
- A column may be emptied; the other then takes the full width. Continue and Pinned never move.
- **Saved.** Signed in, to the account (`PUT /home-layout`), so it follows the person to every device and app, read
  back in Home's one read; as a guest, or where the Explorer reads only this browser, in this browser's
  localStorage. A layout saved before one of the four movable widgets existed takes it into its default column; an
  added widget is only ever where the person put it.

##### Screen readers and keys

Each panel is a section labelled by its heading. Pinned's tiles and Recent's cards are links named by the item;
their pin buttons say what they do ("Pin Q1 Roadmap", "Unpin Q1 Roadmap", with `aria-pressed`). In Edit Layout and Reorder every move is a button, and each move is announced
("Live Now moved to the main column").

##### The read

Everything Home's dashboard shows rides on Home's one items read: `dash=1` beside `used`, `newest`, `mine`
and `any` ([contracts](one-explorer-contracts.md#homes-dashboard)), so the dashboard adds no request on page load.
The index answers the person's pins (each a primary-key join, at most six), Live Now (each space walks its own live
index newest edited first and stops at twelve), the saved layout, and then, in one more statement, the live calls of
every item in the answer. The Inbox widget reads the Explorer's Inbox, which
the sidebar's count already reads. Pins are read on their own (`GET /pins`) only where an item's menu needs them away
from Home.

#### Offline on Home

Where the Explorer reads this browser's store (an app's own address), the items it keeps are merged into Continue's
and Recent's candidates by the same rule (opened or made most recently first), each an Offline card or row with
Offline's own menu. They cannot be pinned (a pin is kept by the index, which does not know them).

#### Home's first run

A first run (the host's welcome, nothing the person can open yet) shows **Start Blank**, **Popular Templates** and,
for a guest, **Already Have Work?** under the hero (`HomeWelcome`). Its layout follows its own width (a size
container), never the window's, so it is composed on a wide screen rather than stretched (owner, 2026-12-01):

- **Below 72rem** one column, in that order: the blanks in a grid (two across, three from 36rem, so six blanks are
  two full rows), the templates two across and four from 56rem.
- **From 72rem** (a 1920 px window) two columns: on the left a rail (22rem, 26rem from 120rem) holding Start Blank
  as rows (a thumbnail at the left, the name and description beside it) with Already Have Work? under it; on the
  right Popular Templates, four across over two rows. A template's picture keeps the card's proportions (2:1) as
  the card widens, so the drawing grows with it rather than sitting small in a wide band.
- The sections are written in reading order at every width; only the grid places them.

#### Nothing on Home

When every section is empty (nothing to continue, no pins, nothing for Recent, Live Now or Most Used, and an
empty Inbox), Home draws none of their headings and shows one calm empty
state for the whole view under the hero (or the page header): the clock glyph, "No plans yet", "The plans you make,
open or have shared with you gather here.", and **New Plan** (each app's kind; under All Apps the app picker's New),
which makes one where the header's New does. It waits for every read: while any is out, each section shows its
placeholders, so the empty state never flashes in before a section that has something. A failed read is not
"nothing": Recent says "Couldn’t load Home." with **Try again**, as above. A first run
(the host's welcome, nothing the person can open yet) shows its starting points instead, as always, and that
includes someone whose items are all archived or in the Trash (neither counts as something they can open), since
the welcome already offers a first action; this empty state is for a host without a welcome. The moment
anything arrives (an item made in another tab, a share), its section takes the empty state's place.

What a browser keeps offline belongs to its app's origin. On the app's address it is a view of the Explorer, Offline,
in the page and in the editor's panel alike; on liveworkspace.app, which can't read it, the sidebar links to
that view on the app's own address. On a phone (below `sm`) each of its rows puts Sync and its buttons on a line under
the title, so the title and its pill keep the row's width rather than being squeezed to nothing beside them.

#### A place that is empty here but not elsewhere

Filtered to one app, a folder (or My Work, a team) holding only other apps' items would read as empty,
and someone might delete it thinking so. It never does:

- **The place itself.** Once the app's own list comes back empty, the Explorer asks the place's first page across
  every app (one request, `useOtherApps`). If other apps keep anything there, the page shows, in place of "This
  folder is empty", a fan of up to three of those items' own cards, each edged in its app's colour and named,
  "This folder isn't empty", what it holds ("3 plans and 1 document", "at least …" when there is more than a
  page), a chip per app, **Show All Apps** (switches the filter) and **New <Kind>**. The editors' Explorer panel
  shows the same, sized for the pane.
- **Its card.** A folder card whose preview has none of the app's items is asked again across every app, in one
  request for all such cards on screen. With any, its mosaic shows those items faded under "N in other apps";
  the panel's folder card reads "N in other apps".

Deleting a folder never deletes what is in it (its folders and items move up a level), so this is about not
misleading, not about loss.

#### What a folder holds, at a glance

A folder's tile says what is inside without opening it (Work Tracker 1517), the same in every app's Explorer pages
and in the editors' Explorer panel, all drawn by one shared part (`explorer/FolderInside.tsx`):

- **App badges.** At the bottom right of a folder card's picture, a small row of overlapping round app logos, like an
  avatar stack: one for every app with at least one item anywhere inside the folder, its subfolders included, and
  whatever app the Explorer is filtered to. The host app's logo comes first, then the others by how many items they
  have. Up to three logos, then a "+N" chip. Each logo is the app's prism in its accent on a white (dark: slate)
  disc with a thin ring the colour of the card behind it, 20 px on a card, 16 px on the panel's cards, and 16 px
  just after the name (and its count) in a list or Details row, never pushed off into the next column.
- **Subfolders change the icon.** A folder holding other folders wears a stacked folder glyph (two sheets, one behind
  the other) wherever its folder glyph shows: the list and Details rows, the card's name line, the panel's card
  and a subfolder's tile in a parent's mosaic.
- **Empty means empty.** A folder with nothing in it at all (no item of any app, no subfolder) shows a muted,
  outlined folder and a quiet "Empty" in place of its mosaic (the panel's card: the same, its count reading
  "Empty"). A folder holding only other apps' items is never shown as empty (above).
- **Detail on demand.** Hovering the badges (a hover card, as every hint), focusing them or a long press on a touch
  screen names what is inside: "3 diagrams, 1 document and 2 folders" (each app's own kind; "at least" once the
  count reaches the cap). The badges carry the same words as their accessible name, so a screen reader hears them.
- **Access.** The counts come from the index for folders the person can reach (their own and their teams'), and only
  the items in those folders' scope count, so nothing hints at what the viewer cannot open. An app acting for a
  person (a token) sees its own app's count only.

The counts ride on the previews the cards already ask for (`GET /folders/previews`, one request per 60 cards, never
one per folder), as `apps`: each app's live items in the folder and every folder under it, the walk stopping at
1000 items per folder so a deep tree costs what one of a thousand does.

#### Cards on a phone

The Cards layout puts **two cards a row on a phone** (Work Tracker 1519), and more as the pane widens ([The page's width](#the-pages-width)):
one a row left most of a 390 px screen to empty picture and showed two folders a screen. Each card's picture is
144 px tall below `sm` (192 px from it) and the gap 12 px (16 px from `sm`). Compared on a 390 and a 320 px phone with
real folders: two across keeps the mosaic's tiles, the app badges and the names legible (a name cut to "Architect…"
at worst); three across cut names to a letter and its badges covered the mosaic, so it was left out. A folder card
with app badges keeps its mosaic's tiles above them (40 px at the picture's foot), so the badges never cover a tile.

#### The sidebar

Three groups, the same in every app's Explorer and on liveworkspace.app (`explorer/Sidebar.tsx`). A row with a tone wears its glyph at 16 px in its 24 px tile, so the glyph fills it (owner, 2026-11-24):

- **Overview**: Home, Inbox and Shared With Me.
- **Spaces**: My Work and its folders, each team and its folders, **Offline** and its folders (while this
  browser holds anything, [below](#offline-a-space)), and Invites while one waits. Inside a space the sidebar lists
  its folders and nothing else: a space's images, shapes, walkthroughs and Trash are tabs on the space's own page
  ([A space's tabs](#a-spaces-tabs), owner 2026-12-02; until then a folded **Library** row after the folders held
  them). New Team is a plain plus
  at the far right of the **Spaces** heading (owner, 2026-11-15), an icon button named "New Team" whose tooltip
  says so to a mouse or keyboard (never on touch); it shows where New Team's row did (signed in, with a
  `teamsHost`).
- **More**: **Recent** and **Archived**, each a row of its own (they span every space, so they belong to no
  space's tabs; the old global Library accordion that held them and the Trash is gone, Work Tracker 1551),
  then the host's own rows (liveworkspace.app's Offline link, below). (Its Timeline row and New count were retired
  in November 2026; an old `/explorer/timeline` address opens Home.)
- **No member counts.** A team's row carries no count of its members (Work Tracker 1554). Home's Spaces and the
  team's People tab still says how many are in it.

**A space opens and folds only when the person does it** (owner 2026-11-24, Work Tracker 1420: spaces opened on
their own, so the sidebar changed shape unasked and a space folded away came back open). A space's row (My Work,
each team, Offline) opens or folds only from the person's own act on it: its chevron (a click or a tap), Right and
Left in the tree, or a drag resting on it (below). Opening a space's page, a folder or an item inside it, from the
sidebar, a breadcrumb, an address or Back, never opens or folds a space, and opening one space never folds another
(this replaces "One space open at a time", owner 2026-11-15). Each space keeps its own state in this browser
(`liveworkspace:explorer-expanded`, in each app's own storage, so each app's Explorer remembers its own), restored on
the next visit; a space with no state kept starts folded, My Work too, and a team the person has left is simply
not drawn, its state ignored. Every open or fold is made to what this browser keeps at that moment, never to the
page's own older copy: another Explorer on the same origin (another tab, an editor's workbench frame) opens and folds
rows too, and a change written over a stale copy put back every space that copy still held open, so a space the
person had folded came back open on its own (owner, Work Tracker 1495). Another tab's change is heard (the `storage`
event) and drawn at once. Where storage can't be read or written, the page goes on from its own copy. If storage is blocked or empty the spaces start folded, without an error. Inside an
open space the folders down to the current folder open, so its row shows (that folder too, so its subfolders show),
this only ever adds, once per change of the rows a view needs, so a folder the person folds stays folded until the view (or
its place) changes (`rowsForView`, `useOpenCurrentRows`). Making a folder opens the rows above it, its space too, so
the new folder is in sight: the person made it there. **Where you are stays in sight:** while the current view sits
inside a folded space, that space's row is drawn as the current row, so the sidebar always shows where you are.

**A drag opens what it rests on.** A drag of an item, a folder or an offline item resting on a folded folder or space
for `DRAG_HOVER_OPEN_MS` opens it, so a folder inside is in reach. The sidebar holds no Trash: a space's Trash is its
page's **Trash** tab, which takes the drop there ([A space's tabs](#a-spaces-tabs)).

**From `sm` up** the sidebar stays on screen as the page scrolls, on every Explorer page: the aside is sticky just
under the header, no taller than the screen less the header and the bottom bar, and a tree taller than that (many
spaces) scrolls inside it (owner, 2026-12-01).

**On a phone** (below `sm`, 640 px) the sidebar folds into a drawer, and one bar is the way in (owner, 2026-11-10:
the menu button beside the page title was "too hidden"). The **sections bar** runs the full width under the page's
header and stays stuck under it as the page scrolls: the header and the bar share one sticky block, so they never
overlap or jump, with no scroll listener (`explorer/PhoneSections.tsx`). It shows the menu glyph, the current view's
name (the title its heading shows: Home, Inbox, Shared With Me, a folder's name, a space's name on any of its tabs,
Search results, Archived; cut with an ellipsis when long) and a chevron pointing right, the way the sidebar slides in from the left. The whole row is one button, 48 px tall,
named "Open Menu, Current: Inbox", with `aria-expanded` and `aria-controls`; the page title and Home's hero carry
no menu button of their own. It opens the sidebar as a drawer the full width of the screen (over the header too),
sliding in from the left (under reduced motion it appears): a top row naming it, **Menu**, with its close, then
the sidebar's groups. The drawer traps focus, locks the page's scroll behind it, closes on Escape, its close, a pick
or any change of view (Back included), and gives focus back to the bar. The editor's panel has no such bar: its rail
is its way round.

**The editor's panel** has no accordion: its rail lists Home, Inbox and Shared With Me under Overview, the spaces
(Offline last among them, by the same rule as the sidebar's), then under More **Archived** (Recent is Home's
there). Each space's pane carries a **Library** button in its header, beside New Folder: it shows that space's
Library in the pane, under a back bar to the space, with its pages as tabs (Image Gallery, Shape Libraries and
Walkthroughs where the host has them for that space, then the Trash; Offline's is its Trash alone). While an item of
the space shown (or, in Offline, an offline item) drags, the button is that space's Trash target, waking and taking
the drop as the sidebar's Trash does. The editor's pickers show the open item's space first
([media.md](../006-media/media.md#team-galleries)). Picking a view from a shared menu shows its section (a space's
Library page opens that space's Library on its tab). A section remembered from before (the old Library or Trash
entries) opens Home.

#### A space's tabs

Every space's page (My Work, each team, Offline) opens with its header and one row of tabs (owner, 2026-12-02: the
space's pictures, shapes, recordings and Trash moved out of the sidebar's Library rows into the space itself, and My
Work got tabs as a team has). The tabs are one `tablist` (`explorer/space-tabs/SpaceTabs.tsx`), the arrow keys moving
between them, the same on every space and in every app's Explorer:

| Tab                                  | My Work                         | A team                                     | Offline                             |
| ------------------------------------ | ------------------------------- | ------------------------------------------ | ----------------------------------- |
| **Files**                            | its root list (`/explorer/all`) | its root list (`/explorer/team?id=<id>`)   | its root list (`/explorer/offline`) |
| **Assets**                           | where the host has any          | where the host has any                     | none (it keeps no pictures)         |
| **Trash**                            | `/explorer/trash`               | `/explorer/trash?team=<id>`                | `/explorer/trash?space=offline`     |
| **People**, **Usage**, **Audit Log** | none                            | as before ([A team's page](#a-teams-page)) | none                                |

- **Order**: Files, Assets, Trash, then a team's People, Usage (with Pro on) and Audit Log (admins). Files counts what
  its root lists once loaded whole (items and folders, as the team's Library tab did); Assets and Trash read nothing
  to count, so the tabs cost no request.
- **Each tab is its own address**, so Back, a new tab and an old link all land where they should. The Assets tab
  shows one kind at a time, picked by a **switch** at the head of its toolbar, in place of the pane's title:
  **Images** (`/explorer/images`), **Shapes** (`/explorer/shape-libraries`) and **Walkthroughs**
  (`/explorer/walkthroughs`), a team's adding `?team=<id>`: the Library pages' old addresses, so every old link
  lands on the same pictures. **Images shows in every app's Explorer, in every space** (My Work and each team; Work
  Tracker 1572): images are the platform's, kept by the media service for every app, so an app whose own API keeps no
  `imagesPath` (liveplanner) reads them through the first app that does (`galleryAppOf` in
  `@liveworkspace/explorer`'s `library/http.ts`), and a space with none shows the Gallery's empty state, never a
  missing tab. The Gallery lists a space's images the same from every app's Explorer and under either scope (an image
  belongs to its space, not to an app); the Show chips narrow it to one app's uses. Shapes and Walkthroughs show where
  the host keeps them; Offline has no Assets tab. Opening Assets from the tabs goes to the kind last picked in this browser
  (`liveworkspace:explorer-assets`), else the first. The switch is a `radiogroup` of three segments, each its glyph,
  its name and, once that page's list is in, nothing more: the kind's own toolbar (Find an image and the Show chips,
  Import, Help) follows it in the same row.
- **Each kind keeps its own page's content** under the switch: the Gallery's grid and chips, My Work's Saved to Your
  Library and imported shape libraries (a team's Library items alone), and the walkthroughs on the space's items, as
  [media.md](../006-media/media.md#team-galleries), [libraries.md](../006-media/libraries.md#in-the-explorer) and
  [walkthroughs.md](../006-media/walkthroughs.md#the-explorers-walkthroughs) say. Who may do what is unchanged:
  every member sees, uploads and places the team's pictures; only its admins delete one; Shape Libraries' team items
  are tidied by admins alone; anyone may play a walkthrough, and deleting one stays with its recorder or an Editor of
  its item.
- **The Trash tab** is the space's Trash ([The Trash](#the-trash)), unchanged inside. At rest it is text alone, as
  every other tab is (owner 2026-12-04, Work Tracker 1581). It is also the space's drop target: while something of
  its space drags on the page it wakes (dashed, its bin icon, "Drop to Trash"), fills with the brand
  colour while the drag is over it ("Let go to trash it") and swallows the item, as the sidebar's Trash row did.
  **Each Trash takes only its own space's things**: My Work's an item of the person's own (no team) or one of their
  folders, a team's an item of that team, Offline's an item kept in this browser; a drop does what it did (an item
  through its Delete with its Undo, a folder through Delete Folder, an offline item deleted for good after asking).
- **The header**: a team's is the team's ([A team's page](#a-teams-page)). My Work's is its sky disc, **My Work**
  with the Pro badge while the person has Pro, and one line, "Only you, unless you share it". Offline's is its teal
  disc, **Offline** and "Kept in this browser only". Inside a folder the page is the folder's, with no tabs, as a
  team's folder always was.
- **The sidebar** keeps the space's row lit on every tab, and while the space is folded too. A space's row has a
  chevron only while it has folders.
- **The phone**: the tabs scroll sideways under the header; the switch spans the width as three equal segments.
- **Loaded when opened.** Nothing about a space's assets is read until its Assets tab is open ("The sections most
  visits never open load when shown", below).

#### Offline, a Space

What an app keeps only in this browser is a **Space** of its own (owner, 2026-11-10: "Make This Browser a Space
instead, so it isn't hidden in the Library, but only show it when it contains at least 1 item. Also let me create
folders in it."). It used to be a row under More, after the Library.

**Its name in the Explorer is Offline**, the same word as the editor's badge on such an item (the pill at the top
of an open item) and its other copy: the Space's sidebar row and view title, Home's tile, the pill on Explorer rows and
cards (Archived, the Trash, Most Used and Recent, the Inbox, the editor's Explorer panel), the Trash's and Archived's
groups, menus, toasts and labels for assistive technology ("Moved “X” to Offline.", "Nothing is kept Offline.",
"3 kept Offline"). The owner renamed "This Browser" to "Browser Storage" in the Explorer on 2026-11-10, for clarity,
and the editor's "This Browser" to "Offline" on 2026-11-19. "Browser Storage" renamed to "Offline" by the owner on
2026-11-19, in every product: the Space, pills, labels, help and copy. The code keeps its names (`thisBrowser`,
`ThisBrowserItem`, `BROWSER_STORAGE_COPY`, `/explorer/offline`). Old links keep working: the address never changed.

- **Where.** The sidebar's Spaces group, after My Work and the teams and before Invites and New Team, with the
  browser glyph (`BrowserIcon`) on the teal tile, its count of live items as its badge ("3 kept Offline" to a
  screen reader). It folds and opens like My Work: its children are its folders, nested as My Work's are. Its
  page has the tabs Files and Trash ([A space's tabs](#a-spaces-tabs)).
- **Only while it holds something.** It shows while this browser keeps at least one live item (out of the app's
  Trash and out of Archived), at least one local folder, or at least one item in its Trash (so nothing in its Trash
  is out of reach), and goes when the last goes. It is read from this
  browser's storage once and heard as it changes (no request, no polling, `useThisBrowserSpace`). When it empties
  under a person on its view, the view stays, saying "Nothing is kept Offline." with **Go to My Work**,
  and the row stays while that view is open, so the highlight never vanishes, as Invites' does.
- **Folders.** **New Folder** (the view's header, the row's ⋯ and right-click) makes one, in Offline's root
  or inside the open local folder; each folder's menu (as My Work's folders') has **Open**, **Rename** (in place),
  **New Subfolder**, **Move Folder** (within Offline, never into itself or below it) and **Delete Folder**, which asks first and says
  its folders and items move up a level, to its parent, as an account folder's delete does; nothing is deleted with
  it. They nest as deep as My Work's. Names are trimmed, at most 120 characters, and need not be unique (as My
  Work's). At most 200 folders are kept; New Folder past that says so.
- **Moving items.** A live item has **Move to Folder** (a folder button on its row, beside Move to Archived, and on
  its card's menu on Home), which picks among Offline's root and its folders (the placement browser's tree, Offline's
  own); signed in, the account's places are offered too, and choosing one goes through Sync (below). A drag of a
  Offline item onto a local folder (its sidebar row, its card) or onto Offline's own row moves it there,
  with "Moved “X” to Y." and an Undo; onto an account folder, My Work or a team it asks to Sync, as before. Folders
  are not moved by dragging, as in My Work.
- **The view.** `/explorer/offline` is Offline's root, `/explorer/offline?folder=<id>` one of its folders (an
  unknown id shows the root). The header names it (Offline, or the folder's name) after the header's Back (below), **New Folder**, and the help. The folders show
  first, as folder cards (My Work's card: up to four of its items' local pictures, or the folder glyph while it
  holds none, its name, its count of folders and items, its ⋯), sorted by name; then
  the items as rows, newest change first. The lens narrows both at that level (a folder by its name, an item as
  before), matched in the browser, as My Work's lens narrows its own place. An empty folder says "This folder is
  empty." with **Delete Folder**.
- **Sync keeps its place.** Syncing an item that sits in a local folder offers the account folder of the same name
  in My Work (matched ignoring case, the shallowest first), or My Work's root when there is none: the Sync dialog
  names where it will go. In the editor's panel it syncs and then moves there in place (the `sync-local` path, as a
  drop does). On the page, where Sync hands over to the editor, the Explorer notes the place in this browser
  (`liveworkspace:this-browser-sync-place:<app>`, the item's id and the folder's, for a day) and moves the item there
  the next time an Explorer on this address loads and finds it in the account; a note it can't use (the folder gone,
  the item not synced within the day) is dropped and the item stays in My Work's root. **A folder whose last item
  syncs is kept**, empty: folders are the person's own structure, and one that vanished on its own would surprise
  them. They delete it when they are done with it (an empty folder's view offers Delete Folder).
- **The store.** The folders live in the same localStorage list as the items (`liveworkspace:this-browser:<app>`),
  now version 2: `{ v: 2, items, folders }`, each folder `{ id, name, parentId, createdAt, updatedAt }` and each item
  its `folderId` (absent or null at the root). Never content. A version-1 list reads as version 2 with no folders
  and every item at the root, and is written as version 2 at its next write. The app's offline store republishes its
  records, which know nothing of folders, so every write keeps the folders and each item's `folderId` the list
  already held, as it keeps the archive marks; an item whose folder is gone reads at the root, and a folder whose
  parent is gone reads at the root too.
  A tab still running the version-1 code (opened before the deploy and never reloaded) reads a version-2 list as
  empty, and its next write stores version 1 again, so the folders and placements go (never an item: the app's next
  page load lists every record again). Known and accepted: it lasts only while such a tab stays open.
- **On Home.** Offline's opened items are among Continue's and Recent's ([Offline on Home](#offline-on-home)); its
  folders and Trash are reached from the sidebar and the panel.
- **liveworkspace.app** can't read an app's origin storage, so it can't know whether Offline holds anything
  and never shows it as a Space (an always-shown Space would break the rule above, and one that guesses would lie).
  Nor does it show a link to it (owner, 2026-11-25: Offline is in Spaces when it holds something, and not shown at
  all when it doesn't): the sidebar has no Offline row there. `/explorer/offline` there still leaves for the app's
  own `/explorer/offline`, where the Space and its folders are, so old links keep working. The
  editors' panel and the Explorer on each app's address read the store and follow the rule. The panel's pane
  lists every live item, whichever folder holds it (its rows are compact; the folders are the page's).

#### The Trash

Deleted items wait in the **Trash** for as long as the space's owner's tier keeps them: 7 days on Free, 30 on Pro
and Pro for Teams, and 30 for everyone with Pro off ([one-explorer-contracts.md](one-explorer-contracts.md) "How
long the Trash keeps an item", Work Tracker 1582). The index's daily sweep removes each one on its own date. It is
the same in every app's Explorer and on liveworkspace.app (owner, Work Tracker 1492: it looked basic, so it was
redrawn):

- **The band** (`ShelfIntro`): the bin in a slate tile (never red: a delete is undoable), "Kept for 7 days" or
  "Kept for 30 days" (the space's owner's tier, as the Explorer reads it for the Pro offer; 30 with Pro off, for Offline and while it loads), the line
  "Deleted items wait here for 7 days, then they are removed for good. Restoring one puts it back where it was.",
  and on the right how many it holds ("12+" while more pages wait) and, in amber, how many are leaving soon ("2 leaving soon").
  An item is leaving soon in the last quarter of its stay, at least 1 day and at most 7: the last 2 of Free's 7 days,
  the last 7 of Pro's 30, so nothing turns amber the moment it is deleted.
  Empty, the Trash shows only its empty state.
- **On Free, one quiet line** under the band: the shared `ProNote` ("Free keeps deleted items for 7 days. Pro keeps
  Trash for 30 days."), with See Pro for the account's own space and Ask an Admin for a team's member, as every other
  Free limit offers it. It is not drawn with Pro off, on Pro, for Offline, or while the tier is still loading.
- **One space's Trash** (Work Tracker 1551): each space has its own, its **Trash** tab ([above](#a-spaces-tabs)),
  listing only what was deleted from that space (`GET /trash?team=<id>`, or `team=personal` for My Work's, which holds
  the person's archived items' too; no new data: a trashed item keeps its team and folder). Its one card's header
  has the space's disc (My Work's sky, a team's indigo, Offline's teal), its name, how many (once the list is loaded
  whole) and, for My Work's and a team's, **Empty Trash** (quiet, rose on hover) at its right, emptying that space's
  alone. Offline's Trash lists what the app's own Trash holds in this browser; each opens in its app, which restores
  or deletes it. Deleting an item anywhere puts it in its own space's Trash, and restoring it puts it back where it
  was, as before.
- **Rows**: the item's picture (dimmed until the row is pointed at; the item glyph without one), the app's mark under
  All, the name, "Deleted 3 Oct" (or why an empty one was tidied away) and **a meter of the days it has left**, a
  short bar with its words ("24 days left", "Removed at the next clean-up"), counted to the item's own `purgeAt` and
  filled against its space's days, slate while it has time and amber while it is leaving soon (above). Then **Restore** (with its icon) and **Delete Forever** (the bin and its words; the bin alone on
  a phone, named in full and in its tooltip), which asks first. Every action, its words and who may take it are
  unchanged: the index decides, as before.

#### Archived

A document its owner has finished with but wants to keep goes to **Archived**: out of the way everywhere, and
closed until it is moved back (the index's side is
[one-explorer-contracts.md "Archived"](one-explorer-contracts.md#items)). The same in every app's Explorer and on
liveworkspace.app.

- **The sidebar.** A row of the Library, after Recent and the host's Library pages and before
  the Trash, with the archive-box icon (`ArchiveIcon`), for anyone the index knows (an account or a guest). It has no menu, can't be renamed or deleted, has no
  subfolders and takes no drops: a drag over it shows no target. Its address is `/explorer/archived`.
- **The view.** The person's archived documents, every app's or the app's alone as the switch says, newest change
  first, as cards or rows with their previews (an archived item keeps its preview: the index still answers the
  preview service for its owner). Over them a **band** (`ShelfIntro`, owner, Work Tracker 1492: the page read as a
  bare list): the archive box in an amber tile, "Out of the way, kept safe", a line on what Archived keeps and the
  way out (Change Folder, or a drag onto a space), and how many it holds ("12+ archived" while more pages wait). It takes no lens: typing opens Search. Empty, it says **Nothing Archived** and
  "Documents you move to Archived rest here, out of every other list. Move one back with Change Folder to open it
  again."
- **Moving one there.** **Move to Archived** (the archive-box icon) in an item's ⋯ and right-click menus, beside
  Change Folder, for a document the person owns: their own, or a team document they made (the index's owner rule;
  other teammates don't see it), or one kept only Offline (below). Not for a folder or an item reached
  through a link. It moves at once, the card leaves where it was, and a toast says "Moved “<title>” to Archived."
  with no Undo: what archiving deleted (its links, everyone's Recent rows) can't come back, and Change Folder is the way
  out. Change Folder offers the same as a space of its own.
- **Archiving the open item.** Archived is closed, so archiving the item open in an editor (from the Explorer panel's
  menus, its Current card, or Change Folder's Archived; an account's or one kept Offline) leaves the editor
  for the Explorer, as deleting it does (owner, 2026-11-17, Work Tracker 1240). The panel hands the item to its host
  (`onArchivedCurrent`) once the archive is taken, and says nothing itself; the editor leaves for
  `/explorer?archived=<id>&title=<name>` (`leaveArchivedItem`, `@liveworkspace/workbench/lib/archived`), and the
  Explorer says "Moved “<title>” to Archived." once on arrival (`archivedOnArrival`), with no Undo, then drops both
  from the address. A workbench frame's Explorer takes the same item from sessionStorage, kept for one page load and
  30 seconds (`arrivedArchived`). Archiving any other item keeps the person where they are, with the usual toast.
- **Archived from elsewhere while open.** An archive made anywhere else (another tab, the Explorer on another device,
  MCP `archive_document` or `archive_project`, the CLI) closes the item for everyone who has it open, as a trash does
  (Work Tracker 1242). The index's standing push (one-explorer-contracts.md "Where an item stands") reaches the app,
  whose room closes every session with **4010** (`ITEM_ARCHIVED_CLOSE`, `@liveworkspace/api-schema/room-wire`, reason
  `item-archived`), with no op sent first, since nothing more of an archived item goes to anyone. The editor stops (no
  reconnect) and leaves for the Explorer (`leaveArchivedElsewhere`, `@liveworkspace/workbench/lib/archived`): the
  owner's tab the way archiving it in place does, with "Moved “<title>” to Archived."; anyone else's with
  `?ended=archived`, which says "That <noun> was archived by its owner, so it is no longer open to you." An MCP live
  view says "This <noun> was archived." and the CLI's room stream ends. Its links are revoked only once the standing
  push has been answered, so a visitor who came in by a link hears it was archived, not that the link was revoked. A
  move between folders, a move out of Archived and a restore close nothing.
- **Gone from everywhere else.** Home (Most Used, Recent, the hero's count), Recent, Shared With
  Me, the Inbox, every folder and team, and the panel's lists leave it out. Archiving deletes its
  Recent, Most Used and Inbox rows for everyone, so moving it out starts fresh: not in Recent until it is opened
  again. Its share links (and password) are deleted for good; a team document leaves the
  team for its owner's Archived, and its teammates no longer see it.
- **Search.** Search results and the Search panel find archived documents (the person's own), each with an
  **Archived** badge (`ArchivedBadge`, slate, the archive-box icon) beside the title, so it reads as archived. A
  Search panel result says Archived as its hint and goes to `/explorer/archived?open=<id>`, which opens its dialog.
- **Opening one.** It can't be opened: a click, Enter or Open on an archived card doesn't navigate. It opens a
  dialog, "“<title>” is archived", saying archived documents can't be opened or edited until they are moved out of
  Archived, with **Cancel** and **Change Folder** (which opens Change Folder on it). Its menu offers **Open** (the
  same dialog), **Rename**, **Change Folder**, and **Delete <Kind>** (to the Trash, from where a restore puts it back
  in Archived); never Duplicate, Share, Hide from Recent, History, an app's own verbs or Move
  to Archived. An editor address reached directly shows the editor's archived card (the contract's "Grants") with
  Change Folder, which comes back here as `/explorer/archived?move=<id>` and opens Change Folder on it.
- **Moving one out.** Change Folder, or a drag onto My Work, a folder or a team in the sidebar: it lands there,
  open again. A drag onto the Trash deletes it as any document.
- **Offline.** A document kept only in this browser archives in this browser alone: its record in Offline's
  list (`liveworkspace:this-browser:<app>`) takes `archivedAt` (`setThisBrowserArchived`) and nothing is
  uploaded: from its Offline row (an archive-box button beside Sync and Delete) or its card's menu on
  Home (**Move to Archived**), on the page and in the panel. Every write of the list keeps the marks it held, since the app republishes its records without them.
  It leaves Offline's view, Home's Recent and Offline's Trash, and shows in Archived with the
  **Offline** pill and its local picture (`LocalPreview`). The Explorer's open shows the archived dialog, and the
  app's editor reads the mark (`isThisBrowserArchived`) and shows its archived card instead of opening it. Change
  Folder from Archived offers **Offline** (the mark cleared) and, signed in, the account's places, through Sync
  as an offline drop does (`sync-local`). **Rename** (a pencil button on its row) edits the name in place: the
  Explorer writes the record's `name` and `savedAt` into the app's offline store (`renameThisBrowserRecord`, as the
  editor's own rename writes them; the page shares the app's origin), then its row in the list, the mark kept. Where
  it can't reach the store, a toast says it couldn't rename. Delete deletes it for good, as any Offline item. On
  liveworkspace.app, which can't read an app's store, Archived lists the account's documents alone, as Offline
  there is a link into the app.
- **Move Folder.** A folder moves within its own space, so its Move dialog offers that space alone, headed by the
  space's name (My Work, or the team's), never "Choose a Space" with nothing to choose, and said once: the top
  level's card under it reads "Top level" ("Not in a folder" in My Work), not the space again; where the person has teams,
  the line under the title says "Folders move within their space. Pick where in <space> it should live."
- **Change Folder.** "Choose a Space" lists My Work and each team, then, under a divider, **Archived** ("Out of every
  list, and closed") as a space of its own that holds no folders: choosing it and Move Here archives the document.
  It is offered only where Move to Archived would be. For an archived document Archived is where it is now, so the
  dialog opens on the spaces with Archived chosen, and any other place moves it out.

#### Favourites removed

Favourites are gone (owner, 2026-11-16, Work Tracker 1155). There is no star anywhere: no **Add to Favourites** or
**Remove from Favourites** in an item's menu, no star marker on a row, card or the panel's rows, no Favourites row
in the sidebar's Library or the panel's rail, no Favourites view, filter or sort, and no `favourited` kind in
History. What replaced them is what was always beside them: Home's Most Used and Recent, Search, and folders.

- **Old addresses.** `/explorer/favourites` (with or without a lens) opens My Work, as the retired Unsorted address
  does; on liveworkspace.app it is a retired address that replaces itself with `/explorer/all`
  (`RETIRED_TARGETS`). A panel left on Favourites opens on My Work.
- **The index.** `GET /favourites` and `PUT/DELETE /favourites/:itemId` are gone (404), `view=favourites` is refused
  (400), and an item no longer carries `favourite`. The `favourites` table, left unread when they went, is
  dropped with its rows by migration `0023_drop_favourites.sql` (Work Tracker 1199), so nothing about a favourite
  is stored any more. Old `favourited` events stay out of every History until they age out.
- **Offline.** A local record's `favourite` mark is no longer read or written; an older record keeping one is
  harmless. Take Offline and Sync carry no star either way.
- **Agents.** The MCP and CLI never had a favourite verb; the archive verbs no longer mention favourites.

#### The Explorer on each app's address

Each app's router answers `/explorer/*` by fetching the same page from liveworkspace.app, so the address bar
keeps the app's name (`liveplanner.app/explorer/recent`): path, query and hash unchanged, no redirect. The
routing is one shared helper, `@liveworkspace/sites/workspace-proxy`, the same for all four apps: livediagram,
liveplanner, livedocuments and livedesign.
What it forwards:

- `/explorer`, `/explorer/…` and the page's payloads (`/explorer.txt`, `/explorer/….txt`) to the same place on
  liveworkspace.app, the app's cookies left behind and liveworkspace's never set on the app's origin. The page is
  never cached (`no-store`, as every page).
- The site's build assets under `/_liveworkspace/…` (the site's `assetPrefix`), a path that never meets the app's
  own `/_next` or `/live`. They are content-hashed and cached for a year. Each router names its environment's
  liveworkspace.app (`WORKSPACE_ORIGIN`: `http://localhost:3000` in local dev, `https://staging.liveworkspace.app`
  on staging, production's by default), so the chunks always come from the build that made the page; a test in
  `@liveworkspace/sites` (`workspace-proxy.test.ts`) holds all four routers to it.
- `/api/workspace/account/…` to liveworkspace's `/api/account/…`: what the page asks of the account (people's
  names, their settings, and their teams: reading them and running them, [Teams](#teams-are-run-in-the-explorer)),
  with the page's bearer token. The editors' panels, on the same address, use the same route.
- `/community`, `/community/…` and their payloads, the same way and with no cookies: liveworkspace.app's Community
  page, which on the app's address is the app's Community (every app's).
  The router's Community step runs first, making the page's head the app's own
  ([007-community](../007-community/community.md) "One page for every app").

In local dev, `next dev`'s overlay font (`/__nextjs_font/…`, requested from the page's origin, not under the asset
prefix) is not forwarded: the router sends it to the app's own editor dev server, which serves the same file. A 500
on it means that dev server is unhealthy (a Turbopack cache error, for one), and restarting the app's `pnpm dev`
clears it. Staging and production never request it.

The page reads where it is from its own address and there is that app's page: the app's live, `www.` and `staging.`
hosts, and locally any `localhost` port in the app's block (livediagram 3100–3199, and so
on, the root AGENTS.md), so the page an app's E2E stack serves on its own port (`:3102`) is that app's too. A local
page can also be told outright: a `<meta name="liveworkspace-app" content="<app>">` in its HTML names the app whatever
the port. An app's E2E stack adds it to every Explorer page it serves, as the router stands in for that app, so its
suites run on any port (an agent's own block, a CI runner's) and never read as another app's. Only a `localhost` or
`127.0.0.1` page reads it: on a live host the host alone decides.

- **Who it reads as.** The app's own session: the app's access token (`POST /api/auth/token`, from the app's
  refresh cookie, asked only while the app's signed-in hint says there is one, and never twice at once), else the
  app's guest token, both of which the index takes. The accounts Worker takes the same token on its account reads.
  The app's silent sign-in runs on the page, as in the app's editor.
- **The header.** The liveworkspace logo leads to liveworkspace.app, the app's logo to the app's home, and the
  account menu is the app's: Sign In and Sign Out are the app's, and its Settings opens the Settings panel here,
  in place. The logo's site switcher marks the app and keeps the person on the Explorer: each row opens that
  site's Explorer at the same view ([site-switcher.md](../010-site/site-switcher.md#on-an-explorer-page)).
- **Links.** Items of that app open on the same origin; other apps' items open on their own sites.
  Nothing in Settings links away: the Account section's Profile, Sign-in Methods, API Tokens and Your Data
  draw in place, over the app's token ([site.md "Settings"](../010-site/site.md#settings)), and the Explorer's
  search opens Profile and API Tokens here too.
- **Offline.** The app keeps a small list of its offline items (id, title and dates, never content) in
  localStorage under `liveworkspace:this-browser:<app>` (`@liveworkspace/explorer/this-browser`), written by its
  offline store as it writes. The Explorer reads it: Offline's Space in the sidebar with the count and its
  folders ([Offline, a Space](#offline-a-space)), `/explorer/offline`, its tile on Home, Offline's own
  Trash in its Library, and the opened ones in Home's Recent. Each opens in the app's editor.
  liveworkspace.app can't read another origin's list, so its Offline row (and `/explorer/offline` there) goes
  to the app's own `/explorer/offline` (the registry's `offlinePath`). That view is the only Offline page: the
  apps' old `/offline` pages only redirect to it, their query kept. Each of its rows has **Sync** (signed in) and
  **Delete**, asked first and for good, since nothing else holds the item: the same verbs and confirmation as the
  panel's Offline rows. The confirmation says it deletes only this browser's copy, the one there is, and that
  nothing in the account changes (`thisBrowserDeleteCopy`, the editors' handed-over Delete words it the same). Every
  host has `remove`, so Delete is never missing in one app and there in another, and both delete **in place**: the
  person stays where they pressed it (Offline's view, Home's Recent, the Trash drop) and the item leaves
  the list there, with no page opened and none left (owner, 2026-11-04: Delete used to open the item in the editor,
  delete it and come back). The editor's panel uses its offline store's delete; the page, on the app's own address
  and so the same origin, deletes the record itself (`removeThisBrowserRecord`, @liveworkspace/explorer/this-browser,
  below). Each row says when it last changed in relative words ("Changed 3 hours ago"), its full date
  and time in the browser's locale on hover (`title`), as the panel's rows do; with none, the page and the panel both
  say "Nothing is kept Offline." The view takes the filter lens like My Work (the field and chip
  row), matched in the browser over the list, since the index never sees these items.
- **Offline in the Inbox.** The Inbox's rows from those offline items (actions, cards and threads, which the
  index never holds) are worked out by the app's own code. The editor's panel reads them from the offline store
  directly; for the page, the app also keeps a snapshot of them in localStorage under
  `liveworkspace:this-browser-inbox:<app>` (`@liveworkspace/explorer/this-browser`): the ids of the person they are
  for (the account, and this browser's guest), at most 100 actions and 100 threads, newest first. The app works it
  out again about 1.5 s after its offline store last writes, once a page load and as the panel's Inbox reads, and
  drops it when no offline items are left. The page lists it, with the Offline pill, only to the person it
  names, and hears it change. liveworkspace.app can't read it, as it can't read the list.
- **Take Offline, Sync and Delete.** Where the app's editor runs them (the registry's `offlineConversions`), each of
  the app's own items the person edits and holds themselves has **Take Offline** on its menu, and each live Offline
  row has **Sync** for a person signed in and **Delete** for anyone. Take Offline and Sync copy an item's
  content, which only the app's code knows, so in the editor's panel they run in place and the page hands them over
  to the app's editor at the item's own address (`<itemPath><id>?convert=take-offline|sync&item=<id>`,
  `thisBrowserConvertHref`), which takes the request out of the address, checks the item is the person's to move,
  asks them to confirm, and runs the app's own conversion. **Delete runs on the page**, in place: removing a record
  needs no knowledge of what it holds. The registry names each app's offline store (`offlineStore`: its IndexedDB
  database, which is also the name of the app's offline-ids BroadcastChannel, and its object store; the editors read
  their names from it, so the two never drift). `removeThisBrowserRecord(app, id)` opens that database at whatever
  version it is (never creating or upgrading it), deletes the one record in a single transaction, tells the app's open
  editor tabs on its channel (`{ kind: 'remove', id }`, as the editor's own delete does) so none keeps routing writes
  to it, drops it from Offline's list (so every view hears it go) and its rows from the Inbox snapshot. It goes
  for good, as the editor's Offline delete does; nothing goes to a trash. Where the record can't be removed that
  way (the database or store isn't there yet, an editor not opened since an upgrade renamed its store, or IndexedDB
  fails), Delete falls back to the hand-over: the page leaves a note for that one item in this tab's session storage
  (`markThisBrowserDeleteConfirmed`) and opens the item's address with `?convert=delete`, and the editor takes the
  note (once, for that item) in place of asking again, deletes it and comes back to `/explorer/offline`. A
  `?convert=delete` link without the note asks first. A request that
  reaches Offline's view instead (`/explorer/offline?convert=…`, an older `/offline` link) goes on to the
  editor the same way. A link alone never moves or deletes anything.
- **Offline on Home.** An opened Offline item is one card among Recent's others, the same size and
  shape as the rest of its group (a thumbnail area, the title, and a line with the **Offline** badge and when it
  was opened). It has no snapshot (none leaves the browser), so its thumbnail is a picture of the browser it lives in,
  tinted in the accent of the app that owns it (`LocalPreview`): the same picture on its Offline rows, on the page
  and in the panel. The **Offline** badge, in teal (no app's accent and no status colour, with its icon and words), says where it lives; the tint says whose it is. It has the same ⋯ menu and right-click as any card, with Offline's own verbs: **Open**, **Sync**
  (signed in, as Offline's rows offer it: in place in the panel, handed over to the editor on the page) and,
  where the host has `remove`, **Delete**, asked first and in place (the card leaves Recent where it was). It drags as
  the others do, and each target means what it can for an item the account doesn't hold. On **Offline's Trash** it
  is deleted for good after a confirmation, since nothing else holds it; a host without `remove` (none today, kept for
  a host that can't reach the app's editor) makes the drop say so and offer Open, as Offline's Trash does. On a **folder**, My Work
  or a team it has to be synced to the account first, so the drop asks to Sync: in place, it then moves there; on
  the page Sync hands over to the editor, and the dialog says it can be moved once it's in the account. Signed out,
  the drop says to sign in and sync it first.
- **Teams.** Made, run and answered here, as on liveworkspace.app: the accounts Worker takes the app's token for
  them ([Teams](#teams-are-run-in-the-explorer)). After a change the app is asked for a fresh token, which names
  the teams as they now are.
- **The Library and Settings.** The Image Gallery, Shape Libraries and Walkthroughs are read from the app's own API on
  the same origin (`imagesPath`, `shapeLibrariesPath`, `libraryPath`, `walkthroughsPath`), for the space the page is
  in ([A space's tabs](#a-spaces-tabs)). My Work's Gallery lists the person's images from every
  app (a team's, the team's), and its "Used
  in" badge counts every app's items that place one: another app's item is named with its app and opens there
  ([media.md](../006-media/media.md#usage)). Over its grid, a **toolbar** (owner, Work Tracker 1491: two filters made
  one picture hard to find): **Find an image**, a field that keeps the images whose name holds every word typed, in
  any order and case ("logo dark" finds "Dark Logo v2.png"; an unnamed one is "Untitled image"), cleared by its ×
  or Escape; and the **Show** chips, one row that scrolls sideways on a phone: **All**, **Unused** and one chip per
  app whose items place an image (its logo and name, in the Explorer's order of apps), each with how many. An app's
  chip keeps the images that app's items place, the Trash's too (another app's use names its app; an older api's
  unnamed use is the host's). Pressing the chip that is on goes back to All; the field and a chip narrow together.
  Unused keeps only the images checked and found placed nowhere ("Not used"). All of it reads the list and usage the
  Gallery already loads, so it costs no request, and the counts are worked out once per read or delete, never per
  keystroke. With nothing left the grid says why: no name matches (with Clear Search, and Show All Images under a
  chip), no image left in that app (after a delete), or no unused image (below). An image whose usage could not be checked reads "Couldn't check" and is
  never counted or shown as Unused ([media.md](../006-media/media.md#usage)); nor is one a Library item holds,
  which reads "In Library". It starts on All each visit, applies to the grid as it stands (a delete takes the
  card out at once), and when every image is in use it says so with an empty state that offers All again (when some
  could not be checked, the empty state says that instead of calling them all in use). The
  field shows once the gallery has images, the chips once it has images and the host reads usage; the editor
  panel's compact Gallery has no toolbar and stays on All. An upload is checked against the media service's types and 10 MB cap
  (`@liveworkspace/api-schema/image-limits`) before the file is read or decoded, so an oversized file is refused
  at once rather than after it is sent. Signed in, the bottom bar has a Settings button beside Appearance,
  opening the Settings panel in place, filtered to the app with All beside it ([site.md](../010-site/site.md#settings)), as the
  account menu's Settings does; `?settings=` addresses open the same panel here, on the section they name
  ([site.md](../010-site/site.md#the-explorer-explorer)).
- **Telemetry.** Every event counts for the app, sent to liveworkspace.app's telemetry service.

The extra hop costs one Worker-to-Worker fetch on the HTML and payloads (assets are cached at the edge); see
[site.md](../010-site/site.md#on-an-apps-own-address) for the measurements.

The editors' floating Explorer panel and move-to-folder picker use the same package, inside each app.
The panel is never docked and never open on its own: in every editor it starts closed, is never reopened
from a remembered state, and opens only as a popover from the canvas's top-left menu button (☰), closing on a
press outside, Esc, the button again or opening an item. Its code loads the first time it opens (fetched ahead
once the editor is idle). The editors' status screens (deleted, couldn't load, not found) show neither the panel
nor the menu button.

The panel keeps the person in the editor. Its rail's sections each open their pane in place, Offline among
them (under More, with its count, while this browser keeps any of the app's items: each opens in the editor, Sync
moves one into the account and the panel asks before deleting one for good). Each pane's header names its section
in full, never cut short, beside quiet glyphs: **New Folder** (New Subfolder inside a folder) in a space, a team's
**Members**, each named by its label and tooltip, and the app switch (the app's logo and name, All with
liveworkspace's). There is no Open Page: the full Explorer is the menu button's own link and Home's See all.
**The editors' panel's Home** shows the page's two sections, without New, Spaces or Shared With You Recently, each
under the pane's small section heading: **Most Used** (up to four), then **Recent** (up to four; up to eight while
nothing is most used yet), its heading carrying **See all** into the Recent view. The open item is left out of both. A
section with nothing in it is left out, heading and all, as on the page; with nothing opened at all, the pane shows
one empty state of its own and no headings ("No plans yet", or "Nothing else yet" when the open item is the only one). Loading draws each heading over a row of
card placeholders; a failed read draws one "Home could not load." notice with **Try Again**, and no headings. Both
sections come from one request (`jumpBackInLoader` asking five most used and nine recent): the open item leaves
before Most Used is cut to four, so it still ends on a full row when the open item is among the most used, and a
spare most used that is not needed joins Recent by its last open.
The panel's Home lists Offline's opened items among its Recent by the page's rule (`mergeOpened`: last opened
first, among the index's), each a card with Offline's picture (`LocalPreview`), the **Offline** pill on its
picture's top-left corner (so the line below has the card's width for when it was opened), when it was opened and Offline's menu, so it never says "No <kind> yet" while this browser keeps opened ones. The
open item is left out there, as the index's is.
The pane's lists (Home, a place, Trash) are read again, quietly, when the page comes back into view while the panel
shows, as the Current card is: a rename made in another tab shows on its row with no reopening, the rows on screen
staying while the read is on its way and when it fails (Work Tracker 1461).

**The editors' panel: its size and the scrim.** On a desktop or tablet the popover is roomy: up to **56rem** (896 px) wide, kept 1rem
inside the window, and up to **45rem** (720 px) tall, kept on the canvas below its button and 24 px short of the
canvas's bottom edge; the rail and pane fill what the card and footer leave, never shorter than 18rem. The rail is
**15rem** (240 px) wide, so the current item's card fits at its top (owner, 2026-11-16: the picture across the card, the name with its ⋯ menu, "Updated …" and where it lives; no "Current" label) and its names sit with room either side, and the pane keeps a 1rem margin. The rail scrolls only when its entries are
really taller than it. The card is drawn as the pane's preview cards are (Work Tracker 1293: it was a fixed 96 px
strip inset in the card, so it read shorter than Home's and Spaces' cards for no reason): its picture flush across
the card's top in the same **16:9** frame (about 124 px tall in the 240 px rail), a hairline under it, then the name
and its line. On a phone's sheet, where the card is a row over the chips, its picture keeps the same 16:9 at the
row's 56 px height (100 px wide; it was 80 by 56). On a short window the picture first shrinks to the room left (its 16:9 height down to 48 px; owner,
2026-11-17, after a canvas kept Offline, whose extra sidebar row cost 5 px, lost its picture entirely): the
frame gets shorter but the picture inside keeps its 16:9 shape, centred and cut top and bottom, never squashed;
then, with under 48 px to spare, the card drops it, its "where it lives" pill moving to the start of the "Updated …"
line, and takes it back as soon as 48 px fit again (measured, so a person with several teams sees the same rule). Below that
the rail scrolls, as it must (owner, 2026-11-17: no scrollbar the rail doesn't need). The pane's preview
cards (Most Used, Recent, folders) are compact, so more fit in a row: two across in a narrow pane, three once it is 24rem
wide (a tablet, a wide phone's sheet and the desktop popover, whose pane is about 40rem), four once it is 44rem (the
full-page Explorer): a card narrower than about 12rem cuts its "Offline" chip's time short, so the popover keeps
three. Each card's
picture 16:9 over a 13 px name and a quiet line. Home's sections end on a full row: one of four cards shows three at
three across (two rows of two at two across), and Recent's eight, with nothing most used, shows its first **six**
below four across (three rows of two, two rows of three), the rest hidden with CSS so a card that is not drawn never
asks for its preview.
The Library's pictures stay five across and its shapes six (from 38rem too). On a phone it stays the sheet it was: two cards across
on a 390 px phone. The canvas stays in sight beside the popover at 1280 px (a third of the width), and the size
lives once in the package (`EXPLORER_POPOVER_WIDTH`, `EXPLORER_POPOVER_HEIGHT`) for every editor. On every screen size a **scrim** sits behind it: translucent
slate (lighter in light mode, deeper in dark), fading in where motion is allowed, over the canvas and its chrome but
under the panel and everything the panel opens (its menus, dialogs and legends); the editor's header keeps its own
layer above, its menus live. A press on the scrim closes the panel, as a press outside always did, and never reaches
the canvas under it; Esc still closes it; either way focus goes back to the menu button.

**New <Kind>**, first on the rail, is the panel's control height: 36 px under a mouse, 44 px on a touch screen, the
rail's full width, never squeezed when the rail scrolls, its words and plus centred on the cap height. On a phone's
chip row it reads **New**, 36 px to the eye with a 44 px tap, as the chips are. It wears the app's brand fill (700,
600 in dark) in every app.

**The Current card** shows the item open in the editor on top of the panel whenever there is one. The index's copy
draws it when the index has the item. An item kept only Offline, which the index never holds, is drawn from
Offline's list instead: its title, the app's picture of a local item (`LocalPreview`), the **Offline** pill
and "Updated <relative time>". Its name renames it through the editor's own rename (the app's offline store, which
writes Offline's list), and its ⋯ menu and right-click are Offline's (**Open**, **Sync <Kind>** signed in,
**Delete <Kind>** asked first, for good). Nothing about it is sent to the index. The editors read the index's copy
through the package's `useOpenItem`.

- **Which card.** The editor says whether the open item is kept only in this browser (its own offline check, the
  same that draws its header's Offline badge). While it is, the card is Offline's, whatever the index
  answered before (a Take Offline while the panel stays mounted), and the index is not asked for it. When Offline's
  list does not hold it yet (a fresh **/new** item before the list has heard of it), the card is drawn from
  the editor's own title, with the **Offline** pill and Offline's menu all the same (Work Tracker 1165).
  Signed in or out makes no difference: only Sync needs an account, and its row is there only then.
- **Asking again.** The index is asked for the item on every opening of the panel, again when the item stops being
  local (a Sync in place), and again when the page comes back into view while the panel shows (a rename, a move or an
  edit made in another tab). So the card's name, place, picture and "Updated" time are the index's as of the opening,
  never a copy from an earlier one: a rename made anywhere (the Explorer page, another app, an agent) shows the next
  time the panel opens or the page is looked at again, with no reload, and the picture is asked for at the item's
  current version (Work Tracker 1461, 1471). While a read is on its way the card keeps the copy it has; a read that
  fails keeps it too, and one that finds nothing (an item the index has not registered yet) draws no index card.
- **Its name follows the newest rename.** The index holds the item's title, and tells the item's app each rename
  ([contracts](one-explorer-contracts.md) "An item's name", Work Tracker 1567), so the editor's name and its browser
  tab follow a rename on the Explorer page or of a row in the panel too. The editor's title can still be older for a
  moment (the call is off the rename's path, and one lost twice leaves it until the next rename, Work Tracker 1461).
  So the card shows the index's title as read, and the editor's only once the editor's changes after that read: a
  collaborator's or an agent's rename that reaches the editor through its live room shows on the card at once, while
  the panel is open, with no read of the index (Work Tracker 1028). A rename from the card or a menu lays the
  Explorer's overlay over it while the index takes it, as on every row.
- **Rename from the search.** Each editor's command palette offers **Rename <Kind>** (Rename Canvas, Plan, Design,
  Document, Space). The editors have no header bar, so the card's name is where the open item is renamed: the command
  opens the panel from its menu button (left open when it already is) and the card's name field opens with the name
  selected, as a click on the name does. The editor hands the panel a request (`renameCurrentRequest`, a number, 0 for
  none) and clears it once the card took it (`onRenameCurrentHandled`), so the field opens once per command, including
  when the panel's code is still loading. A request the panel closes on before the card shows is dropped, never kept
  for a later opening. Someone who may not rename the item gets the panel open on its card and no field. The command
  is left out where the panel cannot open: in Zen mode and in a workspace frame, where an app has them (on a phone held sideways, which
  withholds the panel, it opens nothing).

#### Opening on the Explorer

**Automatically Open Explorer** (`autoOpenExplorer`, a common setting kept in `all`,
[accounts.md](../003-accounts/accounts.md#common-settings)) is a switch in every app's **Settings › Explorer**, directly
above **Show Home Banner**, off by default: "Opening the homepage while signed in takes you straight to your
Explorer. A link to the homepage from inside the app still shows it." While it is on, an app's homepage
(`www.<app>.app/`) and liveworkspace.app's answer with the Explorer's Home (`/explorer/home`) on the same address.

The homepage never waits for the account. The setting is mirrored into one first-party cookie on each address,
`lw_open_explorer=1` (host-only, `Path=/`, `SameSite=Lax`, `Secure` on https, `Max-Age` 400 days), by every page
that reads or writes the person's settings there (`syncOpenExplorerCookie`, `@liveworkspace/sites/open-explorer`):
the editors' preferences on each write and each server read (not the editor in a workbench), and the Settings
panel's store (`@liveworkspace/settings-ui`) on each read of `all` and each change it holds, which covers the
Explorer and the panel on every address. Off, the cookie is cleared. A change made in one app or on one device reaches
another app's address the next time its Explorer or editor reads the settings there, and that address's homepage
follows from then on.

- **On an app's address** the router answers before anything else it routes, after the bare domain's `301`
  (`openExplorerRedirect`): a `302` to `/explorer/home` with `Cache-Control: no-store` and `Vary: Cookie`, only for a
  `GET` of `/` exactly, with no query, that is a page navigation (`Sec-Fetch-Dest` absent or `document`), carries
  `lw_open_explorer=1` and the product's signed-in hint at `1` (`SIGNED_IN_HINT_COOKIE`, so signing out brings the
  homepage back without touching the switch), and arrives from outside the site (`Sec-Fetch-Site` anything but
  `same-origin`; without it, no Referer on this origin). It is a string test on the request's headers, constant
  time, with no fetch. The marketing page's own HTML is `no-store` already ([stale-builds](../../../livediagram/docs/specs/016-platform/stale-builds.md)),
  so no cache can hand one person's redirect, or another's homepage, to anyone else.
- **On liveworkspace.app**, a static site with no router in front of its homepage, the root layout's second head
  script (`openExplorerBootScript`, after Trusted Types' boot) applies the same test before anything paints and calls
  `location.replace('/explorer/home')`, so Back skips the homepage. It has no signed-in hint to read (the session
  cookie is HttpOnly); the Explorer asks a signed-out person to sign in.
- **The way back to the homepage.** A link inside the site (a logo, the marketing header or footer, a help page) is a
  same-origin navigation and always shows the homepage, so no link needs changing. Any query does too, `/?home` the
  one to bookmark. Reaching the homepage from another site, a bookmark or the address bar opens the Explorer.

#### Opening from an open item

Work Tracker 686. Every editor's door to the Explorer from an open item (the header's logo, and **Open Explorer** in the
editor's Explorer panel's ⋯ menu) opens the place that holds that item, so its neighbours are one look away rather
than a click down from Home. The editor knows only the item: its door is `/explorer?item=<id>`
(`explorerItemHref` in `packages/workbench/src/lib/explorer-href.ts`), and the Explorer works out the place, from
Offline's list or the index, the same way for every app (decided on the card, 2026-11-14: the Explorer, not each
editor, resolves it).

- **Where it lands** (`viewOfItem` in `packages/explorer/src/item-view.ts`), first match wins:
  - kept only in this browser (in Offline's list, read on the app's address): **Offline** at its local
    folder (`{ kind: 'offline', folder }`), or its root;
  - in the Trash: the **Trash** of its space (a team's the person is in, else My Work's); in the person's Archived: **Archived**;
  - in a team the person is in: that **team's library** at its folder (`{ kind: 'team', id, folderId }`), or the
    team's root;
  - the person's own: its **My Work folder** (`{ kind: 'folder', id }`), or **My Work** when it is in none;
  - anything else they reach (shared with them, or a team item reached through a link): **Shared With Me**.
- **Then the item itself.** The place opens with the item marked: its row or card is scrolled to the middle of the
  list and wears the selected ring (the host's brand, `data-arrived`, with `aria-current`), until the person leaves
  the view. Lists draw only the rows on screen, so each list view (List, Card, Details, Shared With Me) first brings
  the item into its window: it loads further pages until the item is in the list (at most ten more), reveals the card
  batch that holds it, and scrolls to where its row will be (`useRevealArrived` in
  `packages/explorer/src/explorer/arrived-item.ts`). No single look is trusted: a card grid draws every card before it
  measures and then keeps only the first rows, so until the arrival settles (the person scrolls, presses or types, or
  15 seconds pass) a view brings the item back whenever a render leaves it out (at most twelve times), and every row
  or card of it that is drawn is marked and scrolled to. Once settled the ring stays on whatever is drawn and nothing
  moves the page; an item never found leaves the place open as usual.
- **Past ten more pages** (decided on Work Tracker 852, 2026-11-14): the reveal stops at ten pages past the first, and
  an item further down opens its folder (or view) without the ring, as an item never found does. Nothing searches
  further: a folder that deep is rare, each page is another `GET /items` the person waits behind, and the place is
  the point of the door, the ring only a help within it.
- **The address.** While the item is looked up (one `GET /items/:id`, none for an offline item) the page shows the
  Explorer's skeleton, never Home first. The moment the place is known the Explorer opens on it, and the address is
  replaced with the place's own (`?item=` dropped) alongside, not before: the page does not wait for the router's
  move. So Back returns to the item in its editor, and a reload stays in the place. An item the index can't answer
  (gone, or not theirs to reach) opens Home as before.
- **How long it takes** (Work Tracker 852, measured 2026-11-14 on a local production build of the site under Chrome's
  network throttling, every api answer after 60 ms, 20 runs each; staging is still to measure): from `GET /items/:id`
  going out to the item painted in its place, p50 204 ms and p95 214 ms on Fast 4G (281 and 284 ms while the page
  waited for the router's move), and p50 564 ms and p95 573 ms on Slow 4G (568 and 572 ms before: there the place's
  own list is the wait). Opening the place's own address paints 117 ms (Fast 4G) and 319 ms (Slow 4G) after the
  person is known, so the door costs about one `GET /items/:id` more. Opening Home at once and switching when the
  item answers was not taken: Home would flash first and fetch lists nobody looks at, and the place would paint no
  sooner.
- **Everywhere else** (Home, the Explorer itself, a page with no item, an item's trashed card) the doors stay plain
  `/explorer` and open as they always did.

#### Open Containing Folder

Work Tracker 1569. An item shows up away from its own folder in many places (Home's Continue, Pinned, Recent, Live
Now and Most Used, Search results, Recent, Shared With Me, Archived, the Inbox and every app's Explorer panel), and
nothing there said where it lives. **Open Containing Folder** goes there: it opens the item's space and folder, scrolls
to the item and marks it, the way an editor's door marks the open item ("Opening from an open item" above).

- **Where it is offered.** In an item's ⋯ and right-click menus, directly under **Open**, with the open folder glyph
  (`FolderOpenIcon`), in every view and in every app's Explorer panel (its Current card's menu too); in Offline's
  menu for an item kept in this browser (Home's cards, the panel's rows); and in the Inbox's reading pane, as an icon
  button in its "Where it is" line beside Mark Read, once the pane's own read of the item is in (no read is made for
  it). It replaces **Open Team**, which opened a team item's folder without marking the item: Open Containing Folder
  does that for every space.
- **Where it opens** (`containingPlace` in `packages/explorer/src/explorer/containing-folder.tsx`, the same rule as
  `viewOfItem`): a team item the person is in the team of opens that team's library at its folder, or the team's
  root when it is in none; the person's own opens its My Work folder, or My Work; one kept in this browser opens
  Offline at its local folder, or Offline's root; an archived one opens Archived. The Explorer page opens the place's
  own address (Back returns to where the person was); the panel opens the place in its own pane, never the site.
- **Then the item.** The place opens with the item marked as the editor's door marks it: its row or card is brought
  into the list's window (further pages loaded if need be, at most ten), scrolled to the middle, and wears the
  selected ring with `aria-current`. The ring is brief: it goes after six seconds (`CONTAINING_RING_MS`), or as soon
  as the person leaves the place.
- **Where it is hidden.** Where it would do nothing or show what the person can't reach:
  - inside the place already (the open folder lists the item; a lens typed there still counts as the folder);
  - an item reached only through a link whose space the person isn't in (someone else's My Work, or a team they
    are not in): its folder isn't theirs to see, so the menu never names or opens it. Being shared an item never
    reveals the sharer's folders;
  - an item in the Trash (its menu is the Trash's: Restore and Delete Forever);
  - a host with no place to open (a list drawn outside the Explorer and its panel).
- **Roles.** It is about where an item is, not what the person may do to it, so an Editor, a Participant and a
  Viewer of an item in their own space or a team they are in all have it alike.
- **Cost.** Nothing is read for it: the place comes from the fields the row already holds (`teamId`, `folderId`,
  `ownerId`, `archivedAt`), worked out only while that item's menu is open.

#### Teams are run in the Explorer

A team is the account's, the same in every app ([accounts.md](../003-accounts/accounts.md#teams)), and the Explorer is the one
place it is made and run: on liveworkspace.app/explorer, on each app's own `/explorer`, and in each editor's
Explorer panel. liveworkspace.app has no Teams page of its own any more. The host hands the Explorer the
operations as a `TeamsHost` (`teamsHost`, as it hands over `share` and `inbox`), built by one shared client,
`createTeamsHost` in `@liveworkspace/explorer`, over the account API (`/api/account/teams…`). liveworkspace.app
sends its session cookie; an app's page and its editor send the app's access token through the app's router
(`/api/workspace/account/…`). A guest, an embedded workbench frame and a deployment without accounts get no
`teamsHost`, so none of this shows.

The journeys, one way each:

1. **Make a team.** Sidebar › Spaces › **+** (**New Team**, at the right of the Spaces heading, signed in): a dialog asks for the
   name and an optional organisation, and **Create Team** makes it with you as its admin and opens its view, where
   you invite people. In the editor's panel the same **New Team** sits under the rail's Spaces. The Move dialog
   keeps its **New Team** tile, a shortcut for filing the item being moved into a team made on the spot (name
   only); it is the same team and the same request. When accounts doesn't answer in time the team may still have
   been made, so either place says "The team may have been made. Refresh to check." with **Refresh**, which opens
   the team if it was made and otherwise says none was, never a bare "try again" that could make a second one
   ([accounts.md](../003-accounts/accounts.md#when-the-accounts-site-doesnt-answer)).
2. **Run a team.** Choose the team (sidebar or panel rail). Its page opens (see [A team's page](#a-teams-page)
   below): a header, then the tabs **Files** (where it opens), **Assets**, **Trash**, **People**, **Usage** (with
   Pro on) and, for its admins, **Audit Log**. People
   is where the team is run; by role:
   - **Invite by Email** (admins): one or many addresses, typed or pasted (commas, semicolons, spaces or new lines; a
     pasted `Name <address>` keeps the address), each a chip, a role for them all, and **Send Invite** ("Send 3
     Invites" for several, at most 50 at once). Each address is invited on its own request, one after another, so a
     refusal (already in the team, the team full) never stops the rest: what was refused stays as a chip, with why.
     A word that isn't an address is a red chip and holds the send. The invitations are emailed.
   - **Invite Link** (admins, a side card): On or Off; on, the link, Copy, **Make a New Link** (the old one stops
     working) and **Turn Off**, and the day it ends; off, **Turn On Link**. It lasts 7 days. The header's **Copy
     Link** copies it, or opens Invite by Link while it is off.
   - **Roles and removal** (admins): each member row's role select (on a phone, the role is a pill and its change
     is in the row's ⋯ menu, with Remove Member), each confirmed in words that say which. The only admin's own row
     is pinned (no select, no menu), marked "Only admin".
   - **Waiting to Join**: the invitations not yet answered, each with its address, a pill (Invited, Expired,
     Declined) and "Member · invited by Maya · ends in 5 days" (an invitation ends 28 days after it was last sent).
     An open one offers **Resend** (`POST /teams/:id/members/:member/resend`, at most once in 10 minutes, and it
     restarts the 28 days) and **Withdraw**; an ended or declined one **Invite Again** and **Remove**.
   - **The ⋯ menu** in the header: Edit Team (name and organisation; admins), Invite Link (admins), Leave Team
     (anyone but the only admin while others remain; leaving alone deletes the team, and says so), Delete Team
     (admins). **Leave Team** also stands under the side cards, off with why for the only admin. Each asks once.
     Leaving or deleting goes to My Work, with a toast, and the keyboard lands on My Work's row in the sidebar.
   - **Removed elsewhere.** A team the person is removed from (by an admin, or from another device) leaves the
     sidebar without a reload: the page reads the person's teams again when they come back to the tab (at most
     once in 30 seconds, as the Inbox does), and a team's page that finds they are no longer in it drops the team
     from the sidebar there and then, showing Team not found. A team left here comes back only when a read of the
     list made after the leave names it again (the person was added back elsewhere). Team not found stands alone:
     no tabs, filters, layout toggle or Create, since nothing can be made or found in a team the person is not in.
     In the editor's panel the team's pane has a **Members** button that opens the members card in a dialog;
     leaving or deleting there closes it, goes Home and puts the keyboard on the rail's Home.
3. **Answer an invitation.** Sidebar › Spaces › **Invites** (shown while any wait, with their count): a card per
   invitation with **Accept** and **Decline**. Accepting opens the team; declining takes the card away. Each says
   so in a toast. With none waiting it says where the teams are (Spaces) and offers **New Team**. When the teams
   couldn't be read (offline, refused) it says so, with **Try again**, rather than waiting for ever.
4. **Join by link.** The link (`liveworkspace.app/join?token=…`) lands on a thin page that shows the team and
   joins it, then opens the team's view in the Explorer. Signed out, it signs in and comes back. A long team or
   organisation name wraps inside its card, broken anywhere when it has no spaces, so a phone never scrolls
   sideways; the Explorer's team card and Invites cut theirs to one line instead.
5. **Decline from an email.** The email's Decline link (`/join/decline?token=…`) is a thin page that declines
   without an account, and points at the Explorer's Invites to accept instead.

The team dialogs (the panel's Members, New Team, Edit Team and Invite by Link) wear the dialog hero header
([dialog-hero-header.md](./dialog-hero-header.md)), drawn as people gathered with one being welcomed in, through an
open door at the left; Invite by Link's newcomer carries a link. Their lines are short enough for one line at the
dialog's width: Members "Who is in it, their roles and who is invited.", New Team "One home for your work, in every
app.", Edit Team "Saved for the whole team, in every app.", and Invite by Link "Anyone signed in who opens it joins
<team>." once on, "One link to join <team>, for 7 days." while off, the full sentence then in the dialog's body.

Old addresses keep working: `liveworkspace.app/account/teams` goes to `/explorer/invites`, and
`/account/teams/<id>` to that team's view, `/explorer/team?id=<id>` ([site.md](../010-site/site.md#your-account-account)).

#### A team's page

`/explorer/team?id=<id>` opens on **Files**, the first tab, since the team's work is what people usually come for;
`&tab=people`, `&tab=usage` and `&tab=audit` open the others, and Assets and Trash are the team's Assets and Trash
addresses ([A space's tabs](#a-spaces-tabs)) (an unknown tab, Audit Log for a Member, Usage with Pro
off or before the subscription service answers, or an older link's `&tab=library`, is Files). Until November 2026 the page opened on People; until December 2026 Files was called Library. A tab is part of the address, so Back returns to it; the Files lens
(`q`) stays on the Files tab alone. The sidebar keeps the team lit on every tab. The Explorer's own header, sidebar and bottom bar
are as on every view.

- **Header**: the team's badge (its initials on the brand), its name, its plan ("Free Plan", or the Pro tier, with
  Pro on), and one line: the organisation · how many members · how many invited · "You're an admin". At the right,
  the joined members' discs (four, then "+N"), one button for every role ("Show people", a hover card "People")
  that opens People as its tab does, address included, **Copy Link**, **Invite People** (admins: opens People and puts the
  keyboard in Invite by Email) and the ⋯ menu. On a phone the buttons fill the width under the name and the discs
  are left out.
- **Tabs**, in this order: Files (how many items and folders its root lists, once the list is loaded whole, so a
  library of folders alone never reads 0; owner, Work Tracker 1504), Assets, Trash, People (how many rows), Usage
  (with Pro on) and Audit Log (admins). A `tablist`; the arrow keys move between them.
- **People**: Invite by Email (admins), then one card: the chips **Everyone**, **Admins**, **Members** and
  **Pending** (shown while any invitation waits), each with its count, and **Find a person** (name or address);
  then the members as a table (Name with "you" and the address, Role, **Added**, the ⋯ menu) and Waiting to Join.
  Added is the day the person's row was made (the invitation, or the team for its maker), as accounts keeps no
  separate joined date. Beside it on a wide screen (under it on a phone): Invite Link (admins), Plan (with Pro on:
  the tier, "Pro for Teams raises the team's limits." and Upgrade Team, Ask an Admin or Manage Billing, as
  [subscription.md](../019-subscription/subscription.md) says), **What Each Role Can Do** (Admin "Invites people
  and runs the team.", Member "Works in the team's library.", each line under its badge; left out on a phone) and
  Leave Team.
- **Files**: the team's list, as before, under a toolbar in place of the pane's title: **All** and a chip per
  app the library holds, each its app's logo and name (livediagram, liveplanner, ...) and how many, in one row
  that scrolls sideways rather than wrapping, which set the
  lens's Opens in (`opens-in:plan`, so the Filter field and the address agree; the counts show once the list is
  loaded whole and stay while a chip narrows it, and the chips hide while only one kind is there); **Sort** (Last
  Changed, Name; kept on this device) in Cards; Cards or Details; Help; and **New** (the Create menu). Which apps'
  items it lists is the header's scope toggle.
  On a phone the toolbar is one calm row at every width from 320px up, nothing wrapping (Work Tracker 1516): at the
  left **Sort** as an icon button that opens a
  sheet of the orders with the current one ticked, wearing a small accent dot while an order other than Last Changed
  is on; and at the right **New**, the one filled button, its chevron opening the Create menu. Both are 36px
  tall (44px to a thumb) with one corner radius, left aligned with the cards below. The scope is the header's
  toggle, whose phone form is the **scope chip** (the current scope's logo, its name and a chevron, opening a bottom
  sheet of the two scopes with the current one ticked). Help leaves the row: on a phone it is the **Help**
  row of the team's ⋯ menu, beside Invite People. The kind chips, when there are two kinds or more, sit on their
  own row under it, scrolling sideways. From `sm` up the toolbar is as above, unchanged.
- **Usage** (owner, 2026-11-25; with Pro on, for everyone in the team): the team's usage against its limits, the
  same list as Settings' Your Usage (`UsageList`): a line saying everything in the team's library counts toward
  them, then each limit by group with its meter or its words, and on Free what Pro for Teams allows. It reads the
  subscription the page already holds: no request of its own. See
  [subscription.md](../019-subscription/subscription.md#what-people-see).
- **Audit Log**: see [team-audit-log.md](./team-audit-log.md#the-audit-log-on-a-teams-page).

The page's code (header, tabs, People) loads with the team's view, its Audit Log only when that tab opens, so the
Explorer's first load carries neither.

**What it loads.** The page asks accounts for the person's teams once as it opens (`GET /api/account/teams`, one
request, as before): the Invites row and its badge, and the team list itself, which
is fresher than the token's claim. A team's members and its join link are read only when its view opens (`GET
/api/account/teams/:id/members`), and again after a change there. The editor's panel asks nothing about teams until
its team's Members dialog opens. A change is shown at once: a team made, joined, renamed, left or deleted is laid
over the token's list for the rest of the page's life (in the panel too), and the host renews its token so the
next one names it.

**Dates.** Every date the Explorer, the Settings panel and liveworkspace.app's own pages show is written in the
browser's locale (its language and region order: "3 Nov 2026" in the UK, "Nov 3, 2026" in the US), never a fixed
one, through one shared formatter (`@liveworkspace/ui/date-format`). A time is written as the locale's clock writes it: "09:05" on a 24-hour clock, "9:05 AM" on a
12-hour one, never a padded "09:05 AM". It keeps one `Intl.DateTimeFormat` per set of
options and locale, made the first time it is asked for, so a list of thousands of rows makes none per row. A date
that has to be a given zone's day keeps its zone (the status page's days are UTC). Text a prerender would write
can't know the reader's locale, so dates are written only in the browser: the lists that carry them read their data
in the browser (the Explorer's items, Offline's list, the status history, the Settings rows), and a prerender
shows none.

**Names in sentences.** A toast or a confirmation that names an item, a folder, a team or a picture ("Moved “Plan”
to the Trash.", "Delete “Plan” for good?") isolates the name (FSI … PDI, `quoted` and `isolated` in the package): a
right-to-left name, or one holding a bidi override, stays inside its own run and never turns the words after it
around.

**Focus when a row leaves.** When the row keyboard focus was on leaves the list (deleted, moved to another folder or
team, restored or deleted for good from the Trash, dismissed from Shared With Me), focus goes to the same control on
the row that took its place, or on the row before when it was the last, never to the page's body. A row the list
only scrolled out of view isn't counted; focus is never pulled back to the list from elsewhere.

**A folder or team that is gone.** A folder link the index answers 404 for (deleted, out of reach, a stale
bookmark) shows a "Folder not found" card, an h2 under the pane's h1, with a button back to the person's own
work, the same card a missing team shows. Only other failures offer Try again.

### 5. Comments, actions and the Inbox live in liveworkspace

What the Inbox needs about comments and actions is stored in liveworkspace, keyed by app, item, tab and
element: each item pushes its threads and actions there as they change. The comment text itself stays in
the item's content, beside what it is about, so it saves, undoes and copies with it. The Inbox in the
Explorer is then one query across every app: threads you are in, mentions, and actions assigned to you or by you. Comment and mention emails
are sent from liveworkspace too.

The Inbox reads as a list and a reading pane (one-explorer-contracts.md "Inbox"): every row newest first under
Today, Earlier This Week and Older, a filter dropdown (All, My Actions, Assigned by Me, Comments, Form
Responses, each with its count), and the chosen row read in full beside it. On a phone and in the editor's panel the
pane takes the list's place, with Back; the filter is a dropdown in the pane's header row, in the panel and on the page. The pane offers only what the page can really do through the owning app's
own routes or editor (Reply and Resolve on a thread, Mark Done on an action in the editor that has it open); Open in
the app is always there.

The event log moves too, and spans apps the same way: the index records what it changes itself (made,
renamed, moved, trashed, restored, shared) and each app reports who edited what, kept 30 days
(`EVENT_RETENTION_MS`). It shows in one place: **History** on the menu of an item the person reaches directly
(`library/HistoryDialog.tsx`, read a page at a time with `itemHistory`); an item reached through a share link has
none, and a visitor's opens and copies show to the item's owner alone. The Timeline view, Home's What Happened and a
team's Team Activity were retired in November 2026 ([history.md](../../../../livediagram/docs/specs/013-workspace/history.md)).

### 6. Content lives in one Durable Object per item

As the RFC proposes, and as its reply agreed: one SQLite-backed object per item, which is also the
live room. It holds tabs and their elements (as rows or chunks, which removes D1's 2 MB row limit),
the change log, the sequence counter and presence. Saves go to the object instead of to D1, and the
object gives each change its number and stores it in one step. Images stay in liveworkspace's media
service, and so do previews, which the object draws when asked ([previews.md](../006-media/previews.md)).

Each app's D1 shrinks to what is genuinely its own, if anything (for example livediagram's community
publishing or a Plan's cross-item caches); everything the Explorer needs is gone from it.

### 7. Google Drive

The Drive mirror covers every app, not just livediagram. It moves to liveworkspace: liveworkspace
walks the index, asks each item's app for an export of its content, and keeps Drive in step.

## Order it was built in

1. **Contracts.** The index schema, the grant format, the registration and summary calls an app
   makes, and the content API each item's object exposes (read, save, export). Written down before
   code, in this folder.
2. **Guests in accounts.** The guest identity and hand-off on liveworkspace.app, with the
   guest-to-account merge.
3. **The index service** on liveworkspace.app: items, folders, sharing, opens,
   Trash, comments, actions, the Inbox query, and grants. Starts empty.
4. **`@liveworkspace/explorer`**, built against the index service and tried on liveworkspace.app.
5. **liveplanner first** (it holds no data): `PlanRoom` holds content, creation registers in the
   index, its Explorer opens on liveworkspace.app, comments, actions and the event log go to liveworkspace,
   and its own folders, tags, sharing, timeline, Inbox, teams mirror and content tables are removed.
6. **livedocuments, then livedesign**, the same way.
7. **livediagram last.** It runs on the liveworkspace account like the others; its people and documents
   from the historical livediagram.app come across with the migration (docs/migration.md at the repository
   root).

## Cost and performance

- **Opening an item** adds one grant request to liveworkspace before the room connects. It can run
  in parallel with loading the editor's code, and the grant is reused for its lifetime.
- **The index is one D1 database for every app.** It takes only metadata writes (create, rename,
  move, share, open, comment), not content saves, which is what made D1's single write queue a worry
  in the RFC. "Last opened" writes are the most frequent; they are batched and debounced. If the
  index ever reports "overloaded", it can be split by owner.
- **Home's panels load beside Home's read.** The dashboard (its read, the one pass and the layout) is in the
  Explorer's first load; Continue, Pinned, each movable widget and Edit Layout's bar are chunks of their own, fetched
  as the dashboard mounts, in parallel with Home's read, and each shows its loading look until its code is in. That
  keeps the Explorer within its first-load budget (liveworkspace/docs/specs/010-site/blueprints/site.md "Performance
  and limits").
- **Explorer lists** are index queries with indexes on owner, team, folder, app and last-opened, and
  are paged. On screen a long list holds only what is in view: List and Details rows are windowed, and
  the Cards layout (the default) reveals 60 cards at a time and keeps only the rows of item cards on
  screen, and a few either side, in the DOM, with spacers for the rest. Before that, a 2,000-item
  library scrolled to its end held 1,800 cards (35,000 nodes), and on an iPad in WebKit starting a
  rename blocked for 190 to 1,150 ms and each reveal for 250 to 330 ms; windowed, it holds 30 cards and
  neither blocks a frame for 50 ms (measured 2026-11-08).
- **The Explorer's dialogs load when first opened.** Share, Change Folder (an item's or a folder's), Use as Default,
  Default Folders, History and Share's Community tab are each fetched the first time one opens, never with
  the Explorer (`packages/explorer/src/explorer/Dialogs.tsx`; Share, Change Folder and the two defaults dialogs
  were about 28 KiB gzipped of `/explorer`'s first load). An item's or folder's ⋯ menu fetches the dialogs it
  offers as it opens, so a press on one of its rows finds the code in and the dialog opens in that press's own
  commit, taking focus as it always has; a dialog opened before its code lands draws once it does. A dialog whose
  code cannot load draws nothing. Since 2026-11-23 the rest of them are out of the first load too: the open dialog's
  own code (`OpenDialog.tsx`: the confirmations, Change Folder's spaces and This Browser's dialogs), New Team's form
  and the confirmation Trash and Shared With Me ask (`lazy-dialogs.ts`), with the dialog frame they share. The
  Explorer keeps only a shell (`Dialogs.tsx`) that draws the open one, and fetches their code once the page is idle
  (and the open dialog's as a ⋯ menu opens), about 12 KiB gzipped. `dialogs-lazy-load.test.ts` keeps them out of
  the first load.
- **The sections most visits never open load when shown.** Inbox, Invites, Gallery and Shape Libraries
  are each fetched from their own chunk (`packages/explorer/src/explorer/lazy-panes.ts`), and the Explorer fetches
  them all once it has drawn and the page is idle, so moving to one later draws it in the move's own commit.
  Landing on one, its section draws as soon as its code is in. What an event in History says
  (`library/history-model.ts`, `library/history-render.ts`) is apart from the dialog, and the dialog's code loads
  when it is first opened. On liveworkspace.app the Explorer also prefetches the Settings panel's All view without
  loading the panel itself (`preloadSettingsPanel` sits in a module of its own in `@liveworkspace/settings-ui`): a
  one-symbol import of the panel's module had put the whole panel in the first load. Together with Lucide's
  glyphs a module each, `/explorer/*` on liveworkspace.app went from 408 to 380 KiB gzipped (measured
  2026-11-09). `panes-lazy-load.test.ts` and `settings-panel-preload.test.ts` keep them out.
- **What only some lists draw loads with them.** The lens's chip row and the filtered list's empty card, Offline's own
  view, the Trash's view, Archived's band and the Details layout are each their own chunk too, fetched with the sections once the page is idle. The
  field, the lens's parsing and the filtering stay in the first load, so a lens in the address filters the list as it
  loads; until the chips' code is in, their row keeps its place (the same height, empty and hidden from assistive
  tech), and a list that opens in Details fetches it while its items load, its skeleton rows standing in. Together
  about 6.2 KiB gzipped off `/explorer` (2026-11-25).
  The phone's sidebar drawer (`SectionsDrawer.tsx`, fetched with the sections and as the sections bar is pressed) and the
  Plan card glyphs an Inbox row draws (`lib/explorer/card-glyph.tsx`, a 16px blank holding the place while they land) are
  their own chunks too, about 3 KiB gzipped off `/explorer` (2026-11-27).
- **Opening an item, ahead.** A pointer resting on an item's link for 80 ms (`INTENT_DELAY_MS`), or focus reaching
  one (a tile, a card, a row, a search result: any item link in the page), counts as intent, and the Explorer asks its
  host to fetch what that open will need (`prefetchItem`, `packages/explorer/src/explorer/intent-prefetch.ts`). It is
  bounded so a large grid never fans out: one link waits at a time (moving on cancels it, so sweeping the pointer
  across 500 rows starts nothing), one prefetch is in flight at a time (a newer intent waits for it, replacing any
  older one waiting), and each address is asked for once per page (up to 500, then the record starts again). It
  never runs with Save-Data on, on a slow connection (`effectiveType` 3g or slower), on a device with no pointer that
  can hover (`any-hover: none`, a phone or a tablet alone) or for a touch, where the press is the open itself. One
  pair of listeners on the Explorer's root does it (`use-intent-prefetch.ts`), so rows carry no handler and stay
  memoised; the prefetcher's code loads with the first intent, and the host's warm with the first warm, so neither
  weighs on the Explorer's first load.
  The page's host (`liveworkspace/apps/site/lib/explorer/item-prefetch.ts`) warms the editor the address opens:
  it fetches the editor's page for that address, without cookies and without the item's share code or place (the
  same static page for every item of the app, its HTML carrying the first render's payload), and adds a low-priority
  `<link rel="prefetch">` for each script, stylesheet and font the page names on its own origin (at most 80), each
  with the `crossorigin` it loads with, so the open finds them in the browser's cache. Once per app per page: every
  later intent on that app's items costs nothing, so a 500-item library visit asks for one page and its assets per
  app, however many items are pointed at. A warm still running after 8 s counts as done, so it never holds the slot;
  a failed one is tried again by the next intent. Only on the page's own origin (the Explorer on an app's address
  opening that app's items): the browser keeps one cache per site, so warming another site's editor from here (every
  item on liveworkspace.app, another app's item on an app's address) would never be read, and is skipped. What
  is prefetched names no item (the page is the same for all of them), so a prefetch says nothing about an item the
  reader could not open. The item's own data is not prefetched: the editor reads it with the reader's token and it is
  never cacheable (`no-cache`, a bearer header), so a copy fetched here could not be used by the page that opens.
  Reading the editor's page goes through `parseInert`, so every header the Explorer is served under (liveworkspace.app's
  and each app's) names the `liveworkspace-inert-parse` policy (each app's `016-platform/trusted-types.md`).
- **Changes show at once.** Rename, move, Trash, restore, archive, hide from Recent and dismiss lay their change over
  every loaded list before the index answers (the overlay, `packages/explorer/src/data/overlay.ts`), and a refusal
  takes it back with a toast naming the item and why ("Couldn’t rename “X”. Try again."). Taking one back removes
  only that change: a collaborator's rename or move that a list read in the meantime is what shows after, never the
  copy from before the action. Folders' rename, move and delete do the same over the folder tree. There is no star:
  Favourites were removed ([Favourites removed](#favourites-removed)).
- **A tile's picture** waits until the tile nears the screen: one IntersectionObserver per tile, attached once
  as the tile mounts and dropped once it fires (`library/blobs.ts`), never re-attached on a re-render.
- **Durable Objects** cost what the RFC estimates (roughly $14 a month at a million items), with
  hibernating WebSockets.
- **Content-derived summaries** (element counts for cards, whether it is empty) are pushed by the object on
  idle, at most once a minute per item, with retries.

## Decided

- The index is the source of truth for everything but content.
- Access is checked offline with short-lived grants signed by liveworkspace.
- Guests have one identity across every app.
- The Explorer UI is one package, shown once on liveworkspace.app/explorer, filtered to the app the
  person came from or All, and New creates that app's kind. Each app keeps the floating panel.
- Search covers the index only. The event log, comments, actions and the Inbox are centralised.
- Teams are made, run and answered in the Explorer, wherever it shows, and nowhere else.
- The Drive mirror covers every app.
- Item names: Canvas, Plan, Document, Design, applied as each app moves.

## Open questions

- The CLI and MCP server across apps.
- Proposed, not built: the Inbox putting a row off till later or marking it done (Later, Done, snooze). Read and
  unread are kept ([inbox-reading.md](inbox-reading.md)); a row leaves only when its work is done in its app.
- Proposed, not built: Mark Done on a Plan card from the Inbox. Done is the board's done column, which the Inbox
  doesn't know; the card opens on its board instead.
