# App boards blueprint

Derived from [App boards](../app-boards.md). The Plan Board's own parts are [team-pieces.md](team-pieces.md) "Plan
Board"; this blueprint is what generalised them to every app.

## Domain and naming

| Term           | Identifier                                                                | Where                                                                    |
| -------------- | ------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| App board      | `AppBoardKind`, `APP_BOARD_KINDS`, `isAppBoardShape`                      | `packages/document/src/team-utility-kinds.ts`                            |
| Board's app    | `APP_BOARD_APP` (kind to app)                                             | same                                                                     |
| Board's sizes  | `APP_BOARD_VARIANTS`, `APP_BOARD_VARIANT_SIZES`, `APP_BOARD_MIN`/`MAX`    | same; read by `piece-variants.ts` `STORED_VARIANTS` and sizes            |
| Board's file   | `appBoardFile`, `appBoardSourcePatch`                                     | `packages/document/src/meeting-pieces.ts`                                |
| Resize bounds  | `clampPieceBox` (a Screen's or a board's), over `clampBoxBetween`         | same; used by `boxed-drag-resolve.ts` and `useShapeStyleSetters`         |
| Board's words  | `appBoardWords(kind)`, `planBoardWords`                                   | `apps/editor/components/canvas/collab/app-board-words.ts`                |
| Editor's press | `usePieceEditor()` (the session is an Editor's); `openScreenPicker`       | `lib/timer-piece-controls.ts`; `lib/office/screen-picker-store.ts`       |
| Board's art    | `appBoardHeroArt(kind)`; `OFFICE_TEAM_UTILITY_ART[kind]` (`boardView`)    | `app-board-hero-art.tsx`; `packages/document/src/office-team-utility.ts` |
| Face           | `AppBoardFace`, `appBoardState` (`planBoardState` its alias), `IdleBoard` | `apps/editor/components/canvas/collab/AppBoardFace.tsx`                  |
| Menu section   | `AppBoardMenuSection`                                                     | `apps/editor/components/palette/AppBoardMenuSection.tsx`                 |
| Setter         | `setAppBoardSourceOf(id, source, kind)`                                   | `apps/editor/hooks/canvas/useDataShapeSetters.ts`                        |
| Palette tiles  | `APP_BOARD_TILES`, `APP_BOARD_SIZE_TILES`                                 | `apps/editor/components/palette/palette-board-presets.tsx`               |
| New <File>     | `NewFile` in `ScreenSourceDialog.tsx`; `appNewHref(app, placement)`       | `apps/editor/lib/explorer-host.ts`                                       |
| 3D             | `appBoard`, `appBoardSpan(W)`; `wallScreenCorners('board', …)`            | `lib/real-3d/models/team-utility.ts`, `wall-screen-quad.ts`              |

The kind `plan-board` keeps its name; every list that held it holds the four others beside it (`TEAM_UTILITY_KINDS`,
`shape-kind.ts`, `shape-kinds.ts`, `wall-mounted.ts`, `office-geometry.ts` wall pieces, `svg-render-faces.ts`,
`RETYPED_KINDS`, `KIND_HEIGHT`, `HUNG_KINDS`, `AVATAR_CLICK_INTENTS` (`use`), `FurnitureView` nouns, the templates'
`HUNG` and `USED`, `palette-telemetry.ts` meet).

## Behaviour and state

- No file (`appBoardFile` null, which a link to another app also gives): `IdleBoard`, the app's `AppBrandMark` over
  its name in `PLAN_BOARD_AREA`, `role="img"` named `nothingYet`; a `WallScreenSlot` (`show`, 800 wide) with the same
  logo at `WALL_NOTE_SCALE`.
- A file: `LiveFile` (the Plan Board's `LivePlan`), the still under the 3D note the Plan Board's columns for
  `plan-board` and the slot's white otherwise.
- Pressed with a file: `track('Canvas', 'Used', words.openEvent)` and the file overlay; `ScreenFileOverlayHost` finds
  the board's kind and passes `appBoardWords(kind)` and `setAppBoardSourceOf`.
- Pressed with none, as an Editor (`usePieceEditor()` from `lib/timer-piece-controls.ts`, which `EditorCanvasHost`
  writes as `can.level === 'edit'`): `track('Canvas', 'Used', 'BoardChoose')` and `openScreenPicker(id, 'file')`, so
  `ScreenSourceDialogHost` (in `EditorElementDialogs`, deferred) draws the board's dialog and writes the choice through
  `setAppBoardSourceOf`, the menu's own path. The press is the face's `data-piece-main` button (`words.pressChoose`, hover
  `words.pressChooseLine`): flat it takes a real click (`usePressWithoutDrag`, so a drag still moves it); walking, flat or
  in Real 3D, `useCanvasSurfaceGestures` finds the board (`real3DPieceHitAt` through its model in 3D, `walkPressTarget`) and
  `pressPieceMain` clicks it. A Participant's or a Viewer's idle face has no `data-piece-main`, so `avatarPressOutcome`
  answers `read` and `ElementReader` opens with `readerLine`, as before.
- `ScreenSourceDialogHost` treats any board as a board: `board` kind, `apps: [app]`, `kindWord: fileWord`, the hero
  `appBoardHeroArt(kind)`, no Video.
- `NewFile`: one `client.getItem(hostId)` on mount (none for an empty id); the link `appNewHref(app, place)` with
  `target="_blank"`, `rel="noopener noreferrer"`; a failure leaves the place null. Recent reads again on the return to
  the page by itself (`useRecentFiles`' `useReturnCount`).
- Retyping goes through `retypePiece`: a board on its wall keeps its back on it (`keepOnWall`).

## Interfaces and contracts

- Stored fields: the Screen's `liveItem`, `liveName` (always `''`), `liveTab` (`{ id, name: '' }`), `variant`
  (`small`, `large`, `wall`, absent the Medium). `validate-shape.ts` needs nothing new: the fields and `variant` are
  validated for every shape.
- `setAppBoardSourceOf` patches only `isAppBoardShape` kinds and tracks `Element · Changed · <Kind>` (the kind with
  its first letter in capitals).

## Data and persistence

- No migration. A stored `plan-board` is unchanged. Stored `whiteboard` and `whiteboard-easel` keep their kinds, marks
  and code paths ([whiteboard.md](whiteboard.md)); they are out of `MEETING_TILES`, `SPACE_GROUPS` and the keywords,
  and `palette-telemetry.ts` lists them as retired.
- `schemas.generated.ts` is regenerated (`gen:openapi`) for the four new kinds.

## Errors and edge cases

- A board's `liveItem` of another app (a patch from an old or hostile client): never framed, the logo shows.
- A 3D picture place shorter than the strip and the area's insets: `wallScreenCorners` answers null, no slot is laid.
- The index unreachable or a signed-out Space in `NewFile`: the New flow opens with no place.

## Security and trust

- The board keeps no names; the face and the menu read only `appBoardWords`. Each viewer's frame is minted with their
  own access (unchanged). Only an Editor's menu carries the section and only `can.level === 'edit'` opens the dialog
  or offers Show This Tab; the idle face draws its press only for `usePieceEditor()`, and the dialog host checks
  `can.level` again on open, so a stale face never opens it for anyone else.

## Performance and limits

- Idle board: one DOM subtree of an SVG mark and a word; in 3D one slot per idle board, its style written only when its
  quad's projection changes (`laySlots`). No timers, no requests. The Editor's press adds one `useSyncExternalStore`
  subscription to a boolean per face (re-rendering only when the role changes) and, for an Editor, one button.
- `NewFile`: one index read per dialog opening. Live frames: the Plan Board's, inside `LIVE_EMBEDS_MAX` (3).
- `appBoardWords(kind)` builds a small object per render of a face, menu or dialog: no hot path (faces re-render only
  on their element).

## Presentation and UX

- Palette: Meet's groups `Present` (Screen), `Boards` (five), `Walls`, `Time`. Each board tile's `variants` are its four
  size tiles (`tools:<kind>-small` and so on, the Medium `tools:<kind>`), `variantsHint` "Pick a size to hang.".
- Copy: `dialogTitle` "Show on the Diagram Board", `pressChoose` "Choose a Canvas for the Diagram Board", `pressChooseLine`
  "Make a new canvas or attach one you have", `newFile` "New Canvas", `locked` "Locked Canvas", `showThisTab`
  "Show This Tab on the Diagram Board", `readerLine` "A canvas from livediagram, live on the wall once an Editor
  chooses one.", per [app-boards.md](../app-boards.md) "The boards".

## Accessibility

- Idle face `role="img"` with its name; the press target a `button` named "Open the <Board>", or on an Editor's idle
  board "Choose a <File> for the <Board>"; New a link with visible
  text and a focus ring.

## Observability

- `Element · Added · <Kind>`, `Element · Changed · <Kind>`, `Canvas · Used · <Board>Open`, `Canvas · Used ·
BoardChoose`, `Canvas · Used · BoardNewFile`.

## Testing

| Rule                                                       | Test                                                             |
| ---------------------------------------------------------- | ---------------------------------------------------------------- |
| Kinds, sizes, wall, retype, bounds, no names, own app only | `packages/document/src/app-boards.test.ts`                       |
| Logo idle, Locked Canvas, own app only, open telemetry     | `apps/editor/components/canvas/collab/plan-board.test.tsx`       |
| Idle press by role: dialog for an Editor, reader otherwise | `apps/editor/components/canvas/collab/app-board-choose.test.tsx` |
| Idle logo laid in 3D                                       | `apps/editor/components/canvas/collab/wall-screen-slot.test.tsx` |
| Dialog for an Editor only, own app's files, New's place    | `apps/editor/components/dialogs/ScreenSourceDialog.test.tsx`     |
| Menu section words, Choose, Clear                          | `apps/editor/components/palette/AppBoardMenuSection.test.tsx`    |
| Live area in fixed units                                   | `apps/editor/lib/real-3d/wall-screen-quad.test.ts`               |
| Meet's groups and tile count                               | `category-flyout-groups.test.ts`, `palette-tile-defs.test.tsx`   |
| No template places a whiteboard                            | `packages/templates/src/template-tab.test.ts`                    |

## Constants and configuration

| Constant                  | Value                                                    | Provenance                                |
| ------------------------- | -------------------------------------------------------- | ----------------------------------------- |
| `APP_BOARD_SIZE`          | 320 × 200                                                | The Plan Board's                          |
| `APP_BOARD_VARIANT_SIZES` | 192 × 120, 480 × 300, 640 × 400                          | 16 by 10, D333                            |
| `APP_BOARD_MIN` / `MAX`   | 160 × 100 / 1280 × 800                                   | D334                                      |
| `PLAN_BOARD_LIVE_INSET`   | top 18.2, bottom 2.8, side 1 (scene units)               | The old fractions × 74 built units × RISE |
| `appBoardSpan` height     | min(80, (W − 8) / 1.6 / RISE), at least 24, middle at 84 | D335                                      |

## Defaults ledger

D333 to D337 in [DEFAULTS.md](DEFAULTS.md).
