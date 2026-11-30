# App boards

Status: **approved** (owner, 2026-11-30, verbatim: "The whiteboard with drawing should actually be a livediagram
board, where I can create a new canvas (in the same space as this space) or select one I already have. We should have
a different type of board for each of our apps, not just one whiteboard (so sub category) when none is selected it
just shows the logo of that app, a bit like how the screen defaults to the liveworkspace one. Once you do this change,
update anywhere using the old whiteboard etc to use the new type. Allow me to configure the sizes of it like i can for
screens").

An **app board** is a framed board on a room's wall that shows one file from one of the apps, live: a canvas, a plan,
a document, a design or a knowledgebase. There is one board per app. The [Plan Board](team-pieces.md#plan-board) was
the first; the others are the same piece pointed at their own app, and everything [Plan Board](team-pieces.md#plan-board)
says holds for every board unless this spec says otherwise. The drawing [Whiteboard](whiteboard.md) leaves the palette:
the Diagram Board is the board a room thinks on.

## The boards

| Board           | Shape kind        | App           | One file      | Its tabs | Tile blurb                          |
| --------------- | ----------------- | ------------- | ------------- | -------- | ----------------------------------- |
| Diagram Board   | `diagram-board`   | livediagram   | canvas        | Tab      | A livediagram canvas, live          |
| Plan Board      | `plan-board`      | liveplanner   | plan          | Board    | A liveplanner board, live           |
| Docs Board      | `docs-board`      | livedocuments | document      | Tab      | A livedocuments document, live      |
| Design Board    | `design-board`    | livedesign    | design        | Page     | A livedesign design, live           |
| Knowledge Board | `knowledge-board` | liveknowledge | knowledgebase | Page     | A liveknowledge knowledgebase, live |

**One kind per app**, not one kind with an app field: the kind is what every list in the editor already keys on (the
palette's tiles and groups, `Element · Added · <Kind>`, the drawings and 3D models, the wall pieces, the template
builders, the sizes table), so a board for each app is one more entry in each list and the app is read off the kind.
A field would have needed every one of those lists to learn to read it, and a stored Plan Board to be rewritten.

## Where they live

The palette's **Meet** category has a **Boards** group after **Present**, the five boards in the table's order
([Palette top-level categories](../010-palette/palette-top-level-categories.md)). Present keeps the Screen alone. Each
board's tile opens its sizes, as the Screen's tile does ([Sizes](#sizes)).

## Sizes

The owner's "configure the sizes of it like i can for screens" (2026-11-30). Every board takes the same four sizes, its
proportions 16 by 10, stored in `variant` as a Screen's size is (absent is the Medium):

| Size   | `variant` | Box       |
| ------ | --------- | --------- |
| Small  | `small`   | 192 × 120 |
| Medium | (none)    | 320 × 200 |
| Large  | `large`   | 480 × 300 |
| Wall   | `wall`    | 640 × 400 |

- **Placed** at a size from its tile's sizes, the Medium from the tile itself.
- **Changed in place** from the element menu's **Type** section (office.md "A piece's type"), keeping what it shows,
  its back on its wall and its middle along it.
- **Resized by hand** as a Screen is: a board keeps its resize handles and its proportions by default
  (`aspectLocked`); an Editor drags it, from `APP_BOARD_MIN` (160 × 100) up to `APP_BOARD_MAX`
  (1280 × 800). Resizing keeps its `variant`. Its menu has no Size section: the Type section's sizes answer "how big" (element-size.md "Scope", the owner, 2026-11-30: "a size accordion that does nothing").
- Every board **hangs on a wall** ([Wall pieces](wall-pieces.md)): placed against a wall it hangs there. There is no
  free-standing board (no easel): a board is a wall's.

## The face

- **The frame** is the Plan Board's: an aluminium-framed whiteboard with a marker tray, and a header strip carrying
  the app's mark and the board's name (**Diagram Board**) on the flat canvas. In Real 3D there is no header strip:
  its words cannot be drawn there, and an empty strip read as a grey bar (QA 2026-11-30), so the page or logo fills
  the whole white face. Only the Plan Board's still draws blank columns of cards; the other boards' still is the plain
  white face.
- **No file chosen** (`liveItem` absent): the face shows **the app's logo**, its mark over its name (**livediagram**),
  centred on the white face (under the header strip on the flat canvas), as an idle Screen shows the liveworkspace logo
  ([The idle face](screen-and-room-sign.md#the-idle-face)). For everyone alike: it never reads the session's role. Its
  name for a screen reader is "No canvas chosen" (the file's word). The logo is still: no motion.
- **A file chosen**: the Plan Board's states, in the board's own words: the file's live read-only frame laid out at
  `APP_BOARD_LAYOUT_WIDTH` (800 px) and scaled to the board, always the app's light theme; the still while it loads;
  **Locked Canvas** behind frosted glass for someone without access; **No Longer There**; **Couldn't show it just now**.
  The board keeps **no name** of the file (`liveName` and the tab's name are stored empty), so nothing of it is in the
  Space for people who can't open it.
- **In Real 3D** the face shows what the flat face shows, laid on the board's area as a page
  ([3D engine "A live wall screen shows its page"](../008-canvas/3d-engine.md#a-live-wall-screen-shows-its-page)): the
  logo while no file is chosen, the frame once it shows, the still with its note otherwise. The model scales with the
  board: its height follows its width at 16 by 10 as seen, never taller than the Medium's (its top stays under the
  wall's), its middle at the Medium's.
- **Pressing it** with a file chosen opens the file large in the Screen's file overlay (read-only, your own access) with
  **Open in livediagram** and, for an Editor, **Show This Tab on the Diagram Board** (the table's tab word).
- **Pressing it with none chosen** (the owner, 2026-11-30, verbatim: "I should be able to configure the plan in walk
  mode if none are there, IE create a new one (new tab) or attach existing one"): an Editor's press opens **Show on
  the Diagram Board** ([Choosing what it shows](#choosing-what-it-shows)), so they make a file (**New Canvas**) or
  attach one they have, without leaving the walk. It is the same press everywhere: walking or editing, flat or in Real
  3D (where a walking press reaches the board's hidden drawing through its model, and an editing press in Real 3D
  selects it, as it selects every piece). Its name is "Choose a Canvas for the Diagram Board", and hovered it says
  "Make a new canvas or attach one you have". A Participant or a Viewer pressing it while walking gets the reader, as
  before: titled with the board's name, with the line "A canvas from livediagram, live on the wall once an Editor
  chooses one."; editing, their press does nothing more than select. The face reads only whether the session is an
  Editor's (one boolean the editor host writes, never the editor's context), so it redraws only when the role
  changes."

## Choosing what it shows

An Editor chooses in **Show on the Diagram Board** (the board's name), the Screen's dialog with its File source alone,
listing that app's files only (Paste a Share Link, Find a File and Recent, each kept to the app; a pasted link to
another app says **That isn't a canvas**). It opens from the element menu's board section (titled with the board's
name: **Choose**, **Clear** and, once chosen, **Open in livediagram**), and from a press on the board while it has no
file ([The face](#the-face)). Either way a choice is the same one patch: one undo step, reaching everyone at once.

- **New Canvas** (the file's word): a button in the dialog's header row of the list that opens the app's own New flow
  in a new browser tab, filed **in this Space's own place**: its folder, or its team's library, as the Explorer's New
  files it (`/new?folder=<id>&team=<id>` on the app's site). The place is read once when the dialog opens (the Space's
  index entry); a Space the index cannot answer for (offline, signed out) opens the New flow with no place. Coming
  back to this tab, the dialog lists its Recent again, so the new file is at its top to choose.
- **Why not made from here.** Making a file of another app is two writes, the index's entry and the app's own
  content through that app's API under its own session; livehuddle holds neither the other app's API nor its
  content's shape, and adding that is new infrastructure. Opening the app's New flow in the same place is the
  platform's path for making any file, and the person chooses it as soon as they are back.

## Old whiteboards

- **The palette** no longer offers the **Whiteboard** or the **Easel Whiteboard**; Search finds neither.
- **Stored ones keep working.** A Space saved with a whiteboard loads it as it was, with its drawing, its drawing view,
  its 3D face and its roles ([Whiteboard](whiteboard.md)). It is never rewritten into a Diagram Board on load: its
  marks are people's work, which a Diagram Board has no place for.
- **The templates** place Diagram Boards where they placed whiteboards: each wall Whiteboard becomes a **Small**
  Diagram Board at its place on its wall (a box given a width keeps that width). An Easel Whiteboard in a room that
  also has a wall board (a Diagram Board or a Plan Board) is left out; one that was its room's only board becomes a
  Small Diagram Board on that room's wall, nearest where it stood. The template list is
  [Whiteboard "In the templates"](whiteboard.md#in-the-templates), read with this rule.

## Share roles

| Who             | Every board                                                                                    |
| --------------- | ---------------------------------------------------------------------------------------------- |
| **Editor**      | Places, moves, resizes, retypes and deletes it; chooses, clears or makes its file; picks a tab |
| **Participant** | Sees it and opens it large, live only with their own access to the file                        |
| **Viewer**      | Sees it and opens it large, live only with their own access to the file                        |

An idle board pressed: an Editor gets the dialog; a Participant or a Viewer gets the reader's line that an Editor
chooses its file (walking), or nothing (editing).

Choosing, clearing, New and Show This Tab are editing (`can.edit`): the element menu's board section, the idle
board's press, the dialog and the overlay's button are an Editor's alone, and the room drops a Participant's or Viewer's patch to a board's fields
as it drops any element change from them.

## Telemetry ([Telemetry](../017-telemetry/telemetry.md))

- Placing one: `Element · Added · <Kind>` (`Diagram-board`, `Plan-board`, `Docs-board`, `Design-board`,
  `Knowledge-board`).
- Its file chosen, cleared or a tab shown: `Element · Changed · <Kind>`.
- Opening it large: `Canvas · Used · <Board>Open` (`DiagramBoardOpen`, `PlanBoardOpen`, `DocsBoardOpen`,
  `DesignBoardOpen`, `KnowledgeBoardOpen`); an idle board pressed by an Editor, opening its dialog: `Canvas · Used ·
BoardChoose`; New pressed: `Canvas · Used · BoardNewFile`. Never the file, never who.

## What it costs

The Plan Board's costs, shared: no file or off screen, nothing beyond its drawing; live, one frame of the app,
holding one of the page's `LIVE_EMBEDS_MAX` (3) live places shared with every board and Screen. A board with no file
draws its logo from the app's mark (an SVG already in the editor's first load). Its press reads one boolean (the session is an Editor's) from a store the editor host writes once, so no face redraws with the editor; the dialog's code loads only when it first opens, as it does from the menu. The dialog asks the index for this
Space's place once per opening. In Real 3D an idle board lays one small page of its logo on its face, written only
when the camera moves.

## Not in scope

- Drawing on a board (the old whiteboards' strokes), or editing the file in place (every live embed is read-only).
- A board that shows another app's file than its own, or a free-standing easel board.
- Making the file without leaving the Space ([Why not made from here](#choosing-what-it-shows)).
