# Tab folders

## Why

A plan's tabs are a flat, ordered list along the tab bar. Once a plan grows past a handful of tabs that list gets unwieldy. Users want to group related tabs into a named **folder**, e.g. put three tabs under "Organisation" and two under "Plans", that takes one chip of space on the bar when they're not using it.

This is the editor's tab bar only. It is unrelated to [Folders](../013-workspace/folders.md), which files **plans** in the Explorer.

## Scope

- **One level.** A folder contains tabs; folders never contain folders.
- **Beside the order, not in the body.** Tab order lives on the plan's `plan_tabs` row for the tab, not on the `tabs` body row ([Tab ↔ project many-to-many](tab-project-many-to-many.md)). Folder membership lives in the same place, so a content save never touches it, and a tab shared into two plans can sit in a folder in one and loose in the other. Folder membership is **never** part of the tab body (`tabs.data`).
- **Identified by name.** There is no folder entity or table. A folder _is_ a name string. It exists as long as at least one tab in the plan carries that name; it disappears when the last member leaves. Renaming a folder = rewriting the name on every member.

## Data model

The plan's `plan_tabs` table ([Tab ↔ project many-to-many](tab-project-many-to-many.md), `apps/api/src/plan-room/plan-schema.ts`) carries one nullable column:

```sql
folder TEXT,  -- NULL = loose (no folder)
```

No index (folders are derived by a client-side scan over the already-ordered read). The column is intentionally **not** mirrored onto the `tabs` table: folder membership is about where the tab sits, not what it holds.

### Folder colour

A second nullable column beside it holds the colour someone chose for the folder:

```sql
plan_tabs.folder_color TEXT  -- NULL = Automatic (the colour from the folder's name)
```

- **A hue name, never a colour value.** It is one of the eight folder hues (`blue`, `violet`, `emerald`, `amber`, `rose`, `cyan`, `orange`, `pink`; `TAB_FOLDER_COLOURS` in `@liveworkspace/api-schema/tab-folder-colour`), so each appearance keeps its own ink for it, light and dark, and nothing stored can be a colour the bar can't read. Anything else refuses the write (400 `invalid tabs`).
- **Every member carries the same value.** There is still no folder row: a folder's colour is its first member's non-null `folder_color`, else the Automatic pick from its name ("Tab bar rendering"). Setting a colour writes it on every member in one change (one undo step); a tab that joins a folder takes the folder's colour; a tab that leaves one drops it. A loose tab has none.
- **Renaming keeps it.** Renaming rewrites the name on every member and leaves their colour alone, so a folder with a chosen colour keeps it under its new name (a folder on Automatic takes its new name's pick). Renaming into a name another folder already uses merges the two, and the merged folder takes that folder's colour, else the renamed one's.
- **Added as its own schema step** (`ALTER TABLE plan_tabs ADD COLUMN folder_color TEXT NULL`, in the plan's own SQLite, never D1); every row already there reads as Automatic.

## Ordering: one flat list, folders are contiguous runs

There is **one** order per plan (`plan_tabs.order_index`). A folder is a **maximal run of adjacent tabs that share a folder name**, drawn under one chip. There is no second ordering dimension and no per-folder order.

To keep that invariant true after any reorder or membership change, the client **normalizes** the order before persisting:

> Stable-sort the tabs by the key `(folderAnchorIndex, originalIndex)`, where `folderAnchorIndex` is the minimum original index among all tabs sharing that (non-empty) folder name. Loose tabs anchor on their own index.

This groups every folder's tabs at the position of the folder's first member, preserves each tab's order within its folder, and interleaves loose tabs by position. Normalization is idempotent and preserves tab object identity for tabs whose content did not change (so the autosave content diff doesn't spuriously re-save bodies). The single implementation lives in `packages/project/src/tab-folders.ts` (`normalizeFolderOrder`, `groupTabsIntoRuns`, `folderNamesInProject`) and is used by the tab-bar renderer and the editor's tab actions (`useTabActions`, `useTabFolders`) before they save. The server keeps the order it is sent; it only trims folder names.

A drag both reorders AND sets membership: the dropped tab **adopts the drop target's folder** (see "Membership UX" below), then normalization re-groups the runs. So dragging never "snaps back": it moves the tab to wherever it was dropped, in or out of a folder.

## Membership UX

Folder membership changes two ways:

**1. Drag and drop.** Dropping a tab onto a folder's tabs (or onto the folder chip, which targets the run's first member, so it works while the members are tucked away too) **joins** that folder; dropping it among loose tabs makes it **loose**; dropping it among a different folder's tabs **moves** it there. The tab simply adopts the drop target's folder. `reorderTabs` performs the membership change in the same commit as the reorder.

**Drop position is deterministic + shown.** While dragging, the tab bar reads the pointer's position within the hovered tab: the left half means "land **before** this tab", the right half means "land **after**", and a vertical **insertion caret** renders in that exact gap so the user can see where the tab will go before releasing. `reorderTabs` takes a `placeBefore` flag (set from that side) and recomputes the target index _after_ removing the source, so the result matches the caret regardless of drag direction. (Dropping onto a folder chip omits the flag and joins at the run's head, as above.) Before this, the only cue was a highlight ring around the whole target and the landing side flipped with drag direction, so the drop was hard to predict.

**2. The tab's right-click / ellipsis menu**: an **Organise in Tab Folder** row that opens a centred **modal** (`AddTabToFolderDialog`, drawn by the shared `TabFolderList` in `packages/workbench/src/components/chrome/TabFolderList.tsx`, the same in every editor), under the dialog hero header with its tab folder art ([Dialog hero header](../../../../liveworkspace/docs/specs/004-index/dialog-hero-header.md)). The row and the dialog title both read **Organise in Tab Folder**, which says which folders it means and that it also moves a tab between folders and out of one. The dialog is a **list of full-width rows**, one column at every width, so a long folder name shows in full: it wraps, and is never cut to a few letters.

- **New Folder**, first (owner, 2026-11-23), a dashed row. Pressing it turns it into an inline editor row: the colour button, a focused name field and **Add**. Enter or Add creates the folder and moves the tab into it; Esc puts the dashed row back. Choosing a colour is optional: left alone, the button previews the Automatic colour live as the name is typed, and the folder is made on Automatic; picked, the new folder stores it. Typing a name a folder already uses (same name = same folder) says "Moves into the existing folder" under the field, and the button shows that folder's colour and is disabled there (its own row changes it).
- **No Folder**, next: a neutral glyph and "Loose on the bar"; marked **Current** when the tab is loose.
- **A row per folder** in this plan, in bar order: a rounded tile tinted in the folder's colour holding the stacked folder glyph the chip draws, the name, and under it how many tabs it holds ("1 tab", "3 tabs"). The current folder's row carries a **Current** pill. On the right sits the folder's **Edit** button, its one editing control (below).

Pressing No Folder or a folder's row moves the tab and closes the dialog; pressing the current one just closes it. The **colour button**, in New Folder's editor and a folder's editor, never moves the tab. It is a swatch circle in the folder's colour with the tooltip **Folder Colour**, and opens a small popover anchored to it: a radio group of the eight hues plus **Automatic** (drawn in the name's colour with an "Auto" mark), the one in force ringed and checked. Picking sets the editor's colour, which the row's tile previews at once; Add or Save writes it, closes the popover and keeps the dialog open.

**Editing a folder** (Work Tracker 1566). A folder's **Edit** button is a quiet pill holding the folder's colour dot and the word Edit, tooltip **Edit Folder**: the folder's name and its colour are changed in one place, never by a stray icon. Pressing it never moves the tab: it turns that row into the folder editor, the New Folder editor again with the folder's own name (selected, so typing replaces it) and colour filled in, ringed like New Folder's while it is open, then **Cancel** and **Save**. One folder is edited at a time. **Save** or Enter renames the folder on every member and sets the colour chosen, in one change (one undo step, live to collaborators, the same rename the chip's double-click makes), and the row comes back under its new name with focus on its Edit button; an unchanged name with a new colour sets only the colour, and nothing changed writes nothing. **Cancel** or Esc puts the row back as it was, the dialog staying open (a second Esc closes it); an input method's Esc, ending a composition, is the input method's. A blank name can't be saved. Typing another folder's name says "Joins the existing folder, in its colour" under the field: saving merges into that folder, in its colour, so the colour button is disabled there. If the folder goes while its editor is open (a collaborator renamed it, or its last tab left), the editor closes. The new name shows on the tab bar at once for everyone with the item open, and the folder stays open or shut as it was. An app that hands the dialog no rename keeps the colour button alone on each row, picking applying at once.

**Keyboard and screen readers.** The rows are buttons in reading order, Tab and Shift+Tab moving through each row and its Edit button. A folder row's accessible name is "Plans, 3 tabs", with ", current folder" on the current one; its Edit button's is "Edit Folder Plans: name and colour", and in the editor the field is "Folder name" and the colour button's "Folder Colour for Plans: Blue" (or "Automatic, Blue"). In the popover the arrow keys move through the swatches (wrapping; Home and End jump to the ends), Enter or Space picks, and Esc closes the popover first, focus going back to its button; a second Esc closes the dialog. The popover's fade and the rows' hover wash are off under reduced motion.

**Share roles.** Only an Editor reaches the dialog (the tab menu's organise rows are an Editor's), so only an Editor creates, renames or recolours a folder. A Participant and a Viewer see every folder in its colour on the bar and never a colour button, and the api refuses their order write (`gateEdit`, 403) as for any tab-order write.

## Tab bar rendering

`TabBar` maps over `groupTabsIntoRuns(tabs)` and hands the runs to the shared strip (`packages/workbench/src/components/chrome/TabStrip.tsx`, with `TabFrame` and `TabFolderGroup` beside it), so all four editors draw tabs and folders alike:

- **Loose** entries render a tab, as [How a tab looks](../007-editor/editor-app.md#how-a-tab-looks) describes.
- **A folder opens in place, in the strip.** Its **chip**, the folder's header, comes first: a folder glyph and the folder's name, both in the folder's ink, the tabs' own height and padding, with no box of its own (the shelf is its container) and the tabs' inset wash, in the folder's tint, on hover. There is no count badge: the **glyph stacks to say how many tabs the folder holds**, one folder for one tab, two stacked for two and three for three or more, each folder behind stepping up and to the right, fainter, and cut away (with a hairline gap) where the ones in front sit, so it reads on any shelf tint in either appearance. A folder that gains a layer slides it out from behind the front one over 220 ms (at once under reduced motion). The exact count is in the chip's accessible name ("Plans, 5 tabs"). The stack stays whether the folder is open or shut, and there is no chevron: the tabs laid out after the chip are what show it open. **The folder chip has no tooltip**, neither a hover card nor a native `title`, in any state (the owner's call, an exception to the rule that controls carry tooltips): its name is on it, and what a click (and, for an Editor, a double-click) does is in its `aria-description`; `aria-expanded` tells assistive technology. Clicking the chip, or Enter or Space on it, **expands the folder's tabs inline, right after the chip**; clicking again collapses them, unless the folder holds the open tab (below). Their width eases open or shut over 180 ms and the neighbours slide along (at once under reduced motion); once it has shut, the strip brings the open tab back into view if the folder's shrinking left it past the edge. There is no popover and no list: the folder never leaves the strip.
- **The folder's tabs read as one group.** The chip and its tabs stand on a **shelf**, a faint tint of the folder's colour rounded on top like a tab and standing on the bottom edge like them. The shelf is always there, open or shut, so a folder reads as one container; the chip is its first cell. A **4px margin** on each side of the shelf, on top of the strip's 2px gap between tabs, keeps it clear of the tab or folder beside it (6px; two folders in a row, 8px between their shelves) and of Add tab; tabs next to tabs keep the 2px gap. The open tab's card stands on the shelf, and slides over it like any other tab's ([How a tab looks](../007-editor/editor-app.md#how-a-tab-looks)).
- **The folder's colour is the one chosen for it, else it comes from its name.** A folder with a chosen colour ("Folder colour" above) draws in it; one on Automatic takes a stable pick from the eight hues (blue, violet, emerald, amber, rose, cyan, orange, pink) made from its name, so it keeps its colour from visit to visit. Every collaborator sees the same one either way. The colour drives the chip, the shelf and the folder's row in the Organise dialog, each hue with a light ink and a dark one (`packages/workbench/src/components/chrome/folder-colour.ts`, `folderStyle` taking the resolved hue).
- **The folder holding the open tab stays open.** Opening a tab inside a collapsed folder (from the Tabs list, a link, search or the keyboard) opens the folder, so every tab it holds sits beside the one you are on. While the open tab is in it, the folder can't be shut: a click, Enter or Space on its chip doesn't shut it but brings the open tab back into view (reaching the chip on a phone scrolls the strip back), the chip is `aria-disabled` and keeps the default cursor, and its `aria-description` says "It holds the tab you're on, so it stays open" (still no tooltip). It stays a drop target and, for an Editor, a double-click still renames it. Open is worked out as the strip draws, this visit's open folders plus the one holding the open tab, and is never written, so nothing is stored or broadcast and nobody else's folders change. Open a tab outside the folder and it goes back to how this visit left it: shut again if it was shut, and free to shut if it was open.
- **Open or closed belongs to this visit.** Folders start collapsed, except on a small bar on desktop (below); nothing about expanding one is stored or broadcast, and switching tabs never closes one this visit opened. Renaming a folder keeps it open or closed as it was.
- **A small bar starts with its folders open, on desktop.** When the editor loads, every folder starts open if the bar holds at most 3 folders, no folder holds more than 3 tabs, and the bar holds at most 9 tabs in all, loose tabs included; otherwise every folder starts shut. The owner's reason: a small file shows every tab at once, while a busy one starts tidy with its folders shut. A phone or narrow window (the editor's phone layout, `PHONE_MEDIA_QUERY`) always starts with them shut. It is decided once, on load (the first time the bar has tabs), from the bar as it loads: a folder opened or shut later in the visit keeps that choice, folders added later start shut, and the folder holding the open tab stays open as above. Like any open folder it is this visit's alone, never stored or broadcast.
- **Expanding brings the group into view.** When the expanded tabs run past the strip's edge, the strip scrolls the least distance that shows the whole folder (or as much of it as fits, from the chip), clear of the edge fade, so on a phone the folder's tabs come on screen.
- **Presence.** A collapsed folder's chip carries the presence stack of the people on its tucked-away members (a collapsed folder never holds the open tab).
- **Dragging.** Holding a dragged tab over a collapsed chip for half a second springs the folder open, so the tab can land between its members; dropping it on the chip joins the folder at its head, open or not. The dragged tab dims while it moves and a 2 px caret marks where it will land.
- **Keyboard and screen readers.** The strip is a horizontal `toolbar` named "Tabs", not a `tablist`: a tab holds its avatars and menu button beside its name, and a tablist may own nothing but tabs. Each tab's name is a plain button, `aria-current="page"` on the open one (not `aria-pressed`, which would read as a toggle a second press turns off); each chip is a button too, with `aria-expanded` and the name "Planning, 3 tabs", that toggles rather than opens, and is `aria-disabled` while its folder holds the open tab. The strip is one Tab stop, the open tab's name, and Tab goes on to Add tab. Left and Right move through every control in the strip in order (each tab's name, its avatars, the open tab's menu button, each chip), skipping tucked-away members, which are `inert`; Home and End go to the first and last. Enter or Space opens a tab, toggles a folder (except the one holding the open tab) or presses the button; Shift+F10 or the context-menu key on a tab opens its menu, as a right-click does. Nothing keys on the ARIA: the strip finds its tabs by `data-tab`, `data-tab-key` and `data-active`.
- Double-clicking the chip renames the folder (rewrites every member).

## Persistence & realtime

Folder rides the **same wire path as `orderIndex`**, never the per-tab content `PUT`:

- `PUT /api/projects/:id` body widens from `{ name?, tabIds? }` to also accept `{ tabs?: { id, folder? }[] }`. New clients send `tabs` (order = array position, plus folder); the server falls back to `tabIds` (folder null) for older clients. Empty/whitespace folder names are trimmed to NULL server-side. An entry that is neither a tab id nor `{ id, folder? }` with a text or null folder refuses the whole request (400 `invalid tabs`) before anything is written, the rename included.
- The `project-meta` room op's `tabs` entries widen to `{ id, name, orderIndex, folder? }` so a peer's folder change applies live. `folder` is optional throughout, so an older peer/client omitting it is treated as loose, so there is no parse break.
- `reorderTabs` (`apps/api/src/db/tabs.ts`) writes `plan_tabs.folder` alongside `order_index`. The per-tab content save leaves `plan_tabs.folder` untouched, so a content save can never clobber membership.
- The persisted tab body strips `folder` (centralised with `templateChosen` in `stripUiTabFields`), so folder never leaks into `tabs.data`.
- Each `tabs` entry also takes `folderColor?: string | null`, a hue name or null for Automatic. Present, it is written as sent. **Omitted, the stored colour is kept**, except that a tab whose folder the request changes takes the colour of its new folder's other members (their colour in the request, else as stored), and a loose tab has none. So a write that knows nothing of colour (an older client, an agent's `{ id, folder }` move) keeps a folder's colour and files a tab into it in that colour. The rule is `reorderTabs` in `packages/index-app/src/item-tab-order.ts`, one for every product. The editor sends every foldered tab's colour (null for Automatic) with every order write.
- The tab and summary DTOs, the `project-meta` op's `tabs` entries, a copy, a snapshot, the Drive file and the offline store carry `folderColor` beside `folder`, optional everywhere, so an older peer or file omitting it reads as Automatic, and a stray value in a file is dropped.

## Telemetry

Reuses the closed vocabulary ([Telemetry + public transparency dashboard](../017-telemetry/telemetry.md)) with **the subject deciding the category**, and every event carries a `type` so none of it collides with tab lifecycle:

| What Happened                   | Event                |
| ------------------------------- | -------------------- |
| A tab was filed into a folder   | `Tab·Moved·Folder`   |
| A tab was taken out of a folder | `Tab·Removed·Folder` |
| A folder came into existence    | `Folder·Created·Tab` |
| A folder was renamed            | `Folder·Renamed·Tab` |

The folder **name is user content** and is never sent as the `type` argument; the `Tab` type on the `Folder` events distinguishes a tab folder from an explorer folder of projects, nothing more.

The `type` is not decoration. A dashboard metric card selects rows by an exact `type` match and `null` is a value, so the original untyped spelling of this table (`Tab·Created` for a new folder, `Tab·Renamed` for a folder rename) landed folder operations in the headline "Tabs Created" and "Tabs Renamed" cards, inflating a count of tabs with a count of folders.

**A colour pick sends no event.** `Folder·Changed` is already the Explorer's default-folder event (its Default Folders Set card counts every type), so a colour event needs its own action and a card on every product's dashboard first; until then the colour is not measured. It would carry the hue (a preset), never the folder's name.

Two further rules, both learned from the untyped version:

- **A new folder emits two events**, `Folder·Created·Tab` then `Tab·Moved·Folder`, because typing a name the plan hasn't used is genuinely two facts (the folder exists; this tab is in it). Emitting only the creation made "tabs filed into folders" undercount by exactly the number of folders anyone created. Listed with the other deliberate double-emits in [Telemetry + public transparency dashboard](../017-telemetry/telemetry.md).
- **The menu and the drag report identically.** Membership can change either from the ellipsis menu or from a drag that adopts the drop target's folder, and the two had drifted: leaving a folder by menu counted as `Tab·Removed`, leaving it by drag counted as `Tab·Reordered`. Which control someone reached for is not the fact being measured, so both paths go through one module (`../packages/workbench/src/hooks/persistence/tab-folder-reporting.ts`). A drag that crosses a folder boundary reports the membership change and **not** the reorder it came with; `Tab·Reordered` now means a reorder that changed nothing else.

## Agents

The MCP and the CLI see and use tab folders through the tab-order write the editor's save path uses (`PUT /api/projects/:id`
with `tabs`), so a folder stays a name on the link row and nothing new is stored.

- **Reading.** `read_project`'s `tabs` list, in the plan's order, gives a tab in a folder its `folder` name; a loose tab has
  none. `tab ls` prints `in "<folder>"` after such a tab. Anyone who can read the plan sees its folders, a Viewer included.
- **A new tab in a folder.** `add_tab` (and `tab add --folder`) takes an optional `folder`: an existing name adds the new tab
  as that folder's last tab, a new name starts a folder holding it, at the end of the bar. Without it the tab is loose at
  the end, as before. The tab is made first; if it can't then be filed, it is kept and the answer says why.
- **Existing tabs.** `change_tabs` (and `tab folder`, one change a run) takes up to 50 changes, applied in order, each
  seeing the ones before it:
  - `move { tab, folder }`: a tab (its id, or a name one tab alone has) into the folder named; an existing folder takes it
    as its last tab, a new name starts a folder where the tab stands; `folder: null` makes it loose, just outside the
    folder it left (before it from the folder's head, else after it).
  - `rename_folder { folder, to }`: every member takes the new name; a name another folder has merges the two, at the
    first one's place, as the editor's rename does.
  - `ungroup { folder }`: every member loose, where it stands.

  An unknown or ambiguous tab, an unknown folder, or an empty or over-60-character name refuses the whole call in words
  (naming the plan's tabs or folders) before anything is written. A call that changes nothing writes nothing.

- **Order.** The changes are planned over the tabs in order and normalised with `normalizeFolderOrder`, and nothing else
  moves: joining an existing folder places the tab after its last member rather than pulling the folder to the tab, so
  the other tabs keep their places. The new order is one write naming every tab's `{ id, folder }`.
- **Open editors.** An agent's tab-order write reaches everyone with the plan open as the meta op an editor's reorder
  sends (the api relays it, as it relays an agent's rename), so their bars regroup at once. An editor's own reorder is
  sent to the room by the editor and is not relayed again.
- **Roles.** Only an Editor changes folders: the write is the edit-gated `PUT`, so a Participant's or a Viewer's grant
  is refused (403, answered in words: "Only an Editor can change tab folders"), and a read-only token never reaches it
  (`change_tabs` is a write tool). Editor, Participant and Viewer all see folders in `read_project`.
- **One implementation.** The changes are planned once for every product (`@liveworkspace/agent-verbs/tab-folders`),
  the tool is declared once in each product's words (`@liveworkspace/agent-verbs/mcp/tab-folder-tools`), and the CLI
  verb is shared too (`@liveworkspace/agent-verbs/verbs/tab-folder`).

## Edge cases

- **Active tab in a folder** → the folder stays open while the tab is open, and its chip won't shut it; opening a tab outside the folder returns it to this visit's open or shut state.
- **One-tab folder** → valid; renders as a chip with its one tab tucked away until expanded.
- **Empty/whitespace name** → treated as loose everywhere (client normalize, create handler rejects, server trims to NULL).
- **Name uniqueness within a plan** → same name is the same folder (members merge into one run on normalize).
- **Shared tab, foldered in A, loose in B** → naturally correct: folder is on each plan's `plan_tabs` row, never in the body that is kept in step.
- **Two members disagree on a colour** (left by an older write) → the first member's in bar order wins; the next colour change writes one value on every member.

## Cross-references

- [Per-tab storage](per-tab-storage.md): per-tab storage; folder is link metadata, not body content.
- [Tab ↔ project many-to-many](tab-project-many-to-many.md): the `plan_tabs` table the folder column sits on.
- [Telemetry + public transparency dashboard](../017-telemetry/telemetry.md): telemetry enums reused here.
