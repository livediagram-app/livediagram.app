# Floors

A Space is somewhere you walk around as an avatar, so its canvas is a **floor**: carpet, floorboards, tiles, a lawn.
The floors replace the diagram papers livehuddle forked from livediagram with (the dot grid, graph paper, ruled lines,
the animated backdrops), which are listed in [Not in livehuddle](../002-project-scope/not-in-livehuddle.md#the-diagram-canvas-patterns);
livediagram keeps them all.

## Why

The owner (2026-11-05): the canvas options "are all great for other apps. But I'd expect things like Concrete, Grass,
Mud, Carpet etc instead for this app." A Space's rooms, furniture and avatars sit on the canvas the way they sit on a
floor, and a dot grid or graph paper reads as a drawing board, not a place.

## The floors

Fifteen choices, in the [Floor picker](#the-floor-picker)'s order: **None**, then the indoor floors, then the
outdoor ones.

| Floor        | Stored id      | What it is                                                                |
| ------------ | -------------- | ------------------------------------------------------------------------- |
| None         | `blank`        | No floor: the canvas colour alone                                         |
| Carpet       | `carpet`       | Soft cut pile: flecks of a darker, a mid and a lighter yarn               |
| Carpet Tiles | `carpet-tiles` | Office carpet tiles, 48 px, the pile turned on every other tile           |
| Wood Floor   | `wood`         | Oak planks, 20 px wide, in staggered rows, two grain lines each           |
| Parquet      | `parquet`      | Basketweave blocks: squares of three, each square turned against the next |
| Tiles        | `tiles`        | Square ceramic tiles, 48 px, each a touch different, on fine grout        |
| Marble       | `marble`       | Book-matched slabs, 192 px, fine wandering veins over a softer cloud      |
| Terrazzo     | `terrazzo`     | Chips of stone, brick and sage set in a pale ground                       |
| Concrete     | `concrete`     | Polished slabs, 240 px, soft mottling and aggregate, saw-cut joints       |
| Decking      | `deck`         | Outdoor boards with gaps between them and screw heads over the joists     |
| Stone Paving | `paving`       | Flagstones of mixed sizes in coursed rows                                 |
| Cobbles      | `cobbles`      | Rounded cobblestones in running rows, each with a soft highlight          |
| Grass        | `grass`        | A lawn: short blades in three greens over lighter patches                 |
| Sand         | `sand`         | Wind-rippled sand, each ripple with a lit edge, and a scatter of grains   |
| Mud          | `mud`          | Bare trodden earth: darker and lighter patches, small pebbles, grit       |

Each picker tile is the floor drawn for real, its name beneath, and a hover card saying what it is for.

## The Floor picker

The owner (2026-11-28): "I want a menu where I can configure the base surface in the space, from like carpet,
tiles, grass etc. ATM I can't change this since we removed the tab style menu, maybe bring that back, but just for
the flooring". The [Tab Style dialog](canvas-and-theme-dialog.md) stays gone from livehuddle; the floor alone comes
back, in a picker of its own.

- **The Floor button** stands in the bottom-right cluster, where the Theme & Canvas brush stood: on a desktop just
  left of Undo and Redo, on a phone first in the row. Its icon is a floor of tiles seen in perspective; on a wide
  desktop it is named **Floor**. Its hover card: **Floor**, "Pick what the whole Space stands on: carpet, tiles,
  wood, grass and more." It shows in Edit only: walking hides it with Undo and Redo
  ([Avatar mode](../008-canvas/avatar-mode.md#no-editing-chrome-while-walking)), and an embed, zen mode or a hidden
  chrome hides it too.
- **The Floor dialog** is a centred modal (a sheet on a phone) with the
  [dialog hero header](../../../../liveworkspace/docs/specs/004-index/dialog-hero-header.md) and its own art: a
  floor of tiles laid in perspective in the bottom right, one tile in the accent settling into place, motion
  allowing. The title mark is a floor tile. The title is **Floor**, its line "What the whole Space stands on, in Edit
  and in Walk."
- Its body is one grid of **picture tiles**, every floor in the table's order: three across on a phone, five on a
  desktop, so all fifteen show at once with no paging and the dialog keeps one steady height. Each tile is the floor
  as the 3D view draws it (below), its name beneath, and the Floors table's line as its hover card. The tab's floor
  reads as picked (a ring in the accent and `aria-pressed`).
- **Picking applies at once** to the whole tab's base, and the dialog stays open, so another can be tried; closing
  (the X, Escape, a click outside) dismisses it, nothing rolled back. Picking the floor already worn does nothing
  (no undo step, no event).
- **A pick is an ordinary tab edit**: one undo step, sent to everyone in the room as the tab's background change, and
  saved with the tab. A look's floor and a template's floor are the same setting, so the picker shows whichever the
  tab wears. Strength and Size stay as the tab holds them.
- **The previews** are the 3D view's own floor: the floor tile (`floorTile`, cached per floor and half) on a plane
  tilted back at the 3D camera's tilt and perspective (`SPACE_3D_TILT_DEG`, `SPACE_3D_PERSPECTIVE_PX`), lit softly
  from the far edge as the scene's light falls, in the half the tab's canvas colour is in. None shows the canvas
  colour alone. Nothing renders per frame and no WebGL context opens: the 3D view draws its floor the same way, as
  the DOM's tilted backdrop under the scene ([3D engine](../008-canvas/3d-engine.md)).
- **Grass under a roof.** Picking Grass is also what gives a free-standing room its roof in the 3D view
  ([3D view](../008-canvas/3d-view.md)); the picker changes nothing else about the scene.

## How a floor looks

- **Its own colours.** A floor is a material, so it brings its colours (grass is green, oak is honey) rather than
  inking the tab's pattern colour. Every floor has a **light** and a **dark** version; the canvas colour under it
  decides which (a dark canvas, as a theme's dark half paints, takes the dark floor), so a floor follows each viewer's
  half ([Light and dark halves](light-and-dark.md)) with no setting of its own.
- **Quiet.** A floor is a floor, not a feature: its tones sit a few percent of lightness apart, a light floor stays
  light (no tone darker than the gaps between deck boards) and a dark floor dark, so furniture, avatars and text read
  on top of any of them (`apps/editor/lib/floor-tiles.test.ts` holds both to bounds).
- **Seamless at every zoom.** Each floor is one tile; anything that crosses a tile edge is drawn again on the far
  side, or the edge is a joint where a break belongs (a slab, a tile, a plank's end). The tile lives in world space like
  every backdrop ([Canvas and palette](../008-canvas/canvas-and-palette.md) "Canvas"): it pans and zooms with the
  pieces, so a desk stays on the same floorboard.
- **Strength** (the tab's `backgroundOpacity`, the Canvas panel's Strength slider) fades the floor into the canvas
  colour under it: 100% is the whole floor, 0% the plain canvas. The canvas colour itself stays solid.
- **Size** (`backgroundPatternScale`, 50% to 200%) scales the tile, as it scales every backdrop.
- **Still.** Nothing on a floor moves, so reduced motion has nothing to stop.

## Stored data

- A floor is stored in the tab's `backgroundPattern`, beside None (`blank`) and the seasonal looks' motifs
  ([Seasonal looks](canvas-and-theme-dialog.md#seasonal-looks)). livehuddle's `BackgroundPattern` type holds the
  floors as its own patterns, so `isBackgroundPattern` and the api's OpenAPI `BackgroundPattern` enum take them.
- **Retired patterns open on a floor.** A tab saved with a diagram pattern loads on the floor nearest it in feel,
  from one table (`RETIRED_PATTERN_FLOORS`, `packages/document/src/floors.ts`):

  | Stored pattern                       | Opens on     |
  | ------------------------------------ | ------------ |
  | Grid (dots)                          | Carpet Tiles |
  | Graph, Isometric                     | Tiles        |
  | Engineering                          | Concrete     |
  | Lines                                | Wood Floor   |
  | Stripes                              | Decking      |
  | Crosshatch                           | Carpet       |
  | Diagonal                             | Parquet      |
  | Waves                                | Sand         |
  | Bricks                               | Stone Paving |
  | Checkerboard                         | Marble       |
  | Hexagonal                            | Cobbles      |
  | Confetti                             | Terrazzo     |
  | Flow, Drift, Aurora, Ripple, Ribbons | None         |

  The load migration (`migrateStoredTab`) rewrites the stored id, so every entry point (the api's tab read and
  thumbnail, the offline store, a file import, a tab that arrives from a peer or an api write) reads the floor. The
  canvas, the picker, the Looks' matching and the image export read a pattern through the same table
  (`spacePattern`), so a retired id that arrives after load (a peer on an older build) still draws as its floor, never
  as an animated backdrop.

- **An unset pattern** reads as the theme's own pattern always did: the built-in themes still name the dot grid
  (`grid`) or None, so a tab with no pattern of its own draws Carpet Tiles, or nothing on a theme with no pattern.
- **The Spaces templates** each lay their Space on a fitting floor (`packages/templates/src/template-canvas-overrides.ts`):
  Virtual Office and Training Room on Carpet Tiles, Coworking Space on Wood Floor, Team Pod and Focus Library on Carpet,
  All-Hands Hall on Parquet, Rooftop Bar on Decking, Cafe on Terrazzo, Garden Retreat and City Park on Grass, Company
  Campus on Stone Paving, Conference Venue on Marble and Startup HQ on Concrete. Blank Space takes the theme's floor.

## Rendering

- Each floor is a small SVG tile in a CSS `background-image` data URI, built on first use and cached (two per floor
  at most, plus a faded copy per strength in use), so a pan or zoom frame changes only the background's size and
  position, as every static backdrop did. No raster images, no SVG filters, no per-frame script.
- The image export draws the same tile into its SVG `<pattern>` (and the PNG/PDF raster), in the half the tab's canvas
  colour is in.

## Share roles

The floor is a tab setting like any other:

| Role        | The Floor button and dialog                         | The floor                                   |
| ----------- | --------------------------------------------------- | ------------------------------------------- |
| Editor      | Sees the button in Edit, picks a floor              | Changes it for everyone                     |
| Participant | No button (the session's `can.level` is not `edit`) | Sees the floor the tab wears, in their half |
| Viewer      | No button                                           | Sees the floor the tab wears, in their half |

The room drops a Participant's or Viewer's tab background change whatever sends it (`share-roles.test.ts`
"Change tabs, the theme, anything on the board else").

## Telemetry

Picking a floor fires the Canvas event it always did: `track('Canvas', 'Changed', <floor>)`, the floor's id with its
first letter capitalised (`Carpet-tiles`, `Grass`; None is `Blank`). The type is the floor, never content. The Floor
picker adds no event of its own: the pick is the event, charted with the canvas styles on the telemetry dashboard.
