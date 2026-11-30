# Whiteboard

Status: **approved** (owner, 2026-11-28, the immersive batch: "a wall-mounted (and a free-standing easel variant)
board people walk up to and sketch on together").

A **Whiteboard** is a white board people walk up to and draw on together: pen strokes in a few colours, a
highlighter, an eraser and short text labels. Everyone drawing on the same board sees each other's strokes land as
they are drawn and each other's pens move. It comes in two kinds:

- **Whiteboard** (`whiteboard`): hung on a wall, a white panel in a slim aluminium frame with a marker tray.
- **Easel Whiteboard** (`whiteboard-easel`): the same board on a free-standing A-frame easel, for the middle of a
  room or out of doors.

**Retired from the palette** (owner, 2026-11-30: "The whiteboard with drawing should actually be a livediagram
board"): the [Diagram Board](app-boards.md) takes its place in the palette and the templates. A Space saved with a
whiteboard keeps it, and everything below still holds for it ([App boards "Old whiteboards"](app-boards.md#old-whiteboards)).

It is an [Office](office.md) piece in every way not said here: an Editor's to place, move, resize and delete, no
words of its own, aspect locked. Neither kind turns. It is never a sticky note: livehuddle has none
([Not in livehuddle](../002-project-scope/not-in-livehuddle.md)), and a whiteboard holds strokes and labels only.

## Why

A meeting room that can't be scribbled on is half a meeting room. Explaining an idea with a box and two arrows is
the most natural thing people do at a whiteboard, and a Space that has one where the team stands needs no other tool
opened beside it.

## Where it lives

Neither is in the palette any more (it was the **Meet** category's, beside the Notice Board); a stored one is drawn
and used as before. Shape kinds: `whiteboard` and
`whiteboard-easel`. Defaults: the wall board 200 × 132, the easel 128 × 156. The wall board is
[wall mounted](wall-pieces.md): placed against a wall it hangs there.

## The face

- **The drawing shows on the board**, on the canvas and in 3D: every stroke and label, scaled to the board's
  writing area. An empty board is plain white with a faint **Draw Here** line (in Edit only it reads the same).
- **While walking**, standing at the board (your feet within reach of its front) shows a **Draw** bubble over it;
  **Enter** or **Space** opens the drawing view, as a press anywhere on the board does from wherever you stand. The
  press never walks you to it.
- Out of Avatar mode a press selects the board like any piece; its **…** menu holds the **Whiteboard** section: how
  many marks it holds ("12 Marks on the Board", or "The Board Is Blank"), **Download PNG**, and, for an Editor,
  **Clear Board** (asked first, as in the view).

## The drawing view

A centred dialog over the dimmed canvas, the same size whatever is drawn (steady height): its own illustrated
header (**Whiteboard**, with the board's state as its subtitle: "3 People Drawing" or "Draw Together"), the board
large in the middle at its own aspect, and a toolbar along its top.

- **Pens**: six inks, **Black** (the default), **Red**, **Blue**, **Green**, **Orange** and **Purple**, each a dot.
  Three widths, **Fine**, **Medium** (the default) and **Bold**.
- **Highlighter**: a broad, see-through stroke in the chosen ink, drawn under the pen strokes.
- **Eraser**: drag across strokes and labels to erase them, each as a whole. You erase only what you may (below);
  what you may not is left.
- **Text**: a press on the board opens a small field there; **Enter** places the label (up to 60 characters),
  **Escape** drops it.
- **Undo** takes back your own last mark on this board drawn since the view opened (`Ctrl Z` or `⌘ Z` too). It
  never takes back anyone else's mark.
- **Clear** (Editors only) empties the board for everyone, asked first ("Clear the whiteboard?"); it can't be undone.
- **Download PNG**: the board as a picture, for everyone.
- **Other people's pens**: while someone else has the same board open and their pen is over it, a small dot in their
  colour with their name follows it, and the stroke they are drawing appears as they draw it.
- **Closing**: Escape, the Close button or a press on the dimmed canvas. Leaving the tab closes it.
- **A Viewer** opens the same view to watch: no toolbar beyond **Download PNG**, and the line **Viewers Watch the
  Board** under the board.
- **On a phone** the dialog takes the screen's width less 12 px each side; a finger draws (one finger, no pinch).
- **Reduced motion**: nothing animates beyond the dialog's own fade.

## Strokes and their limits

- **A stroke** is stored as a compact path: the board is a fixed grid of 640 × 400 board units, a stroke's points are
  whole units, the first absolute and the rest as steps from the one before, simplified on release so the line keeps
  its look with far fewer points (at most 240 points a stroke; a longer one is simplified harder, never refused).
  It draws as a smooth curve through its points that keeps its corners: wherever the line turns sharper than 60
  degrees the curve breaks, so a drawn box stays a box and an arrow keeps its point, rather than rounding into a blob.
- **A label** is its words, its ink and where it starts.
- **A board holds** up to 400 marks and up to 8,000 stroke points in all. A full board says **The Board Is Full:
  Erase Something or Ask an Editor to Clear It** and draws nothing more until there is room.
- **Who drew what**: each mark carries its drawer's signing key (the adder key a Notice Board note carries), never a
  name.

## How a change travels

- **Marks travel as deltas** ([Collab race hardening](../012-collaboration/collab-race-hardening.md)), never inside a
  whole-element update: a finished stroke or a placed label is one `board-mark` delta; an erase is one `board-erase`
  naming the marks it removes with each one's signer; a clear is one `board-clear`. Two people drawing at once both
  land, in the room's order. The board's caps and a duplicate id are checked where the delta is applied, on every
  screen alike.
- **The stroke being drawn and the pen's place** travel as `board-ink`, a presence op at most 20 a second carrying the
  pen's place and the points drawn since the last one. Nothing about it is stored, ordered or replayed; it reaches
  only the screens that have that board open.
- A whole-element update (an Editor moving the board) keeps every receiver's own marks, as a Notice Board keeps its
  notes.

## In 3D

The board's face in the [3D view](../008-canvas/3d-engine.md) shows the current drawing as a picture on its writing
area, legible from the Walk camera's zoom. The picture is drawn again only when the marks change, at most four times
a second, and a board out of the scene holds no picture. A blank board shows the same faint **Draw Here** as on the
canvas, so the face mirrors the flat one: one picture drawn once and shared by every blank board on the tab (a Plan
Board's face never shows it). The face is unlit, as a Screen's glass is, so it reads white
under any of the scene's light, day or night, never the grey a lit white wall turns facing away from the sun.

## In the templates

No template places a whiteboard now ([App boards "Old whiteboards"](app-boards.md#old-whiteboards)). Where they
were, and what each template places instead:

- **A wall Whiteboard became a Small Diagram Board** in its place: the Virtual Office's Meeting Room, the Team Pod,
  the Interview Suite's two interview rooms and Debrief Room, the Client Lounge's Boardroom, the Document Room, the
  Company Campus's Desks and Meeting Room, the Conference Venue's three breakouts, the Startup HQ's Studio, the School
  Quad's two classrooms, the Hotel's Business Centre and Work suites, the Co-working Tower's three meeting rooms, the
  City Townhouse's Home Office, the Training Room, the Classroom's Classroom, the Hackathon Hall's Mentor Room, and
  the Expo Hall's Speaker Lounge and Meeting Room; the Sprint Studio's Retro Room, the Onboarding Centre, the Mountain
  Lodge's Workshop Room and the Career Fair's interview rooms
  ([New Space templates](../012-collaboration/new-space-templates.md)).
- **An Easel Whiteboard is left out** where its room has a wall board: the Client Lounge's Pitch Room, the Conference
  Venue's breakouts, the Beach Offsite's Beach Hut, the Training Room (four), the Hackathon Hall (three), the Sprint
  Studio's Retro Room (two) and the Mountain Lodge's Workshop Room (two).
- **An Easel Whiteboard that was its room's only board became a Small Diagram Board** on the wall nearest it: the
  Coworking Space's Meeting Room (its right wall), the Family House's Playroom (its front wall), the Country
  Cottage's Attic Studio (its left wall), the Garden Retreat's Summer House (its back wall) and the Classroom's three
  breakouts (their back wall, right of the Screen, the Timer moved before it).

## Share roles

- **Editor**: places, moves, resizes and deletes boards; draws, writes, erases any mark; clears a board.
- **Participant**: draws and writes, erases and undoes its own marks only. Drawing is using a piece, like pinning a
  note on a Notice Board ([Share roles](../013-workspace/share-roles.md)): the room relays a Participant's
  `board-mark` only when the mark is signed with its own key, and its `board-erase` only when every mark it names is
  its own. Its `board-clear` is dropped.
- **Viewer**: sees the drawing on the board and in the view, downloads it as a PNG, draws nothing; its `board-ink` and
  its marks are dropped.

## Telemetry ([Telemetry](../017-telemetry/telemetry.md))

- Placing one: `Element · Added · Whiteboard` and `Element · Added · Whiteboard-easel`.
- `Canvas · Used · Whiteboard`: the drawing view closed after you drew at least one mark in it, once per opening.
- `Canvas · Used · WhiteboardExport`: a board downloaded as a PNG.
- Clearing a board: `Element · Changed · Whiteboard`.

## Not in scope

- Shapes, arrows, selection or moving marks, images and sticky notes on the board.
- Pressure-sensitive width, zoom inside the board, more than one page.
- Redo, and undoing someone else's marks.
