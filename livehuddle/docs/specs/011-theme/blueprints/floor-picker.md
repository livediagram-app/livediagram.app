# Floor picker blueprint

Derived from [Floors](../floors.md) "The Floor picker", "Share roles" and "Telemetry".

## Domain and naming

- **Floor**: a `FloorPattern` or `'blank'` (None), stored in `Tab.backgroundPattern`. The catalogue the picker lists is
  `PATTERNS` (`apps/editor/components/palette/palette-patterns.ts`), None first, then `FLOOR_PATTERNS`' order.
- **Floor button**: `FloorButton` (`apps/editor/components/canvas/FloorButton.tsx`), a `ClusterPopoverButton`, tour id
  `floor`.
- **Floor dialog**: `FloorDialog` (`apps/editor/components/dialogs/FloorDialog.tsx`), loaded on its first open.
- **Floor preview**: `FloorPreview` (`apps/editor/components/dialogs/FloorPreview.tsx`) over `floorPreviewStyle`
  (`apps/editor/lib/floor-preview.ts`).
- **Hero art**: `floorHeroArt` (`apps/editor/components/dialogs/FloorHeroArt.tsx`), `name: 'floor'`.

## Behaviour and state

- `CanvasProps.onSetFloor?: (floor: FloorPattern | 'blank') => void`. `EditorCanvasHost` passes the tabs slice's
  `setBackgroundPattern` only when `can.level === 'edit' && !isReadOnly`; otherwise `undefined`.
- `CanvasChrome` renders `FloorButton` when `onSetFloor` is set, `!chromeAway` and `!walking`: on a desktop in the
  view dial's row before Undo / Redo, on a phone first in the cluster row.
- `FloorButton` owns `open: boolean` (local state). Pressing it toggles `open`; the dialog's close sets it false.
  `popoverOpen` reflects `open`.
- `FloorDialog({ current, dark, onPick, onClose })`: `current` is `CanvasProps.tabBackgroundPattern` read through
  `spacePattern` (a seasonal motif reads as no floor picked); `dark` is `isDarkCanvas(tabBackgroundColor)`.
- A tile press calls `onPick(id)` unless `id === current` (`floorPickChanges(current, id)`), so the floor already worn
  commits nothing. The dialog stays open.
- `setBackgroundPattern` commits through `commitTabs` (one undo step, a `tab-meta` background op to the room) and
  tracks `Canvas / Changed / titleCaseType(pattern)`; this blueprint adds nothing to it.

## Interfaces and contracts

- The dialog takes only the props above; it reads no editor context.
- `floorPreviewStyle(floor, dark): CSSProperties | null`: null for `'blank'`; otherwise `backgroundImage` (the
  floor tile's url), `backgroundSize` at `PREVIEW_TILE_SCALE` of the tile, and the stage transform. Memoised per
  `floor:dark` in a `Map`, at most 30 entries (15 floors x 2 halves), so it never grows.

## Errors and edge cases

- A tab whose stored pattern is retired opens the dialog on the floor `spacePattern` maps it to.
- A seasonal motif: no tile reads as picked; picking a floor replaces the motif.
- A peer changes the floor while the dialog is open: `current` follows the prop, so the ring moves.
- The editor turns read-only (the role drops) while open: `onSetFloor` goes `undefined`, the button unmounts and the
  dialog with it.

## Security and trust

- The editor gate is presentation only. The room drops a `tab-meta` background patch from `participate` and `view`
  (`apps/api/src/share-roles.test.ts`), so a crafted op changes nothing.

## Performance and limits

- The dialog is a `next/dynamic` chunk; the cluster carries only the button.
- Fifteen tiles, each one `div` with a CSS background; tile SVGs come from the `floorTile` cache and urls from
  `svgTileUrl`'s cache. No canvas, no WebGL, no per-frame work, no listeners beyond the dialog's own.
- The button renders with `CanvasChrome`; it holds no subscription of its own.

## Presentation and UX

- Dialog `size="3xl"`, `phoneSheet` (default), centred from `sm` up. Grid `grid-cols-3 sm:grid-cols-5`, gap 3,
  body padding 4 (phone) / 5. Fifteen tiles fill three rows on a desktop, five on a phone; the body scrolls inside
  `max-h-[60vh]` on a short phone, so the dialog's height never changes with the pick.
- Tile: a button, `aspect-[4/3]` preview over a name line (`text-xs font-medium`), `rounded-xl` border; picked: a
  2px ring in the brand accent and the name in the accent. Hover card: the floor's `label` and `description`.
- Preview: the plane is 300% of the picture's width and 420% of its height, centred, `transform-origin: 50% 100%`,
  `perspective(PREVIEW_PERSPECTIVE_PX) rotateX(SPACE_3D_TILT_DEG)`, over the canvas colour of the half; a gradient
  from the top (`rgba(255,255,255,0.28)` light, `rgba(15,23,42,0.35)` dark) to transparent at 60% stands for the
  scene's light falling off to the far edge. None: the canvas colour with a dashed inner outline.
- Copy: title **Floor**; subtitle "What the whole Space stands on, in Edit and in Walk."; button label **Floor**,
  hover "Pick what the whole Space stands on: carpet, tiles, wood, grass and more."

## Accessibility

- Each tile is a `button` with `aria-pressed`, its accessible name the floor's label; the preview is `aria-hidden`.
- The dialog traps focus (shared `Dialog`), Escape closes, the title is wired through `titleId`.
- Tiles are reached with Tab in the grid's order; the ring meets 3:1 against both halves (the brand accent).
- No motion in the tiles; the hero art's one float is `motion-safe` and stops after three runs.

## Web Experience

- Nothing loads at page start; the dialog chunk loads on the first press. No layout shift: the grid's size is set
  by its columns and the tiles' aspect ratio before any preview paints.

## Observability

- The pick's `Canvas / Changed / <Floor>` event is the decision point's record. No new log.

## Testing

| Rule                                                    | Test                                        |
| ------------------------------------------------------- | ------------------------------------------- |
| Every floor and None is listed, in order                | `FloorDialog.test.tsx`                      |
| The worn floor reads as picked; a pick calls `onPick`   | `FloorDialog.test.tsx`                      |
| Picking the worn floor commits nothing                  | `FloorDialog.test.tsx`                      |
| A seasonal motif reads as no floor picked               | `FloorDialog.test.tsx`                      |
| Preview style: none for None, cached per floor and half | `floor-preview.test.ts`                     |
| The button shows for an Editor in Edit only             | `FloorButton.test.tsx` (`floorButtonShown`) |
| A Participant's or Viewer's floor change is dropped     | `apps/api/src/share-roles.test.ts`          |
| The hero art keeps the art rules                        | `FloorHeroArt.test.tsx`                     |

## Constants and configuration

| Constant                 | Value | Provenance                                                 | Safe range |
| ------------------------ | ----- | ---------------------------------------------------------- | ---------- |
| `PREVIEW_TILE_SCALE`     | 0.5   | Fits two or three tiles of the floor across a picture tile | 0.3 to 1   |
| `PREVIEW_PERSPECTIVE_PX` | 260   | The 3D camera's 1100 px scaled to a 150 px tile            | 200 to 600 |
| `SPACE_3D_TILT_DEG`      | 52    | The 3D camera's own tilt (space-3d-camera.ts)              | (theirs)   |

## Defaults ledger

D9 and D10 in [DEFAULTS.md](DEFAULTS.md).
