# Model pages

A **model page** is one of the kinds of page ([Pages](../007-editor/pages-mode.md) "Page kinds"): a 3D model built
on a build plate from ready-made shapes, each one solid or a hole, grouped to join and cut them, sized in
millimetres and exported for a 3D printer's slicer. It is a beginner's modeller, direct and forgiving: no sketches,
constraints or history. Everything [Pages](../007-editor/pages-mode.md) says of a page applies to a model page except
where this spec says otherwise.

## Domain language

| Term               | Means                                                                                                                         | Never called            |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------- | ----------------------- |
| **model**          | A model page's content: its parts and its plate (`Tab.models[pageId]`).                                                       | scene, mesh, object     |
| **part**           | One shape in a model: its shape, size, place, turn, colour, and whether it is solid or a hole.                                | object, body, primitive |
| **solid**          | A part that adds material.                                                                                                    | positive                |
| **hole**           | A part that takes material away from the solids it is grouped with. Shown see-through and striped; never printed on its own.  | negative, cutter        |
| **group**          | Parts joined into one: its solids united, its holes cut out of them. Parts share a group by its id (`Part.group`).            | union, merge            |
| **plate**          | The printer's build plate the model sits on: its size in mm, drawn as a grid. Z is up; the plate's top is z = 0.              | workplane, bed          |
| **viewport**       | The 3D view of a model page on its sheet: each person's own camera.                                                           | stage, scene            |
| **snap**           | The step moves and sizes round to: Off, 0.1, 0.5, 1 (the default), 2, 5 or 10 mm. Each person's own.                          | grid size               |
| **imported model** | A part made from a mesh file (STL, 3MF, OBJ) someone imported: its triangles kept in the design's blob store (`Part.mesh`).   | upload, asset           |
| **extrusion**      | A part made from a flat outline (text, an icon, a 2D shape, a pasted drawing) given a height.                                 | prism                   |
| **3MF**            | The 3D Manufacturing Format: a zip of the model's meshes and colours, which Bambu Studio and other slicers open as a project. |                         |

## A model page

- **Kind**: `kind: 'model'`, fixed when it is made, as every kind is.
- **Size**: the sheet is always the `model` size, **1600 x 1000** canvas px, landscape. It offers no other size and no
  orientation. The page label reads `<name or Page n> · <plate> · 3D Model`, the plate as `256 x 256 mm`.
- **Background**: no page background, pattern or picture: the viewport is the sheet. Its own backdrop follows the
  canvas theme (light: slate-50 to slate-100; dark: slate-900 to slate-950). A stored background on a model page is
  dropped.
- **No margin, no layouts, no Tidy, no Start From a Layout card.** Laying loose content out into pages never makes a
  model page.
- **Elements on top**: elements may sit over a model page as over any page (a sticky note for a comment), drawn over
  the viewport. They are never part of the model.
- **Locking** works as on any page: a locked model page takes no 3D tool and no part change; its viewport still
  turns.
- **Limits**: **one** model page a tab ("One model a tab" below), **300** parts a model.

## Making a model page

- The first page's choice offers a **3D Model** card ("A model to 3D print, built from shapes and holes."), which
  makes the tab a model tab ([Pages](../007-editor/pages-mode.md) "One kind a tab").
- **Start Designing** (an empty tab's start, [Start](../007-editor/start-diagramming.md)) offers the **3D Model**
  template (`blank-model`): one model page on the default plate, already chosen. It is on Recommended, under Blank
  Pages, under the **3D Model** page type, and found by search ("3d", "print", "bambu", "stl").
- A new model page is an empty plate, 256 x 256 mm. While it is empty, the standard tray under the palette (the pill
  at the top on a phone) reads "Pick a shape from the palette to start", for someone who may edit.

## Templates

The **3D Printing** category of the template catalogue ([Template
categories](../008-canvas/canvas-and-palette.md#template-categories)) holds everyday things to print, each a tab of one
model page already built from the 3D palette's parts (`packages/templates/src/model-templates.ts`), grouped where holes
cut, its raised words 1.2 mm proud:

| Template     | What it is                                                                                   |
| ------------ | -------------------------------------------------------------------------------------------- |
| Name Keyring | "Name" raised on a rounded tag, a 5 mm hole for the ring.                                    |
| Door Sign    | "Meeting Room" raised in white on a black plate, two countersunk M3 screw holes.             |
| Coaster      | A 95 mm disc with a raised rim and "Cheers" in the middle.                                   |
| Phone Stand  | A base, a ramp to lean the phone on, a lip with a gap for the cable.                         |
| Cable Tidy   | A block with three 6 mm grooves, a screw tab at each end.                                    |
| Wall Hook    | A coat hook laid on its side (the strong way to print it), two screw holes through its back. |
| Pen Pot      | A six-sided pot, 72 mm across and 95 mm tall, its walls and floor 2.4 mm.                    |
| Plant Label  | "Basil" raised on a tag with a rounded stake.                                                |

Text parts are stored with their words alone; the editor draws their letters' outlines as the page opens (as it does
for an agent's text), so the templates stay plain data. Each has its own preview tile (a build plate with the thing on
it, in its colours) and search words ("keyring", "phone stand", "coaster", "3d", "print").

## One model a tab

A model tab is its one model, as a 3D app opens one file:

- The 3D view **fills the editor** (`ModelStage`), under the floating chrome (the menu box, the strip, the corner
  card, the zoom cluster, the tab bar), not as a sheet on the board. The board under it is never reached: no canvas
  pan or zoom, no page chrome (its label, lock and settings), no **+** after the page.
- **Nothing adds a second page**: no **+**, no **Add Page** in Contents, no **Duplicate** on the page, and the agents'
  add-page is refused (`model_limit`: "A tab holds one 3D model: add another tab for another model."). Another model
  is another tab. A tab stored with several model pages (before this) still opens on its first, the others reached
  from Contents.
- **Contents** (sidebar and button), the **Style** brush and the strip's **Selection Mode** menu are not on a model
  tab: there is one page, no board to theme, and the pointer is the view's.
- The **zoom cluster** reads **−**, **Fit** and **+**: − and + move the camera away from and toward what it looks
  at, Fit goes Home.

## The viewport

The view shows the model in 3D: the plate as its build sheet (the surface's own colour, a textured sheet speckled, a
line every 10 mm and a stronger one every 50 mm, its edge outlined, its front edge marked), its name, surface and size
printed flat in its front-left corner as a slicer labels its plate ("Bambu Lab A1, P1, P2S, X1 · Textured PEI Plate ·
256 x 256 mm · 1 square = 1 cm", the grid's fine lines 1 cm apart and its bold ones 5 cm, so how big a part is
reads off the squares), the parts lit softly from above with a shadow on the plate, and a small axis compass in the corner (X
red, Y green, Z blue). The label never flickers as the camera moves: it is drawn over the plate and its shadow.

### The build plate

- **The plate button** is printed on the plate before its name, the same height as the label, and moves with it: a
  rounded square with a plate glyph, lit when the pointer is over it (a pointer cursor), and a press opens the **Build
  Plate** menu over it. Keyboard: Tab reaches it as a button. It is there only for someone who may edit.
- **Printer**: Bambu Lab A1 mini (180 x 180 mm), Bambu Lab A1, P1, P2S, X1 (256 x 256 mm), Bambu Lab H2D (350 x 320
  mm), Prusa MK4 (250 x 210 mm).
- **Surface**, by the names their makers sell them under, each printer its own: the Bambu printers take **Textured PEI
  Plate** (the default), **Smooth PEI Plate**, **Cool Plate**, **Cool Plate SuperTack** and **Engineering Plate**; the
  Prusa MK4 takes **Satin Sheet**, **Smooth PEI Sheet** and **Textured PEI Sheet**. Changing the printer keeps the
  surface when the new printer has it, else takes its first. The surface is stored only when it is not the
  printer's default (`Model.surface`), synced with the plate (the `plate` op carries it), and drawn in the sketch.

A model page is **in focus** for a person when it is the page they are on, as for a photo page
([Photo pages](../031-photo/photo-pages.md) "Working on a photo page"). Only the page in focus is live (its own WebGL
view, at the screen's resolution); every other model page draws its last rendered picture, or its sketch while it
has none ("Exports" below). While a page is in focus, presses on its sheet are the viewport's, never the canvas's:

| Gesture                                     | Does                                                                                               |
| ------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Press a part                                | Selects it (and its group). Shift adds or removes it.                                              |
| Drag a part                                 | Slides the selection over the plate (X and Y), by the snap. It never sinks below where it started. |
| Drag empty space, middle-drag               | Pans the camera.                                                                                   |
| Right-drag, Shift-drag on empty, one finger | Turns the camera around the model (orbit).                                                         |
| Two fingers                                 | Pans and zooms the camera.                                                                         |
| Scroll, pinch                               | Zooms the camera toward the pointer.                                                               |
| Press empty space without dragging          | Clears the selection.                                                                              |

- **The gizmo** sits on the selection in one of three modes, chosen in the 3D tools or by key: **Move** (W: arrows
  on X, Y and Z, the Z arrow lifting the part off the plate, its bottom (not its middle) landing on the snap, so a part of
  any height lines up with the grid, and within 2 mm of the plate landing on it; a tile for each pair of axes; the ball in the middle
  slides the part over the plate as dragging the part does, never lifting or sinking it), **Turn** (E: a ring on each
  axis and nothing else, so a turn is always about one axis, by 15° while snap is on, by 1° while it is off) and
  **Size** (R: a handle on each axis; Shift keeps proportions; the selection grows no wider or deeper than the
  plate, which the Part panel's sizes and the agents' keep to as well, as it would not print). Each drag is one edit (one undo step).
- **The gizmo stays on the part** through a drag whatever else happens meanwhile (a peer's change, the page's preview
  being taken). Which handle a press takes is decided at the press, so a touch or a press after the view moved grabs
  the handle under it, not the one last hovered; each handle is grabbed where it is drawn (the middle ball and cube no
  wider than they look, so an arrow's root takes its arrow). Shift with a press on a part under the Move or Turn
  handles adds that part to the selection rather than grabbing a handle. Released, the part and its handles stay where they were let go until
  the edit's rebuild draws them there, never springing back for a frame.
- **Views**: **Home** (from the front right, above, fitting the plate on any screen, a phone's tall one too; the
  first view is fitted again as the viewport takes its size, until someone moves it), **Top**, **Front**, **Right** and **Frame
  Selection** (F), in the **View** menu beside the zoom cluster (in the place the theme button takes on other tabs).
  The four views are tiles two by two, each a small cube with the side that view faces lit in the brand colour (all
  three for Home) and an arrow where the camera looks from, its name and a line under it; Frame Selection is a wide
  row under them, one line, with its F key. Above it, **Review** ("Fly round it, then back"): a 12 second flyover
  for a quick check from every side. The camera swings in to frame the whole model, circles it once from the side
  you look from (low round the sides, rising to look down over the top halfway, low again), then swings back to the
  view it set off from. A **Reviewing** pill at the top of the viewport has **Stop** (or Esc, which leaves the
  selection be), swinging back at once; dragging the view stops it where it is. Under reduced motion it holds at six
  sides in turn rather than moving between them.
- **Snap**: the step moves, sizes and turns round to, a magnet button left of **View** in that cluster (`1 mm`, or
  `Off`; a glyph alone when the dock shows no names). Not on a phone, whose cluster has no room: the step stays as
  set. Pressing it opens the steps above it as tiles two by two, Off across the top (a part gliding free, "Move
  freely"), then 0.1 to 10 mm, each with a ruler on top whose ticks stand as far apart as the step is coarse and a word
  (Finest, Fine, Standard, Coarse, Coarser, Coarsest); the step in use filled in the brand colour with a tick. A
  setting of the view rather than something to add, so it is not in the palette; an Editor's alone (a Participant or
  a Viewer moves nothing).
- **Double-click** a text part (or its group) to type its words ("The Part panel").
- **Escape** closes an open palette tray first; with none open, it clears the selection.
- The camera, the selection, the gizmo mode and the snap are each person's own and never synced. Each model page keeps
  where its camera was while the design is open: leaving a page and coming back (or a dialog over it) finds the view
  as it was; a page opened for the first time starts at Home.

## The 3D tools

While a model page is in focus, the **palette strip** holds the 3D tools in place of its categories (as the photo
tools do). A 3D page never shows the 2D categories: for a Participant, a Viewer or a locked page the strip has nothing
to add, and Export stays in its card. For someone who may edit it:

- **The part categories**, on the shared category bar, as livediagram's palette: hovering a category opens its
  flyout under it (a click too, and the arrow keys), and a tile is clicked to add its part in the middle of the view,
  or dragged onto the plate to add it where it is dropped. Each lands on the plate, or on top of the highest solid
  already under its footprint, solid, in the next colour of the model palette, and selected. Adding one closes the
  flyout, so the part and its handles show (on a phone the flyout covers the plate).
  - **Basic** (a grid, under subheadings): Solids: **Box**, **Cylinder**, **Sphere**, **Cone**, **Pyramid**,
    **Wedge**, **Torus**, **Tube**, **Rounded** (a box with 3 mm corners), **Triangle**, **Hexagon**, **Dome** (a half
    sphere) and **Base Plate** (60 x 60 x 2 mm); Flat Shapes, each an extrusion 5 mm high: **Disc**, **Diamond**,
    **Pentagon** and **Octagon**. No tile repeats an icon: a star, a heart or a gear is added from Icons. Images: **Image**, the image picker ("Importing a file").
  - **Text**: **Text**, **Number**, **Initials** and **Name Tag** (a rounded plate with words on it, grouped).
  - **Icons**: livediagram's Icons category, the same groups (Tech, People, Arrows, Nature & Weather...) and search
    over the one line-art icon library (no stickers: a colour emoji has no outline to stand up). A pick adds the icon
    traced to its outline, 40 mm across and 5 mm high, named for it, and closes the flyout.
  - **Holes**, each a hole placed on the plate (move it into a solid and group them), under subheadings:
    - Shapes: **Round**, **Square**, **Slot**, **Hexagon**, **Triangle** and **Cone** (12 narrowing to 4 mm).
    - Screws and Nuts: **Screw Hole** (M3, 3.4 mm through, countersunk at the top), **M4 Screw Hole**,
      **Counterbore** (M3, a 6.5 mm head sunk 3.2 mm), **Pilot Hole** (2.6 mm, for an M3 screw to cut its thread),
      **Insert Hole** (an M3 heat-set insert, 4.2 x 5.7 mm) and **Nut Trap** (an M3 nut's hexagon).
    - Pockets: **Magnet Pocket** (6.2 x 3.2 mm), **Big Magnet Pocket** (10.3 x 3.2 mm), **Keyhole** (hangs on a screw
      head) and **Cable Channel** (a 6 mm groove 60 mm long).
  - **Fixings**, under subheadings:
    - Hanging: **Keyring Loop**, **Hanging Loop**, **Wall Hook** and **Hanger Tab** (a tab with a 5 mm hole).
    - Joining: **Peg** (5 mm), **Socket** (takes the peg) and **Hinge Knuckle** (a lying tube for a 3 mm pin).
    - Mounting: **Standoff** (8 mm), **Tall Standoff** (15 mm), **Screw Tab** (M3), **L Bracket** and **Foot**.
  - After a spacer, the ready-made things to print as they are or start from, a category each, each one group in one
    colour (its holes striped; words on it in white, a text part to double-click and retype), boxes hollow by their
    **Wall** (2 mm):
    - **Storage**: **Open Box** (60 x 40 x 30 mm), **Lidded Box** (the box, and beside it a lid whose lip drops in with
      0.2 mm to spare), **Divided Tray** (80 x 60 mm, four compartments), **Parts Bin** (a low front to reach in),
      **Drawer** (80 x 100 mm, a pull on its front), **Small Box** (40 mm), **Battery Holder** (twelve AA standing) and
      **SD Card Holder** (six slots).
    - **Desk**: **Pen Cup** (70 mm, 90 tall), **Hex Pen Cup**, **Phone Stand** (a ramp and a lip), **Card Holder** and
      **Cable Organiser** (four channels).
    - **Home**: **Plant Pot** (70 mm, a drain hole), **Soap Dish** (100 x 70 mm, slots to drain), **Door Stop** (a 120
      mm wedge), **Napkin Ring**, **Tea Light Holder** (for a 40 mm tea light) and **Plant Label** (a stake, its name on
      top).
    - **Making**: **Project Box** (an enclosure with four posts for M2.5 screws and a cable slot), **Cable Grommet** (30
      mm, with a flange), **Knob** (30 mm, a 6 mm bore), **Spacer** (10 mm, for M3) and **Washer** (for M6).
    - **Pegboard**: **Pegboard Panel** (100 mm square) and **Large Pegboard** (160 mm), 5 mm holes 20 mm apart; and
      what pegs into them, each with 4.6 mm pegs 6 mm long on the 20 mm grid, the top ones with a lip that hooks behind
      the panel: **Peg Hook** (40 mm), **Long Hook** (80 mm), **Double Hook**, **Tool Ring** (20 mm), **Shelf** (80 x 50
      mm, a lip), **Screwdriver Rack** (five 9 mm holes), **Pegboard Bin** (60 x 40 mm), **Peg Mount** (a 40 mm plate
      with four pegs to build on) and **Wall Spacer** (10 mm off the wall, M4). The hooks lie on their side and the
      shelves and bins stand on their base with their back to the board, as each prints best.
    - **Badges**: **Key Fob** (50 x 28 mm, a ring hole), **Pin Badge** (38 mm, a rim), **Name Badge** (75 x 30 mm),
      **Round Coaster** and **Square Coaster** (95 mm, a rim), **Dog Tag**, **Luggage Tag** (a strap slot), **Bookmark**
      (150 x 40 mm, 1.6 thick) and **Medal** (60 mm, a ribbon loop). A badge has a slot under it for a glued pin back.
    - **Play**: **Dice** (16 mm, its pips dimpled in), **Spinning Top** (printed point up), **Pawn**, **Noughts and
      Crosses** (a 90 mm board, an X and an O) and **Token** (30 mm).
  - The strip shows every category, by name while there is room and as glyphs alone where there is not; only when even
    the glyphs do not fit do the categories past the second fold behind **More**.
- **Search** (S), at the strip's end, finds 3D parts alone: every tile above by its name, its description and its
  category, as cards, then under **Icons** the first 15 icons it matches (a pick adds it as Icons does); before
  anything is typed it lists the tiles, by category. A tile from it adds its part as the flyout's do, and closes it. The board's element types, which a model never takes, are not offered.
- **No Library**: the Library's button (images and saved elements for the board) is not on the strip of a model tab.

**Import** (a model from the person's files, "Importing a file" below) and **Export** (the 3D Print
export, "Exports" below) stand in a card of their own in the top-right corner's row, left of Share and the account
(`ModelFileCard`, portalled into EditorCornerActions' `data-corner-beside`; the palette strip keeps clear of the whole
row). A Participant or a Viewer has Export alone there.

When the strip has no room for every tool even as glyphs, the categories past the second fold into **More**. On a phone
the strip is the same as everywhere else: the 3D categories in place of the board's, named, swiping sideways as the
palette's own do (never folded), each opening its flyout. The Part panel opens from the model page's **Appearance**, as
Quick Style does on a phone: one row, **Part**, while a part is selected, opening the panel in a sheet of its own.
While the model fills a phone's screen, that title bar sits behind it, so the selection toolbar starts with **Part**
(a sliders glyph) there, opening the same sheet; a double-click on a text part's words opens it too, its Text field
ready to type.

### Selecting parts

- **What you see is what you pick.** A press picks the part drawn nearest under the pointer, hole or solid, as the eye
  sees it.
- **Click through.** Pressing the part already selected again, without dragging, picks the next part under the pointer
  behind it, and round to the nearest again, so a part tucked behind others is reached without moving anything.
- **The part picked glows.** A selected part wears a brand-tinted glow over its outline: it flares the moment it is
  selected and settles over about a second to a soft tint that stays while it is selected. With reduced motion it
  is the soft tint at once.

### The selection bar

What acts on the selected parts floats over them, as the canvas's selection toolbar floats over a selected element
(`ModelSelectionToolbar`), above the selection and its handles (under them when there is no room above), following
the camera, and gone while a part is dragged or turned, and for anyone who may not edit:

Left to right: **Duplicate** and **Group** or **Ungroup** (glyphs alone), a divider, the **Handles** dropdown (the handles on
the selection: one button showing the handles in use, its glyph and name, with a caret; it opens a menu of **Move** (W),
**Turn** (E) and **Size** (R), the one in use ticked; W, E and R still switch at once), a divider, **Drop** named beside
its glyph, the **⋯** menu, a divider, **Lock** and **Delete** (glyphs alone).

- **Duplicate** (Cmd/Ctrl+D; the copy just beside the original, 5 mm clear of it: to the right where the plate has
  room, else the left, behind or in front).
- **Group** (Cmd/Ctrl+G, two or more parts), or **Ungroup** (Cmd/Ctrl+Shift+G) for a group.
- **Solid** and **Hole** are not on the bar: they are in the Part panel (the Quick Style sidebar)'s Kind; H still
  toggles.
- **The ⋯ menu** (More Tools): **Mirror** and **Align**, each a full-width row with its glyph, a line and its key.
  A row opens its choices in the same menu, under a row back to the list; M and L open the menu straight at theirs.
  **Mirror** (M, then the axis): X, Y or Z. **Align** (L): a 3x3 grid, as text alignment's, the plate seen from above (back at
  the top, front at the foot, left to right): a cell lines the selection up on X and Y at once (Back Left, Centre, Front
  Right...), its dot showing where; under it, for two or more, **Bottom**, **Middle** and **Top** on Z (Bottom meets the lowest bottom among them, which
  may be in the air; Drop is onto the plate). Against the selection's bounds; one part or group alone lines up with the
  plate instead, with no Z row; the menu's first line says which.
- **Drop** (Drop to Plate, D), and **Delete** (Delete, Backspace).

Arrow keys nudge the selection by the snap (1 mm while it is off), Shift by ten times; Cmd/Ctrl+Up and Down lift and
lower it. Cmd/Ctrl+A selects every part; Escape clears the selection. Each key is the model page's while it is in
focus and nothing is being typed.

### Locking

**Lock** (Cmd/Ctrl+Shift+L), on the selection bar left of Delete, locks the selected parts: a padlock, pressed while
they are locked. A locked part is still seen, selected (in the view and in Parts), duplicated (the copy locked too) and
exported, but nothing moves, sizes, turns, restyles, groups or deletes it: it has no handles, a drag on it turns the
camera, the bar shows only Duplicate and **Unlock**, and the Part panel shows its values greyed
under a "Locked. Unlock it to move or change it." note with an **Unlock** button. Every edit passes `keepLocked`
(the model engine), which puts each locked part back as it was, in its place, whatever the edit did (an Ask AI change,
a nudge, a delete), so no path changes it; only its own `locked` may change, and then nothing else of it in that edit.
`locked: true` is kept in the model (absent is free), so a lock holds for everyone and through reloads.

### Importing a file

**Import** in the 3D tools opens the file picker for models (STL, 3MF, OBJ; several at once); a file dropped on the
view, a model or a drawing, imports where it lands on the plate. A picture is added from **Image** in Basic (its
Images band): the image picker every app has (Gallery, Upload, Search), the picture chosen traced as a drawing is,
below. Each file:

- **A model** (STL, binary or text; 3MF; OBJ) becomes an **imported model** part: its triangles read, corners shared
  where they meet, and checked to close round a solid (a model that does not is refused: "… is not a closed solid, so
  it cannot be printed or cut. Repair it in your slicer (Bambu Studio and PrusaSlicer both offer Fix Model), then import
  it again."). It comes in at its own size in millimetres (a 3MF's stated unit honoured; a model under 2 mm across read
  as metres, as an OBJ from an app working in metres would be; one past 1000 mm scaled down to fit), named after its
  file. A 3MF with several objects on its plate brings each as its own part, where the file put them, grouped. From
  the picker it lands where the camera looks, or, where that would put it on or in what is already there, just
  beside the rest of the model (5 mm clear, as a slicer places a second object); dropped on the view, where it lands. An
  imported model is a part like any other: moved, turned, sized, coloured, made a hole, grouped and cut, exported, and
  drawn in the sketch as a block of its bounds.
- **A drawing** (SVG, PNG, JPEG, WebP, dropped or from Image) becomes an extrusion 5 mm high, its longer side 40 mm, as a pasted drawing:
  traced where it is opaque, or, with no see-through part, where it is dark on light. An SVG is drawn as a picture, so
  nothing in it runs.
- **Limits**: a model at most 300,000 triangles (a larger one is refused with "Simplify it in your slicer or modelling
  app"), a model file at most 100 MB, a drawing at most 20 MB. A file of another kind is refused, naming what Import
  takes.
- **Storage**: the triangles, fitted to their unit box, go to the design's blob store ([Photo
  store](../031-photo/photo-store.md)) as one blob of type `model/x-livedesign-mesh` (magic `LDMESH1\n`, then counts,
  vertices and triangles), its id the hash of its bytes, under the tab's cap; the part names it (`Part.mesh`). It is
  stored before the part is added, so every peer can read it at once; each editor reads each mesh its models name once,
  and builds the part when it arrives. The daily sweep keeps every mesh a model part names (`modelBlobIdsOf`), a copy of
  the tab carries them, and a kept snapshot keeps them as it keeps photos. Importing needs an identity to store under:
  without one, "Sign in to import a model."

**Pasting a drawing**: elements copied anywhere in livedesign (shapes, paths, drawings, icons, text) and pasted while
a model page is in focus become one extrusion each, 5 mm high, their outline from the element's drawing, scaled so
the longer side is 40 mm, placed in the middle of the view.

## Parts

While a model page is in focus, the bottom-right cluster's first strip, between Ask AI and the print estimate, starts
with **Parts**: a layers glyph and the word (the glyph alone where the cluster drops names), no count, to keep the
cluster narrow; its label says the count. It
opens a popover under an illustrated header ("Parts", "Press one to select it") listing every part in the model's order,
each group once as one row where its first part stands. A row shows the part's shape glyph (two squares for a group)
with a dot of its colour (stripes for a hole), its name, and under it its shape ("Box", "Cylinder hole"), its size
("20 x 20 x 20 mm") where its name already says its shape, or "Group of n". With no parts it says "No parts yet. Add one from the palette."

- A press on a row selects that part or group, as a press on it in the view does; Shift or Cmd/Ctrl adds it or takes it
  away. The rows in the selection are marked in the brand tint. The popover stays open, so a part hidden among others
  is one press away, and the next too.
- A new row slides in; nothing slides on the list's first draw. On a phone it opens as a sheet, as the cluster's other
  popovers do.

## The Part panel

While parts are selected on a model page in focus, the **Part panel** shows. On a desktop it **is the Quick Style
sidebar** ([Quick Style bar](../008-canvas/quick-style-panel.md) "Where it sits"): docked down the canvas's left as
Contents docks, flush beside a docked Contents, from below the Toolbar strip to the canvas's foot, its sections
scrolling inside it; closed with its ×, or by clearing the selection. It is 328 px wide, so a row of filament swatches fits whole. Its
heading is the part's **Name**, typed in place (a text part's is its words; several parts show their count). Below it
the Solid or Hole switch, then its sections in order: Text, Colour, Size, Placement (Position and Turn), Finish, and
the shape's own settings. Every section but Text folds: its heading a button with a chevron, folding and opening
with a short slide (none under reduced motion), and folded it shows a summary (the colour's swatch, the size, the
position, the finishes). What is folded is kept in this browser for every part; the shape's settings start
folded, Finish folded each time the panel shows, the rest open. On a phone it is the Part sheet. For one part, or several (a field they differ in shows blank, and a value typed
sets each):

- **Text** and **Font**, first, when the selection holds one text part (alone or in its group): the words at most 100
  characters, the model following as they are typed (a moment after each pause), the whole run one step to undo,
  closed on Enter or leaving the field; the letters drawn in once the font is in are part of that step, never one of
  their own. Enter and a double-click on the part focus the field
  with its words selected.
- **Name** (at most 60 characters; absent shows the shape's name). A text part has none: its words are its name, in
  the Parts list and everywhere a part is named.
- **Solid / Hole**.
- **Colour**: the app's colour picker ([Colour picker](../004-interface-design/colour-picker.md)), its first group
  the model palette's 12 filament colours (**Filament**: White, Black, Grey, Red, Orange, Yellow, Green, Cyan, Blue,
  Purple, Pink, Brown), then the design's custom colours ending in +. Someone who may not edit reads the colour's name
  (a swatch beside it) with no picker.
- **Size**: width (X), depth (Y) and height (Z) in mm, and under them a full-width switch row, **Keep Aspect Ratio**
  ("Change one side and the others follow"; the shared SettingsToggleRow): on by default, one side typed scales the others with it;
  off, each side typed alone.
- **Position**: X, Y and Z in mm, the part's centre from the plate's centre (Z its bottom from the plate).
- **Turn**: X, Y and Z in degrees.
- **Shape** settings, by shape: a box's **Corner Radius** and **Hollow Wall** side by side (mm; 0 is solid, more hollows it open at the top,
  its sides and floor that thick, its inside's corners rounded the wall less than the outside's so the wall is even
  all round); a cylinder, cone or pyramid's **Sides** (3 to 64; a
  cylinder and cone default to smooth, 64); a cone's **Top** (the top's share of the base, 0 to 100%); a tube's
  **Wall** (mm). A wall keeps its thickness as the part is sized (2 mm stays 2 mm); a torus's **Thickness** (mm).
- **Finish** (`finishes`, in order, at most 4; absent is smooth all over): textures cut into a part, so it prints as
  it shows. Offered for a box, a cylinder, a tube, text and a drawing (the shapes that stand straight up). The
  section starts folded every time the panel shows, its summary each finish by name ("Ribbed, Waffle on Top", or
  Smooth). Open, a row for each finish: its swatch, its name, a line ("Sides · 0.8 mm, 3 mm apart · Level"), a grip
  to drag it up or down the list, and Remove (a bin, shown on hover, always on a touch screen). With none, "Smooth
  all over. Add a texture to its sides or its top." Under the rows, **Add Finish** (dashed, full width; "Up to 4
  finishes" when full) adds one (on the sides, or the top when the sides have one already) and opens it. A row
  opens its finish in a popover beside the panel, pointing at it (the shared AnchoredPopover, beside the panel,
  focus on the panel, Escape or a press outside closing it):
  - its swatch, name and "Finish 2 of 3", and Done (×);
  - **Texture**, a tile for each that goes there, each drawing its texture: **Ribbed** (upright ribs 3 mm apart,
    grooves 0.8 mm deep); **Fluted** (round flutes 5 mm wide, 1 mm deep); **Wavy** (a soft wave 8 mm long, 1 mm
    deep); **Ridged** (level grooves 2 mm apart, 0.6 mm deep, for grip); **Waffle** (a grid of square studs, 4 mm);
    **Stepped** (level terraces 3 mm tall, 1 mm deep); and, on a cylinder or tube's walls alone (any top takes them),
    **Knurled** (diamonds, like a tool's grip), **Twisted** (ribs that spiral up) and **Dimpled** (round dimples
    like a golf ball);
  - **Sides** or **Top** (`on`): where it goes;
  - for Ribbed, Fluted and Wavy, **Upright**, **Level** or **Slanted** (`direction`; absent is Upright): which way
    the grooves run. Level runs them round the part (a stack of insets, or on a round part one mesh); Slanted leans
    them 30 degrees up a round part's walls, and is offered only for a top or when every part is a cylinder or tube.
    On a top, Upright runs the lines front to back, Level side to side and Slanted at 45 degrees. Ridged and
    Stepped always run level; the others keep their own;
  - **Groove** (how deep it cuts, 0.1 to 5 mm, never past a quarter of the part's narrower side) and **Spacing**
    (how far apart, 1 to 40 mm; `depth`, `spacing`), each showing the texture's own until set;
  - **Move Up**, **Move Down** and **Remove**.
    A finish cuts inward only, so the part stays the size it says; its top and bottom stay flat to print on, but for a
    top finish's grooves. On the sides the outline is cut in; several side finishes cut together, so Ribbed upright and
    Ribbed level make a grid. On the top, grooves are cut down from it, the groove deep and the spacing apart: lines
    for Ribbed (half the spacing wide), Fluted (wider), Wavy (wavy) and Twisted (on a slant), a grid for Waffle and a
    diamond grid for Knurled, rings following the outline in for Ridged and Stepped, and dots for Dimpled (at most
    about 900, spaced wider past that), each running out to the edge. The order is the list's own: the finishes cut
    together, so it changes how the list reads, not the solid. A box's corner radius rounds its upright edges alone
    under a finish, and a hollow box or tube keeps its inside smooth. Several parts selected share one list, the
    first's, with "The parts differ: a change sets this list on all of them." when they do not match; each part takes
    the finishes it can, and a finish a part cannot take leaves it out. A big part's Waffle spaces its studs wider (at
    most about 1,200) a round part's Waffle or Dimpled grid is held to 40,000 points, and a side finish stacked with another keeps
    at most 60 grooves along its run, spaced wider past that, so it builds in a moment.

The section headings carry the unit (**Size (mm)**, **Position (mm)**, **Turn (°)**); the fields show values to a tenth
of a millimetre. A number field takes arithmetic (`20+5`, `40/2`) and rounds to 0.01 mm; Enter sets it and keeps the
caret, Escape puts the value back, and anything else is refused (the field turns red and nothing changes). A
Participant or Viewer sees the panel's values read-only.

## Parts, holes and groups

- **Sizes**: each side from 0.1 to 1000 mm; positions within ±2000 mm.
- **Solid and hole**: a hole shows as dark see-through glass with deep stripes and crisp dark edges, so it reads as
  space to be cut, never a pale solid. An ungrouped hole cuts nothing and is never exported.
- **Group**: the selected parts become one group: its solids united, its holes cut from them. Grouping parts already in
  groups joins them into one group (groups never nest). A group selects, moves, turns, sizes and mirrors as one. A
  group's parts keep their own colours: the united solid takes each part's colour where its surface comes from, and the walls a hole leaves take the colour of the solid they cut (the smallest whose bounds hold them), so a cut prints in that solid's filament.
- **Ungroup**: each part of the selected groups stands alone again, as it was placed.
- **Watertight**: every group and solid is built by a manifold kernel, so what is exported is always a closed solid a
  slicer takes without repair.
- **Above the plate**: nothing forces parts onto the plate, but Export warns when the model's lowest point is not on
  it ("The model floats 3.2 mm above the plate" / "sinks 1 mm below"), with **Drop to Plate**.

## The print estimate

Left of **Snap** and **View** in the bottom-right cluster, a stopwatch button reads about how long the model prints
(`1h 9m`; the filament it takes is in its panel; on a phone the stopwatch alone, the time in its label and its sheet, so the
cluster stays one row beside Undo and Ask AI). Times read short and human: `15 min` under an hour, `1h` on the hour,
`1h 9m`, and `1d 2h` past a day (minutes dropped there), worked out again a beat after each change (`useDeferredValue`, never in a drag's way).
It is for everyone who can see the model, Viewers too: reading it changes nothing. Pressing it opens a panel above it:

- The time, the total filament and its cost.
- **Filament**: each colour's grams and cost, most first, named as the colour picker names it; and, with more than one
  colour, the colour changes and the filament they purge.
- **Material**: Bambu Lab's own filaments (PLA Basic first, the default; PLA Matte, PLA Silk+, PETG Basic, ABS, ASA,
  TPU for AMS, PLA-CF, PC, PAHT-CF, Support for PLA), each with its density from Bambu Studio's profiles (so the grams
  follow the material) and its list price a kilogram on Bambu Lab's UK store: the MSRP, never a sale or bulk price,
  a half-kilogram spool doubled (`PRINT_MATERIALS`, read on 2 December 2026; read again when they move). A line under
  it says where the price comes from, or that the price is the person's own.
- **Infill %** (15 by default), **Price per kg** and the currency (the browser's region's, or picked). In pounds,
  picking a material sets its list price; in another currency the list price is shown in pounds and the price is the
  person's own (20 until set). Each person's own, kept in this browser (`livedesign:model-estimate`), not in the
  design.
- A line saying it is an estimate for a 0.4 mm nozzle at 0.2 mm layers in PLA without supports, and that the slicer
  gives the final figure.

**Optimise Model**, a button kept in sight at the panel's foot (for Editors and Participants who may edit the model;
Viewers do not see it), makes the model quicker and cheaper to print without changing what it is, as one edit that one
Undo takes back (`optimiseModel`, then `view.edit`):

- **Lay flat**: a free-standing unit (a group or a part alone, with no other unit over, under or touching it: text floating over a
  plaque is part of it) is turned by a quarter or half turn onto the side that prints lowest, when that is plainly lower
  (by two fifths at least) and leaves no more of it hanging over air (faces steeper than 45° below level, off the
  plate). A unit that touches another is part of an assembly and keeps its turn and place. A unit a hole stands in or
  against (a hole not grouped with it) keeps its way up: laid down, the hole would be left behind, buried in it.
- **Onto the plate**: a free-standing unit floating above the plate or sunk below it is set on it, with any hole in it.
- **Never the shapes**: a part's size, shape and height are the design's; Optimise does not slim or even them.
- **Fewer colours**: colours the eye barely tells apart (RGB distance under 28) become the one with the most filament.

A toast (a success, not a warning) says what it did and what it saved ("6 h 58 min to 2 h 06 min, $1.79 to $0.55. Undo
puts it back."), or that there is nothing to change. Infill and price are the person's settings, not the model's,
so Optimise leaves them.

The engine's `estimatePrint` reads the built meshes, with no slicing: each colour's volume (signed tetrahedra) and
surface, a 0.84 mm shell over the surface plus the infill inside, the material's density, an average 3.2 mm³ a second
through the nozzle, a second a layer, three minutes to start, and per colour change 70 s and 0.25 g purged (a layer
holding k colours changes k - 1 times, once more when it cannot start in the last layer's colour). Holes are already
cut. A 20 mm cube reads about 4 g and a quarter of an hour. Measured: 5 ms for
69,000 triangles; the build it reads is the one the view already made (cached).

## Watch It Built

livediagram's Watch It Built ([watch-it-built.md](../../../../livediagram/docs/specs/007-editor/watch-it-built.md)),
on a model page: short replays in which a cursor named **Example**, drawn as a collaborator's, does the key things with
the real 3D chrome while a person watches.

- **Where.** On a model page an Editor can change (not locked, read-only or embedded), the footer's Get Started button
  offers **Watch It Built** until every topic is taken; the record is the synced 3D Model one, so **Settings › Tours ›
  3D Model Tour** offers it again. A press opens **Get Started** with the topics, each with its length and a Done tick
  once taken (kept in the browser).
- **The topics.** **The Basics** (Add a Box, Size it in the Part panel, Colour it, a Round Hole grouped to cut through
  it, Look from the Top and back Home); **Make a Keyring** (a Key Fob from Badges, where its words are typed, Export);
  **Icons in 3D** (Icons searched for a rocket, picked, then Import for a logo on a see-through background).
- **The replay** runs on a copy of the model, starting from an empty plate: Example glides to each control and presses
  it (a ring as it lands), and the model page shows the copy. Nothing is committed, synced, saved or put in history;
  ending it puts the design's model and the selection back as they were. A shield holds the page
  while it plays.
- **The player**, low over the view above the dock: Example's line for the chapter, Pause and Play, the chapters (a
  press replays from that chapter's start), **Your Turn** (ends it and comes back to Get Started) and, once done,
  **More Topics**. Escape ends it. Under reduced motion the cursor jumps and the waits are short.

## Exports

- **3D Print** (the Export dialog's card, while the tab has a model page; and the Export button in the 3D tools):
  which model page, then what of it (**Export**, shown when there is a choice): **The Model**, and **Selected
  Parts** while parts are selected (their groups whole, `… - Selection`); then **Format**: **3MF** (the default: one object per group or lone solid, in millimetres, its
  colours as one colour group, so Bambu Studio opens its colour import and matches each colour to a filament; the
  colours named in the file's description) or **STL** (binary, the
  whole model as one mesh, no colour). Holes alone are left out. The file is named
  `<design name> - <page name or Page n>.3mf` / `.stl`. A 3MF's mesh shares each corner between the triangles that
  meet there (vertices welded by their written coordinates, slivers dropped), so slicers read every object as one
  closed solid.
- **A hole that will not cut**: a hole sits in a solid but is grouped with no solid (alone, or with holes only), so it
  shows as a hole and prints as nothing. The dialog says so ("A hole will not cut", or how many) with **Group and
  Cut** for an Editor on the page in view: each such hole joins the group of the solids its box overlaps, one undo
  step, and the export then cuts it.
- An empty model (no solids) cannot be exported: the button says "Add a solid shape to export".
- **Pictures of the page** (the page thumbnails, PNG, JPEG, PDF, side-by-side previews) draw the model's latest
  rendered still: the page in focus as its view is left, and every other model page whose model changed, rendered off
  screen one page at a time (640 px across) once the editor is quiet.
- **The sketch**: where there is no still (a page not yet rendered, and every view made without a browser: the
  Explorer thumbnail, a share link's preview, Community cards, an agent's preview) the sheet draws an isometric sketch
  of the model from the Home side: the plate, then its solids back to front (blocks for boxes and wedges, upright
  cylinders for round shapes, a ball for a sphere, an outline lifted to its height for text, icons and drawings),
  framed to the parts with the plate clipped to the page; holes are left out. A model page with parts counts as
  something to show for a Community card.

## Share roles

| Role            | On a model page                                                                                                              |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| **Editor**      | Everything: every 3D tool, part change, paste, group, export, making and deleting model pages.                               |
| **Participant** | Turns the camera, selects parts to read their sizes (Part panel read-only), exports where the design allows. No part change. |
| **Viewer**      | Turns the camera, selects to read, exports where the design allows. No part change.                                          |

The room refuses a `model` op from a Participant or a Viewer, as the api refuses a save that changes a model from one.

## Collaboration

- A model's parts sync to everyone part by part (a `model` room op: the parts set, the part ids removed, the order,
  the plate). Two people changing different parts both keep their changes; two changing the same part, the later
  edit wins.
- A drag is sent when it ends; others see the part move then.
- A save carries the model pages it changed (`X-Save-Changes` `models`), merged over the stored tab model by model, as
  photos are.

## Agents

- `read_design`'s pages view names a model page's kind, plate and parts: a line `model on 256 x 256 mm plate (Bambu
Lab A1, P1, P2S, X1), 3 parts`, then one line a part: `part <id> · <shape> · "<name>" · text "<text>" · <W>x<D>x<H> mm ·
at <x>,<y>,<z> · turn <x>,<y>,<z> · <colour> | hole · group <id>` (absent fields left out).
- An agent may add a model page (`change_pages` `{ "op": "add", "kind": "model" }`), rename one, delete one, and set
  its parts: `change_pages` `{ "op": "model", "page": "<id>", "parts": [...], "plate": "a1" }`, the whole part list,
  each part read as the editor reads one (unknown fields dropped, sizes clamped), and the plate's surface
  (`"surface": "cool"`; one the printer does not take is refused, naming those it does). `read_design` names the
  surface beside the plate. An imported model reads as shape `mesh` with its `mesh` id: an agent keeps one by sending
  it back unchanged, and a `mesh` the page does not already hold is refused (`invalid_value`): imports come from the
  editor. Every other agent write keeps the tab's models as they are.

## Model AI

**Ask AI**, right after Undo and Redo in a model tab's bottom-right cluster, answers questions about the model and,
for an Editor, builds or changes it from the person's words as one edit Undo takes back: [Model AI](model-ai.md).

## The tour

The Pages tour has a **model** track ([Pages tour](../007-editor/pages-tour.md)): offered the first time a model page
is in focus, five steps (the shapes, the view, holes and groups, the handles, the end). Settings' **Tours** has its
**3D Model Tour** switch, and **Every Pages tour at once** covers it. Someone who answered the Pages tour before the
model track existed is still offered it.

## Telemetry

`Tab · Changed ·` `ModelPageAdded`, `PageKindModel` (the first page's choice), `ModelPasted`; `Element · Used ·`
`Model<Shape>` once a shape is added (`ModelBox`, `ModelText`, `ModelIcon`...) and `Model<Label>` for a flat shape, Holes or Fixings tile (`ModelKeyhole`), the edits `ModelTurn`, `ModelSize`, `ModelDrop`, `ModelDuplicate`, `ModelDelete`, `ModelOptimise`, `ModelGroup`, `ModelUngroup`,
`ModelHole`, `ModelMirror`, `ModelAlign`, `ModelImport`, `ModelPlate`, `ModelSurface`, `ModelColour`; `Document · Exported · Model3mf`, `ModelStl`. Never a size, a name or text.

## Non-goals

Fillets and chamfers on chosen edges, sketches and constraints, a history of features, sending to a printer (export
and open the file in the slicer), print checks beyond the plate warning (overhangs, thin walls), repairing an imported model that is not a closed solid,
STEP and other CAD formats, seeing others' selections.
