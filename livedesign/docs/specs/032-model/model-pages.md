# Model pages

A **model page** is one of the kinds of page ([Pages](../007-editor/pages-mode.md) "Page kinds"): a 3D model built
on a build plate from ready-made shapes, each one solid or a hole, grouped to join and cut them, sized in
millimetres and exported for a 3D printer's slicer. It is a beginner's modeller, direct and forgiving: no sketches,
constraints or history. Everything [Pages](../007-editor/pages-mode.md) says of a page applies to a model page except
where this spec says otherwise.

## Domain language

| Term          | Means                                                                                                                         | Never called            |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------- | ----------------------- |
| **model**     | A model page's content: its parts and its plate (`Tab.models[pageId]`).                                                       | scene, mesh, object     |
| **part**      | One shape in a model: its shape, size, place, turn, colour, and whether it is solid or a hole.                                | object, body, primitive |
| **solid**     | A part that adds material.                                                                                                    | positive                |
| **hole**      | A part that takes material away from the solids it is grouped with. Shown see-through and striped; never printed on its own.  | negative, cutter        |
| **group**     | Parts joined into one: its solids united, its holes cut out of them. Parts share a group by its id (`Part.group`).            | union, merge            |
| **plate**     | The printer's build plate the model sits on: its size in mm, drawn as a grid. Z is up; the plate's top is z = 0.              | workplane, bed          |
| **viewport**  | The 3D view of a model page on its sheet: each person's own camera.                                                           | stage, scene            |
| **snap**      | The step moves and sizes round to: Off, 0.1, 0.5, 1 (the default), 2, 5 or 10 mm. Each person's own.                          | grid size               |
| **extrusion** | A part made from a flat outline (text, an icon, a 2D shape, a pasted drawing) given a height.                                 | prism                   |
| **3MF**       | The 3D Manufacturing Format: a zip of the model's meshes and colours, which Bambu Studio and other slicers open as a project. |                         |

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
- **Limits**: at most **10** model pages a tab, **300** parts a model.

## Making a model page

- The first page's choice offers a **3D Model** card ("A model to 3D print, built from shapes and holes."), which
  makes the tab a model tab; on it the **+** adds another model page ([Pages](../007-editor/pages-mode.md) "One kind
  a tab").
- A new model page is an empty plate, 256 x 256 mm, with a hint over the empty plate: "Add a shape from the toolbar,
  or paste a drawing to make it 3D."

## The viewport

The sheet shows the model in 3D: the plate as a grid (a line every 10 mm, a stronger one every 50 mm, its edge
outlined, its front edge marked), the parts lit softly from above with a shadow on the plate, and a small axis
compass in the corner (X red, Y green, Z blue).

A model page is **in focus** for a person when it is the page they are on, as for a photo page
([Photo pages](../031-photo/photo-pages.md) "Working on a photo page"). Only the page in focus is live (its own WebGL
view, at the screen's resolution); every other model page draws its last rendered picture, or a cube glyph while it
has none. While a page is in focus, presses on its sheet are the viewport's, never the canvas's:

| Gesture                                      | Does                                                                                                           |
| -------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| Press a part                                 | Selects it (and its group). Shift adds or removes it.                                                          |
| Drag a part                                  | Slides the selection over the plate (X and Y), by the snap. It never sinks below where it started.             |
| Drag empty space                             | Turns the camera around the model (orbit).                                                                     |
| Right-drag, Shift-drag on empty, two fingers | Pans the camera.                                                                                               |
| Scroll, pinch                                | Zooms the camera toward the pointer. The canvas does not zoom while the pointer is over a model page in focus. |
| Press empty space without dragging           | Clears the selection.                                                                                          |
| Held Space, middle button                    | Pans the canvas, as anywhere (the viewport lets the press through).                                            |

- **The gizmo** sits on the selection in one of three modes, chosen in the 3D tools or by key: **Move** (W: arrows
  on X, Y and Z, the Z arrow lifting the part off the plate), **Turn** (E: a ring on each axis, by 15° while snap is
  on, by 1° while it is off) and **Size** (R: a handle on each axis; Shift keeps proportions). Each drag is one edit
  (one undo step).
- **Views**: **Home** (from the front right, above, fitting the plate), **Top**, **Front**, **Right** and **Fit
  Selection** (F), in the 3D tools' View menu.
- The camera, the selection, the gizmo mode and the snap are each person's own and never synced.

## The 3D tools

While a model page is in focus for someone who may edit it, the **palette strip** holds the 3D tools in place of its
categories (as the photo tools do; on a phone, a tools row under the title bar):

- **Shapes**: **Box**, **Cylinder**, **Sphere**, **Cone**, **Pyramid**, **Wedge**, **Torus** and **Tube**. A press
  drops one, 20 mm across, on the plate in the middle of the view, solid, in the next colour of the model palette, and
  selects it.
- **Make 3D**: **Text** (a 3D word, in a display face), **Star**, **Heart**, **Hexagon**, **Arrow** and **Icon…**
  (a centred modal to search the icon library and pick one). Each drops an extrusion 5 mm high.
- **Solid** and **Hole**: turn the selection solid or into holes (H toggles).
- **Group** (Cmd/Ctrl+G) and **Ungroup** (Cmd/Ctrl+Shift+G).
- **Duplicate** (Cmd/Ctrl+D; the copy 10 mm to the right), **Mirror** (M, then the axis), **Align** (L: left,
  centre, right on X; front, centre, back on Y; bottom, middle, top on Z, against the selection's bounds),
  **Drop to Plate** (D) and **Delete** (Delete, Backspace).
- **Move**, **Turn**, **Size**: the gizmo's mode. **Snap**: its step. **View**: the camera views above.
- **Export**: the 3D Print export ("Exports" below).

Arrow keys nudge the selection by the snap (1 mm while it is off), Shift by ten times; Cmd/Ctrl+Up and Down lift and
lower it. Cmd/Ctrl+A selects every part; Escape clears the selection. Each key is the model page's while it is in
focus and nothing is being typed.

**Pasting a drawing**: elements copied anywhere in livedesign (shapes, paths, drawings, icons, text) and pasted while
a model page is in focus become one extrusion each, 5 mm high, their outline from the element's drawing, scaled so
the longer side is 40 mm, placed in the middle of the view.

## The Part panel

While parts are selected on a model page in focus, the **Part panel** floats at the canvas's right edge (closed with
its ×, or by clearing the selection). For one part, or several (a field they differ in shows blank, and a value typed
sets each):

- **Name** (at most 60 characters; absent shows the shape's name).
- **Solid / Hole**.
- **Colour**: the model palette's 12 filament colours (White, Black, Grey, Red, Orange, Yellow, Green, Cyan, Blue,
  Purple, Pink, Brown) and a custom colour.
- **Size**: width (X), depth (Y) and height (Z) in mm, with a lock to keep proportions.
- **Position**: X, Y and Z in mm, the part's centre from the plate's centre (Z its bottom from the plate).
- **Turn**: X, Y and Z in degrees.
- **Shape** settings, by shape: a box's **Corner Radius**; a cylinder, cone or pyramid's **Sides** (3 to 64; a
  cylinder and cone default to smooth, 64); a cone's **Top** (the top's share of the base, 0 to 100%); a tube's
  **Wall** (mm); a torus's **Thickness** (mm); text's **Text** (at most 100 characters) and **Font** (the display
  faces).

A number field takes arithmetic (`20+5`, `40/2`) and rounds to 0.01 mm. A Participant or Viewer sees the panel's
values read-only.

## Parts, holes and groups

- **Sizes**: each side from 0.1 to 1000 mm; positions within ±2000 mm.
- **Solid and hole**: a hole shows see-through and striped. An ungrouped hole cuts nothing and is never exported.
- **Group**: the selected parts become one group: its solids united, its holes cut from them. Grouping parts already in
  groups joins them into one group (groups never nest). A group selects, moves, turns, sizes and mirrors as one. A
  group's parts keep their own colours: the united solid takes each part's colour where its surface comes from.
- **Ungroup**: each part of the selected groups stands alone again, as it was placed.
- **Watertight**: every group and solid is built by a manifold kernel, so what is exported is always a closed solid a
  slicer takes without repair.
- **Above the plate**: nothing forces parts onto the plate, but Export warns when the model's lowest point is not on
  it ("The model floats 3.2 mm above the plate" / "sinks 1 mm below"), with **Drop to Plate**.

## Exports

- **3D Print** (the Export dialog's card, while the tab has a model page; and the Export button in the 3D tools):
  which model page, then **Format**: **3MF** (the default: one object per group or lone solid, each colour its own
  part with its colour named, in millimetres, for Bambu Studio, OrcaSlicer and PrusaSlicer) or **STL** (binary, the
  whole model as one mesh, no colour). Holes alone are left out. The file is named `<design name> - <page name or Page
n>.3mf` / `.stl`.
- An empty model (no solids) cannot be exported: the button says "Add a solid shape to export".
- **Page images** (PNG, JPEG, PDF, the page images, side-by-side previews) draw the model as it renders from the Home
  view, on its backdrop.
- **Server-made views** (the Explorer thumbnail, a share link's preview, an agent's preview) draw the sheet with a cube
  glyph and the part count ("12 parts").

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

- `read_design`'s pages view names a model page's kind, plate and parts (each part's id, shape, size, place, turn,
  colour, solid or hole, group, text).
- An agent may add a model page (`change_pages` `{ "op": "add", "kind": "model" }`), rename one, delete one, and set
  its parts: `change_pages` `{ "op": "model", "page": "<id>", "parts": [...], "plate": "a1" }`, the whole part list,
  each part read as the editor reads one (unknown fields dropped, sizes clamped). Every other agent write keeps the
  tab's models as they are.

## Telemetry

`Tab · Changed ·` `ModelPageAdded`, `PageKindModel` (the first page's choice), `ModelPasted`; `Element · Used ·`
`Model<Shape>` once a shape is added (`ModelBox`, `ModelText`, `ModelIcon`...), `ModelGroup`, `ModelUngroup`,
`ModelHole`, `ModelMirror`, `ModelAlign`; `Design · Exported · Model3mf`, `ModelStl`. Never a size, a name or text.

## Non-goals

Fillets and chamfers on chosen edges, sketches and constraints, a history of features, sending to a printer (export
and open the file in the slicer), print checks beyond the plate warning (overhangs, thin walls), importing STL or 3MF,
seeing others' selections.
