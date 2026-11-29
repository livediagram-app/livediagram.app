# Whiteboard: blueprint

Derived from [Whiteboard](../whiteboard.md).

## Files

| File                                                                         | Role                                                                                                           |
| ---------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `packages/document/src/whiteboard-marks.ts`                                  | The mark types, limits, inks, `isWhiteboardMark`, `markFields`, encode / decode, `fitBoardStroke`, `marksNear` |
| `packages/document/src/office-whiteboard.ts`                                 | `WHITEBOARD_ART` (both kinds' drawings), `WHITEBOARD_AREA` (each one's writing area on its grid)               |
| `packages/document/src/shape-kind.ts`, `shape-kinds.ts`, `office.ts`         | `whiteboard` and `whiteboard-easel` join the kinds, `OFFICE_KINDS` and `OFFICE_ART`                            |
| `packages/document/src/element-types.ts`, `element-fields.ts`                | `ShapeElement.whiteboardMarks`                                                                                 |
| `packages/document/src/validate-shape.ts`                                    | The field's check: an array of at most `BOARD_MARKS_MAX` marks, each `isWhiteboardMark`                        |
| `packages/document/src/element-deltas.ts`                                    | `board-mark`, `board-erase`, `board-clear`; the field kept whole by `mergeIncomingElement`                     |
| `packages/document/src/collab-ledger.ts`                                     | `board` entries: marks, erases and the latest clear, replayed in seq order                                     |
| `packages/document/src/duplicate.ts`                                         | A duplicated board starts empty                                                                                |
| `packages/document/src/shape-factory.ts`, `wall-mounted.ts`, `colors.ts` ... | Defaults (200 × 132, 128 × 156), the wall board hangs, its lists beside `notice-board`                         |
| `packages/api-schema/src/board-ink.ts`                                       | `BoardInkOp`, `parseBoardInk`, `BOARD_INK_MS`, `BOARD_INK_POINTS_MAX`                                          |
| `packages/api-schema/src/room-op-kinds.ts`                                   | `board-ink` is presence; `board-mark`, `board-erase` are participation deltas                                  |
| `apps/api/src/room-op-gate.ts`, `document-room-rules.ts`                     | `board-ink` parsed and dropped from a Viewer; a Participant's marks and erases signed as itself                |
| `apps/editor/components/canvas/collab/WhiteboardFace.tsx`                    | The face's marks, the walk's press and the Draw bubble, the lazy dialog                                        |
| `apps/editor/components/canvas/collab/whiteboard/*`                          | `WhiteboardDialog`, `WhiteboardBoard`, `WhiteboardToolbar`, `WhiteboardMarks`, `whiteboard-hero-art`           |
| `apps/editor/lib/whiteboard/board-ink.ts`                                    | The `board-ink` inbox and the throttled sender                                                                 |
| `apps/editor/lib/whiteboard/paint-board.ts`                                  | `paintBoard`: the marks onto a 2D canvas (the 3D texture and the PNG alike); `boardPng`                        |
| `apps/editor/lib/whiteboard/near-whiteboard.ts`                              | `whiteboardAt`, `useNearWhiteboard`, `useWhiteboardsNear` (the walk's reach)                                   |
| `apps/editor/components/canvas/real-3d/board-faces.ts`                       | `createBoardFaces`: one textured quad per board with marks, redrawn throttled                                  |
| `apps/editor/components/canvas/real-3d/usePosterPictures.ts`                 | Splits a Whiteboard's place (and marks) from the Posters' to the board faces                                   |
| `apps/editor/components/canvas/collab/usePieceOpenKeys.ts`                   | Enter or Space open the piece you stand at (shared with the Arcade Machine)                                    |
| `apps/editor/lib/real-3d/models/whiteboard.ts`                               | `WHITEBOARD_MODELS`: frame, tray, easel legs and the writing area's picture place                              |
| `apps/editor/components/palette/WhiteboardMenuSection.tsx`                   | The Editor's menu section: mark count, Download PNG, Clear Board (asked first)                                 |
| `liveworkspace/apps/help/app/palette/virtual-office/page.mdx`                | The Whiteboard in the Meet list and a line of its own                                                          |

## Domain and naming

| Term        | Identifier          | Meaning                                                                    |
| ----------- | ------------------- | -------------------------------------------------------------------------- |
| Whiteboard  | `whiteboard`        | The wall kind, 200 × 132                                                   |
| Easel       | `whiteboard-easel`  | The free-standing kind, 128 × 156                                          |
| Board units | `BOARD_W`/`BOARD_H` | The writing area's own grid, 640 × 400; every mark is in it                |
| Mark        | `WhiteboardMark`    | A stroke or a label                                                        |
| Stroke      | `WhiteboardStroke`  | `{ id, by, tool: 'pen' \| 'highlighter', ink, size: 0..2, p }`             |
| Label       | `WhiteboardLabel`   | `{ id, by, tool: 'text', ink, x, y, text }`                                |
| Path        | `p`                 | Whole board units: `[x0, y0, dx1, dy1, ...]`, the first point absolute     |
| Ink         | `WhiteboardInk`     | `black`, `red`, `blue`, `green`, `orange`, `purple`                        |
| Signer      | `by`                | The drawer's signing key (`signingKeyOf`), the Notice Board's              |
| Live ink    | `BoardInkOp`        | `{ kind: 'board-ink', tabId, boardId, x, y, down, tool, ink, size, pts? }` |

## Behaviour and state

- **Drawing**: pointer down on the board starts a stroke (pointer capture); each move appends the point in board units
  (`(clientX - rect.left) / rect.width * BOARD_W`), clamped inside the board. Up (or cancel) ends it: `fitBoardStroke`
  simplifies the points (`simplifyPolyline`, tolerance 0.8 units, then `fitStrokeToLimit` to `MARK_POINTS_MAX`),
  `encodeStroke` rounds them to whole units and steps, dropping repeats. A stroke of one point is a dot. The mark goes
  out as `board-mark` through `applyElementDelta(boardId, delta, tabId)`, which applies it locally and sends it.
- **Drawing a stroke**: `strokePathD` (office-whiteboard.ts) splits the points at every corner (`strokeCorners`: a
  turn whose cosine is under `STROKE_CORNER_COS`) and draws a Catmull-Rom curve through each run, so the curve never
  rounds a corner the simplification kept. One path, so a highlighter's wash never doubles at a corner.
- **Text**: a press with Text opens a field at the point; Enter places `{ tool: 'text', x, y, text }` trimmed, empty
  places nothing.
- **Erasing**: each move with the Eraser finds `marksNear(marks, x, y, ERASER_R)` the viewer may erase (its own; an
  Editor all) not yet sent this drag, and sends one `board-erase` with them (at most `ERASE_BATCH_MAX`).
- **Undo**: the ids this view placed, newest last; Undo erases the newest still on the board.
- **Clear**: Editor only, `useConfirm` first, one `board-clear`.
- **Applying** (`applyElementDelta`): `board-mark` on a board whose marks are under `BOARD_MARKS_MAX`, whose points
  with the mark's stay within `BOARD_POINTS_MAX`, with no mark of the id: appended (`markFields`). Else unchanged.
  `board-erase` removes each named mark whose `by` matches. `board-clear` drops the field. Anything else, or the wrong
  kind of element, returns the element unchanged.
- **Merging**: `mergeIncomingElement` keeps the local `whiteboardMarks`; `elementChangeIsDeltaOnly` ignores them.
- **The ledger** (`board`): `marks` by id (seq), `erases` by id (`by`, seq), `cleared` (seq). A clear drops the marks
  and erases before it. An erase of a held mark by its signer removes the mark entry. At `BOARD_EVENTS_MAX` events the
  oldest go. Replay sorts by seq and applies through `applyElementDelta`.
- **Live ink**: while the pen is down, at most every `BOARD_INK_MS` (50) a `board-ink` with the points since the last
  (at most `BOARD_INK_POINTS_MAX`, 48 numbers); on up one with `down: false`; a move with the pen up sends its place
  only, no more than the same pace; leaving the board sends `x: -1`. Receivers keep per peer `{ x, y, ink, tool, size,
pts }` while their dialog for that board is open, append `pts` while `down`, clear the stroke on `down: false`, and
  forget a peer silent for 4 s.
- **Near**: `whiteboardAt(feet, boards)`: the board whose front band (its box widened by `WHITEBOARD_REACH` 32 on
  each side and below it) holds your feet. One store, notified only when the answer changes.
- **3D**: the model marks its writing area with `m.picture` (twelve numbers); `scene-pieces` keeps it with the
  Posters' places (`posterPictures`), and `usePosterPictures` hands a Whiteboard's place and marks to
  `createBoardFaces` instead of the poster quads, so a drag, a cut-down wall and a restore move it as they move a
  Poster's picture. `createBoardFaces.set(entries)` keeps one quad per board; a board's texture is redrawn when its
  marks array changes, at most every `BOARD_REDRAW_MS` (250) (a trailing redraw lands the last change); a blank
  board shows its model's white face and holds no canvas.

## Interfaces and contracts

- `isWhiteboardMark(v)`: an object with `id` (1 to 40 chars), `by` (1 to 64), `ink` one of the six, and either a
  stroke (`tool` pen or highlighter, `size` 0, 1 or 2, `p` an array of an even length 2 to `2 * MARK_POINTS_MAX` of
  whole numbers, the first pair inside the board, every step within ±`BOARD_W`) or a label (`text` 1 to 60 chars,
  `x`, `y` whole units inside the board).
- `parseBoardInk(op)`: tab id and board id (1 to 64 chars), `x`, `y` finite in `-1..BOARD_W` / `-1..BOARD_H`, `down`
  boolean, `tool` `pen | highlighter | eraser | text`, `ink` one of six, `size` 0 to 2, `pts` absent or an even array
  of at most 48 finite numbers inside the board. Rejection: null, the op is dropped.
- Gate: `board-ink` from a Viewer, or unparsed, is dropped. A Participant's `board-mark` relays only with
  `mark.by === adderKey`; its `board-erase` only when every `marks[i].by === adderKey`; `board-clear` is an Editor's.

## Data and persistence

- `whiteboardMarks` is a stored element field, oldest first, absent when empty. A copy, a duplicate and a template
  carry none (`duplicate.ts`). Strokes carry their drawer's opaque signing key in `by`, never a name; nothing
  redacts it further.

## Errors and edge cases

- A full board: the mark is not applied; the view shows the full line and does not send.
- An erase of a mark already gone, or by another signer: nothing.
- A stroke dragged off the board: its points are clamped to the edge.
- The board deleted while its view is open: the view closes.
- A peer's ink for a board that is not open: ignored. A malformed one: dropped by `parseBoardInk`.

## Security and trust

- Every limit is checked where the delta is applied, so a hand-made frame can't grow a board past its caps; the
  room's frame cap (240 a second) bounds the rate.
- A Participant can neither sign as another nor erase another's mark (gate + `applyElementDelta`'s `by` check).

## Performance and limits

- Worst case stored: 8,000 points at about 5 bytes each plus 400 marks' fields, about 50 KB a board.
- A typical stroke (a second of drawing, about 60 raw samples) stores about 15 to 30 points: see
  [Measurements](#measurements).
- The face draws the marks as one SVG per board; the dialog redraws only the live layer as a peer's ink arrives.
- The 3D texture is 1024 × 640, drawn at most four times a second per board, and only for boards with marks.

## Presentation and UX

- Dialog: `Dialog` size `3xl`, `HeroDialogHeader` with `whiteboardHeroArt`; the board `aspect-[16/10]` white with a
  hairline; the toolbar a row of segmented buttons with tooltips: Pen, Highlighter, Eraser, Text; the six inks; the
  three widths; Undo; Clear (Editor); Download PNG.
- Copy: **Whiteboard**; subtitle **Draw Together** alone, **N People Drawing** with others; **Viewers Watch the
  Board**; **The Board Is Full: Erase Something or Ask an Editor to Clear It**; confirm **Clear the whiteboard?** /
  "This can't be undone. The board empties for everyone in the Space." / **Clear Board**.
- The Draw bubble: the Insert Coin bubble's look, **Draw**.

## Accessibility

- Every tool is a button with an `aria-label` and `aria-pressed`; the board is `role="img"` with a label naming how
  many marks it holds; keyboard users get Undo and Download from the toolbar. Reduced motion: no transitions beyond
  the dialog's.

## Observability

- `Canvas · Used · Whiteboard` on close after a mark; `Canvas · Used · WhiteboardExport` on a download.

## Testing

| Rule                                                              | Test                                                                        |
| ----------------------------------------------------------------- | --------------------------------------------------------------------------- |
| Encode and decode round-trip; repeats dropped; clamped            | `packages/document/src/whiteboard-marks.test.ts`                            |
| Simplification keeps a long stroke under the cap                  | `whiteboard-marks.test.ts`                                                  |
| A drawn box keeps its corners; a circle stays one smooth curve    | `whiteboard-marks.test.ts`                                                  |
| Mark validation (bad ink, odd path, long text)                    | `whiteboard-marks.test.ts`                                                  |
| Deltas: add, caps, duplicate, erase own, clear, wrong kind        | `packages/document/src/whiteboard-deltas.test.ts`                           |
| Ledger replay and merge keep marks                                | `whiteboard-deltas.test.ts`                                                 |
| Gate: Viewer ink dropped, Participant signed marks only           | `apps/api/src/room-op-gate.test.ts`                                         |
| `parseBoardInk` bounds                                            | `packages/api-schema/src/board-ink.test.ts`                                 |
| Payload size of a typical and a worst stroke                      | `whiteboard-marks.test.ts`                                                  |
| Texture redraw within a CPU budget; throttled                     | `apps/editor/components/canvas/real-3d/board-faces.test.ts`                 |
| The dialog: draw sends a delta, Viewer has no tools, Editor clear | `apps/editor/components/canvas/collab/whiteboard/WhiteboardDialog.test.tsx` |
| Near, the ink sender and inbox, the painter's order and budget    | `apps/editor/lib/whiteboard/whiteboard-lib.test.ts`                         |

## Constants and configuration

| Constant               | Value    | Why                                                |
| ---------------------- | -------- | -------------------------------------------------- |
| `BOARD_W`, `BOARD_H`   | 640, 400 | 16:10, whole units fine enough for handwriting     |
| `MARK_POINTS_MAX`      | 240      | A long scribble still fits after simplification    |
| `BOARD_MARKS_MAX`      | 400      | A busy session's worth                             |
| `BOARD_POINTS_MAX`     | 8000     | Keeps a board near 50 KB                           |
| `LABEL_TEXT_MAX`       | 60       | A label, not a note                                |
| `SIMPLIFY_TOLERANCE`   | 0.8      | Under a fine pen's width                           |
| `STROKE_CORNER_COS`    | 0.5      | A turn past 60 degrees is a corner, not a curve    |
| `ERASER_R`             | 10       | A finger's width in board units                    |
| `ERASE_BATCH_MAX`      | 50       | One frame's worth                                  |
| `BOARD_INK_MS`         | 50       | 20 a second, the game input's pace                 |
| `BOARD_INK_POINTS_MAX` | 48       | 24 points in 50 ms is past any pointer             |
| `BOARD_REDRAW_MS`      | 250      | Four redraws a second                              |
| `BOARD_EVENTS_MAX`     | 800      | Two boards' worth of turnover before the oldest go |
| `WHITEBOARD_REACH`     | 32       | The Notice Board's walk-up reach                   |

## Measurements

Measured 2026-11-28 (CPU time via `cpuLeastMsOf`, raster in the browser):

| What                                                                  | Measured                                                                 |
| --------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| One stroke's whole `el-delta` frame (30 / 60 / 120 / 600 raw samples) | 340 / 374 / 392 / 396 bytes (raw JSON points: 402 / 816 / 1,644 / 8,148) |
| Worst single mark (240 points)                                        | about 2.5 KB; a full board about 50 KB                                   |
| Fitting a 600-sample stroke on release                                | 0.41 ms                                                                  |
| Painting the board's paths (10 / 100 / 400 marks), JS                 | 0.16 / 1.19 / 2.81 ms                                                    |
| Raster of a 1024 × 640 texture (10 / 100 / 400 marks)                 | 0.2 / 2.3 / 8.0 ms, at most four times a second per board                |
| `board-ink` while drawing                                             | at most 20 frames a second, 48 numbers each                              |

Known cost not changed here: `Real3DLayer` rebuilds the pieces' merged geometry on every elements change, so each
mark landing (like any note typed) rebuilds it once; a board's own model is cached, only the merge reruns.
